import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Code2, GitFork, Play } from 'lucide-react';
import { createGuestProject } from '../lib/guestDb';

export function PublicProjectPage() {
  const { username, project } = useParams();
  const navigate = useNavigate();

  const handleFork = async () => {
    const forked = await createGuestProject(`${project || 'project'}-fork`, `Forked from ${username}/${project}`);
    navigate(`/${forked.slug}/${forked.defaultBranch}/edit`);
  };

  return (
    <main style={{ maxWidth: 960, margin: '36px auto', padding: '0 20px 80px' }}>
      <Link to="/" className="btn btn-ghost btn-sm" style={{ marginBottom: 16 }}>
        <ArrowLeft size={15} strokeWidth={1.75} />
        返回廣場
      </Link>

      <div className="card" style={{ padding: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
          <div>
            <div className="pill" style={{ marginBottom: 8 }}>{username}</div>
            <h1 style={{ margin: 0, fontSize: 28, letterSpacing: '-0.02em' }}>{project}</h1>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-primary" onClick={handleFork}>
              <GitFork size={15} strokeWidth={1.75} />
              複製並編輯 (Fork)
            </button>
            <Link to={`/${username}/${project}/main/edit`} className="btn">
              <Code2 size={15} strokeWidth={1.75} />
              檢視積木
            </Link>
          </div>
        </div>

        <div
          style={{
            borderRadius: 14,
            overflow: 'hidden',
            border: '1px solid var(--border)',
            height: 420,
            background: '#fff'
          }}
        >
          <iframe
            title="Public Sandbox Preview"
            src="https://sandbox.wusper.com"
            sandbox="allow-scripts allow-forms allow-modals allow-pointer-lock"
            style={{ width: '100%', height: '100%', border: 'none' }}
          />
        </div>

        <div style={{ marginTop: 14, fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Play size={13} strokeWidth={1.75} />
          於獨立網域 sandbox.wusper.com 安全隔離運行
        </div>
      </div>
    </main>
  );
}
