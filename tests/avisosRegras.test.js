// Regras de data dos registros do Mural (backend_core/utils/avisosRegras.js):
// vencimento, próxima data ("Hoje") e vigência por datas avulsas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avisoExpirado, proximaDataDoAviso, valeNaData, datasDoAviso, ultimaDataDoAviso, diaDaDataISO, somarDias } from '../backend_core/utils/avisosRegras.js';

const HOJE = '2026-11-18'; // quarta-feira

test('avisoExpirado: uma data, vigência com fim, indeterminada e datas avulsas', () => {
  assert.equal(avisoExpirado({ recorrente: false, data_prevista: '2026-11-17' }, HOJE), true);
  assert.equal(avisoExpirado({ recorrente: false, data_prevista: HOJE }, HOJE), false); // vale o dia todo
  assert.equal(avisoExpirado({ recorrente: true, data_prevista: '2026-10-01', data_fim: '2026-11-17' }, HOJE), true);
  assert.equal(avisoExpirado({ recorrente: true, data_prevista: '2026-10-01', data_fim: HOJE }, HOJE), false);
  assert.equal(avisoExpirado({ recorrente: true, data_prevista: '2026-10-01', data_fim: null }, HOJE), false);
  // datas avulsas: só vence depois da ÚLTIMA, mesmo com a primeira no passado
  assert.equal(avisoExpirado({ datas: ['2026-11-10', '2026-11-25'] }, HOJE), false);
  assert.equal(avisoExpirado({ datas: ['2026-11-10', '2026-11-17'] }, HOJE), true);
  // aviso geral sem aula nem data nunca vence
  assert.equal(avisoExpirado({ tipo: 'GERAL' }, HOJE), false);
  // aviso geral ligado a uma aula vence como a chave
  assert.equal(avisoExpirado({ tipo: 'GERAL', recorrente: false, data_prevista: '2026-11-01', data_fim: '2026-11-01' }, HOJE), true);
});

test('datasDoAviso / ultimaDataDoAviso: ordena, tira repetidas e lixo', () => {
  assert.deepEqual(datasDoAviso({ datas: ['2026-12-02', '2026-11-18', '2026-12-02', 'lixo'] }), ['2026-11-18', '2026-12-02']);
  assert.equal(datasDoAviso({ datas: [] }), null);
  assert.equal(datasDoAviso({}), null);
  assert.equal(ultimaDataDoAviso({ datas: ['2026-12-02', '2026-11-18'] }), '2026-12-02');
  assert.equal(ultimaDataDoAviso({ recorrente: true, data_fim: null }), null);
});

test('valeNaData: datas avulsas, uma data e semanal', () => {
  assert.equal(valeNaData({ datas: ['2026-11-18', '2026-12-02'] }, '2026-12-02'), true);
  assert.equal(valeNaData({ datas: ['2026-11-18', '2026-12-02'] }, '2026-11-25'), false);
  assert.equal(valeNaData({ data_prevista: '2026-11-18' }, '2026-11-18'), true);
  assert.equal(valeNaData({ recorrente: true, data_prevista: '2026-11-18', data_fim: '2026-12-02' }, '2026-11-25'), true);
  assert.equal(valeNaData({ recorrente: true, data_prevista: '2026-11-18', data_fim: '2026-12-02' }, '2026-12-09'), false);
  assert.equal(valeNaData({ tipo: 'GERAL' }, '2026-11-18'), false);
});

test('proximaDataDoAviso: hoje incluso, avulsas, semanal e sem data', () => {
  assert.equal(proximaDataDoAviso({ datas: ['2026-11-10', '2026-11-18', '2026-12-02'] }, HOJE), HOJE);
  assert.equal(proximaDataDoAviso({ datas: ['2026-11-10', '2026-12-02'] }, HOJE), '2026-12-02');
  assert.equal(proximaDataDoAviso({ datas: ['2026-11-10'] }, HOJE), null);
  assert.equal(proximaDataDoAviso({ data_prevista: '2026-12-02' }, HOJE), '2026-12-02');
  assert.equal(proximaDataDoAviso({ data_prevista: '2026-11-10' }, HOJE), null);
  assert.equal(proximaDataDoAviso({ tipo: 'GERAL' }, HOJE), null);
  // toda terça: de uma quarta, a próxima é a terça seguinte
  const terca = { recorrente: true, aula_chave: 'Terça-201-A', data_prevista: '2026-10-01', data_fim: null };
  assert.equal(proximaDataDoAviso(terca, HOJE), '2026-11-24');
  // toda quarta, hoje é quarta: é hoje
  assert.equal(proximaDataDoAviso({ ...terca, aula_chave: 'Quarta-201-A' }, HOJE), HOJE);
  // começa só em dezembro: a primeira ocorrência depois do início
  assert.equal(proximaDataDoAviso({ ...terca, data_prevista: '2026-12-01' }, HOJE), '2026-12-01');
  // fim da vigência antes da próxima terça
  assert.equal(proximaDataDoAviso({ ...terca, data_fim: '2026-11-20' }, HOJE), null);
});

test('diaDaDataISO e somarDias', () => {
  assert.equal(diaDaDataISO('2026-11-18'), 'Quarta');
  assert.equal(diaDaDataISO('lixo'), null);
  assert.equal(somarDias('2026-11-30', 1), '2026-12-01');
  assert.equal(somarDias('2026-03-01', -1), '2026-02-28');
});
