import { useState, useEffect } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Circle,
  Clock,
  Flame,
  Key,
  LayoutDashboard,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Timer,
  Trash2,
  X,
  Sun,
} from 'lucide-react';
import AuthScreens from './AuthScreens';
import './App.css';
import DisciplinasView from './DisciplinasView';
import TarefasView from './TarefasView';
import RotinaView from './RotinaView';
import AgendaView from './AgendaView';
import FocoView from './FocoView';
import RelatoriosView from './RelatoriosView';
import ConfigView from './ConfigView';

const API_URL = 'http://localhost:8080/api';

export default function App() {
  const [usuario, setUsuario] = useState(() => {
    const salvo = localStorage.getItem('chronos_usuario');
    return salvo ? JSON.parse(salvo) : null;
  });

  const [temaEscuro, setTemaEscuro] = useState(() => {
    return localStorage.getItem('chronos_tema') === 'dark';
  });

useEffect(() => {
  document.body.classList.toggle('dark-theme', temaEscuro);
  localStorage.setItem('chronos_tema', temaEscuro ? 'dark' : 'light');
}, [temaEscuro]);

  const [abaAtiva, setAbaAtiva] = useState('dashboard');
  const [mostrarBanner, setMostrarBanner] = useState(true);
  const [tarefas, setTarefas] = useState([]);
  const [agenda, setAgenda] = useState([]);
  const [carregandoIA, setCarregandoIA] = useState(false);
  const [mensagem, setMensagem] = useState(null);

  const [novaTarefa, setNovaTarefa] = useState({
    titulo: '',
    disciplina: '',
    descricao: '',
    prazoEntrega: '',
    horasEstimadas: 2,
    dificuldade: 3,
    prioridade: 'MEDIA',
  });

  const [configIA, setConfigIA] = useState({
    provedor: 'GEMINI',
    apiKey: '',
    limiteHorasDia: 3,
  });

  const handleLoginSuccess = (dadosUsuario) => {
    localStorage.setItem('chronos_usuario', JSON.stringify(dadosUsuario));
    setUsuario(dadosUsuario);
  };

  const handleLogout = () => {
    localStorage.removeItem('chronos_usuario');
    setUsuario(null);
    setTarefas([]);
    setAgenda([]);
    setConfigIA({ provedor: 'GEMINI', apiKey: '', limiteHorasDia: 3 });
  };

  const mostrarAviso = (texto, erro = false) => {
    setMensagem({ texto, erro });
    setTimeout(() => setMensagem(null), 4000);
  };

  const carregarDados = async (usuarioId) => {
    try {
      const [resTarefas, resAgenda, resConfig] = await Promise.all([
        fetch(`${API_URL}/tarefas?usuarioId=${usuarioId}`),
        fetch(`${API_URL}/agenda?usuarioId=${usuarioId}`),
        fetch(`${API_URL}/config-ia?usuarioId=${usuarioId}`),
      ]);

      if (resTarefas.ok) setTarefas(await resTarefas.json());
      if (resAgenda.ok) setAgenda(await resAgenda.json());
      if (resConfig.ok && resConfig.status !== 204) {
        const cfg = await resConfig.json();
        setConfigIA({
          provedor: cfg.provedor || 'GEMINI',
          apiKey: cfg.apiKey || '',
          limiteHorasDia: cfg.limiteHorasDia || 3,
        });
      } else {
        setConfigIA({ provedor: 'GEMINI', apiKey: '', limiteHorasDia: 3 });
      }
    } catch {
      mostrarAviso('Não foi possível ligar ao Backend (porta 8080).', true);
    }
  };

  useEffect(() => {
    if (usuario?.id) {
      carregarDados(usuario.id);
    }
  }, [usuario]);

  if (!usuario) {
    return <AuthScreens onLoginSuccess={handleLoginSuccess} />;
  }

  // Ações da API
  const criarTarefa = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/tarefas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...novaTarefa,
          usuarioId: usuario.id,
          horasEstimadas: Number(novaTarefa.horasEstimadas),
          dificuldade: Number(novaTarefa.dificuldade),
        }),
      });
      if (!res.ok) throw new Error();
      const criada = await res.json();
      setTarefas([...tarefas, criada]);
      setNovaTarefa({
        titulo: '',
        disciplina: '',
        descricao: '',
        prazoEntrega: '',
        horasEstimadas: 2,
        dificuldade: 3,
        prioridade: 'MEDIA',
      });
      mostrarAviso('Tarefa salva no PostgreSQL com sucesso!');
    } catch {
      mostrarAviso('Erro ao salvar tarefa. Verifique os campos.', true);
    }
  };

  const alternarStatus = async (id) => {
    try {
      const res = await fetch(`${API_URL}/tarefas/${id}/status`, { method: 'PATCH' });
      if (res.ok) {
        const atualizada = await res.json();
        setTarefas(tarefas.map((t) => (t.id === id ? atualizada : t)));
      }
    } catch {
      mostrarAviso('Erro ao atualizar status.', true);
    }
  };

  const eliminarTarefa = async (id) => {
    try {
      const res = await fetch(`${API_URL}/tarefas/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setTarefas(tarefas.filter((t) => t.id !== id));
        mostrarAviso('Tarefa removida.');
      }
    } catch {
      mostrarAviso('Erro ao remover tarefa.', true);
    }
  };

  const guardarConfigIA = async (e, configOverride = null) => {
  if (e?.preventDefault) e.preventDefault();
  const payload = configOverride || configIA;
  try {
    const res = await fetch(`${API_URL}/config-ia`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        usuarioId: usuario.id,
        limiteHorasDia: Number(payload.limiteHorasDia),
      }),
    });
    if (!res.ok) throw new Error();
    mostrarAviso('Configuração BYOK salva com sucesso!');
  } catch {
    mostrarAviso('Erro ao salvar configuração de IA.', true);
  }
};

  const gerarCronograma = async () => {
    setCarregandoIA(true);
    try {
      const res = await fetch(`${API_URL}/agenda/gerar?usuarioId=${usuario.id}`, { method: 'POST' });
      if (!res.ok) throw new Error();
      const novosBlocos = await res.json();
      setAgenda(novosBlocos);
      mostrarAviso('Agenda recalculada pela IA com sucesso!');
    } catch {
      mostrarAviso('Erro ao gerar cronograma.', true);
    } finally {
      setCarregandoIA(false);
    }
  };

  const eliminarBloco = async (id) => {
    try {
      const res = await fetch(`${API_URL}/agenda/${id}`, { method: 'DELETE' });
      if (res.ok) setAgenda(agenda.filter((b) => b.id !== id));
    } catch {
      mostrarAviso('Erro ao remover bloco.', true);
    }
  };

  // Dados calculados para o Dashboard
  const primeiroNome = usuario.nomeCompleto?.split(' ')[0] || 'Estudante';
  const iniciais = (usuario.nomeCompleto || 'US')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');

  const tarefasPendentes = tarefas.filter((t) => t.status !== 'CONCLUIDA');
  const tarefasCriticas = tarefasPendentes.filter((t) => t.prioridade === 'ALTA');
  const totalHorasPendentes = tarefasPendentes.reduce((acc, t) => acc + (Number(t.horasEstimadas) || 0), 0);
  const metaSemanal = (Number(configIA.limiteHorasDia) || 3) * 7;
  const percentualMeta = Math.min(100, Math.round((totalHorasPendentes / metaSemanal) * 100));

  const menuItens = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'disciplinas', label: 'Disciplinas', icon: BookOpen },
    { id: 'tarefas', label: 'Tarefas e Provas', icon: CheckSquare },
    { id: 'rotina', label: 'Rotina', icon: CalendarClock },
    { id: 'agenda', label: 'Agenda IA', icon: Calendar },
    { id: 'foco', label: 'Foco & Dia', icon: Timer },
    { id: 'relatorios', label: 'Relatórios', icon: BarChart3 },
    { id: 'config', label: 'Config & BYOK', icon: Settings },
  ];

  return (
    <div className="dashboard-layout">
      {/* SIDEBAR ESQUERDA */}
      <aside className="sidebar">
        <div>
          <div className="sidebar-brand">
            <div className="brand-icon">
              <Sparkles size={18} />
            </div>
            <div>
              <h1>ChronosAI</h1>
              <span>Gestor Acadêmico</span>
            </div>
          </div>

          <nav className="sidebar-nav">
            {menuItens.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  className={`nav-item ${abaAtiva === item.id ? 'active' : ''}`}
                  onClick={() => setAbaAtiva(item.id)}
                >
                  <Icon size={18} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="ia-status-box">
            <div className="ia-status-top">
              <span>Motor IA (BYOK)</span>
              <span className="status-dot" />
            </div>
            <p>{configIA.provedor === 'OPENAI' ? 'OpenAI GPT ativo' : 'Google Gemini ativo'}</p>
          </div>

          <button className="btn-logout" onClick={handleLogout}>
            <LogOut size={16} /> Sair da Conta
          </button>
        </div>
      </aside>

      {/* ÁREA PRINCIPAL */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <span className="semester-pill">2026.2</span>
            <span>{usuario.curso || 'Bacharelado em Sistemas de Informação'}</span>
          </div>

          <div className="topbar-right">
            <button
              className="icon-circle-btn"
              title={temaEscuro ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
              onClick={() => setTemaEscuro(!temaEscuro)}
            >
              {temaEscuro ? <Sun size={16} color="#f59e0b" /> : <Moon size={16} />}
            </button>
            <button className="icon-circle-btn" title="Notificações">
              <Bell size={16} />
            </button>
            <div className="user-pill">
              <div className="user-avatar">{iniciais}</div>
              <span>{usuario.nomeCompleto}</span>
            </div>
          </div>
        </header>

        <main className="content-container">
          {/* ABA 1: DASHBOARD */}
          {abaAtiva === 'dashboard' && (
            <>
              <div className="page-header">
                <div>
                  <h2>Olá, {primeiroNome}! 👋</h2>
                  <p>Semestre 2026.2 ({usuario.instituicaoEnsino || 'IFS – Campus Lagarto'})</p>
                </div>
                <button
                  className="btn btn-primary"
                  onClick={gerarCronograma}
                  disabled={carregandoIA}
                >
                  <RefreshCw size={16} />
                  {carregandoIA ? 'Recalculando...' : 'Recalcular Agenda com IA'}
                </button>
              </div>

              {mostrarBanner && (
                <div className="ia-banner">
                  <div className="ia-banner-left">
                    <div className="ia-banner-icon">
                      <Sparkles size={18} />
                    </div>
                    <div>
                      <h4>Motor Inteligente Pronto</h4>
                      <p>
                        Você possui <strong>{tarefasPendentes.length} tarefa(s) pendente(s)</strong> e{' '}
                        <strong>{agenda.length} bloco(s)</strong> organizados na sua Agenda IA.
                      </p>
                    </div>
                  </div>
                  <button className="btn-icon" onClick={() => setMostrarBanner(false)}>
                    <X size={16} />
                  </button>
                </div>
              )}

              {/* 4 CARDS KPI */}
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">ATIVIDADES PENDENTES</span>
                    <div className="kpi-icon purple"><CheckSquare size={16} /></div>
                  </div>
                  <div className="kpi-value-row">
                    <span className="kpi-value">{tarefasPendentes.length}</span>
                  </div>
                  <p className="kpi-sub">{agenda.length} blocos gerados pela IA</p>
                </div>

                <div className={`kpi-card ${tarefasCriticas.length > 0 ? 'critical' : ''}`}>
                  <div className="kpi-top">
                    <span className="kpi-label">PRÓXIMOS VENCIMENTOS</span>
                    <div className="kpi-icon red"><AlertTriangle size={16} /></div>
                  </div>
                  <div className="kpi-value-row">
                    <span className="kpi-value">{tarefasCriticas.length}</span>
                    {tarefasCriticas.length > 0 && <span className="badge badge-ALTA">Crítico</span>}
                  </div>
                  <p className="kpi-sub">Tarefas com prioridade Alta</p>
                </div>

                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">OFENSIVA (STREAK)</span>
                    <div className="kpi-icon amber"><Flame size={16} /></div>
                  </div>
                  <div className="kpi-value-row">
                    <span className="kpi-value">5 dias</span>
                    <span style={{ fontSize: '0.78rem', color: '#d97706', fontWeight: 600 }}>Em chamas!</span>
                  </div>
                  <p className="kpi-sub">Cronograma cumprido sem falhas</p>
                </div>

                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">HORAS NA SEMANA</span>
                    <div className="kpi-icon green"><Clock size={16} /></div>
                  </div>
                  <div className="kpi-value-row">
                    <span className="kpi-value">{totalHorasPendentes}h</span>
                    <span className="kpi-sub">/ {metaSemanal}h meta</span>
                  </div>
                  <p className="kpi-sub green">{percentualMeta}% da carga semanal alocada</p>
                </div>
              </div>

              {/* PROGRESSO DO SEMESTRE */}
              <div className="progress-card">
                <div className="progress-header">
                  <div>
                    <h3>Progresso do Semestre Letivo 2026.2</h3>
                    <p>03/08/2026 até 18/12/2026 • Restam 17 dias letivos</p>
                  </div>
                  <span className="progress-percent">68% concluído</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: '68%' }} />
                </div>
              </div>

              {/* FILA PRIORITÁRIA DE HOJE */}
              <div className="card">
                <div className="card-header-row">
                  <div>
                    <h3>Fila Prioritária de Hoje</h3>
                    <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      Ordenada pelo motor de IA (Prazo × Dificuldade × Peso)
                    </p>
                  </div>
                  <button
                    className="auth-link-btn"
                    style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem' }}
                    onClick={() => setAbaAtiva('tarefas')}
                  >
                    Ver todas as tarefas <ArrowRight size={15} />
                  </button>
                </div>

                {tarefasPendentes.length === 0 ? (
                  <div className="empty-state">
                    Nenhuma tarefa pendente! Clique em <strong>Tarefas e Provas</strong> para adicionar sua primeira atividade.
                  </div>
                ) : (
                  <div className="task-list">
                    {tarefasPendentes.slice(0, 5).map((t) => (
                      <div key={t.id} className="task-row">
                        <div className="task-row-left">
                          <button
                            className="btn-icon"
                            style={{ border: 'none' }}
                            onClick={() => alternarStatus(t.id)}
                            title="Marcar como concluída"
                          >
                            <Circle size={18} color="#4f46e5" />
                          </button>
                          <div>
                            <h4>
                              {t.titulo}
                              {t.prioridade === 'ALTA' && <span className="badge badge-ALTA">Crítico</span>}
                            </h4>
                            <div className="task-meta">
                              <span>{t.disciplina}</span>
                              <span>• Estimativa: {t.horasEstimadas}h</span>
                              <span>• Prazo: {t.prazoEntrega}</span>
                            </div>
                          </div>
                        </div>
                        <button className="btn btn-outline" onClick={() => setAbaAtiva('agenda')}>
                          Focar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ABA 2: TAREFAS E PROVAS (CRUD FUNCIONAL) */}
          {abaAtiva === 'tarefas' && (
            <TarefasView
              usuarioId={usuario.id}
              tarefas={tarefas}
              setTarefas={setTarefas}
              alternarStatus={alternarStatus}
              eliminarTarefa={eliminarTarefa}
              mostrarAviso={mostrarAviso}
              irParaFoco={() => setAbaAtiva('foco')}
            />
          )}

          {/* ABA 3: AGENDA IA (FUNCIONAL) */}
          {abaAtiva === 'agenda' && (
            <AgendaView
              agenda={agenda}
              configIA={configIA}
              carregandoIA={carregandoIA}
              gerarCronograma={gerarCronograma}
              eliminarBloco={eliminarBloco}
            />
          )}

          {/* ABA 4: CONFIG & BYOK (FUNCIONAL) */}
          {abaAtiva === 'config' && (
            <ConfigView
              usuario={usuario}
              configIA={configIA}
              setConfigIA={setConfigIA}
              guardarConfigIA={guardarConfigIA}
              mostrarAviso={mostrarAviso}
            />
          )}

          {/* ABA 5: Disciplinas (FUNCIONAL) */}
          {abaAtiva === 'disciplinas' && (
            <DisciplinasView usuarioId={usuario.id} mostrarAviso={mostrarAviso} />
          )}  

          {/* ABA 6: Rotina (FUNCIONAL) */}
          {abaAtiva === 'rotina' && (
            <RotinaView usuarioId={usuario.id} mostrarAviso={mostrarAviso} />
          )}

          {/* ABA 7: Foco (FUNCIONAL) */}
          {abaAtiva === 'foco' && (
            <FocoView
              agenda={agenda}
              tarefas={tarefas}
              mostrarAviso={mostrarAviso}
            />
          )}

          {/* ABA 8: Relatorios (FUNCIONAL) */}
          {abaAtiva === 'relatorios' && (
            <RelatoriosView
              usuarioId={usuario.id}
              tarefas={tarefas}
              configIA={configIA}
            />
          )}
        </main>
      </div>
    </div>
  );
}