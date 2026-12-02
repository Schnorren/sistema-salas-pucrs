// Prédio e sala de destino de uma troca são texto livre, e é comum digitarem
// "Prédio 20" / "Sala 200". Como as telas e o cartaz já escrevem "Prédio" e
// "Sala" antes do valor, saía "Prédio Prédio 20". Aqui a palavra repetida do
// começo é retirada — só ela: "Salão Nobre" e "Auditório" ficam como estão.

// A palavra só vale se não for o começo de outra ("sala200" sim, "Salão" não).
const FIM = '(?![\\p{L}])[\\s.:ºª°-]*(?:n[ºo°.]\\s*)?';
const PREFIXO_PREDIO = new RegExp(`^(?:(?:pr[eé]dio|pr[eé]d|prd|p(?=[\\s.]*\\d))${FIM})+`, 'iu');
const PREFIXO_SALA = new RegExp(`^(?:(?:sala|sl|s(?=\\.\\s*\\d))${FIM})+`, 'iu');

const limpar = (valor, prefixo) => String(valor ?? '').trim().replace(prefixo, '').trim();

export const limparPredio = (valor) => limpar(valor, PREFIXO_PREDIO);
export const limparSala = (valor) => limpar(valor, PREFIXO_SALA);
