import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CloudOff,
  Download,
  FolderPlus,
  GitBranch,
  Globe,
  LayoutGrid,
  List,
  Lock,
  Play,
  Search,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { UserProfile } from '../lib/api';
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

export function WorkbenchPage({ user }: WorkbenchPageProps) {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<LocalProject[]>([]);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [branchDrawer, setBranchDrawer] = useState<LocalProject | null>(null);
  const [newBranchName, setNewBranchName] = useState('');
  const [analyticsDrawer, setAnalyticsDrawer] = useState<LocalProject | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LocalProject | null>(null);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');

  const reload = async () => {
    const list = await listGuestProjects();
    if (list.length === 0) {
      const starter = await createGuestProject('my-first-blocks', '我的第一個 WusperBlock 專案');
      setProjects([starter]);
    } else {
      setProjects(list);
    }
  };

  useEffect(() => {
    reload();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const prj = await createGuestProject(newName, newDesc);
    setNewName('');
    setNewDesc('');
    setCreateOpen(false);
    await reload();
    navigate(`/${prj.slug}/${prj.defaultBranch}/edit`);
  };

  const handleTogglePublic = async (p: LocalProject) => {
    await saveGuestProject({ ...p, isPublic: !p.isPublic });
    await reload();
  };

  const handleExportWcode = (p: LocalProject) => {
    const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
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
    if (branchDrawer.branches[clean]) return;
    const baseAst = branchDrawer.branches[branchDrawer.defaultBranch];
    const updated: LocalProject = {
      ...branchDrawer,
      branches: { ...branchDrawer.branches, [clean]: JSON.parse(JSON.stringify(baseAst)) }
    };
    await saveGuestProject(updated);
    setBranchDrawer(updated);
    setNewBranchName('');
    await reload();
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleteConfirmName !== deleteTarget.name) return;
    await deleteGuestProject(deleteTarget.id);
    setDeleteTarget(null);
    setDeleteConfirmName('');
    await reload();
  };

  const filtered = projects.filter(
    (p) => p.name.toLowerCase().includes(search.toLowerCase()) || p.slug.includes(search.toLowerCase())
  );

  return (
    <main style={{ maxWidth: 1240, margin: '0 auto', padding: '28px 20px 80px' }}>
      {!user && (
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
            <span>目前為訪客本地工作區（IndexedDB 持久化），登入即可將專案同步至 Cloudflare 雲端。</span>
          </div>
          <Link to="/auth/login" className="btn btn-sm btn-primary">
            立即登入同步
          </Link>
        </div>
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
          <h1 style={{ margin: '0 0 4px', fontSize: 26, letterSpacing: '-0.02em' }}>工作台</h1>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
            管理你的積木專案、分支快照與公開發布設定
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
                  const parsed = JSON.parse(await file.text()) as LocalProject;
                  parsed.id = `local_${Date.now().toString(36)}`;
                  await saveGuestProject(parsed);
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
                分支 ({Object.keys(p.branches).length})
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setAnalyticsDrawer(p)}>
                <BarChart3 size={13} strokeWidth={1.75} />
                數據
              </button>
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
              {Object.keys(branchDrawer.branches).map((br) => (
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
                  <Link to={`/${branchDrawer.slug}/${br}/edit`} className="btn btn-sm">
                    開啟編輯
                  </Link>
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
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ margin: 0, fontSize: 17, color: 'var(--danger)' }}>確認刪除專案</h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
              請輸入專案名稱 <strong>{deleteTarget.name}</strong> 以確認刪除（此動作無法復原）。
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
