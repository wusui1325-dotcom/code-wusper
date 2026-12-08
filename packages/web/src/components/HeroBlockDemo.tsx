import { useEffect, useState } from 'react';
import { Play, Sparkles } from 'lucide-react';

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
        gridTemplateColumns: '1.1fr 0.9fr',
        minHeight: 250
      }}
    >
      {/* Left: Streamlined monochrome blocks */}
      <div className="pegboard-grid" style={{ padding: 22, borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
        <div
          style={{
            background: 'var(--accent)',
            color: 'var(--accent-fg)',
            padding: '10px 14px',
            borderRadius: '18px 18px 10px 10px',
            fontSize: 13,
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            alignSelf: 'flex-start',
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
            transform: step >= 1 ? 'translateY(0)' : 'translateY(5px)',
            opacity: step >= 1 ? 1 : 0.6,
            transition: 'all 0.4s var(--spring)'
          }}
        >
          顯示文字 <span style={{ background: 'var(--bg-surface)', padding: '2px 8px', borderRadius: 8, marginLeft: 4 }}>你好，世界</span>
        </div>

        <div
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-strong)',
            borderLeft: '3px solid #16a34a',
            padding: '10px 14px',
            borderRadius: 12,
            fontSize: 13,
            transform: step >= 2 ? 'translateY(0)' : 'translateY(6px)',
            opacity: step >= 2 ? 1 : 0.4,
            transition: 'all 0.4s var(--spring)'
          }}
        >
          建立按鈕 <span style={{ background: 'var(--bg-surface)', padding: '2px 8px', borderRadius: 8, marginLeft: 4 }}>開始互動</span>
        </div>
      </div>

      {/* Right: Clean live preview */}
      <div style={{ padding: 22, background: 'var(--bg-surface)', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} strokeWidth={1.75} />
            實時預覽
          </span>
          <span style={{ width: 8, height: 8, borderRadius: 9999, background: '#16a34a' }} />
        </div>

        <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--border)', fontSize: 13 }}>
          {step === 0 ? '等待執行...' : '你好，世界'}
        </div>

        {step >= 2 && (
          <div
            style={{
              alignSelf: 'flex-start',
              padding: '8px 16px',
              borderRadius: 9999,
              background: 'var(--accent)',
              color: 'var(--accent-fg)',
              fontSize: 12,
              fontWeight: 600
            }}
          >
            開始互動
          </div>
        )}
      </div>
    </div>
  );
}
