import { useState, useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Filter,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

const DIAS_SEMANA = [
  { key: 'SEG', label: 'Seg', match: ['seg', 'segunda'] },
  { key: 'TER', label: 'Ter', match: ['ter', 'terca', 'terça'] },
  { key: 'QUA', label: 'Qua', match: ['qua', 'quarta'] },
  { key: 'QUI', label: 'Qui', match: ['qui', 'quinta'] },
  { key: 'SEX', label: 'Sex', match: ['sex', 'sexta'] },
  { key: 'SAB', label: 'Sáb', match: ['sab', 'sáb', 'sabado', 'sábado'] },
  { key: 'DOM', label: 'Dom', match: ['dom', 'domingo'] },
];

const PALETA_CORES = [
  { dot: '#6366f1', bg: '#eef2ff', border: '#c7d2fe', darkBg: 'rgba(99,102,241,0.16)' },
  { dot: '#10b981', bg: '#ecfdf5', border: '#a7f3d0', darkBg: 'rgba(16,185,129,0.16)' },
  { dot: '#f59e0b', bg: '#fffbeb', border: '#fde68a', darkBg: 'rgba(245,158,11,0.16)' },
  { dot: '#ef4444', bg: '#fef2f2', border: '#fecaca', darkBg: 'rgba(239,68,68,0.16)' },
  { dot: '#8b5cf6', bg: '#f5f3ff', border: '#ddd6fe', darkBg: 'rgba(139,92,246,0.16)' },
];

// Calcula as datas da semana atual (Segunda a Domingo)
function obterSemanaAtual() {
  const hoje = new Date();
  const diaJs = hoje.getDay(); // 0=Dom, 1=Seg...
  const diffSeg = diaJs === 0 ? -6 : 1 - diaJs;
  const segunda = new Date(hoje);
  segunda.setDate(hoje.getDate() + diffSeg);

  const dias = DIAS_SEMANA.map((d, i) => {
    const dt = new Date(segunda);
    dt.setDate(segunda.getDate() + i);
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const ehHoje =
      dt.getDate() === hoje.getDate() &&
      dt.getMonth() === hoje.getMonth() &&
      dt.getFullYear() === hoje.getFullYear();
    return { ...d, dataFmt: `${dd}/${mm}`, ehHoje };
  });

  const ano = segunda.getFullYear();
  return {
    dias,
    periodoTexto: `Semana de ${dias[0].dataFmt} a ${dias[6].dataFmt}/${ano}`,
  };
}

// Normaliza o diaSemana vindo da IA (ex: "Segunda-feira" -> "SEG")
function mapearDiaKey(diaTexto) {
  const norm = (diaTexto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const encontrado = DIAS_SEMANA.find((d) =>
    d.match.some((m) => norm.startsWith(m))
  );
  return encontrado ? encontrado.key : 'SEG';
}

// Estima duração em horas a partir de "14:00 - 16:00" (fallback: 2h)
function estimarHoras(horario) {
  const m = (horario || '').match(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
  if (!m) return 2;
  const ini = Number(m[1]) + Number(m[2]) / 60;
  const fim = Number(m[3]) + Number(m[4]) / 60;
  return fim > ini ? Number((fim - ini).toFixed(1)) : 2;
}

export default function AgendaView({
  agenda,
  configIA,
  carregandoIA,
  gerarCronograma,
  eliminarBloco,
}) {
  const { dias, periodoTexto } = useMemo(() => obterSemanaAtual(), []);
  const [blocoSelecionado, setBlocoSelecionado] = useState(null);
  const [ocultas, setOcultas] = useState([]);

  // Lista única de disciplinas presentes na agenda com cor fixa
  const disciplinasUnicas = useMemo(() => {
    const nomes = [...new Set(agenda.map((b) => b.disciplina || 'Geral'))];
    return nomes.map((nome, idx) => ({
      nome,
      cor: PALETA_CORES[idx % PALETA_CORES.length],
    }));
  }, [agenda]);

  const corPorDisciplina = (nome) => {
    const item = disciplinasUnicas.find((d) => d.nome === (nome || 'Geral'));
    return item ? item.cor : PALETA_CORES[0];
  };

  const toggleDisciplina = (nome) => {
    setOcultas((prev) =>
      prev.includes(nome) ? prev.filter((n) => n !== nome) : [...prev, nome]
    );
  };

  const blocosVisiveis = agenda.filter(
    (b) => !ocultas.includes(b.disciplina || 'Geral')
  );

  // Cálculo de Capacidade Semanal
  const capacidadeTotal = (Number(configIA?.limiteHorasDia) || 3) * 7;
  const horasAlocadas = Number(
    agenda.reduce((acc, b) => acc + estimarHoras(b.horario), 0).toFixed(1)
  );
  const horasFolga = Math.max(0, Number((capacidadeTotal - horasAlocadas).toFixed(1)));
  const percCapacidade = Math.min(100, Math.round((horasAlocadas / capacidadeTotal) * 100));

  const statusCapacidade =
    percCapacidade > 95
      ? { texto: 'Sobrecarga', classe: 'danger' }
      : percCapacidade > 80
      ? { texto: 'Atenção', classe: 'warn' }
      : { texto: 'Saudável', classe: 'safe' };

  return (
    <div>
      {/* Cabeçalho */}
      <div className="page-header">
        <div>
          <h2>Agenda Semanal Inteligente</h2>
          <p>{periodoTexto} • Clique em qualquer bloco para detalhes ou ajustes</p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            className="btn btn-primary"
            onClick={gerarCronograma}
            disabled={carregandoIA}
          >
            <Sparkles size={16} />
            {carregandoIA ? 'Recalculando...' : 'Recalcular com IA'}
          </button>
          <button
            className="btn btn-outline"
            onClick={() => window.print()}
            title="Imprimir ou salvar como PDF"
          >
            <Download size={16} /> Exportar PDF
          </button>
        </div>
      </div>

      {/* Layout 2 Colunas: Painel Lateral + Grade 7 Dias */}
      <div className="agenda-ia-layout">
        {/* Coluna Esquerda */}
        <div className="agenda-ia-side">
          <div className="card">
            <div className="card-header-row" style={{ marginBottom: '10px' }}>
              <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>Capacidade Semanal</span>
              <span className={`cap-badge ${statusCapacidade.classe}`}>
                {statusCapacidade.texto}
              </span>
            </div>

            <div className="kpi-value-row" style={{ marginBottom: '10px' }}>
              <span className="kpi-value" style={{ fontSize: '1.35rem' }}>
                {horasAlocadas}h
              </span>
              <span className="kpi-sub">/ {capacidadeTotal}h livres</span>
            </div>

            <div className="disc-bar-track" style={{ marginBottom: '10px' }}>
              <div
                className="progress-fill"
                style={{ width: `${percCapacidade}%`, height: '100%' }}
              />
            </div>

            <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
              {percCapacidade > 95
                ? 'Limite semanal atingido (RF060). Considere ajustar sua rotina.'
                : `Sem sobrecarga detectada (RF060). ${horasFolga}h de folga preservadas.`}
            </p>
          </div>

          <div className="card">
            <div className="agenda-filter-title">
              <Filter size={14} color="#4f46e5" /> FILTRAR DISCIPLINAS
            </div>

            {disciplinasUnicas.length === 0 ? (
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Gere o cronograma para filtrar por disciplina.
              </p>
            ) : (
              <div className="agenda-filter-list">
                {disciplinasUnicas.map((d) => (
                  <label key={d.nome} className="agenda-filter-item">
                    <input
                      type="checkbox"
                      checked={!ocultas.includes(d.nome)}
                      onChange={() => toggleDisciplina(d.nome)}
                    />
                    <span className="disc-dot" style={{ background: d.cor.dot, marginTop: 0 }} />
                    <span>{d.nome}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Coluna Direita: Grade Semanal */}
        <div className="card agenda-board-wrap">
          <div className="agenda-week-grid">
            {dias.map((dia) => {
              const blocosDia = blocosVisiveis.filter(
                (b) => mapearDiaKey(b.diaSemana) === dia.key
              );

              return (
                <div key={dia.key} className="agenda-day-col">
                  <div className={`agenda-day-head ${dia.ehHoje ? 'today' : ''}`}>
                    <strong>{dia.label}</strong>
                    <span>{dia.dataFmt}</span>
                  </div>

                  <div className="agenda-day-blocks">
                    {blocosDia.map((bloco) => {
                      const cor = corPorDisciplina(bloco.disciplina);
                      const critico = (bloco.justificativaIa || '')
                        .toLowerCase()
                        .includes('alta');

                      return (
                        <button
                          key={bloco.id}
                          type="button"
                          className={`agenda-block-card ${critico ? 'critico' : ''}`}
                          style={{
                            '--block-bg': cor.bg,
                            '--block-border': critico ? '#ef4444' : cor.border,
                            '--block-dark-bg': cor.darkBg,
                          }}
                          onClick={() => setBlocoSelecionado(bloco)}
                        >
                          <div className="agenda-block-time">
                            <span>{bloco.horario}</span>
                            {critico ? (
                              <AlertTriangle size={13} color="#ef4444" />
                            ) : (
                              <CheckCircle2 size={13} color={cor.dot} />
                            )}
                          </div>
                          <strong className="agenda-block-title">{bloco.atividade}</strong>
                          <span className="agenda-block-disc">{bloco.disciplina}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {agenda.length === 0 && (
            <div className="empty-state" style={{ paddingTop: '24px' }}>
              Nenhum bloco na agenda ainda. Clique em <strong>Recalcular com IA</strong> para distribuir suas tarefas automaticamente.
            </div>
          )}
        </div>
      </div>

      {/* Modal de Detalhes do Bloco */}
      {blocoSelecionado && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="card-header-row">
              <h3>Detalhes do Bloco</h3>
              <button className="btn-icon" onClick={() => setBlocoSelecionado(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="task-meta" style={{ marginBottom: '12px' }}>
              <span className="badge badge-day">{blocoSelecionado.diaSemana}</span>
              <span><strong>{blocoSelecionado.horario}</strong></span>
              <span>• {blocoSelecionado.disciplina}</span>
            </div>

            <h4 style={{ fontSize: '1.05rem', marginBottom: '10px' }}>
              {blocoSelecionado.atividade}
            </h4>

            {blocoSelecionado.justificativaIa && (
              <div className="ia-banner" style={{ marginBottom: '18px' }}>
                <p><strong>Justificativa da IA:</strong> {blocoSelecionado.justificativaIa}</p>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                className="btn btn-outline"
                onClick={() => setBlocoSelecionado(null)}
              >
                Fechar
              </button>
              <button
                className="btn"
                style={{ background: '#ef4444', color: '#fff' }}
                onClick={() => {
                  eliminarBloco(blocoSelecionado.id);
                  setBlocoSelecionado(null);
                }}
              >
                <Trash2 size={15} /> Remover Bloco
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}