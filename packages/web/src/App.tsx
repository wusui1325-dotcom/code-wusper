import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { UserProfile, api } from './lib/api';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { AuthPage } from './pages/AuthPage';
import { WorkbenchPage } from './pages/WorkbenchPage';
import { EditorPage } from './pages/EditorPage';
import { PublicProjectPage } from './pages/PublicProjectPage';
import { SettingsPage } from './pages/SettingsPage';
import { DocsPage } from './pages/DocsPage';
import { ExtensionsPage } from './pages/ExtensionsPage';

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
      <Routes>
        <Route path="/" element={<HomePage user={user} />} />
        <Route path="/auth/login" element={<AuthPage onAuthSuccess={setUser} />} />
        <Route path="/auth/register" element={<AuthPage onAuthSuccess={setUser} />} />
        <Route path="/auth/oauth-setup" element={<AuthPage onAuthSuccess={setUser} />} />
        <Route path="/workbench" element={<WorkbenchPage user={user} />} />
        <Route path="/settings" element={<SettingsPage user={user} />} />
        <Route path="/docs" element={<DocsPage />} />
        <Route path="/extensions" element={<ExtensionsPage />} />
        <Route path="/:username/:project/:branch/edit" element={<EditorPage user={user} />} />
        <Route path="/:project/:branch/edit" element={<EditorPage user={user} />} />
        <Route path="/:username/:project" element={<PublicProjectPage />} />
      </Routes>
    </BrowserRouter>
  );
}
