// Reverse Email Verification Worker logic for register-verify@code.wusper.com

export const PERSONAL_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'yahoo.com',
  'yahoo.com.hk',
  'yahoo.com.tw',
  'yahoo.co.jp',
  'proton.me',
  'protonmail.com',
  'qq.com',
  '163.com',
  '126.com',
  'foxmail.com',
  'naver.com',
  'daum.net',
  'hanmail.net'
]);

export function normalizeEmail(raw: string): { normalized: string; domain: string } | null {
  const email = raw.trim().toLowerCase();
  const atIdx = email.lastIndexOf('@');
  if (atIdx <= 0 || atIdx === email.length - 1) return null;
  let local = email.slice(0, atIdx);
  const domain = email.slice(atIdx + 1);

  // Strip +alias
  const plusIdx = local.indexOf('+');
  if (plusIdx !== -1) local = local.slice(0, plusIdx);

  // Gmail dot-insensitivity normalization
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    local = local.replace(/\./g, '');
    return { normalized: `${local}@gmail.com`, domain: 'gmail.com' };
  }
  return { normalized: `${local}@${domain}`, domain };
}

export function cleanSubjectUsername(subject: string): string {
  return subject
    .replace(/^(re|fwd|fw)\s*:\s*/gi, '')
    .trim()
    .toLowerCase();
}

export function hasPassingSpfAndDkim(authResultsHeader: string | null): boolean {
  if (!authResultsHeader) return false;
  const lower = authResultsHeader.toLowerCase();
  return lower.includes('spf=pass') && lower.includes('dkim=pass');
}
