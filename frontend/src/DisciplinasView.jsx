import { useState, useEffect } from 'react';
import { Archive, FileText, Minus, Plus, Search, Star, Trash2, X } from 'lucide-react';

const API_URL = 'http://localhost:8080/api/disciplinas';

export default function DisciplinasView({ usuarioId, semestreAtual = '2026.2', mostrarAviso }) {
  const [disciplinas, setDisciplinas] = useState([]);
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('ativas'); // 'ativas' | 'arquivadas'
  const [semestreFiltro, setSemestreFiltro] = useState(semestreAtual);
  const [modalAberto, setModalAberto] = useState(false);

  const [nova, setNova] = useState({
    nome: '',
    codigo: '',
    professor: '',
    semestre: semestreAtual,
    cargaHoraria: 60,
    dificuldade: 3,
    cor: '#6366f1',
    ementaUrl: '',
  });

  const carregarDisciplinas = async () => {
    try {
      const res = await fetch(`${API_URL}?usuarioId=${usuarioId}`);
      if (res.ok) setDisciplinas(await res.json());
    } catch {
      mostrarAviso('Erro ao carregar disciplinas.', true);
    }
  };

  useEffect(() => {
    if (usuarioId) carregarDisciplinas();
  }, [usuarioId]);

  const criarDisciplina = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...nova,
          usuarioId,
          cargaHoraria: Number(nova.cargaHoraria),
          dificuldade: Number(nova.dificuldade),
        }),
      });
      if (!res.ok) throw new Error();
      const criada = await res.json();
      setDisciplinas([...disciplinas, criada]);
      setModalAberto(false);
      setNova({
        nome: '', codigo: '', professor: '', semestre: '2026.2',
        cargaHoraria: 60, dificuldade: 3, cor: '#6366f1', ementaUrl: '',
      });
      mostrarAviso('Disciplina cadastrada com sucesso!');
    } catch {
      mostrarAviso('Erro ao cadastrar disciplina.', true);
    }
  };

  const alterarFaltas = async (id, delta) => {
    try {
      const res = await fetch(`${API_URL}/${id}/faltas?delta=${delta}`, { method: 'PATCH' });
      if (res.ok) {
        const atualizada = await res.json();
        setDisciplinas(disciplinas.map((d) => (d.id === id ? atualizada : d)));
      }
    } catch {
      mostrarAviso('Erro ao atualizar faltas.', true);
    }
  };

  const alternarArquivo = async (id) => {
    try {
      const res = await fetch(`${API_URL}/${id}/arquivar`, { method: 'PATCH' });
      if (res.ok) {
        const atualizada = await res.json();
        setDisciplinas(disciplinas.map((d) => (d.id === id ? atualizada : d)));
      }
    } catch {
      mostrarAviso('Erro ao arquivar disciplina.', true);
    }
  };

  const deletarDisciplina = async (id) => {
    try {
      const res = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setDisciplinas(disciplinas.filter((d) => d.id !== id));
        mostrarAviso('Disciplina removida.');
      }
    } catch {
      mostrarAviso('Erro ao remover disciplina.', true);
    }
  };

  const ativasCount = disciplinas.filter((d) => !d.arquivada).length;
  const arquivadasCount = disciplinas.filter((d) => d.arquivada).length;

  const filtradas = disciplinas.filter((d) => {
    const matchStatus = filtroStatus === 'ativas' ? !d.arquivada : d.arquivada;
    const matchSemestre = semestreFiltro === 'TODOS' || d.semestre === semestreFiltro;
    const termo = busca.toLowerCase();
    const matchBusca =
      d.nome.toLowerCase().includes(termo) ||
      (d.professor || '').toLowerCase().includes(termo) ||
      (d.codigo || '').toLowerCase().includes(termo);
    return matchStatus && matchSemestre && matchBusca;
  });

  const semestresDisponiveis = Array.from(
    new Set([
      semestreAtual,
      ...disciplinas.map((d) => d.semestre).filter(Boolean),
    ])
  ).sort((a, b) => b.localeCompare(a));

  return (
    <div>
      {/* Cabeçalho */}
      <div className="page-header">
        <div>
          <h2>Gestão de Disciplinas</h2>
          <p>Controle de carga horária, dificuldade para a IA, ementas e limite de faltas (75%)</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <select
            className="disc-select"
            value={semestreFiltro}
            onChange={(e) => setSemestreFiltro(e.target.value)}
          >
            {semestresDisponiveis.map((sem) => (
              <option key={sem} value={sem}>
                Semestre {sem} {sem === semestreAtual ? '(Ativo)' : ''}
              </option>
            ))}
            <option value="TODOS">Todos os Semestres</option>
          </select>
          <button className="btn btn-primary" onClick={() => setModalAberto(true)}>
            <Plus size={16} /> Nova Disciplina
          </button>
        </div>
      </div>

      {/* Barra de Busca e Filtros */}
      <div className="disc-toolbar">
        <div className="disc-search">
          <Search size={16} color="#94a3b8" />
          <input
            placeholder="Buscar por disciplina ou professor..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="disc-tabs">
          <button
            className={filtroStatus === 'ativas' ? 'active' : ''}
            onClick={() => setFiltroStatus('ativas')}
          >
            Ativas ({ativasCount})
          </button>
          <button
            className={filtroStatus === 'arquivadas' ? 'active' : ''}
            onClick={() => setFiltroStatus('arquivadas')}
          >
            Arquivadas ({arquivadasCount})
          </button>
        </div>
      </div>

      {/* Grid de Disciplinas */}
      {filtradas.length === 0 ? (
        <div className="card empty-state">
          Nenhuma disciplina encontrada. Clique em <strong>+ Nova Disciplina</strong> para começar!
        </div>
      ) : (
        <div className="disc-grid">
          {filtradas.map((d) => {
            const limiteFaltas = Math.max(1, Math.floor((d.cargaHoraria || 60) * 0.25));
            const faltas = d.faltas || 0;
            const perc = Math.min(100, Math.round((faltas / limiteFaltas) * 100));

            let statusClass = 'safe';
            let statusTexto = 'Frequência Segura';
            if (perc >= 100) {
              statusClass = 'danger';
              statusTexto = 'Limite Atingido!';
            } else if (perc >= 75) {
              statusClass = 'warn';
              statusTexto = `Atenção (${perc}%)`;
            }

            return (
              <div key={d.id} className="disc-card">
                <div className="disc-card-top">
                  <div className="disc-title-row">
                    <span className="disc-dot" style={{ background: d.cor || '#6366f1' }} />
                    <div>
                      <h3>{d.nome}</h3>
                      <p className="disc-prof">
                        {d.professor || 'Professor não informado'}
                        {d.codigo ? ` • ${d.codigo}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="disc-hours">{d.cargaHoraria}h</span>
                </div>

                <div className="disc-diff-row">
                  <span>Dificuldade (Peso IA):</span>
                  <div className="disc-stars">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        size={15}
                        fill={n <= (d.dificuldade || 3) ? '#f59e0b' : 'none'}
                        color={n <= (d.dificuldade || 3) ? '#f59e0b' : '#cbd5e1'}
                      />
                    ))}
                  </div>
                </div>

                <div className="disc-faltas-header">
                  <span>
                    <strong>Faltas: {faltas} / {limiteFaltas} ({perc}%)</strong>
                  </span>
                  <span className={`disc-badge ${statusClass}`}>{statusTexto}</span>
                </div>

                <div className="disc-bar-track">
                  <div className={`disc-bar-fill ${statusClass}`} style={{ width: `${perc}%` }} />
                </div>

                <div className="disc-card-footer">
                  <div className="disc-absence-ctrl">
                    <button className="btn-icon" onClick={() => alterarFaltas(d.id, -1)} title="Remover falta">
                      <Minus size={14} />
                    </button>
                    <button className="btn-icon" onClick={() => alterarFaltas(d.id, 1)} title="Registrar falta">
                      <Plus size={14} />
                    </button>
                    <span>Registrar ausência</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      className="disc-ementa-btn"
                      onClick={() =>
                        d.ementaUrl
                          ? window.open(d.ementaUrl, '_blank')
                          : mostrarAviso('Nenhum link de ementa cadastrado para esta disciplina.', true)
                      }
                    >
                      <FileText size={14} /> Ementa PDF
                    </button>
                    <button className="btn-icon" onClick={() => alternarArquivo(d.id)} title="Arquivar / Desarquivar">
                      <Archive size={14} />
                    </button>
                    <button className="btn-icon danger" onClick={() => deletarDisciplina(d.id)} title="Excluir">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Nova Disciplina */}
      {modalAberto && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="card-header-row">
              <h3>Nova Disciplina</h3>
              <button className="btn-icon" onClick={() => setModalAberto(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={criarDisciplina}>
              <div className="form-group">
                <label>Nome da Disciplina *</label>
                <input
                  required
                  placeholder="Ex: Banco de Dados II"
                  value={nova.nome}
                  onChange={(e) => setNova({ ...nova, nome: e.target.value })}
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Professor</label>
                  <input
                    placeholder="Ex: Prof. Me. Marcos"
                    value={nova.professor}
                    onChange={(e) => setNova({ ...nova, professor: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Código</label>
                  <input
                    placeholder="Ex: BSI-402"
                    value={nova.codigo}
                    onChange={(e) => setNova({ ...nova, codigo: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Carga Horária (h)</label>
                  <select
                    value={nova.cargaHoraria}
                    onChange={(e) => setNova({ ...nova, cargaHoraria: e.target.value })}
                  >
                    <option value={30}>30h (máx. 7 faltas)</option>
                    <option value={60}>60h (máx. 15 faltas)</option>
                    <option value={80}>80h (máx. 20 faltas)</option>
                    <option value={90}>90h (máx. 22 faltas)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Dificuldade (1 a 5)</label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={nova.dificuldade}
                    onChange={(e) => setNova({ ...nova, dificuldade: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Cor do Card</label>
                  <input
                    type="color"
                    value={nova.cor}
                    onChange={(e) => setNova({ ...nova, cor: e.target.value })}
                    style={{ height: '40px', padding: '4px' }}
                  />
                </div>
                <div className="form-group">
                  <label>Link da Ementa (opcional)</label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={nova.ementaUrl}
                    onChange={(e) => setNova({ ...nova, ementaUrl: e.target.value })}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                Salvar Disciplina
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}