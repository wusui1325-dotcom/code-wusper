// OAuth 2.0 + PKCE helpers for Google, X (Twitter), and Microsoft on Cloudflare Workers

export type OAuthProvider = 'google' | 'x' | 'microsoft';

export interface OAuthEnv {
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  X_CLIENT_ID?: string;
  X_CLIENT_SECRET?: string;
  MICROSOFT_CLIENT_ID?: string;
  MICROSOFT_CLIENT_SECRET?: string;
}

export interface OAuthProfile {
  provider: OAuthProvider;
  providerAccountId: string;
  suggestedUsername: string;
  email?: string | null;
  avatarUrl?: string | null;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function generatePkce(): Promise<{ verifier: string; challenge: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const verifier = base64UrlEncode(bytes);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64UrlEncode(new Uint8Array(digest));
  return { verifier, challenge };
}

export function sanitizeSuggestedUsername(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 20);
  return cleaned.length >= 3 ? cleaned : `user_${Math.random().toString(36).slice(2, 7)}`;
}

export function buildAuthorizeUrl(
  provider: OAuthProvider,
  env: OAuthEnv,
  state: string,
  challenge: string
): string | null {
  const base = 'https://code.wusper.com';

  if (provider === 'google') {
    if (!env.GOOGLE_CLIENT_ID) return null;
    const params = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: `${base}/api/auth/google/callback`,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      prompt: 'select_account'
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  if (provider === 'x') {
    if (!env.X_CLIENT_ID) return null;
    const params = new URLSearchParams({
      client_id: env.X_CLIENT_ID,
      redirect_uri: `${base}/api/auth/x/callback`,
      response_type: 'code',
      scope: 'users.read tweet.read',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256'
    });
    return `https://twitter.com/i/oauth2/authorize?${params.toString()}`;
  }

  if (provider === 'microsoft') {
    if (!env.MICROSOFT_CLIENT_ID) return null;
    const params = new URLSearchParams({
      client_id: env.MICROSOFT_CLIENT_ID,
      redirect_uri: `${base}/api/auth/microsoft/callback`,
      response_type: 'code',
      scope: 'openid profile email User.Read',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256'
    });
    return `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`;
  }

  return null;
}

export async function exchangeOAuthCode(
  provider: OAuthProvider,
  code: string,
  verifier: string,
  env: OAuthEnv
): Promise<OAuthProfile> {
  const base = 'https://code.wusper.com';

  if (provider === 'google') {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID || '',
        client_secret: env.GOOGLE_CLIENT_SECRET || '',
        redirect_uri: `${base}/api/auth/google/callback`,
        grant_type: 'authorization_code',
        code_verifier: verifier
      })
    });
    const tokenData = (await tokenRes.json()) as { access_token?: string; error?: string };
    if (!tokenData.access_token) throw new Error(`Google token error: ${tokenData.error || tokenRes.status}`);

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    const u = (await userRes.json()) as { sub: string; email?: string; name?: string; picture?: string };
    return {
      provider: 'google',
      providerAccountId: String(u.sub),
      suggestedUsername: sanitizeSuggestedUsername(u.email?.split('@')[0] || u.name || 'google_user'),
      email: u.email || null,
      avatarUrl: u.picture || null
    };
  }

  if (provider === 'x') {
    const basic = btoa(`${env.X_CLIENT_ID || ''}:${env.X_CLIENT_SECRET || ''}`);
    const tokenRes = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${basic}`
      },
      body: new URLSearchParams({
        code,
        grant_type: 'authorization_code',
        redirect_uri: `${base}/api/auth/x/callback`,
        code_verifier: verifier
      })
    });
    const tokenData = (await tokenRes.json()) as { access_token?: string; error?: string };
    if (!tokenData.access_token) throw new Error(`X token error: ${tokenData.error || tokenRes.status}`);

    const userRes = await fetch('https://api.x.com/2/users/me?user.fields=profile_image_url', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    const u = (await userRes.json()) as { data?: { id: string; username: string; profile_image_url?: string } };
    if (!u.data?.id) throw new Error('X profile fetch failed');
    return {
      provider: 'x',
      providerAccountId: String(u.data.id),
      suggestedUsername: sanitizeSuggestedUsername(u.data.username),
      email: null,
      avatarUrl: u.data.profile_image_url || null
    };
  }

  // Microsoft
  const tokenRes = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.MICROSOFT_CLIENT_ID || '',
      client_secret: env.MICROSOFT_CLIENT_SECRET || '',
      redirect_uri: `${base}/api/auth/microsoft/callback`,
      grant_type: 'authorization_code',
      code_verifier: verifier
    })
  });
  const tokenData = (await tokenRes.json()) as { access_token?: string; error?: string };
  if (!tokenData.access_token) throw new Error(`Microsoft token error: ${tokenData.error || tokenRes.status}`);

  const userRes = await fetch('https://graph.microsoft.com/v1.0/me', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` }
  });
  const u = (await userRes.json()) as { id: string; displayName?: string; mail?: string; userPrincipalName?: string };
  if (!u.id) throw new Error('Microsoft profile fetch failed');
  const mail = u.mail || u.userPrincipalName || null;
  return {
    provider: 'microsoft',
    providerAccountId: String(u.id),
    suggestedUsername: sanitizeSuggestedUsername(mail?.split('@')[0] || u.displayName || 'ms_user'),
    email: mail,
    avatarUrl: null
  };
}
