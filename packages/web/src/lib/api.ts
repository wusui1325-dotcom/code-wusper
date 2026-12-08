// API client for code.wusper.com Worker backend
import { ProjectAst } from './engine';

export interface UserProfile {
  id: string;
  username: string;
  avatar_url?: string | null;
}

export interface CloudProject {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string;
  is_public: number;
  default_branch: string;
  views_count: number;
  runs_count: number;
  forks_count: number;
  created_at: number;
  updated_at: number;
  branch_names?: string[];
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
  health: () => request<{ ok: boolean; verifyEmail: string; checks: Record<string, boolean> }>('/api/health'),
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
  plaza: (sort = 'latest', q = '', cursor = 0) =>
    request<{ projects: PlazaProject[]; nextCursor: number | null }>(`/api/plaza?sort=${encodeURIComponent(sort)}&q=${encodeURIComponent(q)}&cursor=${cursor}`),

  // Cloud projects, branches, and R2 snapshots
  listProjects: () => request<{ projects: CloudProject[] }>('/api/projects'),
  createProject: (name: string, description = '', isPublic = false, initialAst?: ProjectAst) =>
    request<{ ok: boolean; id: string; slug: string; defaultBranch: string }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name, description, isPublic, initialAst })
    }),
  updateProject: (slug: string, patch: { name?: string; description?: string; isPublic?: boolean; defaultBranch?: string; tags?: string[] }) =>
    request<{ ok: boolean }>(`/api/projects/${encodeURIComponent(slug)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch)
    }),
  deleteProject: (slug: string) =>
    request<{ ok: boolean }>(`/api/projects/${encodeURIComponent(slug)}`, { method: 'DELETE' }),
  createBranch: (slug: string, name: string, fromBranch?: string) =>
    request<{ ok: boolean; name: string }>(`/api/projects/${encodeURIComponent(slug)}/branches`, {
      method: 'POST',
      body: JSON.stringify({ name, fromBranch })
    }),
  getSnapshot: (slug: string, branch: string) =>
    request<{ projectName: string; ast: ProjectAst | null }>(
      `/api/projects/${encodeURIComponent(slug)}/branches/${encodeURIComponent(branch)}/snapshot`
    ),
  publish: (payload: { slug: string; branch: string; title: string; compiledJs: string; releaseNote?: string; passcode?: string; cleanMode?: boolean }) =>
    request<{ ok: boolean; username: string; slug: string; branch: string; version: number; demoUrl: string; consoleUrl: string }>('/api/publish', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  unpublish: (slug: string, branch: string) =>
    request<{ ok: boolean }>(`/api/publish/${encodeURIComponent(slug)}/${encodeURIComponent(branch)}`, { method: 'DELETE' }),
  saveSnapshot: (slug: string, branch: string, ast: ProjectAst, message = 'Auto-save') =>
    request<{ ok: boolean; commitId: string; blockCount: number }>(
      `/api/projects/${encodeURIComponent(slug)}/branches/${encodeURIComponent(branch)}/snapshot`,
      { method: 'PUT', body: JSON.stringify({ ast, message }) }
    )
};
