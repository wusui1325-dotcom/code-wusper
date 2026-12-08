import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Puzzle, ShieldCheck, Trash2 } from 'lucide-react';
import {
  BlockExtensionManifest,
  CURATED_EXTENSIONS,
  PERMISSION_LABELS,
  loadInstalledExtensions,
  saveInstalledExtensions
} from '../lib/extensions';

const MARKETPLACE_PACKS: BlockExtensionManifest[] = [
  ...CURATED_EXTENSIONS,
  {
    id: 'ext.palette',
    name: '極簡配色產生器',
    version: '1.0.0',
    description: '一鍵切換黑白、暖灰、高對比深色與藍灰介面主題。',
    permissions: ['dom'],
    blocks: [
      {
        type: 'ext.palette.theme',
        category: 'ui',
        label: '套用極簡主題配色',
        shape: 'statement',
        accentColor: '#18181b',
        slots: [{ name: 'bg', label: '背景色', valueType: 'string', kind: 'input', defaultValue: '#0a0a0a' }, { name: 'fg', label: '文字色', valueType: 'string', kind: 'input', defaultValue: '#ffffff' }]
      }
    ],
    templates: {
      'ext.palette.theme': 'document.body.style.background=String({{bg}});document.body.style.color=String({{fg}});'
    }
  },
  {
    id: 'ext.synth',
    name: '和弦音效合成器',
    version: '1.0.0',
    description: '播放大三和弦、成功提示音與警示音。',
    permissions: ['audio'],
    blocks: [
      {
        type: 'ext.synth.success',
        category: 'canvas',
        label: '播放成功和弦音',
        shape: 'statement',
        accentColor: '#16a34a'
      },
      {
        type: 'ext.synth.alert',
        category: 'canvas',
        label: '播放警示雙音',
        shape: 'statement',
        accentColor: '#dc2626'
      }
    ],
    templates: {
      'ext.synth.success': 'wb.beep(523.25,110);await wb.wait(110);wb.beep(659.25,110);await wb.wait(110);wb.beep(783.99,180);',
      'ext.synth.alert': 'wb.beep(330,120);await wb.wait(140);wb.beep(262,180);'
    }
  },
  {
    id: 'ext.qrcode',
    name: '即時狀態徽章套件',
    version: '1.0.0',
    description: '在畫面上渲染帶圓點指示的線上／離線狀態徽章。',
    permissions: ['dom'],
    blocks: [
      {
        type: 'ext.status.pill',
        category: 'ui',
        label: '顯示狀態指示膠囊',
        shape: 'statement',
        accentColor: '#0f172a',
        slots: [{ name: 'label', label: '文字', valueType: 'string', kind: 'input', defaultValue: '系統運作正常' }]
      }
    ],
    templates: {
      'ext.status.pill': '{ const d=document.createElement("div"); d.style.cssText="align-self:flex-start;display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:9999px;border:1px solid #e5e7eb;font-size:12px;"; d.innerHTML="<span style=\\"width:8px;height:8px;border-radius:9999px;background:#16a34a\\"></span><span></span>"; d.children[1].textContent=String({{label}}); wb.root.appendChild(d); }'
    }
  },
  {
    id: 'ext.github',
    name: 'GitHub 倉庫查詢套件',
    version: '1.0.0',
    description: '快速讀取公開 GitHub 倉庫 Star 數與最新說明並顯示卡片。',
    permissions: ['network', 'dom'],
    blocks: [
      {
        type: 'ext.github.repo_card',
        category: 'net',
        label: '顯示 GitHub 倉庫卡片',
        shape: 'statement',
        accentColor: '#0f172a',
        slots: [{ name: 'repo', label: 'owner/repo', valueType: 'string', kind: 'input', defaultValue: 'wusui1325-dotcom/code-wusper' }]
      }
    ],
    templates: {
      'ext.github.repo_card': '{ const r=await fetch("https://api.github.com/repos/"+String({{repo}})); const j=await r.json(); wb.card(j.full_name||String({{repo}}), (j.description||"")+" ★ "+(j.stargazers_count??0)); }'
    }
  }
];

export function ExtensionsPage() {
  const [installed, setInstalled] = useState<BlockExtensionManifest[]>(() => loadInstalledExtensions());

  const toggleInstall = (pack: BlockExtensionManifest) => {
    const exists = installed.some((e) => e.id === pack.id);
    const next = exists ? installed.filter((e) => e.id !== pack.id) : [...installed, pack];
    setInstalled(next);
    saveInstalledExtensions(next);
  };

  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: '36px 20px 80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 28 }}>
        <div>
          <h1 style={{ margin: '0 0 6px', fontSize: 28, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Puzzle size={24} strokeWidth={1.75} />
            擴充市場
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>
            一鍵安裝社群與精選積木套件，或在編輯器內將任意外部 JavaScript 轉為專屬積木。
          </p>
        </div>

        <Link to="/workbench" className="btn btn-primary btn-sm">前往編輯器使用</Link>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 16 }}>
        {MARKETPLACE_PACKS.map((pack) => {
          const isInstalled = installed.some((e) => e.id === pack.id);
          return (
            <div key={pack.id} className="card card-interactive" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 650, fontSize: 16 }}>{pack.name}</span>
                <span className="pill">v{pack.version}</span>
              </div>

              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>{pack.description}</p>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {pack.permissions.map((p) => (
                  <span key={p} className="pill" style={{ fontSize: 11 }}>
                    <ShieldCheck size={11} /> {PERMISSION_LABELS[p]?.split('（')[0] || p}
                  </span>
                ))}
              </div>

              <div style={{ marginTop: 'auto', paddingTop: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{pack.blocks.length} 個積木</span>
                <button
                  type="button"
                  className={`btn btn-sm ${isInstalled ? '' : 'btn-primary'}`}
                  onClick={() => toggleInstall(pack)}
                >
                  {isInstalled ? <><Trash2 size={13} /> 已安裝（移除）</> : <><Check size={13} /> 安裝套件</>}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
