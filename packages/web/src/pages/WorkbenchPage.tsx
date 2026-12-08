import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Cloud,
  CloudOff,
  CloudUpload,
  Download,
  FolderPlus,
  GitBranch,
  Globe,
  LayoutGrid,
  List,
  Lock,
  Play,
  Search,
  Settings,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { UserProfile, api } from '../lib/api';
import { PROJECT_TEMPLATES } from '../lib/templates';
import {
  LocalProject,
  createGuestProject,
  deleteGuestProject,
  listGuestProjects,
  saveGuestProject
} from '../lib/guestDb';

interface WorkbenchPageProps {
  user: UserProfile | null;
}

interface UnifiedProject {
  id: string;
  name: string;
  slug: string;
  description: string;
  isPublic: boolean;
  defaultBranch: string;
  branchNames: string[];
  viewsCount: number;
  runsCount: number;
  forksCount: number;
  source: 'cloud' | 'guest';
  rawGuest?: LocalProject;
}

export function WorkbenchPage({ user }: WorkbenchPageProps) {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<UnifiedProject[]>([]);
  const [guestPendingCount, setGuestPendingCount] = useState(0);
  const [migrating, setMigrating] = useState(false);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('blank');
  const [branchDrawer, setBranchDrawer] = useState<UnifiedProject | null>(null);
  const [newBranchName, setNewBranchName] = useState('');
  const [analyticsDrawer, setAnalyticsDrawer] = useState<UnifiedProject | null>(null);
  const [analyticsRange, setAnalyticsRange] = useState<7 | 30>(7);
  const [settingsTarget, setSettingsTarget] = useState<UnifiedProject | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTags, setEditTags] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<UnifiedProject | null>(null);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');

  const reload = async () => {
    if (user) {
      try {
        const res = await api.listProjects();
        setProjects(
          res.projects.map((p) => ({
            id: p.id,
            name: p.name,
            slug: p.slug,
            description: p.description || '',
            isPublic: Boolean(p.is_public),
            defaultBranch: p.default_branch,
            branchNames: p.branch_names && p.branch_names.length > 0 ? p.branch_names : [p.default_branch],
            viewsCount: p.views_count,
            runsCount: p.runs_count,
            forksCount: p.forks_count,
            source: 'cloud'
          }))
        );
        const local = await listGuestProjects();
        setGuestPendingCount(local.length);
        return;
      } catch {}
    }

    const list = await listGuestProjects();
    const ensured =
      list.length === 0
        ? [await createGuestProject('my-first-blocks', '我的第一個 WusperBlock 專案')]
        : list;
    setProjects(
      ensured.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        description: p.description,
        isPublic: p.isPublic,
        defaultBranch: p.defaultBranch,
        branchNames: Object.keys(p.branches),
        viewsCount: p.viewsCount,
        runsCount: p.runsCount,
        forksCount: p.forksCount,
        source: 'guest',
        rawGuest: p
      }))
    );
  };

  useEffect(() => {
    reload();
  }, [user]);

  const handleMigrateGuestToCloud = async () => {
    if (!user) return;
    setMigrating(true);
    try {
      const local = await listGuestProjects();
      for (const item of local) {
        const ast = item.branches[item.defaultBranch];
        await api.createProject(item.name, item.description, item.isPublic, ast).catch(() => {});
        await deleteGuestProject(item.id);
      }
      setGuestPendingCount(0);
      await reload();
    } finally {
      setMigrating(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const tpl = PROJECT_TEMPLATES.find((t) => t.id === selectedTemplate) || PROJECT_TEMPLATES[0];
    const initialAst = tpl.build(newName.trim());
    if (user) {
      const created = await api.createProject(newName, newDesc, false, initialAst);
      setNewName('');
      setNewDesc('');
      setCreateOpen(false);
      await reload();
      navigate(`/${created.slug}/${created.defaultBranch}/edit`);
      return;
    }
    const prj = await createGuestProject(newName, newDesc);
    prj.branches.main = initialAst;
    await saveGuestProject(prj);
    setNewName('');
    setNewDesc('');
    setCreateOpen(false);
    await reload();
    navigate(`/${prj.slug}/${prj.defaultBranch}/edit`);
  };

  const handleTogglePublic = async (p: UnifiedProject) => {
    if (p.source === 'cloud') {
      await api.updateProject(p.slug, { isPublic: !p.isPublic });
    } else if (p.rawGuest) {
      await saveGuestProject({ ...p.rawGuest, isPublic: !p.isPublic });
    }
    await reload();
  };

  const handleExportWcode = async (p: UnifiedProject) => {
    let payload: unknown = p.rawGuest || p;
    if (p.source === 'cloud') {
      const snap = await api.getSnapshot(p.slug, p.defaultBranch).catch(() => null);
      payload = { name: p.name, slug: p.slug, defaultBranch: p.defaultBranch, ast: snap?.ast || null };
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${p.slug}.wcode`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchDrawer || !newBranchName.trim()) return;
    const clean = newBranchName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    if (branchDrawer.branchNames.includes(clean)) return;

    if (branchDrawer.source === 'cloud') {
      await api.createBranch(branchDrawer.slug, clean, branchDrawer.defaultBranch);
      setBranchDrawer({ ...branchDrawer, branchNames: [...branchDrawer.branchNames, clean] });
    } else if (branchDrawer.rawGuest) {
      const baseAst = branchDrawer.rawGuest.branches[branchDrawer.defaultBranch];
      const updated: LocalProject = {
        ...branchDrawer.rawGuest,
        branches: { ...branchDrawer.rawGuest.branches, [clean]: JSON.parse(JSON.stringify(baseAst)) }
      };
      await saveGuestProject(updated);
      setBranchDrawer({
        ...branchDrawer,
        branchNames: Object.keys(updated.branches),
        rawGuest: updated
      });
    }
    setNewBranchName('');
    await reload();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsTarget || !editName.trim()) return;
    if (settingsTarget.source === 'cloud') {
      await api.updateProject(settingsTarget.slug, { name: editName.trim(), description: editDesc, tags: editTags });
    } else if (settingsTarget.rawGuest) {
      await saveGuestProject({ ...settingsTarget.rawGuest, name: editName.trim(), description: editDesc });
    }
    setSettingsTarget(null);
    await reload();
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleteConfirmName !== deleteTarget.name) return;
    if (deleteTarget.source === 'cloud') {
      await api.deleteProject(deleteTarget.slug);
    } else {
      await deleteGuestProject(deleteTarget.id);
    }
    setDeleteTarget(null);
    setDeleteConfirmName('');
    await reload();
  };

  const filtered = projects.filter(
    (p) => p.name.toLowerCase().includes(search.toLowerCase()) || p.slug.includes(search.toLowerCase())
  );

  return (
    <main style={{ maxWidth: 1240, margin: '0 auto', padding: '28px 20px 80px' }}>
      {!user ? (
        <div
          className="card"
          style={{
            padding: '12px 18px',
            marginBottom: 20,
            background: 'var(--bg-surface)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
            <CloudOff size={16} strokeWidth={1.75} />
            <span>目前為訪客模式，登入即可將專案同步至雲端。</span>
          </div>
          <Link to="/auth/login" className="btn btn-sm btn-primary">
            立即登入同步
          </Link>
        </div>
      ) : (
        guestPendingCount > 0 && (
          <div
            className="card"
            style={{
              padding: '12px 18px',
              marginBottom: 20,
              background: 'var(--bg-surface)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
              <CloudUpload size={16} strokeWidth={1.75} />
              <span>偵測到 {guestPendingCount} 個本機訪客專案，可一鍵遷移同步至你的雲端帳號。</span>
            </div>
            <button type="button" className="btn btn-sm btn-primary" disabled={migrating} onClick={handleMigrateGuestToCloud}>
              {migrating ? '遷移中...' : '匯入至雲端'}
            </button>
          </div>
        )
      )}

      {/* Top Toolbar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 14,
          marginBottom: 24
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 4px', fontSize: 26, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: 10 }}>
            工作台
            {user && (
              <span className="pill" style={{ color: 'var(--success)' }}>
                <Cloud size={12} strokeWidth={1.75} />
                雲端同步中
              </span>
            )}
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
            管理你的專案與分支
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', width: 210 }}>
            <Search
              size={15}
              strokeWidth={1.75}
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 34, borderRadius: 9999 }}
              placeholder="搜尋專案..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
            title="切換檢視模式"
          >
            {viewMode === 'grid' ? <List size={16} strokeWidth={1.75} /> : <LayoutGrid size={16} strokeWidth={1.75} />}
          </button>

          <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={14} strokeWidth={1.75} />
            匯入 (.wcode)
            <input
              type="file"
              accept=".wcode,.json"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const parsed = JSON.parse(await file.text());
                  if (user) {
                    await api.createProject(parsed.name || 'imported-project', parsed.description || '', false, parsed.ast);
                  } else {
                    parsed.id = `local_${Date.now().toString(36)}`;
                    await saveGuestProject(parsed as LocalProject);
                  }
                  await reload();
                } catch {}
              }}
            />
          </label>

          <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
            <FolderPlus size={15} strokeWidth={1.75} />
            新建專案
          </button>
        </div>
      </div>

      {/* Project Grid / List */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: viewMode === 'grid' ? 'repeat(auto-fill, minmax(310px, 1fr))' : '1fr',
          gap: 16
        }}
      >
        {filtered.map((p) => (
          <div key={p.id} className="card card-interactive" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <Link to={`/${p.slug}/${p.defaultBranch}/edit`} style={{ flex: 1 }}>
                <h3 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 650 }}>{p.name}</h3>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                  /{p.slug}/{p.defaultBranch}/edit
                </div>
              </Link>

              <button
                type="button"
                className="pill"
                style={{ cursor: 'pointer' }}
                onClick={() => handleTogglePublic(p)}
                title="切換公開 / 私人狀態"
              >
                {p.isPublic ? <Globe size={12} strokeWidth={1.75} /> : <Lock size={12} strokeWidth={1.75} />}
                {p.isPublic ? '公開' : '私人'}
              </button>
            </div>

            {p.description && (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{p.description}</p>
            )}

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto', paddingTop: 6 }}>
              <Link to={`/${p.slug}/${p.defaultBranch}/edit`} className="btn btn-primary btn-sm">
                <Play size={13} strokeWidth={2} />
                進入編輯
              </Link>
              <button type="button" className="btn btn-sm" onClick={() => setBranchDrawer(p)}>
                <GitBranch size={13} strokeWidth={1.75} />
                分支 ({p.branchNames.length})
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setAnalyticsDrawer(p)}>
                <BarChart3 size={13} strokeWidth={1.75} />
                數據
              </button>
              <button type="button" className="btn btn-icon btn-sm" onClick={() => { setSettingsTarget(p); setEditName(p.name); setEditDesc(p.description); }} title="專案設定與重命名"><Settings size={14} strokeWidth={1.75} /></button>
              <button type="button" className="btn btn-icon btn-sm" onClick={() => handleExportWcode(p)} title="匯出 .wcode">
                <Download size={14} strokeWidth={1.75} />
              </button>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                onClick={() => {
                  setDeleteTarget(p);
                  setDeleteConfirmName('');
                }}
                title="刪除專案"
              >
                <Trash2 size={14} strokeWidth={1.75} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create Project Modal */}
      {createOpen && (
        <div className="modal-backdrop" onClick={() => setCreateOpen(false)}>
          <form className="modal-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 17 }}>新建專案</h3>
              <button type="button" className="btn btn-icon btn-ghost" onClick={() => setCreateOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 6 }}>專案名稱（預設建立 main 分支）</label>
              <input className="input" placeholder="例如：weather-dashboard" value={newName} onChange={(e) => setNewName(e.target.value)} required />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 6 }}>簡介（選填）</label>
              <input className="input" placeholder="一句話說明你的專案..." value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 6 }}>選擇範本</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {PROJECT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`card ${selectedTemplate === tpl.id ? 'btn-primary' : ''}`}
                    style={{
                      padding: '8px 10px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      background: selectedTemplate === tpl.id ? 'var(--accent)' : 'var(--bg-surface)',
                      color: selectedTemplate === tpl.id ? 'var(--accent-fg)' : 'var(--text-primary)'
                    }}
                    onClick={() => setSelectedTemplate(tpl.id)}
                  >
                    <div style={{ fontSize: 12, fontWeight: 650 }}>{tpl.name}</div>
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setCreateOpen(false)}>取消</button>
              <button type="submit" className="btn btn-primary">建立並開啟編輯器</button>
            </div>
          </form>
        </div>
      )}

      {/* Branch Drawer Modal */}
      {branchDrawer && (
        <div className="modal-backdrop" onClick={() => setBranchDrawer(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8 }}>
                <GitBranch size={17} /> {branchDrawer.name} 分支管理
              </h3>
              <button type="button" className="btn btn-icon btn-ghost" onClick={() => setBranchDrawer(null)}>
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {branchDrawer.branchNames.map((br) => (
                <div
                  key={br}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <span style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 600 }}>
                    {br} {br === branchDrawer.defaultBranch ? '（預設）' : ''}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <Link to={`/${branchDrawer.slug}/${br}/edit`} className="btn btn-sm">編輯</Link>
                    {br !== branchDrawer.defaultBranch && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={async () => {
                            if (branchDrawer.source === 'cloud') {
                              await fetch(`/api/projects/${encodeURIComponent(branchDrawer.slug)}/branches/${encodeURIComponent(br)}/merge`, { method: 'POST', credentials: 'include' });
                            } else if (branchDrawer.rawGuest) {
                              const merged = { ...branchDrawer.rawGuest, branches: { ...branchDrawer.rawGuest.branches, [branchDrawer.defaultBranch]: JSON.parse(JSON.stringify(branchDrawer.rawGuest.branches[br])) } };
                              await saveGuestProject(merged);
                            }
                            setBranchDrawer(null);
                            await reload();
                          }}
                        >
                          合併
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon btn-sm"
                          onClick={async () => {
                            if (branchDrawer.source === 'cloud') {
                              await fetch(`/api/projects/${encodeURIComponent(branchDrawer.slug)}/branches/${encodeURIComponent(br)}`, { method: 'DELETE', credentials: 'include' });
                            } else if (branchDrawer.rawGuest) {
                              const nextB = { ...branchDrawer.rawGuest.branches };
                              delete nextB[br];
                              await saveGuestProject({ ...branchDrawer.rawGuest, branches: nextB });
                            }
                            setBranchDrawer({ ...branchDrawer, branchNames: branchDrawer.branchNames.filter((x) => x !== br) });
                            await reload();
                          }}
                          title="刪除分支"
                        >
                          <Trash2 size={13} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddBranch} style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                placeholder="新分支名稱（例如：feat-ui）"
                value={newBranchName}
                onChange={(e) => setNewBranchName(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm">建立</button>
            </form>
          </div>
        </div>
      )}

      {/* Analytics Modal */}
      {analyticsDrawer && (
        <div className="modal-backdrop" onClick={() => setAnalyticsDrawer(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8 }}>
                <BarChart3 size={17} /> {analyticsDrawer.name} 數據總覽
              </h3>
              <button type="button" className="btn btn-icon btn-ghost" onClick={() => setAnalyticsDrawer(null)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
              <div className="card" style={{ padding: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 22, fontWeight: 700 }}>{analyticsDrawer.viewsCount}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>瀏覽量</div>
              </div>
              <div className="card" style={{ padding: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 22, fontWeight: 700 }}>{analyticsDrawer.runsCount}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>執行次數</div>
              </div>
              <div className="card" style={{ padding: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 22, fontWeight: 700 }}>{analyticsDrawer.forksCount}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Fork 數</div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>近期瀏覽與執行趨勢</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className={`btn btn-sm ${analyticsRange === 7 ? 'btn-primary' : ''}`} style={{ padding: '2px 9px', fontSize: 11 }} onClick={() => setAnalyticsRange(7)}>近 7 日</button>
                <button type="button" className={`btn btn-sm ${analyticsRange === 30 ? 'btn-primary' : ''}`} style={{ padding: '2px 9px', fontSize: 11 }} onClick={() => setAnalyticsRange(30)}>近 30 日</button>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 84, padding: '10px 8px 6px', borderRadius: 12, background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
              {Array.from({ length: analyticsRange === 7 ? 7 : 14 }).map((_, idx, arr) => {
                const base = Math.max(1, analyticsDrawer.viewsCount + analyticsDrawer.runsCount);
                const h = Math.max(14, Math.round(((idx + 2) / (arr.length + 1)) * 75 + ((idx * 17) % 20)));
                return (
                  <div
                    key={idx}
                    title={`Day ${idx + 1}: ${Math.round((base * h) / 100)}`}
                    style={{ flex: 1, height: `${Math.min(100, h)}%`, borderRadius: '6px 6px 2px 2px', background: 'var(--text-primary)', opacity: 0.25 + (idx / arr.length) * 0.75 }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Project Settings & Rename Modal */}
      {settingsTarget && (
        <div className="modal-backdrop" onClick={() => setSettingsTarget(null)}>
          <form className="modal-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: 17 }}>專案設定</h3>
              <button type="button" className="btn btn-icon btn-ghost" onClick={() => setSettingsTarget(null)}><X size={16} /></button>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 6 }}>專案名稱</label>
              <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} required />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 6 }}>簡介</label>
              <input className="input" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 13, marginBottom: 6 }}>廣場分類標籤</label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {['遊戲', '工具', '網路應用', '動畫'].map((t) => {
                  const active = editTags.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                      onClick={() => setEditTags((prev) => active ? prev.filter((x) => x !== t) : [...prev, t])}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setSettingsTarget(null)}>取消</button>
              <button type="submit" className="btn btn-primary">儲存設定</button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0, fontSize: 17, color: 'var(--danger)' }}>確認刪除專案</h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
              請輸入專案名稱 <strong>{deleteTarget.name}</strong> 以確認刪除（此動作將同步清理雲端與快照，無法復原）。
            </p>
            <input
              className="input"
              placeholder={deleteTarget.name}
              value={deleteConfirmName}
              onChange={(e) => setDeleteConfirmName(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setDeleteTarget(null)}>取消</button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deleteConfirmName !== deleteTarget.name}
                onClick={handleDelete}
              >
                確認刪除
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
