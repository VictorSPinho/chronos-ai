import { useState } from 'react';
import { ArrowLeft, ArrowRight, Key, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react';

const API_AUTH = 'http://localhost:8080/api/auth';

function calcularSemestreAtual() {
  const hoje = new Date();
  return `${hoje.getFullYear()}.${hoje.getMonth() < 6 ? 1 : 2}`;
}

export default function AuthScreens({ onLoginSuccess }) {
  const [modo, setModo] = useState('login'); // 'login' | 'cadastro' | 'recuperar'
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  // Estado do Login
  const [loginData, setLoginData] = useState({ email: '', senha: '' });

  // Estado do Cadastro
  const [cadastroData, setCadastroData] = useState({
    nomeCompleto: '',
    email: '',
    curso: '',
    instituicaoEnsino: '',
    semestreAtual: calcularSemestreAtual(),
    senha: '',
    confirmarSenha: '',
    aceitouTermos: false,
  });

  // Estado da Recuperação de Senha
  const [etapaRecuperacao, setEtapaRecuperacao] = useState(1); // 1 = e-mail | 2 = código + nova senha
  const [codigoDemo, setCodigoDemo] = useState('');
  const [recuperacaoData, setRecuperacaoData] = useState({
    email: '',
    codigo: '',
    novaSenha: '',
    confirmarSenha: '',
  });

  const abrirRecuperacao = () => {
    setErro('');
    setSucesso('');
    setCodigoDemo('');
    setEtapaRecuperacao(1);
    setRecuperacaoData({
      email: loginData.email || '',
      codigo: '',
      novaSenha: '',
      confirmarSenha: '',
    });
    setModo('recuperar');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setErro('');
    setSucesso('');
    setCarregando(true);
    try {
      const res = await fetch(`${API_AUTH}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginData),
      });
      const data = await res.json();
      if (!res.ok) {
        setErro(data.erro || 'E-mail ou senha inválidos.');
        return;
      }
      onLoginSuccess(data);
    } catch {
      setErro('Não foi possível conectar ao servidor (porta 8080).');
    } finally {
      setCarregando(false);
    }
  };

  const handleCadastro = async (e) => {
    e.preventDefault();
    setErro('');
    setSucesso('');

    if (cadastroData.senha.length < 8) {
      setErro('A senha deve ter no mínimo 8 caracteres.');
      return;
    }
    if (cadastroData.senha !== cadastroData.confirmarSenha) {
      setErro('As senhas não coincidem.');
      return;
    }
    if (!cadastroData.aceitouTermos) {
      setErro('É obrigatório aceitar os Termos de Uso e a Política de Privacidade (LGPD).');
      return;
    }

    setCarregando(true);
    try {
      const res = await fetch(`${API_AUTH}/cadastro`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nomeCompleto: cadastroData.nomeCompleto,
          email: cadastroData.email,
          curso: cadastroData.curso,
          instituicaoEnsino: cadastroData.instituicaoEnsino,
          semestreAtual: cadastroData.semestreAtual,
          senha: cadastroData.senha,
          aceitouTermos: cadastroData.aceitouTermos,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErro(data.erro || 'Erro ao realizar cadastro.');
        return;
      }
      setSucesso('Conta criada com sucesso! Entrando...');
      setTimeout(() => onLoginSuccess(data), 800);
    } catch {
      setErro('Não foi possível conectar ao servidor (porta 8080).');
    } finally {
      setCarregando(false);
    }
  };

  const handleSolicitarCodigo = async (e) => {
    e.preventDefault();
    setErro('');
    setSucesso('');
    setCarregando(true);
    try {
      const res = await fetch(`${API_AUTH}/recuperar-senha/solicitar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: recuperacaoData.email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErro(data.erro || 'Não foi possível gerar o código de recuperação.');
        return;
      }
      setCodigoDemo(data.codigoDemo || '');
      setSucesso(data.mensagem || 'Código gerado com sucesso!');
      setEtapaRecuperacao(2);
    } catch {
      setErro('Não foi possível conectar ao servidor (porta 8080).');
    } finally {
      setCarregando(false);
    }
  };

  const handleRedefinirSenha = async (e) => {
    e.preventDefault();
    setErro('');
    setSucesso('');

    if (recuperacaoData.novaSenha.length < 8) {
      setErro('A nova senha deve ter no mínimo 8 caracteres.');
      return;
    }
    if (recuperacaoData.novaSenha !== recuperacaoData.confirmarSenha) {
      setErro('As senhas não coincidem.');
      return;
    }

    setCarregando(true);
    try {
      const res = await fetch(`${API_AUTH}/recuperar-senha/redefinir`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: recuperacaoData.email,
          codigo: recuperacaoData.codigo,
          novaSenha: recuperacaoData.novaSenha,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErro(data.erro || 'Erro ao redefinir a senha.');
        return;
      }
      setLoginData({ email: recuperacaoData.email, senha: '' });
      setCodigoDemo('');
      setEtapaRecuperacao(1);
      setModo('login');
      setSucesso(data.mensagem || 'Senha redefinida com sucesso! Faça login com sua nova senha.');
    } catch {
      setErro('Não foi possível conectar ao servidor (porta 8080).');
    } finally {
      setCarregando(false);
    }
  };

  if (modo === 'login') {
    return (
      <div className="auth-wrapper">
        <div className="auth-split-card">
          {/* Lado Esquerdo (Roxo) */}
          <div className="auth-hero">
            <div>
              <div className="auth-badge-brand">
                <Sparkles size={18} color="#fde047" />
                <span>ChronosAI</span>
              </div>
              <h1>Sua rotina acadêmica adaptada em tempo real pela IA.</h1>
              <p className="auth-hero-desc">
                Organize disciplinas, prazos e horários livres. Deixe nossa inteligência artificial
                realocar imprevistos automaticamente utilizando sua própria chave de API (BYOK).
              </p>
            </div>

            <div>
              <div className="auth-security-box">
                <ShieldCheck size={20} />
                <span>Arquitetura BYOK segura com criptografia de ponta a ponta.</span>
              </div>
              <p className="auth-footer-ifs">
                IFS – Campus Lagarto • Bacharelado em Sistemas de Informação
              </p>
            </div>
          </div>

          {/* Lado Direito (Formulário) */}
          <div className="auth-form-side">
            <h2>Bem-vindo de volta</h2>
            <p className="auth-subtitle">Acesse seu painel de gestão de tempo acadêmico.</p>

            {erro && <div className="auth-alert error">{erro}</div>}
            {sucesso && <div className="auth-alert success">{sucesso}</div>}

            <form onSubmit={handleLogin}>
              <div className="auth-field">
                <label>E-mail institucional ou pessoal</label>
                <div className="auth-input-icon">
                  <Mail size={18} />
                  <input
                    type="email"
                    required
                    placeholder="victor.pinho@academico.ifs.edu.br"
                    value={loginData.email}
                    onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="auth-field">
                <div className="auth-label-row">
                  <label>Senha</label>
                  <button
                    type="button"
                    className="auth-link-btn"
                    onClick={abrirRecuperacao}
                  >
                    Esqueci minha senha
                  </button>
                </div>
                <div className="auth-input-icon">
                  <Lock size={18} />
                  <input
                    type="password"
                    required
                    placeholder="••••••••••"
                    value={loginData.senha}
                    onChange={(e) => setLoginData({ ...loginData, senha: e.target.value })}
                  />
                </div>
              </div>

              <button type="submit" className="auth-btn-primary" disabled={carregando}>
                {carregando ? 'Entrando...' : 'Entrar'} <ArrowRight size={18} />
              </button>
            </form>

            <div className="auth-divider">
              <span>ou continue com</span>
            </div>

            <button
              type="button"
              className="auth-btn-google"
              onClick={() => setErro('Login social com Google (OAuth 2.0) será configurado na próxima etapa do TCC.')}
            >
              <strong style={{ color: '#ea4335' }}>G</strong> Entrar com Google
            </button>

            <p className="auth-switch-text">
              Ainda não possui conta?{' '}
              <button
                type="button"
                className="auth-link-btn"
                onClick={() => { setModo('cadastro'); setErro(''); setSucesso(''); }}
              >
                Cadastre-se gratuitamente
              </button>
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (modo === 'recuperar') {
    return (
      <div className="auth-wrapper">
        <div className="auth-register-card" style={{ maxWidth: '500px' }}>
          <div className="auth-register-header">
            <div className="auth-register-title">
              <div className="auth-logo-square">
                <Key size={20} color="#fff" />
              </div>
              <div>
                <h2>Recuperar Senha</h2>
                <p className="auth-subtitle" style={{ marginBottom: 0 }}>
                  {etapaRecuperacao === 1
                    ? 'Informe o e-mail cadastrado para gerar um código de verificação'
                    : 'Digite o código de 6 dígitos e defina sua nova senha'}
                </p>
              </div>
            </div>
          </div>

          {erro && <div className="auth-alert error">{erro}</div>}
          {sucesso && <div className="auth-alert success">{sucesso}</div>}

          {etapaRecuperacao === 2 && codigoDemo && (
            <div
              className="auth-alert"
              style={{
                background: 'rgba(79, 70, 229, 0.08)',
                border: '1px solid rgba(79, 70, 229, 0.28)',
                color: '#4f46e5',
                marginBottom: '16px',
              }}
            >
              Modo local (sem SMTP): seu código de verificação é <strong>{codigoDemo}</strong>
            </div>
          )}

          {etapaRecuperacao === 1 ? (
            <form onSubmit={handleSolicitarCodigo}>
              <div className="auth-field">
                <label>E-mail da conta</label>
                <div className="auth-input-icon">
                  <Mail size={18} />
                  <input
                    type="email"
                    required
                    placeholder="seu.email@academico.ifs.edu.br"
                    value={recuperacaoData.email}
                    onChange={(e) =>
                      setRecuperacaoData({ ...recuperacaoData, email: e.target.value })
                    }
                  />
                </div>
              </div>

              <button type="submit" className="auth-btn-primary" disabled={carregando}>
                {carregando ? 'Gerando código...' : 'Gerar Código de Verificação'}{' '}
                <ArrowRight size={18} />
              </button>
            </form>
          ) : (
            <form onSubmit={handleRedefinirSenha}>
              <div className="auth-field">
                <label>E-mail</label>
                <input type="email" value={recuperacaoData.email} disabled />
              </div>

              <div className="auth-field">
                <label>Código de Verificação (6 dígitos)</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  placeholder="000000"
                  value={recuperacaoData.codigo}
                  onChange={(e) =>
                    setRecuperacaoData({ ...recuperacaoData, codigo: e.target.value })
                  }
                />
              </div>

              <div className="auth-row-2">
                <div className="auth-field">
                  <label>Nova Senha (mín. 8 caracteres)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="••••••••"
                    value={recuperacaoData.novaSenha}
                    onChange={(e) =>
                      setRecuperacaoData({ ...recuperacaoData, novaSenha: e.target.value })
                    }
                  />
                </div>
                <div className="auth-field">
                  <label>Confirmar Nova Senha</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="••••••••"
                    value={recuperacaoData.confirmarSenha}
                    onChange={(e) =>
                      setRecuperacaoData({ ...recuperacaoData, confirmarSenha: e.target.value })
                    }
                  />
                </div>
              </div>

              <button type="submit" className="auth-btn-primary" disabled={carregando}>
                {carregando ? 'Redefinindo...' : 'Redefinir Senha'}
              </button>

              <p className="auth-switch-text" style={{ marginTop: '12px' }}>
                Precisa de outro código?{' '}
                <button
                  type="button"
                  className="auth-link-btn"
                  onClick={() => {
                    setEtapaRecuperacao(1);
                    setCodigoDemo('');
                    setErro('');
                    setSucesso('');
                  }}
                >
                  Solicitar novamente
                </button>
              </p>
            </form>
          )}

          <p className="auth-switch-text">
            <button
              type="button"
              className="auth-link-btn"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              onClick={() => {
                setModo('login');
                setErro('');
                setSucesso('');
              }}
            >
              <ArrowLeft size={15} /> Voltar para o Login
            </button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-register-card">
        <div className="auth-register-header">
          <div className="auth-register-title">
            <div className="auth-logo-square">
              <Sparkles size={20} color="#fff" />
            </div>
            <div>
              <h2>Criar Conta de Estudante</h2>
              <p className="auth-subtitle" style={{ marginBottom: 0 }}>
                Configure seu perfil acadêmico em menos de 1 minuto
              </p>
            </div>
          </div>
          <span className="auth-pill-tag">Gratuito • BYOK</span>
        </div>

        {erro && <div className="auth-alert error">{erro}</div>}
        {sucesso && <div className="auth-alert success">{sucesso}</div>}

        <form onSubmit={handleCadastro}>
          <div className="auth-field">
            <label>Nome Completo</label>
            <input
              type="text"
              required
              placeholder="Victor Santos Pinho"
              value={cadastroData.nomeCompleto}
              onChange={(e) => setCadastroData({ ...cadastroData, nomeCompleto: e.target.value })}
            />
          </div>

          <div className="auth-field">
            <label>E-mail</label>
            <input
              type="email"
              required
              placeholder="victor.pinho@academico.ifs.edu.br"
              value={cadastroData.email}
              onChange={(e) => setCadastroData({ ...cadastroData, email: e.target.value })}
            />
          </div>

          <div className="auth-row-2">
            <div className="auth-field">
              <label>Curso</label>
              <input
                type="text"
                placeholder="Sistemas de Informação"
                value={cadastroData.curso}
                onChange={(e) => setCadastroData({ ...cadastroData, curso: e.target.value })}
              />
            </div>
            <div className="auth-field">
              <label>Instituição de Ensino</label>
              <input
                type="text"
                placeholder="IFS – Campus Lagarto"
                value={cadastroData.instituicaoEnsino}
                onChange={(e) => setCadastroData({ ...cadastroData, instituicaoEnsino: e.target.value })}
              />
            </div>

            <div className="auth-field">
              <label>Semestre Atual</label>
              <input
                type="text"
                required
                placeholder="Ex: 2026.2"
                value={cadastroData.semestreAtual}
                onChange={(e) => setCadastroData({ ...cadastroData, semestreAtual: e.target.value })}
              />
            </div>
          </div>

          <div className="auth-row-2">
            <div className="auth-field">
              <label>Senha (mín. 8 caracteres)</label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="••••••••"
                value={cadastroData.senha}
                onChange={(e) => setCadastroData({ ...cadastroData, senha: e.target.value })}
              />
            </div>
            <div className="auth-field">
              <label>Confirmar Senha</label>
              <input
                type="password"
                required
                minLength={8}
                placeholder="••••••••"
                value={cadastroData.confirmarSenha}
                onChange={(e) => setCadastroData({ ...cadastroData, confirmarSenha: e.target.value })}
              />
            </div>
          </div>

          <label className="auth-lgpd-box">
            <input
              type="checkbox"
              checked={cadastroData.aceitouTermos}
              onChange={(e) => setCadastroData({ ...cadastroData, aceitouTermos: e.target.checked })}
            />
            <span>
              Li e aceito os <strong>Termos de Uso</strong> e a{' '}
              <strong>Política de Privacidade (LGPD)</strong>, autorizando o armazenamento seguro
              dos meus dados acadêmicos.
            </span>
          </label>

          <button type="submit" className="auth-btn-primary" disabled={carregando}>
            {carregando ? 'Cadastrando...' : 'Cadastrar'}
          </button>
        </form>

        <p className="auth-switch-text">
          Já possui cadastro?{' '}
          <button
            type="button"
            className="auth-link-btn"
            onClick={() => { setModo('login'); setErro(''); setSucesso(''); }}
          >
            Voltar para o Login
          </button>
        </p>
      </div>
    </div>
  );
}