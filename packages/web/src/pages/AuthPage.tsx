import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserPlus
} from 'lucide-react';
import { UserProfile, api } from '../lib/api';

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: Record<string, unknown>) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

const TURNSTILE_SITEKEY = '0x4AAAAAAGmR6oX-vkNI7Joq';

interface AuthPageProps {
  onAuthSuccess: (user: UserProfile) => void;
}

const REASON_MESSAGES: Record<string, string> = {
  CUSTOM_DOMAIN_NOT_ALLOWED: '偵測到使用自訂域名信箱，請改用 Gmail / Outlook / iCloud 等個人常用信箱。',
  EMAIL_ALREADY_REGISTERED: '此信箱已被其他帳號綁定，請改用其他個人信箱或直接登入。',
  SPOOF_OR_AUTH_FAILED: '郵件安全驗證（SPF / DKIM）未通過，請使用正規郵件服務發送。',
  SESSION_EXPIRED: '驗證階段已超時，請重新開始註冊。'
};

export function AuthPage({ onAuthSuccess }: AuthPageProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const isOAuthSetup = location.pathname.includes('oauth-setup');
  const isRegisterRoute = location.pathname.includes('register');

  const [mode, setMode] = useState<'login' | 'register'>(isRegisterRoute ? 'register' : 'login');

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [error, setError] = useState(searchParams.get('error') || '');
  const [loading, setLoading] = useState(false);

  // First-time OAuth username setup state
  const oauthToken = searchParams.get('token') || '';
  const oauthProvider = searchParams.get('provider') || '';
  const [oauthUsername, setOauthUsername] = useState(searchParams.get('suggested') || '');

  // 4-step Reverse Email Verification state
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [username, setUsername] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const [regToken, setRegToken] = useState('');
  const [verifyEmail, setVerifyEmail] = useState('register-verify@code.wusper.com');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [countdown, setCountdown] = useState(180);
  const [failReason, setFailReason] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    if (!isOAuthSetup) setMode(isRegisterRoute ? 'register' : 'login');
  }, [isRegisterRoute, isOAuthSetup]);

  // Load and render Cloudflare Turnstile widget on Step 1 of registration
  useEffect(() => {
    if (mode !== 'register' || step !== 1 || isOAuthSetup) return;
    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !turnstileRef.current || !window.turnstile) return;
      turnstileRef.current.innerHTML = '';
      window.turnstile.render(turnstileRef.current, {
        sitekey: TURNSTILE_SITEKEY,
        theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
        callback: (token: string) => setTurnstileToken(token),
        'expired-callback': () => setTurnstileToken('')
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existing = document.querySelector('script[data-turnstile]');
      if (!existing) {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.dataset.turnstile = '1';
        script.onload = renderWidget;
        document.head.appendChild(script);
      } else {
        existing.addEventListener('load', renderWidget, { once: true });
      }
    }

    return () => {
      cancelled = true;
    };
  }, [mode, step, isOAuthSetup]);

  // 1-second polling on Step 3
  useEffect(() => {
    if (step !== 3 || !regToken) return;
    setCountdown(180);

    const tick = window.setInterval(async () => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(tick);
          setFailReason('等候超時（3 分鐘），系統尚未收到指定主旨的驗證郵件。');
          return 0;
        }
        return prev - 1;
      });

      try {
        const res = await api.registerStatus(regToken);
        if (res.status === 'VERIFIED') {
          window.clearInterval(tick);
          setMaskedEmail(res.maskedEmail || '');
          setStep(4);
        } else if (res.status === 'FAILED' || res.status === 'EXPIRED') {
          window.clearInterval(tick);
          setFailReason(REASON_MESSAGES[res.reason || ''] || '郵件驗證失敗，請返回重試。');
        }
      } catch {}
    }, 1000);

    return () => window.clearInterval(tick);
  }, [step, regToken]);

  const copyText = async (label: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1600);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(identifier, loginPassword);
      onAuthSuccess(res.user);
      navigate('/workbench');
    } catch (err) {
      setError(err instanceof Error ? err.message : '登入失敗');
    } finally {
      setLoading(false);
    }
  };

  const handleOAuthComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.oauthComplete(oauthToken, oauthUsername);
      onAuthSuccess(res.user);
      navigate('/workbench');
    } catch (err) {
      setError(err instanceof Error ? err.message : '完成設定失敗');
    } finally {
      setLoading(false);
    }
  };

  const handleStartRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!turnstileToken) {
      setError('請先完成下方 Cloudflare Turnstile 人機驗證');
      return;
    }
    setLoading(true);
    try {
      const res = await api.registerStart(username, turnstileToken);
      setRegToken(res.token);
      setUsername(res.username);
      setVerifyEmail(res.verifyEmail);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : '無法啟動註冊');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('密碼長度需至少 8 碼');
      return;
    }
    if (password !== confirmPassword) {
      setError('兩次輸入的密碼不一致');
      return;
    }
    setLoading(true);
    try {
      const res = await api.registerComplete(regToken, password);
      onAuthSuccess(res.user);
      navigate('/workbench');
    } catch (err) {
      setError(err instanceof Error ? err.message : '設定密碼失敗');
    } finally {
      setLoading(false);
    }
  };

  const mailtoHref = `mailto:${verifyEmail}?subject=${encodeURIComponent(username)}&body=${encodeURIComponent(
    'Verify my code.wusper.com account'
  )}`;

  if (isOAuthSetup) {
    return (
      <main style={{ maxWidth: 460, margin: '48px auto', padding: '0 20px 60px' }}>
        <div className="card" style={{ padding: 28 }}>
          <div className="pill" style={{ marginBottom: 12 }}>
            <UserCheck size={14} strokeWidth={1.75} />
            首次 {oauthProvider.toUpperCase()} 登入
          </div>
          <h2 style={{ margin: '0 0 8px', fontSize: 20 }}>設定你的平台用戶名</h2>
          <p style={{ margin: '0 0 18px', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            3–24 字元，僅允許小寫英文字母、數字、底線與連字號，將用於你的公開作品網址 <code>/@用戶名</code>。
          </p>

          {error && (
            <div style={{ padding: '10px 14px', borderRadius: 12, border: '1px solid var(--danger)', color: 'var(--danger)', fontSize: 13, marginBottom: 14 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleOAuthComplete} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <input
              className="input"
              value={oauthUsername}
              onChange={(e) => setOauthUsername(e.target.value.toLowerCase())}
              placeholder="your_username"
              required
            />
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <CheckCircle2 size={15} strokeWidth={1.75} />
              {loading ? '建立帳號中...' : '完成並進入工作台'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 460, margin: '48px auto', padding: '0 20px 60px' }}>
      <div className="card" style={{ padding: 28 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 6,
            padding: 4,
            borderRadius: 9999,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            marginBottom: 24
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${mode === 'login' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => {
              setMode('login');
              setError('');
              navigate('/auth/login', { replace: true });
            }}
          >
            <LogIn size={14} strokeWidth={1.75} />
            登入
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'register' ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => {
              setMode('register');
              setError('');
              navigate('/auth/register', { replace: true });
            }}
          >
            <UserPlus size={14} strokeWidth={1.75} />
            電郵反向註冊
          </button>
        </div>

        {error && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 12,
              border: '1px solid var(--danger)',
              color: 'var(--danger)',
              fontSize: 13,
              marginBottom: 16,
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}
          >
            <ShieldAlert size={16} strokeWidth={1.75} />
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>用戶名或電郵</label>
              <input
                className="input"
                placeholder="your_username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>密碼</label>
              <input
                type="password"
                className="input"
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: 6 }}>
              <LogIn size={16} strokeWidth={1.75} />
              {loading ? '登入中...' : '登入工作台'}
            </button>

            <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-secondary)', margin: '10px 0 4px' }}>
              或使用第三方帳號一鍵登入（OAuth 2.0 + PKCE）
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <a href="/api/auth/x" className="btn btn-sm">
                X
              </a>
              <a href="/api/auth/google" className="btn btn-sm">
                Google
              </a>
              <a href="/api/auth/microsoft" className="btn btn-sm">
                Microsoft
              </a>
            </div>
          </form>
        ) : (
          <div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 20 }}>
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  style={{
                    flex: 1,
                    height: 4,
                    borderRadius: 9999,
                    background: n <= step ? 'var(--text-primary)' : 'var(--border)'
                  }}
                />
              ))}
            </div>

            {step === 1 && (
              <form onSubmit={handleStartRegister} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <h3 style={{ margin: 0, fontSize: 17 }}>步驟 1：設定平台用戶名</h3>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  3–24 字元，僅允許小寫英文字母、數字、底線與連字號。
                </p>
                <input
                  className="input"
                  placeholder="例如：alex_dev"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase())}
                  required
                />
                <div ref={turnstileRef} style={{ minHeight: 65 }} />
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  <Mail size={16} strokeWidth={1.75} />
                  {loading ? '檢查中...' : '下一步：反向郵件驗證'}
                </button>
              </form>
            )}

            {step === 2 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <h3 style={{ margin: 0, fontSize: 17 }}>步驟 2：發送驗證郵件</h3>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  請務必使用<strong>個人常用電郵</strong>（Gmail / Outlook / iCloud 等）發送，不接受自訂域名或臨時信箱。
                </p>

                <div style={{ padding: 14, borderRadius: 14, background: 'var(--bg-surface)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>收件地址</div>
                      <div style={{ fontSize: 13, fontWeight: 600, fontFamily: 'monospace' }}>{verifyEmail}</div>
                    </div>
                    <button type="button" className="btn btn-sm" onClick={() => copyText('email', verifyEmail)}>
                      <Copy size={13} strokeWidth={1.75} />
                      {copiedField === 'email' ? '已複製' : '複製'}
                    </button>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>郵件主旨（必須完全一致）</div>
                      <div style={{ fontSize: 13, fontWeight: 600, fontFamily: 'monospace' }}>{username}</div>
                    </div>
                    <button type="button" className="btn btn-sm" onClick={() => copyText('subject', username)}>
                      <Copy size={13} strokeWidth={1.75} />
                      {copiedField === 'subject' ? '已複製' : '複製'}
                    </button>
                  </div>
                </div>

                <a href={mailtoHref} className="btn">
                  <ExternalLink size={15} strokeWidth={1.75} />
                  一鍵打開郵箱
                </a>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setFailReason('');
                    setStep(3);
                  }}
                >
                  <CheckCircle2 size={15} strokeWidth={1.75} />
                  我已發送
                </button>
              </div>
            )}

            {step === 3 && (
              <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 16, padding: '12px 0' }}>
                {!failReason ? (
                  <>
                    <div className="ripple-loader">
                      <span />
                      <span />
                      <span />
                    </div>
                    <h3 style={{ margin: 0, fontSize: 17 }}>正在接收與校驗郵件...</h3>
                    <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                      請耐心等候系統接收與校驗郵件，切勿離開或重新整理頁面（每秒自動輪詢）。
                    </p>
                    <div className="pill" style={{ alignSelf: 'center' }}>
                      <RefreshCw size={12} strokeWidth={1.75} />
                      剩餘等候時間：{countdown} 秒
                    </div>
                  </>
                ) : (
                  <>
                    <ShieldAlert size={36} strokeWidth={1.75} style={{ margin: '0 auto', color: 'var(--danger)' }} />
                    <h3 style={{ margin: 0, fontSize: 17 }}>驗證未通過</h3>
                    <p style={{ margin: 0, fontSize: 13, color: 'var(--danger)', lineHeight: 1.6 }}>{failReason}</p>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setFailReason('');
                        setStep(1);
                      }}
                    >
                      <ArrowLeft size={15} strokeWidth={1.75} />
                      返回修改
                    </button>
                  </>
                )}
              </div>
            )}

            {step === 4 && (
              <form onSubmit={handleCompleteRegister} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="pill" style={{ alignSelf: 'flex-start', color: 'var(--success)' }}>
                  <CheckCircle2 size={14} strokeWidth={1.75} />
                  已驗證 @{username} ({maskedEmail})
                </div>
                <h3 style={{ margin: 0, fontSize: 17 }}>步驟 4：設定登入密碼</h3>
                <input
                  type="password"
                  className="input"
                  placeholder="輸入密碼（至少 8 碼）"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <input
                  type="password"
                  className="input"
                  placeholder="再次確認密碼"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  <KeyRound size={15} strokeWidth={1.75} />
                  {loading ? '建立帳號中...' : '完成註冊並進入工作台'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      <div style={{ textAlign: 'center', marginTop: 16, fontSize: 12, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
        <Lock size={13} strokeWidth={1.75} />
        OAuth 2.0 PKCE · Turnstile · PBKDF2-SHA256 保護
      </div>
    </main>
  );
}
