// API client for code.wusper.com Worker backend

export interface UserProfile {
  id: string;
  username: string;
  avatar_url?: string | null;
}

export interface PlazaProject {
  id: string;
  name: string;
  slug: string;
  description: string;
  default_branch: string;
  tags_json: string;
  views_count: number;
  runs_count: number;
  forks_count: number;
  updated_at: number;
  author_username: string;
}

const API_BASE = import.meta.env.VITE_API_BASE || '';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  health: () => request<{ ok: boolean; checks: Record<string, boolean> }>('/api/health'),
  me: () => request<{ authenticated: boolean; user: UserProfile | null }>('/api/auth/me'),
  login: (identifier: string, password: string) =>
    request<{ ok: boolean; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password })
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  oauthComplete: (token: string, username: string) =>
    request<{ ok: boolean; user: UserProfile }>('/api/auth/oauth/complete', {
      method: 'POST',
      body: JSON.stringify({ token, username })
    }),
  registerStart: (username: string, turnstileToken?: string) =>
    request<{ token: string; username: string; verifyEmail: string; expiresIn: number }>('/api/auth/register/start', {
      method: 'POST',
      body: JSON.stringify({ username, turnstileToken })
    }),
  registerStatus: (token: string) =>
    request<{ username?: string; status: string; reason?: string | null; maskedEmail?: string }>(
      `/api/auth/register/status?token=${encodeURIComponent(token)}`
    ),
  registerComplete: (token: string, password: string) =>
    request<{ ok: boolean; user: UserProfile }>('/api/auth/register/complete', {
      method: 'POST',
      body: JSON.stringify({ token, password })
    }),
  plaza: (sort = 'latest', q = '') =>
    request<{ projects: PlazaProject[] }>(`/api/plaza?sort=${encodeURIComponent(sort)}&q=${encodeURIComponent(q)}`)
};
