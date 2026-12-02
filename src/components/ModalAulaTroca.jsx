import { useCelular } from '../hooks/useCelular';
import { horarioDosPeriodos, dataPorExtenso, vigenciaDoAviso } from '../utils/aulasDoDia';
import { resumoDaTroca } from '../utils/destinoTroca';
import { OVERLAY, CARTAO, BOTAO, BOTAO_PRIMARIO, BOTAO_PERIGO } from '../utils/estilosModalTroca';

// Detalhes de uma aula da Linha do tempo (clique na grade) — como numa
// agenda: clicar MOSTRA a aula; trocar de sala é um botão explícito. Também
// serve ao balcão para confirmar a aula, por isso abre para todo mundo; as
// ações de escrita só aparecem com 'edicao_grade' (canEditGrade).
//
// aula = bloco de blocoDaChave() + { data, semana } da ocorrência exibida.
// No celular abre como painel que sobe de baixo (classes modal-* em
// src/celular.css) e sem "Reimprimir": o aviso sai pelo computador.
export default function ModalAulaTroca({ aula, registros = [], temLivres, chaves = [], avisos = [], canEditGrade, desfazendo, onFechar, onTrocar, onDesfazer, onImprimir }) {
  const celular = useCelular(); // painel que sobe: tocar fora fecha (só no celular)
  const temTroca = registros.length > 0;

  return (
    <div className="modal-folha" style={OVERLAY} role="dialog" aria-modal="true" aria-labelledby="titulo-aula-troca" onClick={celular ? onFechar : undefined}>
      <div className="modal-cartao" style={{ ...CARTAO, width: '560px' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px' }}>
          <h2 id="titulo-aula-troca" style={{ margin: 0, color: 'var(--text)', fontSize: '1.2rem', lineHeight: 1.3 }}>
            {aula.nomeAula || aula.nome}
          </h2>
          {aula.codCred && (
            <span style={{ fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>{aula.codCred}</span>
          )}
        </div>

        <div style={{ marginTop: '10px', fontSize: '13px', color: 'var(--text)', lineHeight: 1.7 }}>
          <div><b>Sala {aula.sala}</b> · {dataPorExtenso(aula.dia, aula.data)}</div>
          <div style={{ color: 'var(--muted)' }}>
            Períodos <b style={{ fontFamily: 'var(--mono)', color: 'var(--text)' }}>{aula.periodos.join(' ')}</b>
            {' · '}{horarioDosPeriodos(aula.periodos)}
            {aula.tipo === 'Interno' ? ' · Interno' : ''}
          </div>
        </div>

        {chaves.length > 0 && (
          <div style={{ marginTop: '16px', padding: '12px 14px', borderRadius: '8px', background: 'rgba(180, 83, 9, 0.14)', border: '1px solid rgba(180, 83, 9, 0.5)', color: 'var(--text)', fontSize: '13px', lineHeight: 1.7 }}>
            <div style={{ fontWeight: 'bold', color: '#d97706' }}>🔑 Chave autorizada</div>
            {chaves.map(c => (
              <div key={c.id}>
                <b>{c.aluno_nome}</b> · <span style={{ color: 'var(--muted)' }}>{vigenciaDoAviso(c)}</span>
                {c.descricao && <div style={{ color: 'var(--muted)' }}>{c.descricao}</div>}
              </div>
            ))}
          </div>
        )}

        {avisos.length > 0 && (
          <div style={{ marginTop: '16px', padding: '12px 14px', borderRadius: '8px', background: 'rgba(109, 40, 217, 0.16)', border: '1px solid rgba(139, 92, 246, 0.55)', color: 'var(--text)', fontSize: '13px', lineHeight: 1.7 }}>
            <div style={{ fontWeight: 'bold', color: '#a78bfa' }}>⚠️ {avisos.length > 1 ? 'Avisos desta aula' : 'Aviso desta aula'}</div>
            {avisos.map(a => (
              <div key={a.id} style={{ marginTop: '4px' }}>
                <b>{a.titulo}</b>{a.prioridade === 'ALTA' && <span style={{ color: 'var(--red)', fontWeight: 'bold' }}> · Urgente</span>}
                {a.descricao && <div style={{ color: 'var(--muted)', whiteSpace: 'pre-wrap' }}>{a.descricao}</div>}
              </div>
            ))}
          </div>
        )}

        {registros.map(({ chave, registro, afetados }) => {
          const parcial = afetados.length < aula.periodos.length;
          return (
            <div key={chave} style={{ marginTop: '16px', padding: '12px 14px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.4)', color: 'var(--text)', fontSize: '13px', lineHeight: 1.7 }}>
              <div style={{ color: 'var(--red)', fontWeight: 'bold' }}>
                {registro.cancelada ? '🚫' : '🔁'} {resumoDaTroca(registro)}
              </div>
              <div>
                Períodos <b style={{ fontFamily: 'var(--mono)' }}>{afetados.join(' ')}</b> · {horarioDosPeriodos(afetados)}
                {parcial && registros.length === 1 ? ` (os demais ${registro.cancelada ? 'têm aula normal' : 'continuam'} na sala ${aula.sala})` : ''}
              </div>
              {registro.aviso && <div>📣 Aviso no cartaz: <b>{registro.aviso}</b></div>}
              {registro.motivo && <div style={{ color: 'var(--muted)' }}>Motivo: {registro.motivo}</div>}
              <div className="modal-acoes" style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '8px', flexWrap: 'wrap' }}>
                <button type="button" className="so-computador" onClick={() => onImprimir({ chave, registro })} style={BOTAO}>🖨️ Reimprimir</button>
                {canEditGrade && (
                  <>
                    <button type="button" onClick={() => onTrocar(chave)} style={BOTAO}>Editar</button>
                    <button type="button" onClick={() => onDesfazer({ chave, registro })} disabled={desfazendo} style={BOTAO_PERIGO}>
                      {desfazendo ? 'Desfazendo...' : 'Desfazer'}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}

        {!canEditGrade && !temTroca && (
          <div style={{ marginTop: '14px', fontSize: '12px', color: 'var(--muted)' }}>
            Registrar troca de sala ou cancelamento exige a permissão de edição da grade.
          </div>
        )}

        {temTroca && (
          <div className="so-celular" style={{ marginTop: '12px', fontSize: '12px', color: 'var(--muted)' }}>
            O aviso impresso sai pelo computador: Linha do tempo → Trocas → Reimprimir.
          </div>
        )}

        <div className="modal-acoes" style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '22px', flexWrap: 'wrap' }}>
          <button type="button" onClick={onFechar} style={BOTAO}>Fechar</button>
          {canEditGrade && temLivres && (
            <button type="button" onClick={() => onTrocar(null, true)} style={BOTAO_PERIGO}>
              🚫 {temTroca ? 'Sem aula nos outros períodos' : 'Não haverá aula'}
            </button>
          )}
          {canEditGrade && temLivres && (
            <button type="button" autoFocus onClick={() => onTrocar(null)} style={BOTAO_PRIMARIO}>
              {temTroca ? '🔁 Trocar os outros períodos' : '🔁 Trocar de sala'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
