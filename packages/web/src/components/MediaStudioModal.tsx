import { useEffect, useState } from 'react';
import { Copy, Image as ImageIcon, Music, Palette, Plus, Trash2, Upload, Video, Volume2, X } from 'lucide-react';

export interface MediaAsset {
  id: string;
  name: string;
  kind: 'image' | 'audio' | 'video';
  url: string;
  createdAt: number;
}

interface MediaStudioProps {
  embedded?: boolean;
  onClose?: () => void;
  onInsertBlock?: (blockType: string, inputs: Record<string, { kind: 'literal'; value: string }>) => void;
}

const LOCAL_MEDIA_KEY = 'code_wusper_media_assets_v1';

function loadLocalMedia(): MediaAsset[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_MEDIA_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveLocalMedia(list: MediaAsset[]) {
  localStorage.setItem(LOCAL_MEDIA_KEY, JSON.stringify(list));
}

const PALETTE = ['#0a0a0a', '#52525b', '#a1a1aa', '#ffffff'];

export function MediaStudio({ embedded = false, onClose, onInsertBlock }: MediaStudioProps) {
  const [tab, setTab] = useState<'library' | 'pixel' | 'synth'>('library');
  const [assets, setAssets] = useState<MediaAsset[]>(() => loadLocalMedia());
  const [extUrl, setExtUrl] = useState('');
  const [extName, setExtName] = useState('');
  const [extKind, setExtKind] = useState<'image' | 'audio' | 'video'>('image');
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 16x16 Pixel Art Studio state
  const [pixels, setPixels] = useState<string[]>(() => Array(256).fill('#ffffff'));
  const [brush, setBrush] = useState('#0a0a0a');
  const [painting, setPainting] = useState(false);
  const [spriteName, setSpriteName] = useState('pixel-sprite');

  // Synth Audio Creator state
  const [wave, setWave] = useState<OscillatorType>('square');
  const [freq, setFreq] = useState(523);
  const [durMs, setDurMs] = useState(180);

  useEffect(() => {
    fetch('/api/media/list', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.assets && Array.isArray(data.assets) && data.assets.length > 0) {
          setAssets((prev) => {
            const seen = new Set(prev.map((a) => a.url));
            const merged = [...data.assets.filter((a: MediaAsset) => !seen.has(a.url)), ...prev];
            saveLocalMedia(merged);
            return merged;
          });
        }
      })
      .catch(() => {});
  }, []);

  const addAsset = (asset: MediaAsset) => {
    const next = [asset, ...assets.filter((a) => a.url !== asset.url)];
    setAssets(next);
    saveLocalMedia(next);
  };

  const removeAsset = (id: string) => {
    const next = assets.filter((a) => a.id !== id);
    setAssets(next);
    saveLocalMedia(next);
  };

  const uploadToCloudOrLocal = async (name: string, mimeType: string, dataUrl: string, kind: 'image' | 'audio' | 'video') => {
    setUploading(true);
    try {
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const res = await fetch('/api/media/upload', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, mimeType, base64 })
      });
      if (res.ok) {
        const d = await res.json();
        const asset: MediaAsset = { id: d.id, name, kind, url: d.url, createdAt: Date.now() };
        addAsset(asset);
        return asset;
      }
    } catch {} finally {
      setUploading(false);
    }
    const fallback: MediaAsset = { id: `med_${Date.now().toString(36)}`, name, kind, url: dataUrl, createdAt: Date.now() };
    addAsset(fallback);
    return fallback;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const kind: 'image' | 'audio' | 'video' = file.type.startsWith('audio/')
      ? 'audio'
      : file.type.startsWith('video/')
      ? 'video'
      : 'image';
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        await uploadToCloudOrLocal(file.name, file.type || 'image/png', reader.result, kind);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddExternalUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extUrl.trim()) return;
    addAsset({
      id: `ext_${Date.now().toString(36)}`,
      name: extName.trim() || extUrl.split('/').pop() || '外部素材',
      kind: extKind,
      url: extUrl.trim(),
      createdAt: Date.now()
    });
    setExtUrl('');
    setExtName('');
  };

  const exportPixelSprite = async (andInsert: boolean) => {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d')!;
    pixels.forEach((color, idx) => {
      const x = (idx % 16) * 10;
      const y = Math.floor(idx / 16) * 10;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 10, 10);
    });
    const dataUrl = canvas.toDataURL('image/png');
    const asset = await uploadToCloudOrLocal(`${spriteName || 'sprite'}.png`, 'image/png', dataUrl, 'image');
    if (andInsert && onInsertBlock) {
      onInsertBlock('media.use_image', {
        url: { kind: 'literal', value: asset.url },
        caption: { kind: 'literal', value: asset.name }
      });
      onClose?.();
    } else {
      setTab('library');
    }
  };

  const previewSynth = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.value = freq;
      osc.connect(ctx.destination);
      osc.start();
      setTimeout(() => {
        osc.stop();
        ctx.close();
      }, durMs);
    } catch {}
  };

  const insertAssetAsBlock = (a: MediaAsset) => {
    if (!onInsertBlock) return;
    if (a.kind === 'audio') {
      onInsertBlock('media.use_audio', { url: { kind: 'literal', value: a.url }, title: { kind: 'literal', value: a.name } });
    } else if (a.kind === 'video') {
      onInsertBlock('media.use_video', { url: { kind: 'literal', value: a.url } });
    } else {
      onInsertBlock('media.use_image', { url: { kind: 'literal', value: a.url }, caption: { kind: 'literal', value: a.name } });
    }
    onClose?.();
  };

  const content = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontSize: 18, display: 'flex', alignItems: 'center', gap: 8 }}>
          <ImageIcon size={18} strokeWidth={1.75} /> 媒體引用與創作區
        </h3>
        {!embedded && onClose && (
          <button type="button" className="btn btn-icon btn-ghost" onClick={onClose}>
            <X size={16} />
          </button>
        )}
      </div>

      {/* Mode Tabs */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, padding: 4, borderRadius: 9999, background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
        <button type="button" className={`btn btn-sm ${tab === 'library' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('library')}>
          <ImageIcon size={13} /> 素材與引用 ({assets.length})
        </button>
        <button type="button" className={`btn btn-sm ${tab === 'pixel' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('pixel')}>
          <Palette size={13} /> 像素創作畫板
        </button>
        <button type="button" className={`btn btn-sm ${tab === 'synth' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('synth')}>
          <Music size={13} /> 音效合成器
        </button>
      </div>

      {tab === 'library' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
              <Upload size={13} /> {uploading ? '上傳中...' : '上傳圖片 / 音訊 / 影片'}
              <input type="file" accept="image/*,audio/*,video/*" style={{ display: 'none' }} onChange={handleFileUpload} />
            </label>
          </div>

          <form onSubmit={handleAddExternalUrl} style={{ display: 'grid', gridTemplateColumns: '90px 1fr 1fr auto', gap: 8 }}>
            <select className="input" style={{ padding: '7px 8px', fontSize: 12 }} value={extKind} onChange={(e) => setExtKind(e.target.value as 'image' | 'audio' | 'video')}>
              <option value="image">圖片</option>
              <option value="audio">音訊</option>
              <option value="video">影片</option>
            </select>
            <input className="input" style={{ padding: '7px 10px', fontSize: 12 }} placeholder="素材名稱" value={extName} onChange={(e) => setExtName(e.target.value)} />
            <input className="input" style={{ padding: '7px 10px', fontSize: 12 }} placeholder="https://... 外部媒體網址" value={extUrl} onChange={(e) => setExtUrl(e.target.value)} required />
            <button type="submit" className="btn btn-sm"><Plus size={13} /> 引用</button>
          </form>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 10, maxHeight: embedded ? 520 : 320, overflowY: 'auto' }}>
            {assets.length === 0 ? (
              <div style={{ gridColumn: '1/-1', padding: 24, textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)', border: '1px dashed var(--border)', borderRadius: 14 }}>
                尚無媒體素材，可上傳檔案、引用外部網址，或切換至「像素創作畫板」直接繪製。
              </div>
            ) : (
              assets.map((a) => (
                <div key={a.id} className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ height: 96, borderRadius: 10, background: 'var(--bg-surface)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                    {a.kind === 'image' ? (
                      <img src={a.url} alt={a.name} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                    ) : a.kind === 'audio' ? (
                      <Music size={28} strokeWidth={1.5} />
                    ) : (
                      <Video size={28} strokeWidth={1.5} />
                    )}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.name}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {onInsertBlock && (
                      <button type="button" className="btn btn-primary btn-sm" style={{ padding: '4px 10px', fontSize: 11 }} onClick={() => insertAssetAsBlock(a)}>
                        插入積木
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ padding: '4px 8px', fontSize: 11 }}
                      onClick={async () => {
                        await navigator.clipboard.writeText(a.url);
                        setCopiedId(a.id);
                        setTimeout(() => setCopiedId(null), 1500);
                      }}
                    >
                      <Copy size={11} /> {copiedId === a.id ? '已複製' : '連結'}
                    </button>
                    <button type="button" className="btn btn-icon btn-sm" style={{ width: 26, height: 26, padding: 0 }} onClick={() => removeAsset(a.id)}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'pixel' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', width: '100%', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              {PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setBrush(c)}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 9999,
                    background: c,
                    border: brush === c ? '2px solid var(--text-primary)' : '1px solid var(--border-strong)',
                    cursor: 'pointer'
                  }}
                  title={c === '#ffffff' ? '橡皮擦' : c}
                />
              ))}
              <button type="button" className="btn btn-sm" onClick={() => setPixels(Array(256).fill('#ffffff'))}>清空</button>
            </div>
            <input className="input" style={{ width: 160, padding: '6px 10px', fontSize: 12 }} value={spriteName} onChange={(e) => setSpriteName(e.target.value)} placeholder="精靈名稱" />
          </div>

          <div
            onPointerUp={() => setPainting(false)}
            onPointerLeave={() => setPainting(false)}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(16, 18px)',
              gridTemplateRows: 'repeat(16, 18px)',
              border: '1px solid var(--border-strong)',
              borderRadius: 10,
              overflow: 'hidden',
              userSelect: 'none',
              touchAction: 'none'
            }}
          >
            {pixels.map((color, idx) => (
              <div
                key={idx}
                onPointerDown={() => {
                  setPainting(true);
                  setPixels((prev) => prev.map((p, i) => (i === idx ? brush : p)));
                }}
                onPointerEnter={() => {
                  if (painting) setPixels((prev) => prev.map((p, i) => (i === idx ? brush : p)));
                }}
                style={{ width: 18, height: 18, background: color, border: '0.5px solid rgba(0,0,0,0.05)', cursor: 'crosshair' }}
              />
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-sm" disabled={uploading} onClick={() => exportPixelSprite(false)}>
              儲存至素材庫
            </button>
            {onInsertBlock && (
              <button type="button" className="btn btn-primary btn-sm" disabled={uploading} onClick={() => exportPixelSprite(true)}>
                儲存並插入畫布積木
              </button>
            )}
          </div>
        </div>
      )}

      {tab === 'synth' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['sine', 'square', 'triangle', 'sawtooth'] as OscillatorType[]).map((w) => (
              <button key={w} type="button" className={`btn btn-sm ${wave === w ? 'btn-primary' : ''}`} onClick={() => setWave(w)}>
                {w.toUpperCase()}
              </button>
            ))}
          </div>
          <div>
            <div style={{ fontSize: 12, marginBottom: 4 }}>頻率：{freq} Hz</div>
            <input type="range" min={110} max={1760} value={freq} onChange={(e) => setFreq(Number(e.target.value))} style={{ width: '100%' }} />
          </div>
          <div>
            <div style={{ fontSize: 12, marginBottom: 4 }}>時長：{durMs} ms</div>
            <input type="range" min={50} max={800} value={durMs} onChange={(e) => setDurMs(Number(e.target.value))} style={{ width: '100%' }} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-sm" onClick={previewSynth}>
              <Volume2 size={14} /> 即時試聽
            </button>
            {onInsertBlock && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onInsertBlock('audio.beep', {
                    freq: { kind: 'literal', value: String(freq) },
                    ms: { kind: 'literal', value: String(durMs) }
                  });
                  onClose?.();
                }}
              >
                生成音效積木並插入畫布
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
        {content}
      </div>
    </div>
  );
}
