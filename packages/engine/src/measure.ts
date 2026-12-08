export const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "Inter", "Noto Sans TC", "Segoe UI", sans-serif';

export const BLOCK_FONTS = {
  label: `600 13px ${FONT_FAMILY}`,
  slotLabel: `500 12px ${FONT_FAMILY}`,
  input: `500 12px ${FONT_FAMILY}`,
  divider: `600 12px ${FONT_FAMILY}`,
  collapsedBadge: `600 11px ${FONT_FAMILY}`,
} as const;

export type TextMeasureFn = (text: string, font: string) => number;

const MAX_CACHE_ENTRIES = 16384;
const widthCache = new Map<string, number>();
const fontMetaCache = new Map<string, { size: number; weightScale: number }>();

let cachedCanvasCtx: CanvasRenderingContext2D | null | undefined;
let lastAppliedFont = '';
let customMeasurer: TextMeasureFn | null = null;

function getCanvas2DContext(): CanvasRenderingContext2D | null {
  if (cachedCanvasCtx !== undefined) {
    return cachedCanvasCtx;
  }
  if (typeof document === 'undefined') {
    cachedCanvasCtx = null;
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    cachedCanvasCtx = ctx ?? null;
  } catch {
    cachedCanvasCtx = null;
  }
  return cachedCanvasCtx;
}

function parseFontMeta(font: string): { size: number; weightScale: number } {
  const existing = fontMetaCache.get(font);
  if (existing) return existing;

  const sizeMatch = /(\d+(?:\.\d+)?)px/.exec(font);
  const size = sizeMatch ? Number.parseFloat(sizeMatch[1]) : 13;
  const isBold = /(?:^|\s)(?:bold|[6-9]00)(?:\s|$)/i.test(font);
  const meta = { size: Number.isFinite(size) && size > 0 ? size : 13, weightScale: isBold ? 1.04 : 1.0 };
  fontMetaCache.set(font, meta);
  return meta;
}

function isWideCodePoint(code: number): boolean {
  return (
    (code >= 0x1100 && code <= 0x115f) ||
    (code >= 0x2e80 && code <= 0xa4cf) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe10 && code <= 0xfe6f) ||
    (code >= 0xff00 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6) ||
    code >= 0x1f300
  );
}

/**
 * Deterministic fallback metrics used only when Canvas 2D is unavailable (e.g. Node/SSR tests).
 */
function fallbackMeasureText(text: string, font: string): number {
  const { size, weightScale } = parseFontMeta(font);
  let units = 0;

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      // Surrogate pair (emoji / supplementary CJK)
      units += 1.08;
      i++;
      continue;
    }
    if (isWideCodePoint(code)) {
      units += 1.0;
    } else if (code === 32 || code === 9) {
      units += 0.32;
    } else if (
      code === 105 || // i
      code === 108 || // l
      code === 73 || // I
      code === 106 || // j
      code === 102 || // f
      code === 116 || // t
      code === 114 || // r
      code === 46 || // .
      code === 44 || // ,
      code === 58 || // :
      code === 59 || // ;
      code === 33 || // !
      code === 124 || // |
      code === 39 // '
    ) {
      units += 0.36;
    } else if (
      code === 87 || // W
      code === 77 || // M
      code === 119 || // w
      code === 109 || // m
      code === 64 || // @
      code === 37 // %
    ) {
      units += 0.84;
    } else if (code >= 65 && code <= 90) {
      units += 0.68;
    } else {
      units += 0.56;
    }
  }

  return Math.ceil(units * size * weightScale * 10) / 10;
}

/**
 * Measures rendered pixel width of text using Canvas 2D measureText with LRU-bounded caching.
 */
export function measureTextWidth(text: string, font: string = BLOCK_FONTS.label): number {
  if (text.length === 0) return 0;

  const cacheKey = `${font}\u0000${text}`;
  const cached = widthCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  let measured: number;
  if (customMeasurer !== null) {
    measured = customMeasurer(text, font);
  } else {
    const ctx = getCanvas2DContext();
    if (ctx !== null) {
      if (lastAppliedFont !== font) {
        ctx.font = font;
        lastAppliedFont = font;
      }
      measured = Math.ceil(ctx.measureText(text).width * 10) / 10;
    } else {
      measured = fallbackMeasureText(text, font);
    }
  }

  if (widthCache.size >= MAX_CACHE_ENTRIES) {
    widthCache.clear();
  }
  widthCache.set(cacheKey, measured);
  return measured;
}

export function measureLineHeight(font: string = BLOCK_FONTS.label): number {
  const { size } = parseFontMeta(font);
  return Math.ceil(size * 1.4);
}

export function setCustomTextMeasurer(fn: TextMeasureFn | null): void {
  customMeasurer = fn;
  widthCache.clear();
}

export function clearMeasureCache(): void {
  widthCache.clear();
  fontMetaCache.clear();
  lastAppliedFont = '';
}

export function getMeasureCacheSize(): number {
  return widthCache.size;
}
