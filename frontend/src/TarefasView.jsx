import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';

const API_URL = 'http://localhost:8080/api/tarefas';

export default function TarefasView({
  usuarioId,
  tarefas,
  disciplinas = [],
  setTarefas,
  alternarStatus,
  eliminarTarefa,
  mostrarAviso,
  irParaFoco,
}) {
  const [filtro, setFiltro] = useState('TODAS'); // TODAS | PENDENTES | ATRASADAS | CONCLUIDAS
  const [busca, setBusca] = useState('');
  const [expandidas, setExpandidas] = useState({});
  const [novaSubtarefaTexto, setNovaSubtarefaTexto] = useState({});
  const [modalAberto, setModalAberto] = useState(false);

  const [novaTarefa, setNovaTarefa] = useState({
    titulo: '',
    disciplina: '',
    tipo: 'TAREFA',
    prazoEntrega: '',
    horasEstimadas: 2,
    dificuldade: 3,
    prioridade: 'MEDIA',
  });

  const hoje = new Date().toISOString().split('T')[0];

  const isAtrasada = (t) =>
    t.status !== 'CONCLUIDA' && t.prazoEntrega && t.prazoEntrega < hoje;

  const parseSubtarefas = (json) => {
    try {
      const lista = JSON.parse(json || '[]');
      return Array.isArray(lista) ? lista : [];
    } catch {
      return [];
    }
  };

  const toggleExpandir = (id) => {
    setExpandidas((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const criarTarefa = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...novaTarefa,
          usuarioId,
          horasEstimadas: Number(novaTarefa.horasEstimadas),
          dificuldade: Number(novaTarefa.dificuldade),
          subtarefasJson: '[]',
        }),
      });
      if (!res.ok) throw new Error();
      const criada = await res.json();
      setTarefas([...tarefas, criada]);
      setModalAberto(false);
      setNovaTarefa({
        titulo: '',
        disciplina: '',
        tipo: 'TAREFA',
        prazoEntrega: '',
        horasEstimadas: 2,
        dificuldade: 3,
        prioridade: 'MEDIA',
      });
      mostrarAviso('Tarefa/Prova cadastrada com sucesso!');
    } catch {
      mostrarAviso('Erro ao cadastrar tarefa.', true);
    }
  };

  const salvarSubtarefas = async (tarefaId, novaLista) => {
    const json = JSON.stringify(novaLista);
    try {
      const res = await fetch(`${API_URL}/${tarefaId}/subtarefas`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'text/plain' },
        body: json,
      });
      if (res.ok) {
        const atualizada = await res.json();
        setTarefas(tarefas.map((t) => (t.id === tarefaId ? atualizada : t)));
      }
    } catch {
      mostrarAviso('Erro ao atualizar checklist.', true);
    }
  };

  const adicionarSubtarefa = (tarefa) => {
    const texto = (novaSubtarefaTexto[tarefa.id] || '').trim();
    if (!texto) return;
    const atuais = parseSubtarefas(tarefa.subtarefasJson);
    const novaLista = [...atuais, { id: Date.now(), texto, concluida: false }];
    salvarSubtarefas(tarefa.id, novaLista);
    setNovaSubtarefaTexto((prev) => ({ ...prev, [tarefa.id]: '' }));
  };

  const alternarSubtarefa = (tarefa, subId) => {
    const atuais = parseSubtarefas(tarefa.subtarefasJson);
    const novaLista = atuais.map((s) =>
      s.id === subId ? { ...s, concluida: !s.concluida } : s
    );
    salvarSubtarefas(tarefa.id, novaLista);
  };

  const removerSubtarefa = (tarefa, subId) => {
    const atuais = parseSubtarefas(tarefa.subtarefasJson);
    salvarSubtarefas(tarefa.id, atuais.filter((s) => s.id !== subId));
  };

  const filtradas = tarefas.filter((t) => {
    if (filtro === 'PENDENTES' && t.status === 'CONCLUIDA') return false;
    if (filtro === 'CONCLUIDAS' && t.status !== 'CONCLUIDA') return false;
    if (filtro === 'ATRASADAS' && !isAtrasada(t)) return false;

    const termo = busca.toLowerCase();
    return (
      t.titulo.toLowerCase().includes(termo) ||
      (t.disciplina || '').toLowerCase().includes(termo)
    );
  });

  const formatarPrioridade = (p) => {
    if (p === 'ALTA') return 'Prioridade Alta';
    if (p === 'BAIXA') return 'Prioridade Baixa';
    return 'Prioridade Média';
  };

  const formatarTipo = (tipo) => {
    if (tipo === 'PROVA') return 'Prova';
    if (tipo === 'TRABALHO') return 'Trabalho';
    return 'Tarefa';
  };

  return (
    <div>
      {/* Cabeçalho */}
      <div className="page-header">
        <div>
          <h2>Planejamento de Tarefas e Provas</h2>
          <p>Gerencie entregas, subtarefas em checklist e acompanhe o tempo real gasto</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModalAberto(true)}>
          <Plus size={16} /> Nova Tarefa / Prova
        </button>
      </div>

      {/* Filtros e Busca */}
      <div className="disc-toolbar">
        <div className="disc-tabs">
          {[
            { id: 'TODAS', label: 'Todas' },
            { id: 'PENDENTES', label: 'Pendentes' },
            { id: 'ATRASADAS', label: 'Atrasadas' },
            { id: 'CONCLUIDAS', label: 'Concluídas' },
          ].map((f) => (
            <button
              key={f.id}
              className={filtro === f.id ? 'active' : ''}
              onClick={() => setFiltro(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="disc-search" style={{ maxWidth: '340px' }}>
          <Search size={16} color="#94a3b8" />
          <input
            placeholder="Buscar tarefa, prova ou disciplina..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
      </div>

      {/* Lista de Cards */}
      {filtradas.length === 0 ? (
        <div className="card empty-state">
          Nenhuma tarefa encontrada neste filtro. Clique em <strong>+ Nova Tarefa / Prova</strong> para adicionar.
        </div>
      ) : (
        <div className="task-list">
          {filtradas.map((t) => {
            const atrasada = isAtrasada(t);
            const concluida = t.status === 'CONCLUIDA';
            const subtarefas = parseSubtarefas(t.subtarefasJson);
            const concluidasCount = subtarefas.filter((s) => s.concluida).length;
            const progresso =
              subtarefas.length > 0
                ? Math.round((concluidasCount / subtarefas.length) * 100)
                : concluida
                ? 100
                : 0;
            const aberta = !!expandidas[t.id];

            return (
              <div
                key={t.id}
                className={`tp-card ${atrasada ? 'atrasada' : ''} ${concluida ? 'done' : ''}`}
              >
                <div className="tp-card-main">
                  <div className="tp-left">
                    <button
                      className="btn-icon"
                      style={{ border: 'none', marginTop: '2px' }}
                      onClick={() => alternarStatus(t.id)}
                      title="Alternar conclusão"
                    >
                      {concluida ? (
                        <CheckCircle2 size={20} color="#10b981" />
                      ) : (
                        <Circle size={20} color={atrasada ? '#ef4444' : '#6366f1'} />
                      )}
                    </button>

                    <div>
                      <div className="tp-badges">
                        <span className={`tp-type-badge tipo-${t.tipo || 'TAREFA'}`}>
                          {formatarTipo(t.tipo)}
                        </span>
                        <span className={`badge badge-${t.prioridade}`}>
                          {formatarPrioridade(t.prioridade)}
                        </span>
                        {atrasada && <span className="tp-late-badge">Atrasada</span>}
                      </div>

                      <h3 className="tp-title">{t.titulo}</h3>
                      <div className="task-meta">
                        <span>{t.disciplina}</span>
                        <span>• Estimativa: {t.horasEstimadas}h</span>
                        <span>
                          • Prazo: <strong>{t.prazoEntrega}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="tp-actions">
                    <button
                      className="btn btn-outline"
                      onClick={() => irParaFoco(t)}
                      title="Iniciar sessão de foco"
                    >
                      <Play size={13} /> Timer
                    </button>
                    <button
                      className="btn btn-outline"
                      onClick={() => toggleExpandir(t.id)}
                      title="Abrir checklist de subtarefas"
                    >
                      {progresso}% {aberta ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    <button
                      className="btn-icon danger"
                      onClick={() => eliminarTarefa(t.id)}
                      title="Excluir tarefa"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Checklist Expansível */}
                {aberta && (
                  <div className="tp-checklist">
                    <div className="tp-checklist-header">
                      <span>
                        Checklist de Subtarefas ({concluidasCount}/{subtarefas.length})
                      </span>
                      <span className="progress-percent">{progresso}%</span>
                    </div>

                    <div className="disc-bar-track" style={{ marginBottom: '12px' }}>
                      <div
                        className="progress-fill"
                        style={{ width: `${progresso}%`, height: '100%' }}
                      />
                    </div>

                    <div className="tp-sub-list">
                      {subtarefas.map((sub) => (
                        <div key={sub.id} className="tp-sub-item">
                          <label className={sub.concluida ? 'checked' : ''}>
                            <input
                              type="checkbox"
                              checked={sub.concluida}
                              onChange={() => alternarSubtarefa(t, sub.id)}
                            />
                            <span>{sub.texto}</span>
                          </label>
                          <button
                            className="btn-icon danger"
                            style={{ border: 'none', padding: '2px' }}
                            onClick={() => removerSubtarefa(t, sub.id)}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="tp-sub-add">
                      <input
                        placeholder="Adicionar nova subtarefa..."
                        value={novaSubtarefaTexto[t.id] || ''}
                        onChange={(e) =>
                          setNovaSubtarefaTexto((prev) => ({
                            ...prev,
                            [t.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            adicionarSubtarefa(t);
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ padding: '7px 14px' }}
                        onClick={() => adicionarSubtarefa(t)}
                      >
                        <Plus size={14} /> Adicionar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Nova Tarefa / Prova */}
      {modalAberto && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="card-header-row">
              <h3>Nova Tarefa / Prova</h3>
              <button className="btn-icon" onClick={() => setModalAberto(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={criarTarefa}>
              <div className="form-group">
                <label>Título *</label>
                <input
                  required
                  placeholder="Ex: Prova 2: Programação Dinâmica"
                  value={novaTarefa.titulo}
                  onChange={(e) => setNovaTarefa({ ...novaTarefa, titulo: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Disciplina *</label>
                <select
                  required
                  value={novaTarefa.disciplina}
                  onChange={(e) => setNovaTarefa({ ...novaTarefa, disciplina: e.target.value })}
                >
                  <option value="">
                    {disciplinas.length > 0
                      ? 'Selecione uma disciplina...'
                      : 'Nenhuma disciplina cadastrada'}
                  </option>
                  {disciplinas.map((d) => (
                    <option key={d.id} value={d.nome}>
                      {d.nome}
                    </option>
                  ))}
                </select>
              </div>
                <div className="form-group">
                  <label>Tipo</label>
                  <select
                    value={novaTarefa.tipo}
                    onChange={(e) => setNovaTarefa({ ...novaTarefa, tipo: e.target.value })}
                  >
                    <option value="TAREFA">Tarefa</option>
                    <option value="TRABALHO">Trabalho</option>
                    <option value="PROVA">Prova</option>
                  </select>
                </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Prazo de Entrega *</label>
                  <input
                    type="date"
                    required
                    value={novaTarefa.prazoEntrega}
                    onChange={(e) => setNovaTarefa({ ...novaTarefa, prazoEntrega: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Horas Estimadas</label>
                  <input
                    type="number"
                    min="1"
                    max="40"
                    value={novaTarefa.horasEstimadas}
                    onChange={(e) => setNovaTarefa({ ...novaTarefa, horasEstimadas: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Dificuldade (1 a 5)</label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={novaTarefa.dificuldade}
                    onChange={(e) => setNovaTarefa({ ...novaTarefa, dificuldade: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Prioridade</label>
                  <select
                    value={novaTarefa.prioridade}
                    onChange={(e) => setNovaTarefa({ ...novaTarefa, prioridade: e.target.value })}
                  >
                    <option value="ALTA">Alta</option>
                    <option value="MEDIA">Média</option>
                    <option value="BAIXA">Baixa</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                Salvar Tarefa / Prova
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}