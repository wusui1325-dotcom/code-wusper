import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Blocks,
  Check,
  Code2,
  Download,
  ChevronDown,
  ChevronUp,
  GitBranch,
  GitFork,
  HelpCircle,
  History,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Monitor,
  Smartphone,
  Tablet,
  Upload,
  Zap,
  Copy,
  ExternalLink,
  Play,
  Rocket,
  Plus,
  Puzzle,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Square,
  Star,
  Terminal,
  X
} from 'lucide-react';
import { PegboardCanvas, autoArrangeAst, type BlockDefinition as EngineBlockDef, type ColorMode } from '@code-wusper/engine';
import { UserProfile, api } from '../lib/api';
import {
  BLOCK_CATEGORIES,
  BLOCK_DEFINITIONS,
  BlockDefinition,
  BlockNode,
  ModuleAst,
  ProjectAst,
  createStarterAst,
  transpileAstToJs
} from '../lib/engine';
import {
  BlockExtensionManifest,
  CURATED_EXTENSIONS,
  PERMISSION_LABELS,
  loadInstalledExtensions,
  saveInstalledExtensions,
} from '../lib/extensions';
import { LocalProject, createGuestProject, getGuestProjectBySlug, saveGuestProject } from '../lib/guestDb';
import { exportStandaloneHtml } from '../lib/exportHtml';
import { MediaStudio } from '../components/MediaStudioModal';
import { FULL_BLOCK_CATALOG } from '../lib/blocksCatalog';
import { adaptJavaScriptToExtension, fetchAndAdaptExternalUrl } from '../lib/externalAdapter';

interface ConsoleEntry {
  id: number;
  level: 'log' | 'warn' | 'error' | 'info';
  text: string;
  ts: string;
}

interface CommitItem {
  id: string;
  message: string;
  block_count: number;
  created_at: number;
}

interface EditorPageProps {
  user: UserProfile | null;
}

const SANDBOX_URL = 'https://sandbox.wusper.com';

export function EditorPage({ user }: EditorPageProps) {
  const { project: projectSlug, branch = 'main', username } = useParams();
  const navigate = useNavigate();
  const readOnly = Boolean(username);

  const [projectTitle, setProjectTitle] = useState(projectSlug || 'demo');
  const [guestProject, setGuestProject] = useState<LocalProject | null>(null);
  const [ast, setAst] = useState<ProjectAst>(() => createStarterAst(projectSlug || 'demo'));
  const [activeModuleId, setActiveModuleId] = useState<string>('mod_main');

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [favorites, setFavorites] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('wusper_fav_blocks') || '[]'); } catch { return []; } });
  const [blockSearch, setBlockSearch] = useState('');
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [pubNote, setPubNote] = useState('');
  const [pubPasscode, setPubPasscode] = useState('');
  const [pubCleanMode, setPubCleanMode] = useState(false);
  const [publishResult, setPublishResult] = useState<{ version: number; demoUrl: string; consoleUrl: string } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [cmdQuery, setCmdQuery] = useState('');
  const [showExtModal, setShowExtModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [commits, setCommits] = useState<CommitItem[]>([]);
  const [commitMsg, setCommitMsg] = useState('');

  const [extensions, setExtensions] = useState<BlockExtensionManifest[]>(() => loadInstalledExtensions());
  const [pendingExt, setPendingExt] = useState<BlockExtensionManifest | null>(null);
  const [extTab, setExtTab] = useState<'curated' | 'url' | 'code'>('curated');
  const [extUrlInput, setExtUrlInput] = useState('');
  const [extLoading, setExtLoading] = useState(false);
  const [extJsonInput, setExtJsonInput] = useState('');
  const [viewportMode, setViewportMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [hotReload, setHotReload] = useState(false);
  const [debugTab, setDebugTab] = useState<'console' | 'inspector' | 'network'>('console');
  const [networkLogs, setNetworkLogs] = useState<Array<{ id: number; method: string; url: string; status: number; ms: number }>>([]);
  const [inspectorState, setInspectorState] = useState<Record<string, string>>({});
  const [extError, setExtError] = useState('');

  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [running, setRunning] = useState(false);
  const [sandboxReady, setSandboxReady] = useState(false);
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const [errorBlockId, setErrorBlockId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'blocks' | 'canvas' | 'preview'>('canvas');
  const [colorMode, setColorMode] = useState<ColorMode>('semantic');
  const [leftWidth, setLeftWidth] = useState(250);
  const [rightWidth, setRightWidth] = useState(360);
  const [debugOpen, setDebugOpen] = useState(true);
  const resizingRef = useRef<'left' | 'right' | null>(null);

  const engineDefinitions: Record<string, EngineBlockDef> = useMemo(() => {
    const map: Record<string, EngineBlockDef> = {};
    for (const b of FULL_BLOCK_CATALOG) {
      map[b.type] = {
        type: b.type,
        category: b.category,
        label: b.label,
        shape: b.shape,
        returnType: b.returnType,
        accentColor: b.accentColor,
        slots: b.slots,
        branches: b.branches
      };
    }
    for (const ext of extensions) {
      for (const b of ext.blocks) {
        map[b.type] = {
          type: b.type,
          category: b.category,
          label: b.label,
          shape: b.shape,
          returnType: b.returnType,
          accentColor: b.accentColor,
          slots: b.slots,
          branches: b.branches
        };
      }
    }
    return map;
  }, [extensions]);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const pendingRunCodeRef = useRef<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!projectSlug) return;
    if (readOnly && username) {
      fetch(`/api/public/${encodeURIComponent(username.replace(/^@/, ''))}/${encodeURIComponent(projectSlug)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.project?.name) setProjectTitle(data.project.name);
          if (data?.ast) {
            setAst(data.ast);
            setActiveModuleId(data.ast.modules?.[0]?.id || 'mod_main');
          }
        })
        .catch(() => {});
      return;
    }
    if (user && !readOnly) {
      api
        .getSnapshot(projectSlug, branch)
        .then((res) => {
          if (res.projectName) setProjectTitle(res.projectName);
          if (res.ast) {
            setAst(res.ast);
            setActiveModuleId(res.ast.modules[0]?.id || 'mod_main');
          }
        })
        .catch(() => {});
      return;
    }

    getGuestProjectBySlug(projectSlug).then((found) => {
      if (found) {
        setGuestProject(found);
        setProjectTitle(found.name);
        const branchAst = found.branches[branch] || found.branches[found.defaultBranch];
        if (branchAst) {
          setAst(branchAst);
          setActiveModuleId(branchAst.modules[0]?.id || 'mod_main');
        }
      }
    });
  }, [projectSlug, branch, user, readOnly]);

  useEffect(() => {
    const handler = (ev: MessageEvent) => {
      if (ev.origin !== SANDBOX_URL) return;
      const msg = ev.data;
      if (!msg || msg.source !== 'wusper-sandbox') return;

      if (msg.type === 'ready') {
        setSandboxReady(true);
        if (pendingRunCodeRef.current !== null) {
          const queued = pendingRunCodeRef.current;
          pendingRunCodeRef.current = null;
          iframeRef.current?.contentWindow?.postMessage({ type: 'RUN', code: queued }, SANDBOX_URL);
        }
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
        if (msg.payload?.blockId) setErrorBlockId(msg.payload.blockId);
        setLogs((prev) => [
          ...prev.slice(-80),
          {
            id: Date.now() + Math.random(),
            level: 'error',
            text: msg.payload?.message || '執行錯誤',
            ts: new Date().toLocaleTimeString()
          }
        ]);
      } else if (msg.type === 'network') {
        setNetworkLogs((prev) => [...prev.slice(-40), { id: Date.now() + Math.random(), ...(msg.payload || {}) }]);
      } else if (msg.type === 'inspector') {
        setInspectorState(msg.payload?.state || {});
      } else if (msg.type === 'status') {
        if (msg.payload?.state === 'stopped' || msg.payload?.state === 'completed' || msg.payload?.state === 'error') {
          setRunning(false);
        }
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  const allDefinitions: BlockDefinition[] = useMemo(() => {
    const extBlocks: BlockDefinition[] = extensions.flatMap((ext) =>
      ext.blocks.map((b) => ({
        type: b.type,
        category: b.category,
        label: b.label,
        shape: b.shape,
        accentColor: b.accentColor,
        defaultInputs: b.slots
          ? Object.fromEntries(
              b.slots.map((s) => [s.name, { kind: s.kind === 'field' ? 'field' : 'literal', value: s.defaultValue ?? '' }])
            )
          : undefined
      }))
    );
    return [...BLOCK_DEFINITIONS, ...extBlocks];
  }, [extensions]);

  const activeModule: ModuleAst =
    ast.modules.find((m) => m.id === activeModuleId) || ast.modules[0] || { id: 'mod_main', name: 'main', nodes: {} };

  const compiledJs = useMemo(() => transpileAstToJs(ast, extensions), [ast, extensions]);

  useEffect(() => {
    if (!hotReload || !sandboxReady) return;
    const t = window.setTimeout(() => {
      iframeRef.current?.contentWindow?.postMessage({ type: 'RUN', code: compiledJs }, SANDBOX_URL);
    }, 500);
    return () => window.clearTimeout(t);
  }, [compiledJs, hotReload, sandboxReady]);

  const persistAst = (nextAst: ProjectAst) => {
    setAst(nextAst);
    if (readOnly || !projectSlug) return;
    setSaveStatus('saving');

    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        if (user) {
          await api.saveSnapshot(projectSlug, branch, nextAst, 'Auto-save');
        } else if (guestProject) {
          const updated: LocalProject = {
            ...guestProject,
            branches: { ...guestProject.branches, [branch]: nextAst }
          };
          setGuestProject(updated);
          await saveGuestProject(updated);
        }
      } finally {
        setSaveStatus('saved');
      }
    }, 500);
  };

  const updateActiveModuleNodes = (nextNodes: Record<string, BlockNode>) => {
    const nextModules = ast.modules.map((m) => (m.id === activeModule.id ? { ...m, nodes: nextNodes } : m));
    persistAst({ ...ast, modules: nextModules });
  };

  const handleAddModule = () => {
    if (readOnly) return;
    const idx = ast.modules.length + 1;
    const newMod: ModuleAst = { id: `mod_${Date.now().toString(36)}`, name: `module_${idx}`, nodes: {} };
    persistAst({ ...ast, modules: [...ast.modules, newMod] });
    setActiveModuleId(newMod.id);
  };

  const handleDeleteModule = (modId: string) => {
    if (readOnly || ast.modules.length <= 1) return;
    const next = ast.modules.filter((m) => m.id !== modId);
    persistAst({ ...ast, modules: next });
    if (activeModuleId === modId) setActiveModuleId(next[0].id);
  };

  const openHistory = async () => {
    setShowHistoryModal(true);
    if (user && projectSlug) {
      const res = await fetch(
        `/api/projects/${encodeURIComponent(projectSlug)}/branches/${encodeURIComponent(branch)}/commits`,
        { credentials: 'include' }
      )
        .then((r) => (r.ok ? r.json() : { commits: [] }))
        .catch(() => ({ commits: [] }));
      setCommits(res.commits || []);
    }
  };

  const handleManualCommit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !projectSlug) return;
    await api.saveSnapshot(projectSlug, branch, ast, commitMsg.trim() || '手動快照');
    setCommitMsg('');
    await openHistory();
  };

  const handleRestoreCommit = async (commitId: string) => {
    if (!user || !projectSlug) return;
    const res = await fetch(
      `/api/projects/${encodeURIComponent(projectSlug)}/commits/${encodeURIComponent(commitId)}`,
      { credentials: 'include' }
    ).then((r) => (r.ok ? r.json() : null));
    if (res?.ast) {
      persistAst(res.ast);
      setActiveModuleId(res.ast.modules[0]?.id || 'mod_main');
      setShowHistoryModal(false);
    }
  };

  const confirmInstallExtension = () => {
    if (!pendingExt) return;
    const next = [...extensions.filter((e) => e.id !== pendingExt.id), pendingExt];
    setExtensions(next);
    saveInstalledExtensions(next);
    setPendingExt(null);
    setExtJsonInput('');
    setShowExtModal(false);
  };

  const removeExtension = (id: string) => {
    const next = extensions.filter((e) => e.id !== id);
    setExtensions(next);
    saveInstalledExtensions(next);
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (resizingRef.current === 'left') {
        setLeftWidth(Math.max(190, Math.min(420, e.clientX)));
      } else if (resizingRef.current === 'right') {
        setRightWidth(Math.max(260, Math.min(620, window.innerWidth - e.clientX)));
      }
    };
    const onUp = () => { resizingRef.current = null; };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleForkReadOnly = async () => {
    if (!projectSlug) return;
    if (user && username) {
      const r = await fetch(`/api/public/${encodeURIComponent(username.replace(/^@/, ''))}/${encodeURIComponent(projectSlug)}/fork`, {
        method: 'POST',
        credentials: 'include'
      });
      if (r.ok) {
        const d = await r.json();
        navigate(`/${d.slug}/${d.defaultBranch}/edit`);
        return;
      }
    }
    const local = await createGuestProject(`${projectTitle}-fork`, `Forked from ${username}/${projectSlug}`);
    local.branches.main = JSON.parse(JSON.stringify(ast));
    await saveGuestProject(local);
    navigate(`/${local.slug}/${local.defaultBranch}/edit`);
  };

  const handlePublish = async () => {
    if (!projectSlug) return;
    setPublishing(true);
    try {
      const res = await api.publish({
        slug: projectSlug,
        branch,
        title: projectTitle,
        compiledJs,
        releaseNote: pubNote,
        passcode: pubPasscode,
        cleanMode: pubCleanMode
      });
      setPublishResult({ version: res.version, demoUrl: res.demoUrl, consoleUrl: res.consoleUrl });
    } catch (err) {
      setLogs((prev) => [
        ...prev,
        { id: Date.now(), level: 'error', text: err instanceof Error ? err.message : '發布失敗', ts: new Date().toLocaleTimeString() }
      ]);
    } finally {
      setPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    if (!projectSlug) return;
    await api.unpublish(projectSlug, branch).catch(() => {});
    setPublishResult(null);
    setPublishModalOpen(false);
  };

  const handleRun = () => {
    setLogs([]);
    setErrorBlockId(null);
    setRunning(true);
    if (!sandboxReady) {
      pendingRunCodeRef.current = compiledJs;
      iframeRef.current?.contentWindow?.postMessage({ type: 'PING' }, SANDBOX_URL);
      return;
    }
    iframeRef.current?.contentWindow?.postMessage({ type: 'RUN', code: compiledJs }, SANDBOX_URL);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
        setCmdQuery('');
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (running) handleStop();
        else handleRun();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [running, compiledJs]);

  const handleStop = () => {
    setRunning(false);
    iframeRef.current?.contentWindow?.postMessage({ type: 'STOP' }, SANDBOX_URL);
  };

  const addBlock = (def: BlockDefinition, dropPos?: { x: number; y: number }) => {
    if (readOnly) return;
    const engDef = engineDefinitions[def.type];
    const id = `blk_${Date.now().toString(36)}`;
    const branches = engDef?.branches
      ? Object.fromEntries(engDef.branches.map((b) => [b.name, null]))
      : undefined;
    const newNode: BlockNode = {
      id,
      type: def.type,
      pos: dropPos || { x: 420, y: 80 + (Object.keys(activeModule.nodes).length % 8) * 56 },
      inputs: def.defaultInputs ? JSON.parse(JSON.stringify(def.defaultInputs)) : undefined,
      branches,
      next: null
    };
    updateActiveModuleNodes({ ...activeModule.nodes, [id]: newNode });
  };

  const autoOrganize = () => {
    persistAst(autoArrangeAst(ast, activeModule.id, engineDefinitions));
  };

  const toggleFavorite = (type: string) => {
    setFavorites((prev) => {
      const next = prev.includes(type) ? prev.filter((x) => x !== type) : [...prev, type];
      localStorage.setItem('wusper_fav_blocks', JSON.stringify(next));
      return next;
    });
  };

  const visibleDefs = allDefinitions.filter((d) => {
    if (selectedCategory === 'favorites' && !favorites.includes(d.type)) return false;
    const catOk = selectedCategory === 'all' || selectedCategory === 'favorites' || d.category === selectedCategory;
    const qOk = !blockSearch.trim() || d.label.toLowerCase().includes(blockSearch.toLowerCase()) || d.type.includes(blockSearch.toLowerCase());
    return catOk && qOk;
  });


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
          <span style={{ fontWeight: 650, fontSize: 14 }}>{projectTitle}</span>
          <span className="pill">
            <GitBranch size={12} strokeWidth={1.75} />
            {branch}
          </span>
          {guestProject && Object.keys(guestProject.branches).length > 1 && (
            <select
              className="input"
              style={{ width: 'auto', padding: '4px 10px', fontSize: 12, borderRadius: 9999 }}
              value={branch}
              onChange={(e) => navigate(`/${guestProject.slug}/${e.target.value}/edit`)}
            >
              {Object.keys(guestProject.branches).map((br) => (
                <option key={br} value={br}>{br}</option>
              ))}
            </select>
          )}
          <span className="pill hide-mobile" style={{ color: saveStatus === 'saved' ? 'var(--success)' : 'var(--text-secondary)' }}>
            {saveStatus === 'saved' ? <Check size={12} /> : <Save size={12} />}
            {readOnly ? '唯讀' : saveStatus === 'saved' ? '已儲存' : '儲存中...'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {readOnly && (
            <button type="button" className="btn btn-sm" onClick={handleForkReadOnly}>
              <GitFork size={14} strokeWidth={1.75} />
              複製並編輯 (Fork)
            </button>
          )}
          {user && !readOnly && (
            <button type="button" className="btn btn-sm" onClick={openHistory}>
              <History size={14} strokeWidth={1.75} />
              <span className="hide-mobile">快照</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => exportStandaloneHtml(projectTitle, compiledJs)}
            title="匯出獨立可執行 HTML"
          >
            <Download size={14} strokeWidth={1.75} />
            <span className="hide-mobile">匯出 HTML</span>
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setShowCodeModal(true)}>
            <Code2 size={14} strokeWidth={1.75} />
            <span className="hide-mobile">程式碼</span>
          </button>
          {!readOnly && (
            <button type="button" className="btn btn-sm" onClick={() => setMediaOpen(true)} title="開啟媒體引用與創作區">
              <ImageIcon size={14} strokeWidth={1.75} />
              <span className="hide-mobile">媒體區</span>
            </button>
          )}
          {!readOnly && (
            <button type="button" className="btn btn-sm" onClick={() => setPublishModalOpen(true)}>
              <Rocket size={14} strokeWidth={1.75} />
              <span>發布</span>
            </button>
          )}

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
          gridTemplateColumns: `${leftWidth}px 4px 1fr 4px ${rightWidth}px`,
          minHeight: 0
        }}
        className={`editor-grid mobile-tab-${mobileTab}`}
      >
        {/* Left: Block Library */}
        <aside
          style={{
            borderRight: '1px solid var(--border)',
            background: 'var(--bg-surface)',
            display: 'flex',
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
                placeholder={`搜尋 ${allDefinitions.length} 種積木...`}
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
                全部 ({allDefinitions.length})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${selectedCategory === 'favorites' ? 'btn-primary' : ''}`}
                style={{ padding: '4px 9px', fontSize: 11 }}
                onClick={() => setSelectedCategory('favorites')}
              >
                <Star size={11} /> 收藏 ({favorites.length})
              </button>
              {BLOCK_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`btn btn-sm ${selectedCategory === cat.id ? 'btn-primary' : ''}`}
                  style={{ padding: '4px 9px', fontSize: 11 }}
                  onClick={() => setSelectedCategory(cat.id)}
                >
                  {cat.label}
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
                draggable={!readOnly}
                onDragStart={(e) => e.dataTransfer.setData('application/x-wusper-block', def.type)}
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
                <span style={{ fontSize: 13, fontWeight: 550, flex: 1 }}>{def.label}</span>
                <span
                  role="button"
                  onClick={(e) => { e.stopPropagation(); toggleFavorite(def.type); }}
                  title="加入/取消收藏"
                  style={{ display: 'inline-flex', color: favorites.includes(def.type) ? 'var(--text-primary)' : 'var(--text-secondary)', padding: 2 }}
                >
                  <Star size={13} fill={favorites.includes(def.type) ? 'currentColor' : 'none'} strokeWidth={1.75} />
                </span>
                <Plus size={14} strokeWidth={1.75} />
              </button>
            ))}
          </div>

          <div style={{ padding: 12, borderTop: '1px solid var(--border)' }}>
            <button type="button" className="btn btn-sm" style={{ width: '100%' }} onClick={() => setShowExtModal(true)}>
              <Puzzle size={14} strokeWidth={1.75} />
              擴充積木庫 ({extensions.length})
            </button>
          </div>
        </aside>

        <div
          className="hide-mobile"
          onPointerDown={() => { resizingRef.current = 'left'; }}
          style={{ cursor: 'col-resize', background: 'transparent' }}
          title="拖曳調整積木庫寬度"
        />

        {/* Center: Multi-Module Tabs + Pegboard Canvas */}
        <section style={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          {/* Multi-Module Tab Bar */}
          <div
            style={{
              padding: '6px 12px',
              borderBottom: '1px solid var(--border)',
              background: 'var(--bg-surface)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflowX: 'auto' }}>
              {ast.modules.map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '4px 10px',
                    borderRadius: 9999,
                    fontSize: 12,
                    fontWeight: 550,
                    cursor: 'pointer',
                    background: m.id === activeModule.id ? 'var(--accent)' : 'var(--bg-elevated)',
                    color: m.id === activeModule.id ? 'var(--accent-fg)' : 'var(--text-primary)',
                    border: '1px solid var(--border)'
                  }}
                  onClick={() => setActiveModuleId(m.id)}
                >
                  <Blocks size={12} strokeWidth={1.75} />
                  <span>{m.name}</span>
                  {!readOnly && m.name !== 'main' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteModule(m.id);
                      }}
                      style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 0, display: 'inline-flex' }}
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
              ))}
              {!readOnly && (
                <button type="button" className="btn btn-ghost btn-sm" style={{ padding: '4px 8px', fontSize: 12 }} onClick={handleAddModule}>
                  <Plus size={13} />
                  模組
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {!readOnly && (
                <button
                  type="button"
                  className="btn btn-sm hide-mobile"
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => { setCmdOpen(true); setCmdQuery(''); }}
                  title="快速搜尋並插入積木 (Ctrl+K)"
                >
                  <Search size={12} /> ⌘K
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => setColorMode((m) => (m === 'semantic' ? 'mono' : 'semantic'))}
                title="切換純黑白 / 語意微色模式"
              >
                {colorMode === 'mono' ? '純黑白' : '語意微色'}
              </button>
              <button type="button" className="btn btn-sm" style={{ padding: '4px 10px', fontSize: 12 }} onClick={autoOrganize}>
                <RotateCcw size={12} strokeWidth={1.75} />
                整理排版
              </button>
              <button type="button" className="btn btn-icon btn-ghost hide-mobile" style={{ width: 28, height: 28, padding: 0 }} onClick={() => setHelpOpen(true)} title="快捷鍵說明">
                <HelpCircle size={14} strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <div
            style={{ flex: 1, minHeight: 0, position: 'relative' }}
            onDragOver={(e) => { if (!readOnly) e.preventDefault(); }}
            onDrop={(e) => {
              if (readOnly) return;
              const btype = e.dataTransfer.getData('application/x-wusper-block');
              const def = allDefinitions.find((d) => d.type === btype);
              if (!def) return;
              e.preventDefault();
              const rect = e.currentTarget.getBoundingClientRect();
              addBlock(def, { x: Math.max(24, Math.round(e.clientX - rect.left - 80)), y: Math.max(24, Math.round(e.clientY - rect.top - 20)) });
            }}
          >
            <PegboardCanvas
              ast={ast}
              activeModuleId={activeModule.id}
              definitions={engineDefinitions}
              readOnly={readOnly}
              colorMode={colorMode}
              highlightedBlockId={errorBlockId}
              onChange={persistAst}
            />
          </div>
        </section>

        <div
          className="hide-mobile"
          onPointerDown={() => { resizingRef.current = 'right'; }}
          style={{ cursor: 'col-resize', background: 'transparent' }}
          title="拖曳調整預覽視窗寬度"
        />

        {/* Right: Live Preview & Console */}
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
              實時預覽
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <button
                type="button"
                className={`btn btn-sm ${hotReload ? 'btn-primary' : 'btn-ghost'}`}
                style={{ padding: '3px 8px', fontSize: 11 }}
                onClick={() => setHotReload((h) => !h)}
                title="積木變動 500ms 後自動熱重載"
              >
                <Zap size={11} /> 熱重載
              </button>
              <button type="button" className={`btn btn-icon btn-ghost ${viewportMode === 'desktop' ? 'pill' : ''}`} style={{ width: 26, height: 26, padding: 0 }} onClick={() => setViewportMode('desktop')} title="桌面比例">
                <Monitor size={12} />
              </button>
              <button type="button" className={`btn btn-icon btn-ghost ${viewportMode === 'tablet' ? 'pill' : ''}`} style={{ width: 26, height: 26, padding: 0 }} onClick={() => setViewportMode('tablet')} title="平板比例">
                <Tablet size={12} />
              </button>
              <button type="button" className={`btn btn-icon btn-ghost ${viewportMode === 'mobile' ? 'pill' : ''}`} style={{ width: 26, height: 26, padding: 0 }} onClick={() => setViewportMode('mobile')} title="手機比例">
                <Smartphone size={12} />
              </button>
              <a href={SANDBOX_URL} target="_blank" rel="noreferrer" className="btn btn-icon btn-ghost" style={{ width: 26, height: 26, padding: 0 }} title="獨立視窗開啟">
                <Maximize2 size={12} strokeWidth={1.75} />
              </a>
            </div>
          </div>

          <div style={{ flex: 1, minHeight: 0, background: 'var(--bg-surface)', display: 'flex', justifyContent: 'center', overflow: 'auto', padding: viewportMode === 'desktop' ? 0 : 10 }}>
            <iframe
              ref={iframeRef}
              title="Live Preview"
              src={SANDBOX_URL}
              onLoad={() => iframeRef.current?.contentWindow?.postMessage({ type: 'PING' }, SANDBOX_URL)}
              sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-pointer-lock"
              style={{
                width: viewportMode === 'mobile' ? 320 : viewportMode === 'tablet' ? 540 : '100%',
                maxWidth: '100%',
                height: '100%',
                border: viewportMode === 'desktop' ? 'none' : '1px solid var(--border)',
                borderRadius: viewportMode === 'desktop' ? 0 : 14,
                background: '#fff'
              }}
            />
          </div>

          <div
            style={{
              height: debugOpen ? 185 : 36,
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button type="button" className={`btn btn-sm ${debugTab === 'console' ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '2px 8px', fontSize: 11 }} onClick={() => setDebugTab('console')}>
                  <Terminal size={11} /> 除錯台 ({logs.length})
                </button>
                <button type="button" className={`btn btn-sm ${debugTab === 'inspector' ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '2px 8px', fontSize: 11 }} onClick={() => setDebugTab('inspector')}>
                  變數 ({Object.keys(inspectorState).length})
                </button>
                <button type="button" className={`btn btn-sm ${debugTab === 'network' ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '2px 8px', fontSize: 11 }} onClick={() => setDebugTab('network')}>
                  網路 ({networkLogs.length})
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button type="button" className="btn btn-ghost btn-sm" style={{ padding: '2px 8px', fontSize: 11 }} onClick={() => { setLogs([]); setInspectorState({}); setNetworkLogs([]); }}>
                  清除
                </button>
                <button type="button" className="btn btn-icon btn-ghost" style={{ width: 24, height: 24, padding: 0 }} onClick={() => setDebugOpen((o) => !o)} title="展開/收合除錯台">
                  {debugOpen ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
                </button>
              </div>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: 10, fontFamily: 'monospace', fontSize: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {debugTab === 'console' ? (
                logs.length === 0 ? (
                  <span style={{ color: 'var(--text-secondary)' }}>點擊「執行」檢視輸出...</span>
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
                )
              ) : debugTab === 'network' ? (
                networkLogs.length === 0 ? (
                  <span style={{ color: 'var(--text-secondary)' }}>尚無網路請求紀錄...</span>
                ) : (
                  networkLogs.map((n) => (
                    <div key={n.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderBottom: '1px solid var(--border)', paddingBottom: 3 }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        <strong>{n.method}</strong> {n.url}
                      </span>
                      <span style={{ flexShrink: 0, color: n.status >= 200 && n.status < 300 ? 'var(--success)' : 'var(--danger)' }}>
                        {n.status || 'ERR'} · {n.ms}ms
                      </span>
                    </div>
                  ))
                )
              ) : Object.keys(inspectorState).length === 0 ? (
                <span style={{ color: 'var(--text-secondary)' }}>執行後此處將即時顯示變數狀態...</span>
              ) : (
                Object.entries(inspectorState).map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: 3 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>{k}</span>
                    <span>{v}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

                              {/* Media Assets & Creation Studio Modal */}
      {mediaOpen && (
        <MediaStudio
          onClose={() => setMediaOpen(false)}
          onInsertBlock={(blockType, inputs) => {
            const id = `blk_${Date.now().toString(36)}`;
            const newNode: BlockNode = {
              id,
              type: blockType,
              pos: { x: 420, y: 80 + (Object.keys(activeModule.nodes).length % 8) * 56 },
              inputs,
              next: null
            };
            updateActiveModuleNodes({ ...activeModule.nodes, [id]: newNode });
          }}
        />
      )}

      {/* Publish Settings & Result Modal */}
      {publishModalOpen && (
        <div className="modal-backdrop" onClick={() => setPublishModalOpen(false)}>
          <div className="modal-panel" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Rocket size={17} /> 發布至 Playground
              </h3>
              <button type="button" className="btn btn-icon btn-ghost" onClick={() => setPublishModalOpen(false)}><X size={16} /></button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
              <input
                className="input"
                placeholder="版本備註（選填，例如：新增互動按鈕）"
                value={pubNote}
                onChange={(e) => setPubNote(e.target.value)}
              />
              <input
                className="input"
                type="password"
                placeholder="存取密碼（留空代表公開存取）"
                value={pubPasscode}
                onChange={(e) => setPubPasscode(e.target.value)}
              />
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" checked={pubCleanMode} onChange={(e) => setPubCleanMode(e.target.checked)} />
                潔淨模式（隱藏展示頁頂部導覽列，適合嵌入外部網站）
              </label>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <button type="button" className="btn btn-sm" onClick={handleUnpublish}>下架目前版本</button>
                <button type="button" className="btn btn-primary btn-sm" disabled={publishing} onClick={handlePublish}>
                  <Rocket size={13} /> {publishing ? '發布中...' : publishResult ? '發布新版本' : '立即發布'}
                </button>
              </div>
            </div>

            {publishResult && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--border)', paddingTop: 14 }}>
                <div className="pill" style={{ alignSelf: 'flex-start', color: 'var(--success)' }}>
                  已上線 · 版本 v{publishResult.version}
                </div>

                <div style={{ padding: 12, borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>線上展示網址</div>
                  <div style={{ fontSize: 12, fontFamily: 'monospace', wordBreak: 'break-all', marginBottom: 8 }}>{publishResult.demoUrl}</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <a href={publishResult.demoUrl} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                      <ExternalLink size={13} /> 開啟展示頁
                    </a>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={async () => {
                        await navigator.clipboard.writeText(publishResult.demoUrl);
                        setCopiedUrl('demo');
                        setTimeout(() => setCopiedUrl(null), 1500);
                      }}
                    >
                      <Copy size={13} /> {copiedUrl === 'demo' ? '已複製' : '複製網址'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={async () => {
                        await navigator.clipboard.writeText(`<iframe src="${publishResult.demoUrl}?embed=1" width="100%" height="520" style="border:1px solid #e5e7eb;border-radius:16px;" allowfullscreen></iframe>`);
                        setCopiedUrl('embed');
                        setTimeout(() => setCopiedUrl(null), 1500);
                      }}
                    >
                      <Code2 size={13} /> {copiedUrl === 'embed' ? '已複製內嵌碼' : '複製 iframe'}
                    </button>
                  </div>
                </div>

                <div style={{ padding: 12, borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 4 }}>即時數據與遠端控制台</div>
                  <div style={{ fontSize: 12, fontFamily: 'monospace', wordBreak: 'break-all', marginBottom: 8 }}>{publishResult.consoleUrl}</div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <a href={publishResult.consoleUrl} target="_blank" rel="noreferrer" className="btn btn-sm">
                      <ExternalLink size={13} /> 開啟控制台
                    </a>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={async () => {
                        await navigator.clipboard.writeText(publishResult.consoleUrl);
                        setCopiedUrl('console');
                        setTimeout(() => setCopiedUrl(null), 1500);
                      }}
                    >
                      <Copy size={13} /> {copiedUrl === 'console' ? '已複製' : '複製網址'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Help Modal */}
      {helpOpen && (
        <div className="modal-backdrop" onClick={() => setHelpOpen(false)}>
          <div className="modal-panel" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>快捷鍵與操作指南</h3>
              <button type="button" className="btn btn-icon btn-ghost" onClick={() => setHelpOpen(false)}><X size={16} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
              {[
                ['Ctrl / ⌘ + K', '快速搜尋並插入 502 種積木'],
                ['Ctrl / ⌘ + Enter', '立即執行或停止預覽'],
                ['Ctrl / ⌘ + Z', '撤銷上一步操作'],
                ['Ctrl / ⌘ + Shift + Z', '重做操作'],
                ['空白鍵 / 滑鼠中鍵', '拖曳平移無限畫布'],
                ['滑鼠滾輪 / 雙指', '以游標為中心縮放畫布'],
                ['右鍵點擊積木', '複製、停用、折疊或刪除積木'],
              ].map(([k, d]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                  <code style={{ background: 'var(--bg-surface)', padding: '2px 8px', borderRadius: 6, fontSize: 12 }}>{k}</code>
                  <span style={{ color: 'var(--text-secondary)' }}>{d}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick-Insert Command Palette (Ctrl/Cmd + K) */}
      {cmdOpen && (
        <div className="modal-backdrop" onClick={() => setCmdOpen(false)}>
          <div className="modal-panel" style={{ maxWidth: 480, padding: 16 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ position: 'relative', marginBottom: 10 }}>
              <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
              <input
                autoFocus
                className="input"
                style={{ paddingLeft: 34 }}
                placeholder={`快速插入 ${allDefinitions.length} 種積木...（按 Esc 關閉）`}
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Escape') setCmdOpen(false); }}
              />
            </div>
            <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {allDefinitions
                .filter((d) => !cmdQuery.trim() || d.label.toLowerCase().includes(cmdQuery.toLowerCase()) || d.type.includes(cmdQuery.toLowerCase()))
                .slice(0, 20)
                .map((d) => (
                  <button
                    key={d.type}
                    type="button"
                    className="card"
                    style={{ padding: '9px 12px', textAlign: 'left', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-primary)' }}
                    onClick={() => { addBlock(d); setCmdOpen(false); }}
                  >
                    <span style={{ fontSize: 13, fontWeight: 550 }}>{d.label}</span>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{d.type}</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Snapshot & Version History Modal */}
      {showHistoryModal && (
        <div className="modal-backdrop" onClick={() => setShowHistoryModal(false)}>
          <div className="modal-panel" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <History size={16} /> 版本快照（{branch}）
              </h3>
              <button type="button" className="btn btn-icon btn-ghost" onClick={() => setShowHistoryModal(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleManualCommit} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <input
                className="input"
                placeholder="輸入快照說明（例如：完成首頁按鈕）"
                value={commitMsg}
                onChange={(e) => setCommitMsg(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm">建立</button>
            </form>

            <div style={{ maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {commits.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>尚無快照紀錄</div>
              ) : (
                commits.map((cm) => (
                  <div
                    key={cm.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{cm.message || 'Auto-save'}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        {new Date(cm.created_at).toLocaleString()} · {cm.block_count} 個積木
                      </div>
                    </div>
                    <button type="button" className="btn btn-sm" onClick={() => handleRestoreCommit(cm.id)}>
                      還原
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compiled Code Modal */}
      {showCodeModal && (
        <div className="modal-backdrop" onClick={() => setShowCodeModal(false)}>
          <div className="modal-panel" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>生成的程式碼</h3>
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

      {/* Extension Manager & External Code-to-Block Adapter Modal */}
      {showExtModal && (
        <div className="modal-backdrop" onClick={() => { setShowExtModal(false); setPendingExt(null); }}>
          <div className="modal-panel" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Puzzle size={16} /> 外部程式碼積木化與擴充庫
              </h3>
              <button type="button" className="btn btn-icon btn-ghost" onClick={() => { setShowExtModal(false); setPendingExt(null); }}>
                <X size={16} />
              </button>
            </div>

            {pendingExt ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="pill" style={{ alignSelf: 'flex-start' }}>
                  <ShieldCheck size={13} /> 權限與積木預覽審查
                </div>
                <div style={{ fontWeight: 650, fontSize: 15 }}>{pendingExt.name} (v{pendingExt.version})</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{pendingExt.description}</div>

                <div style={{ padding: 12, borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border)', fontSize: 12 }}>
                  <div style={{ fontWeight: 600, marginBottom: 6 }}>將自動產生 {pendingExt.blocks.length} 個新積木：</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {pendingExt.blocks.map((b) => (
                      <span key={b.type} className="pill">{b.label}</span>
                    ))}
                  </div>
                </div>

                <div style={{ padding: 12, borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border)', fontSize: 13 }}>
                  <div style={{ fontWeight: 600, marginBottom: 6 }}>自動掃描到的權限需求：</div>
                  {pendingExt.permissions.length === 0 ? (
                    <div>純運算（無外部權限）</div>
                  ) : (
                    pendingExt.permissions.map((perm) => <div key={perm}>• {PERMISSION_LABELS[perm] || perm}</div>)
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button type="button" className="btn" onClick={() => setPendingExt(null)}>返回</button>
                  <button type="button" className="btn btn-primary" onClick={confirmInstallExtension}>確認安裝至積木庫</button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, padding: 4, borderRadius: 9999, background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
                  <button type="button" className={`btn btn-sm ${extTab === 'curated' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => { setExtTab('curated'); setExtError(''); }}>
                    精選套件
                  </button>
                  <button type="button" className={`btn btn-sm ${extTab === 'url' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => { setExtTab('url'); setExtError(''); }}>
                    <Link2 size={12} /> 網址匯入
                  </button>
                  <button type="button" className={`btn btn-sm ${extTab === 'code' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => { setExtTab('code'); setExtError(''); }}>
                    <Code2 size={12} /> JS 積木化
                  </button>
                </div>

                {extTab === 'curated' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {CURATED_EXTENSIONS.map((ext) => {
                      const installed = extensions.some((e) => e.id === ext.id);
                      return (
                        <div key={ext.id} style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 600 }}>{ext.name}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{ext.description}</div>
                          </div>
                          {installed ? (
                            <button type="button" className="btn btn-sm" onClick={() => removeExtension(ext.id)}>移除</button>
                          ) : (
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => setPendingExt(ext)}>安裝</button>
                          )}
                        </div>
                      );
                    })}
                    {extensions.filter((e) => !CURATED_EXTENSIONS.some((c) => c.id === e.id)).map((ext) => (
                      <div key={ext.id} style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>{ext.name}（已匯入）</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{ext.blocks.length} 個自訂積木</div>
                        </div>
                        <button type="button" className="btn btn-sm" onClick={() => removeExtension(ext.id)}>移除</button>
                      </div>
                    ))}
                  </div>
                )}

                {extTab === 'url' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      輸入任意公開的 <code>.js</code> / <code>.mjs</code> / <code>.json</code> 連結，系統會自動解析匯出函式並轉為積木。
                    </div>
                    <input
                      className="input"
                      placeholder="https://raw.githubusercontent.com/.../my-blocks.js"
                      value={extUrlInput}
                      onChange={(e) => { setExtUrlInput(e.target.value); setExtError(''); }}
                    />
                    {extError && <div style={{ fontSize: 12, color: 'var(--danger)' }}>{extError}</div>}
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={extLoading}
                        onClick={async () => {
                          setExtLoading(true);
                          setExtError('');
                          try {
                            const adapted = await fetchAndAdaptExternalUrl(extUrlInput);
                            setPendingExt(adapted);
                          } catch (err) {
                            setExtError(err instanceof Error ? err.message : '匯入失敗');
                          } finally {
                            setExtLoading(false);
                          }
                        }}
                      >
                        {extLoading ? '解析中...' : '擷取並自動積木化'}
                      </button>
                    </div>
                  </div>
                )}

                {extTab === 'code' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>貼上任意 JS 函式或上傳 .js 檔，自動轉為積木</span>
                      <label className="btn btn-sm" style={{ cursor: 'pointer', padding: '4px 10px', fontSize: 11 }}>
                        <Upload size={12} /> 上傳 .js/.json
                        <input
                          type="file"
                          accept=".js,.mjs,.json"
                          style={{ display: 'none' }}
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            setExtJsonInput(await f.text());
                            setExtError('');
                          }}
                        />
                      </label>
                    </div>
                    <textarea
                      className="input"
                      rows={6}
                      style={{ fontFamily: 'monospace', fontSize: 12 }}
                      placeholder={"/** @label 打招呼 */\nexport function greet(name = \"World\") {\n  wb.print(\"Hello, \" + name);\n}"}
                      value={extJsonInput}
                      onChange={(e) => { setExtJsonInput(e.target.value); setExtError(''); }}
                    />
                    {extError && <div style={{ fontSize: 12, color: 'var(--danger)' }}>{extError}</div>}
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          try {
                            const adapted = adaptJavaScriptToExtension(extJsonInput);
                            setPendingExt(adapted);
                          } catch (err) {
                            setExtError(err instanceof Error ? err.message : '解析失敗');
                          }
                        }}
                      >
                        自動積木化並審查
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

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
        <button type="button" className={`btn btn-sm ${mobileTab === 'canvas' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setMobileTab('canvas')}>畫布</button>
        <button type="button" className={`btn btn-sm ${mobileTab === 'preview' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setMobileTab('preview')}>預覽</button>
      </div>
    </div>
  );
}
