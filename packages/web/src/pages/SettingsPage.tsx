import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Link2, Shield, ShieldAlert, Unlink, User } from 'lucide-react';
import { UserProfile } from '../lib/api';

interface SettingsPageProps {
  user: UserProfile | null;
}

interface Connection {
  provider: 'google' | 'x' | 'microsoft';
  created_at: number;
}

const PROVIDERS: Array<{ id: 'google' | 'x' | 'microsoft'; label: string }> = [
  { id: 'google', label: 'Google' },
  { id: 'x', label: 'X (Twitter)' },
  { id: 'microsoft', label: 'Microsoft' }
];

const PROVIDER_LABELS: Record<string, string> = {
  google: 'Google',
  x: 'X (Twitter)',
  microsoft: 'Microsoft'
};

const LINK_ERROR_MESSAGES: Record<string, string> = {
  oauth_already_bound_other: '此第三方帳號已被其他平台帳號綁定，請先在原帳號解除綁定後再試。',
  provider_already_bound: '你的帳號已經綁定過此第三方平台。',
  session_mismatch: '登入狀態不符，請重新登入後再進行綁定。',
  state_expired: '授權已逾時，請重新點擊綁定。',
  state_mismatch: '授權驗證失敗，請重試。'
};

export function SettingsPage({ user }: SettingsPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [hasPassword, setHasPassword] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busyProvider, setBusyProvider] = useState<string | null>(null);

  const loadConnections = () => {
    if (!user) return;
    fetch('/api/auth/connections', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { connections: [], hasPassword: false }))
      .then((d) => {
        setConnections(d.connections || []);
        setHasPassword(Boolean(d.hasPassword));
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadConnections();
  }, [user]);

  useEffect(() => {
    const linked = searchParams.get('linked');
    const status = searchParams.get('status');
    const err = searchParams.get('error');
    if (linked) {
      const label = PROVIDER_LABELS[linked] || linked;
      setNotice({
        type: 'success',
        text: status === 'already_linked' ? `此 ${label} 帳號先前已綁定至目前帳號。` : `已成功綁定 ${label} 帳號。`
      });
      setSearchParams({}, { replace: true });
      loadConnections();
    } else if (err) {
      setNotice({
        type: 'error',
        text: LINK_ERROR_MESSAGES[err] || `綁定失敗：${err}`
      });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]);

  const handleUnbind = async (provider: 'google' | 'x' | 'microsoft') => {
    setBusyProvider(provider);
    setNotice(null);
    try {
      const res = await fetch(`/api/auth/connections/${provider}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: 'error', text: data.message || '無法解除綁定' });
      } else {
        setNotice({ type: 'success', text: `已解除 ${PROVIDER_LABELS[provider]} 綁定。` });
        loadConnections();
      }
    } catch {
      setNotice({ type: 'error', text: '網路錯誤，請稍後再試。' });
    } finally {
      setBusyProvider(null);
    }
  };

  if (!user) {
    return (
      <main style={{ maxWidth: 640, margin: '48px auto', padding: '0 20px' }}>
        <div className="card" style={{ padding: 28, textAlign: 'center' }}>
          <h2 style={{ margin: '0 0 10px' }}>請先登入</h2>
          <p style={{ margin: '0 0 20px', fontSize: 14, color: 'var(--text-secondary)' }}>登入後即可管理個人帳號與第三方綁定。</p>
          <Link to="/auth/login" className="btn btn-primary">前往登入</Link>
        </div>
      </main>
    );
  }

  const canUnbind = hasPassword || connections.length > 1;

  return (
    <main style={{ maxWidth: 680, margin: '36px auto', padding: '0 20px 80px' }}>
      <Link to="/workbench" className="btn btn-ghost btn-sm" style={{ marginBottom: 16 }}>
        <ArrowLeft size={15} strokeWidth={1.75} />
        返回工作台
      </Link>

      <h1 style={{ margin: '0 0 20px', fontSize: 24, letterSpacing: '-0.02em' }}>帳號設定</h1>

      {notice && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 12,
            marginBottom: 16,
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            border: `1px solid ${notice.type === 'success' ? 'var(--success)' : 'var(--danger)'}`,
            color: notice.type === 'success' ? 'var(--success)' : 'var(--danger)',
            background: 'var(--bg-surface)'
          }}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 size={16} strokeWidth={1.75} />
          ) : (
            <ShieldAlert size={16} strokeWidth={1.75} />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="card" style={{ padding: 22, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ width: 42, height: 42, borderRadius: 9999, background: 'var(--bg-surface)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <User size={20} strokeWidth={1.75} />
          </span>
          <div>
            <div style={{ fontWeight: 650, fontSize: 16 }}>@{user.username}</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>個人作品主頁：code.wusper.com/@{user.username}</div>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 22 }}>
        <h2 style={{ margin: '0 0 14px', fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Shield size={17} strokeWidth={1.75} />
          第三方登入綁定
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {PROVIDERS.map((p) => {
            const bound = connections.some((c) => c.provider === p.id);
            return (
              <div
                key={p.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: 12,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 550 }}>{p.label}</span>
                {bound ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="pill" style={{ color: 'var(--success)' }}>
                      <CheckCircle2 size={13} strokeWidth={1.75} />
                      已綁定
                    </span>
                    {canUnbind && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={busyProvider === p.id}
                        onClick={() => handleUnbind(p.id)}
                      >
                        <Unlink size={13} strokeWidth={1.75} />
                        {busyProvider === p.id ? '處理中...' : '解除'}
                      </button>
                    )}
                  </div>
                ) : (
                  <a href={`/api/auth/${p.id}?intent=link`} className="btn btn-sm">
                    <Link2 size={13} strokeWidth={1.75} />
                    前往綁定
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
