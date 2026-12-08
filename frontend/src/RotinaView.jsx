import { useState, useEffect } from 'react';
import {
  Briefcase,
  CalendarOff,
  Check,
  Coffee,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';

const API_URL = 'http://localhost:8080/api/rotina';

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const TURNOS = [
  { id: 'manha', label: 'Manhã', horario: '08:00 – 12:00' },
  { id: 'tarde', label: 'Tarde', horario: '14:00 – 18:00' },
  { id: 'noite', label: 'Noite', horario: '19:00 – 22:30' },
];

const criarGradeLimpa = () => ({
  manha: ['DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL'],
  tarde: ['DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL'],
  noite: ['DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL', 'DISPONIVEL'],
});

const CICLO_ESTADO = {
  DISPONIVEL: 'FIXO',
  FIXO: 'LAZER',
  LAZER: 'DISPONIVEL',
};

export default function RotinaView({ usuarioId, mostrarAviso, onRotinaSalva }) {
  const [grade, setGrade] = useState(criarGradeLimpa);
  const [limiteEstudoContinuo, setLimiteEstudoContinuo] = useState(3);
  const [antecedenciaEntrega, setAntecedenciaEntrega] = useState(2);
  const [diasInativos, setDiasInativos] = useState([]);
  const [mostrarInputInativo, setMostrarInputInativo] = useState(false);
  const [novaDataInativa, setNovaDataInativa] = useState('');
  const [salvando, setSalvando] = useState(false);

  const resetarCampos = () => {
    setGrade(criarGradeLimpa());
    setLimiteEstudoContinuo(3);
    setAntecedenciaEntrega(2);
    setDiasInativos([]);
    setMostrarInputInativo(false);
    setNovaDataInativa('');
  };

  useEffect(() => {
    const carregarRotina = async () => {
      try {
        const res = await fetch(`${API_URL}?usuarioId=${usuarioId}`);
        if (res.ok && res.status !== 204) {
          const data = await res.json();
          setGrade(data.gradeJson ? JSON.parse(data.gradeJson) : criarGradeLimpa());
          setLimiteEstudoContinuo(data.limiteEstudoContinuo ?? 3);
          setAntecedenciaEntrega(data.antecedenciaEntrega ?? 2);
          setDiasInativos(data.diasInativosJson ? JSON.parse(data.diasInativosJson) : []);
        } else {
          // Usuário novo (sem rotina salva no banco): inicia com a grade limpa
          resetarCampos();
        }
      } catch {
        resetarCampos();
        mostrarAviso('Erro ao carregar rotina.', true);
      }
    };

    if (usuarioId) {
      carregarRotina();
    } else {
      resetarCampos();
    }
  }, [usuarioId]);

  const alternarCelula = (turnoId, diaIdx) => {
    setGrade((prev) => {
      const linhaAtual = [...prev[turnoId]];
      linhaAtual[diaIdx] = CICLO_ESTADO[linhaAtual[diaIdx]] || 'DISPONIVEL';
      return { ...prev, [turnoId]: linhaAtual };
    });
  };

  const restaurarGrade = () => {
    resetarCampos();
    mostrarAviso('Grade restaurada! Clique em "Salvar Rotina Base" para aplicar.');
  };

  const salvarRotina = async () => {
    setSalvando(true);
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          usuarioId,
          gradeJson: JSON.stringify(grade),
          limiteEstudoContinuo: Number(limiteEstudoContinuo),
          antecedenciaEntrega: Number(antecedenciaEntrega),
          diasInativosJson: JSON.stringify(diasInativos),
        }),
      });
      if (!res.ok) throw new Error();
      const rotinaSalva = await res.json();
      if (onRotinaSalva) onRotinaSalva(rotinaSalva);
      mostrarAviso('Rotina base salva com sucesso no Banco de Dados!');
    } catch {
      mostrarAviso('Erro ao salvar rotina.', true);
    } finally {
      setSalvando(false);
    }
  };

  const adicionarDiaInativo = () => {
    if (!novaDataInativa || diasInativos.includes(novaDataInativa)) return;
    setDiasInativos([...diasInativos, novaDataInativa]);
    setNovaDataInativa('');
    setMostrarInputInativo(false);
  };

  const removerDiaInativo = (data) => {
    setDiasInativos(diasInativos.filter((d) => d !== data));
  };

  const renderCelula = (estado) => {
    if (estado === 'DISPONIVEL') {
      return (
        <>
          <Sparkles size={15} />
          <strong>Disponível</strong>
          <span>Estudo IA</span>
        </>
      );
    }
    if (estado === 'FIXO') {
      return (
        <>
          <Briefcase size={15} />
          <strong>Fixo</strong>
          <span>Trabalho / Aula</span>
        </>
      );
    }
    return (
      <>
        <Coffee size={15} />
        <strong>Lazer / Sono</strong>
        <span>Protegido</span>
      </>
    );
  };

  return (
    <div>
      {/* Cabeçalho */}
      <div className="page-header">
        <div>
          <h2>Matriz de Rotina e Disponibilidade</h2>
          <p>Clique em qualquer turno da grade para alternar entre Disponível, Compromisso Fixo ou Lazer</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={restaurarGrade}
            disabled={salvando}
          >
            <RotateCcw size={15} /> Restaurar Grade
          </button>
          <button className="btn btn-primary" onClick={salvarRotina} disabled={salvando}>
            <Check size={16} /> {salvando ? 'Salvando...' : 'Salvar Rotina Base'}
          </button>
        </div>
      </div>

      <div className="rotina-layout">
        {/* Coluna Esquerda: Grade Semanal */}
        <div className="card">
          <div className="rotina-legend">
            <span><i className="leg-dot green" /> Disponível para Estudo</span>
            <span><i className="leg-dot red" /> Compromisso Fixo (Trabalho/Aulas)</span>
            <span><i className="leg-dot gray" /> Lazer / Descanso</span>
          </div>

          <div className="rotina-table-wrap">
            <div className="rotina-grid">
              <div className="rotina-col-head">TURNO</div>
              {DIAS.map((dia) => (
                <div key={dia} className="rotina-col-head center">{dia}</div>
              ))}

              {TURNOS.map((turno) => (
                <div key={turno.id} style={{ display: 'contents' }}>
                  <div className="rotina-turno-box">
                    <strong>{turno.label}</strong>
                    <span>{turno.horario}</span>
                  </div>

                  {grade[turno.id].map((estado, idx) => (
                    <button
                      key={`${turno.id}-${idx}`}
                      type="button"
                      className={`rotina-cell cell-${estado}`}
                      onClick={() => alternarCelula(turno.id, idx)}
                      title="Clique para alternar"
                    >
                      {renderCelula(estado)}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Coluna Direita: Bem-Estar + Google Agenda */}
        <div className="rotina-side">
          <div className="card">
            <h3 style={{ marginBottom: '18px' }}>
              <SlidersHorizontal size={18} color="#4f46e5" /> Limites de Bem-Estar & IA
            </h3>

            <div className="slider-group">
              <div className="slider-header">
                <label>Limite de Estudo Contínuo</label>
                <span>{limiteEstudoContinuo} horas</span>
              </div>
              <input
                type="range"
                min="1"
                max="6"
                value={limiteEstudoContinuo}
                onChange={(e) => setLimiteEstudoContinuo(Number(e.target.value))}
              />
              <p>A IA fragmentará tarefas maiores que {limiteEstudoContinuo}h para evitar fadiga (RF049).</p>
            </div>

            <div className="slider-group">
              <div className="slider-header">
                <label>Antecedência de Entrega</label>
                <span>{antecedenciaEntrega} dias antes</span>
              </div>
              <input
                type="range"
                min="0"
                max="7"
                value={antecedenciaEntrega}
                onChange={(e) => setAntecedenciaEntrega(Number(e.target.value))}
              />
              <p>Margem de segurança antes do prazo final oficial (RF051).</p>
            </div>

            <button
              type="button"
              className="btn-inativar"
              onClick={() => setMostrarInputInativo(!mostrarInputInativo)}
            >
              <CalendarOff size={16} /> Inativar Dia (Feriado / Doença)
            </button>

            {mostrarInputInativo && (
              <div className="inativo-input-row">
                <input
                  type="date"
                  value={novaDataInativa}
                  onChange={(e) => setNovaDataInativa(e.target.value)}
                />
                <button type="button" className="btn btn-primary" onClick={adicionarDiaInativo}>
                  OK
                </button>
              </div>
            )}

            {diasInativos.length > 0 && (
              <div className="inativos-list">
                {diasInativos.map((d) => (
                  <span key={d} className="inativo-chip">
                    {d}
                    <button type="button" onClick={() => removerDiaInativo(d)}>
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header-row" style={{ marginBottom: '10px' }}>
              <h3>Google Agenda</h3>
              <span
                className="sync-badge"
                style={{ background: 'rgba(100, 116, 139, 0.14)', color: '#64748b' }}
              >
                • Não conectado
              </span>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '14px', lineHeight: '1.45' }}>
              Eventos externos (estágio, reuniões e consultas) são importados automaticamente como bloqueios fixos via OAuth 2.0.
            </p>
            <button
              type="button"
              className="btn btn-outline"
              style={{ width: '100%', padding: '9px' }}
              onClick={() => mostrarAviso('Sincronização real com Google Agenda (OAuth 2.0) será ativada na etapa final do TCC.')}
            >
              Sincronizar Agora
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}