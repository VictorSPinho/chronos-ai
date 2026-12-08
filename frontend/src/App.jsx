import { useState, useEffect, useMemo, useRef } from 'react';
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

function calcularSemestreAtual() {
  const hoje = new Date();
  return `${hoje.getFullYear()}.${hoje.getMonth() < 6 ? 1 : 2}`;
}

function dataLocalISO(data = new Date()) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function formatarDataBR(iso) {
  if (!iso || !iso.includes('-')) return '--/--/----';
  const [ano, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
}

function calcularDatasPadraoSemestre(semestreStr) {
  const match = String(semestreStr || '').match(/^(\d{4})\.([12])$/);
  const hoje = new Date();
  const ano = match ? Number(match[1]) : hoje.getFullYear();
  const periodo = match ? Number(match[2]) : hoje.getMonth() < 6 ? 1 : 2;

  return periodo === 1
    ? { inicio: `${ano}-02-01`, fim: `${ano}-06-30` }
    : { inicio: `${ano}-08-01`, fim: `${ano}-12-18` };
}

function calcularProgressoSemestre(inicioStr, fimStr) {
  const inicio = new Date(`${inicioStr}T00:00:00`);
  const fim = new Date(`${fimStr}T00:00:00`);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  if (isNaN(inicio.getTime()) || isNaN(fim.getTime()) || fim <= inicio) {
    return { percentual: 0, textoDatas: 'Defina as datas do semestre' };
  }

  const periodoFmt = `${formatarDataBR(inicioStr)} até ${formatarDataBR(fimStr)}`;

  if (hoje < inicio) {
    const diasFaltam = Math.ceil((inicio - hoje) / (1000 * 60 * 60 * 24));
    return { percentual: 0, textoDatas: `${periodoFmt} • Inicia em ${diasFaltam} dia(s)` };
  }

  if (hoje > fim) {
    return { percentual: 100, textoDatas: `${periodoFmt} • Semestre encerrado` };
  }

  const percentual = Math.min(100, Math.max(0, Math.round(((hoje - inicio) / (fim - inicio)) * 100)));
  let diasLetivos = 0;
  const cursor = new Date(hoje);
  while (cursor < fim) {
    cursor.setDate(cursor.getDate() + 1);
    const diaSem = cursor.getDay();
    if (diaSem !== 0 && diaSem !== 6) diasLetivos++;
  }

  return { percentual, textoDatas: `${periodoFmt} • Restam ${diasLetivos} dia(s) letivo(s)` };
}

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
  const [rotina, setRotina] = useState(null);
  const [disciplinas, setDisciplinas] = useState([]);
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
    setRotina(null);
    setDisciplinas([]);
  };

  const mostrarAviso = (texto, erro = false) => {
    setMensagem({ texto, erro });
    setTimeout(() => setMensagem(null), 4000);
  };

  const carregarDados = async (usuarioId) => {
    try {
      const [resTarefas, resAgenda, resConfig, resRotina, resDisc] = await Promise.all([
        fetch(`${API_URL}/tarefas?usuarioId=${usuarioId}`),
        fetch(`${API_URL}/agenda?usuarioId=${usuarioId}`),
        fetch(`${API_URL}/config-ia?usuarioId=${usuarioId}`),
        fetch(`${API_URL}/rotina?usuarioId=${usuarioId}`),
        fetch(`${API_URL}/disciplinas?usuarioId=${usuarioId}`),
      ]);

      if (resTarefas.ok) setTarefas(await resTarefas.json());
      if (resAgenda.ok) setAgenda(await resAgenda.json());
      if (resDisc.ok) setDisciplinas(await resDisc.json());
      if (resRotina.ok && resRotina.status !== 204) {
        setRotina(await resRotina.json());
      } else {
        setRotina(null);
      }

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

  const semestreAtivo = usuario?.semestreAtual || calcularSemestreAtual();

  const [ofensiva, setOfensiva] = useState(0);
  const [editandoDatas, setEditandoDatas] = useState(false);
  const [datasSemestre, setDatasSemestre] = useState(() =>
    calcularDatasPadraoSemestre(semestreAtivo)
  );

  const [mostrarNotificacoes, setMostrarNotificacoes] = useState(false);
  const [notifLidas, setNotifLidas] = useState([]);
  const notifRef = useRef(null);

  // Carrega notificações lidas do usuário atual
  useEffect(() => {
    setMostrarNotificacoes(false);
    if (!usuario?.id) {
      setNotifLidas([]);
      return;
    }
    try {
      const salvas = JSON.parse(localStorage.getItem(`chronos_notif_lidas_${usuario.id}`) || '[]');
      setNotifLidas(Array.isArray(salvas) ? salvas : []);
    } catch {
      setNotifLidas([]);
    }
  }, [usuario?.id]);

  // Fecha o painel ao clicar fora
  useEffect(() => {
    const aoClicarFora = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setMostrarNotificacoes(false);
      }
    };
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, []);

  // Gera notificações reais com base em tarefas, agenda, rotina e BYOK
  const notificacoes = useMemo(() => {
    if (!usuario?.id) return [];

    const lista = [];
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const hojeIso = dataLocalISO(hoje);

    // 1. Tarefas atrasadas e vencendo nos próximos 2 dias
    tarefas
      .filter((t) => t.status !== 'CONCLUIDA' && t.prazoEntrega)
      .forEach((t) => {
        const partes = String(t.prazoEntrega).slice(0, 10).split('-').map(Number);
        if (partes.length !== 3) return;
        const dataPrazo = new Date(partes[0], partes[1] - 1, partes[2]);
        const diffDias = Math.round((dataPrazo - hoje) / (1000 * 60 * 60 * 24));

        if (diffDias < 0) {
          lista.push({
            id: `atrasada-${t.id}-${t.prazoEntrega}`,
            tipo: 'critico',
            titulo: `Tarefa atrasada: ${t.titulo}`,
            descricao: `${t.disciplina || 'Geral'} • Venceu em ${formatarDataBR(t.prazoEntrega)}`,
            aba: 'tarefas',
          });
        } else if (diffDias <= 2) {
          const quando =
            diffDias === 0 ? 'vence hoje' : diffDias === 1 ? 'vence amanhã' : 'vence em 2 dias';
          lista.push({
            id: `prazo-${t.id}-${t.prazoEntrega}`,
            tipo: 'alerta',
            titulo: `${t.titulo} (${quando})`,
            descricao: `${t.disciplina || 'Geral'} • Estimativa de ${t.horasEstimadas || 1}h`,
            aba: 'tarefas',
          });
        }
      });

    // 2. Blocos de estudo da Agenda IA programados para hoje
    const blocosHoje = agenda.filter((b) => b.data === hojeIso);
    if (blocosHoje.length > 0) {
      lista.push({
        id: `agenda-hoje-${hojeIso}-${blocosHoje.length}`,
        tipo: 'info',
        titulo: `${blocosHoje.length} bloco(s) de estudo hoje`,
        descricao: `Próximo: ${blocosHoje[0].atividade} (${blocosHoje[0].horario})`,
        aba: 'foco',
      });
    }

    // 3. Lembretes de configuração inicial
    if (!configIA.apiKey) {
      lista.push({
        id: 'config-byok',
        tipo: 'config',
        titulo: 'Configure sua chave de IA (BYOK)',
        descricao: 'Adicione sua API Key do Gemini ou OpenAI para gerar agendas personalizadas.',
        aba: 'config',
      });
    }

    if (!rotina) {
      lista.push({
        id: 'config-rotina',
        tipo: 'config',
        titulo: 'Defina sua Matriz de Rotina',
        descricao: 'Marque seus turnos livres e compromissos fixos para a IA alocar melhor seu tempo.',
        aba: 'rotina',
      });
    }

    return lista;
  }, [usuario?.id, tarefas, agenda, configIA.apiKey, rotina]);

  const naoLidas = notificacoes.filter((n) => !notifLidas.includes(n.id)).length;

  const salvarLidas = (novaLista) => {
    setNotifLidas(novaLista);
    if (usuario?.id) {
      localStorage.setItem(`chronos_notif_lidas_${usuario.id}`, JSON.stringify(novaLista));
    }
  };

  const abrirNotificacao = (notif) => {
    if (!notifLidas.includes(notif.id)) {
      salvarLidas([...notifLidas, notif.id]);
    }
    setAbaAtiva(notif.aba);
    setMostrarNotificacoes(false);
  };

  const marcarTodasComoLidas = () => {
    const todosIds = [...new Set([...notifLidas, ...notificacoes.map((n) => n.id)])];
    salvarLidas(todosIds);
  };

  // Carrega ofensiva e datas reais sempre que trocar de usuário ou semestre
  useEffect(() => {
    if (!usuario?.id) {
      setOfensiva(0);
      return;
    }

    // 1. Ofensiva real por usuário (só mantém se concluiu tarefa hoje ou ontem)
    try {
      const salvoStreak = JSON.parse(localStorage.getItem(`chronos_streak_${usuario.id}`) || 'null');
      const hoje = dataLocalISO();
      const ontemDate = new Date();
      ontemDate.setDate(ontemDate.getDate() - 1);
      const ontem = dataLocalISO(ontemDate);

      if (salvoStreak && (salvoStreak.ultimaData === hoje || salvoStreak.ultimaData === ontem)) {
        setOfensiva(Number(salvoStreak.dias) || 0);
      } else {
        setOfensiva(0);
      }
    } catch {
      setOfensiva(0);
    }

    // 2. Datas do semestre (personalizadas pelo usuário ou padrão automático)
    const chaveDatas = `chronos_datas_${usuario.id}_${semestreAtivo}`;
    try {
      const salvas = JSON.parse(localStorage.getItem(chaveDatas) || 'null');
      setDatasSemestre(
        salvas?.inicio && salvas?.fim ? salvas : calcularDatasPadraoSemestre(semestreAtivo)
      );
    } catch {
      setDatasSemestre(calcularDatasPadraoSemestre(semestreAtivo));
    }
    setEditandoDatas(false);
  }, [usuario?.id, semestreAtivo]);

  const registrarOfensivaHoje = () => {
    if (!usuario?.id) return;
    const chave = `chronos_streak_${usuario.id}`;
    const hoje = dataLocalISO();
    const ontemDate = new Date();
    ontemDate.setDate(ontemDate.getDate() - 1);
    const ontem = dataLocalISO(ontemDate);

    let atual = { dias: 0, ultimaData: null };
    try {
      const salvo = JSON.parse(localStorage.getItem(chave) || 'null');
      if (salvo) atual = salvo;
    } catch {
      // ignora valor inválido
    }

    if (atual.ultimaData === hoje) {
      setOfensiva(Number(atual.dias) || 1);
      return;
    }

    const novosDias = atual.ultimaData === ontem ? (Number(atual.dias) || 0) + 1 : 1;
    localStorage.setItem(chave, JSON.stringify({ dias: novosDias, ultimaData: hoje }));
    setOfensiva(novosDias);
  };

  const salvarDatasSemestre = (e) => {
    e.preventDefault();
    if (!usuario?.id) return;
    localStorage.setItem(
      `chronos_datas_${usuario.id}_${semestreAtivo}`,
      JSON.stringify(datasSemestre)
    );
    setEditandoDatas(false);
    mostrarAviso('Datas do semestre atualizadas!');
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
        if (atualizada.status === 'CONCLUIDA') {
          registrarOfensivaHoje();
        }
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
  const progressoSemestre = calcularProgressoSemestre(datasSemestre.inicio, datasSemestre.fim);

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
            <span className="semester-pill">{semestreAtivo}</span>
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
            <div className="notif-wrapper" ref={notifRef}>
              <button
                type="button"
                className="icon-circle-btn notif-trigger"
                title="Notificações"
                onClick={() => setMostrarNotificacoes((prev) => !prev)}
              >
                <Bell size={16} />
                {naoLidas > 0 && (
                  <span className="notif-badge">
                    {naoLidas > 9 ? '9+' : naoLidas}
                  </span>
                )}
              </button>

              {mostrarNotificacoes && (
                <div className="notif-dropdown">
                  <div className="notif-header">
                    <div>
                      <h4>Notificações</h4>
                      <span>
                        {naoLidas > 0
                          ? `${naoLidas} não lida(s)`
                          : 'Tudo visualizado'}
                      </span>
                    </div>
                    {naoLidas > 0 && (
                      <button
                        type="button"
                        className="notif-mark-btn"
                        onClick={marcarTodasComoLidas}
                      >
                        Marcar lidas
                      </button>
                    )}
                  </div>

                  {notificacoes.length === 0 ? (
                    <div className="notif-empty">
                      <CheckCircle2 size={24} color="#10b981" />
                      <strong>Tudo em dia!</strong>
                      <span>Nenhuma pendência ou alerta no momento.</span>
                    </div>
                  ) : (
                    <div className="notif-list">
                      {notificacoes.map((n) => {
                        const lida = notifLidas.includes(n.id);
                        return (
                          <button
                            key={n.id}
                            type="button"
                            className={`notif-item ${lida ? 'lida' : 'nao-lida'}`}
                            onClick={() => abrirNotificacao(n)}
                          >
                            <div className={`notif-icon ${n.tipo}`}>
                              {n.tipo === 'critico' && <AlertTriangle size={15} />}
                              {n.tipo === 'alerta' && <Clock size={15} />}
                              {n.tipo === 'info' && <Sparkles size={15} />}
                              {n.tipo === 'config' && (
                                n.aba === 'rotina' ? <CalendarClock size={15} /> : <Settings size={15} />
                              )}
                            </div>
                            <div className="notif-body">
                              <strong>{n.titulo}</strong>
                              <p>{n.descricao}</p>
                            </div>
                            {!lida && <span className="notif-unread-dot" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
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
                  <p>Semestre {semestreAtivo} ({usuario.instituicaoEnsino || 'IFS – Campus Lagarto'})</p>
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

                {/* OFENSIVA (STREAK) */}
                <div className="kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">OFENSIVA (STREAK)</span>
                    <div className="kpi-icon amber"><Flame size={16} /></div>
                  </div>
                  <div className="kpi-value-row">
                    <span className="kpi-value">
                      {ofensiva} {ofensiva === 1 ? 'dia' : 'dias'}
                    </span>
                    {ofensiva >= 3 && (
                      <span style={{ fontSize: '0.78rem', color: '#d97706', fontWeight: 600 }}>
                        Em chamas!
                      </span>
                    )}
                  </div>
                  <p className="kpi-sub">
                    {ofensiva === 0
                      ? 'Conclua uma tarefa hoje para iniciar'
                      : 'Cronograma cumprido sem falhas'}
                  </p>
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
                    <h3>Progresso do Semestre Letivo {semestreAtivo}</h3>
                    <p>{progressoSemestre.textoDatas}</p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button
                      type="button"
                      className="auth-link-btn"
                      style={{ fontSize: '0.8rem' }}
                      onClick={() => setEditandoDatas(!editandoDatas)}
                    >
                      {editandoDatas ? 'Cancelar' : 'Ajustar datas'}
                    </button>
                    <span className="progress-percent">{progressoSemestre.percentual}% concluído</span>
                  </div>
                </div>

                {editandoDatas && (
                  <form
                    onSubmit={salvarDatasSemestre}
                    style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'end', marginBottom: '12px' }}
                  >
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>Início do Semestre</label>
                      <input
                        type="date"
                        required
                        value={datasSemestre.inicio}
                        onChange={(e) => setDatasSemestre({ ...datasSemestre, inicio: e.target.value })}
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>Fim do Semestre</label>
                      <input
                        type="date"
                        required
                        value={datasSemestre.fim}
                        onChange={(e) => setDatasSemestre({ ...datasSemestre, fim: e.target.value })}
                      />
                    </div>
                    <button type="submit" className="btn btn-primary">
                      Salvar datas
                    </button>
                  </form>
                )}

                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${progressoSemestre.percentual}%` }} />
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
                    onClick={() => {
                      setAbaAtiva('tarefas');
                      carregarDados(usuario.id);
                    }}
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
              disciplinas={disciplinas}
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
              tarefas={tarefas}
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
              onUsuarioAtualizado={(novoUsuario) => {
                setUsuario(novoUsuario);
                localStorage.setItem('chronos_usuario', JSON.stringify(novoUsuario));
              }}
            />
          )}

          {/* ABA 5: Disciplinas (FUNCIONAL) */}
          {abaAtiva === 'disciplinas' && (
            <DisciplinasView usuarioId={usuario.id} semestreAtual={usuario?.semestreAtual || calcularSemestreAtual()} mostrarAviso={mostrarAviso} />
          )}  

          {/* ABA 6: Rotina (FUNCIONAL) */}
          {abaAtiva === 'rotina' && (
            <RotinaView
              usuarioId={usuario.id}
              mostrarAviso={mostrarAviso}
              onRotinaSalva={setRotina}
            />
          )}

          {/* ABA 7: Foco (FUNCIONAL) */}
          {abaAtiva === 'foco' && (
            <FocoView
              agenda={agenda}
              tarefas={tarefas}
              rotina={rotina}
              mostrarAviso={mostrarAviso}
            />
          )}

          {/* ABA 8: Relatorios (FUNCIONAL) */}
          {abaAtiva === 'relatorios' && (
            <RelatoriosView
              usuarioId={usuario.id}
              tarefas={tarefas}
              configIA={configIA}
              semestreAtual={semestreAtivo}
            />
          )}
        </main>
      </div>
    </div>
  );
}