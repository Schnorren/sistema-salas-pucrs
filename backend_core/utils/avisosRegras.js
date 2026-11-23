// Regras de DATA dos registros do Mural (autorização de chave e aviso ligado a
// uma aula ou evento). Puro e compartilhado front+back, como o timeHelpers:
// o service ordena/encerra com elas e as telas usam as mesmas para o "Hoje".
//
// Um registro tem vigência por:
//   datas[]      datas avulsas ("3/12, 10/12 e 17/12") — quando existe, só vale nelas
//   data_prevista início; sozinha = uma data só (formato antigo e "só uma data")
//   data_fim     fim; com recorrente = toda semana no dia da aula_chave até aqui
//   recorrente   true = toda semana (data_fim vazio = por tempo indeterminado)
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

const paraUTC = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };

// "2026-11-18" → "Quarta" (sem fuso)
export const diaDaDataISO = (iso) => (ISO.test(String(iso || '')) ? DIAS[paraUTC(iso).getUTCDay()] : null);

export function somarDias(iso, n) {
    const d = paraUTC(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
}

// Datas avulsas do registro, ordenadas e sem repetição; null se não tem.
export function datasDoAviso(aviso) {
    if (!Array.isArray(aviso?.datas)) return null;
    const lista = [...new Set(aviso.datas.filter((d) => ISO.test(String(d))))].sort();
    return lista.length ? lista : null;
}

// Último dia em que o registro vale; null = não vence (indeterminado ou sem data).
export function ultimaDataDoAviso(aviso) {
    const datas = datasDoAviso(aviso);
    if (datas) return datas[datas.length - 1];
    if (aviso?.recorrente) return aviso.data_fim || null;
    return aviso?.data_fim || aviso?.data_prevista || null;
}

// Vencido: a última data já passou. Vale o dia todo da última data.
export function avisoExpirado(aviso, hojeISO) {
    const fim = ultimaDataDoAviso(aviso);
    return typeof fim === 'string' && ISO.test(fim) && fim < hojeISO;
}

// O registro vale em `dataISO`? (só a data; casar com a aula é com avisoVale)
export function valeNaData(aviso, dataISO) {
    const datas = datasDoAviso(aviso);
    if (datas) return datas.includes(dataISO);
    const inicio = String(aviso?.data_prevista || '');
    if (!ISO.test(inicio)) return false;
    if (!aviso.recorrente) return dataISO === inicio;
    return dataISO >= inicio && (!aviso.data_fim || dataISO <= aviso.data_fim);
}

// Próxima data (hoje incluso) em que o registro vale; null se não tem mais
// nenhuma ou se não tem data (aviso geral sem aula).
export function proximaDataDoAviso(aviso, hojeISO) {
    const datas = datasDoAviso(aviso);
    if (datas) return datas.find((d) => d >= hojeISO) || null;
    const inicio = String(aviso?.data_prevista || '');
    if (!ISO.test(inicio)) return null;
    if (!aviso.recorrente) return inicio >= hojeISO ? inicio : null;
    const dia = String(aviso.aula_chave || '').split('-')[0];
    if (!DIAS.includes(dia)) return null;
    let d = inicio > hojeISO ? inicio : hojeISO;
    for (let i = 0; i < 7 && diaDaDataISO(d) !== dia; i++) d = somarDias(d, 1);
    return diaDaDataISO(d) === dia && (!aviso.data_fim || d <= aviso.data_fim) ? d : null;
}
