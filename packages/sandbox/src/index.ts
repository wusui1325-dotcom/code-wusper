// sandbox.wusper.com — Isolated execution sandbox for WusperBlock compiled code
// Supports full 10-category runtime (UI/DOM, Canvas, Audio, Events, Network, Storage, Debug)

const SANDBOX_HTML = `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Wusper Sandbox</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; width: 100%; height: 100%;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Noto Sans TC", "Segoe UI", sans-serif;
      background: #ffffff; color: #0a0a0a; overflow: auto;
    }
    #app-root { width: 100%; min-height: 100%; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
    .wb-empty {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      min-height: calc(100vh - 32px); color: #6b7280; font-size: 13px; gap: 8px;
    }
    .wb-dot {
      width: 8px; height: 8px; border-radius: 9999px; background: #0a0a0a;
      animation: pulse 1.8s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    .wb-toast {
      position: fixed; bottom: 16px; right: 16px; padding: 10px 16px; border-radius: 9999px;
      background: #0a0a0a; color: #fff; font-size: 13px; box-shadow: 0 8px 24px rgba(0,0,0,0.16);
      z-index: 999; animation: fadeIn 0.2s ease;
    }
    @keyframes pulse { 0%, 100% { opacity: 0.25; transform: scale(0.85); } 50% { opacity: 1; transform: scale(1.1); } }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
  </style>
</head>
<body>
  <div id="app-root">
    <div class="wb-empty">
      <div class="wb-dot"></div>
      <div>準備就緒</div>
    </div>
  </div>
  <script>
    (function () {
      const ALLOWED_ORIGINS = new Set([
        'https://code.wusper.com',
        'https://code-wusper.pages.dev',
        'http://localhost:5173',
        'http://127.0.0.1:5173'
      ]);

      let activeAbort = null;
      const timers = new Set();
      const intervals = new Set();
      const keyHandlers = [];
      const eventBus = new Map();
      const perfTimers = new Map();
      const memStorage = new Map();
      let currentBlockId = null;

      const origSetTimeout = window.setTimeout.bind(window);
      const origFetch = window.fetch.bind(window);
      window.fetch = async function(input, init) {
        const t0 = performance.now();
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        const method = (init && init.method) || 'GET';
        try {
          const res = await origFetch(input, init);
          post('network', { method, url, status: res.status, ms: Math.round(performance.now() - t0) });
          return res;
        } catch (err) {
          post('network', { method, url, status: 0, ms: Math.round(performance.now() - t0) });
          throw err;
        }
      };
      const origSetInterval = window.setInterval.bind(window);

      function post(type, payload) {
        try {
          window.parent.postMessage({ source: 'wusper-sandbox', type, payload, ts: Date.now() }, '*');
        } catch (_) {}
      }

      function clearRuntime() {
        if (activeAbort) { activeAbort.abort(); activeAbort = null; }
        timers.forEach((id) => clearTimeout(id));
        timers.clear();
        intervals.forEach((id) => clearInterval(id));
        intervals.clear();
        keyHandlers.forEach((fn) => window.removeEventListener('keydown', fn));
        keyHandlers.length = 0;
        eventBus.clear();
        perfTimers.clear();
        currentBlockId = null;
        const root = document.getElementById('app-root');
        if (root) root.innerHTML = '';
      }

      function formatArg(v) {
        if (typeof v === 'string') return v;
        try { return JSON.stringify(v, null, 2); } catch { return String(v); }
      }

      const safeConsole = {
        log: (...args) => post('console', { level: 'log', args: args.map(formatArg) }),
        warn: (...args) => post('console', { level: 'warn', args: args.map(formatArg) }),
        error: (...args) => post('console', { level: 'error', args: args.map(formatArg) }),
        info: (...args) => post('console', { level: 'info', args: args.map(formatArg) }),
      };

      window.addEventListener('error', (ev) => {
        post('error', { message: ev.message || 'Runtime Error', blockId: currentBlockId });
      });

      window.addEventListener('unhandledrejection', (ev) => {
        post('error', { message: String(ev.reason || 'Unhandled Promise Rejection'), blockId: currentBlockId });
      });

      window.addEventListener('message', async (event) => {
        const originOk = ALLOWED_ORIGINS.has(event.origin) || event.origin.endsWith('.code-wusper.pages.dev');
        if (!originOk) return;
        const msg = event.data;
        if (!msg || typeof msg !== 'object') return;

        if (msg.type === 'PING') {
          post('ready', { version: '0.2.1' });
          return;
        }

        if (msg.type === 'STOP') {
          clearRuntime();
          post('status', { state: 'stopped' });
          return;
        }

        if (msg.type === 'RUN' && typeof msg.code === 'string') {
          clearRuntime();
          activeAbort = new AbortController();
          const signal = activeAbort.signal;
          const root = document.getElementById('app-root');
          let activeCanvasCtx = null;
          post('status', { state: 'running' });

          const wbRuntime = {
            root,
            signal,
            console: safeConsole,
            trace(blockId) { currentBlockId = blockId; },
            syncInspector(stateObj) {
              try {
                const snap = {};
                for (const [k, v] of Object.entries(stateObj || {})) {
                  if (k.startsWith('__')) continue;
                  snap[k] = typeof v === 'object' ? JSON.stringify(v) : String(v);
                }
                post('inspector', { state: snap });
              } catch (_) {}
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
              el.style.cssText = 'padding:14px 16px;border:1px solid #e5e7eb;border-radius:16px;background:#ffffff;';
              const h = document.createElement('div');
              h.style.cssText = 'font-weight:650;font-size:15px;margin-bottom:4px;';
              h.textContent = String(title);
              const p = document.createElement('div');
              p.style.cssText = 'font-size:13px;color:#6b7280;';
              p.textContent = String(body);
              el.appendChild(h); el.appendChild(p);
              root.appendChild(el);
            },
            createButton(label, onClick) {
              const btn = document.createElement('button');
              btn.textContent = String(label);
              btn.style.cssText = 'align-self:flex-start;padding:9px 18px;border-radius:9999px;border:none;background:#0a0a0a;color:#fff;font-size:13px;font-weight:500;cursor:pointer;';
              btn.addEventListener('click', () => { if (!signal.aborted && typeof onClick === 'function') onClick(); });
              root.appendChild(btn);
              return btn;
            },
            createInput(placeholder, onChange) {
              const inp = document.createElement('input');
              inp.placeholder = String(placeholder || '');
              inp.style.cssText = 'padding:9px 14px;border-radius:12px;border:1px solid #e5e7eb;font-size:14px;width:100%;max-width:320px;';
              inp.addEventListener('input', () => { if (!signal.aborted && typeof onChange === 'function') onChange(inp.value); });
              root.appendChild(inp);
              return inp;
            },
            toast(text) {
              const el = document.createElement('div');
              el.className = 'wb-toast';
              el.textContent = String(text);
              document.body.appendChild(el);
              origSetTimeout(() => el.remove(), 2200);
            },
            createCanvas(w, h) {
              const c = document.createElement('canvas');
              c.width = Number(w) || 320;
              c.height = Number(h) || 200;
              c.style.cssText = 'border:1px solid #e5e7eb;border-radius:14px;background:#fff;max-width:100%;';
              root.appendChild(c);
              activeCanvasCtx = c.getContext('2d');
              return activeCanvasCtx;
            },
            drawRect(x, y, w, h, color) {
              if (!activeCanvasCtx) wbRuntime.createCanvas(320, 200);
              activeCanvasCtx.fillStyle = color || '#0a0a0a';
              activeCanvasCtx.fillRect(Number(x) || 0, Number(y) || 0, Number(w) || 40, Number(h) || 40);
            },
            drawCircle(x, y, r, color) {
              if (!activeCanvasCtx) wbRuntime.createCanvas(320, 200);
              activeCanvasCtx.beginPath();
              activeCanvasCtx.arc(Number(x) || 50, Number(y) || 50, Number(r) || 20, 0, Math.PI * 2);
              activeCanvasCtx.fillStyle = color || '#0a0a0a';
              activeCanvasCtx.fill();
            },
            beep(freq, ms) {
              try {
                const ctx = new (window.AudioContext || window.webkitAudioContext)();
                const osc = ctx.createOscillator();
                osc.frequency.value = Number(freq) || 440;
                osc.connect(ctx.destination);
                osc.start();
                origSetTimeout(() => { osc.stop(); ctx.close(); }, Number(ms) || 180);
              } catch (_) {}
            },
            wait(ms) {
              return new Promise((resolve) => {
                const id = origSetTimeout(() => { timers.delete(id); resolve(); }, Math.min(30000, Math.max(0, Number(ms) || 0)));
                timers.add(id);
              });
            },
            onKey(key, fn) {
              const h = (e) => { if (!signal.aborted && (!key || e.key === key)) fn(e.key); };
              keyHandlers.push(h);
              window.addEventListener('keydown', h);
            },
            broadcast(name, data) {
              (eventBus.get(name) || []).forEach((fn) => { if (!signal.aborted) fn(data); });
            },
            onBroadcast(name, fn) {
              if (!eventBus.has(name)) eventBus.set(name, []);
              eventBus.get(name).push(fn);
            },
            storageSet(k, v) { memStorage.set(String(k), String(v)); },
            storageGet(k) { return memStorage.get(String(k)) ?? ''; },
            timerStart(label) { perfTimers.set(String(label), performance.now()); },
            timerEnd(label) {
              const t0 = perfTimers.get(String(label));
              if (t0 !== undefined) safeConsole.info(label + ': ' + (performance.now() - t0).toFixed(2) + 'ms');
            },
            setTimeout(fn, ms) {
              const id = origSetTimeout(() => { timers.delete(id); if (!signal.aborted) fn(); }, ms);
              timers.add(id);
              return id;
            },
            setInterval(fn, ms) {
              const id = origSetInterval(() => { if (!signal.aborted) fn(); }, ms);
              intervals.add(id);
              return id;
            },
            loopGuard(startTs, count) {
              if (signal.aborted) throw new Error('執行已手動停止');
              if (count > 200000 || Date.now() - startTs > 4000) {
                throw new Error('觸發無限迴圈保護（Loop Guard）');
              }
            }
          };

          try {
            const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
            const runner = new AsyncFunction('wb', 'console', msg.code);
            await runner(wbRuntime, safeConsole);
            post('status', { state: 'completed' });
          } catch (err) {
            post('error', {
              message: err && err.message ? err.message : String(err),
              blockId: currentBlockId
            });
            post('status', { state: 'error' });
          }
        }
      });

      post('ready', { version: '0.2.0' });
    })();
  </script>
</body>
</html>`;

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'sandbox.wusper.com', version: '0.2.0' });
    }
    return new Response(SANDBOX_HTML, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy':
          "default-src 'self' https: data: blob:; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; frame-ancestors https://code.wusper.com https://code-wusper.pages.dev https://*.code-wusper.pages.dev http://localhost:5173 http://127.0.0.1:5173;"
      }
    });
  }
};
