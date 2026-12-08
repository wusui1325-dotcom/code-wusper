#!/usr/bin/env python3
"""Production smoke & security verification suite for code.wusper.com."""

import json
import sys
import urllib.error
import urllib.request

UA = 'Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)'


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


opener = urllib.request.build_opener(NoRedirect)


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    try:
        with opener.open(req, timeout=15) as r:
            return r.status, dict(r.headers), r.read().decode('utf-8', errors='replace')
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read().decode('utf-8', errors='replace')


def run():
    failures = []

    def check(name, cond, detail=''):
        status = 'PASS' if cond else 'FAIL'
        print(f'[{status}] {name}' + (f' — {detail}' if detail else ''))
        if not cond:
            failures.append(f'{name}: {detail}')

    # 1. Frontend SPA + Security Headers
    st, hdrs, body = fetch('https://code.wusper.com')
    check('Frontend SPA 200', st == 200 and 'code.wusper.com' in body, f'HTTP {st}')
    h_lower = {k.lower(): v for k, v in hdrs.items()}
    check('Frontend HSTS header', 'max-age=' in h_lower.get('strict-transport-security', ''), h_lower.get('strict-transport-security', 'missing'))
    check('Frontend X-Frame-Options', h_lower.get('x-frame-options', '').upper() == 'DENY', h_lower.get('x-frame-options', 'missing'))

    # 2. Backend API Health (D1 + R2 + KV + OAuth + Turnstile)
    st, _, body = fetch('https://code.wusper.com/api/health')
    data = json.loads(body) if st == 200 else {}
    checks = data.get('checks', {})
    check('API /api/health 200 & all checks true', st == 200 and data.get('ok') is True and all(checks.values()), json.dumps(checks))
    check('Verify email uses MX-backed address', data.get('verifyEmail') == 'code-verify@wusper.com', str(data.get('verifyEmail')))

    # 3. OAuth 2.0 + PKCE Redirects
    for prov, expected_host in [
        ('google', 'accounts.google.com'),
        ('x', 'twitter.com'),
        ('microsoft', 'login.microsoftonline.com'),
    ]:
        st, hdrs, _ = fetch(f'https://code.wusper.com/api/auth/{prov}')
        loc = {k.lower(): v for k, v in hdrs.items()}.get('location', '')
        check(f'OAuth /{prov} 302 + PKCE', st == 302 and expected_host in loc and 'code_challenge=' in loc, f'HTTP {st}')

    # 4. Sandbox isolation + CSP
    st, hdrs, body = fetch('https://sandbox.wusper.com')
    csp = {k.lower(): v for k, v in hdrs.items()}.get('content-security-policy', '')
    check('Sandbox 200 + strict CSP frame-ancestors', st == 200 and 'frame-ancestors' in csp, f'HTTP {st}')

    # 5. Proxy health + SSRF protection
    st, _, _ = fetch('https://proxy.code.wusper.com/health')
    check('Proxy /health 200', st == 200, f'HTTP {st}')

    for bad_target in ['http://127.0.0.1/admin', 'http://169.254.169.254/latest/meta-data/', 'https://code.wusper.com/api/health']:
        st, _, _ = fetch(f'https://proxy.code.wusper.com/?url={urllib.request.quote(bad_target, safe="")}')
        check(f'Proxy SSRF blocks {bad_target}', st == 403, f'HTTP {st}')

    if failures:
        print(f'\n{len(failures)} check(s) failed!')
        sys.exit(1)
    print('\nAll production infrastructure & security checks PASSED!')


if __name__ == '__main__':
    run()
