# code.wusper.com

現代黑白平面流線體視覺化積木開發平台，採用純自研 **WusperBlock Engine (`@code-wusper/engine`)** 與 Cloudflare 全棧邊緣架構。

## 線上入口
- 主站：[https://code.wusper.com](https://code.wusper.com)
- 獨立隔離沙盒：[https://sandbox.wusper.com](https://sandbox.wusper.com)
- 安全跨網域代理：[https://proxy.code.wusper.com/health](https://proxy.code.wusper.com/health)

## Monorepo 結構

| 套件 | 路徑 | 職責 |
| --- | --- | --- |
| **積木畫布引擎** | `packages/engine` | 純自研動態碰撞箱、SVG 貝茲曲線流線積木、2D 四叉樹磁吸、視口剔除、小地圖與 Undo/Redo |
| **前端 SPA** | `packages/web` | React 18 + TypeScript + Vite，502 種內建積木、外部 JS 自動積木化、工作台、廣場、文件與擴充市場 |
| **後端 API & Email Worker** | `packages/api` | Hono + Cloudflare Workers，D1 / R2 / KV 同步、OAuth 2.0 PKCE（Google / X / Microsoft）、Turnstile 與反向郵件驗證 |
| **隔離沙盒** | `packages/sandbox` | 獨立網域 + 嚴格 CSP iframe 執行期，支援 Console、變數監視器與網路請求攔截 |
| **安全代理** | `packages/proxy` | CORS 代理 Worker，內建 SSRF 內網封鎖、KV 限流與 5MB 體積上限 |

## 核心亮點
- **502 種十大分類可編譯積木** + **外部 JavaScript / ES Module 自動積木化適配器**（支援 URL、上傳 `.js`、貼上程式碼與自動權限掃描）。
- **多模組分頁、Git 風格分支管理（建立／合併／刪除）與 R2 版本快照還原**。
- **零第三方積木庫依賴**，全站支援日間／夜間黑白流線主題與行動裝置三頁切換。

## 本機開發與驗收

```bash
npm install
npm run dev:web
npm --workspace @code-wusper/engine run typecheck
python3 scripts/smoke_test.py
```

## 授權
MIT License
