import { useState, useEffect, useMemo } from 'react';
import { Calculator } from 'lucide-react';

const CORES_BARRAS = ['#4f46e5', '#10b981', '#f59e0b', '#e11d48', '#8b5cf6'];

const AVALIACOES_PADRAO = [
  { id: 1, nome: 'Prova 1 (Unidade I)', peso: 40, nota: '' },
  { id: 2, nome: 'Trabalho Prático', peso: 20, nota: '' },
  { id: 3, nome: 'Prova 2 (Unidade II)', peso: 40, nota: '' },
];

export default function RelatoriosView({ usuarioId, tarefas, configIA, semestreAtual }) {
  const [disciplinasApi, setDisciplinasApi] = useState([]);
  const [disciplinaSelecionada, setDisciplinaSelecionada] = useState('');

  // Carrega disciplinas cadastradas no Backend
  useEffect(() => {
    const carregar = async () => {
      try {
        const res = await fetch(`http://localhost:8080/api/disciplinas?usuarioId=${usuarioId}`);
        if (res.ok) {
          const data = await res.json();
          setDisciplinasApi(data.filter((d) => !d.arquivada));
        }
      } catch {
        setDisciplinasApi([]);
      }
    };
    if (usuarioId) carregar();
  }, [usuarioId]);

  // Lista real de disciplinas do usuário (API + Tarefas)
  const listaDisciplinas = useMemo(() => {
    const nomes = new Set([
      ...disciplinasApi.map((d) => d.nome),
      ...tarefas.map((t) => t.disciplina).filter(Boolean),
    ]);
    return [...nomes];
  }, [disciplinasApi, tarefas]);

  useEffect(() => {
    if (listaDisciplinas.length === 0) {
      setDisciplinaSelecionada('');
    } else if (!listaDisciplinas.includes(disciplinaSelecionada)) {
      setDisciplinaSelecionada(listaDisciplinas[0]);
    }
  }, [listaDisciplinas, disciplinaSelecionada]);

  // Estado das notas por disciplina (salvo no localStorage por usuário)
  const storageKey = `chronos_simulador_${usuarioId}`;
  const [notasPorDisciplina, setNotasPorDisciplina] = useState(() => {
    try {
      const salvo = localStorage.getItem(storageKey);
      return salvo ? JSON.parse(salvo) : {};
    } catch {
      return {};
    }
  });

  const mediaStorageKey = `chronos_media_${usuarioId}`;
  const [mediaAprovacao, setMediaAprovacao] = useState(() => {
    return localStorage.getItem(mediaStorageKey) || '7.0';
  });

  const atualizarMedia = (valor) => {
    setMediaAprovacao(valor);
    localStorage.setItem(mediaStorageKey, valor);
  };

  const avaliacoesAtuais =
    notasPorDisciplina[disciplinaSelecionada] || AVALIACOES_PADRAO;

  const atualizarAvaliacao = (id, campo, valor) => {
    if (!disciplinaSelecionada) return;
    const atualizadas = avaliacoesAtuais.map((av) =>
      av.id === id ? { ...av, [campo]: valor } : av
    );
    const novoMapa = {
      ...notasPorDisciplina,
      [disciplinaSelecionada]: atualizadas,
    };
    setNotasPorDisciplina(novoMapa);
    localStorage.setItem(storageKey, JSON.stringify(novoMapa));
  };

  // Cálculo do Simulador de Notas
  const simulacao = useMemo(() => {
    let acumulada = 0;
    let pesoPendente = 0;

    avaliacoesAtuais.forEach((av) => {
      const peso = Number(av.peso) || 0;
      const notaTexto = String(av.nota).replace(',', '.').trim();
      if (notaTexto === '') {
        pesoPendente += peso;
      } else {
        const notaNum = Math.min(10, Math.max(0, Number(notaTexto) || 0));
        acumulada += notaNum * (peso / 100);
      }
    });

    const mediaNum = Number(String(mediaAprovacao).replace(',', '.'));
    const mediaAlvo = !isNaN(mediaNum) && mediaNum > 0 && mediaNum <= 10 ? mediaNum : 7.0;

    let necessaria = null;
    if (pesoPendente > 0) {
      necessaria = (mediaAlvo - acumulada) / (pesoPendente / 100);
    }

    return {
      acumulada,
      pesoPendente,
      necessaria,
      mediaAlvo,
      aprovado: acumulada >= mediaAlvo,
    };
  }, [avaliacoesAtuais, mediaAprovacao]);

  const mediaFmt = simulacao.mediaAlvo.toFixed(1).replace('.', ',');

  // Dados reais do Gráfico Semanal agrupados pelo prazo das tarefas do usuário
  const semanas = useMemo(() => {
    const base = [
      { label: 'Sem 1', planejado: 0, concluido: 0 },
      { label: 'Sem 2', planejado: 0, concluido: 0 },
      { label: 'Sem 3', planejado: 0, concluido: 0 },
      { label: 'Atual', planejado: 0, concluido: 0 },
    ];

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    tarefas.forEach((t) => {
      const horas = Number(t.horasEstimadas) || 0;
      const concluida = t.status === 'CONCLUIDA';
      let indice = 3; // Padrão: semana atual ou prazos futuros

      if (t.prazoEntrega) {
        const dataPrazo = new Date(`${t.prazoEntrega}T00:00:00`);
        if (!isNaN(dataPrazo.getTime())) {
          const diffDias = Math.floor((hoje - dataPrazo) / (1000 * 60 * 60 * 24));
          if (diffDias >= 15 && diffDias <= 21) indice = 0;
          else if (diffDias >= 8 && diffDias <= 14) indice = 1;
          else if (diffDias >= 1 && diffDias <= 7) indice = 2;
        }
      }

      base[indice].planejado += horas;
      if (concluida) base[indice].concluido += horas;
    });

    return base;
  }, [tarefas]);

  const maxHoras = Math.max(...semanas.map((s) => Math.max(s.planejado, s.concluido)), 1);
  const totalPlan = semanas.reduce((a, s) => a + s.planejado, 0);
  const totalConc = semanas.reduce((a, s) => a + s.concluido, 0);
  const taxaGlobal = totalPlan > 0 ? Math.round((totalConc / totalPlan) * 100) : 0;

  // Dados reais de Execução por Disciplina
  const execucaoDisciplinas = useMemo(() => {
    return listaDisciplinas.slice(0, 5).map((nome, idx) => {
      const daDisc = tarefas.filter((t) => t.disciplina === nome);
      const sugeridas = daDisc.reduce((a, t) => a + (Number(t.horasEstimadas) || 0), 0);
      const dedicadas = daDisc
        .filter((t) => t.status === 'CONCLUIDA')
        .reduce((a, t) => a + (Number(t.horasEstimadas) || 0), 0);
      const perc = sugeridas > 0 ? Math.min(100, Math.round((dedicadas / sugeridas) * 100)) : 0;
      return {
        nome,
        dedicadas,
        sugeridas,
        perc,
        cor: CORES_BARRAS[idx % CORES_BARRAS.length],
      };
    });
  }, [listaDisciplinas, tarefas]);

  return (
    <div>
      {/* Cabeçalho */}
      <div className="page-header">
        <div>
          <h2>Relatórios de Produtividade & Simulador de Notas</h2>
          <p>Compare horas planejadas vs. executadas e simule notas finais por peso (RF028, RF081, RF083)</p>
        </div>
      </div>

      {/* Linha Superior: 2 Cards */}
      <div className="rel-top-grid">
        {/* Card 1: Planejado vs. Concluído */}
        <div className="card">
          <div className="rel-chart-head">
            <div>
              <h3>Planejado vs. Concluído (Semanal)</h3>
              <p className="rel-sub">
                Taxa global de cumprimento de metas:{' '}
                <strong style={{ color: '#10b981' }}>{taxaGlobal}%</strong>
              </p>
            </div>
            <div className="rel-legend">
              <span><i className="rel-dot light" /> Planejado</span>
              <span><i className="rel-dot dark" /> Concluído</span>
            </div>
          </div>

          <div className="rel-bars-area">
            {semanas.map((s) => (
              <div key={s.label} className="rel-bar-col">
                <div className="rel-bar-pair">
                  <div
                    className="rel-bar plan"
                    style={{ height: `${s.planejado > 0 ? Math.max(12, (s.planejado / maxHoras) * 120) : 8}px` }}
                    title={`Planejado: ${s.planejado}h`}
                  />
                  <div
                    className="rel-bar done"
                    style={{ height: `${s.concluido > 0 ? Math.max(12, (s.concluido / maxHoras) * 120) : 8}px` }}
                    title={`Concluído: ${s.concluido}h`}
                  />
                </div>
                <strong>{s.label}</strong>
                <span>{s.concluido}h/{s.planejado}h</span>
              </div>
            ))}
          </div>
        </div>

        {/* Card 2: Execução por Disciplina */}
        <div className="card">
          <h3>Execução por Disciplina {semestreAtual ? `(${semestreAtual})` : ''}</h3>
          <p className="rel-sub" style={{ marginBottom: '18px' }}>
            Relação de horas dedicadas vs. horas sugeridas pela IA
          </p>

          {execucaoDisciplinas.length === 0 ? (
            <div className="empty-state">
              Nenhuma disciplina cadastrada ainda. Adicione suas matérias na aba <strong>Disciplinas</strong> para acompanhar a execução.
            </div>
          ) : (
            <div className="rel-disc-list">
              {execucaoDisciplinas.map((d) => (
                <div key={d.nome} className="rel-disc-item">
                  <div className="rel-disc-row">
                    <strong>{d.nome}</strong>
                    <span>{d.dedicadas}h / {d.sugeridas}h ({d.perc}%)</span>
                  </div>
                  <div className="disc-bar-track" style={{ marginBottom: 0 }}>
                    <div
                      style={{
                        width: `${d.perc}%`,
                        height: '100%',
                        borderRadius: '999px',
                        background: d.cor,
                        transition: 'width 0.25s',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Card Inferior: Simulador de Notas */}
      <div className="card">
        <div className="card-header-row" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="kpi-icon purple" style={{ width: '36px', height: '36px' }}>
              <Calculator size={18} />
            </div>
            <div>
              <h3>Simulador de Notas & Projeção de Aprovação</h3>
              <p className="rel-sub">
                Média institucional de aprovação: <strong>{mediaFmt}</strong> • Edite notas, pesos e média em tempo real
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                Média:
              </label>
              <input
                type="number"
                step="0.5"
                min="1"
                max="10"
                className="disc-select"
                style={{ width: '74px', padding: '7px 10px' }}
                value={mediaAprovacao}
                onChange={(e) => atualizarMedia(e.target.value)}
              />
            </div>

            {listaDisciplinas.length > 0 && (
              <select
                className="disc-select"
                value={disciplinaSelecionada}
                onChange={(e) => setDisciplinaSelecionada(e.target.value)}
              >
                {listaDisciplinas.map((nome) => (
                  <option key={nome} value={nome}>{nome}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {listaDisciplinas.length === 0 ? (
          <div className="empty-state" style={{ marginTop: '16px' }}>
            Cadastre pelo menos uma matéria na aba <strong>Disciplinas</strong> para usar o Simulador de Notas.
          </div>
        ) : (
          <div className="sim-layout">
            {/* Lista de Avaliações */}
            <div className="sim-list">
              {avaliacoesAtuais.map((av) => (
                <div key={av.id} className="sim-row">
                  <strong className="sim-name">{av.nome}</strong>

                  <div className="sim-field">
                    <label>Peso (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={av.peso}
                      onChange={(e) => atualizarAvaliacao(av.id, 'peso', e.target.value)}
                    />
                  </div>

                  <div className="sim-field">
                    <label>Nota (0 a 10)</label>
                    <input
                      type="text"
                      placeholder="Pendente"
                      value={av.nota}
                      onChange={(e) => atualizarAvaliacao(av.id, 'nota', e.target.value)}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Caixa de Projeção */}
            <div className="sim-result-box">
              <span className="sim-result-label">NOTA ATUAL ACUMULADA</span>
              <div className="sim-score">{simulacao.acumulada.toFixed(2)}</div>

              {simulacao.aprovado ? (
                <p className="sim-status ok">
                  Parabéns! Você já atingiu a média {mediaFmt} nesta disciplina.
                </p>
              ) : simulacao.pesoPendente > 0 ? (
                <>
                  <p className="sim-hint">Você precisa tirar na avaliação restante:</p>
                  <div
                    className="sim-needed"
                    style={{ color: simulacao.necessaria > 10 ? '#ef4444' : '#4f46e5' }}
                  >
                    {Math.max(0, simulacao.necessaria).toFixed(1)}
                  </div>
                  <p className="sim-sub-hint">
                    {simulacao.necessaria > 10
                      ? 'Acima de 10,0 — necessário prova final'
                      : `para alcançar a média ${mediaFmt}`}
                  </p>
                </>
              ) : (
                <p className="sim-status fail">
                  Média final abaixo de {mediaFmt}. Verifique a prova final.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}