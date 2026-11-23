// Estado do formulário "Novo registro" do Mural (src/utils/alvoAviso.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alvoInicial, erroDoAlvo, payloadDoAlvo, descricaoDeQuando } from '../src/utils/alvoAviso.js';

const HOJE = '2026-11-18'; // quarta
const quarta = { chave: 'Quarta-201-A', nomeAula: 'CÁLCULO I', periodos: ['A', 'B'], dia: 'Quarta', sala: '201' };
const comAula = (extra = {}) => ({ ...alvoInicial('AULA'), escolhidas: { [quarta.chave]: quarta }, ...extra });
const comEvento = (extra = {}) => ({ ...alvoInicial('EVENTO'), evento: { sala: '305', periodos: ['F', 'E'], nome: ' Aula magna ' }, datas: ['2026-12-03'], ...extra });

test('sem alvo (aviso geral): sem erro e nada a enviar', () => {
  assert.equal(erroDoAlvo(alvoInicial('NENHUM'), HOJE), null);
  assert.deepEqual(payloadDoAlvo(alvoInicial('NENHUM'), HOJE), {});
});

test('aula da grade: exige aula e confere o dia da semana', () => {
  assert.match(erroDoAlvo(alvoInicial('AULA'), HOJE), /aula/i);
  assert.match(erroDoAlvo(comAula({ dataInicio: '' }), HOJE), /data/i);
  assert.match(erroDoAlvo(comAula({ dataInicio: '2026-11-19' }), HOJE), /quarta/i); // quinta
  assert.equal(erroDoAlvo(comAula({ dataInicio: '2026-11-25' }), HOJE), null);
});

test('aula da grade em várias datas: cada data tem de cair no dia da aula', () => {
  assert.match(erroDoAlvo(comAula({ vigencia: 'DATAS', datas: [] }), HOJE), /data/i);
  assert.match(erroDoAlvo(comAula({ vigencia: 'DATAS', datas: ['2026-12-02', '2026-12-03'] }), HOJE), /03\/12/);
  const ok = comAula({ vigencia: 'DATAS', datas: ['2026-12-09', '2026-12-02'] });
  assert.equal(erroDoAlvo(ok, HOJE), null);
  assert.deepEqual(payloadDoAlvo(ok, HOJE), {
    aulas: [{ chave: 'Quarta-201-A', nome_aula: 'CÁLCULO I', periodos: 'AB' }],
    vigencia: 'DATAS', datas: ['2026-12-02', '2026-12-09'],
  });
});

test('aula da grade, de-até e indeterminado: começa hoje se não houver data', () => {
  assert.match(erroDoAlvo(comAula({ vigencia: 'PERIODO' }), HOJE), /final/i);
  assert.match(erroDoAlvo(comAula({ vigencia: 'PERIODO', dataFim: '2026-11-01' }), HOJE), /final/i);
  const p = comAula({ vigencia: 'PERIODO', dataFim: '2026-12-16' });
  assert.equal(erroDoAlvo(p, HOJE), null);
  assert.equal(payloadDoAlvo(p, HOJE).data_inicio, HOJE);
  assert.equal(payloadDoAlvo(p, HOJE).data_fim, '2026-12-16');
  const i = comAula({ vigencia: 'INDETERMINADO' });
  assert.equal(erroDoAlvo(i, HOJE), null);
  assert.equal(payloadDoAlvo(i, HOJE).data_fim, undefined);
});

test('evento fora da grade: sala, períodos, nome e datas; payload normalizado', () => {
  assert.equal(erroDoAlvo(comEvento(), HOJE), null);
  assert.match(erroDoAlvo(comEvento({ evento: { sala: '', periodos: ['E'], nome: 'x' } }), HOJE), /sala/i);
  assert.match(erroDoAlvo(comEvento({ evento: { sala: '1', periodos: [], nome: 'x' } }), HOJE), /per[ií]odos/i);
  assert.match(erroDoAlvo(comEvento({ evento: { sala: '1', periodos: ['E'], nome: ' ' } }), HOJE), /nome/i);
  assert.match(erroDoAlvo(comEvento({ datas: [] }), HOJE), /data/i);
  assert.match(erroDoAlvo(comEvento({ datas: ['2026-11-01'] }), HOJE), /passou/i);
  assert.deepEqual(payloadDoAlvo(comEvento(), HOJE), { evento: { sala: '305', periodos: 'EF', nome: 'Aula magna' }, datas: ['2026-12-03'] });
});

test('descricaoDeQuando', () => {
  assert.equal(descricaoDeQuando(comEvento({ datas: ['2026-12-10', '2026-12-03', '2026-12-17'] }), HOJE), 'em 03/12/2026, 10/12/2026 e 17/12/2026');
  assert.equal(descricaoDeQuando(comEvento(), HOJE), 'em 03/12/2026');
  assert.equal(descricaoDeQuando(comAula({ dataInicio: '2026-11-25' }), HOJE), 'em 25/11/2026');
  assert.equal(descricaoDeQuando(comAula({ vigencia: 'INDETERMINADO' }), HOJE), 'toda semana (quarta), por tempo indeterminado');
});
