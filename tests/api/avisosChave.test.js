// Autorização de chave ligada à aula: montagem das linhas do aviso (puro).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './supabaseFalso.js'; // define as variáveis de ambiente do client antes do backend

const { default: avisos } = await import('../../backend_core/services/avisos.service.js');

const user = { id: 'u1' };
const aula = (chave, periodos = 'AB') => ({ chave, periodos, nome_aula: 'PREVENÇÃO DE RISCO' });
const montar = (extra) => avisos.montarNovoAviso(
  { tipo: 'CHAVE', aluno_nome: 'Julia Machado', data_inicio: '2026-11-18', vigencia: 'DATA', aulas: [aula('Quarta-201-A')], ...extra },
  user, 'p15');

test('uma data: uma linha, não recorrente, fim = início', () => {
  const [l] = montar({});
  assert.equal(l.aula_chave, 'Quarta-201-A');
  assert.equal(l.sala_id, '201');
  assert.equal(l.recorrente, false);
  assert.equal(l.data_fim, '2026-11-18');
  assert.equal(l.predio_id, 'p15');
});

test('indeterminado: recorrente sem data_fim; várias aulas = várias linhas', () => {
  const ls = montar({ vigencia: 'INDETERMINADO', aulas: [aula('Terça-201-A'), aula('Quinta-LAB-2-C', 'CD')], descricao: ' licença ' });
  assert.equal(ls.length, 2);
  assert.ok(ls.every(l => l.recorrente && l.data_fim === null && l.descricao === 'licença'));
  assert.equal(ls[1].sala_id, 'LAB-2');
});

test('período: exige data final válida e não anterior', () => {
  assert.equal(montar({ vigencia: 'PERIODO', data_fim: '2026-12-12' })[0].data_fim, '2026-12-12');
  assert.throws(() => montar({ vigencia: 'PERIODO' }));
  assert.throws(() => montar({ vigencia: 'PERIODO', data_fim: '2026-11-01' }));
});

test('recusa aula inválida, repetida, vazia e vigência desconhecida', () => {
  assert.throws(() => montar({ aulas: [aula('lixo')] }));
  assert.throws(() => montar({ aulas: [aula('Quarta-201-A'), aula('Quarta-201-A')] }));
  assert.throws(() => montar({ aulas: [] }));
  assert.throws(() => montar({ vigencia: 'SEMPRE' }));
});

test('formato antigo (sala/disciplina livres) continua aceito', () => {
  const l = avisos.montarNovoAviso(
    { tipo: 'CHAVE', aluno_nome: 'X', sala_id: '201', disciplina: 'Y', data_prevista: '2026-11-18', periodo: 'BA' }, user, 'p15');
  assert.equal(l.periodo, 'AB');
  assert.equal(l.aula_chave, undefined);
});

// ---- datas avulsas, evento fora da grade e aviso ligado a aula/evento
const HOJE = '2026-11-01';
const montarCom = (body) => avisos.montarNovoAviso(body, user, 'p15', HOJE);
// 2026-12-02 e 2026-12-09 são quartas; 2026-12-03 é quinta
const AULA_QUARTA = [{ chave: 'Quarta-201-A', periodos: 'AB', nome_aula: 'PREVENÇÃO DE RISCO' }];

test('várias datas avulsas: ordena, grava datas e usa a última como data_fim', () => {
  const [l] = montarCom({ tipo: 'CHAVE', aluno_nome: 'Julia', aulas: AULA_QUARTA, vigencia: 'DATAS', datas: ['2026-12-09', '2026-12-02'] });
  assert.deepEqual(l.datas, ['2026-12-02', '2026-12-09']);
  assert.equal(l.data_prevista, '2026-12-02');
  assert.equal(l.data_fim, '2026-12-09');
  assert.equal(l.recorrente, false);
});

test('várias datas: recusa data de outro dia da semana, repetida, passada, vazia e inválida', () => {
  const com = (datas) => () => montarCom({ tipo: 'CHAVE', aluno_nome: 'J', aulas: AULA_QUARTA, vigencia: 'DATAS', datas });
  assert.throws(com(['2026-12-02', '2026-12-03']));
  assert.throws(com(['2026-12-02', '2026-12-02']));
  assert.throws(com(['2026-10-28']));
  assert.throws(com([]));
  assert.throws(com(['02/12/2026']));
});

test('evento fora da grade: uma linha sem aula_chave, com sala, nome, períodos normalizados e datas', () => {
  const ls = montarCom({ tipo: 'CHAVE', aluno_nome: 'Coord. Saúde', evento: { sala: '305', periodos: 'FE', nome: ' Aula magna ' }, datas: ['2026-12-10', '2026-12-03'] });
  assert.equal(ls.length, 1);
  const [l] = ls;
  assert.equal(l.aula_chave, null);
  assert.equal(l.sala_id, '305');
  assert.equal(l.disciplina, 'Aula magna');
  assert.equal(l.periodo, 'EF');
  assert.deepEqual(l.datas, ['2026-12-03', '2026-12-10']);
  assert.equal(l.data_fim, '2026-12-10');
});

test('evento fora da grade: exige sala, nome, períodos válidos e datas', () => {
  const ev = { sala: '305', periodos: 'EF', nome: 'Aula magna' };
  const com = (evento, datas = ['2026-12-03']) => () => montarCom({ tipo: 'CHAVE', aluno_nome: 'X', evento, datas });
  assert.doesNotThrow(com(ev));
  assert.throws(com({ ...ev, sala: '' }));
  assert.throws(com({ ...ev, nome: '  ' }));
  assert.throws(com({ ...ev, periodos: 'ZZ' }));
  assert.throws(com(ev, []));
});

test('aviso geral ligado a uma aula: uma linha por aula, com título e prioridade', () => {
  const ls = montarCom({ tipo: 'GERAL', titulo: 'Precisa da câmera', descricao: 'Pedido da coordenação', prioridade: 'alta', aulas: AULA_QUARTA, vigencia: 'DATA', data_inicio: '2026-12-02' });
  assert.equal(ls.length, 1);
  assert.equal(ls[0].tipo, 'GERAL');
  assert.equal(ls[0].titulo, 'Precisa da câmera');
  assert.equal(ls[0].prioridade, 'ALTA');
  assert.equal(ls[0].aula_chave, 'Quarta-201-A');
  assert.equal(ls[0].aluno_nome, undefined);
  assert.equal(ls[0].data_fim, '2026-12-02');
});

test('aviso geral ligado a um evento fora da grade', () => {
  const [l] = montarCom({ tipo: 'GERAL', titulo: 'Montar auditório', descricao: 'Cadeiras em U', evento: { sala: '305', periodos: 'EF', nome: 'Aula magna' }, datas: ['2026-12-03'] });
  assert.equal(l.tipo, 'GERAL');
  assert.equal(l.sala_id, '305');
  assert.deepEqual(l.datas, ['2026-12-03']);
});

test('aviso geral sem aula continua uma linha só, sem datas (como sempre foi)', () => {
  const l = montarCom({ tipo: 'GERAL', titulo: 'Projetor', descricao: 'Sem imagem', prioridade: 'NORMAL' });
  assert.equal(Array.isArray(l), false);
  assert.equal(l.data_prevista, undefined);
  assert.equal(l.aula_chave, undefined);
});

test('aviso geral ligado: título e descrição continuam obrigatórios', () => {
  assert.throws(() => montarCom({ tipo: 'GERAL', titulo: '', descricao: 'x', aulas: AULA_QUARTA, vigencia: 'DATA', data_inicio: '2026-12-02' }));
  assert.throws(() => montarCom({ tipo: 'GERAL', titulo: 'x', descricao: '', evento: { sala: '1', periodos: 'A', nome: 'n' }, datas: ['2026-12-03'] }));
});

test('mural: o que vale hoje vem primeiro; chaves por próxima data; gerais por hoje > prioridade > data > antigo', () => {
  const hoje = '2026-11-18'; // quarta
  const chave = (id, extra) => ({ id, tipo: 'CHAVE', recorrente: false, periodo: 'A', ...extra });
  const geral = (id, extra) => ({ id, tipo: 'GERAL', prioridade: 'NORMAL', created_at: '2026-11-01T10:00:00Z', ...extra });
  const { chaves, gerais } = avisos.ordenarMural([
    chave('futura', { data_prevista: '2026-12-02', data_fim: '2026-12-02' }),
    chave('avulsas-hoje', { datas: ['2026-11-18', '2026-12-02'], data_prevista: '2026-11-18', data_fim: '2026-12-02' }),
    chave('semanal-terca', { recorrente: true, aula_chave: 'Terça-201-A', data_prevista: '2026-10-01', data_fim: null }),
    chave('hoje', { data_prevista: hoje, data_fim: hoje }),
    geral('urgente-sem-aula', { prioridade: 'ALTA' }),
    geral('normal-antigo', { created_at: '2026-10-01T10:00:00Z' }),
    geral('camera-hoje', { prioridade: 'BAIXA', data_prevista: hoje, data_fim: hoje }),
    geral('futuro-dez', { data_prevista: '2026-12-03', data_fim: '2026-12-03' }),
    geral('futuro-nov', { data_prevista: '2026-11-25', data_fim: '2026-11-25' }),
  ], hoje);
  // hoje (empate: período igual → ordem estável), depois a terça seguinte (24/11), depois 02/12
  assert.deepEqual(chaves.map(c => c.id).slice(-2), ['semanal-terca', 'futura']);
  assert.deepEqual(chaves.slice(0, 2).map(c => c.id).sort(), ['avulsas-hoje', 'hoje']);
  assert.deepEqual(gerais.map(g => g.id), ['camera-hoje', 'urgente-sem-aula', 'futuro-nov', 'futuro-dez', 'normal-antigo']);
});
