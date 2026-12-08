import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Code2, Compass, Eye, Flame, Layers, Play, Search } from 'lucide-react';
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
    name: '即時狀態面板',
    slug: 'status-panel',
    description: '透過網路請求積木快速打造極簡即時狀態看板。',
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
    name: '互動計數器',
    slug: 'interactive-counter',
    description: '使用事件與按鈕積木建立流暢的即時互動介面。',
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
    description: '以迴圈積木即時繪製極簡黑白幾何動態。',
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
  const [nextCursor, setNextCursor] = useState<number | null>(null);

  useEffect(() => {
    api
      .plaza(sort, query)
      .then((res) => {
        if (res.projects && res.projects.length > 0) {
          setProjects(res.projects);
          setNextCursor(res.nextCursor ?? null);
        } else if (!query) {
          setProjects(SAMPLE_PLAZA);
          setNextCursor(null);
        } else {
          setProjects([]);
          setNextCursor(null);
        }
      })
      .catch(() => setProjects(SAMPLE_PLAZA));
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
    if (user) navigate('/workbench');
    else setGuestModalOpen(true);
  };

  return (
    <main style={{ maxWidth: 1160, margin: '0 auto', padding: '56px 20px 80px' }}>
      {/* Clean Minimal Hero */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 44,
          alignItems: 'center',
          marginBottom: 80
        }}
      >
        <div>
          <h1
            style={{
              margin: '0 0 16px',
              fontSize: 'clamp(34px, 5vw, 50px)',
              lineHeight: 1.15,
              letterSpacing: '-0.03em',
              fontWeight: 750
            }}
          >
            拼接積木，
            <br />
            即刻創造網頁應用。
          </h1>

          <p style={{ margin: '0 0 28px', fontSize: 16, lineHeight: 1.7, color: 'var(--text-secondary)', maxWidth: 440 }}>
            極簡直覺的視覺化程式設計工作台，即時預覽、輕鬆分享。
          </p>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" style={{ padding: '12px 26px', fontSize: 15 }} onClick={handleStart}>
              <Play size={16} strokeWidth={2} />
              開始
            </button>
            <a href="#plaza" className="btn" style={{ padding: '12px 22px', fontSize: 15 }}>
              <Compass size={16} strokeWidth={1.75} />
              探索廣場
            </a>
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
            marginBottom: 18
          }}
        >
          <h2 style={{ margin: 0, fontSize: 22, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Layers size={20} strokeWidth={1.75} />
            作品廣場
          </h2>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', width: 200 }}>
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
              熱門
            </button>
            <button type="button" className={`btn btn-sm ${sort === 'runs' ? 'btn-primary' : ''}`} onClick={() => setSort('runs')}>
              <Play size={14} strokeWidth={1.75} />
              最多執行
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
                  height: 112,
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  padding: 12,
                  display: 'flex',
                  alignItems: 'flex-start'
                }}
              >
                <span className="pill">@{p.author_username}</span>
              </div>

              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 650 }}>{p.name}</h3>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: 'var(--text-secondary)' }}>{p.description}</p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: 4 }}>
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
                    檢視
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>

        {nextCursor !== null && (
          <div style={{ textAlign: 'center', marginTop: 28 }}>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                const more = await api.plaza(sort, query, nextCursor);
                setProjects((prev) => [...prev, ...(more.projects || [])]);
                setNextCursor(more.nextCursor ?? null);
              }}
            >
              載入更多作品
            </button>
          </div>
        )}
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
