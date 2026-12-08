import { useEffect, useState } from 'react';
import { Play, Sparkles, Terminal } from 'lucide-react';

export function HeroBlockDemo() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setStep((s) => (s + 1) % 3), 2400);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      className="card"
      style={{
        overflow: 'hidden',
        display: 'grid',
        gridTemplateColumns: '1.15fr 0.85fr',
        minHeight: 280
      }}
    >
      {/* Left: Animated streamlined monochrome SVG blocks */}
      <div className="pegboard-grid" style={{ padding: 20, position: 'relative', borderRight: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14, fontSize: 12, color: 'var(--text-secondary)' }}>
          <Sparkles size={13} strokeWidth={1.75} />
          <span>WusperBlock Pegboard</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div
            style={{
              background: 'var(--accent)',
              color: 'var(--accent-fg)',
              padding: '10px 14px',
              borderRadius: '18px 18px 10px 10px',
              fontSize: 13,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: 'var(--shadow-sm)'
            }}
          >
            <Play size={13} strokeWidth={2} />
            當程式啟動時
          </div>

          <div
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-strong)',
              borderLeft: '3px solid var(--text-primary)',
              padding: '10px 14px',
              borderRadius: 12,
              fontSize: 13,
              transform: step >= 1 ? 'translateY(0)' : 'translateY(6px)',
              opacity: step >= 1 ? 1 : 0.65,
              transition: 'all 0.45s var(--spring)'
            }}
          >
            畫面顯示文字 <code style={{ background: 'var(--bg-surface)', padding: '2px 6px', borderRadius: 6 }}>"Hello Edge!"</code>
          </div>

          <div
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-strong)',
              borderLeft: '3px solid #16a34a',
              padding: '10px 14px',
              borderRadius: 12,
              fontSize: 13,
              transform: step >= 2 ? 'translateY(0)' : 'translateY(8px)',
              opacity: step >= 2 ? 1 : 0.45,
              transition: 'all 0.45s var(--spring)'
            }}
          >
            HTTP GET <code style={{ background: 'var(--bg-surface)', padding: '2px 6px', borderRadius: 6 }}>/api/health</code>
          </div>
        </div>
      </div>

      {/* Right: Live preview simulation */}
      <div style={{ padding: 20, background: 'var(--bg-surface)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <span style={{ fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Terminal size={13} strokeWidth={1.75} />
              sandbox.wusper.com
            </span>
            <span style={{ width: 8, height: 8, borderRadius: 9999, background: '#16a34a' }} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--border)', fontSize: 13 }}>
              {step === 0 ? '等待積木磁吸編譯...' : 'Hello Edge!'}
            </div>
            {step >= 2 && (
              <div style={{ padding: '8px 12px', borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--border)', fontSize: 12, color: 'var(--success)' }}>
                200 OK · D1 + R2 + KV Ready
              </div>
            )}
          </div>
        </div>

        <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 16 }}>
          零依賴 AST → ES2022 JS · 獨立網域隔離執行
        </div>
      </div>
    </div>
  );
}
