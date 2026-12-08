// code-wusper-playground Worker v2
// Serves:
//   1. https://playground.wusper.com/demo/<username>/<project>/<branch>          (Published live app + passcode gate + embed mode + remote commands)
//   2. https://playground-console.wusper.com/demo/<username>/<project>/<branch>  (Live telemetry console + log filter + export + remote broadcast + rollback)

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
  version: number;
  releaseNote?: string;
  passcodeHash?: string | null;
  cleanMode?: boolean;
  publishedAt: number;
}

interface ReleaseMeta {
  version: number;
  releaseNote: string;
  publishedAt: number;
  r2Key: string;
}

interface TelemetryEvent {
  ts: number;
  kind: 'console' | 'error' | 'network' | 'lifecycle' | 'remote';
  level?: string;
  text: string;
}

interface TelemetryRecord {
  views: number;
  runs: number;
  errors: number;
  desktopViews: number;
  mobileViews: number;
  totalDurationMs: number;
  lastSeen: number;
  latestState: Record<string, string>;
  events: TelemetryEvent[];
}

interface RemoteCommand {
  id: string;
  ts: number;
  type: 'broadcast' | 'reload';
  name?: string;
  payload?: string;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function getCookie(req: Request, name: string): string | null {
  const cookie = req.headers.get('Cookie') || '';
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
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

function renderPasscodeGateHtml(bundle: PublishedBundle, wrong = false): string {
  const title = escapeHtml(bundle.title || bundle.slug);
  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} · 密碼保護</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #f7f7f8; color: #0a0a0a; font-family: -apple-system, BlinkMacSystemFont, "Inter", "Noto Sans TC", sans-serif; padding: 20px; }
    .card { width: 100%; max-width: 380px; background: #fff; border: 1px solid #e5e7eb; border-radius: 20px; padding: 28px; box-shadow: 0 12px 32px rgba(0,0,0,0.06); }
    input { width: 100%; padding: 10px 14px; border-radius: 12px; border: 1px solid #e5e7eb; font-size: 14px; margin: 12px 0; outline: none; }
    input:focus { border-color: #0a0a0a; }
    button { width: 100%; padding: 11px; border-radius: 9999px; border: none; background: #0a0a0a; color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <form class="card" method="POST">
    <h2 style="margin:0 0 6px;font-size:19px;">${title}</h2>
    <p style="margin:0 0 12px;font-size:13px;color:#6b7280;">此作品已啟用密碼保護，請輸入存取密碼以繼續。</p>
    ${wrong ? '<div style="color:#dc2626;font-size:12px;margin-bottom:6px;">密碼錯誤，請再試一次。</div>' : ''}
    <input type="password" name="passcode" placeholder="輸入存取密碼" required autofocus />
    <button type="submit">解鎖並開啟</button>
  </form>
</body>
</html>`;
}

function renderDemoHtml(bundle: PublishedBundle, isEmbed: boolean): string {
  const safeTitle = escapeHtml(bundle.title || bundle.slug);
  const hideBar = isEmbed || Boolean(bundle.cleanMode);
  const basePath = `${encodeURIComponent(bundle.username)}/${encodeURIComponent(bundle.slug)}/${encodeURIComponent(bundle.branch)}`;
  const telemetryEndpoint = `/_telemetry/${basePath}`;
  const commandEndpoint = `/_commands/${basePath}`;
  const consoleUrl = `https://playground-console.wusper.com/demo/${basePath}`;
  const safeCodeJson = JSON.stringify(bundle.compiledJs);

  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle} · v${bundle.version || 1}</title>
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
  ${
    hideBar
      ? ''
      : `<header class="pg-bar">
    <div style="display:flex;align-items:center;gap:8px;font-weight:650;">
      <span>${safeTitle}</span>
      <span style="color:#6b7280;font-weight:400;font-size:12px;">@${escapeHtml(bundle.username)} / ${escapeHtml(bundle.branch)} · v${bundle.version || 1}</span>
    </div>
    <div style="display:flex;gap:8px;">
      <a class="pg-pill" href="${consoleUrl}" target="_blank" rel="noreferrer">控制台數據</a>
      <a class="pg-pill" href="https://code.wusper.com" target="_blank" rel="noreferrer">code.wusper.com</a>
    </div>
  </header>`
  }
  <main id="app-root"></main>
  <script>
    (async function () {
      const TELEMETRY_URL = ${JSON.stringify(telemetryEndpoint)};
      const COMMAND_URL = ${JSON.stringify(commandEndpoint)};
      const COMPILED_CODE = ${safeCodeJson};
      const queue = [];
      let latestState = {};
      let flushTimer = null;
      let lastCmdTs = Date.now();

      function flush(extra) {
        const payload = { events: queue.splice(0, 50), latestState, ...(extra || {}) };
        if (payload.events.length === 0 && !extra) return;
        try {
          origFetch(TELEMETRY_URL, {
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
        if (url.startsWith('/_telemetry/') || url.startsWith('/_commands/')) return origFetch(input, init);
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
          el.textContent = String(text); root.appendChild(el); safeConsole.log(text);
        },
        heading(text) {
          const el = document.createElement('h2');
          el.style.cssText = 'margin:4px 0;font-size:20px;font-weight:700;letter-spacing:-0.02em;';
          el.textContent = String(text); root.appendChild(el);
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

      // Poll remote commands from playground-console.wusper.com every 4s
      setInterval(async () => {
        try {
          const r = await origFetch(COMMAND_URL + '?since=' + lastCmdTs);
          if (!r.ok) return;
          const d = await r.json();
          for (const cmd of (d.commands || [])) {
            if (cmd.ts > lastCmdTs) lastCmdTs = cmd.ts;
            if (cmd.type === 'reload') {
              location.reload();
              return;
            }
            if (cmd.type === 'broadcast' && cmd.name) {
              enqueue({ kind: 'remote', level: 'info', text: '收到遠端廣播: ' + cmd.name + ' (' + (cmd.payload || '') + ')' });
              wb.broadcast(cmd.name, cmd.payload || '');
              wb.toast('遠端事件：' + cmd.name);
            }
          }
        } catch (_) {}
      }, 4000);

      const startMs = performance.now();
      enqueue({ kind: 'lifecycle', level: 'info', text: '訪客開啟 v${bundle.version || 1} (' + (window.innerWidth < 768 ? 'Mobile' : 'Desktop') + ')' });
      try {
        const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
        const runner = new AsyncFunction('wb', 'console', COMPILED_CODE);
        await runner(wb, safeConsole);
        flush({ incRun: true, durationMs: Math.round(performance.now() - startMs) });
      } catch (err) {
        enqueue({ kind: 'error', level: 'error', text: (err && err.message) || String(err) });
        flush({ incRun: true, incError: true, durationMs: Math.round(performance.now() - startMs) });
      }
      window.addEventListener('beforeunload', () => flush());
    })();
  </script>
</body>
</html>`;
}

function renderConsoleHtml(username: string, slug: string, branch: string): string {
  const pathTitle = `@${escapeHtml(username)} / ${escapeHtml(slug)} / ${escapeHtml(branch)}`;
  const basePath = `${encodeURIComponent(username)}/${encodeURIComponent(slug)}/${encodeURIComponent(branch)}`;
  const demoUrl = `https://playground.wusper.com/demo/${basePath}`;
  const embedSnippet = `<iframe src="${demoUrl}?embed=1" width="100%" height="520" style="border:1px solid #e5e7eb;border-radius:16px;" allowfullscreen></iframe>`;
  const apiUrl = `/_api/telemetry/${basePath}`;
  const cmdApiUrl = `/_api/command/${basePath}`;

  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Console · ${pathTitle}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; background: #ffffff; color: #0a0a0a; font-family: -apple-system, BlinkMacSystemFont, "Inter", "Noto Sans TC", sans-serif; }
    .wrap { max-width: 1120px; margin: 0 auto; padding: 28px 20px 64px; }
    .top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 22px; }
    .btn { display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: 9999px; border: 1px solid #e5e7eb; background: #fff; color: #0a0a0a; font-size: 12px; font-weight: 500; cursor: pointer; text-decoration: none; }
    .btn-primary { background: #0a0a0a; color: #fff; border-color: #0a0a0a; }
    .input { padding: 7px 12px; border-radius: 10px; border: 1px solid #e5e7eb; font-size: 12px; outline: none; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-bottom: 18px; }
    .card { border: 1px solid #e5e7eb; border-radius: 16px; padding: 16px; background: #fff; }
    .kpi { font-size: 24px; font-weight: 700; letter-spacing: -0.02em; }
    .lbl { font-size: 11px; color: #6b7280; margin-top: 2px; }
    .split { display: grid; grid-template-columns: 1.55fr 1fr; gap: 16px; margin-bottom: 16px; }
    @media (max-width: 820px) { .split { grid-template-columns: 1fr; } }
    .log-box { height: 390px; overflow-y: auto; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; background: #f7f7f8; border-radius: 12px; padding: 12px; border: 1px solid #e5e7eb; }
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
          <span class="dot" id="live-dot"></span> Playground 即時數據與遠端控制台
        </div>
        <h1 style="margin:0;font-size:21px;letter-spacing:-0.02em;">${pathTitle}</h1>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn" id="toggle-btn">暫停輪詢</button>
        <button class="btn" id="export-btn">匯出 JSON</button>
        <button class="btn" id="clear-btn">清除紀錄</button>
        <a class="btn btn-primary" href="${demoUrl}" target="_blank" rel="noreferrer">開啟線上展示</a>
      </div>
    </div>

    <div class="grid">
      <div class="card"><div class="kpi" id="k-views">0</div><div class="lbl">瀏覽次數 (桌機/手機)</div></div>
      <div class="card"><div class="kpi" id="k-runs">0</div><div class="lbl">執行次數</div></div>
      <div class="card"><div class="kpi" id="k-errors" style="color:#dc2626;">0</div><div class="lbl">錯誤數</div></div>
      <div class="card"><div class="kpi" id="k-avg">0ms</div><div class="lbl">平均執行耗時</div></div>
      <div class="card"><div class="kpi" id="k-ver">v1</div><div class="lbl">目前線上版本</div></div>
    </div>

    <div class="split">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div style="display:flex;gap:4px;">
            <button class="btn btn-primary" data-f="all">全部</button>
            <button class="btn" data-f="console">日誌</button>
            <button class="btn" data-f="error">錯誤</button>
            <button class="btn" data-f="network">網路</button>
          </div>
          <input class="input" id="q" placeholder="搜尋日誌關鍵字..." />
        </div>
        <div class="log-box" id="logs">等待回傳數據...</div>
      </div>

      <div style="display:flex;flex-direction:column;gap:14px;">
        <div class="card">
          <div style="font-weight:650;font-size:14px;margin-bottom:10px;">最新變數狀態快照</div>
          <div class="log-box" id="state-box" style="height:175px;">尚無變數快照</div>
        </div>

        <div class="card">
          <div style="font-weight:650;font-size:14px;margin-bottom:8px;">遠端指令控制（即時推播至線上訪客）</div>
          <div style="display:flex;gap:6px;margin-bottom:8px;">
            <input class="input" id="cmd-name" placeholder="廣播事件名 (例: refresh)" style="flex:1;" />
            <input class="input" id="cmd-payload" placeholder="資料 (選填)" style="flex:1;" />
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-primary" id="send-broadcast">發送廣播事件</button>
            <button class="btn" id="send-reload">遠端強制重載</button>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span style="font-weight:650;font-size:14px;">網頁內嵌代碼（Clean Mode）</span>
        <button class="btn" id="copy-embed">複製內嵌代碼</button>
      </div>
      <pre style="margin:0;padding:10px 12px;border-radius:10px;background:#f7f7f8;border:1px solid #e5e7eb;font-size:11px;overflow:auto;">${escapeHtml(embedSnippet)}</pre>
    </div>
  </div>
  <script>
    const API_URL = ${JSON.stringify(apiUrl)};
    const CMD_URL = ${JSON.stringify(cmdApiUrl)};
    const EMBED_CODE = ${JSON.stringify(embedSnippet)};
    let polling = true;
    let filterKind = 'all';
    let lastData = null;

    document.querySelectorAll('[data-f]').forEach((btn) => {
      btn.onclick = () => {
        filterKind = btn.getAttribute('data-f');
        document.querySelectorAll('[data-f]').forEach((b) => b.classList.remove('btn-primary'));
        btn.classList.add('btn-primary');
        if (lastData) render(lastData);
      };
    });
    document.getElementById('q').oninput = () => { if (lastData) render(lastData); };

    function render(d) {
      lastData = d;
      document.getElementById('k-views').textContent = (d.views || 0) + ' (' + (d.desktopViews || 0) + '/' + (d.mobileViews || 0) + ')';
      document.getElementById('k-runs').textContent = String(d.runs || 0);
      document.getElementById('k-errors').textContent = String(d.errors || 0);
      const avg = d.runs ? Math.round((d.totalDurationMs || 0) / d.runs) : 0;
      document.getElementById('k-avg').textContent = avg + 'ms';
      document.getElementById('k-ver').textContent = 'v' + (d.currentVersion || 1);

      const q = document.getElementById('q').value.trim().toLowerCase();
      const filtered = (d.events || []).filter((ev) => {
        if (filterKind !== 'all' && ev.kind !== filterKind) return false;
        if (q && !String(ev.text || '').toLowerCase().includes(q)) return false;
        return true;
      });

      const logsEl = document.getElementById('logs');
      if (filtered.length === 0) {
        logsEl.textContent = '尚無符合條件的紀錄。';
      } else {
        logsEl.innerHTML = filtered.slice().reverse().map((ev) => {
          const cls = ev.level === 'error' ? 'err' : ev.level === 'info' ? 'info' : ev.level === 'warn' ? 'warn' : '';
          const t = new Date(ev.ts).toLocaleTimeString();
          const safe = String(ev.text || '').replace(/</g, '&lt;');
          return '<div class="row"><span class="ts">[' + t + ']</span><span class="' + cls + '">[' + (ev.kind || 'log') + '] ' + safe + '</span></div>';
        }).join('');
      }

      const stEl = document.getElementById('state-box');
      const entries = Object.entries(d.latestState || {});
      stEl.innerHTML = entries.length === 0
        ? '尚無變數快照'
        : entries.map(([k, v]) => '<div class="row" style="justify-content:space-between;"><span class="ts">' + String(k).replace(/</g,'&lt;') + '</span><span>' + String(v).replace(/</g,'&lt;') + '</span></div>').join('');
    }

    async function refresh() {
      if (!polling) return;
      try {
        const r = await fetch(API_URL);
        if (r.ok) render(await r.json());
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

    document.getElementById('export-btn').onclick = () => {
      const b = new Blob([JSON.stringify(lastData || {}, null, 2)], { type: 'application/json' });
      const u = URL.createObjectURL(b);
      const a = document.createElement('a'); a.href = u; a.download = 'telemetry-${escapeHtml(slug)}.json'; a.click();
      URL.revokeObjectURL(u);
    };

    document.getElementById('copy-embed').onclick = async (e) => {
      await navigator.clipboard.writeText(EMBED_CODE);
      e.target.textContent = '已複製';
      setTimeout(() => { e.target.textContent = '複製內嵌代碼'; }, 1500);
    };

    document.getElementById('send-broadcast').onclick = async () => {
      const name = document.getElementById('cmd-name').value.trim();
      const payload = document.getElementById('cmd-payload').value.trim();
      if (!name) return;
      await fetch(CMD_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'broadcast', name, payload }) });
      document.getElementById('cmd-name').value = '';
      document.getElementById('cmd-payload').value = '';
    };

    document.getElementById('send-reload').onclick = async () => {
      await fetch(CMD_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'reload' }) });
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
      return Response.json({ ok: true, service: host, version: '2.0.0' });
    }

    // 1. Telemetry ingest from playground.wusper.com
    const ingestMatch = url.pathname.match(/^\/_telemetry\/([^/]+)\/([^/]+)\/([^/]+)$/);
    if (ingestMatch && request.method === 'POST') {
      const [, u, s, b] = ingestMatch.map((x) => decodeURIComponent(x).toLowerCase());
      const key = `telemetry:${u}:${s}:${b}`;
      const body = (await request.json().catch(() => ({}))) as {
        events?: TelemetryEvent[];
        latestState?: Record<string, string>;
        incRun?: boolean;
        incError?: boolean;
        durationMs?: number;
      };

      const existingRaw = await env.KV.get(key);
      const rec: TelemetryRecord = existingRaw
        ? JSON.parse(existingRaw)
        : { views: 0, runs: 0, errors: 0, desktopViews: 0, mobileViews: 0, totalDurationMs: 0, lastSeen: 0, latestState: {}, events: [] };

      if (body.incRun) rec.runs += 1;
      if (body.incError) rec.errors += 1;
      if (typeof body.durationMs === 'number') rec.totalDurationMs = (rec.totalDurationMs || 0) + body.durationMs;
      if (body.latestState && Object.keys(body.latestState).length > 0) rec.latestState = body.latestState;
      if (Array.isArray(body.events) && body.events.length > 0) {
        rec.events = [...rec.events, ...body.events].slice(-150);
      }
      rec.lastSeen = Date.now();

      await env.KV.put(key, JSON.stringify(rec), { expirationTtl: 60 * 60 * 24 * 14 });
      return Response.json({ ok: true });
    }

    // 2. Remote command poll (from live demo) & dispatch (from console)
    const pollCmdMatch = url.pathname.match(/^\/_commands\/([^/]+)\/([^/]+)\/([^/]+)$/);
    if (pollCmdMatch) {
      const [, u, s, b] = pollCmdMatch.map((x) => decodeURIComponent(x).toLowerCase());
      const since = Number(url.searchParams.get('since') || '0');
      const raw = await env.KV.get(`commands:${u}:${s}:${b}`);
      const list: RemoteCommand[] = raw ? JSON.parse(raw) : [];
      return Response.json({ commands: list.filter((c) => c.ts > since) });
    }

    const sendCmdMatch = url.pathname.match(/^\/_api\/command\/([^/]+)\/([^/]+)\/([^/]+)$/);
    if (sendCmdMatch && request.method === 'POST') {
      const [, u, s, b] = sendCmdMatch.map((x) => decodeURIComponent(x).toLowerCase());
      const body = (await request.json().catch(() => ({}))) as { type?: 'broadcast' | 'reload'; name?: string; payload?: string };
      const key = `commands:${u}:${s}:${b}`;
      const raw = await env.KV.get(key);
      const list: RemoteCommand[] = raw ? JSON.parse(raw) : [];
      const cmd: RemoteCommand = {
        id: crypto.randomUUID(),
        ts: Date.now(),
        type: body.type === 'reload' ? 'reload' : 'broadcast',
        name: body.name || '',
        payload: body.payload || ''
      };
      await env.KV.put(key, JSON.stringify([...list, cmd].slice(-20)), { expirationTtl: 3600 });
      return Response.json({ ok: true, id: cmd.id });
    }

    // 3. Console telemetry API (GET / DELETE)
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
        : { views: 0, runs: 0, errors: 0, desktopViews: 0, mobileViews: 0, totalDurationMs: 0, lastSeen: 0, latestState: {}, events: [] };
      const relRaw = await env.KV.get(`published:releases:${u}:${s}:${b}`);
      const releases: ReleaseMeta[] = relRaw ? JSON.parse(relRaw) : [];
      const currentVersion = releases.length > 0 ? releases[0].version : 1;
      return Response.json({ ...rec, currentVersion, releases });
    }

    // 4. Route: /demo/<username>/<project>/<branch>
    const parsed = parseDemoPath(url.pathname);
    if (!parsed) {
      return new Response(
        `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><body style="font-family:sans-serif;padding:48px;text-align:center;color:#0a0a0a;"><h2>${escapeHtml(host)}</h2><p style="color:#6b7280;">請使用路徑 <code>/demo/&lt;用戶名&gt;/&lt;專案名&gt;/&lt;分支&gt;</code> 存取已發布的作品。</p><p><a href="https://code.wusper.com" style="color:#0a0a0a;">返回 code.wusper.com</a></p></body></html>`,
        { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      );
    }

    // Console host
    if (host.startsWith('playground-console.')) {
      return new Response(renderConsoleHtml(parsed.username, parsed.slug, parsed.branch), {
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' }
      });
    }

    // Live Demo host
    const r2Key = `published/${parsed.username}/${parsed.slug}/${parsed.branch}.json`;
    const obj = await env.R2.get(r2Key);
    if (!obj) {
      return new Response(
        `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><body style="font-family:sans-serif;padding:48px;text-align:center;"><h2>尚未發布或已下架</h2><p style="color:#6b7280;">找不到 <code>/demo/${escapeHtml(parsed.username)}/${escapeHtml(parsed.slug)}/${escapeHtml(parsed.branch)}</code>。</p><p><a href="https://code.wusper.com" style="color:#0a0a0a;">返回 code.wusper.com</a></p></body></html>`,
        { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      );
    }

    const bundle = (await obj.json()) as PublishedBundle;

    // Passcode Gate check if protected
    if (bundle.passcodeHash) {
      const cookieName = `pg_unlock_${parsed.slug.replace(/[^a-z0-9]/g, '')}`;
      if (request.method === 'POST') {
        const form = await request.formData().catch(() => null);
        const entered = String(form?.get('passcode') || '');
        const hash = await sha256Hex(entered);
        if (hash === bundle.passcodeHash) {
          return new Response(null, {
            status: 302,
            headers: {
              Location: url.pathname + url.search,
              'Set-Cookie': `${cookieName}=${hash}; Path=/demo/${parsed.username}/${parsed.slug}; HttpOnly; Secure; SameSite=Lax; Max-Age=86400`
            }
          });
        }
        return new Response(renderPasscodeGateHtml(bundle, true), {
          status: 401,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }
      if (getCookie(request, cookieName) !== bundle.passcodeHash) {
        return new Response(renderPasscodeGateHtml(bundle, false), {
          status: 401,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }
    }

    // Increment view & device counter in KV
    const ua = (request.headers.get('User-Agent') || '').toLowerCase();
    const isMobile = /mobile|android|iphone|ipad/.test(ua);
    const tKey = `telemetry:${parsed.username}:${parsed.slug}:${parsed.branch}`;
    const existingRaw = await env.KV.get(tKey);
    const rec: TelemetryRecord = existingRaw
      ? JSON.parse(existingRaw)
      : { views: 0, runs: 0, errors: 0, desktopViews: 0, mobileViews: 0, totalDurationMs: 0, lastSeen: 0, latestState: {}, events: [] };
    rec.views += 1;
    if (isMobile) rec.mobileViews = (rec.mobileViews || 0) + 1;
    else rec.desktopViews = (rec.desktopViews || 0) + 1;
    rec.lastSeen = Date.now();
    await env.KV.put(tKey, JSON.stringify(rec), { expirationTtl: 60 * 60 * 24 * 14 });

    const isEmbed = url.searchParams.get('embed') === '1';
    return new Response(renderDemoHtml(bundle, isEmbed), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer'
      }
    });
  }
};
