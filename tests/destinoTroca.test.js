// Destino da troca de sala (src/utils/destinoTroca.js): "Prédio 20"/"Sala 200"
// digitados no campo não podem sair como "Prédio Prédio 20".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limparPredio, limparSala } from '../src/utils/destinoTroca.js';
import { trocasVigentes } from '../src/utils/aulasDoDia.js';

test('tira a palavra "prédio" repetida', () => {
  for (const v of ['20', 'predio 20', 'Prédio 20', 'PRÉDIO 20', 'prédio20', 'Prédio: 20', 'Prédio nº 20', 'Pred. 20', 'prd 20', 'P.20', 'P 20', 'prédio prédio 20']) {
    assert.equal(limparPredio(v), '20', v);
  }
});

test('tira a palavra "sala" repetida', () => {
  for (const v of ['200', 'sala 200', 'Sala 200', 'SALA200', 'sala: 200', 'Sala nº 200', 'sl 200', 'Sl.200', 'S.200', 'sala sala 200']) {
    assert.equal(limparSala(v), '200', v);
  }
});

test('número escrito por extenso, abreviado ou com pontuação', () => {
  const variacoes = (w) => [
    `${w} número 20`, `${w} numero 20`, `${w} núm 20`, `${w} num. 20`, `${w} nro 20`, `${w} nr. 20`, `${w} n° 20`, `${w} no 20`,
    `${w} n 20`, `${w}s 20`, `${w} do 20`, `${w} de 20`, `${w} #20`, `${w}-20`, `${w}_20`, `${w}=20`, `${w}/20`, `${w} - 20`,
    `${w}   20`, `${w} 20.`, `${w} 20,`, `(${w} 20)`, `#20`, `nº 20`, `número 20`, `20 ${w}`, `  ${w.toUpperCase()} Nº20  `,
  ];
  for (const w of ['prédio', 'predio', 'Prédio']) for (const v of variacoes(w)) assert.equal(limparPredio(v), '20', v);
  for (const w of ['sala', 'Sala']) for (const v of variacoes(w)) assert.equal(limparSala(v), '20', v);
  assert.equal(limparSala('sala de aula 200'), '200');
  assert.equal(limparPredio('Pre\u0301dio 20'), '20'); // acento decomposto (colado de outro programa)
});

test('prédio e sala escritos juntos num campo só', () => {
  for (const v of ['prédio 20 sala 200', 'Predio 20, Sala 200', 'prédio 20 - sala 200', '20 sala 200']) {
    assert.equal(limparPredio(v), '20', v);
    assert.equal(limparSala(v), '200', v);
  }
});

test('nomes que não são a palavra repetida ficam como estão', () => {
  assert.equal(limparSala('Salão Nobre'), 'Salão Nobre');
  assert.equal(limparSala('Auditório Térreo'), 'Auditório Térreo');
  assert.equal(limparSala('S200'), 'S200');
  assert.equal(limparPredio('Parque Esportivo'), 'Parque Esportivo');
  assert.equal(limparPredio('Living 360'), 'Living 360');
  assert.equal(limparSala('sala'), '');
  assert.equal(limparSala('203A'), '203A');
  assert.equal(limparSala('200/201'), '200/201');
  assert.equal(limparSala('Auditório (térreo)'), 'Auditório (térreo)');
  assert.equal(limparPredio('32 Bloco B'), '32 Bloco B');
  assert.equal(limparPredio(undefined), '');
});

test('troca já gravada com o texto duplicado sai limpa para todas as telas', () => {
  const registro = { aula_unique_key: 'Segunda-205-L', semana: '2026-12-07', predio_destino: 'Prédio 20', sala_destino: 'sala 200' };
  const vigentes = trocasVigentes([registro], [{ dia: 'Segunda', semana: '2026-12-07' }]);
  assert.equal(vigentes['Segunda-205-L'].predio_destino, '20');
  assert.equal(vigentes['Segunda-205-L'].sala_destino, '200');
});
