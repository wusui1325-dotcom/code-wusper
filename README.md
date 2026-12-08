# code.wusper.com

現代黑白平面流線體視覺化積木開發平台，基於 **Cloudflare 全棧邊緣網路** 與純自研 **WusperBlock Engine** 建構。

## 架構概覽

| 模組 | 路徑 | 部署目標 | 說明 |
| --- | --- | --- | --- |
| **前端 SPA** | `packages/web` | Cloudflare Pages (`code.wusper.com`) | React 18 + TypeScript + Vite + Lucide Icons，黑白流線設計系統、訪客 IndexedDB 工作台、釘板編輯器 |
| **後端 API & 郵件驗證** | `packages/api` | Cloudflare Workers (`code.wusper.com/api/*`) | Hono API、Cloudflare D1 / R2 / KV 綁定、Email Worker 反向郵件驗證 (`register-verify@code.wusper.com`) |
| **隔離執行沙盒** | `packages/sandbox` | Cloudflare Workers (`sandbox.wusper.com`) | 獨立網域 + 嚴格 CSP iframe 執行環境，透過 `postMessage` 與編輯器通訊 |
| **安全網路代理** | `packages/proxy` | Cloudflare Workers (`proxy.code.wusper.com`) | 跨網域 CORS 代理，內建 SSRF 內網封鎖、KV 速率限制與 5MB 體積上限 |

## 核心路線圖

- [x] **Phase 0（已上線基礎框架）**：GitHub 開源 Monorepo、Cloudflare D1 / R2 / KV / Pages / Workers 全棧佈建、三網域隔離架構、黑白流線體 UI 框架與 WusperBlock v0.1 轉譯執行閉環
- [ ] **Phase 1**：OAuth (X / Google / Microsoft) 串接、Turnstile 整合與 Email Routing 規則啟用
- [ ] **Phase 2**：WusperBlock SVG 貝茲曲線渲染、四叉樹磁吸碰撞與視口剔除（3,000+ 積木 60 FPS）
- [ ] **Phase 3**：10 大分類完整內建積木庫與外部擴充套件系統
- [ ] **Phase 4**：雲端分支快照同步、訪客專案合併匯入與數據統計看板
- [ ] **Phase 5**：首頁廣場無限滾動、行動端觸控精修與安全壓測

## 本機開發

```bash
npm install
npm run dev:web
```

## 授權

MIT License
