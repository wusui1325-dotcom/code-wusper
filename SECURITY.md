# Security Policy

## Reporting a Vulnerability
Please do **not** open a public GitHub issue for security vulnerabilities (such as sandbox escape, SSRF bypass on `proxy.code.wusper.com`, or authentication flaws).

## Architecture Isolation Guarantees
1. **Execution Isolation**: All user-authored block programs run exclusively on `https://sandbox.wusper.com` inside a restricted `iframe` (`sandbox="allow-scripts allow-forms allow-modals allow-pointer-lock"`), completely isolated from `code.wusper.com` `HttpOnly` session cookies.
2. **SSRF Protection**: `https://proxy.code.wusper.com` blocks private IPv4/loopback ranges, cloud metadata endpoints, `.local`/`.internal`, and all `*.wusper.com` internal hosts, with per-IP KV rate limiting (60 req/min) and a 5 MB response cap.
3. **Authentication**: OAuth 2.0 + PKCE (`S256`), Cloudflare Turnstile, PBKDF2-SHA256 (100,000 iterations), and SPF/DKIM-verified reverse email registration via `code-verify@wusper.com`.
