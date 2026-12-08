import { Hono } from 'hono';
import { cors } from 'hono/cors';
import {
  PERSONAL_EMAIL_DOMAINS,
  cleanSubjectUsername,
  hasPassingSpfAndDkim,
  normalizeEmail
} from './email';
import {
  OAuthEnv,
  OAuthProfile,
  OAuthProvider,
  buildAuthorizeUrl,
  exchangeOAuthCode,
  generatePkce
} from './oauth';

export interface Env extends OAuthEnv {
  DB: D1Database;
  R2: R2Bucket;
  KV: KVNamespace;
  TURNSTILE_SECRET_KEY?: string;
}

const VERIFY_EMAIL_ADDRESS = 'code-verify@wusper.com';

const RESERVED_USERNAMES = new Set([
  'workbench',
  'auth',
  'api',
  'admin',
  'root',
  'system',
  'plaza',
  'docs',
  'extensions',
  'sandbox',
  'proxy',
  'wusper',
  'support',
  'help'
]);

const USERNAME_RE = /^[a-z0-9_-]{3,24}$/;
const SLUG_RE = /^[a-z0-9-]{2,48}$/;
const BRANCH_RE = /^[a-z0-9_-]{1,32}$/;

function randomHex(bytes = 24): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const saltHex = Array.from(salt, (b) => b.toString(16).padStart(2, '0')).join('');
  const hashHex = Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
  return `pbkdf2_sha256$100000$${saltHex}$${hashHex}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
  const iterations = Number(parts[1]);
  const salt = new Uint8Array(parts[2].match(/.{2}/g)!.map((h) => parseInt(h, 16)));
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const hashHex = Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
  return hashHex === parts[3];
}

function getCookie(req: Request, name: string): string | null {
  const cookie = req.headers.get('Cookie') || '';
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function sessionCookieHeader(token: string): string {
  return `wusper_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`;
}

async function issueSession(env: Env, userId: string, username: string): Promise<string> {
  const sessionToken = randomHex(32);
  await env.KV.put(`session:${sessionToken}`, JSON.stringify({ userId, username }), {
    expirationTtl: 60 * 60 * 24 * 30
  });
  return sessionToken;
}

async function getSessionUser(req: Request, env: Env) {
  const token =
    getCookie(req, 'wusper_session') || req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') || null;
  if (!token) return null;
  const raw = await env.KV.get(`session:${token}`);
  if (!raw) return null;
  const sess = JSON.parse(raw) as { userId: string; username: string };
  const user = await env.DB.prepare('SELECT id, username, avatar_url, created_at FROM users WHERE id = ?')
    .bind(sess.userId)
    .first<{ id: string; username: string; avatar_url: string | null; created_at: number }>();
  return user || null;
}

async function checkRateLimit(env: Env, key: string, limit: number): Promise<boolean> {
  const bucket = Math.floor(Date.now() / 60000);
  const fullKey = `rl:${key}:${bucket}`;
  const current = Number((await env.KV.get(fullKey)) || '0');
  if (current >= limit) return false;
  await env.KV.put(fullKey, String(current + 1), { expirationTtl: 120 });
  return true;
}

const app = new Hono<{ Bindings: Env }>();

// Global security headers middleware
app.use('/api/*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
});

app.use(
  '/api/*',
  cors({
    origin: (origin) => {
      if (!origin) return 'https://code.wusper.com';
      if (
        origin === 'https://code.wusper.com' ||
        origin === 'https://code-wusper.pages.dev' ||
        origin.endsWith('.code-wusper.pages.dev') ||
        origin.startsWith('http://localhost:')
      ) {
        return origin;
      }
      return 'https://code.wusper.com';
    },
    credentials: true
  })
);

// Rate-limit sensitive auth write endpoints (20 req/min per IP)
app.use('/api/auth/login', async (c, next) => {
  const ip = c.req.header('CF-Connecting-IP') || 'unknown';
  if (!(await checkRateLimit(c.env, `auth_login:${ip}`, 20))) {
    return c.json({ error: 'RATE_LIMITED', message: '請求過於頻繁，請稍後再試' }, 429);
  }
  await next();
});
app.use('/api/auth/register/start', async (c, next) => {
  const ip = c.req.header('CF-Connecting-IP') || 'unknown';
  if (!(await checkRateLimit(c.env, `auth_reg:${ip}`, 15))) {
    return c.json({ error: 'RATE_LIMITED', message: '請求過於頻繁，請稍後再試' }, 429);
  }
  await next();
});

// Health check verifying D1, KV, R2, OAuth, and Turnstile readiness
app.get('/api/health', async (c) => {
  const checks: Record<string, boolean> = {
    d1: false,
    kv: false,
    r2: false,
    oauthGoogle: Boolean(c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET),
    oauthX: Boolean(c.env.X_CLIENT_ID && c.env.X_CLIENT_SECRET),
    oauthMicrosoft: Boolean(c.env.MICROSOFT_CLIENT_ID && c.env.MICROSOFT_CLIENT_SECRET),
    turnstile: Boolean(c.env.TURNSTILE_SECRET_KEY)
  };
  try {
    const row = await c.env.DB.prepare('SELECT 1 as ok').first();
    checks.d1 = Boolean(row);
  } catch {}
  try {
    await c.env.KV.get('health:ping');
    checks.kv = true;
  } catch {}
  try {
    await c.env.R2.list({ limit: 1 });
    checks.r2 = true;
  } catch {}
  return c.json({
    ok: checks.d1 && checks.kv && checks.r2,
    service: 'code.wusper.com-api',
    version: '0.3.0',
    verifyEmail: VERIFY_EMAIL_ADDRESS,
    checks,
    ts: Date.now()
  });
});

// Current authenticated user
app.get('/api/auth/me', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ authenticated: false, user: null });
  return c.json({ authenticated: true, user });
});


// Linked OAuth providers for account settings
app.get('/api/auth/connections', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const res = await c.env.DB.prepare('SELECT provider, created_at FROM oauth_accounts WHERE user_id = ?')
    .bind(user.id)
    .all();
  const pwRow = await c.env.DB.prepare('SELECT password_hash IS NOT NULL as has_password FROM users WHERE id = ?')
    .bind(user.id)
    .first<{ has_password: number }>();
  return c.json({
    connections: res.results || [],
    hasPassword: Boolean(pwRow?.has_password)
  });
});

// Unbind an OAuth provider from the current account (guards against lockout)
app.delete('/api/auth/connections/:provider', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const provider = c.req.param('provider') as OAuthProvider;
  if (!['google', 'x', 'microsoft'].includes(provider)) {
    return c.json({ error: 'UNSUPPORTED_PROVIDER' }, 400);
  }

  const pwRow = await c.env.DB.prepare('SELECT password_hash IS NOT NULL as has_password FROM users WHERE id = ?')
    .bind(user.id)
    .first<{ has_password: number }>();
  const countRow = await c.env.DB.prepare('SELECT COUNT(*) as cnt FROM oauth_accounts WHERE user_id = ?')
    .bind(user.id)
    .first<{ cnt: number }>();

  const hasPassword = Boolean(pwRow?.has_password);
  const oauthCount = Number(countRow?.cnt || 0);
  if (!hasPassword && oauthCount <= 1) {
    return c.json(
      { error: 'LAST_AUTH_METHOD', message: '無法解除唯一的登入方式，請先綁定其他帳號。' },
      400
    );
  }

  await c.env.DB.prepare('DELETE FROM oauth_accounts WHERE user_id = ? AND provider = ?')
    .bind(user.id, provider)
    .run();
  return c.json({ ok: true, provider });
});

// OAuth 2.0 + PKCE Start (Google, X, Microsoft) — supports both login and ?intent=link
app.get('/api/auth/:provider', async (c) => {
  const provider = c.req.param('provider') as OAuthProvider;
  if (!['google', 'x', 'microsoft'].includes(provider)) {
    return c.json({ error: 'UNSUPPORTED_PROVIDER' }, 404);
  }
  const intent = c.req.query('intent') === 'link' ? 'link' : 'login';
  let linkUserId: string | undefined;

  if (intent === 'link') {
    const currentUser = await getSessionUser(c.req.raw, c.env);
    if (!currentUser) {
      return c.redirect('https://code.wusper.com/auth/login?error=login_required_to_link');
    }
    linkUserId = currentUser.id;
  }

  const state = randomHex(20);
  const { verifier, challenge } = await generatePkce();
  const authUrl = buildAuthorizeUrl(provider, c.env, state, challenge);
  if (!authUrl) {
    const dest = intent === 'link' ? 'settings' : 'auth/login';
    return c.redirect(`https://code.wusper.com/${dest}?error=${provider}_not_configured`);
  }
  await c.env.KV.put(
    `oauth:state:${state}`,
    JSON.stringify({ provider, verifier, intent, linkUserId }),
    { expirationTtl: 600 }
  );
  return c.redirect(authUrl);
});

// OAuth 2.0 + PKCE Callback
app.get('/api/auth/:provider/callback', async (c) => {
  const provider = c.req.param('provider') as OAuthProvider;
  if (!['google', 'x', 'microsoft'].includes(provider)) {
    return c.redirect('https://code.wusper.com/auth/login?error=invalid_provider');
  }
  const code = c.req.query('code');
  const state = c.req.query('state');
  const errParam = c.req.query('error');
  if (errParam || !code || !state) {
    return c.redirect(`https://code.wusper.com/auth/login?error=${encodeURIComponent(errParam || 'missing_code')}`);
  }

  const rawState = await c.env.KV.get(`oauth:state:${state}`);
  if (!rawState) {
    return c.redirect('https://code.wusper.com/auth/login?error=state_expired');
  }
  await c.env.KV.delete(`oauth:state:${state}`);
  const saved = JSON.parse(rawState) as {
    provider: OAuthProvider;
    verifier: string;
    intent?: 'login' | 'link';
    linkUserId?: string;
  };
  const isLink = saved.intent === 'link' && Boolean(saved.linkUserId);
  const errorBase = isLink ? 'https://code.wusper.com/settings' : 'https://code.wusper.com/auth/login';

  if (saved.provider !== provider) {
    return c.redirect(`${errorBase}?error=state_mismatch`);
  }

  let profile: OAuthProfile;
  try {
    profile = await exchangeOAuthCode(provider, code, saved.verifier, c.env);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'oauth_exchange_failed';
    return c.redirect(`${errorBase}?error=${encodeURIComponent(msg)}`);
  }

  // Link flow: attach OAuth identity to the currently authenticated user instead of creating a new account
  if (isLink && saved.linkUserId) {
    const currentUser = await getSessionUser(c.req.raw, c.env);
    if (!currentUser || currentUser.id !== saved.linkUserId) {
      return c.redirect('https://code.wusper.com/settings?error=session_mismatch');
    }

    const existingOwner = await c.env.DB.prepare(
      'SELECT user_id FROM oauth_accounts WHERE provider = ? AND provider_account_id = ?'
    )
      .bind(provider, profile.providerAccountId)
      .first<{ user_id: string }>();

    if (existingOwner) {
      if (existingOwner.user_id === currentUser.id) {
        return c.redirect(`https://code.wusper.com/settings?linked=${provider}&status=already_linked`);
      }
      return c.redirect('https://code.wusper.com/settings?error=oauth_already_bound_other');
    }

    const existingSameProvider = await c.env.DB.prepare(
      'SELECT id FROM oauth_accounts WHERE user_id = ? AND provider = ?'
    )
      .bind(currentUser.id, provider)
      .first<{ id: string }>();

    if (existingSameProvider) {
      return c.redirect('https://code.wusper.com/settings?error=provider_already_bound');
    }

    const oauthId = `oa_${randomHex(12)}`;
    const now = Date.now();
    await c.env.DB.prepare(
      'INSERT INTO oauth_accounts (id, user_id, provider, provider_account_id, created_at) VALUES (?, ?, ?, ?, ?)'
    )
      .bind(oauthId, currentUser.id, provider, profile.providerAccountId, now)
      .run();

    if (!currentUser.avatar_url && profile.avatarUrl) {
      await c.env.DB.prepare('UPDATE users SET avatar_url = ?, updated_at = ? WHERE id = ?')
        .bind(profile.avatarUrl, now, currentUser.id)
        .run();
    }

    return c.redirect(`https://code.wusper.com/settings?linked=${provider}`);
  }

  const linked = await c.env.DB.prepare(
    `SELECT u.id, u.username FROM oauth_accounts oa JOIN users u ON oa.user_id = u.id
     WHERE oa.provider = ? AND oa.provider_account_id = ?`
  )
    .bind(provider, profile.providerAccountId)
    .first<{ id: string; username: string }>();

  if (linked) {
    const sessionToken = await issueSession(c.env, linked.id, linked.username);
    c.header('Set-Cookie', sessionCookieHeader(sessionToken));
    return c.redirect('https://code.wusper.com/workbench');
  }

  const pendingToken = randomHex(24);
  await c.env.KV.put(`oauth:pending:${pendingToken}`, JSON.stringify(profile), { expirationTtl: 900 });
  return c.redirect(
    `https://code.wusper.com/auth/oauth-setup?token=${pendingToken}&provider=${provider}&suggested=${encodeURIComponent(
      profile.suggestedUsername
    )}`
  );
});

// Complete first-time OAuth signup with unique username
app.post('/api/auth/oauth/complete', async (c) => {
  const body = await c.req.json<{ token?: string; username?: string }>().catch(() => ({}));
  const username = (body.username || '').trim().toLowerCase();
  if (!body.token || !USERNAME_RE.test(username) || RESERVED_USERNAMES.has(username)) {
    return c.json({ error: 'INVALID_USERNAME', message: '用戶名需為 3–24 字元且不可為系統保留字' }, 400);
  }

  const raw = await c.env.KV.get(`oauth:pending:${body.token}`);
  if (!raw) return c.json({ error: 'EXPIRED', message: 'OAuth 授權已過期，請重新登入' }, 410);
  const profile = JSON.parse(raw) as OAuthProfile;

  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(username).first();
  if (existing) {
    return c.json({ error: 'USERNAME_TAKEN', message: '此用戶名已被使用，請更換其他名稱' }, 409);
  }

  const userId = `usr_${randomHex(12)}`;
  const oauthId = `oa_${randomHex(12)}`;
  const now = Date.now();

  await c.env.DB.batch([
    c.env.DB.prepare(
      'INSERT INTO users (id, username, email_normalized, avatar_url, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(userId, username, null, profile.avatarUrl || null, now, now),
    c.env.DB.prepare(
      'INSERT INTO oauth_accounts (id, user_id, provider, provider_account_id, created_at) VALUES (?, ?, ?, ?, ?)'
    ).bind(oauthId, userId, profile.provider, profile.providerAccountId, now)
  ]);

  await c.env.KV.delete(`oauth:pending:${body.token}`);
  const sessionToken = await issueSession(c.env, userId, username);
  c.header('Set-Cookie', sessionCookieHeader(sessionToken));
  return c.json({ ok: true, user: { id: userId, username, avatar_url: profile.avatarUrl || null } });
});

// Step 1: Reverse Email Registration — Start
app.post('/api/auth/register/start', async (c) => {
  const body = await c.req.json<{ username?: string; turnstileToken?: string }>().catch(() => ({}));
  const username = (body.username || '').trim().toLowerCase();

  if (!USERNAME_RE.test(username)) {
    return c.json({ error: 'INVALID_USERNAME', message: '用戶名需為 3–24 字元，僅限小寫英文、數字、底線與連字號' }, 400);
  }
  if (RESERVED_USERNAMES.has(username)) {
    return c.json({ error: 'RESERVED_USERNAME', message: '此用戶名為系統保留字，請更換其他名稱' }, 400);
  }

  if (c.env.TURNSTILE_SECRET_KEY) {
    if (!body.turnstileToken) {
      return c.json({ error: 'TURNSTILE_REQUIRED', message: '請先完成人機驗證' }, 400);
    }
    const form = new URLSearchParams({
      secret: c.env.TURNSTILE_SECRET_KEY,
      response: body.turnstileToken
    });
    const tsRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form
    });
    const tsJson = (await tsRes.json()) as { success?: boolean };
    if (!tsJson.success) {
      return c.json({ error: 'TURNSTILE_FAILED', message: '人機驗證失敗，請重試' }, 400);
    }
  }

  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(username).first();
  if (existing) {
    return c.json({ error: 'USERNAME_TAKEN', message: '此用戶名已被註冊' }, 409);
  }

  const locked = await c.env.KV.get(`reg:lock:${username}`);
  if (locked) {
    return c.json({ error: 'USERNAME_LOCKED', message: '此用戶名目前正由他人驗證中，請稍後再試或更換名稱' }, 409);
  }

  const token = randomHex(24);
  const ttl = 900;
  await c.env.KV.put(
    `reg:session:${token}`,
    JSON.stringify({ username, status: 'WAITING_EMAIL', createdAt: Date.now() }),
    { expirationTtl: ttl }
  );
  await c.env.KV.put(`reg:lock:${username}`, token, { expirationTtl: ttl });

  return c.json({
    token,
    username,
    verifyEmail: VERIFY_EMAIL_ADDRESS,
    expiresIn: ttl
  });
});

// Step 3: Poll registration status
app.get('/api/auth/register/status', async (c) => {
  const token = c.req.query('token');
  if (!token) return c.json({ error: 'MISSING_TOKEN' }, 400);
  const raw = await c.env.KV.get(`reg:session:${token}`);
  if (!raw) return c.json({ status: 'EXPIRED', reason: 'SESSION_EXPIRED' });
  const data = JSON.parse(raw) as { username: string; status: string; reason?: string; email?: string };
  const maskedEmail = data.email ? data.email.replace(/(^[^@]{2})[^@]*(@.*$)/, '$1***$2') : undefined;
  return c.json({
    username: data.username,
    status: data.status,
    reason: data.reason || null,
    maskedEmail
  });
});

// Step 4: Complete registration by setting password
app.post('/api/auth/register/complete', async (c) => {
  const body = await c.req.json<{ token?: string; password?: string }>().catch(() => ({}));
  if (!body.token || !body.password || body.password.length < 8) {
    return c.json({ error: 'INVALID_INPUT', message: '密碼長度需至少 8 碼' }, 400);
  }
  const raw = await c.env.KV.get(`reg:session:${body.token}`);
  if (!raw) return c.json({ error: 'SESSION_EXPIRED', message: '驗證階段已過期，請重新註冊' }, 410);
  const sess = JSON.parse(raw) as { username: string; status: string; email?: string };
  if (sess.status !== 'VERIFIED' || !sess.email) {
    return c.json({ error: 'NOT_VERIFIED', message: '電郵尚未通過驗證' }, 403);
  }

  const userId = `usr_${randomHex(12)}`;
  const now = Date.now();
  const passwordHash = await hashPassword(body.password);

  try {
    await c.env.DB.prepare(
      'INSERT INTO users (id, username, email_normalized, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
      .bind(userId, sess.username, sess.email, passwordHash, now, now)
      .run();
  } catch {
    return c.json({ error: 'CONFLICT', message: '用戶名或信箱已被註冊' }, 409);
  }

  await c.env.KV.delete(`reg:session:${body.token}`);
  await c.env.KV.delete(`reg:lock:${sess.username}`);

  const sessionToken = await issueSession(c.env, userId, sess.username);
  c.header('Set-Cookie', sessionCookieHeader(sessionToken));
  return c.json({ ok: true, user: { id: userId, username: sess.username } });
});

// Password login
app.post('/api/auth/login', async (c) => {
  const body = await c.req.json<{ identifier?: string; password?: string }>().catch(() => ({}));
  const identifier = (body.identifier || '').trim().toLowerCase();
  if (!identifier || !body.password) {
    return c.json({ error: 'INVALID_CREDENTIALS', message: '請輸入帳號與密碼' }, 400);
  }

  const row = await c.env.DB.prepare(
    'SELECT id, username, password_hash, avatar_url FROM users WHERE username = ? OR email_normalized = ?'
  )
    .bind(identifier, identifier)
    .first<{ id: string; username: string; password_hash: string | null; avatar_url: string | null }>();

  if (!row || !row.password_hash || !(await verifyPassword(body.password, row.password_hash))) {
    return c.json({ error: 'INVALID_CREDENTIALS', message: '帳號或密碼錯誤' }, 401);
  }

  const sessionToken = await issueSession(c.env, row.id, row.username);
  c.header('Set-Cookie', sessionCookieHeader(sessionToken));
  return c.json({ ok: true, user: { id: row.id, username: row.username, avatar_url: row.avatar_url } });
});

app.post('/api/auth/logout', async (c) => {
  const token = getCookie(c.req.raw, 'wusper_session');
  if (token) await c.env.KV.delete(`session:${token}`);
  c.header('Set-Cookie', 'wusper_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
  return c.json({ ok: true });
});

// Public Plaza listing with cursor-based pagination
app.get('/api/plaza', async (c) => {
  const sort = c.req.query('sort') || 'latest';
  const q = (c.req.query('q') || '').trim();
  const cursor = Number(c.req.query('cursor') || '0');
  const limit = Math.min(30, Math.max(6, Number(c.req.query('limit') || '12')));
  const orderBy =
    sort === 'runs' ? 'p.runs_count DESC, p.updated_at DESC' : sort === 'popular' ? 'p.views_count DESC, p.updated_at DESC' : 'p.updated_at DESC';

  const sql = q
    ? `SELECT p.id, p.name, p.slug, p.description, p.default_branch, p.tags_json, p.views_count, p.runs_count, p.forks_count, p.updated_at, u.username as author_username, u.avatar_url as author_avatar
       FROM projects p JOIN users u ON p.owner_id = u.id
       WHERE p.is_public = 1 AND (p.name LIKE ? OR p.description LIKE ?)
       ORDER BY ${orderBy} LIMIT ? OFFSET ?`
    : `SELECT p.id, p.name, p.slug, p.description, p.default_branch, p.tags_json, p.views_count, p.runs_count, p.forks_count, p.updated_at, u.username as author_username, u.avatar_url as author_avatar
       FROM projects p JOIN users u ON p.owner_id = u.id
       WHERE p.is_public = 1
       ORDER BY ${orderBy} LIMIT ? OFFSET ?`;

  const stmt = q
    ? c.env.DB.prepare(sql).bind(`%${q}%`, `%${q}%`, limit + 1, cursor)
    : c.env.DB.prepare(sql).bind(limit + 1, cursor);
  const res = await stmt.all();
  const rows = res.results || [];
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  return c.json({ projects: page, nextCursor: hasMore ? cursor + limit : null });
});

// Public project detail + view counter
app.get('/api/public/:username/:slug', async (c) => {
  const username = c.req.param('username').replace(/^@/, '').toLowerCase();
  const slug = c.req.param('slug').toLowerCase();
  const prj = await c.env.DB.prepare(
    `SELECT p.*, u.username as author_username, u.avatar_url as author_avatar
     FROM projects p JOIN users u ON p.owner_id = u.id
     WHERE u.username = ? AND p.slug = ? AND p.is_public = 1`
  )
    .bind(username, slug)
    .first<Record<string, unknown>>();
  if (!prj) return c.json({ error: 'NOT_FOUND' }, 404);

  await c.env.DB.prepare('UPDATE projects SET views_count = views_count + 1 WHERE id = ?').bind(prj.id).run();

  const branch = await c.env.DB.prepare(
    'SELECT b.name, c.r2_snapshot_key FROM branches b LEFT JOIN commits c ON b.head_commit_id = c.id WHERE b.project_id = ? AND b.name = ?'
  )
    .bind(prj.id, prj.default_branch)
    .first<{ name: string; r2_snapshot_key: string | null }>();

  let ast = null;
  if (branch?.r2_snapshot_key) {
    const obj = await c.env.R2.get(branch.r2_snapshot_key);
    if (obj) ast = await obj.json();
  }
  return c.json({ project: prj, ast });
});

app.post('/api/public/:username/:slug/run', async (c) => {
  const username = c.req.param('username').replace(/^@/, '').toLowerCase();
  const slug = c.req.param('slug').toLowerCase();
  await c.env.DB.prepare(
    `UPDATE projects SET runs_count = runs_count + 1
     WHERE slug = ? AND is_public = 1 AND owner_id = (SELECT id FROM users WHERE username = ?)`
  )
    .bind(slug, username)
    .run();
  return c.json({ ok: true });
});


app.post('/api/public/:username/:slug/fork', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const username = c.req.param('username').replace(/^@/, '').toLowerCase();
  const slug = c.req.param('slug').toLowerCase();

  const src = await c.env.DB.prepare(
    `SELECT p.*, b.head_commit_id, cm.r2_snapshot_key
     FROM projects p
     JOIN users u ON p.owner_id = u.id
     LEFT JOIN branches b ON b.project_id = p.id AND b.name = p.default_branch
     LEFT JOIN commits cm ON b.head_commit_id = cm.id
     WHERE u.username = ? AND p.slug = ? AND p.is_public = 1`
  )
    .bind(username, slug)
    .first<{ id: string; name: string; description: string; r2_snapshot_key: string | null }>();

  if (!src) return c.json({ error: 'NOT_FOUND' }, 404);

  const projectId = `prj_${randomHex(10)}`;
  const branchId = `br_${randomHex(10)}`;
  const commitId = `cmt_${randomHex(10)}`;
  const now = Date.now();
  const newSlug = `${slug}-fork-${randomHex(2)}`;
  const r2Key = `projects/${projectId}/snapshots/${commitId}.json`;

  let astText = JSON.stringify({ schemaVersion: '1.0.0', modules: [{ id: 'mod_main', name: 'main', nodes: {} }] });
  if (src.r2_snapshot_key) {
    const obj = await c.env.R2.get(src.r2_snapshot_key);
    if (obj) astText = await obj.text();
  }
  await c.env.R2.put(r2Key, astText, { httpMetadata: { contentType: 'application/json' } });

  await c.env.DB.batch([
    c.env.DB.prepare(
      'INSERT INTO projects (id, owner_id, name, slug, description, is_public, default_branch, forked_from_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?)'
    ).bind(projectId, user.id, `${src.name} (Fork)`, newSlug, src.description || '', 'main', src.id, now, now),
    c.env.DB.prepare(
      'INSERT INTO commits (id, project_id, branch_name, r2_snapshot_key, message, block_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(commitId, projectId, 'main', r2Key, `Forked from @${username}/${slug}`, 0, now),
    c.env.DB.prepare(
      'INSERT INTO branches (id, project_id, name, head_commit_id, updated_at) VALUES (?, ?, ?, ?, ?)'
    ).bind(branchId, projectId, 'main', commitId, now),
    c.env.DB.prepare('UPDATE projects SET forks_count = forks_count + 1 WHERE id = ?').bind(src.id)
  ]);

  return c.json({ ok: true, id: projectId, slug: newSlug, defaultBranch: 'main' }, 201);
});

// Authenticated Workbench Projects CRUD
app.get('/api/projects', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const res = await c.env.DB.prepare('SELECT * FROM projects WHERE owner_id = ? ORDER BY updated_at DESC')
    .bind(user.id)
    .all<Record<string, unknown>>();
  const projects = res.results || [];
  const enriched = await Promise.all(
    projects.map(async (p) => {
      const br = await c.env.DB.prepare('SELECT name FROM branches WHERE project_id = ? ORDER BY name ASC')
        .bind(p.id)
        .all<{ name: string }>();
      return { ...p, branch_names: (br.results || []).map((b) => b.name) };
    })
  );
  return c.json({ projects: enriched });
});

app.post('/api/projects', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const body = await c.req
    .json<{ name?: string; description?: string; isPublic?: boolean; initialAst?: unknown }>()
    .catch(() => ({}));
  const name = (body.name || '').trim();
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '');
  if (!name || !SLUG_RE.test(slug)) {
    return c.json({ error: 'INVALID_NAME', message: '專案名稱需包含至少 2 個英數字元' }, 400);
  }

  const projectId = `prj_${randomHex(10)}`;
  const branchId = `br_${randomHex(10)}`;
  const commitId = `cmt_${randomHex(10)}`;
  const now = Date.now();
  const r2Key = `projects/${projectId}/snapshots/${commitId}.json`;

  const initialAst = body.initialAst || {
    schemaVersion: '1.0.0',
    modules: [
      {
        id: 'mod_main',
        name: 'main',
        nodes: {
          blk_1: { id: 'blk_1', type: 'event.on_start', pos: { x: 72, y: 56 }, next: 'blk_2' },
          blk_2: {
            id: 'blk_2',
            type: 'ui.print',
            pos: { x: 72, y: 128 },
            inputs: { text: { kind: 'literal', value: `歡迎使用 ${name}（雲端同步已啟用）` } },
            next: null
          }
        }
      }
    ]
  };

  await c.env.R2.put(r2Key, JSON.stringify(initialAst), {
    httpMetadata: { contentType: 'application/json' }
  });

  try {
    await c.env.DB.batch([
      c.env.DB.prepare(
        'INSERT INTO projects (id, owner_id, name, slug, description, is_public, default_branch, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(projectId, user.id, name, slug, body.description || '', body.isPublic ? 1 : 0, 'main', now, now),
      c.env.DB.prepare(
        'INSERT INTO commits (id, project_id, branch_name, r2_snapshot_key, message, block_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).bind(commitId, projectId, 'main', r2Key, 'Initial commit', 2, now),
      c.env.DB.prepare(
        'INSERT INTO branches (id, project_id, name, head_commit_id, updated_at) VALUES (?, ?, ?, ?, ?)'
      ).bind(branchId, projectId, 'main', commitId, now)
    ]);
  } catch {
    return c.json({ error: 'SLUG_EXISTS', message: '你已有相同名稱的專案' }, 409);
  }

  return c.json({ ok: true, id: projectId, slug, defaultBranch: 'main' }, 201);
});

// Project detail, update, delete
app.get('/api/projects/:slug', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const slug = c.req.param('slug').toLowerCase();
  const project = await c.env.DB.prepare('SELECT * FROM projects WHERE owner_id = ? AND slug = ?')
    .bind(user.id, slug)
    .first<Record<string, unknown>>();
  if (!project) return c.json({ error: 'NOT_FOUND' }, 404);
  const branches = await c.env.DB.prepare('SELECT * FROM branches WHERE project_id = ? ORDER BY name ASC')
    .bind(project.id)
    .all();
  return c.json({ project, branches: branches.results || [] });
});

app.patch('/api/projects/:slug', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const slug = c.req.param('slug').toLowerCase();
  const project = await c.env.DB.prepare('SELECT * FROM projects WHERE owner_id = ? AND slug = ?')
    .bind(user.id, slug)
    .first<{ id: string; name: string; description: string; is_public: number; default_branch: string; tags_json: string }>();
  if (!project) return c.json({ error: 'NOT_FOUND' }, 404);

  const body = await c.req
    .json<{ name?: string; description?: string; isPublic?: boolean; defaultBranch?: string; tags?: string[] }>()
    .catch(() => ({}));
  const nextName = body.name?.trim() || project.name;
  const nextDesc = body.description !== undefined ? body.description : project.description;
  const nextPub = body.isPublic !== undefined ? (body.isPublic ? 1 : 0) : project.is_public;
  const nextDef = body.defaultBranch || project.default_branch;
  const nextTags = Array.isArray(body.tags) ? JSON.stringify(body.tags.slice(0, 5)) : project.tags_json;

  await c.env.DB.prepare(
    'UPDATE projects SET name = ?, description = ?, is_public = ?, default_branch = ?, tags_json = ?, updated_at = ? WHERE id = ?'
  )
    .bind(nextName, nextDesc, nextPub, nextDef, nextTags, Date.now(), project.id)
    .run();
  return c.json({ ok: true });
});

app.delete('/api/projects/:slug', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const slug = c.req.param('slug').toLowerCase();
  const project = await c.env.DB.prepare('SELECT id FROM projects WHERE owner_id = ? AND slug = ?')
    .bind(user.id, slug)
    .first<{ id: string }>();
  if (!project) return c.json({ error: 'NOT_FOUND' }, 404);

  // Purge R2 objects under projects/<id>/
  const listed = await c.env.R2.list({ prefix: `projects/${project.id}/` });
  if (listed.objects.length > 0) {
    await c.env.R2.delete(listed.objects.map((o) => o.key));
  }
  await c.env.DB.prepare('DELETE FROM projects WHERE id = ?').bind(project.id).run();
  return c.json({ ok: true });
});

// Branch creation
app.post('/api/projects/:slug/branches', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const slug = c.req.param('slug').toLowerCase();
  const project = await c.env.DB.prepare('SELECT id, default_branch FROM projects WHERE owner_id = ? AND slug = ?')
    .bind(user.id, slug)
    .first<{ id: string; default_branch: string }>();
  if (!project) return c.json({ error: 'NOT_FOUND' }, 404);

  const body = await c.req.json<{ name?: string; fromBranch?: string }>().catch(() => ({}));
  const name = (body.name || '').trim().toLowerCase();
  if (!BRANCH_RE.test(name)) return c.json({ error: 'INVALID_BRANCH_NAME' }, 400);

  const source = await c.env.DB.prepare('SELECT head_commit_id FROM branches WHERE project_id = ? AND name = ?')
    .bind(project.id, body.fromBranch || project.default_branch)
    .first<{ head_commit_id: string | null }>();

  const branchId = `br_${randomHex(10)}`;
  try {
    await c.env.DB.prepare(
      'INSERT INTO branches (id, project_id, name, head_commit_id, updated_at) VALUES (?, ?, ?, ?, ?)'
    )
      .bind(branchId, project.id, name, source?.head_commit_id || null, Date.now())
      .run();
  } catch {
    return c.json({ error: 'BRANCH_EXISTS', message: '分支名稱已存在' }, 409);
  }
  return c.json({ ok: true, name }, 201);
});


app.post('/api/projects/:slug/branches/:branch/merge', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const slug = c.req.param('slug').toLowerCase();
  const srcBranch = c.req.param('branch').toLowerCase();
  const project = await c.env.DB.prepare('SELECT id, default_branch FROM projects WHERE owner_id = ? AND slug = ?')
    .bind(user.id, slug)
    .first<{ id: string; default_branch: string }>();
  if (!project) return c.json({ error: 'NOT_FOUND' }, 404);
  if (srcBranch === project.default_branch) return c.json({ error: 'SAME_BRANCH' }, 400);

  const src = await c.env.DB.prepare('SELECT head_commit_id FROM branches WHERE project_id = ? AND name = ?')
    .bind(project.id, srcBranch)
    .first<{ head_commit_id: string | null }>();
  if (!src?.head_commit_id) return c.json({ error: 'EMPTY_BRANCH' }, 400);

  await c.env.DB.prepare('UPDATE branches SET head_commit_id = ?, updated_at = ? WHERE project_id = ? AND name = ?')
    .bind(src.head_commit_id, Date.now(), project.id, project.default_branch)
    .run();
  return c.json({ ok: true, mergedInto: project.default_branch });
});

app.delete('/api/projects/:slug/branches/:branch', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const slug = c.req.param('slug').toLowerCase();
  const branchName = c.req.param('branch').toLowerCase();
  const project = await c.env.DB.prepare('SELECT id, default_branch FROM projects WHERE owner_id = ? AND slug = ?')
    .bind(user.id, slug)
    .first<{ id: string; default_branch: string }>();
  if (!project) return c.json({ error: 'NOT_FOUND' }, 404);
  if (branchName === project.default_branch) return c.json({ error: 'CANNOT_DELETE_DEFAULT', message: '不可刪除預設分支' }, 400);

  await c.env.DB.prepare('DELETE FROM branches WHERE project_id = ? AND name = ?').bind(project.id, branchName).run();
  return c.json({ ok: true });
});

// Read & Write AST Snapshot to R2 for a branch
app.get('/api/projects/:slug/branches/:branch/snapshot', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const slug = c.req.param('slug').toLowerCase();
  const branchName = c.req.param('branch').toLowerCase();

  const row = await c.env.DB.prepare(
    `SELECT p.id as project_id, p.name as project_name, c.r2_snapshot_key
     FROM projects p
     JOIN branches b ON b.project_id = p.id
     LEFT JOIN commits c ON b.head_commit_id = c.id
     WHERE p.owner_id = ? AND p.slug = ? AND b.name = ?`
  )
    .bind(user.id, slug, branchName)
    .first<{ project_id: string; project_name: string; r2_snapshot_key: string | null }>();

  if (!row) return c.json({ error: 'NOT_FOUND' }, 404);
  if (!row.r2_snapshot_key) return c.json({ projectName: row.project_name, ast: null });

  const obj = await c.env.R2.get(row.r2_snapshot_key);
  const ast = obj ? await obj.json() : null;
  return c.json({ projectName: row.project_name, ast });
});

app.put('/api/projects/:slug/branches/:branch/snapshot', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const slug = c.req.param('slug').toLowerCase();
  const branchName = c.req.param('branch').toLowerCase();

  const branch = await c.env.DB.prepare(
    `SELECT b.id as branch_id, b.head_commit_id, p.id as project_id
     FROM projects p JOIN branches b ON b.project_id = p.id
     WHERE p.owner_id = ? AND p.slug = ? AND b.name = ?`
  )
    .bind(user.id, slug, branchName)
    .first<{ branch_id: string; head_commit_id: string | null; project_id: string }>();

  if (!branch) return c.json({ error: 'NOT_FOUND' }, 404);

  const body = await c.req.json<{ ast?: { modules?: Array<{ nodes?: Record<string, unknown> }> }; message?: string }>().catch(() => ({}));
  if (!body.ast) return c.json({ error: 'MISSING_AST' }, 400);

  const commitId = `cmt_${randomHex(10)}`;
  const now = Date.now();
  const r2Key = `projects/${branch.project_id}/snapshots/${commitId}.json`;
  const blockCount = Object.keys(body.ast.modules?.[0]?.nodes || {}).length;

  await c.env.R2.put(r2Key, JSON.stringify(body.ast), {
    httpMetadata: { contentType: 'application/json' }
  });

  await c.env.DB.batch([
    c.env.DB.prepare(
      'INSERT INTO commits (id, project_id, branch_name, parent_commit_id, r2_snapshot_key, message, block_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(commitId, branch.project_id, branchName, branch.head_commit_id, r2Key, body.message || 'Auto-save', blockCount, now),
    c.env.DB.prepare('UPDATE branches SET head_commit_id = ?, updated_at = ? WHERE id = ?').bind(commitId, now, branch.branch_id),
    c.env.DB.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').bind(now, branch.project_id)
  ]);

  return c.json({ ok: true, commitId, blockCount });
});


// List commit snapshot history for a branch
app.get('/api/projects/:slug/branches/:branch/commits', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const slug = c.req.param('slug').toLowerCase();
  const branchName = c.req.param('branch').toLowerCase();
  const project = await c.env.DB.prepare('SELECT id FROM projects WHERE owner_id = ? AND slug = ?')
    .bind(user.id, slug)
    .first<{ id: string }>();
  if (!project) return c.json({ error: 'NOT_FOUND' }, 404);
  const res = await c.env.DB.prepare(
    'SELECT id, branch_name, message, block_count, created_at FROM commits WHERE project_id = ? AND branch_name = ? ORDER BY created_at DESC LIMIT 30'
  )
    .bind(project.id, branchName)
    .all();
  return c.json({ commits: res.results || [] });
});

// Fetch a specific historical commit AST snapshot from R2
app.get('/api/projects/:slug/commits/:commitId', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  if (!user) return c.json({ error: 'UNAUTHORIZED' }, 401);
  const slug = c.req.param('slug').toLowerCase();
  const commitId = c.req.param('commitId');
  const row = await c.env.DB.prepare(
    `SELECT cm.r2_snapshot_key FROM commits cm JOIN projects p ON cm.project_id = p.id
     WHERE p.owner_id = ? AND p.slug = ? AND cm.id = ?`
  )
    .bind(user.id, slug, commitId)
    .first<{ r2_snapshot_key: string }>();
  if (!row) return c.json({ error: 'NOT_FOUND' }, 404);
  const obj = await c.env.R2.get(row.r2_snapshot_key);
  if (!obj) return c.json({ error: 'SNAPSHOT_MISSING' }, 404);
  return c.json({ ast: await obj.json() });
});


// Publish project branch to playground.wusper.com/demo/<username>/<slug>/<branch>
// Supports versioning (v1..vN), optional passcode gate, clean/embed mode, unpublish & rollback
async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

app.post('/api/publish', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  const body = await c.req
    .json<{
      slug?: string;
      branch?: string;
      title?: string;
      compiledJs?: string;
      releaseNote?: string;
      passcode?: string;
      cleanMode?: boolean;
    }>()
    .catch(() => ({}));

  const slug = (body.slug || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
  const branch = (body.branch || 'main').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
  const compiledJs = typeof body.compiledJs === 'string' ? body.compiledJs : '';

  if (!slug || !branch || !compiledJs) {
    return c.json({ error: 'INVALID_PUBLISH_PAYLOAD', message: '缺少專案名稱、分支或編譯程式碼' }, 400);
  }
  if (compiledJs.length > 512 * 1024) {
    return c.json({ error: 'PAYLOAD_TOO_LARGE', message: '發布體積超過 512KB 上限' }, 413);
  }

  const username = user ? user.username : 'guest';
  const relKey = `published:releases:${username}:${slug}:${branch}`;
  const existingRelRaw = await c.env.KV.get(relKey);
  const releases: Array<{ version: number; releaseNote: string; publishedAt: number; r2Key: string }> = existingRelRaw
    ? JSON.parse(existingRelRaw)
    : [];
  const nextVersion = releases.length > 0 ? releases[0].version + 1 : 1;
  const now = Date.now();
  const passcodeHash = body.passcode && body.passcode.trim() ? await sha256Hex(body.passcode.trim()) : null;

  const bundle = {
    username,
    slug,
    branch,
    title: (body.title || slug).trim(),
    compiledJs,
    version: nextVersion,
    releaseNote: (body.releaseNote || '').trim(),
    passcodeHash,
    cleanMode: Boolean(body.cleanMode),
    publishedAt: now
  };

  const liveKey = `published/${username}/${slug}/${branch}.json`;
  const archiveKey = `published/${username}/${slug}/${branch}/v${nextVersion}.json`;
  const payloadStr = JSON.stringify(bundle);

  await Promise.all([
    c.env.R2.put(liveKey, payloadStr, { httpMetadata: { contentType: 'application/json' } }),
    c.env.R2.put(archiveKey, payloadStr, { httpMetadata: { contentType: 'application/json' } })
  ]);

  const updatedReleases = [
    { version: nextVersion, releaseNote: bundle.releaseNote, publishedAt: now, r2Key: archiveKey },
    ...releases
  ].slice(0, 10);
  await c.env.KV.put(relKey, JSON.stringify(updatedReleases));

  const basePath = `${encodeURIComponent(username)}/${encodeURIComponent(slug)}/${encodeURIComponent(branch)}`;
  const demoUrl = `https://playground.wusper.com/demo/${basePath}`;
  const consoleUrl = `https://playground-console.wusper.com/demo/${basePath}`;

  return c.json({ ok: true, username, slug, branch, version: nextVersion, demoUrl, consoleUrl, releases: updatedReleases });
});

app.delete('/api/publish/:slug/:branch', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  const username = user ? user.username : 'guest';
  const slug = c.req.param('slug').toLowerCase();
  const branch = c.req.param('branch').toLowerCase();
  await c.env.R2.delete(`published/${username}/${slug}/${branch}.json`);
  return c.json({ ok: true, unpublished: true });
});

app.post('/api/publish/:slug/:branch/rollback', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  const username = user ? user.username : 'guest';
  const slug = c.req.param('slug').toLowerCase();
  const branch = c.req.param('branch').toLowerCase();
  const body = await c.req.json<{ version?: number }>().catch(() => ({}));
  if (!body.version) return c.json({ error: 'MISSING_VERSION' }, 400);

  const archiveKey = `published/${username}/${slug}/${branch}/v${body.version}.json`;
  const obj = await c.env.R2.get(archiveKey);
  if (!obj) return c.json({ error: 'VERSION_NOT_FOUND' }, 404);
  const text = await obj.text();
  await c.env.R2.put(`published/${username}/${slug}/${branch}.json`, text, {
    httpMetadata: { contentType: 'application/json' }
  });
  return c.json({ ok: true, rolledBackTo: body.version });
});


// Media Assets Upload, List, and Public Serve via Cloudflare R2
app.post('/api/media/upload', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  const username = user ? user.username : 'guest';
  const body = await c.req.json<{ name?: string; mimeType?: string; base64?: string }>().catch(() => ({}));
  if (!body.base64 || !body.mimeType) return c.json({ error: 'INVALID_MEDIA' }, 400);

  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'video/mp4', 'video/webm'];
  if (!allowed.includes(body.mimeType)) {
    return c.json({ error: 'UNSUPPORTED_MIME', message: '不支援的媒體格式' }, 400);
  }

  const binStr = atob(body.base64);
  if (binStr.length > 4 * 1024 * 1024) {
    return c.json({ error: 'FILE_TOO_LARGE', message: '單檔不可超過 4MB' }, 413);
  }
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);

  const ext = body.mimeType.split('/')[1].replace('svg+xml', 'svg').replace('mpeg', 'mp3').replace('jpeg', 'jpg');
  const id = `med_${randomHex(8)}`;
  const filename = `${id}.${ext}`;
  const r2Key = `media/${username}/${filename}`;
  const kind = body.mimeType.startsWith('audio/') ? 'audio' : body.mimeType.startsWith('video/') ? 'video' : 'image';

  await c.env.R2.put(r2Key, bytes, {
    httpMetadata: { contentType: body.mimeType },
    customMetadata: { originalName: (body.name || filename).slice(0, 80), kind }
  });

  return c.json({
    ok: true,
    id,
    name: body.name || filename,
    kind,
    url: `https://code.wusper.com/api/media/${encodeURIComponent(username)}/${encodeURIComponent(filename)}`
  }, 201);
});

app.get('/api/media/list', async (c) => {
  const user = await getSessionUser(c.req.raw, c.env);
  const username = user ? user.username : 'guest';
  const listed = await c.env.R2.list({ prefix: `media/${username}/`, limit: 50 });
  const assets = listed.objects.map((o) => {
    const filename = o.key.split('/').pop() || o.key;
    const kind = filename.match(/\.(mp3|wav|ogg)$/i) ? 'audio' : filename.match(/\.(mp4|webm)$/i) ? 'video' : 'image';
    return {
      id: filename.split('.')[0],
      name: o.customMetadata?.originalName || filename,
      kind,
      url: `https://code.wusper.com/api/media/${encodeURIComponent(username)}/${encodeURIComponent(filename)}`,
      createdAt: o.uploaded.getTime()
    };
  });
  return c.json({ assets });
});

app.get('/api/media/:username/:filename', async (c) => {
  const username = c.req.param('username').toLowerCase();
  const filename = c.req.param('filename');
  const obj = await c.env.R2.get(`media/${username}/${filename}`);
  if (!obj) return c.json({ error: 'NOT_FOUND' }, 404);
  const headers = new Headers();
  headers.set('Content-Type', obj.httpMetadata?.contentType || 'application/octet-stream');
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('Access-Control-Allow-Origin', '*');
  return new Response(obj.body, { headers });
});

export default {
  fetch: app.fetch,

  // Cloudflare Email Worker handler for code-verify@wusper.com
  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    const rawFrom = message.from || '';
    const subject = message.headers.get('subject') || '';
    const authResults = message.headers.get('authentication-results');
    const username = cleanSubjectUsername(subject);

    if (!username) return;
    const token = await env.KV.get(`reg:lock:${username}`);
    if (!token) return;

    const sessionKey = `reg:session:${token}`;
    const ttl = 900;

    if (!hasPassingSpfAndDkim(authResults)) {
      await env.KV.put(
        sessionKey,
        JSON.stringify({ username, status: 'FAILED', reason: 'SPOOF_OR_AUTH_FAILED' }),
        { expirationTtl: ttl }
      );
      return;
    }

    const parsed = normalizeEmail(rawFrom);
    if (!parsed || !PERSONAL_EMAIL_DOMAINS.has(parsed.domain)) {
      await env.KV.put(
        sessionKey,
        JSON.stringify({ username, status: 'FAILED', reason: 'CUSTOM_DOMAIN_NOT_ALLOWED' }),
        { expirationTtl: ttl }
      );
      return;
    }

    const existing = await env.DB.prepare('SELECT id FROM users WHERE email_normalized = ?')
      .bind(parsed.normalized)
      .first();
    if (existing) {
      await env.KV.put(
        sessionKey,
        JSON.stringify({ username, status: 'FAILED', reason: 'EMAIL_ALREADY_REGISTERED' }),
        { expirationTtl: ttl }
      );
      return;
    }

    await env.KV.put(
      sessionKey,
      JSON.stringify({ username, status: 'VERIFIED', email: parsed.normalized, verifiedAt: Date.now() }),
      { expirationTtl: ttl }
    );
  }
};
