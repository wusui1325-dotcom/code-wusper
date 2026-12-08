import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { UserProfile, api } from './lib/api';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';

const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const WorkbenchPage = lazy(() => import('./pages/WorkbenchPage').then((m) => ({ default: m.WorkbenchPage })));
const EditorPage = lazy(() => import('./pages/EditorPage').then((m) => ({ default: m.EditorPage })));
const PublicProjectPage = lazy(() => import('./pages/PublicProjectPage').then((m) => ({ default: m.PublicProjectPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const DocsPage = lazy(() => import('./pages/DocsPage').then((m) => ({ default: m.DocsPage })));
const ExtensionsPage = lazy(() => import('./pages/ExtensionsPage').then((m) => ({ default: m.ExtensionsPage })));
const MediaPage = lazy(() => import('./pages/MediaPage').then((m) => ({ default: m.MediaPage })));

function PageLoader() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh', color: 'var(--text-secondary)', fontSize: 13 }}>
      載入中...
    </div>
  );
}

export function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [dark, setDark] = useState(() => localStorage.getItem('wusper_theme') === 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    localStorage.setItem('wusper_theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    api
      .me()
      .then((res) => setUser(res.authenticated ? res.user : null))
      .catch(() => setUser(null));
  }, []);

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setUser(null);
  };

  return (
    <BrowserRouter>
      <Navbar
        user={user}
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
        onLogout={handleLogout}
      />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<HomePage user={user} />} />
          <Route path="/auth/login" element={<AuthPage onAuthSuccess={setUser} />} />
          <Route path="/auth/register" element={<AuthPage onAuthSuccess={setUser} />} />
          <Route path="/auth/oauth-setup" element={<AuthPage onAuthSuccess={setUser} />} />
          <Route path="/workbench" element={<WorkbenchPage user={user} />} />
          <Route path="/settings" element={<SettingsPage user={user} />} />
          <Route path="/docs" element={<DocsPage />} />
          <Route path="/extensions" element={<ExtensionsPage />} />
          <Route path="/media" element={<MediaPage />} />
          <Route path="/:username/:project/:branch/edit" element={<EditorPage user={user} />} />
          <Route path="/:project/:branch/edit" element={<EditorPage user={user} />} />
          <Route path="/:username/:project" element={<PublicProjectPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
