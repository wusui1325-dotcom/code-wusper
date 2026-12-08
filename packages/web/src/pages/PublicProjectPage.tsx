import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Code2, GitFork, Play } from 'lucide-react';
import { ProjectAst, createStarterAst, transpileAstToJs } from '../lib/engine';
import { createGuestProject } from '../lib/guestDb';

const SANDBOX_URL = 'https://sandbox.wusper.com';

export function PublicProjectPage() {
  const { username, project } = useParams();
  const navigate = useNavigate();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [title, setTitle] = useState(project || '');
  const [description, setDescription] = useState('');
  const [ast, setAst] = useState<ProjectAst>(() => createStarterAst(project || 'project'));
  const [sandboxReady, setSandboxReady] = useState(false);

  useEffect(() => {
    if (!username || !project) return;
    const cleanUser = username.replace(/^@/, '');
    fetch(`/api/public/${encodeURIComponent(cleanUser)}/${encodeURIComponent(project)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.project) {
          setTitle(data.project.name || project);
          setDescription(data.project.description || '');
        }
        if (data?.ast) setAst(data.ast);
      })
      .catch(() => {});
  }, [username, project]);

  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      if (ev.origin === SANDBOX_URL && ev.data?.source === 'wusper-sandbox' && ev.data?.type === 'ready') {
        setSandboxReady(true);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const runPreview = () => {
    const code = transpileAstToJs(ast);
    iframeRef.current?.contentWindow?.postMessage({ type: 'RUN', code }, SANDBOX_URL);
    if (username && project) {
      fetch(`/api/public/${encodeURIComponent(username.replace(/^@/, ''))}/${encodeURIComponent(project)}/run`, {
        method: 'POST'
      }).catch(() => {});
    }
  };

  useEffect(() => {
    if (sandboxReady) runPreview();
  }, [sandboxReady, ast]);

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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
          <div>
            <div className="pill" style={{ marginBottom: 8 }}>{username}</div>
            <h1 style={{ margin: '0 0 6px', fontSize: 26, letterSpacing: '-0.02em' }}>{title}</h1>
            {description && <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>{description}</p>}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={runPreview}>
              <Play size={15} strokeWidth={2} />
              重新執行
            </button>
            <button type="button" className="btn" onClick={handleFork}>
              <GitFork size={15} strokeWidth={1.75} />
              複製並編輯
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
            height: 440,
            background: '#fff'
          }}
        >
          <iframe
            ref={iframeRef}
            title="Public Preview"
            src={SANDBOX_URL}
            onLoad={() => iframeRef.current?.contentWindow?.postMessage({ type: 'PING' }, SANDBOX_URL)}
            sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-pointer-lock"
            style={{ width: '100%', height: '100%', border: 'none' }}
          />
        </div>
      </div>
    </main>
  );
}
