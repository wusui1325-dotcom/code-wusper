// External Code-to-Block Adapter
// Converts arbitrary JavaScript / ES Module source code (from URL, file upload, or pasted code)
// into typed BlockDefinitions + isolated sandbox runtime code + automatic static permission scan.

import { FullBlockDefinition, SlotDef } from './blocksCatalog';
import { BlockExtensionManifest, ExtensionPermission, validateExtensionManifest } from './extensions';

export function scanPermissionsFromCode(code: string): ExtensionPermission[] {
  const perms = new Set<ExtensionPermission>();
  if (/\b(fetch|XMLHttpRequest|WebSocket|EventSource)\b/.test(code)) perms.add('network');
  if (/\b(localStorage|sessionStorage|indexedDB|storageSet|storageGet)\b/.test(code)) perms.add('storage');
  if (/\b(AudioContext|webkitAudioContext|Audio|speechSynthesis|beep)\b/.test(code)) perms.add('audio');
  if (/\b(document|window|wb\.root|wb\.print|wb\.card|wb\.create)\b/.test(code)) perms.add('dom');
  return Array.from(perms);
}

interface ParsedFn {
  name: string;
  isAsync: boolean;
  params: Array<{ name: string; defaultValue: string }>;
  label?: string;
  category?: string;
}

function parseParamList(raw: string): Array<{ name: string; defaultValue: string }> {
  if (!raw.trim()) return [];
  return raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((part) => {
      const [lhs, rhs] = part.split('=').map((s) => s.trim());
      const cleanName = lhs.replace(/^\.\.\./, '').replace(/[^a-zA-Z0-9_]/g, '') || 'arg';
      const cleanDef = rhs ? rhs.replace(/^['"`]|['"`]$/g, '') : '';
      return { name: cleanName, defaultValue: cleanDef };
    });
}

function extractJSDocMeta(code: string, matchIndex: number): { label?: string; category?: string } {
  const before = code.slice(Math.max(0, matchIndex - 320), matchIndex);
  const docMatch = before.match(/\/\*\*([\s\S]*?)\*\/\s*$/);
  if (!docMatch) return {};
  const doc = docMatch[1];
  const label = doc.match(/@label\s+([^\n\r*]+)/)?.[1]?.trim();
  const category = doc.match(/@category\s+([a-z]+)/)?.[1]?.trim();
  return { label, category };
}

/**
 * Parses ES Module / plain JS code and turns exported functions into WusperBlock definitions.
 * Runtime code is transformed into a safe sandbox factory registering functions on window.__ext[extId].
 */
export function adaptJavaScriptToExtension(
  sourceCode: string,
  meta?: { id?: string; name?: string; sourceUrl?: string }
): BlockExtensionManifest {
  const trimmed = sourceCode.trim();
  if (!trimmed) throw new Error('程式碼內容不可為空');

  // If user pasted JSON manifest directly, validate and return it
  if (trimmed.startsWith('{')) {
    return validateExtensionManifest(JSON.parse(trimmed));
  }

  const fns: ParsedFn[] = [];
  const seen = new Set<string>();

  // 1. Match: export [async] function foo(a, b = "1")
  const fnRe = /export\s+(async\s+)?function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(([^)]*)\)/g;
  let m: RegExpExecArray | null;
  while ((m = fnRe.exec(trimmed)) !== null) {
    const name = m[2];
    if (seen.has(name)) continue;
    seen.add(name);
    const jsdoc = extractJSDocMeta(trimmed, m.index);
    fns.push({
      name,
      isAsync: Boolean(m[1]),
      params: parseParamList(m[3]),
      label: jsdoc.label,
      category: jsdoc.category
    });
  }

  // 2. Match: export const foo = [async] (a, b) =>
  const arrowRe = /export\s+(?:const|let|var)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*(async\s+)?\(([^)]*)\)\s*=>/g;
  while ((m = arrowRe.exec(trimmed)) !== null) {
    const name = m[1];
    if (seen.has(name)) continue;
    seen.add(name);
    const jsdoc = extractJSDocMeta(trimmed, m.index);
    fns.push({
      name,
      isAsync: Boolean(m[2]),
      params: parseParamList(m[3]),
      label: jsdoc.label,
      category: jsdoc.category
    });
  }

  // 3. Fallback: non-exported top-level functions if user pasted plain JS
  if (fns.length === 0) {
    const plainRe = /(?:^|\n)\s*(async\s+)?function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(([^)]*)\)/g;
    while ((m = plainRe.exec(trimmed)) !== null) {
      const name = m[2];
      if (seen.has(name)) continue;
      seen.add(name);
      fns.push({ name, isAsync: Boolean(m[1]), params: parseParamList(m[3]) });
    }
  }

  if (fns.length === 0) {
    throw new Error('未偵測到可積木化的函式（請使用 export function 名稱(參數) { ... } 格式）');
  }

  const extName =
    meta?.name ||
    trimmed.match(/@name\s+([^\n\r*]+)/)?.[1]?.trim() ||
    (meta?.sourceUrl ? meta.sourceUrl.split('/').pop()?.replace(/\.(m?js|ts)$/, '') : null) ||
    `custom_${Date.now().toString(36)}`;

  const extId =
    meta?.id ||
    `ext.${extName
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_|_$/g, '') || 'mod'}`;

  // Strip `export ` keywords so the module body can execute cleanly inside sandbox wrapper
  const cleanedBody = trimmed
    .replace(/\bexport\s+default\s+/g, 'const __default = ')
    .replace(/\bexport\s+(?=(async\s+)?function\b|const\b|let\b|var\b)/g, '');

  const exportMapLines = fns.map((f) => `${JSON.stringify(f.name)}: ${f.name}`).join(', ');
  const runtimeCode = `(function(wb, console){
${cleanedBody}
window.__ext = window.__ext || {};
window.__ext[${JSON.stringify(extId)}] = { ${exportMapLines} };
})(wb, console);`;

  const blocks: FullBlockDefinition[] = [];
  const templates: Record<string, string> = {};

  for (const fn of fns) {
    const blockType = `${extId}.${fn.name}`;
    const slots: SlotDef[] = fn.params.map((p) => ({
      name: p.name,
      label: p.name,
      valueType: 'any',
      kind: 'input',
      defaultValue: p.defaultValue
    }));

    blocks.push({
      type: blockType,
      category: fn.category || 'functions',
      label: fn.label || `${extName}: ${fn.name}`,
      shape: 'statement',
      accentColor: '#0f172a',
      slots
    });

    const argsExpr = fn.params.map((p) => `{{${p.name}}}`).join(', ');
    templates[blockType] = `{ const __r = await window.__ext[${JSON.stringify(extId)}][${JSON.stringify(
      fn.name
    )}](${argsExpr}); if (__r !== undefined) { __state["extResult"] = __r; console.log(${JSON.stringify(
      fn.name
    )}, "->", __r); } }`;
  }

  return {
    id: extId,
    name: extName,
    version: '1.0.0',
    description: `已自動將 ${fns.length} 個外部函式轉換為可執行積木（僅於隔離沙盒運行）`,
    permissions: scanPermissionsFromCode(trimmed),
    blocks,
    templates,
    runtimeCode,
    sourceUrl: meta?.sourceUrl
  };
}

export async function fetchAndAdaptExternalUrl(url: string): Promise<BlockExtensionManifest> {
  const clean = url.trim();
  if (!/^https?:\/\//i.test(clean)) throw new Error('請輸入合法的 http/https 網址');

  let text = '';
  try {
    const r = await fetch(clean);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    text = await r.text();
  } catch {
    // Fallback to secure CORS proxy
    const pr = await fetch(`https://proxy.code.wusper.com/?url=${encodeURIComponent(clean)}`);
    if (!pr.ok) throw new Error(`無法載入遠端擴充（HTTP ${pr.status}）`);
    text = await pr.text();
  }

  return adaptJavaScriptToExtension(text, { sourceUrl: clean });
}
