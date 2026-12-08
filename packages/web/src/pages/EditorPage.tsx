import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Blocks,
  Check,
  Code2,
  GitBranch,
  Maximize2,
  Play,
  Plus,
  Puzzle,
  RotateCcw,
  Save,
  Search,
  Square,
  Terminal,
  Trash2,
  X
} from 'lucide-react';
import {
  BLOCK_CATEGORIES,
  BLOCK_DEFINITIONS,
  BlockDefinition,
  BlockNode,
  ProjectAst,
  createStarterAst,
  transpileAstToJs
} from '../lib/engine';
import { LocalProject, getGuestProjectBySlug, saveGuestProject } from '../lib/guestDb';

interface ConsoleEntry {
  id: number;
  level: 'log' | 'warn' | 'error' | 'info';
  text: string;
  ts: string;
}

const SANDBOX_URL = 'https://sandbox.wusper.com';

export function EditorPage() {
  const { project: projectSlug, branch = 'main', username } = useParams();
  const navigate = useNavigate();
  const readOnly = Boolean(username);

  const [project, setProject] = useState<LocalProject | null>(null);
  const [ast, setAst] = useState<ProjectAst>(() => createStarterAst(projectSlug || 'demo'));
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [blockSearch, setBlockSearch] = useState('');
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [showExtModal, setShowExtModal] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [running, setRunning] = useState(false);
  const [sandboxReady, setSandboxReady] = useState(false);
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const [mobileTab, setMobileTab] = useState<'blocks' | 'canvas' | 'preview'>('canvas');

  // Dragging state on pegboard
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (!projectSlug) return;
    getGuestProjectBySlug(projectSlug).then((found) => {
      if (found) {
        setProject(found);
        const branchAst = found.branches[branch] || found.branches[found.defaultBranch];
        if (branchAst) setAst(branchAst);
      }
    });
  }, [projectSlug, branch]);

  // Listen for sandbox postMessage events
  useEffect(() => {
    const handler = (ev: MessageEvent) => {
      if (ev.origin !== SANDBOX_URL) return;
      const msg = ev.data;
      if (!msg || msg.source !== 'wusper-sandbox') return;

      if (msg.type === 'ready') {
        setSandboxReady(true);
      } else if (msg.type === 'console') {
        const text = (msg.payload?.args || []).join(' ');
        setLogs((prev) => [
          ...prev.slice(-80),
          {
            id: Date.now() + Math.random(),
            level: msg.payload?.level || 'log',
            text,
            ts: new Date().toLocaleTimeString()
          }
        ]);
      } else if (msg.type === 'error') {
        setLogs((prev) => [
          ...prev.slice(-80),
          {
            id: Date.now() + Math.random(),
            level: 'error',
            text: msg.payload?.message || 'Execution error',
            ts: new Date().toLocaleTimeString()
          }
        ]);
      } else if (msg.type === 'status') {
        if (msg.payload?.state === 'stopped' || msg.payload?.state === 'completed' || msg.payload?.state === 'error') {
          setRunning(false);
        }
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  const compiledJs = useMemo(() => transpileAstToJs(ast), [ast]);

  // Auto-save to IndexedDB
  const persistAst = async (nextAst: ProjectAst) => {
    setAst(nextAst);
    if (!project || readOnly) return;
    setSaveStatus('saving');
    const updated: LocalProject = {
      ...project,
      branches: { ...project.branches, [branch]: nextAst }
    };
    setProject(updated);
    await saveGuestProject(updated);
    setTimeout(() => setSaveStatus('saved'), 250);
  };

  const handleRun = () => {
    setLogs([]);
    setRunning(true);
    iframeRef.current?.contentWindow?.postMessage({ type: 'RUN', code: compiledJs }, SANDBOX_URL);
  };

  const handleStop = () => {
    setRunning(false);
    iframeRef.current?.contentWindow?.postMessage({ type: 'STOP' }, SANDBOX_URL);
  };

  const addBlock = (def: BlockDefinition) => {
    if (readOnly) return;
    const mod = ast.modules[0];
    const existing = Object.values(mod.nodes);
    const maxY = existing.reduce((m, n) => Math.max(m, n.pos.y), 40);
    const id = `blk_${Date.now().toString(36)}`;
    const newNode: BlockNode = {
      id,
      type: def.type,
      pos: { x: 72, y: maxY + 76 },
      inputs: def.defaultInputs ? JSON.parse(JSON.stringify(def.defaultInputs)) : undefined,
      next: null
    };
    const nextAst: ProjectAst = {
      ...ast,
      modules: [{ ...mod, nodes: { ...mod.nodes, [id]: newNode } }]
    };
    persistAst(nextAst);
  };

  const updateInput = (nodeId: string, key: string, value: string) => {
    if (readOnly) return;
    const mod = ast.modules[0];
    const node = mod.nodes[nodeId];
    if (!node) return;
    const nextNode: BlockNode = {
      ...node,
      inputs: {
        ...(node.inputs || {}),
        [key]: { kind: node.inputs?.[key]?.kind || 'literal', value }
      }
    };
    persistAst({
      ...ast,
      modules: [{ ...mod, nodes: { ...mod.nodes, [nodeId]: nextNode } }]
    });
  };

  const deleteBlock = (nodeId: string) => {
    if (readOnly) return;
    const mod = ast.modules[0];
    const nextNodes = { ...mod.nodes };
    delete nextNodes[nodeId];
    persistAst({
      ...ast,
      modules: [{ ...mod, nodes: nextNodes }]
    });
  };

  const handlePointerDown = (e: React.PointerEvent, node: BlockNode) => {
    if (readOnly || (e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'BUTTON') return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    setDraggingId(node.id);
    dragOffsetRef.current = {
      dx: e.clientX - rect.left - node.pos.x,
      dy: e.clientY - rect.top - node.pos.y
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingId || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(16, Math.round((e.clientX - rect.left - dragOffsetRef.current.dx) / 11) * 11);
    const y = Math.max(16, Math.round((e.clientY - rect.top - dragOffsetRef.current.dy) / 11) * 11);
    const mod = ast.modules[0];
    const node = mod.nodes[draggingId];
    if (!node) return;
    setAst({
      ...ast,
      modules: [{ ...mod, nodes: { ...mod.nodes, [draggingId]: { ...node, pos: { x, y } } } }]
    });
  };

  const handlePointerUp = () => {
    if (draggingId) {
      setDraggingId(null);
      persistAst(ast);
    }
  };

  const visibleDefs = BLOCK_DEFINITIONS.filter((d) => {
    const catOk = selectedCategory === 'all' || d.category === selectedCategory;
    const qOk = !blockSearch.trim() || d.label.toLowerCase().includes(blockSearch.toLowerCase()) || d.type.includes(blockSearch.toLowerCase());
    return catOk && qOk;
  });

  const nodes = Object.values(ast.modules[0]?.nodes || {});

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 63px)' }}>
      {/* Top Editor Toolbar */}
      <div
        style={{
          height: 52,
          padding: '0 14px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-elevated)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Link to="/workbench" className="btn btn-icon btn-ghost" title="返回工作台">
            <ArrowLeft size={16} strokeWidth={1.75} />
          </Link>
          <span style={{ fontWeight: 650, fontSize: 14 }}>{project?.name || projectSlug}</span>
          <span className="pill">
            <GitBranch size={12} strokeWidth={1.75} />
            {branch}
          </span>
          {project && Object.keys(project.branches).length > 1 && (
            <select
              className="input"
              style={{ width: 'auto', padding: '4px 10px', fontSize: 12, borderRadius: 9999 }}
              value={branch}
              onChange={(e) => navigate(`/${project.slug}/${e.target.value}/edit`)}
            >
              {Object.keys(project.branches).map((br) => (
                <option key={br} value={br}>{br}</option>
              ))}
            </select>
          )}
          <span className="pill hide-mobile" style={{ color: saveStatus === 'saved' ? 'var(--success)' : 'var(--text-secondary)' }}>
            {saveStatus === 'saved' ? <Check size={12} /> : <Save size={12} />}
            {readOnly ? '唯讀檢視' : saveStatus === 'saved' ? '已自動儲存' : '儲存中...'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={() => setShowCodeModal(true)}>
            <Code2 size={14} strokeWidth={1.75} />
            <span className="hide-mobile">檢視編譯 JS</span>
          </button>

          {!running ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={handleRun}>
              <Play size={14} strokeWidth={2} />
              執行
            </button>
          ) : (
            <button type="button" className="btn btn-danger btn-sm" onClick={handleStop}>
              <Square size={14} strokeWidth={2} />
              停止
            </button>
          )}
        </div>
      </div>

      {/* Main 3-column layout */}
      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: '260px 1fr 360px',
          minHeight: 0
        }}
        className="editor-grid"
      >
        {/* Left: Block Library */}
        <aside
          style={{
            borderRight: '1px solid var(--border)',
            background: 'var(--bg-surface)',
            display: mobileTab === 'blocks' ? 'flex' : 'flex',
            flexDirection: 'column',
            minHeight: 0
          }}
        >
          <div style={{ padding: 12, borderBottom: '1px solid var(--border)' }}>
            <div style={{ position: 'relative', marginBottom: 10 }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input
                className="input"
                style={{ padding: '7px 10px 7px 30px', fontSize: 13 }}
                placeholder="搜尋積木..."
                value={blockSearch}
                onChange={(e) => setBlockSearch(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${selectedCategory === 'all' ? 'btn-primary' : ''}`}
                style={{ padding: '4px 9px', fontSize: 11 }}
                onClick={() => setSelectedCategory('all')}
              >
                全部
              </button>
              {BLOCK_CATEGORIES.slice(0, 6).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`btn btn-sm ${selectedCategory === cat.id ? 'btn-primary' : ''}`}
                  style={{ padding: '4px 9px', fontSize: 11 }}
                  onClick={() => setSelectedCategory(cat.id)}
                >
                  {cat.label.slice(0, 4)}
                </button>
              ))}
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {visibleDefs.map((def) => (
              <button
                key={def.type}
                type="button"
                className="card"
                onClick={() => addBlock(def)}
                disabled={readOnly}
                style={{
                  padding: '10px 12px',
                  textAlign: 'left',
                  cursor: readOnly ? 'not-allowed' : 'pointer',
                  borderLeft: `3px solid ${def.accentColor}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  color: 'var(--text-primary)'
                }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{def.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{def.type}</div>
                </div>
                <Plus size={14} strokeWidth={1.75} />
              </button>
            ))}
          </div>

          <div style={{ padding: 12, borderTop: '1px solid var(--border)' }}>
            <button type="button" className="btn btn-sm" style={{ width: '100%' }} onClick={() => setShowExtModal(true)}>
              <Puzzle size={14} strokeWidth={1.75} />
              + 擴充積木庫
            </button>
          </div>
        </aside>

        {/* Center: Pegboard Canvas */}
        <section
          ref={canvasRef}
          className="pegboard-grid"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={{
            position: 'relative',
            overflow: 'auto',
            userSelect: 'none'
          }}
        >
          <div style={{ position: 'sticky', top: 12, left: 12, zIndex: 5, display: 'inline-flex', gap: 8, padding: '0 12px' }}>
            <span className="pill">
              <Blocks size={12} strokeWidth={1.75} />
              main.wb ({nodes.length} 個積木)
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                const mod = ast.modules[0];
                const sorted = Object.values(mod.nodes).sort((a, b) => a.pos.y - b.pos.y);
                const organized: Record<string, BlockNode> = {};
                sorted.forEach((n, idx) => {
                  organized[n.id] = { ...n, pos: { x: 72, y: 56 + idx * 76 } };
                });
                persistAst({ ...ast, modules: [{ ...mod, nodes: organized }] });
              }}
            >
              <RotateCcw size={12} strokeWidth={1.75} />
              自動排版
            </button>
          </div>

          <div style={{ position: 'relative', minHeight: 800, minWidth: 680 }}>
            {nodes.map((node) => {
              const def = BLOCK_DEFINITIONS.find((d) => d.type === node.type);
              const isHat = def?.shape === 'hat';
              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => handlePointerDown(e, node)}
                  style={{
                    position: 'absolute',
                    left: node.pos.x,
                    top: node.pos.y,
                    minWidth: 280,
                    maxWidth: 440,
                    padding: '10px 14px',
                    borderRadius: isHat ? '20px 20px 12px 12px' : 12,
                    background: isHat ? 'var(--accent)' : 'var(--bg-elevated)',
                    color: isHat ? 'var(--accent-fg)' : 'var(--text-primary)',
                    border: `1px solid ${draggingId === node.id ? 'var(--text-primary)' : 'var(--border-strong)'}`,
                    borderLeft: isHat ? undefined : `4px solid ${def?.accentColor || 'var(--text-primary)'}`,
                    boxShadow: draggingId === node.id ? 'var(--shadow-md)' : 'var(--shadow-sm)',
                    cursor: readOnly ? 'default' : 'grab',
                    transition: draggingId === node.id ? 'none' : 'box-shadow 0.2s var(--spring)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <span style={{ fontSize: 13, fontWeight: 650 }}>{def?.label || node.type}</span>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => deleteBlock(node.id)}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: isHat ? 'var(--accent-fg)' : 'var(--text-secondary)',
                          cursor: 'pointer',
                          padding: 2
                        }}
                        title="刪除積木"
                      >
                        <Trash2 size={13} strokeWidth={1.75} />
                      </button>
                    )}
                  </div>

                  {node.inputs && Object.keys(node.inputs).length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                      {Object.entries(node.inputs).map(([key, inp]) => (
                        <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 11, color: 'var(--text-secondary)', minWidth: 52, fontFamily: 'monospace' }}>
                            {key}
                          </span>
                          <input
                            className="input"
                            style={{ padding: '4px 8px', fontSize: 12, borderRadius: 8 }}
                            value={inp.value}
                            disabled={readOnly}
                            onChange={(e) => updateInput(node.id, key, e.target.value)}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Live Sandbox Preview & Console */}
        <section
          style={{
            borderLeft: '1px solid var(--border)',
            background: 'var(--bg-surface)',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0
          }}
        >
          <div
            style={{
              padding: '8px 12px',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 12
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 9999,
                  background: sandboxReady ? 'var(--success)' : '#f59e0b'
                }}
              />
              sandbox.wusper.com
            </span>
            <a href={SANDBOX_URL} target="_blank" rel="noreferrer" className="btn btn-icon btn-ghost" style={{ width: 28, height: 28 }}>
              <Maximize2 size={13} strokeWidth={1.75} />
            </a>
          </div>

          <div style={{ flex: 1, minHeight: 0, background: '#fff' }}>
            <iframe
              ref={iframeRef}
              title="Wusper Live Sandbox"
              src={SANDBOX_URL}
              sandbox="allow-scripts allow-forms allow-modals allow-pointer-lock"
              style={{ width: '100%', height: '100%', border: 'none' }}
            />
          </div>

          {/* Collapsible Console */}
          <div
            style={{
              height: 190,
              borderTop: '1px solid var(--border)',
              background: 'var(--bg-elevated)',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <div
              style={{
                padding: '6px 12px',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 12,
                fontWeight: 600
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Terminal size={13} strokeWidth={1.75} />
                除錯台 Console ({logs.length})
              </span>
              <button type="button" className="btn btn-ghost btn-sm" style={{ padding: '2px 8px', fontSize: 11 }} onClick={() => setLogs([])}>
                清除
              </button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: 10, fontFamily: 'monospace', fontSize: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {logs.length === 0 ? (
                <span style={{ color: 'var(--text-secondary)' }}>點擊右上角「執行」以於隔離沙盒運行積木程式...</span>
              ) : (
                logs.map((entry) => (
                  <div
                    key={entry.id}
                    style={{
                      color: entry.level === 'error' ? 'var(--danger)' : entry.level === 'info' ? 'var(--success)' : 'var(--text-primary)'
                    }}
                  >
                    <span style={{ color: 'var(--text-secondary)', marginRight: 8 }}>[{entry.ts}]</span>
                    {entry.text}
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Compiled JS Modal */}
      {showCodeModal && (
        <div className="modal-backdrop" onClick={() => setShowCodeModal(false)}>
          <div className="modal-panel" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>WusperBlock 編譯輸出 (ES2022 JavaScript)</h3>
              <button type="button" className="btn btn-icon btn-ghost" onClick={() => setShowCodeModal(false)}>
                <X size={16} />
              </button>
            </div>
            <pre
              style={{
                margin: 0,
                padding: 14,
                borderRadius: 12,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                fontSize: 12,
                overflow: 'auto',
                maxHeight: 420
              }}
            >
              {compiledJs}
            </pre>
          </div>
        </div>
      )}

      {/* Extension Import Modal */}
      {showExtModal && (
        <div className="modal-backdrop" onClick={() => setShowExtModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Puzzle size={16} /> 匯入外部擴充積木套件
              </h3>
              <button type="button" className="btn btn-icon btn-ghost" onClick={() => setShowExtModal(false)}>
                <X size={16} />
              </button>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              支援標準 ES Module / JSON Manifest 擴充套件。所有第三方擴充程式碼皆僅於 <code>sandbox.wusper.com</code> 內執行。
            </p>
            <input className="input" placeholder="https://raw.githubusercontent.com/.../extension.js" style={{ marginBottom: 12 }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setShowExtModal(false)}>關閉</button>
              <button type="button" className="btn btn-primary" onClick={() => setShowExtModal(false)}>
                審查權限並載入（Phase 3）
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile bottom switcher */}
      <div
        className="mobile-banner"
        style={{
          borderTop: '1px solid var(--border)',
          background: 'var(--bg-elevated)',
          padding: 8,
          justifyContent: 'space-around'
        }}
      >
        <button type="button" className={`btn btn-sm ${mobileTab === 'blocks' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setMobileTab('blocks')}>積木庫</button>
        <button type="button" className={`btn btn-sm ${mobileTab === 'canvas' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setMobileTab('canvas')}>釘板畫布</button>
        <button type="button" className={`btn btn-sm ${mobileTab === 'preview' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setMobileTab('preview')}>實時預覽</button>
      </div>
    </div>
  );
}
