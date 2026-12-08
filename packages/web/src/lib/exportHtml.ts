// Standalone executable HTML exporter for any WusperBlock project

export function exportStandaloneHtml(projectName: string, compiledJs: string): void {
  const safeTitle = projectName.replace(/[<>&"]/g, '');
  const html = `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; padding: 24px; font-family: -apple-system, BlinkMacSystemFont, "Inter", "Noto Sans TC", sans-serif; background: #fff; color: #0a0a0a; }
    #app-root { max-width: 720px; margin: 0 auto; display: flex; flex-direction: column; gap: 10px; }
  </style>
</head>
<body>
  <div id="app-root"></div>
  <script>
    (async function () {
      const root = document.getElementById('app-root');
      let ctx = null;
      const wb = {
        root,
        trace() {},
        clear() { root.innerHTML = ''; ctx = null; },
        print(t) {
          const d = document.createElement('div');
          d.style.cssText = 'padding:10px 14px;border:1px solid #e5e7eb;border-radius:12px;font-size:14px;background:#f7f7f8;';
          d.textContent = String(t); root.appendChild(d);
        },
        heading(t) {
          const h = document.createElement('h2');
          h.style.cssText = 'margin:4px 0;font-size:20px;font-weight:700;';
          h.textContent = String(t); root.appendChild(h);
        },
        card(title, body) {
          const d = document.createElement('div');
          d.style.cssText = 'padding:14px 16px;border:1px solid #e5e7eb;border-radius:16px;';
          d.innerHTML = '<div style="font-weight:650;margin-bottom:4px"></div><div style="font-size:13px;color:#6b7280"></div>';
          d.children[0].textContent = String(title); d.children[1].textContent = String(body);
          root.appendChild(d);
        },
        createButton(label, onClick) {
          const b = document.createElement('button');
          b.textContent = String(label);
          b.style.cssText = 'align-self:flex-start;padding:9px 18px;border-radius:9999px;border:none;background:#0a0a0a;color:#fff;font-size:13px;cursor:pointer;';
          b.addEventListener('click', () => onClick && onClick());
          root.appendChild(b);
        },
        toast(t) { alert(String(t)); },
        createCanvas(w, h) {
          const c = document.createElement('canvas');
          c.width = Number(w) || 320; c.height = Number(h) || 200;
          c.style.cssText = 'border:1px solid #e5e7eb;border-radius:14px;';
          root.appendChild(c); ctx = c.getContext('2d');
        },
        drawRect(x, y, w, h, color) {
          if (!ctx) wb.createCanvas(320, 200);
          ctx.fillStyle = color || '#0a0a0a'; ctx.fillRect(Number(x)||0, Number(y)||0, Number(w)||40, Number(h)||40);
        },
        beep() {},
        wait(ms) { return new Promise(r => setTimeout(r, Number(ms) || 0)); },
        storageSet(k, v) { localStorage.setItem(String(k), String(v)); },
        storageGet(k) { return localStorage.getItem(String(k)) || ''; },
        timerStart(l) { console.time(l); },
        timerEnd(l) { console.timeEnd(l); },
        loopGuard(t0, c) { if (c > 200000 || Date.now() - t0 > 4000) throw new Error('Loop Guard'); }
      };
      ${compiledJs}
    })();
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeTitle || 'project'}.html`;
  a.click();
  URL.revokeObjectURL(url);
}
