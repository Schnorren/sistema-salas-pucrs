// Cartaz de troca de sala (src/utils/cartazTroca.js): data da aula impressa,
// escape de tudo que vem do formulário/banco e marca do prédio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarHtmlCartaz } from '../src/utils/cartazTroca.js';

const base = {
  nomeAula: 'BRANDED CONTENT', codCred: '97316-04/1', professor: '', predioDestino: '32', salaDestino: '410',
  salaOrigem: '205', periodos: 'LM', horario: '19:15 às 20:45', dia: 'Segunda', dataAula: '2026-11-09',
  nomePredio: 'Prédio 15 - Living 360', logos: { pucrs: '/pucrs.jpeg', living360: '/living.jpeg' }, geradoEm: '05/11/2026 10:00',
};

test('cartaz traz a data da aula (PT e EN) e só os períodos que mudam', () => {
  const html = gerarHtmlCartaz(base);
  assert.match(html, /Segunda-feira, 09\/11\/2026 &nbsp;·&nbsp; PERÍODOS: LM &nbsp;·&nbsp; 19:15 às 20:45/);
  assert.match(html, /Monday, November 9, 2026 only · Periods: LM \(19:15 to 20:45\)/);
  // Prédio primeiro, depois sala — também na linha em inglês
  assert.match(html, /Prédio<\/div>\s*<div class="destino-numero"[^>]*>32<\/div>[\s\S]*Sala<\/div>\s*<div class="destino-numero"[^>]*>410<\/div>/);
  assert.match(html, /to Building 32, Room 410/);
  assert.match(html, /Sala 205/);
  assert.match(html, /COD \/ CRED/);
  assert.doesNotMatch(html, /PROFESSOR/); // campo vazio não aparece
});

test('cartaz escapa dados do formulário e do banco', () => {
  const html = gerarHtmlCartaz({ ...base, nomeAula: '<img src=x onerror=alert(1)>', salaDestino: '"><script>x</script>', professor: "O'Neil & Cia" });
  assert.doesNotMatch(html, /<img src=x/);
  assert.doesNotMatch(html, /<script>x/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /O&#39;Neil &amp; Cia/);
});

test('logo do Living 360 só no prédio 15; nos outros, o nome do prédio', () => {
  assert.match(gerarHtmlCartaz(base), /<img class="header-logo-living360"/);
  const outro = gerarHtmlCartaz({ ...base, nomePredio: 'Prédio 32 <b>' });
  assert.doesNotMatch(outro, /<img class="header-logo-living360"/);
  assert.match(outro, /<div class="header-predio">Prédio 32 &lt;b&gt;<\/div>/);
});

test('aviso opcional: só aparece quando preenchido, escapado', () => {
  assert.doesNotMatch(gerarHtmlCartaz(base), /<div class="aviso-box">/);
  assert.doesNotMatch(gerarHtmlCartaz({ ...base, aviso: '   ' }), /<div class="aviso-box">/);
  const html = gerarHtmlCartaz({ ...base, aviso: 'Ponto de encontro na <Panvel>' });
  assert.match(html, /<div class="aviso-texto">Ponto de encontro na &lt;Panvel&gt;<\/div>/);
});

test('destino com texto longo usa letra menor', () => {
  const html = gerarHtmlCartaz({ ...base, salaDestino: 'Auditório Térreo' });
  assert.match(html, /style="font-size: 130px">32</);
  assert.match(html, /style="font-size: 34px">Auditório Térreo</);
});

test('não haverá aula: sem destino, com data em destaque e linha em inglês própria', () => {
  const html = gerarHtmlCartaz({ ...base, semAula: true, predioDestino: '', salaDestino: '', aviso: 'Aula recuperada depois' });
  assert.match(html, /Atenção — Aviso de Aula/);
  assert.match(html, /<div class="sem-aula-texto">Não haverá<br>aula<\/div>/);
  assert.match(html, /<div class="sem-aula-data">Segunda-feira, 09\/11\/2026<\/div>/);
  assert.match(html, /There will be NO CLASS in Room 205 · Monday, November 9, 2026 only/);
  assert.match(html, /<div class="aviso-texto">Aula recuperada depois<\/div>/);
  assert.doesNotMatch(html, /Foi transferida|Sala de Origem|<div class="destino-grade">/);
});
