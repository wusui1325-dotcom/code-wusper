import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Code2,
  Compass,
  Eye,
  Flame,
  Globe,
  Layers,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Zap
} from 'lucide-react';
import { PlazaProject, UserProfile, api } from '../lib/api';
import { GuestModal } from '../components/GuestModal';
import { HeroBlockDemo } from '../components/HeroBlockDemo';

interface HomePageProps {
  user: UserProfile | null;
}

const TAGS = ['全部', '遊戲', '工具', '網路應用', '動畫'];

const SAMPLE_PLAZA: PlazaProject[] = [
  {
    id: 'demo-edge-ping',
    name: 'Edge API 探測儀',
    slug: 'edge-api-probe',
    description: '透過對外 HTTP 積木即時測試 API 延遲並渲染黑白極簡儀表板。',
    default_branch: 'main',
    tags_json: JSON.stringify(['網路應用', '工具']),
    views_count: 128,
    runs_count: 64,
    forks_count: 12,
    updated_at: Date.now(),
    author_username: 'wusper'
  },
  {
    id: 'demo-reactive-counter',
    name: '響應式互動計數器',
    slug: 'reactive-counter',
    description: '示範 WusperBlock 事件帽、響應式變數與按鈕積木的即時編譯。',
    default_branch: 'main',
    tags_json: JSON.stringify(['工具', '動畫']),
    views_count: 96,
    runs_count: 52,
    forks_count: 8,
    updated_at: Date.now(),
    author_username: 'wusper'
  },
  {
    id: 'demo-loop-art',
    name: '循環幾何畫布',
    slug: 'loop-geometry',
    description: '附帶 Loop Guard 防護的高效能迴圈視覺化範例。',
    default_branch: 'main',
    tags_json: JSON.stringify(['動畫', '遊戲']),
    views_count: 84,
    runs_count: 41,
    forks_count: 6,
    updated_at: Date.now(),
    author_username: 'wusper'
  }
];

export function HomePage({ user }: HomePageProps) {
  const navigate = useNavigate();
  const [guestModalOpen, setGuestModalOpen] = useState(false);
  const [sort, setSort] = useState<'latest' | 'popular' | 'runs'>('latest');
  const [tag, setTag] = useState('全部');
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState<PlazaProject[]>(SAMPLE_PLAZA);

  useEffect(() => {
    api
      .plaza(sort, query)
      .then((res) => {
        if (res.projects && res.projects.length > 0) {
          setProjects(res.projects);
        } else if (!query) {
          setProjects(SAMPLE_PLAZA);
        } else {
          setProjects([]);
        }
      })
      .catch(() => {
        setProjects(SAMPLE_PLAZA);
      });
  }, [sort, query]);

  const filtered = projects.filter((p) => {
    if (tag === '全部') return true;
    try {
      const tags = JSON.parse(p.tags_json || '[]') as string[];
      return tags.includes(tag);
    } catch {
      return false;
    }
  });

  const handleStart = () => {
    if (user) {
      navigate('/workbench');
    } else {
      setGuestModalOpen(true);
    }
  };

  return (
    <main style={{ maxWidth: 1240, margin: '0 auto', padding: '48px 20px 80px' }}>
      {/* Hero Section */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 36,
          alignItems: 'center',
          marginBottom: 72
        }}
      >
        <div>
          <div className="pill" style={{ marginBottom: 18 }}>
            <Sparkles size={13} strokeWidth={1.75} />
            Cloudflare Edge Full-Stack · WusperBlock Engine v0.1
          </div>

          <h1
            style={{
              margin: '0 0 16px',
              fontSize: 'clamp(34px, 5vw, 52px)',
              lineHeight: 1.12,
              letterSpacing: '-0.03em',
              fontWeight: 750
            }}
          >
            黑白流線積木，
            <br />
            構建大型現代應用。
          </h1>

          <p style={{ margin: '0 0 28px', fontSize: 16, lineHeight: 1.7, color: 'var(--text-secondary)', maxWidth: 520 }}>
            零第三方積木依賴的純自研視覺化程式引擎。支援多模組分頁、Git 風格分支管理、對外網路代理與獨立網域沙盒隔離執行。
          </p>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
            <button type="button" className="btn btn-primary" style={{ padding: '12px 24px', fontSize: 15 }} onClick={handleStart}>
              <Play size={16} strokeWidth={2} />
              開始
            </button>
            <a href="#plaza" className="btn" style={{ padding: '12px 22px', fontSize: 15 }}>
              <Compass size={16} strokeWidth={1.75} />
              探索廣場
            </a>
          </div>

          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 13, color: 'var(--text-secondary)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={15} strokeWidth={1.75} />
              sandbox.wusper.com 隔離執行
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Globe size={15} strokeWidth={1.75} />
              proxy.code.wusper.com 安全代理
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Zap size={15} strokeWidth={1.75} />
              D1 + R2 + KV 邊緣同步
            </span>
          </div>
        </div>

        <HeroBlockDemo />
      </section>

      {/* Public Project Plaza */}
      <section id="plaza">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 14,
            marginBottom: 20
          }}
        >
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: 24, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Layers size={22} strokeWidth={1.75} />
              公開作品廣場
            </h2>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>
              直接於隔離沙盒運行社群作品，或一鍵檢視積木與 Fork。
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', width: 220 }}>
              <Search
                size={15}
                strokeWidth={1.75}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }}
              />
              <input
                className="input"
                style={{ paddingLeft: 34, borderRadius: 9999 }}
                placeholder="搜尋作品..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <button type="button" className={`btn btn-sm ${sort === 'latest' ? 'btn-primary' : ''}`} onClick={() => setSort('latest')}>
              最新
            </button>
            <button type="button" className={`btn btn-sm ${sort === 'popular' ? 'btn-primary' : ''}`} onClick={() => setSort('popular')}>
              <Flame size={14} strokeWidth={1.75} />
              最熱門
            </button>
            <button type="button" className={`btn btn-sm ${sort === 'runs' ? 'btn-primary' : ''}`} onClick={() => setSort('runs')}>
              <Play size={14} strokeWidth={1.75} />
              執行最多
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
          {TAGS.map((t) => (
            <button
              key={t}
              type="button"
              className={`btn btn-sm ${tag === t ? 'btn-primary' : ''}`}
              onClick={() => setTag(t)}
            >
              {t}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: 18
          }}
        >
          {filtered.map((p) => (
            <article key={p.id} className="card card-interactive" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                className="pegboard-grid"
                style={{
                  height: 128,
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  padding: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <span className="pill" style={{ alignSelf: 'flex-start' }}>
                  @{p.author_username}
                </span>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                  /{p.slug}/{p.default_branch}
                </div>
              </div>

              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 650 }}>{p.name}</h3>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: 'var(--text-secondary)' }}>{p.description}</p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: 6 }}>
                <div style={{ display: 'flex', gap: 12, fontSize: 12, color: 'var(--text-secondary)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Eye size={13} strokeWidth={1.75} />
                    {p.views_count}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Play size={13} strokeWidth={1.75} />
                    {p.runs_count}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <Link to={`/@${p.author_username}/${p.slug}`} className="btn btn-sm btn-primary">
                    <Play size={13} strokeWidth={2} />
                    執行
                  </Link>
                  <Link to={`/@${p.author_username}/${p.slug}/${p.default_branch}/edit`} className="btn btn-sm">
                    <Code2 size={13} strokeWidth={1.75} />
                    檢視積木
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <GuestModal
        open={guestModalOpen}
        onClose={() => setGuestModalOpen(false)}
        onContinueGuest={() => {
          setGuestModalOpen(false);
          navigate('/workbench');
        }}
        onGoLogin={() => {
          setGuestModalOpen(false);
          navigate('/auth/login');
        }}
      />
    </main>
  );
}
