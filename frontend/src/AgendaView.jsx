import { useState, useMemo } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Filter,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

const DIAS_SEMANA = [
  { key: 'SEG', label: 'Seg', nomeCompleto: 'Segunda-feira', match: ['seg', 'segunda'] },
  { key: 'TER', label: 'Ter', nomeCompleto: 'Terça-feira', match: ['ter', 'terca', 'terça'] },
  { key: 'QUA', label: 'Qua', nomeCompleto: 'Quarta-feira', match: ['qua', 'quarta'] },
  { key: 'QUI', label: 'Qui', nomeCompleto: 'Quinta-feira', match: ['qui', 'quinta'] },
  { key: 'SEX', label: 'Sex', nomeCompleto: 'Sexta-feira', match: ['sex', 'sexta'] },
  { key: 'SAB', label: 'Sáb', nomeCompleto: 'Sábado', match: ['sab', 'sáb', 'sabado', 'sábado'] },
  { key: 'DOM', label: 'Dom', nomeCompleto: 'Domingo', match: ['dom', 'domingo'] },
];

const PALETA_CORES = [
  { dot: '#6366f1', bg: '#eef2ff', border: '#c7d2fe', darkBg: 'rgba(99,102,241,0.16)' },
  { dot: '#10b981', bg: '#ecfdf5', border: '#a7f3d0', darkBg: 'rgba(16,185,129,0.16)' },
  { dot: '#f59e0b', bg: '#fffbeb', border: '#fde68a', darkBg: 'rgba(245,158,11,0.16)' },
  { dot: '#ef4444', bg: '#fef2f2', border: '#fecaca', darkBg: 'rgba(239,68,68,0.16)' },
  { dot: '#8b5cf6', bg: '#f5f3ff', border: '#ddd6fe', darkBg: 'rgba(139,92,246,0.16)' },
];

function dataLocalISO(data = new Date()) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function parseDataISO(iso) {
  const [ano, mes, dia] = String(iso).split('-').map(Number);
  return new Date(ano, mes - 1, dia);
}

function formatarDataCompleta(iso) {
  const dt = parseDataISO(iso);
  const texto = dt.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Calcula os 7 dias (Segunda a Domingo) da semana que contém a data informada
function obterSemanaDaData(dataIso, hojeIso) {
  const ref = parseDataISO(dataIso);
  const diaJs = ref.getDay(); // 0=Dom, 1=Seg...
  const diffSeg = diaJs === 0 ? -6 : 1 - diaJs;
  const segunda = new Date(ref);
  segunda.setDate(ref.getDate() + diffSeg);

  const dias = DIAS_SEMANA.map((d, i) => {
    const dt = new Date(segunda);
    dt.setDate(segunda.getDate() + i);
    const iso = dataLocalISO(dt);
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    return {
      ...d,
      dataIso: iso,
      dataFmt: `${dd}/${mm}`,
      ehHoje: iso === hojeIso,
    };
  });

  const ano = parseDataISO(dias[6].dataIso).getFullYear();
  return {
    dias,
    inicioIso: dias[0].dataIso,
    fimIso: dias[6].dataIso,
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
  return encontrado ? encontrado.key : null;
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
  agenda = [],
  tarefas = [],
  configIA,
  carregandoIA,
  gerarCronograma,
  eliminarBloco,
}) {
  const hojeIso = useMemo(() => dataLocalISO(), []);
  const [dataSelecionada, setDataSelecionada] = useState(hojeIso);
  const [blocoSelecionado, setBlocoSelecionado] = useState(null);
  const [ocultas, setOcultas] = useState([]);

  const semanaAtual = useMemo(() => obterSemanaDaData(hojeIso, hojeIso), [hojeIso]);
  const { dias, periodoTexto } = useMemo(
    () => obterSemanaDaData(dataSelecionada, hojeIso),
    [dataSelecionada, hojeIso]
  );

  const diaSelecionadoObj =
    dias.find((d) => d.dataIso === dataSelecionada) || dias[0];

  // Lista única de disciplinas presentes na agenda e nas tarefas com cor fixa
  const disciplinasUnicas = useMemo(() => {
    const nomes = [
      ...new Set([
        ...agenda.map((b) => b.disciplina || 'Geral'),
        ...tarefas.map((t) => t.disciplina || 'Geral'),
      ]),
    ];
    return nomes.map((nome, idx) => ({
      nome,
      cor: PALETA_CORES[idx % PALETA_CORES.length],
    }));
  }, [agenda, tarefas]);

  const corPorDisciplina = (nome) => {
    const item = disciplinasUnicas.find((d) => d.nome === (nome || 'Geral'));
    return item ? item.cor : PALETA_CORES[0];
  };

  const toggleDisciplina = (nome) => {
    setOcultas((prev) =>
      prev.includes(nome) ? prev.filter((n) => n !== nome) : [...prev, nome]
    );
  };

  // Verifica se um bloco da IA pertence exatamente à data informada e não está vencido
  const obterBlocosDaData = (dia) => {
    return agenda.filter((b) => {
      if (ocultas.includes(b.disciplina || 'Geral')) return false;

      // Se o bloco já tiver data exata vinda do backend, compara direto
      if (b.data) {
        return b.data === dia.dataIso;
      }

      // Blocos semanais da IA pertencem apenas de hoje até o fim da semana atual
      const estaNaSemanaAtual =
        dia.dataIso >= hojeIso && dia.dataIso <= semanaAtual.fimIso;
      if (!estaNaSemanaAtual) return false;

      if (mapearDiaKey(b.diaSemana) !== dia.key) return false;

      // Se o bloco estiver vinculado a uma tarefa que já passou ou foi concluída, oculta
      const tarefaVinculada =
        b.tarefa ||
        tarefas.find(
          (t) =>
            t.titulo === b.atividade &&
            (t.disciplina || 'Geral') === (b.disciplina || 'Geral')
        );

      if (tarefaVinculada) {
        if (tarefaVinculada.prazoEntrega && tarefaVinculada.prazoEntrega < dia.dataIso) {
          return false;
        }
        if (tarefaVinculada.status === 'CONCLUIDA' && dia.dataIso >= hojeIso) {
          return false;
        }
      }

      return true;
    });
  };

  // Retorna tarefas/provas com prazo exatamente igual à data informada
  const obterTarefasDaData = (dataIso) => {
    return tarefas.filter(
      (t) =>
        t.prazoEntrega === dataIso &&
        !ocultas.includes(t.disciplina || 'Geral')
    );
  };

  const blocosDoDia = useMemo(
    () => obterBlocosDaData(diaSelecionadoObj),
    [agenda, tarefas, ocultas, diaSelecionadoObj, semanaAtual, hojeIso]
  );

  const tarefasDoDia = useMemo(
    () => obterTarefasDaData(dataSelecionada),
    [tarefas, ocultas, dataSelecionada]
  );

  const moverSemana = (deltaDias) => {
    const dt = parseDataISO(dataSelecionada);
    dt.setDate(dt.getDate() + deltaDias);
    setDataSelecionada(dataLocalISO(dt));
  };

  // Cálculo de Capacidade Semanal (apenas blocos válidos da semana atual)
  const capacidadeTotal = (Number(configIA?.limiteHorasDia) || 3) * 7;
  const horasAlocadas = useMemo(() => {
    const total = semanaAtual.dias.reduce((accDia, dia) => {
      const blocosValidos = obterBlocosDaData(dia);
      return accDia + blocosValidos.reduce((acc, b) => acc + estimarHoras(b.horario), 0);
    }, 0);
    return Number(total.toFixed(1));
  }, [agenda, tarefas, ocultas, semanaAtual, hojeIso]);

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
          <p>{periodoTexto} • Selecione um dia para ver apenas as entregas e blocos daquela data</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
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

      {/* Layout 2 Colunas: Painel Lateral + Agenda por Dia Selecionado */}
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
                Cadastre tarefas ou gere o cronograma para filtrar por disciplina.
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

        {/* Coluna Direita: Seletor de Dias + Conteúdo do Dia Selecionado */}
        <div className="card agenda-board-wrap">
          {/* Controles de navegação de semana e calendário */}
          <div
            className="card-header-row"
            style={{ marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                className="btn-icon"
                onClick={() => moverSemana(-7)}
                title="Semana anterior"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="btn btn-outline"
                disabled={dataSelecionada === hojeIso}
                style={{
                  padding: '6px 12px',
                  fontSize: '0.82rem',
                  opacity: dataSelecionada === hojeIso ? 0.5 : 1,
                  cursor: dataSelecionada === hojeIso ? 'default' : 'pointer',
                }}
                onClick={() => setDataSelecionada(hojeIso)}
                title="Voltar para a data de hoje"
              >
                Hoje
              </button>
              <button
                type="button"
                className="btn-icon"
                onClick={() => moverSemana(7)}
                title="Próxima semana"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Calendar size={15} color="#4f46e5" />
              <input
                type="date"
                className="disc-select"
                style={{ padding: '6px 10px', fontSize: '0.82rem' }}
                value={dataSelecionada}
                onChange={(e) => {
                  if (e.target.value) setDataSelecionada(e.target.value);
                }}
              />
            </div>
          </div>

          {/* Barra clicável dos 7 dias da semana */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, minmax(74px, 1fr))',
              gap: '8px',
              marginBottom: '20px',
              overflowX: 'auto',
              paddingBottom: '4px',
            }}
          >
            {dias.map((dia) => {
              const selecionado = dia.dataIso === dataSelecionada;
              const qtdItens =
                obterTarefasDaData(dia.dataIso).length + obterBlocosDaData(dia).length;

              return (
                <button
                  key={dia.dataIso}
                  type="button"
                  onClick={() => setDataSelecionada(dia.dataIso)}
                  className={`agenda-day-head ${selecionado ? 'today' : ''}`}
                  style={{
                    cursor: 'pointer',
                    border: selecionado
                      ? '2px solid #4f46e5'
                      : dia.ehHoje
                        ? '1.5px solid #6366f1'
                        : '1px solid var(--border, #e2e8f0)',
                    width: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px',
                    position: 'relative',
                  }}
                >
                  <strong>{dia.label}</strong>
                  <span>{dia.dataFmt}</span>
                  {qtdItens > 0 && (
                    <span
                      style={{
                        marginTop: '4px',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '1px 7px',
                        borderRadius: '999px',
                        background: selecionado
                          ? 'rgba(255,255,255,0.22)'
                          : 'rgba(79,70,229,0.12)',
                        color: selecionado ? '#fff' : '#4f46e5',
                      }}
                    >
                      {qtdItens}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Título do dia selecionado */}
          <div
            className="card-header-row"
            style={{ marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}
          >
            <div>
              <h3 style={{ fontSize: '1rem' }}>{formatarDataCompleta(dataSelecionada)}</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {tarefasDoDia.length} entrega(s) • {blocosDoDia.length} bloco(s) de estudo IA
              </p>
            </div>
            {dataSelecionada === hojeIso && (
              <span className="badge badge-day">Hoje</span>
            )}
          </div>

          {/* Conteúdo exclusivo do dia selecionado */}
          {tarefasDoDia.length === 0 && blocosDoDia.length === 0 ? (
            <div className="empty-state" style={{ padding: '32px 16px' }}>
              Nenhuma tarefa ou bloco agendado para{' '}
              <strong>{formatarDataCompleta(dataSelecionada)}</strong>.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Entregas / Provas com prazo nesta data exata */}
              {tarefasDoDia.length > 0 && (
                <div>
                  <h4
                    style={{
                      fontSize: '0.82rem',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: 'var(--text-muted)',
                      marginBottom: '10px',
                    }}
                  >
                    Tarefas e Provas com entrega neste dia
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {tarefasDoDia.map((tarefa) => {
                      const cor = corPorDisciplina(tarefa.disciplina);
                      const concluida = tarefa.status === 'CONCLUIDA';
                      const alta = tarefa.prioridade === 'ALTA';

                      return (
                        <div
                          key={tarefa.id}
                          className={`agenda-block-card ${alta && !concluida ? 'critico' : ''}`}
                          style={{
                            '--block-bg': cor.bg,
                            '--block-border': alta && !concluida ? '#ef4444' : cor.border,
                            '--block-dark-bg': cor.darkBg,
                            textAlign: 'left',
                            cursor: 'default',
                            opacity: concluida ? 0.7 : 1,
                          }}
                        >
                          <div className="agenda-block-time">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Clock size={12} /> Entrega • {tarefa.horasEstimadas}h estimadas
                            </span>
                            {concluida ? (
                              <span style={{ color: '#10b981', fontWeight: 700, fontSize: '0.72rem' }}>
                                Concluída
                              </span>
                            ) : alta ? (
                              <AlertTriangle size={14} color="#ef4444" />
                            ) : (
                              <CheckCircle2 size={14} color={cor.dot} />
                            )}
                          </div>
                          <strong className="agenda-block-title">{tarefa.titulo}</strong>
                          <span className="agenda-block-disc">
                            {tarefa.disciplina || 'Geral'} • Prioridade {tarefa.prioridade || 'MEDIA'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Blocos de estudo gerados pela IA para esta data */}
              {blocosDoDia.length > 0 && (
                <div>
                  <h4
                    style={{
                      fontSize: '0.82rem',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: 'var(--text-muted)',
                      marginBottom: '10px',
                    }}
                  >
                    Blocos de Estudo (Agenda IA)
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {blocosDoDia.map((bloco) => {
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
                            width: '100%',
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
              )}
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