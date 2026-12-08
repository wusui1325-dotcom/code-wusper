// proxy.code.wusper.com — Secure CORS proxy Worker with SSRF protection & KV rate limiting

export interface Env {
  KV: KVNamespace;
}

const MAX_RESPONSE_BYTES = 5 * 1024 * 1024; // 5MB
const RATE_LIMIT_PER_MIN = 60;

const BLOCKED_HOSTS = [
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  'metadata.google.internal',
  '169.254.169.254'
];

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (BLOCKED_HOSTS.includes(host)) return true;
  if (host === 'wusper.com' || host.endsWith('.wusper.com')) return true;
  if (host.endsWith('.local') || host.endsWith('.internal')) return true;

  // Private IPv4 ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed =
    origin &&
    (origin === 'https://code.wusper.com' ||
      origin === 'https://sandbox.wusper.com' ||
      origin === 'https://code-wusper.pages.dev' ||
      origin.endsWith('.code-wusper.pages.dev') ||
      origin.startsWith('http://localhost:'))
      ? origin
      : 'https://sandbox.wusper.com';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Target-URL, X-Wusper-Project',
    'Access-Control-Max-Age': '86400'
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const headers = corsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'proxy.code.wusper.com' }, { headers });
    }

    const targetParam = url.searchParams.get('url') || request.headers.get('X-Target-URL');
    if (!targetParam) {
      return Response.json({ error: 'Missing ?url= parameter or X-Target-URL header' }, { status: 400, headers });
    }

    let targetUrl: URL;
    try {
      targetUrl = new URL(targetParam);
    } catch {
      return Response.json({ error: 'Invalid target URL' }, { status: 400, headers });
    }

    if (targetUrl.protocol !== 'https:' && targetUrl.protocol !== 'http:') {
      return Response.json({ error: 'Only http/https protocols are allowed' }, { status: 400, headers });
    }

    if (isBlockedHostname(targetUrl.hostname)) {
      return Response.json({ error: 'Target host is blocked by SSRF policy' }, { status: 403, headers });
    }

    // Rate limiting via KV (60 req/min per IP)
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const minuteBucket = Math.floor(Date.now() / 60000);
    const rlKey = `proxy:rl:${ip}:${minuteBucket}`;
    if (env.KV) {
      const current = Number((await env.KV.get(rlKey)) || '0');
      if (current >= RATE_LIMIT_PER_MIN) {
        return Response.json({ error: 'Rate limit exceeded (60 req/min)' }, { status: 429, headers });
      }
      await env.KV.put(rlKey, String(current + 1), { expirationTtl: 120 });
    }

    try {
      const forwardHeaders = new Headers();
      const ct = request.headers.get('Content-Type');
      if (ct) forwardHeaders.set('Content-Type', ct);
      const accept = request.headers.get('Accept');
      if (accept) forwardHeaders.set('Accept', accept);

      const upstream = await fetch(targetUrl.toString(), {
        method: request.method,
        headers: forwardHeaders,
        body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
        redirect: 'manual'
      });

      const contentLength = Number(upstream.headers.get('Content-Length') || '0');
      if (contentLength > MAX_RESPONSE_BYTES) {
        return Response.json({ error: 'Response exceeds 5MB limit' }, { status: 413, headers });
      }

      const buf = await upstream.arrayBuffer();
      if (buf.byteLength > MAX_RESPONSE_BYTES) {
        return Response.json({ error: 'Response exceeds 5MB limit' }, { status: 413, headers });
      }

      const respHeaders = new Headers(headers);
      respHeaders.set('Content-Type', upstream.headers.get('Content-Type') || 'application/octet-stream');
      respHeaders.set('X-Proxy-Upstream-Status', String(upstream.status));

      return new Response(buf, { status: upstream.status, headers: respHeaders });
    } catch (err) {
      return Response.json(
        { error: 'Upstream fetch failed', detail: err instanceof Error ? err.message : String(err) },
        { status: 502, headers }
      );
    }
  }
};
