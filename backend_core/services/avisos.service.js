import avisosRepository from '../repositories/avisos.repository.js';
import { ErroPublico } from '../utils/http.js';
import { registrarAuditoria } from '../utils/auditoria.js';
import { separarCodigosPeriodo } from '../utils/timeHelpers.js';
import { hojeSP } from '../utils/emprestimoRegras.js';
import { diaDaDataISO, proximaDataDoAviso } from '../utils/avisosRegras.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DIAS_CHAVE = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const MAX_AULAS_POR_AVISO = 20;
const MAX_DATAS_POR_AVISO = 60;
const VIGENCIAS = ['DATA', 'DATAS', 'PERIODO', 'INDETERMINADO'];

// "Quarta-201-L" → { dia, sala, periodo }. A sala pode ter hífen ("LAB-2").
function desmontarChave(chave) {
    const partes = String(chave || '').split('-');
    if (partes.length < 3) return null;
    const dia = partes[0];
    const periodo = partes[partes.length - 1];
    const sala = partes.slice(1, -1).join('-');
    if (!DIAS_CHAVE.includes(dia) || !sala || !separarCodigosPeriodo(periodo)?.length) return null;
    return { dia, sala, periodo };
}

const PRIORIDADES = ['ALTA', 'NORMAL', 'BAIXA'];
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function textoObrigatorio(valor, campo, max) {
    const texto = typeof valor === 'string' ? valor.trim() : '';
    if (!texto) throw new ErroPublico(`Preencha o campo "${campo}".`);
    if (texto.length > max) throw new ErroPublico(`O campo "${campo}" deve ter no máximo ${max} caracteres.`);
    return texto;
}

function assertUuid(id) {
    if (!UUID_REGEX.test(id || '')) throw new ErroPublico('Aviso não encontrado.', 404);
}

class AvisosService {
    _peso(prioridade) {
        const pesos = { ALTA: 1, NORMAL: 2, BAIXA: 3 };
        return pesos[String(prioridade || 'NORMAL').toUpperCase()] || 2;
    }

    // Faxina preguiçosa: toda leitura do mural/badge encerra antes os registros
    // vencidos do prédio (autorização de chave ou aviso ligado a aula/evento cuja
    // última data passou; sem cron). Aviso sem data nunca vence. Falha aqui nunca
    // derruba a listagem.
    async encerrarVencidos(predio_id) {
        try {
            await avisosRepository.encerrarVencidos(predio_id, hojeSP(), {
                status: 'CONCLUIDO',
                concluido_por: null,
                concluido_em: new Date().toISOString(),
                obs_conclusao: 'Encerrado automaticamente: a vigência terminou'
            });
        } catch (err) {
            console.error('[avisos] falha ao encerrar registros vencidos:', err?.message || err);
        }
    }

    async obterMuralOtimizado(predio_id) {
        await this.encerrarVencidos(predio_id);
        const avisos = await avisosRepository.buscarAtivos(predio_id);
        return this.ordenarMural(avisos, hojeSP());
    }

    // Separa em { chaves, gerais } e ordena. Pura (testada).
    ordenarMural(avisos, hoje) {
        // Próxima data em que cada registro vale ('9999…' = sem data); o que vale
        // hoje vem primeiro.
        const proxima = (a) => proximaDataDoAviso(a, hoje) || '9999-12-31';

        const chaves = avisos
            .filter(a => a.tipo === 'CHAVE')
            .sort((a, b) => {
                const diff = proxima(a).localeCompare(proxima(b));
                if (diff !== 0) return diff;
                return (a.periodo || '').localeCompare(b.periodo || '');
            });

        // O que vale hoje primeiro; depois prioridade; depois a próxima data (aviso
        // ligado a aula/evento); empate vai para o mais antigo (pendente há mais tempo no topo)
        const gerais = avisos
            .filter(a => a.tipo === 'GERAL')
            .sort((a, b) => {
                const vHoje = Number(proxima(b) === hoje) - Number(proxima(a) === hoje);
                if (vHoje !== 0) return vHoje;
                const diff = this._peso(a.prioridade) - this._peso(b.prioridade);
                if (diff !== 0) return diff;
                const porData = proxima(a).localeCompare(proxima(b));
                if (porData !== 0) return porData;
                return (a.created_at || '').localeCompare(b.created_at || '');
            });

        return { chaves, gerais };
    }

    async obterHistoricoOtimizado(predio_id) {
        const historico = await avisosRepository.buscarHistorico(predio_id, 200);

        return {
            chaves: historico.filter(h => h.tipo === 'CHAVE'),
            gerais: historico.filter(h => h.tipo === 'GERAL')
        };
    }

    // Monta o insert só com campos permitidos — nunca repasse req.body cru ao banco.
    // `hoje` só vale para as datas dos formatos novos (evento fora da grade e
    // "várias datas"): data que já passou seria encerrada na hora, sem ninguém ver.
    montarNovoAviso(body, user, predio_id, hoje = hojeSP()) {
        const dados = body || {};
        const base = { status: 'ATIVO', criado_por: user.id, predio_id };
        const comAlvo = Array.isArray(dados.aulas) || !!dados.evento;

        if (dados.tipo === 'CHAVE' && comAlvo) {
            const alvos = this._montarAlvos(dados, hoje);
            const aluno_nome = textoObrigatorio(dados.aluno_nome, 'Nome de quem retira a chave', 120);
            const obs = typeof dados.descricao === 'string' ? dados.descricao.trim() : '';
            if (obs.length > 500) throw new ErroPublico('A observação deve ter no máximo 500 caracteres.');
            return alvos.map((alvo) => ({ ...base, tipo: 'CHAVE', aluno_nome, descricao: obs || null, ...alvo }));
        }

        if (dados.tipo === 'CHAVE') {
            const codigos = separarCodigosPeriodo(textoObrigatorio(dados.periodo, 'Períodos', 20));
            if (!codigos?.length) {
                throw new ErroPublico('Períodos inválidos: use os códigos da grade PUCRS (A–P, E1).');
            }
            // Normalizado: ordem da grade, sem repetição ("E1E" → "EE1")
            const periodo = codigos.join('');
            const data_prevista = textoObrigatorio(dados.data_prevista, 'Data prevista', 10);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(data_prevista)) {
                throw new ErroPublico('Data prevista inválida.');
            }
            return {
                ...base,
                tipo: 'CHAVE',
                aluno_nome: textoObrigatorio(dados.aluno_nome, 'Nome do aluno', 120),
                sala_id: textoObrigatorio(dados.sala_id, 'Sala', 40),
                disciplina: textoObrigatorio(dados.disciplina, 'Disciplina', 120),
                data_prevista,
                periodo
            };
        }

        if (dados.tipo === 'GERAL') {
            const prioridade = String(dados.prioridade || 'NORMAL').toUpperCase();
            if (!PRIORIDADES.includes(prioridade)) throw new ErroPublico('Prioridade inválida.');
            const geral = {
                ...base,
                tipo: 'GERAL',
                titulo: textoObrigatorio(dados.titulo, 'Título', 120),
                descricao: textoObrigatorio(dados.descricao, 'Descrição', 4000),
                prioridade
            };
            // Ligado a uma aula ou evento: uma linha por aula, para encerrar cada uma sozinha
            if (comAlvo) return this._montarAlvos(dados, hoje).map((alvo) => ({ ...geral, ...alvo }));
            return geral;
        }

        throw new ErroPublico('Tipo de registro inválido.');
    }

    // A que aula/evento e em que datas o registro se refere. Devolve uma linha
    // parcial por aula (a chave e o aviso geral compartilham isto):
    //   dados.aulas  aula(s) da grade + vigencia DATA | DATAS | PERIODO | INDETERMINADO
    //   dados.evento sala + períodos + nome de algo que ainda NÃO está na grade, em
    //                datas avulsas (o selo aparece sozinho quando o PDF da semana chegar)
    _montarAlvos(dados, hoje) {
        return dados.evento ? this._montarEvento(dados, hoje) : this._montarAulasDaGrade(dados, hoje);
    }

    // Lista de datas avulsas: 1 a 60, sem repetir, nenhuma no passado.
    _datasAvulsas(lista, hoje) {
        if (!Array.isArray(lista) || lista.length === 0) throw new ErroPublico('Informe pelo menos uma data.');
        if (lista.length > MAX_DATAS_POR_AVISO) throw new ErroPublico(`Informe no máximo ${MAX_DATAS_POR_AVISO} datas.`);
        const datas = [...new Set(lista.map((d) => (typeof d === 'string' ? d.trim() : '')))];
        if (datas.length !== lista.length) throw new ErroPublico('Há data repetida na lista.');
        for (const d of datas) {
            if (!ISO.test(d) || !diaDaDataISO(d)) throw new ErroPublico('Data inválida.');
            if (d < hoje) throw new ErroPublico('Há data que já passou.');
        }
        return datas.sort();
    }

    _montarEvento(dados, hoje) {
        const ev = dados.evento && typeof dados.evento === 'object' ? dados.evento : {};
        const codigos = separarCodigosPeriodo(textoObrigatorio(ev.periodos, 'Períodos', 20));
        if (!codigos?.length) throw new ErroPublico('Períodos inválidos: use os códigos da grade PUCRS (A–P, E1).');
        const datas = this._datasAvulsas(dados.datas, hoje);
        return [{
            sala_id: textoObrigatorio(ev.sala, 'Sala', 40),
            disciplina: textoObrigatorio(ev.nome, 'Nome do evento', 120),
            periodo: codigos.join(''),
            aula_chave: null,
            data_prevista: datas[0],
            data_fim: datas[datas.length - 1],
            recorrente: false,
            datas
        }];
    }

    // Aulas da grade: UMA linha por aula, todas com a mesma vigência (cada uma
    // pode ser encerrada separadamente).
    _montarAulasDaGrade(dados, hoje) {
        const aulas = dados.aulas;
        if (!Array.isArray(aulas) || aulas.length === 0) throw new ErroPublico('Escolha pelo menos uma aula.');
        if (aulas.length > MAX_AULAS_POR_AVISO) {
            throw new ErroPublico(`Escolha no máximo ${MAX_AULAS_POR_AVISO} aulas por aviso.`);
        }

        const vigencia = String(dados.vigencia || '').toUpperCase();
        if (!VIGENCIAS.includes(vigencia)) throw new ErroPublico('Informe até quando vale.');
        let inicio;
        let fim = null;
        let datas = null;
        if (vigencia === 'DATAS') {
            datas = this._datasAvulsas(dados.datas, hoje);
            inicio = datas[0];
            fim = datas[datas.length - 1];
        } else {
            inicio = textoObrigatorio(dados.data_inicio, 'Data', 10);
            if (!ISO.test(inicio)) throw new ErroPublico('Data inválida.');
            if (vigencia === 'DATA') fim = inicio;
            if (vigencia === 'PERIODO') {
                fim = textoObrigatorio(dados.data_fim, 'Data final', 10);
                if (!ISO.test(fim)) throw new ErroPublico('Data final inválida.');
                if (fim < inicio) throw new ErroPublico('A data final não pode ser anterior à inicial.');
            }
        }

        const vistas = new Set();
        return aulas.map((a) => {
            const c = desmontarChave(a?.chave);
            if (!c) throw new ErroPublico('Aula inválida.');
            if (vigencia === 'DATA' && diaDaDataISO(inicio) !== c.dia) throw new ErroPublico('A data não cai no dia da semana da aula.');
            if (datas && datas.some((d) => diaDaDataISO(d) !== c.dia)) throw new ErroPublico('Há data que não cai no dia da semana da aula.');
            if (vistas.has(a.chave)) throw new ErroPublico('Aula repetida na lista.');
            vistas.add(a.chave);
            const codigos = separarCodigosPeriodo(textoObrigatorio(a.periodos, 'Períodos', 20));
            if (!codigos?.length) throw new ErroPublico('Períodos inválidos.');
            return {
                sala_id: c.sala,
                disciplina: textoObrigatorio(a.nome_aula, 'Disciplina', 120),
                periodo: codigos.join(''),
                aula_chave: a.chave,
                data_prevista: inicio,
                data_fim: fim,
                recorrente: vigencia === 'PERIODO' || vigencia === 'INDETERMINADO',
                ...(datas ? { datas } : {})
            };
        });
    }

    async criarAviso(body, user, predio_id) {
        const payload = this.montarNovoAviso(body, user, predio_id);
        await avisosRepository.inserir(payload);
        // Só a autorização de chave vai para a auditoria (aviso geral nunca foi auditado)
        if (Array.isArray(payload) && payload[0].tipo === 'CHAVE') {
            const p0 = payload[0];
            await registrarAuditoria({
                user, acao: 'aviso.chave.criar', entidade: 'avisos', predioId: predio_id,
                detalhes: {
                    pessoa: p0.aluno_nome,
                    aulas: payload.map(p => p.aula_chave || `evento ${p.sala_id} (${p.disciplina})`),
                    vigencia: p0.datas ? `datas: ${p0.datas.join(', ')}`
                        : p0.recorrente ? (p0.data_fim ? `até ${p0.data_fim}` : 'indeterminada') : 'uma data'
                }
            });
        }
    }

    async concluirAviso(id, obs, user, predio_id) {
        assertUuid(id);
        const observacao = typeof obs === 'string' ? obs.trim() : '';
        if (observacao.length > 1000) {
            throw new ErroPublico('A observação deve ter no máximo 1000 caracteres.');
        }

        const concluiu = await avisosRepository.concluirSeAtivo(id, predio_id, {
            status: 'CONCLUIDO',
            concluido_por: user.id,
            concluido_em: new Date().toISOString(),
            obs_conclusao: observacao || null
        });
        if (!concluiu) throw new ErroPublico('Aviso não encontrado ou já concluído.', 404);
    }

    async adicionarComentario(id, nota, user, predio_id) {
        assertUuid(id);
        const comentario = textoObrigatorio(nota, 'Comentário', 1000);

        // Lê a descrição atual do banco (não do cliente): evita sobrescrita arbitrária
        // e comentários perdidos por estado desatualizado no front.
        const aviso = await avisosRepository.buscarPorId(id, predio_id);
        if (!aviso) throw new ErroPublico('Aviso não encontrado.', 404);

        const dataHora = new Date().toLocaleString('pt-BR', {
            dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo'
        });
        const nomeUsuario = (user.email || 'sistema').split('@')[0];

        const novaDescricao = `${aviso.descricao || ''}\n\n📌 [${dataHora} - ${nomeUsuario}]: ${comentario}`;
        await avisosRepository.atualizar(id, predio_id, { descricao: novaDescricao });
        return novaDescricao;
    }

    async excluirAviso(id, user, predio_id) {
        assertUuid(id);
        const removido = await avisosRepository.deletar(id, predio_id);
        if (!removido) throw new ErroPublico('Aviso não encontrado.', 404);

        // Exclusão é permanente e sai do histórico do mural — fica só no log de auditoria.
        await registrarAuditoria({
            user,
            acao: 'excluir_aviso',
            entidade: 'avisos',
            entidadeId: id,
            predioId: predio_id,
            detalhes: {
                tipo: removido.tipo,
                status: removido.status,
                referencia: removido.tipo === 'CHAVE'
                    ? `${removido.sala_id || '?'} - ${removido.aluno_nome || '?'}`
                    : removido.titulo || '?'
            }
        });
    }
}

export default new AvisosService();
