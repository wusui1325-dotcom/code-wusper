// code-wusper-playground Worker
// Serves:
//   1. https://playground.wusper.com/demo/<username>/<project>/<branch>          (Published live app)
//   2. https://playground-console.wusper.com/demo/<username>/<project>/<branch>  (Live telemetry console)

export interface Env {
  R2: R2Bucket;
  KV: KVNamespace;
}

interface PublishedBundle {
  username: string;
  slug: string;
  branch: string;
  title: string;
  compiledJs: string;
  publishedAt: number;
}

interface TelemetryEvent {
  ts: number;
  kind: 'console' | 'error' | 'network' | 'lifecycle';
  level?: string;
  text: string;
  meta?: Record<string, unknown>;
}

interface TelemetryRecord {
  views: number;
  runs: number;
  errors: number;
  lastSeen: number;
  latestState: Record<string, string>;
  events: TelemetryEvent[];
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function parseDemoPath(pathname: string): { username: string; slug: string; branch: string } | null {
  const m = pathname.match(/^\/demo\/([^/]+)\/([^/]+)\/([^/]+)\/?$/);
  if (!m) return null;
  return {
    username: decodeURIComponent(m[1]).replace(/^@/, '').toLowerCase(),
    slug: decodeURIComponent(m[2]).toLowerCase(),
    branch: decodeURIComponent(m[3]).toLowerCase()
  };
}

function renderDemoHtml(bundle: PublishedBundle): string {
  const safeTitle = escapeHtml(bundle.title || bundle.slug);
  const telemetryEndpoint = `/_telemetry/${encodeURIComponent(bundle.username)}/${encodeURIComponent(bundle.slug)}/${encodeURIComponent(bundle.branch)}`;
  const consoleUrl = `https://playground-console.wusper.com/demo/${encodeURIComponent(bundle.username)}/${encodeURIComponent(bundle.slug)}/${encodeURIComponent(bundle.branch)}`;
  const safeCodeJson = JSON.stringify(bundle.compiledJs);

  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle} · Playground</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; min-height: 100%;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Noto Sans TC", sans-serif;
      background: #ffffff; color: #0a0a0a;
    }
    .pg-bar {
      position: sticky; top: 0; z-index: 20; height: 48px; padding: 0 16px;
      background: rgba(255,255,255,0.86); backdrop-filter: blur(12px);
      border-bottom: 1px solid #e5e7eb;
      display: flex; align-items: center; justify-content: space-between; font-size: 13px;
    }
    .pg-pill {
      display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px;
      border-radius: 9999px; border: 1px solid #e5e7eb; background: #f7f7f8;
      color: #0a0a0a; text-decoration: none; font-size: 12px; font-weight: 500;
    }
    .pg-pill:hover { border-color: #0a0a0a; }
    #app-root { max-width: 840px; margin: 0 auto; padding: 24px 20px; display: flex; flex-direction: column; gap: 10px; }
    .wb-toast {
      position: fixed; bottom: 16px; right: 16px; padding: 10px 16px; border-radius: 9999px;
      background: #0a0a0a; color: #fff; font-size: 13px; box-shadow: 0 8px 24px rgba(0,0,0,0.16);
    }
  </style>
</head>
<body>
  <header class="pg-bar">
    <div style="display:flex;align-items:center;gap:8px;font-weight:650;">
      <span>${safeTitle}</span>
      <span style="color:#6b7280;font-weight:400;font-size:12px;">@${escapeHtml(bundle.username)} / ${escapeHtml(bundle.branch)}</span>
    </div>
    <div style="display:flex;gap:8px;">
      <a class="pg-pill" href="${consoleUrl}" target="_blank" rel="noreferrer">控制台數據</a>
      <a class="pg-pill" href="https://code.wusper.com" target="_blank" rel="noreferrer">code.wusper.com</a>
    </div>
  </header>
  <main id="app-root"></main>
  <script>
    (async function () {
      const TELEMETRY_URL = ${JSON.stringify(telemetryEndpoint)};
      const COMPILED_CODE = ${safeCodeJson};
      const queue = [];
      let latestState = {};
      let flushTimer = null;

      function flush(extra) {
        const payload = {
          events: queue.splice(0, 50),
          latestState,
          ...(extra || {})
        };
        if (payload.events.length === 0 && !extra) return;
        try {
          fetch(TELEMETRY_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            keepalive: true
          }).catch(() => {});
        } catch (_) {}
      }

      function enqueue(ev) {
        queue.push({ ts: Date.now(), ...ev });
        if (!flushTimer) {
          flushTimer = setTimeout(() => { flushTimer = null; flush(); }, 600);
        }
      }

      const fmt = (v) => (typeof v === 'string' ? v : (() => { try { return JSON.stringify(v); } catch { return String(v); } })());
      const safeConsole = {
        log: (...a) => { console.log(...a); enqueue({ kind: 'console', level: 'log', text: a.map(fmt).join(' ') }); },
        info: (...a) => { console.info(...a); enqueue({ kind: 'console', level: 'info', text: a.map(fmt).join(' ') }); },
        warn: (...a) => { console.warn(...a); enqueue({ kind: 'console', level: 'warn', text: a.map(fmt).join(' ') }); },
        error: (...a) => { console.error(...a); enqueue({ kind: 'error', level: 'error', text: a.map(fmt).join(' ') }); },
      };

      const origFetch = window.fetch.bind(window);
      window.fetch = async function(input, init) {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        if (url.startsWith('/_telemetry/')) return origFetch(input, init);
        const t0 = performance.now();
        const method = (init && init.method) || 'GET';
        try {
          const res = await origFetch(input, init);
          enqueue({ kind: 'network', level: res.ok ? 'info' : 'error', text: method + ' ' + url + ' (' + res.status + ' · ' + Math.round(performance.now() - t0) + 'ms)' });
          return res;
        } catch (err) {
          enqueue({ kind: 'network', level: 'error', text: method + ' ' + url + ' (ERR)' });
          throw err;
        }
      };

      const root = document.getElementById('app-root');
      const abortCtrl = new AbortController();
      let activeCanvasCtx = null;
      const eventBus = new Map();
      const perfTimers = new Map();

      const wb = {
        root,
        signal: abortCtrl.signal,
        console: safeConsole,
        trace() {},
        syncInspector(st) {
          const snap = {};
          for (const [k, v] of Object.entries(st || {})) {
            if (!k.startsWith('__')) snap[k] = typeof v === 'object' ? JSON.stringify(v) : String(v);
          }
          latestState = snap;
        },
        clear() { root.innerHTML = ''; activeCanvasCtx = null; },
        print(text) {
          const el = document.createElement('div');
          el.style.cssText = 'padding:10px 14px;border:1px solid #e5e7eb;border-radius:12px;font-size:14px;background:#f7f7f8;';
          el.textContent = String(text);
          root.appendChild(el);
          safeConsole.log(text);
        },
        heading(text) {
          const el = document.createElement('h2');
          el.style.cssText = 'margin:4px 0;font-size:20px;font-weight:700;letter-spacing:-0.02em;';
          el.textContent = String(text);
          root.appendChild(el);
        },
        card(title, body) {
          const el = document.createElement('div');
          el.style.cssText = 'padding:14px 16px;border:1px solid #e5e7eb;border-radius:16px;background:#fff;';
          const h = document.createElement('div'); h.style.cssText = 'font-weight:650;font-size:15px;margin-bottom:4px;'; h.textContent = String(title);
          const p = document.createElement('div'); p.style.cssText = 'font-size:13px;color:#6b7280;'; p.textContent = String(body);
          el.append(h, p); root.appendChild(el);
        },
        createButton(label, onClick) {
          const btn = document.createElement('button');
          btn.textContent = String(label);
          btn.style.cssText = 'align-self:flex-start;padding:9px 18px;border-radius:9999px;border:none;background:#0a0a0a;color:#fff;font-size:13px;cursor:pointer;';
          btn.addEventListener('click', () => onClick && onClick());
          root.appendChild(btn); return btn;
        },
        createInput(placeholder, onChange) {
          const inp = document.createElement('input');
          inp.placeholder = String(placeholder || '');
          inp.style.cssText = 'padding:9px 14px;border-radius:12px;border:1px solid #e5e7eb;font-size:14px;width:100%;max-width:320px;';
          inp.addEventListener('input', () => onChange && onChange(inp.value));
          root.appendChild(inp); return inp;
        },
        toast(text) {
          const el = document.createElement('div'); el.className = 'wb-toast'; el.textContent = String(text);
          document.body.appendChild(el); setTimeout(() => el.remove(), 2200);
        },
        createCanvas(w, h) {
          const c = document.createElement('canvas'); c.width = Number(w)||320; c.height = Number(h)||200;
          c.style.cssText = 'border:1px solid #e5e7eb;border-radius:14px;background:#fff;max-width:100%;';
          root.appendChild(c); activeCanvasCtx = c.getContext('2d'); return activeCanvasCtx;
        },
        drawRect(x, y, w, h, color) {
          if (!activeCanvasCtx) wb.createCanvas(320, 200);
          activeCanvasCtx.fillStyle = color || '#0a0a0a'; activeCanvasCtx.fillRect(Number(x)||0, Number(y)||0, Number(w)||40, Number(h)||40);
        },
        drawCircle(x, y, r, color) {
          if (!activeCanvasCtx) wb.createCanvas(320, 200);
          activeCanvasCtx.beginPath(); activeCanvasCtx.arc(Number(x)||50, Number(y)||50, Number(r)||20, 0, Math.PI*2);
          activeCanvasCtx.fillStyle = color || '#0a0a0a'; activeCanvasCtx.fill();
        },
        beep(freq, ms) {
          try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator(); osc.frequency.value = Number(freq)||440; osc.connect(ctx.destination);
            osc.start(); setTimeout(() => { osc.stop(); ctx.close(); }, Number(ms)||160);
          } catch (_) {}
        },
        wait(ms) { return new Promise((r) => setTimeout(r, Math.min(30000, Math.max(0, Number(ms)||0)))); },
        onKey(key, fn) { window.addEventListener('keydown', (e) => { if (!key || e.key === key) fn(e.key); }); },
        broadcast(name, data) { (eventBus.get(name) || []).forEach((fn) => fn(data)); },
        onBroadcast(name, fn) { if (!eventBus.has(name)) eventBus.set(name, []); eventBus.get(name).push(fn); },
        storageSet(k, v) { localStorage.setItem('pg:' + k, String(v)); },
        storageGet(k) { return localStorage.getItem('pg:' + k) || ''; },
        timerStart(l) { perfTimers.set(String(l), performance.now()); },
        timerEnd(l) { const t0 = perfTimers.get(String(l)); if (t0 !== undefined) safeConsole.info(l + ': ' + (performance.now()-t0).toFixed(2) + 'ms'); },
        setTimeout(fn, ms) { return setTimeout(fn, ms); },
        setInterval(fn, ms) { return setInterval(fn, ms); },
        loopGuard(t0, c) { if (c > 200000 || Date.now() - t0 > 4000) throw new Error('Loop Guard triggered'); }
      };

      enqueue({ kind: 'lifecycle', level: 'info', text: '訪客開啟並開始執行' });
      try {
        const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
        const runner = new AsyncFunction('wb', 'console', COMPILED_CODE);
        await runner(wb, safeConsole);
        flush({ incRun: true });
      } catch (err) {
        enqueue({ kind: 'error', level: 'error', text: (err && err.message) || String(err) });
        flush({ incRun: true, incError: true });
      }
      window.addEventListener('beforeunload', () => flush());
    })();
  </script>
</body>
</html>`;
}

function renderConsoleHtml(username: string, slug: string, branch: string): string {
  const pathTitle = `@${escapeHtml(username)} / ${escapeHtml(slug)} / ${escapeHtml(branch)}`;
  const demoUrl = `https://playground.wusper.com/demo/${encodeURIComponent(username)}/${encodeURIComponent(slug)}/${encodeURIComponent(branch)}`;
  const apiUrl = `/_api/telemetry/${encodeURIComponent(username)}/${encodeURIComponent(slug)}/${encodeURIComponent(branch)}`;

  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Console · ${pathTitle}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0; padding: 0; background: #ffffff; color: #0a0a0a;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Noto Sans TC", sans-serif;
    }
    .wrap { max-width: 1080px; margin: 0 auto; padding: 28px 20px 60px; }
    .top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 24px; }
    .btn {
      display: inline-flex; align-items: center; gap: 6px; padding: 8px 16px;
      border-radius: 9999px; border: 1px solid #e5e7eb; background: #fff; color: #0a0a0a;
      font-size: 13px; font-weight: 500; cursor: pointer; text-decoration: none;
    }
    .btn-primary { background: #0a0a0a; color: #fff; border-color: #0a0a0a; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 20px; }
    .card { border: 1px solid #e5e7eb; border-radius: 16px; padding: 16px; background: #fff; }
    .kpi { font-size: 26px; font-weight: 700; letter-spacing: -0.02em; }
    .lbl { font-size: 12px; color: #6b7280; margin-top: 2px; }
    .split { display: grid; grid-template-columns: 1.5fr 1fr; gap: 16px; }
    @media (max-width: 767px) { .split { grid-template-columns: 1fr; } }
    .log-box {
      height: 440px; overflow-y: auto; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px; background: #f7f7f8; border-radius: 12px; padding: 12px; border: 1px solid #e5e7eb;
    }
    .row { padding: 5px 0; border-bottom: 1px solid #e5e7eb; display: flex; gap: 8px; }
    .ts { color: #6b7280; flex-shrink: 0; }
    .err { color: #dc2626; }
    .info { color: #16a34a; }
    .warn { color: #b45309; }
    .dot { width: 8px; height: 8px; border-radius: 9999px; background: #16a34a; display: inline-block; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="top">
      <div>
        <div style="font-size:12px;color:#6b7280;display:flex;align-items:center;gap:6px;margin-bottom:4px;">
          <span class="dot" id="live-dot"></span> Playground 即時數據控制台
        </div>
        <h1 style="margin:0;font-size:22px;letter-spacing:-0.02em;">${pathTitle}</h1>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn" id="toggle-btn">暫停輪詢</button>
        <button class="btn" id="clear-btn">清除紀錄</button>
        <a class="btn btn-primary" href="${demoUrl}" target="_blank" rel="noreferrer">開啟線上展示</a>
      </div>
    </div>

    <div class="grid">
      <div class="card"><div class="kpi" id="k-views">0</div><div class="lbl">瀏覽次數</div></div>
      <div class="card"><div class="kpi" id="k-runs">0</div><div class="lbl">執行次數</div></div>
      <div class="card"><div class="kpi" id="k-errors" style="color:#dc2626;">0</div><div class="lbl">錯誤數</div></div>
      <div class="card"><div class="kpi" id="k-last" style="font-size:15px;padding-top:8px;">尚無資料</div><div class="lbl">最後回傳時間</div></div>
    </div>

    <div class="split">
      <div class="card">
        <div style="font-weight:650;font-size:14px;margin-bottom:10px;">即時執行日誌與網路請求</div>
        <div class="log-box" id="logs">等待來自 playground.wusper.com 的回傳數據...</div>
      </div>
      <div class="card">
        <div style="font-weight:650;font-size:14px;margin-bottom:10px;">最新變數狀態快照</div>
        <div class="log-box" id="state-box">尚無變數快照</div>
      </div>
    </div>
  </div>
  <script>
    const API_URL = ${JSON.stringify(apiUrl)};
    let polling = true;

    async function refresh() {
      if (!polling) return;
      try {
        const r = await fetch(API_URL);
        if (!r.ok) return;
        const d = await r.json();
        document.getElementById('k-views').textContent = String(d.views || 0);
        document.getElementById('k-runs').textContent = String(d.runs || 0);
        document.getElementById('k-errors').textContent = String(d.errors || 0);
        document.getElementById('k-last').textContent = d.lastSeen ? new Date(d.lastSeen).toLocaleTimeString() : '尚無資料';

        const logsEl = document.getElementById('logs');
        if (!d.events || d.events.length === 0) {
          logsEl.textContent = '尚無執行事件，開啟線上展示頁即可即時回傳數據。';
        } else {
          logsEl.innerHTML = d.events.slice().reverse().map((ev) => {
            const cls = ev.level === 'error' ? 'err' : ev.level === 'info' ? 'info' : ev.level === 'warn' ? 'warn' : '';
            const t = new Date(ev.ts).toLocaleTimeString();
            const safe = String(ev.text || '').replace(/</g, '&lt;');
            return '<div class="row"><span class="ts">[' + t + ']</span><span class="' + cls + '">[' + (ev.kind || 'log') + '] ' + safe + '</span></div>';
          }).join('');
        }

        const stEl = document.getElementById('state-box');
        const entries = Object.entries(d.latestState || {});
        if (entries.length === 0) {
          stEl.textContent = '尚無變數快照';
        } else {
          stEl.innerHTML = entries.map(([k, v]) => '<div class="row" style="justify-content:space-between;"><span class="ts">' + String(k).replace(/</g,'&lt;') + '</span><span>' + String(v).replace(/</g,'&lt;') + '</span></div>').join('');
        }
      } catch (_) {}
    }

    document.getElementById('toggle-btn').onclick = (e) => {
      polling = !polling;
      e.target.textContent = polling ? '暫停輪詢' : '恢復輪詢';
      document.getElementById('live-dot').style.background = polling ? '#16a34a' : '#9ca3af';
    };

    document.getElementById('clear-btn').onclick = async () => {
      await fetch(API_URL, { method: 'DELETE' });
      refresh();
    };

    refresh();
    setInterval(refresh, 2000);
  </script>
</body>
</html>`;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();

    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: host });
    }

    // Telemetry ingest endpoint from published playground pages
    const ingestMatch = url.pathname.match(/^\/_telemetry\/([^/]+)\/([^/]+)\/([^/]+)$/);
    if (ingestMatch && request.method === 'POST') {
      const [, u, s, b] = ingestMatch.map((x) => decodeURIComponent(x).toLowerCase());
      const key = `telemetry:${u}:${s}:${b}`;
      const body = (await request.json().catch(() => ({}))) as {
        events?: TelemetryEvent[];
        latestState?: Record<string, string>;
        incRun?: boolean;
        incError?: boolean;
      };

      const existingRaw = await env.KV.get(key);
      const rec: TelemetryRecord = existingRaw
        ? JSON.parse(existingRaw)
        : { views: 0, runs: 0, errors: 0, lastSeen: 0, latestState: {}, events: [] };

      if (body.incRun) rec.runs += 1;
      if (body.incError) rec.errors += 1;
      if (body.latestState && Object.keys(body.latestState).length > 0) rec.latestState = body.latestState;
      if (Array.isArray(body.events) && body.events.length > 0) {
        rec.events = [...rec.events, ...body.events].slice(-120);
      }
      rec.lastSeen = Date.now();

      await env.KV.put(key, JSON.stringify(rec), { expirationTtl: 60 * 60 * 24 * 14 });
      return Response.json({ ok: true });
    }

    // Console telemetry API endpoint (GET / DELETE)
    const apiMatch = url.pathname.match(/^\/_api\/telemetry\/([^/]+)\/([^/]+)\/([^/]+)$/);
    if (apiMatch) {
      const [, u, s, b] = apiMatch.map((x) => decodeURIComponent(x).toLowerCase());
      const key = `telemetry:${u}:${s}:${b}`;
      if (request.method === 'DELETE') {
        await env.KV.delete(key);
        return Response.json({ ok: true });
      }
      const raw = await env.KV.get(key);
      const rec: TelemetryRecord = raw
        ? JSON.parse(raw)
        : { views: 0, runs: 0, errors: 0, lastSeen: 0, latestState: {}, events: [] };
      return Response.json(rec);
    }

    // Route: /demo/<username>/<project>/<branch>
    const parsed = parseDemoPath(url.pathname);
    if (!parsed) {
      return new Response(
        `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><body style="font-family:sans-serif;padding:48px;text-align:center;color:#0a0a0a;"><h2>${escapeHtml(host)}</h2><p style="color:#6b7280;">請使用路徑 <code>/demo/&lt;用戶名&gt;/&lt;專案名&gt;/&lt;分支&gt;</code> 存取已發布的作品。</p><p><a href="https://code.wusper.com" style="color:#0a0a0a;">返回 code.wusper.com</a></p></body></html>`,
        { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      );
    }

    // Host 1: playground-console.wusper.com
    if (host.startsWith('playground-console.')) {
      return new Response(renderConsoleHtml(parsed.username, parsed.slug, parsed.branch), {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' }
      });
    }

    // Host 2: playground.wusper.com
    const r2Key = `published/${parsed.username}/${parsed.slug}/${parsed.branch}.json`;
    const obj = await env.R2.get(r2Key);
    if (!obj) {
      return new Response(
        `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><body style="font-family:sans-serif;padding:48px;text-align:center;"><h2>尚未發布此作品</h2><p style="color:#6b7280;">找不到 <code>/demo/${escapeHtml(parsed.username)}/${escapeHtml(parsed.slug)}/${escapeHtml(parsed.branch)}</code>，請先在編輯器點擊「發布」。</p><p><a href="https://code.wusper.com" style="color:#0a0a0a;">返回 code.wusper.com</a></p></body></html>`,
        { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      );
    }

    const bundle = (await obj.json()) as PublishedBundle;

    // Increment view counter in KV
    const tKey = `telemetry:${parsed.username}:${parsed.slug}:${parsed.branch}`;
    const existingRaw = await env.KV.get(tKey);
    const rec: TelemetryRecord = existingRaw
      ? JSON.parse(existingRaw)
      : { views: 0, runs: 0, errors: 0, lastSeen: 0, latestState: {}, events: [] };
    rec.views += 1;
    rec.lastSeen = Date.now();
    await env.KV.put(tKey, JSON.stringify(rec), { expirationTtl: 60 * 60 * 24 * 14 });

    return new Response(renderDemoHtml(bundle), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer'
      }
    });
  }
};
