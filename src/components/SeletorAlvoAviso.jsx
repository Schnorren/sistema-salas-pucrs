import React, { useState, useMemo } from 'react';
import { PERIOD_OPTIONS } from '../../backend_core/utils/timeHelpers';
import { buscarAulasPorNome, diaDaData, horarioDosPeriodos, ordenarPeriodos } from '../utils/aulasDoDia';
import { aulasEscolhidas, datasForaDoDia } from '../utils/alvoAviso';
import { inputStyle, labelStyle } from '../utils/estilosAviso';

// Peças do formulário "Novo registro" que dizem A QUE AULA OU EVENTO o registro
// se refere (EscolhaDoAlvo) e EM QUE DATAS vale (QuandoVale). Servem à
// autorização de chave (obrigatório) e ao aviso/intercorrência (opcional). O
// estado é o de utils/alvoAviso.js, mantido pelo ModalNovoAviso.

const brData = (iso) => iso.split('-').reverse().join('/');

function Segmentos({ opcoes, valor, onChange, rotulo }) {
    return (
        <div role="radiogroup" aria-label={rotulo} style={{ display: 'flex', gap: '6px', marginBottom: '10px', flexWrap: 'wrap' }}>
            {opcoes.map(([v, texto]) => (
                <button key={v} type="button" role="radio" aria-checked={valor === v} onClick={() => onChange(v)} style={{
                    padding: '7px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold',
                    border: `1px solid ${valor === v ? '#3b82f6' : '#334155'}`,
                    background: valor === v ? 'rgba(59,130,246,0.18)' : 'transparent',
                    color: valor === v ? '#bfdbfe' : '#94a3b8'
                }}>{texto}</button>
            ))}
        </div>
    );
}

// Datas avulsas: escolhe no calendário, "Adicionar" e a data vira uma etiqueta.
// `diasAula` = dias da semana que a data precisa ter (aula da grade); null = qualquer.
function ListaDatas({ datas, onChange, hoje, diasAula }) {
    const [nova, setNova] = useState('');
    const [erro, setErro] = useState('');
    const adicionar = () => {
        if (!nova) return;
        if (nova < hoje) { setErro('Essa data já passou.'); return; }
        if (datas.includes(nova)) { setErro('Essa data já está na lista.'); return; }
        if (datas.length >= 60) { setErro('No máximo 60 datas.'); return; }
        setErro('');
        onChange([...datas, nova].sort());
        setNova('');
    };
    return (
        <div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <input type="date" aria-label="Nova data" value={nova} min={hoje} onChange={e => { setNova(e.target.value); setErro(''); }}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); adicionar(); } }}
                    style={{ ...inputStyle, width: 'auto', colorScheme: 'dark' }} />
                <button type="button" onClick={adicionar} disabled={!nova} style={{ padding: '9px 14px', borderRadius: '6px', border: '1px solid #3b82f6', background: 'transparent', color: nova ? '#60a5fa' : '#475569', fontSize: '13px', fontWeight: 'bold', cursor: nova ? 'pointer' : 'not-allowed' }}>+ Adicionar data</button>
            </div>
            {erro && <p style={{ fontSize: '12px', color: '#f87171', margin: '6px 0 0' }}>{erro}</p>}
            {datas.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' }}>
                    {datas.map(d => {
                        const errada = diasAula && diasAula.some(dia => dia !== diaDaData(d));
                        return (
                            <span key={d} title={errada ? `Essa data não cai no dia da aula (${diasAula.join(' / ').toLowerCase()})` : undefined} style={{ fontSize: '12px', padding: '4px 8px', borderRadius: '6px', display: 'flex', gap: '6px', alignItems: 'center', background: errada ? 'rgba(239,68,68,0.15)' : 'rgba(59,130,246,0.15)', border: `1px solid ${errada ? 'rgba(239,68,68,0.5)' : 'rgba(59,130,246,0.4)'}`, color: errada ? '#fca5a5' : '#bfdbfe' }}>
                                {diaDaData(d)?.slice(0, 3).toLowerCase()} {brData(d).slice(0, 5)}
                                <button type="button" aria-label={`Remover ${brData(d)}`} onClick={() => onChange(datas.filter(x => x !== d))} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}>✕</button>
                            </span>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

// Passo "Qual aula?" (ou "Ligar a uma aula ou evento?", se `opcional`).
export function EscolhaDoAlvo({ alvo, setAlvo, grade, opcional, titulo }) {
    const [busca, setBusca] = useState('');
    const mudar = (patch) => setAlvo(a => ({ ...a, ...patch }));
    const resultados = useMemo(() => buscarAulasPorNome(grade?.grade, busca).slice(0, 60), [grade, busca]);
    const grupos = useMemo(() => {
        const m = new Map();
        for (const b of resultados) m.set(b.nomeAula, [...(m.get(b.nomeAula) || []), b]);
        return [...m.entries()];
    }, [resultados]);
    const salas = useMemo(
        () => (grade?.salas || []).map(s => s.numero).sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true })),
        [grade]
    );

    const lista = aulasEscolhidas(alvo);
    const alternar = (b) => setAlvo(a => {
        const n = { ...a.escolhidas };
        if (n[b.chave]) delete n[b.chave]; else n[b.chave] = b;
        return { ...a, escolhidas: n };
    });
    const alternarGrupo = (blocos) => setAlvo(a => {
        const n = { ...a.escolhidas };
        const todas = blocos.every(b => n[b.chave]);
        blocos.forEach(b => { if (todas) delete n[b.chave]; else n[b.chave] = b; });
        return { ...a, escolhidas: n };
    });

    const { sala, periodos, nome } = alvo.evento;
    const mudarEvento = (patch) => mudar({ evento: { ...alvo.evento, ...patch } });
    const alternarPeriodo = (code) => mudarEvento({ periodos: ordenarPeriodos(periodos.includes(code) ? periodos.filter(p => p !== code) : [...periodos, code]) });

    return (
        <div style={{ marginBottom: '16px' }}>
            <label style={labelStyle}>{titulo}</label>
            <Segmentos rotulo={titulo} valor={alvo.modo} onChange={(modo) => mudar({ modo })} opcoes={[
                ...(opcional ? [['NENHUM', 'Nenhuma (aviso geral)']] : []),
                ['AULA', 'Aula da grade'],
                ['EVENTO', 'Evento fora da grade']
            ]} />

            {alvo.modo === 'AULA' && (
                <>
                    <input autoFocus value={busca} onChange={e => setBusca(e.target.value)} placeholder="Digite o nome da aula, o código ou a sala…" style={inputStyle} />
                    {busca.trim() && (
                        <div style={{ marginTop: '8px', maxHeight: '220px', overflowY: 'auto', border: '1px solid #334155', borderRadius: '6px', background: '#0f172a' }}>
                            {grupos.length === 0 ? (
                                <p style={{ fontSize: '13px', color: '#64748b', margin: 0, padding: '10px 12px' }}>Nenhuma aula encontrada na grade deste prédio. Se for um evento que ainda não está na grade, use "Evento fora da grade".</p>
                            ) : grupos.map(([nomeAula, blocos]) => (
                                <div key={nomeAula} style={{ borderBottom: '1px solid #1e293b' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', padding: '8px 12px 2px' }}>
                                        <b style={{ fontSize: '13px', color: '#f1f5f9' }}>{nomeAula}</b>
                                        {blocos.length > 1 && <button type="button" onClick={() => alternarGrupo(blocos)} style={{ background: 'none', border: 'none', color: '#60a5fa', fontSize: '12px', cursor: 'pointer', whiteSpace: 'nowrap' }}>marcar todas ({blocos.length})</button>}
                                    </div>
                                    {blocos.map(b => (
                                        <label key={b.chave} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '5px 12px', fontSize: '13px', color: '#cbd5e1', cursor: 'pointer' }}>
                                            <input type="checkbox" checked={!!alvo.escolhidas[b.chave]} onChange={() => alternar(b)} />
                                            <span>Sala <b>{b.sala}</b> · {b.dia} · <b>{b.periodos.join('')}</b> <span style={{ color: '#64748b' }}>({b.inicio}–{b.fim})</span></span>
                                        </label>
                                    ))}
                                </div>
                            ))}
                        </div>
                    )}
                    {lista.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' }}>
                            {lista.map(b => (
                                <span key={b.chave} style={{ fontSize: '12px', padding: '4px 8px', borderRadius: '6px', background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.4)', color: '#bfdbfe', display: 'flex', gap: '6px', alignItems: 'center' }}>
                                    {b.nomeAula} · {b.sala} · {b.dia} · {b.periodos.join('')}
                                    <button type="button" aria-label="Remover aula" onClick={() => alternar(b)} style={{ background: 'none', border: 'none', color: '#93c5fd', cursor: 'pointer', padding: 0 }}>✕</button>
                                </span>
                            ))}
                        </div>
                    )}
                </>
            )}

            {alvo.modo === 'EVENTO' && (
                <div>
                    <input value={nome} onChange={e => mudarEvento({ nome: e.target.value })} maxLength={120} placeholder="Nome do evento — Ex: Aula magna da Escola de Saúde" style={inputStyle} />
                    <select aria-label="Sala do evento" value={sala} onChange={e => mudarEvento({ sala: e.target.value })} style={{ ...inputStyle, marginTop: '8px' }}>
                        <option value="">{grade ? 'Escolha a sala…' : 'Carregando salas…'}</option>
                        {salas.map(n => <option key={n} value={n}>Sala {n}</option>)}
                    </select>
                    <div style={{ marginTop: '10px', fontSize: '12px', color: '#94a3b8' }}>Períodos {periodos.length > 0 && <span style={{ color: '#cbd5e1' }}>· {horarioDosPeriodos(periodos)}</span>}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '6px' }}>
                        {PERIOD_OPTIONS.map(p => {
                            const on = periodos.includes(p.code);
                            return (
                                <button key={p.code} type="button" aria-pressed={on} title={p.lb} onClick={() => alternarPeriodo(p.code)} style={{ minWidth: '36px', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', fontFamily: 'var(--mono, monospace)', border: `1px solid ${on ? '#3b82f6' : '#334155'}`, background: on ? '#3b82f6' : 'transparent', color: on ? '#fff' : '#94a3b8' }}>{p.code}</button>
                            );
                        })}
                    </div>
                    <p style={{ fontSize: '12px', color: '#64748b', margin: '10px 0 0' }}>Quando o PDF da semana trouxer o evento nessa sala e nesses períodos, o selo aparece sozinho na Linha do tempo.</p>
                </div>
            )}
        </div>
    );
}

// Passo "Até quando vale?" (aula da grade) ou "Em que datas?" (evento).
export function QuandoVale({ alvo, setAlvo, hoje, titulo, resumo }) {
    const mudar = (patch) => setAlvo(a => ({ ...a, ...patch }));
    if (alvo.modo === 'NENHUM') return null;
    const inicio = alvo.vigencia === 'DATA' ? alvo.dataInicio : (alvo.dataInicio || hoje);
    const dias = [...new Set(aulasEscolhidas(alvo).map(b => b.dia))];
    const diaDaDataEscolhida = diaDaData(inicio);
    const diaConfere = alvo.vigencia !== 'DATA' || !inicio || dias.every(d => d === diaDaDataEscolhida);
    const foraDoDia = alvo.vigencia === 'DATAS' ? datasForaDoDia(alvo) : [];

    return (
        <div style={{ marginBottom: '16px' }}>
            <label style={labelStyle}>{alvo.modo === 'EVENTO' ? titulo.evento : titulo.aula}</label>
            {alvo.modo === 'EVENTO' ? (
                <ListaDatas datas={alvo.datas} onChange={(datas) => mudar({ datas })} hoje={hoje} diasAula={null} />
            ) : (
                <>
                    {[['DATA', 'Só em uma data'], ['DATAS', 'Em várias datas (escolho uma a uma)'], ['PERIODO', 'Toda semana, de uma data até outra'], ['INDETERMINADO', 'Por tempo indeterminado (até eu encerrar)']].map(([v, rotulo]) => (
                        <label key={v} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#e2e8f0', padding: '3px 0', cursor: 'pointer' }}>
                            <input type="radio" name="vigencia" checked={alvo.vigencia === v} onChange={() => mudar({ vigencia: v })} /> {rotulo}
                        </label>
                    ))}
                    <div style={{ marginTop: '10px' }}>
                        {alvo.vigencia === 'DATAS' ? (
                            <ListaDatas datas={alvo.datas} onChange={(datas) => mudar({ datas })} hoje={hoje} diasAula={dias.length ? dias : null} />
                        ) : (
                            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '12px', color: '#94a3b8' }}>{alvo.vigencia === 'DATA' ? 'Data' : 'A partir de'}</span>
                                <input type="date" value={inicio} min={alvo.vigencia === 'DATA' ? undefined : hoje} onChange={e => mudar({ dataInicio: e.target.value })} required style={{ ...inputStyle, width: 'auto', colorScheme: 'dark' }} />
                                {alvo.vigencia === 'PERIODO' && (<>
                                    <span style={{ fontSize: '12px', color: '#94a3b8' }}>até</span>
                                    <input type="date" value={alvo.dataFim} min={inicio || undefined} onChange={e => mudar({ dataFim: e.target.value })} required style={{ ...inputStyle, width: 'auto', colorScheme: 'dark' }} />
                                </>)}
                            </div>
                        )}
                    </div>
                    {!diaConfere && <p style={{ fontSize: '12px', color: '#f87171', margin: '8px 0 0' }}>Essa data cai numa {diaDaDataEscolhida?.toLowerCase()}, mas a aula é de {dias.join(' / ').toLowerCase()}.</p>}
                    {foraDoDia.length > 0 && <p style={{ fontSize: '12px', color: '#f87171', margin: '8px 0 0' }}>Há data que não cai no dia da aula ({dias.join(' / ').toLowerCase()}): remova as marcadas em vermelho.</p>}
                </>
            )}
            {resumo && <p style={{ fontSize: '13px', color: '#86efac', margin: '12px 0 0' }}>{resumo}</p>}
        </div>
    );
}
