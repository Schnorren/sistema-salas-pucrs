// A que aula ou evento um registro do Mural se refere, e em que datas — o
// estado do formulário "Novo registro" (autorização de chave e aviso). Puro e
// testado. O servidor valida de novo (avisos.service.js); aqui é para dar o
// recado antes de enviar.
//
//   modo 'AULA'    aula(s) da grade; vigência DATA | DATAS | PERIODO | INDETERMINADO
//   modo 'EVENTO'  algo que ainda NÃO está na grade: sala + períodos + nome, em datas
//                  avulsas (o selo aparece sozinho quando o PDF da semana trouxer)
//   modo 'NENHUM'  só o aviso geral (sem aula)
import { diaDaData, ordenarPeriodos } from './aulasDoDia.js';

export const alvoInicial = (modo = 'AULA') => ({
  modo,
  escolhidas: {},            // chave -> bloco da grade
  vigencia: 'DATA',
  dataInicio: '',
  dataFim: '',
  datas: [],                 // datas avulsas (AULA/DATAS e EVENTO), "AAAA-MM-DD"
  evento: { sala: '', periodos: [], nome: '' },
});

export const aulasEscolhidas = (alvo) => Object.values(alvo.escolhidas);
export const diasDasAulas = (alvo) => [...new Set(aulasEscolhidas(alvo).map((b) => b.dia))];

// Início da vigência de uma aula da grade: "só uma data" exige a data; as demais
// começam hoje se nada foi informado.
export const inicioDoAlvo = (alvo, hoje) => (alvo.vigencia === 'DATA' ? alvo.dataInicio : (alvo.dataInicio || hoje));

// Datas avulsas cujo dia da semana não é o das aulas escolhidas.
export const datasForaDoDia = (alvo) => {
  const dias = diasDasAulas(alvo);
  return alvo.datas.filter((d) => dias.some((dia) => dia !== diaDaData(d)));
};

// Texto do erro (null = pode enviar). `hoje` = "AAAA-MM-DD" de São Paulo.
export function erroDoAlvo(alvo, hoje) {
  if (alvo.modo === 'NENHUM') return null;
  if (alvo.modo === 'EVENTO') {
    const { sala, periodos, nome } = alvo.evento;
    if (!sala) return 'Escolha a sala do evento.';
    if (!periodos.length) return 'Marque os períodos do evento.';
    if (!nome.trim()) return 'Dê um nome ao evento.';
    if (!alvo.datas.length) return 'Adicione pelo menos uma data.';
    if (alvo.datas.some((d) => d < hoje)) return 'Há data que já passou.';
    return null;
  }
  const lista = aulasEscolhidas(alvo);
  if (!lista.length) return 'Busque e marque pelo menos uma aula.';
  if (alvo.vigencia === 'DATAS') {
    if (!alvo.datas.length) return 'Adicione pelo menos uma data.';
    const fora = datasForaDoDia(alvo);
    if (fora.length) return `A data ${fora[0].split('-').reverse().join('/')} cai numa ${diaDaData(fora[0])?.toLowerCase()}, mas a aula é de ${diasDasAulas(alvo).join(' / ').toLowerCase()}.`;
    return null;
  }
  const inicio = inicioDoAlvo(alvo, hoje);
  if (!inicio) return 'Informe a data.';
  if (alvo.vigencia === 'PERIODO' && (!alvo.dataFim || alvo.dataFim < inicio)) return 'Informe uma data final igual ou posterior à inicial.';
  if (alvo.vigencia === 'DATA' && diasDasAulas(alvo).some((d) => d !== diaDaData(inicio))) {
    return `A data cai numa ${diaDaData(inicio)?.toLowerCase()}, mas a aula escolhida é de ${diasDasAulas(alvo).join(' / ').toLowerCase()}.`;
  }
  return null;
}

// Campos que o POST /api/avisos recebe para este alvo ({} sem alvo).
export function payloadDoAlvo(alvo, hoje) {
  if (alvo.modo === 'EVENTO') {
    const { sala, periodos, nome } = alvo.evento;
    return { evento: { sala, periodos: ordenarPeriodos(periodos).join(''), nome: nome.trim() }, datas: [...alvo.datas].sort() };
  }
  if (alvo.modo === 'AULA') {
    const aulas = aulasEscolhidas(alvo).map((b) => ({ chave: b.chave, nome_aula: b.nomeAula, periodos: b.periodos.join('') }));
    if (alvo.vigencia === 'DATAS') return { aulas, vigencia: 'DATAS', datas: [...alvo.datas].sort() };
    return {
      aulas,
      vigencia: alvo.vigencia,
      data_inicio: inicioDoAlvo(alvo, hoje),
      data_fim: alvo.vigencia === 'PERIODO' ? alvo.dataFim : undefined,
    };
  }
  return {};
}

const br = (iso) => iso.split('-').reverse().join('/');

// "3 datas: 03/12, 10/12 e 17/12" / "toda terça até 12/12" — para o resumo do formulário.
export function descricaoDeQuando(alvo, hoje) {
  if (alvo.modo === 'EVENTO' || alvo.vigencia === 'DATAS') {
    const d = [...alvo.datas].sort().map(br);
    if (!d.length) return '';
    return d.length === 1 ? `em ${d[0]}` : `em ${d.slice(0, -1).join(', ')} e ${d[d.length - 1]}`;
  }
  const quando = diasDasAulas(alvo).map((d) => d.toLowerCase()).join(' e ');
  const inicio = inicioDoAlvo(alvo, hoje);
  if (alvo.vigencia === 'DATA') return inicio ? `em ${br(inicio)}` : '';
  if (alvo.vigencia === 'PERIODO') return alvo.dataFim ? `toda semana (${quando}) até ${br(alvo.dataFim)}` : '';
  return `toda semana (${quando}), por tempo indeterminado`;
}
