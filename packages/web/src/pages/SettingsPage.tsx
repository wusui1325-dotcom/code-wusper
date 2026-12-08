import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Link2, Shield, User } from 'lucide-react';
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

export function SettingsPage({ user }: SettingsPageProps) {
  const [connections, setConnections] = useState<Connection[]>([]);

  useEffect(() => {
    if (!user) return;
    fetch('/api/auth/connections', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { connections: [] }))
      .then((d) => setConnections(d.connections || []))
      .catch(() => {});
  }, [user]);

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

  return (
    <main style={{ maxWidth: 680, margin: '36px auto', padding: '0 20px 80px' }}>
      <Link to="/workbench" className="btn btn-ghost btn-sm" style={{ marginBottom: 16 }}>
        <ArrowLeft size={15} strokeWidth={1.75} />
        返回工作台
      </Link>

      <h1 style={{ margin: '0 0 20px', fontSize: 24, letterSpacing: '-0.02em' }}>帳號設定</h1>

      <div className="card" style={{ padding: 22, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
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
                  alignItems: 'center'
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 550 }}>{p.label}</span>
                {bound ? (
                  <span className="pill" style={{ color: 'var(--success)' }}>
                    <CheckCircle2 size={13} strokeWidth={1.75} />
                    已綁定
                  </span>
                ) : (
                  <a href={`/api/auth/${p.id}`} className="btn btn-sm">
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
