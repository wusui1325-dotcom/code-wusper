import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Blocks,
  BookOpen,
  Compass,
  FolderKanban,
  Image as ImageIcon,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Puzzle,
  Sun,
  User,
  X
} from 'lucide-react';
import { UserProfile } from '../lib/api';

interface NavbarProps {
  user: UserProfile | null;
  dark: boolean;
  onToggleDark: () => void;
  onLogout: () => void;
}

export function Navbar({ user, dark, onToggleDark, onLogout }: NavbarProps) {
  const location = useLocation();
  const [bannerDismissed, setBannerDismissed] = useState(false);

  return (
    <>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          background: 'var(--bg-glass)',
          borderBottom: '1px solid var(--border)'
        }}
      >
        <div
          style={{
            maxWidth: 1240,
            margin: '0 auto',
            padding: '0 20px',
            height: 62,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16
          }}
        >
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, letterSpacing: '-0.02em' }}>
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                background: 'var(--accent)',
                color: 'var(--accent-fg)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Blocks size={18} strokeWidth={1.75} />
            </span>
            <span style={{ fontSize: 16 }}>code.wusper.com</span>
          </Link>

          <nav className="hide-mobile" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Link to="/#plaza" className="btn btn-ghost btn-sm">
              <Compass size={16} strokeWidth={1.75} />
              廣場
            </Link>
            <Link to="/workbench" className={`btn btn-ghost btn-sm ${location.pathname === '/workbench' ? 'pill' : ''}`}>
              <FolderKanban size={16} strokeWidth={1.75} />
              工作台
            </Link>
            <Link to="/docs" className="btn btn-ghost btn-sm">
              <BookOpen size={16} strokeWidth={1.75} />
              文件 / 教學
            </Link>
            <Link to="/extensions" className="btn btn-ghost btn-sm">
              <Puzzle size={16} strokeWidth={1.75} />
              擴充市場
            </Link>
            <Link to="/media" className="btn btn-ghost btn-sm">
              <ImageIcon size={16} strokeWidth={1.75} />
              媒體創作
            </Link>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn btn-icon btn-ghost"
              onClick={onToggleDark}
              aria-label="切換深淺主題"
              title="切換夜間 / 日間模式"
            >
              {dark ? <Sun size={17} strokeWidth={1.75} /> : <Moon size={17} strokeWidth={1.75} />}
            </button>

            {user ? (
              <>
                <Link to="/settings" className="btn btn-sm" title="帳號設定">
                  <User size={15} strokeWidth={1.75} />
                  @{user.username}
                </Link>
                <button type="button" className="btn btn-icon btn-ghost" onClick={onLogout} title="登出">
                  <LogOut size={16} strokeWidth={1.75} />
                </button>
              </>
            ) : (
              <Link to="/auth/login" className="btn btn-primary btn-sm">
                <LogIn size={15} strokeWidth={1.75} />
                登入 / 註冊
              </Link>
            )}
          </div>
        </div>
      </header>

      {!bannerDismissed && (
        <div
          className="mobile-banner"
          style={{
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border)',
            padding: '10px 16px',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            fontSize: 12,
            color: 'var(--text-secondary)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Monitor size={15} strokeWidth={1.75} style={{ flexShrink: 0, color: 'var(--text-primary)' }} />
            <span>偵測到行動裝置環境，建議使用桌面或平板以獲得最佳編輯體驗</span>
          </div>
          <button
            type="button"
            className="btn btn-icon btn-ghost"
            style={{ width: 26, height: 26, padding: 4 }}
            onClick={() => setBannerDismissed(true)}
            aria-label="關閉提示"
          >
            <X size={14} strokeWidth={1.75} />
          </button>
        </div>
      )}
    </>
  );
}
