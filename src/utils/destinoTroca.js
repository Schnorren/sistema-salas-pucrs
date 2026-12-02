// Prédio e sala de destino de uma troca são texto livre, e é comum digitarem
// "Prédio 20" / "Sala 200". Como as telas e o cartaz já escrevem "Prédio" e
// "Sala" antes do valor, saía "Prédio Prédio 20". Aqui sobra só o que importa:
// a palavra repetida (e o "nº"/"número" junto) sai; "Salão Nobre" e
// "Auditório" ficam como estão.
//
// Também daqui saem os textos curtos de um registro de trocas_sala, que pode ser
// uma troca de sala ou um "não haverá aula" (`cancelada`, sem destino).

const SEPARADOR = '[\\s.:;,#=/_(ºª°–-]*';
const PALAVRA_PREDIO = 'pr[eé]dios?|pr[eé]d|prd|p(?=[\\s.]*\\d)';
const PALAVRA_SALA = 'salas?|sl|s(?=\\.\\s*\\d)';
// "número", "nº", "de aula"... só saem quando vem um número depois.
const ENCHIMENTO = `(?:n[uú]mero|n[uú]m|nro|nr|n[º°o]|n|de aula|do|da|de)(?=${SEPARADOR}\\d)`;
// Uma palavra só vale se não for o começo de outra ("sala200" sim, "Salão" não).
const prefixo = (palavra) => new RegExp(`^(?:${SEPARADOR}(?:(?:${palavra})(?![a-zà-ÿ])|${ENCHIMENTO}))+`, 'iu');
// "20 prédio" / "200 sala"
const sufixo = (palavra) => new RegExp(`(?<=\\d)[\\s,;–-]*(?:${palavra})$`, 'iu');

// "prédio 20 sala 200" inteiro num campo só: cada campo fica com a sua parte.
const OS_DOIS = new RegExp(
  `^(?:(?:${PALAVRA_PREDIO})(?![a-zà-ÿ])|${ENCHIMENTO}|${SEPARADOR})*(\\d+[a-z]?)[\\s,;/–-]+((?:salas?|sl)(?![a-zà-ÿ]).*\\d.*)$`, 'iu');

const limpar = (valor, palavra) => {
  let texto = String(valor ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (/^\(.*\)$/.test(texto)) texto = texto.slice(1, -1);
  return texto
    .replace(prefixo(palavra), '')
    .replace(new RegExp(`^${SEPARADOR}(?=\\d)`, 'u'), '')
    .replace(/[\s.,;:–-]+$/, '')
    .replace(sufixo(palavra), '')
    .trim();
};

export const limparPredio = (valor) => {
  const texto = String(valor ?? '').trim();
  return limpar(texto.match(OS_DOIS)?.[1] ?? texto, PALAVRA_PREDIO);
};

export const limparSala = (valor) => {
  const texto = String(valor ?? '').trim();
  return limpar(texto.match(OS_DOIS)?.[2] ?? texto, PALAVRA_SALA);
};

// Rótulo das células da grade (pouco espaço).
export const seloDaTroca = (registro, separador = ' · ') =>
  registro.cancelada ? '🚫 Sem aula' : `🔁 P.${registro.predio_destino}${separador}SL.${registro.sala_destino}`;

// Frase para painéis e leitores de tela.
export const resumoDaTroca = (registro) =>
  registro.cancelada ? 'Não haverá aula' : `Trocada para o prédio ${registro.predio_destino} · sala ${registro.sala_destino}`;
