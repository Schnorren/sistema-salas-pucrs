import React, { useState } from 'react';
import { useUI } from '../contexts/UIContext';
import { getDataSaoPaulo } from '../../backend_core/utils/timeHelpers';
import { useGrade } from '../hooks/useGrade';
import { alvoInicial, aulasEscolhidas, erroDoAlvo, payloadDoAlvo, descricaoDeQuando } from '../utils/alvoAviso';
import { EscolhaDoAlvo, QuandoVale } from './SeletorAlvoAviso';
import { inputStyle, labelStyle } from '../utils/estilosAviso';

export default function ModalNovoAviso({ onClose, onSave, isPending, predioId }) {
    const { toast } = useUI();
    const [tipo, setTipo] = useState('CHAVE');
    const [formData, setFormData] = useState({});
    const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

    // Os dois tipos dizem a que aula ou evento se referem e em que datas: na
    // autorização de chave é obrigatório (aula da grade ou evento fora da grade);
    // no aviso/intercorrência é opcional ("Nenhuma" = aviso geral, como sempre foi).
    const { dados: grade } = useGrade(predioId || '');
    const [alvo, setAlvo] = useState(() => alvoInicial('AULA'));
    const hoje = (() => { const d = getDataSaoPaulo(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();

    const trocarTipo = (novo) => {
        setTipo(novo);
        // chave sempre tem alvo; aviso começa sem (e sai de "Nenhuma" só se a pessoa quiser)
        setAlvo(a => (novo === 'GERAL' ? (a.modo === 'AULA' && !aulasEscolhidas(a).length ? { ...a, modo: 'NENHUM' } : a) : (a.modo === 'NENHUM' ? { ...a, modo: 'AULA' } : a)));
    };

    const resumo = (() => {
        if (tipo !== 'CHAVE' || !formData.aluno_nome?.trim() || erroDoAlvo(alvo, hoje)) return '';
        const quando = descricaoDeQuando(alvo, hoje);
        if (!quando) return '';
        const salas = alvo.modo === 'EVENTO' ? alvo.evento.sala : [...new Set(aulasEscolhidas(alvo).map(b => b.sala))].join(', ');
        return `🔑 ${formData.aluno_nome.trim()} poderá retirar a chave da sala ${salas} ${quando}.`;
    })();

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isPending) return;

        // Envia só os campos do tipo ativo — alternar entre as abas não pode
        // vazar campos de CHAVE num aviso GERAL (e vice-versa).
        const erro = erroDoAlvo(alvo, hoje);
        if (erro) { toast.error(erro); return; }
        if (tipo === 'CHAVE') {
            onSave({ tipo, aluno_nome: formData.aluno_nome, descricao: formData.obs, ...payloadDoAlvo(alvo, hoje) });
            return;
        }
        onSave({
            tipo,
            titulo: formData.titulo,
            prioridade: formData.prioridade || 'NORMAL',
            descricao: formData.descricao,
            ...payloadDoAlvo(alvo, hoje)
        });
    };

    const overlayStyle = {
        position: 'fixed',
        top: 0, left: 0, width: '100vw', height: '100vh',
        backgroundColor: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(3px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 99999
    };

    return (
        <div style={overlayStyle}>
            <div style={{
                background: '#1e293b', borderRadius: '12px',
                border: '1px solid #334155', width: '640px', maxWidth: '95%', maxHeight: '92vh', overflowY: 'auto',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)'
            }}>
                <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid #334155', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ fontSize: '16px', fontWeight: 'bold', margin: 0, color: '#f8fafc' }}>Novo Registro</h2>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '20px', color: '#64748b', lineHeight: 1 }}>✕</button>
                </div>

                <div style={{ padding: '20px 24px 0' }}>
                    <div style={{ display: 'flex', gap: '8px', background: '#0f172a', borderRadius: '8px', padding: '4px', border: '1px solid #1e293b' }}>
                        {[['CHAVE', 'Autorização de Chave'], ['GERAL', 'Aviso / Intercorrência']].map(([val, label]) => (
                            <button key={val} type="button" onClick={() => trocarTipo(val)} style={{
                                flex: 1, padding: '10px', border: 'none',
                                borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold',
                                background: tipo === val ? '#3b82f6' : 'transparent',
                                color: tipo === val ? '#ffffff' : '#94a3b8',
                                transition: 'all 0.2s'
                            }}>{label}</button>
                        ))}
                    </div>
                </div>

                <form onSubmit={handleSubmit}>
                    <div style={{ padding: '24px' }}>
                        {tipo === 'CHAVE' && (
                            <>
                                <EscolhaDoAlvo alvo={alvo} setAlvo={setAlvo} grade={grade} titulo="1. Qual aula ou evento?" />

                                <div style={{ marginBottom: '16px' }}>
                                    <label style={labelStyle}>2. Quem vai retirar a chave?</label>
                                    <input name="aluno_nome" placeholder="Ex: Julia Machado (professora substituta)" required onChange={handleChange} style={inputStyle} />
                                    <input name="obs" placeholder="Observação (opcional) — Ex: assume no lugar da Profa. X, licença maternidade" maxLength={500} onChange={handleChange} style={{ ...inputStyle, marginTop: '8px' }} />
                                </div>

                                <QuandoVale alvo={alvo} setAlvo={setAlvo} hoje={hoje} resumo={resumo} titulo={{ aula: '3. Até quando vale?', evento: '3. Em que datas?' }} />
                            </>
                        )}

                        {tipo === 'GERAL' && (
                            <>
                                <div style={{ marginBottom: '16px' }}>
                                    <label style={labelStyle}>Título do Aviso</label>
                                    <input name="titulo" placeholder="Ex: Projetor da sala 302 com defeito" required onChange={handleChange} style={inputStyle} />
                                </div>
                                <div style={{ marginBottom: '16px' }}>
                                    <label style={labelStyle}>Nível de Prioridade</label>
                                    <select name="prioridade" required onChange={handleChange} style={inputStyle}>
                                        <option value="NORMAL">Normal</option>
                                        <option value="ALTA">Alta (Urgente)</option>
                                        <option value="BAIXA">Baixa</option>
                                    </select>
                                </div>
                                <div style={{ marginBottom: '16px' }}>
                                    <label style={labelStyle}>Descrição Completa</label>
                                    <textarea name="descricao" placeholder="Descreva o problema ou recado com detalhes..." required rows="4" onChange={handleChange} style={{ ...inputStyle, resize: 'vertical' }} />
                                </div>

                                <EscolhaDoAlvo alvo={alvo} setAlvo={setAlvo} grade={grade} opcional titulo="Ligar a uma aula ou evento? (opcional)" />
                                <QuandoVale alvo={alvo} setAlvo={setAlvo} hoje={hoje} titulo={{ aula: 'Em que data o aviso vale?', evento: 'Em que datas o aviso vale?' }} />
                            </>
                        )}
                    </div>

                    <div style={{ padding: '16px 24px', borderTop: '1px solid #334155', display: 'flex', justifyContent: 'flex-end', gap: '12px', background: 'rgba(0,0,0,0.1)', borderRadius: '0 0 12px 12px' }}>
                        <button type="button" onClick={onClose} style={{ padding: '10px 18px', border: '1px solid #475569', borderRadius: '6px', background: 'transparent', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold', color: '#cbd5e1' }}>
                            Cancelar
                        </button>
                        <button type="submit" disabled={isPending} style={{ padding: '10px 24px', border: 'none', borderRadius: '6px', background: isPending ? '#1d4ed8' : '#3b82f6', color: '#fff', cursor: isPending ? 'not-allowed' : 'pointer', fontSize: '14px', fontWeight: 'bold' }}>
                            {isPending ? 'Salvando...' : 'Salvar Registro'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}