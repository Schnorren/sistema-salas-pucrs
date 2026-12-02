import { useState, useMemo } from 'react';
import { usePredio } from '../contexts/PredioContext';
import { useGrade } from '../hooks/useGrade';
import { useTrocasSala } from '../hooks/useTrocasSala';
import { registrosDoBloco } from '../utils/aulasDoDia';
import { PERIODS, PERIOD_OPTIONS, groupConsecutiveClasses } from '../../backend_core/utils/timeHelpers';
import { useMomentoAtual, useDiaQueAcompanhaHoje } from '../hooks/useMomentoAtual';
import { useCelular } from '../hooks/useCelular';
import Icone from './celular/Icone';
import { seloDaTroca } from '../utils/destinoTroca';

const DAYS_PT = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const ALL_DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];


const normalizeText = (text) => {
  if (!text) return '';
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
};

// No celular (useCelular): dia, período e ordem viram três botões numa linha e
// os cartões ficam numa coluna só, mais baixos (src/celular.css, .cel-proximas).
export default function NextClasses({ acesso }) {
  const celular = useCelular();
  const { predioAtivo } = usePredio();
  const predioAtual = predioAtivo || acesso?.predioId || '';
  const { dados: rawGradeData, loading, error } = useGrade(predioAtual);
  // Trocas de sala vigentes (de cada dia, a da próxima ocorrência, hoje
  // incluso) — a chave do bloco é "<dia>-<sala>-<período inicial>"
  const trocas = useTrocasSala(predioAtual);
  const trocaDaAula = (aula) => {
    const achado = registrosDoBloco(trocas, `${day}-${aula.sala}-${aula.periodos[0]}`, aula.periodos)[0];
    return achado ? { ...achado.registro, afetados: achado.afetados.join('') } : null;
  };

  // Dia/período de agora (Brasília); o dia escolhido volta para hoje a cada virada
  const momento = useMomentoAtual();
  const [day, setDay] = useDiaQueAcompanhaHoje(momento);
  const [per, setPer] = useState('auto');

  const [filtro, setFiltro] = useState('');
  const [ordem, setOrdem] = useState('sala');
  const [mostrarMaisTarde, setMostrarMaisTarde] = useState(false);

  const dataProcessed = useMemo(() => {
    if (!rawGradeData || !rawGradeData.grade) return null;

    const gradeBruta = rawGradeData.grade;
    const activePer = per === 'auto' ? momento.periodo : per;
    const aulasDoDia = gradeBruta.filter(d => d.dia_semana?.toLowerCase().includes(day.toLowerCase()));

    const response = {
      periodoAtualReferencia: activePer,
      labelPeriodoAtual: '',
      emAndamento: [], proximas: [], restoDoDia: [], todasAsAulas: []
    };

    if (activePer) {
      const pi = PERIODS.findIndex(p => p.code === activePer);
      if (pi >= 0) {
        response.labelPeriodoAtual = PERIODS[pi].lb;
        const todasAgrupadas = groupConsecutiveClasses(aulasDoDia);

        response.emAndamento = todasAgrupadas.filter(g => g.periodos.includes(activePer));

        const nextPeriodCodes = PERIODS.slice(pi + 1, pi + 3).map(p => p.code);
        response.proximas = todasAgrupadas.filter(g => nextPeriodCodes.includes(g.periodos[0]));

        const futurePeriodCodes = PERIODS.slice(pi + 3).map(p => p.code);
        response.restoDoDia = todasAgrupadas.filter(g => futurePeriodCodes.includes(g.periodos[0]));
      }
    } else {
      response.todasAsAulas = groupConsecutiveClasses(aulasDoDia);
    }

    return response;
  }, [rawGradeData, day, per, momento.periodo]);
  const filteredAndSortedData = useMemo(() => {
    if (!dataProcessed) return { emAndamento: [], proximas: [], restoDoDia: [], todasAsAulas: [] };

    const termo = normalizeText(filtro);

    const applyFilterAndSort = (aulasArray) => {
      if (!aulasArray) return [];

      let resultado = aulasArray;
      if (termo) {
        resultado = aulasArray.filter(aula => {
          return normalizeText(aula.nome).includes(termo) ||
            normalizeText(aula.sala).includes(termo);
        });
      }

      return [...resultado].sort((a, b) => {
        if (ordem === 'sala') {
          return a.sala.localeCompare(b.sala, undefined, { numeric: true });
        }
        if (ordem === 'nome') {
          return a.nome.localeCompare(b.nome);
        }
        if (ordem === 'horario') {
          return a.horarioInicio.localeCompare(b.horarioInicio);
        }
        return 0;
      });
    };

    return {
      emAndamento: applyFilterAndSort(dataProcessed.emAndamento),
      proximas: applyFilterAndSort(dataProcessed.proximas),
      restoDoDia: applyFilterAndSort(dataProcessed.restoDoDia),
      todasAsAulas: applyFilterAndSort(dataProcessed.todasAsAulas)
    };
  }, [dataProcessed, filtro, ordem]);
  const renderCard = (aula, isCurrent) => {
    const troca = trocaDaAula(aula);
    return (
    <div key={aula.id} className={`nx-card ${isCurrent ? 'cur' : 'nxt'}`} style={troca ? { borderColor: 'var(--red)', background: 'rgba(239, 68, 68, 0.10)' } : undefined}>
      <div className="nct">
        <div className="ncr">{aula.sala}</div>
        <div className="ncp">{aula.periodosFormatados}</div>
      </div>
      <div className="ncc">{aula.nome}</div>
      {troca && (
        <div className="nx-troca" style={{ color: 'var(--red)', fontWeight: 'bold', fontSize: '11px', margin: '4px 0' }}>
          {troca.cancelada ? '🚫 Não haverá aula' : `🔁 Transferida para Prédio ${troca.predio_destino} · Sala ${troca.sala_destino}`} ({troca.afetados})
        </div>
      )}
      <div className="nct2">
        {isCurrent
          ? `Término às ${aula.horarioFim}`
          : `Início às ${aula.horarioInicio} (${aula.quantidadePeriodos} períodos)`
        }
      </div>
      <div className={`ncb ${aula.tipo === 'Interno' ? 'int' : 'reg'}`}>
        {aula.tipo}
      </div>
    </div>
    );
  };

  const renderCompactRow = (aula) => (
    <div key={aula.id} className="nx-linha" style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '12px 16px', borderBottom: '1px solid var(--border, #334155)',
      background: 'var(--surface, #1e293b)', borderRadius: '6px', marginBottom: '8px'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{ fontWeight: 'bold', color: '#60a5fa', width: '45px' }}>{aula.horarioInicio}</div>
        <div style={{ fontWeight: 'bold', background: 'rgba(255,255,255,0.1)', padding: '4px 8px', borderRadius: '4px', fontSize: '13px' }}>{aula.sala}</div>
        <div style={{ color: 'var(--text, #f8fafc)', fontSize: '14px', fontWeight: '500' }}>{aula.nome} <span style={{ color: 'var(--text-secondary, #94a3b8)', fontSize: '12px', fontWeight: 'normal' }}>({aula.periodosFormatados})</span>{trocaDaAula(aula) && <span style={{ color: 'var(--red)', fontSize: '12px', fontWeight: 'bold', marginLeft: '8px' }}>{seloDaTroca(trocaDaAula(aula), ' - ')}</span>}</div>
      </div>
      <div style={{ fontSize: '11px', textTransform: 'uppercase', color: aula.tipo === 'Interno' ? '#f59e0b' : '#9ca3af', border: `1px solid ${aula.tipo === 'Interno' ? '#f59e0b' : '#475569'}`, padding: '2px 6px', borderRadius: '4px' }}>
        {aula.tipo}
      </div>
    </div>
  );

  if (!predioAtual) return <div className="empty-st">Selecione um prédio no menu superior.</div>;
  if (loading) return <div className="empty-st">Carregando lista de aulas da CDN...</div>;
  if (error) return <div className="empty-st" style={{ color: 'var(--red)' }}>⚠️ Erro: {error}</div>;
  if (!dataProcessed) return <div className="empty-st">Erro ao processar os dados da matriz.</div>;

  return (
    <div className={`view active${celular ? ' cel-proximas' : ''}`} id="vNext" style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%' }}>

      {celular ? (
        <div style={{ paddingTop: '12px' }}>
          <div className="cel-chips" style={{ margin: '0 0 10px', padding: '0 12px' }}>
            <select className="cel-chip" aria-label="Dia" value={day} onChange={e => setDay(e.target.value)}>
              {ALL_DAYS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <select className="cel-chip" aria-label="Período de referência" value={per} onChange={e => setPer(e.target.value)}>
              <option value="auto">{momento.periodo ? `Agora (${momento.periodo})` : 'Agora (sem aula)'}</option>
              {PERIOD_OPTIONS.map(p => <option key={p.code} value={p.code}>{p.code} · {p.lb}</option>)}
            </select>
            <select className="cel-chip" aria-label="Ordenar" value={ordem} onChange={e => setOrdem(e.target.value)}>
              <option value="sala">Por sala</option>
              <option value="horario">Por hora</option>
              <option value="nome">Por nome</option>
            </select>
          </div>
          <label className="cel-busca-proximas">
            <Icone nome="lupa" tamanho={18} />
            <input type="search" placeholder="Disciplina ou sala" aria-label="Filtrar por disciplina ou sala" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
            {filtro && <button type="button" className="cel-limpar" onClick={() => setFiltro('')} aria-label="Limpar filtro">×</button>}
          </label>
        </div>
      ) : (
      <div className="toolbar" style={{ display: 'flex', flexDirection: 'column', gap: '16px', borderBottom: '1px solid var(--border, #334155)', paddingBottom: '16px', marginBottom: '16px' }}>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label style={{ fontWeight: 'bold', color: 'var(--text-secondary)' }}>Dia:</label>
            <select value={day} onChange={e => setDay(e.target.value)} style={{ padding: '6px 10px', borderRadius: '6px', background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)' }}>
              {ALL_DAYS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label style={{ fontWeight: 'bold', color: 'var(--text-secondary)' }}>Período ref.:</label>
            <select value={per} onChange={e => setPer(e.target.value)} style={{ padding: '6px 10px', borderRadius: '6px', background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)' }}>
              <option value="auto">
                ⟳ Automático {dataProcessed.periodoAtualReferencia ? `— Per. ${dataProcessed.periodoAtualReferencia}` : '— Fora de horário'}
              </option>
              {PERIOD_OPTIONS.map(p => (
                <option key={p.code} value={p.code}>{p.code} · {p.lb}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: 'auto' }}>
            <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>⇅</span>
            <select
              value={ordem}
              onChange={e => setOrdem(e.target.value)}
              style={{
                padding: '4px 8px', borderRadius: '4px', background: 'transparent',
                color: 'var(--text-secondary)', border: '1px solid transparent',
                fontSize: '13px', cursor: 'pointer', outline: 'none', appearance: 'none'
              }}
              onMouseOver={e => e.currentTarget.style.border = '1px solid var(--border)'}
              onMouseOut={e => e.currentTarget.style.border = '1px solid transparent'}
              title="Ordenar resultados"
            >
              <option value="sala">Ordenar por Sala</option>
              <option value="horario">Ordenar por Horário</option>
              <option value="nome">Ordenar por Nome</option>
            </select>
          </div>
        </div>

        <div style={{ position: 'relative', width: '100%' }}>
          <span style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', fontSize: '18px', color: '#3b82f6' }}>🔍</span>
          <input
            type="text"
            placeholder="Qual sala o professor está procurando? Digite o nome da disciplina..."
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            style={{
              width: '100%', padding: '14px 44px', borderRadius: '8px',
              border: '2px solid #3b82f6', background: 'rgba(59, 130, 246, 0.05)',
              color: 'var(--text, #f8fafc)', fontSize: '15px', fontWeight: '500',
              outline: 'none', boxSizing: 'border-box', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
            }}
          />
          {filtro && (
            <button
              onClick={() => setFiltro('')}
              style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: '#3b82f6', border: 'none', color: '#fff', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold', padding: '4px 8px', borderRadius: '4px' }}
            >
              LIMPAR
            </button>
          )}
        </div>
      </div>
      )}

      <div className="nx-body" id="nxBody" style={{ paddingBottom: '40px' }}>
        {dataProcessed.periodoAtualReferencia ? (
          <>
            <div>
              <div className="nx-hd">🔴 Em andamento — <em>Período {dataProcessed.periodoAtualReferencia}</em> ({dataProcessed.labelPeriodoAtual})</div>
              {filteredAndSortedData.emAndamento.length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '16px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px dashed var(--border)', textAlign: 'center' }}>
                  Nenhuma aula encontrada {filtro && `para a busca "${filtro}"`}.
                </div>
              ) : (
                <div className="nx-cards">
                  {filteredAndSortedData.emAndamento.map(aula => renderCard(aula, true))}
                </div>
              )}
            </div>

            {filteredAndSortedData.proximas.length > 0 && (
              <div style={{ marginTop: '32px' }}>
                <div className="nx-hd">🟡 A seguir — <em>Iniciando no(s) próximo(s) período(s)</em></div>
                <div className="nx-cards">
                  {filteredAndSortedData.proximas.map(aula => renderCard(aula, false))}
                </div>
              </div>
            )}

            {filteredAndSortedData.restoDoDia.length > 0 && (
              <div style={{ marginTop: '32px' }}>
                <div
                  onClick={() => setMostrarMaisTarde(!mostrarMaisTarde)}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', borderBottom: '1px solid var(--border)', paddingBottom: '8px', marginBottom: '16px' }}
                >
                  <div className="nx-hd" style={{ margin: 0, border: 'none', padding: 0 }}>⚪ Mais tarde — <em>Restante do dia</em></div>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '12px', background: 'rgba(255,255,255,0.05)', padding: '2px 6px', borderRadius: '12px' }}>
                    {filteredAndSortedData.restoDoDia.length} aulas
                  </span>
                  <span style={{ marginLeft: 'auto', color: '#60a5fa', fontSize: '14px', fontWeight: 'bold' }}>
                    {mostrarMaisTarde ? 'Ocultar ▴' : 'Expandir ▾'}
                  </span>
                </div>

                {(mostrarMaisTarde || filtro) && (
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {filteredAndSortedData.restoDoDia.map(aula => renderCompactRow(aula))}
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <div>
            <div className="nx-hd">Todas as aulas — {day}</div>
            {filteredAndSortedData.todasAsAulas.length === 0 ? (
              <div className="empty-st">Nenhuma aula encontrada {filtro && `para a busca "${filtro}"`}.</div>
            ) : (
              <div className="nx-cards">
                {filteredAndSortedData.todasAsAulas.map(aula => renderCard(aula, false))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}