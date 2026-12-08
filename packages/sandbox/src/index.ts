// sandbox.wusper.com — Isolated execution sandbox for WusperBlock compiled code
// Strictly isolated origin to prevent XSS from accessing code.wusper.com cookies/storage.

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
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif;
      background: #ffffff; color: #0a0a0a; overflow: auto;
    }
    #app-root { width: 100%; min-height: 100%; padding: 16px; }
    .wb-empty {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      min-height: calc(100vh - 32px); color: #6b7280; font-size: 13px; gap: 8px;
    }
    .wb-dot {
      width: 8px; height: 8px; border-radius: 9999px; background: #0a0a0a;
      animation: pulse 1.8s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    @keyframes pulse { 0%, 100% { opacity: 0.25; transform: scale(0.85); } 50% { opacity: 1; transform: scale(1.1); } }
  </style>
</head>
<body>
  <div id="app-root">
    <div class="wb-empty">
      <div class="wb-dot"></div>
      <div>Wusper Sandbox Ready</div>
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

      const origSetTimeout = window.setTimeout.bind(window);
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
        const root = document.getElementById('app-root');
        if (root) root.innerHTML = '';
      }

      const safeConsole = {
        log: (...args) => post('console', { level: 'log', args: args.map(formatArg) }),
        warn: (...args) => post('console', { level: 'warn', args: args.map(formatArg) }),
        error: (...args) => post('console', { level: 'error', args: args.map(formatArg) }),
        info: (...args) => post('console', { level: 'info', args: args.map(formatArg) }),
      };

      function formatArg(v) {
        if (typeof v === 'string') return v;
        try { return JSON.stringify(v, null, 2); } catch { return String(v); }
      }

      window.addEventListener('error', (ev) => {
        post('error', { message: ev.message || 'Runtime Error', line: ev.lineno, col: ev.colno });
      });

      window.addEventListener('unhandledrejection', (ev) => {
        post('error', { message: String(ev.reason || 'Unhandled Promise Rejection') });
      });

      window.addEventListener('message', async (event) => {
        const originOk = ALLOWED_ORIGINS.has(event.origin) || event.origin.endsWith('.code-wusper.pages.dev');
        if (!originOk) return;
        const msg = event.data;
        if (!msg || typeof msg !== 'object') return;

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
          post('status', { state: 'running' });

          const wbRuntime = {
            root,
            signal,
            console: safeConsole,
            print(text) {
              const el = document.createElement('div');
              el.style.cssText = 'padding:8px 12px;margin-bottom:8px;border:1px solid #e5e7eb;border-radius:12px;font-size:14px;background:#f7f7f8;';
              el.textContent = String(text);
              root.appendChild(el);
              safeConsole.log(text);
            },
            createButton(label, onClick) {
              const btn = document.createElement('button');
              btn.textContent = String(label);
              btn.style.cssText = 'padding:8px 16px;border-radius:9999px;border:none;background:#0a0a0a;color:#fff;font-size:13px;cursor:pointer;margin:4px;';
              btn.addEventListener('click', () => { if (!signal.aborted && typeof onClick === 'function') onClick(); });
              root.appendChild(btn);
              return btn;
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
              if (signal.aborted) throw new Error('Execution stopped');
              if (count > 200000 || Date.now() - startTs > 4000) {
                throw new Error('Loop Guard triggered: possible infinite loop');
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
              blockId: err && err.blockId ? err.blockId : null
            });
            post('status', { state: 'error' });
          }
        }
      });

      post('ready', { version: '0.1.0' });
    })();
  </script>
</body>
</html>`;

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'sandbox.wusper.com' });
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
