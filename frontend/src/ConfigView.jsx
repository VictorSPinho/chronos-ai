import { useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Key,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';

export default function ConfigView({
  usuario,
  configIA,
  setConfigIA,
  guardarConfigIA,
  mostrarAviso,
}) {
  const [subAba, setSubAba] = useState('ia'); // 'ia' | 'perfil' | 'notificacoes'
  const [novaChave, setNovaChave] = useState('');
  const [mostrarChave, setMostrarChave] = useState(false);
  const [ultimoTeste, setUltimoTeste] = useState(() => {
    return localStorage.getItem(`chronos_ultimo_teste_${usuario.id}`) || '';
  });

  // Preferências de notificações (salvas no localStorage)
  const notifKey = `chronos_notif_${usuario.id}`;
  const [notificacoes, setNotificacoes] = useState(() => {
    try {
      const salvo = localStorage.getItem(notifKey);
      return salvo
        ? JSON.parse(salvo)
        : {
            prazosCriticos: true,
            resumoDiario: true,
            limiteFaltas: true,
            dicasOciosidade: false,
          };
    } catch {
      return {
        prazosCriticos: true,
        resumoDiario: true,
        limiteFaltas: true,
        dicasOciosidade: false,
      };
    }
  });

  const alternarNotificacao = (campo) => {
    const atualizado = { ...notificacoes, [campo]: !notificacoes[campo] };
    setNotificacoes(atualizado);
    localStorage.setItem(notifKey, JSON.stringify(atualizado));
    mostrarAviso('Preferência de notificação atualizada.');
  };

  const ofuscarChave = (chave) => {
    if (!chave) return 'Nenhuma chave cadastrada';
    if (chave.length <= 6) return '••••••';
    return `${'•'.repeat(22)}${chave.slice(-4)}`;
  };

  const handleSalvarBYOK = async (e) => {
    e.preventDefault();
    const chaveFinal = novaChave.trim() !== '' ? novaChave.trim() : configIA.apiKey;
    const configAtualizada = { ...configIA, apiKey: chaveFinal };
    setConfigIA(configAtualizada);

    await guardarConfigIA(e, configAtualizada);

    const agora = new Date();
    const horaFmt = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const textoTeste = `Hoje às ${horaFmt}`;
    setUltimoTeste(textoTeste);
    localStorage.setItem(`chronos_ultimo_teste_${usuario.id}`, textoTeste);
    setNovaChave('');
  };

  const revogarChave = async (e) => {
    const configLimpa = { ...configIA, apiKey: '' };
    setConfigIA(configLimpa);
    setNovaChave('');
    await guardarConfigIA(e, configLimpa);
    setUltimoTeste('');
    localStorage.removeItem(`chronos_ultimo_teste_${usuario.id}`);
  };

  const chaveConectada = Boolean(configIA.apiKey && configIA.apiKey.trim().length > 0);

  return (
    <div>
      {/* Cabeçalho */}
      <div className="page-header">
        <div>
          <h2>Configurações, Perfil & IA (BYOK)</h2>
          <p>Gerencie sua chave de API própria, dados acadêmicos, tema e notificações</p>
        </div>
      </div>

      {/* Sub-abas */}
      <div className="config-subtabs">
        <button
          type="button"
          className={subAba === 'ia' ? 'active' : ''}
          onClick={() => setSubAba('ia')}
        >
          <Key size={15} /> Integração IA (BYOK)
        </button>
        <button
          type="button"
          className={subAba === 'perfil' ? 'active' : ''}
          onClick={() => setSubAba('perfil')}
        >
          <User size={15} /> Dados de Perfil
        </button>
        <button
          type="button"
          className={subAba === 'notificacoes' ? 'active' : ''}
          onClick={() => setSubAba('notificacoes')}
        >
          <Bell size={15} /> Notificações
        </button>
      </div>

      {/* SUB-ABA 1: INTEGRAÇÃO IA (BYOK) */}
      {subAba === 'ia' && (
        <div className="config-ia-layout">
          {/* Card Principal */}
          <div className="card">
            <span className="byok-pill">
              <ShieldCheck size={14} /> Arquitetura Bring Your Own Key (BYOK)
            </span>

            <h3 style={{ fontSize: '1.15rem', marginTop: '12px', marginBottom: '6px' }}>
              Provedor e Chave de API de Inteligência Artificial
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '22px' }}>
              Sua chave é criptografada antes de ser salva no banco e utilizada apenas nas requisições do seu cronograma via HTTPS.
            </p>

            <form onSubmit={handleSalvarBYOK}>
              <label className="config-step-label">1. Selecione o Provedor Homologado</label>
              <div className="provider-grid">
                <button
                  type="button"
                  className={`provider-card ${configIA.provedor === 'GEMINI' ? 'selected' : ''}`}
                  onClick={() => setConfigIA({ ...configIA, provedor: 'GEMINI' })}
                >
                  <div className="provider-top">
                    <strong>Google Gemini</strong>
                    {configIA.provedor === 'GEMINI' && <CheckCircle2 size={18} color="#4f46e5" />}
                  </div>
                  <span>Gemini 2.5 Flash / Pro • Cota gratuita generosa</span>
                </button>

                <button
                  type="button"
                  className={`provider-card ${configIA.provedor === 'OPENAI' ? 'selected' : ''}`}
                  onClick={() => setConfigIA({ ...configIA, provedor: 'OPENAI' })}
                >
                  <div className="provider-top">
                    <strong>OpenAI ChatGPT</strong>
                    {configIA.provedor === 'OPENAI' && <CheckCircle2 size={18} color="#4f46e5" />}
                  </div>
                  <span>GPT-4o / GPT-4o-mini • Alta precisão JSON</span>
                </button>
              </div>

              <label className="config-step-label" style={{ marginTop: '20px' }}>
                2. Chave de API ({configIA.provedor === 'OPENAI' ? 'OpenAI Platform' : 'Google AI Studio'})
              </label>

              <div className="saved-key-box">
                <div>
                  <span className="saved-key-label">CHAVE ATUAL SALVA (OFUSCADA)</span>
                  <div className="saved-key-value">
                    {mostrarChave ? configIA.apiKey || 'Nenhuma chave cadastrada' : ofuscarChave(configIA.apiKey)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className="btn-icon"
                    style={{ border: 'none' }}
                    onClick={() => setMostrarChave(!mostrarChave)}
                    title={mostrarChave ? 'Ocultar chave' : 'Mostrar chave'}
                  >
                    {mostrarChave ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                  {chaveConectada && (
                    <button
                      type="button"
                      className="btn-icon danger"
                      style={{ border: 'none' }}
                      onClick={revogarChave}
                      title="Revogar chave"
                    >
                      <Trash2 size={17} />
                    </button>
                  )}
                </div>
              </div>

              <div className="form-group" style={{ marginTop: '12px' }}>
                <input
                  type="password"
                  placeholder="Cole aqui uma nova chave de API para substituir..."
                  value={novaChave}
                  onChange={(e) => setNovaChave(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ maxWidth: '240px', marginTop: '14px' }}>
                <label>Limite de Horas de Estudo / Dia</label>
                <input
                  type="number"
                  min="1"
                  max="12"
                  value={configIA.limiteHorasDia}
                  onChange={(e) => setConfigIA({ ...configIA, limiteHorasDia: e.target.value })}
                />
              </div>

              <div className="config-footer-row">
                <div className={`config-status ${chaveConectada ? 'ok' : 'idle'}`}>
                  <CheckCircle2 size={16} />
                  <span>
                    {chaveConectada
                      ? `Status: Conectado${ultimoTeste ? ` • Último teste: ${ultimoTeste}` : ''}`
                      : 'Status: Modo Heurístico Local (sem chave externa)'}
                  </span>
                </div>

                <button type="submit" className="btn btn-primary">
                  <RefreshCw size={15} /> Validar e Salvar Chave
                </button>
              </div>
            </form>
          </div>

          {/* Card Lateral: Garantias de Segurança */}
          <div className="card">
            <h3 style={{ marginBottom: '16px', fontSize: '1rem' }}>
              <Lock size={17} color="#10b981" /> Garantias de Segurança
            </h3>
            <ul className="security-list">
              <li>
                <Check size={16} color="#10b981" />
                <span>O backend em Java nunca armazena chaves globais embutidas (RNF016).</span>
              </li>
              <li>
                <Check size={16} color="#10b981" />
                <span>
                  Padronização via Interface OO permite alternar entre Gemini e ChatGPT sem alterar a lógica da agenda (RNF017).
                </span>
              </li>
              <li>
                <Check size={16} color="#10b981" />
                <span>Você pode revogar ou apagar sua chave a qualquer momento.</span>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* SUB-ABA 2: DADOS DE PERFIL */}
      {subAba === 'perfil' && (
        <div className="card" style={{ maxWidth: '640px' }}>
          <h3 style={{ marginBottom: '16px' }}>
            <User size={18} color="#4f46e5" /> Dados Acadêmicos do Estudante
          </h3>
          <div className="form-group">
            <label>Nome Completo</label>
            <input value={usuario.nomeCompleto || ''} disabled />
          </div>
          <div className="form-group">
            <label>E-mail Cadastrado</label>
            <input value={usuario.email || ''} disabled />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Curso</label>
              <input value={usuario.curso || 'Sistemas de Informação'} disabled />
            </div>
            <div className="form-group">
              <label>Instituição de Ensino</label>
              <input value={usuario.instituicaoEnsino || 'IFS – Campus Lagarto'} disabled />
            </div>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '6px' }}>
            Seus dados de perfil estão protegidos conforme a LGPD e vinculados à sua conta local.
          </p>
        </div>
      )}

      {/* SUB-ABA 3: NOTIFICAÇÕES */}
      {subAba === 'notificacoes' && (
        <div className="card" style={{ maxWidth: '640px' }}>
          <h3 style={{ marginBottom: '16px' }}>
            <Bell size={18} color="#4f46e5" /> Preferências de Alertas
          </h3>
          <div className="notif-list">
            {[
              {
                key: 'prazosCriticos',
                titulo: 'Alertas de Prazos Críticos (< 24h)',
                desc: 'Destaca entregas urgentes no Dashboard e na fila prioritária.',
              },
              {
                key: 'resumoDiario',
                titulo: 'Resumo Diário da Agenda IA',
                desc: 'Exibe o banner inteligente com os blocos programados para hoje.',
              },
              {
                key: 'limiteFaltas',
                titulo: 'Aviso de Limite de Faltas (75%)',
                desc: 'Notifica quando uma disciplina atingir 75% ou mais do limite permitido.',
              },
              {
                key: 'dicasOciosidade',
                titulo: 'Sugestões de Aproveitamento de Ociosidade',
                desc: 'Propõe adiantar blocos de estudo quando você termina tarefas mais cedo.',
              },
            ].map((item) => (
              <label key={item.key} className="notif-row">
                <div>
                  <strong>{item.titulo}</strong>
                  <p>{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={notificacoes[item.key]}
                  onChange={() => alternarNotificacao(item.key)}
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}