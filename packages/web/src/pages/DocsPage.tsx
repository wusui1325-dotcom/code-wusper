import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Code2, Copy, Search, Sparkles } from 'lucide-react';
import { FULL_BLOCK_CATALOG, TEN_CATEGORIES } from '../lib/blocksCatalog';

const EXAMPLE_JS = `/**
 * @name 問候工具
 * @label 發送客製化問候
 * @category ui
 */
export function greetUser(name = "朋友", emoji = "👋") {
  wb.card("歡迎來到作品空間", emoji + " 你好，" + name + "！");
  return "greeted:" + name;
}`;

export function DocsPage() {
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(
    () =>
      FULL_BLOCK_CATALOG.filter((b) => {
        const catOk = cat === 'all' || b.category === cat;
        const qOk = !q.trim() || b.label.toLowerCase().includes(q.toLowerCase()) || b.type.includes(q.toLowerCase());
        return catOk && qOk;
      }),
    [cat, q]
  );

  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: '36px 20px 80px' }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ margin: '0 0 8px', fontSize: 28, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: 10 }}>
          <BookOpen size={24} strokeWidth={1.75} />
          使用指南與積木手冊
        </h1>
        <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>
          查閱全部 {FULL_BLOCK_CATALOG.length} 種內建積木，或將任意外部 JavaScript 函式轉為自訂積木。
        </p>
      </div>

      {/* External JS-to-Block Quick Guide */}
      <section className="card" style={{ padding: 24, marginBottom: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Code2 size={18} strokeWidth={1.75} />
            外部程式碼積木化格式範例
          </h2>
          <button
            type="button"
            className="btn btn-sm"
            onClick={async () => {
              await navigator.clipboard.writeText(EXAMPLE_JS);
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }}
          >
            <Copy size={13} /> {copied ? '已複製範例' : '複製範例'}
          </button>
        </div>

        <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          在編輯器左下角點擊「擴充積木庫 → JS 積木化」，貼上以下程式碼或上傳 <code>.js</code> 檔，系統會自動依參數產生輸入槽並掃描所需權限。
        </p>

        <pre
          style={{
            margin: 0,
            padding: 14,
            borderRadius: 12,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            fontSize: 12,
            overflow: 'auto'
          }}
        >
          {EXAMPLE_JS}
        </pre>
      </section>

      {/* Searchable 502-Block Reference */}
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={18} strokeWidth={1.75} />
            內建積木索引（{filtered.length}）
          </h2>

          <div style={{ position: 'relative', width: 240 }}>
            <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input
              className="input"
              style={{ paddingLeft: 34, borderRadius: 9999 }}
              placeholder="搜尋積木名稱或識別碼..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 20 }}>
          <button type="button" className={`btn btn-sm ${cat === 'all' ? 'btn-primary' : ''}`} onClick={() => setCat('all')}>
            全部 ({FULL_BLOCK_CATALOG.length})
          </button>
          {TEN_CATEGORIES.map((c) => (
            <button key={c.id} type="button" className={`btn btn-sm ${cat === c.id ? 'btn-primary' : ''}`} onClick={() => setCat(c.id)}>
              {c.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
          {filtered.slice(0, 120).map((b) => (
            <div
              key={b.type}
              className="card"
              style={{ padding: 14, borderLeft: `3px solid ${b.accentColor}`, display: 'flex', flexDirection: 'column', gap: 6 }}
            >
              <div style={{ fontWeight: 600, fontSize: 14 }}>{b.label}</div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{b.type}</div>
              {b.slots && b.slots.length > 0 && (
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
                  {b.slots.map((s) => (
                    <span key={s.name} className="pill" style={{ fontSize: 10, padding: '2px 7px' }}>
                      {s.label || s.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {filtered.length > 120 && (
          <div style={{ marginTop: 18, textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
            顯示前 120 項，請使用上方分類或搜尋框快速定位其餘 {filtered.length - 120} 種積木。
          </div>
        )}

        <div style={{ marginTop: 32, textAlign: 'center' }}>
          <Link to="/workbench" className="btn btn-primary">前往工作台立即使用</Link>
        </div>
      </section>
    </main>
  );
}
