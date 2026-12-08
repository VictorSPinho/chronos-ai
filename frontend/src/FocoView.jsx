import { useState, useEffect, useMemo } from 'react';
import {
  CheckCircle2,
  Circle,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Zap,
} from 'lucide-react';

const MAPA_DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];

function formatarDataHoje() {
  const hoje = new Date();
  const texto = hoje.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export default function FocoView({ agenda, tarefas, rotina, mostrarAviso }) {
  const [concluidos, setConcluidos] = useState([]);
  const [blocosAdiantados, setBlocosAdiantados] = useState([]);
  const [mostrarOciosidade, setMostrarOciosidade] = useState(true);

  // Estado do Pomodoro
  const [modoTimer, setModoTimer] = useState('50/10'); // '50/10' | '25/5'
  const [emPausa, setEmPausa] = useState(false);
  const [segundosRestantes, setSegundosRestantes] = useState(50 * 60);
  const [rodando, setRodando] = useState(false);
  const [itemFocoId, setItemFocoId] = useState(null);

  const diaHojeKey = MAPA_DIAS[new Date().getDay()];

  // Monta a Linha do Tempo de Hoje combinando blocos reais da IA + rotina salva do usuário
  const linhaDoTempo = useMemo(() => {
    const diaJs = new Date().getDay();
    const diaIdxGrade = diaJs === 0 ? 6 : diaJs - 1;

    // Padrão limpo para usuário novo (sem compromissos fixos inventados)
    let gradeHoje = { manha: 'DISPONIVEL', tarde: 'DISPONIVEL', noite: 'DISPONIVEL' };
    if (rotina?.gradeJson) {
      try {
        const g = JSON.parse(rotina.gradeJson);
        gradeHoje = {
          manha: g.manha?.[diaIdxGrade] || 'DISPONIVEL',
          tarde: g.tarde?.[diaIdxGrade] || 'DISPONIVEL',
          noite: g.noite?.[diaIdxGrade] || 'DISPONIVEL',
        };
      } catch {
        // mantém grade limpa caso o JSON esteja inválido
      }
    }

    // Horários livres de hoje conforme a Rotina
    const horariosLivresHoje = [];
    if (gradeHoje.manha === 'DISPONIVEL') {
      horariosLivresHoje.push('08:00 - 10:00', '10:00 - 12:00');
    }
    if (gradeHoje.tarde === 'DISPONIVEL') {
      horariosLivresHoje.push('14:00 - 16:00', '16:30 - 18:00');
    }
    if (gradeHoje.noite === 'DISPONIVEL') {
      horariosLivresHoje.push('19:00 - 20:30', '20:30 - 22:00');
    }

    // Blocos reais gerados pela IA para hoje
    const blocosHoje = agenda
      .filter((b) => {
        const norm = (b.diaSemana || '')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        return norm.startsWith(diaHojeKey);
      })
      .map((b) => ({
        id: `ia-${b.id}`,
        horario: b.horario || horariosLivresHoje[0] || '08:00 - 10:00',
        tipo: 'Bloco IA',
        titulo: b.atividade,
        subtitulo: b.disciplina,
      }));

    // Se não houver blocos da IA para hoje, aloca tarefas pendentes reais nos turnos disponíveis
    const fallbackTarefas =
      blocosHoje.length === 0 && horariosLivresHoje.length > 0
        ? tarefas
          .filter((t) => t.status !== 'CONCLUIDA')
          .slice(0, Math.min(2, horariosLivresHoje.length))
          .map((t, i) => ({
            id: `tarefa-${t.id}`,
            horario: horariosLivresHoje[i],
            tipo: 'Bloco IA',
            titulo: t.titulo,
            subtitulo: t.disciplina,
          }))
        : [];

    // Compromissos fixos de hoje (apenas se o usuário marcou na aba Rotina)
    const itensFixosHoje = [];
    if (gradeHoje.manha === 'FIXO') {
      itensFixosHoje.push({
        id: 'fixo-manha',
        horario: '08:00 - 12:00',
        tipo: 'Fixo',
        titulo: 'Compromisso Fixo (Trabalho / Aula)',
        subtitulo: 'Rotina Fixa • Manhã',
      });
    }
    if (gradeHoje.tarde === 'FIXO') {
      itensFixosHoje.push({
        id: 'fixo-tarde',
        horario: '14:00 - 18:00',
        tipo: 'Fixo',
        titulo: 'Compromisso Fixo (Trabalho / Aula)',
        subtitulo: 'Rotina Fixa • Tarde',
      });
    }
    if (gradeHoje.noite === 'FIXO') {
      itensFixosHoje.push({
        id: 'fixo-noite',
        horario: '19:00 - 22:30',
        tipo: 'Fixo',
        titulo: 'Compromisso Fixo (Trabalho / Aula)',
        subtitulo: 'Rotina Fixa • Noite',
      });
    }

    return [
      ...itensFixosHoje,
      ...blocosHoje,
      ...fallbackTarefas,
      ...blocosAdiantados,
    ].sort((a, b) => a.horario.localeCompare(b.horario));
  }, [agenda, tarefas, rotina, blocosAdiantados, diaHojeKey]);

  // Próximo bloco real de outro dia disponível para adiantar
  const blocoParaAdiantar = useMemo(() => {
    return agenda.find((b) => {
      const norm = (b.diaSemana || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return (
        !norm.startsWith(diaHojeKey) &&
        !blocosAdiantados.some((a) => a.id === `adiantado-${b.id}`)
      );
    });
  }, [agenda, blocosAdiantados, diaHojeKey]);

  // Só exibe o banner se o usuário concluiu algo hoje E existe bloco real para adiantar
  const exibirBannerOciosidade =
    mostrarOciosidade && concluidos.length > 0 && Boolean(blocoParaAdiantar);

  // Item selecionado para o Pomodoro
  const itemFocoAtual =
    linhaDoTempo.find((i) => i.id === itemFocoId) ||
    linhaDoTempo.find((i) => i.tipo === 'Bloco IA' && !concluidos.includes(i.id)) ||
    linhaDoTempo[0] ||
    null;

  // Contagem regressiva do Pomodoro
  useEffect(() => {
    if (!rodando) return;
    const intervalo = setInterval(() => {
      setSegundosRestantes((prev) => {
        if (prev <= 1) {
          setRodando(false);
          const proximoPausa = !emPausa;
          setEmPausa(proximoPausa);
          mostrarAviso(
            proximoPausa
              ? 'Sessão de foco concluída! Hora de fazer uma pausa.'
              : 'Pausa finalizada! Pronto para o próximo ciclo de foco.'
          );
          const minutos =
            modoTimer === '50/10'
              ? proximoPausa ? 10 : 50
              : proximoPausa ? 5 : 25;
          return minutos * 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(intervalo);
  }, [rodando, emPausa, modoTimer, mostrarAviso]);

  const trocarModoTimer = (novoModo) => {
    setRodando(false);
    setEmPausa(false);
    setModoTimer(novoModo);
    setSegundosRestantes((novoModo === '50/10' ? 50 : 25) * 60);
  };

  const resetarTimer = () => {
    setRodando(false);
    const minutos =
      modoTimer === '50/10'
        ? emPausa ? 10 : 50
        : emPausa ? 5 : 25;
    setSegundosRestantes(minutos * 60);
  };

  const alternarConclusao = (id) => {
    setConcluidos((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const adiantarBloco = () => {
    if (!blocoParaAdiantar) return;
    setBlocosAdiantados((prev) => [
      ...prev,
      {
        id: `adiantado-${blocoParaAdiantar.id}`,
        horario: '18:00 - 18:50',
        tipo: 'Bloco IA',
        titulo: `${blocoParaAdiantar.atividade} (Adiantado)`,
        subtitulo: blocoParaAdiantar.disciplina,
      },
    ]);
    mostrarAviso(`Bloco de ${blocoParaAdiantar.disciplina} adiantado para hoje!`);
    setMostrarOciosidade(false);
  };

  const minutosFmt = String(Math.floor(segundosRestantes / 60)).padStart(2, '0');
  const segundosFmt = String(segundosRestantes % 60).padStart(2, '0');

  return (
    <div>
      {/* Cabeçalho */}
      <div className="page-header">
        <div>
          <h2>Visão Diária & Modo Foco</h2>
          <p>{formatarDataHoje()} • Foco estrito nas entregas de hoje</p>
        </div>
      </div>

      {/* Banner de Aproveitamento de Ociosidade (apenas com conclusão real + bloco disponível) */}
      {exibirBannerOciosidade && (
        <div className="ociosidade-banner">
          <div className="ociosidade-left">
            <div className="ociosidade-icon">
              <Zap size={18} />
            </div>
            <div>
              <h4>Aproveitamento de Ociosidade Detectado!</h4>
              <p>
                Você concluiu uma atividade de hoje! Deseja adiantar o bloco de{' '}
                <strong>{blocoParaAdiantar.disciplina}</strong> para ganhar tempo livre?
              </p>
            </div>
          </div>

          <div className="ociosidade-actions">
            <button className="btn btn-success" onClick={adiantarBloco}>
              Sim, adiantar bloco
            </button>
            <button
              className="btn btn-outline"
              onClick={() => setMostrarOciosidade(false)}
            >
              Não, descansar
            </button>
          </div>
        </div>
      )}

      {/* Layout 2 Colunas: Linha do Tempo + Pomodoro */}
      <div className="foco-layout">
        {/* Coluna Esquerda: Linha do Tempo */}
        <div className="card">
          <h3 style={{ marginBottom: '16px' }}>Linha do Tempo de Hoje</h3>

          {linhaDoTempo.length === 0 ? (
            <div className="empty-state">
              Nenhuma atividade programada para hoje. Configure sua <strong>Rotina</strong>, adicione{' '}
              <strong>Tarefas e Provas</strong> ou gere sua <strong>Agenda IA</strong> para preencher o dia.
            </div>
          ) : (
            <div className="timeline-list">
              {linhaDoTempo.map((item) => {
                const concluido = concluidos.includes(item.id);
                const ehBlocoIA = item.tipo === 'Bloco IA';
                const selecionado = itemFocoAtual?.id === item.id;

                return (
                  <div
                    key={item.id}
                    className={`timeline-card ${ehBlocoIA ? 'ia-block' : 'fixed-block'} ${concluido ? 'done' : ''
                      } ${selecionado ? 'selected' : ''}`}
                    onClick={() => setItemFocoId(item.id)}
                  >
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ border: 'none' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        alternarConclusao(item.id);
                      }}
                      title="Marcar como concluído"
                    >
                      {concluido ? (
                        <CheckCircle2 size={20} color="#10b981" />
                      ) : (
                        <Circle size={20} color={ehBlocoIA ? '#4f46e5' : '#64748b'} />
                      )}
                    </button>

                    <div>
                      <div className="timeline-meta">
                        <span className="timeline-time">{item.horario}</span>
                        <span className={`timeline-tag ${ehBlocoIA ? 'tag-ia' : 'tag-fixo'}`}>
                          {item.tipo}
                        </span>
                      </div>
                      <h4 className="timeline-title">{item.titulo}</h4>
                      <span className="timeline-sub">{item.subtitulo}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Coluna Direita: Técnica Pomodoro */}
        <div className="card pomodoro-card">
          <div className="card-header-row" style={{ marginBottom: '18px' }}>
            <h3>
              <Timer size={18} color="#4f46e5" /> Técnica Pomodoro
            </h3>
            <span className={`pomo-mode-pill ${emPausa ? 'pausa' : ''}`}>
              {emPausa ? 'Pausa Curta' : 'Modo Foco'}
            </span>
          </div>

          <div className="pomo-switch">
            <button
              type="button"
              className={modoTimer === '50/10' ? 'active' : ''}
              onClick={() => trocarModoTimer('50/10')}
            >
              50 / 10 min
            </button>
            <button
              type="button"
              className={modoTimer === '25/5' ? 'active' : ''}
              onClick={() => trocarModoTimer('25/5')}
            >
              25 / 5 min
            </button>
          </div>

          <div className="pomo-display">
            <div className="pomo-clock">
              {minutosFmt}:{segundosFmt}
            </div>
            <p className="pomo-focus-label">
              Focando em: <strong>{itemFocoAtual?.titulo || 'Sessão livre de foco'}</strong>
            </p>
          </div>

          <div className="pomo-controls">
            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: 1, padding: '12px' }}
              onClick={() => setRodando(!rodando)}
            >
              {rodando ? <Pause size={16} /> : <Play size={16} />}
              {rodando ? 'Pausar Foco' : 'Iniciar Foco'}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '12px 14px' }}
              onClick={resetarTimer}
              title="Reiniciar cronômetro"
            >
              <RotateCcw size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}