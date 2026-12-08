import { LAYOUT_METRICS } from './layoutEngine';
import type { BlockShape, ComputedBlockLayout, ValueType } from './types';

// Standard cubic Bézier approximation factor for a 90-degree circular arc: 4 * (sqrt(2) - 1) / 3
const KAPPA = 0.5522847498;

function n(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/**
 * Smooth C1-continuous inward top notch going left-to-right from (x0, y) to (x0 + w, y).
 */
function appendTopNotch(x0: number, y: number, w: number, d: number): string {
  const s = Math.min(w * 0.25, 7);
  const c = s * 0.5;
  return [
    `L ${n(x0)} ${n(y)}`,
    `C ${n(x0 + c)} ${n(y)}, ${n(x0 + c)} ${n(y + d)}, ${n(x0 + s)} ${n(y + d)}`,
    `L ${n(x0 + w - s)} ${n(y + d)}`,
    `C ${n(x0 + w - c)} ${n(y + d)}, ${n(x0 + w - c)} ${n(y)}, ${n(x0 + w)} ${n(y)}`,
  ].join(' ');
}

/**
 * Smooth C1-continuous outward bottom tab going right-to-left from (x0 + w, y) to (x0, y).
 * Mirrors appendTopNotch identically so stacked blocks interlock seamlessly with 0px gap.
 */
function appendBottomTab(x0: number, y: number, w: number, d: number): string {
  const s = Math.min(w * 0.25, 7);
  const c = s * 0.5;
  return [
    `L ${n(x0 + w)} ${n(y)}`,
    `C ${n(x0 + w - c)} ${n(y)}, ${n(x0 + w - c)} ${n(y + d)}, ${n(x0 + w - s)} ${n(y + d)}`,
    `L ${n(x0 + s)} ${n(y + d)}`,
    `C ${n(x0 + c)} ${n(y + d)}, ${n(x0 + c)} ${n(y)}, ${n(x0)} ${n(y)}`,
  ].join(' ');
}

/** Outer top-right rounded corner: (x - r, y) -> (x, y + r) */
function arcTopRight(x: number, y: number, r: number): string {
  const k = r * KAPPA;
  return `C ${n(x - r + k)} ${n(y)}, ${n(x)} ${n(y + r - k)}, ${n(x)} ${n(y + r)}`;
}

/** Outer bottom-right rounded corner: (x, y - r) -> (x - r, y) */
function arcBottomRight(x: number, y: number, r: number): string {
  const k = r * KAPPA;
  return `C ${n(x)} ${n(y - r + k)}, ${n(x - r + k)} ${n(y)}, ${n(x - r)} ${n(y)}`;
}

/** Outer bottom-left rounded corner: (x + r, y) -> (x, y - r) */
function arcBottomLeft(x: number, y: number, r: number): string {
  const k = r * KAPPA;
  return `C ${n(x + r - k)} ${n(y)}, ${n(x)} ${n(y - r + k)}, ${n(x)} ${n(y - r)}`;
}

/** Outer top-left rounded corner: (x, y + r) -> (x + r, y) */
function arcTopLeft(x: number, y: number, r: number): string {
  const k = r * KAPPA;
  return `C ${n(x)} ${n(y + r - k)}, ${n(x + r - k)} ${n(y)}, ${n(x + r)} ${n(y)}`;
}

/** Concave inner top-left corner inside a C-block branch: (x + r, y) -> (x, y + r) */
function arcInnerTopLeft(x: number, y: number, r: number): string {
  const k = r * KAPPA;
  return `C ${n(x + r - k)} ${n(y)}, ${n(x)} ${n(y + r - k)}, ${n(x)} ${n(y + r)}`;
}

/** Concave inner bottom-left corner inside a C-block branch: (x, y - r) -> (x + r, y) */
function arcInnerBottomLeft(x: number, y: number, r: number): string {
  const k = r * KAPPA;
  return `C ${n(x)} ${n(y - r + k)}, ${n(x + r - k)} ${n(y)}, ${n(x + r)} ${n(y)}`;
}

/**
 * Generates a streamlined Hat block path with a C1-smooth curved top arch and bottom tab.
 */
export function buildHatPath(width: number, height: number): string {
  const w = Math.max(40, width);
  const h = Math.max(32, height);
  const hatH = Math.min(LAYOUT_METRICS.HAT_ARC_HEIGHT, h * 0.35);
  const r = Math.min(LAYOUT_METRICS.CORNER_RADIUS, (h - hatH) * 0.48, w * 0.25);
  const domeSpan = Math.min(w - r - 6, Math.max(r * 2 + 24, w * 0.62));
  const notchX = LAYOUT_METRICS.NOTCH_OFFSET_X;
  const notchW = LAYOUT_METRICS.NOTCH_WIDTH;
  const notchD = LAYOUT_METRICS.NOTCH_DEPTH;
  const hasBottomTab = w - r >= notchX + notchW + 4;

  const parts: string[] = [
    `M 0 ${n(hatH + r)}`,
    // Smooth tangent-continuous rise from left wall into top arch peak
    `C 0 ${n(hatH * 0.25)}, ${n(domeSpan * 0.26)} 0, ${n(domeSpan * 0.5)} 0`,
    // Smooth streamlined S-curve descending to the flat top deck
    `C ${n(domeSpan * 0.74)} 0, ${n(domeSpan * 0.84)} ${n(hatH)}, ${n(domeSpan)} ${n(hatH)}`,
    `L ${n(w - r)} ${n(hatH)}`,
    arcTopRight(w, hatH, r),
    `L ${n(w)} ${n(h - r)}`,
    arcBottomRight(w, h, r),
  ];

  if (hasBottomTab) {
    parts.push(appendBottomTab(notchX, h, notchW, notchD));
  }

  parts.push(`L ${n(r)} ${n(h)}`, arcBottomLeft(0, h, r), 'Z');
  return parts.join(' ');
}

/**
 * Generates a Statement block path with 12px Bézier corners, top concave notch, and bottom convex tab.
 */
export function buildStatementPath(width: number, height: number): string {
  const w = Math.max(40, width);
  const h = Math.max(24, height);
  const r = Math.min(LAYOUT_METRICS.CORNER_RADIUS, h * 0.45, w * 0.25);
  const notchX = LAYOUT_METRICS.NOTCH_OFFSET_X;
  const notchW = LAYOUT_METRICS.NOTCH_WIDTH;
  const notchD = LAYOUT_METRICS.NOTCH_DEPTH;
  const hasNotch = w - r >= notchX + notchW + 4;

  const parts: string[] = [`M 0 ${n(r)}`, arcTopLeft(0, 0, r)];

  if (hasNotch) {
    parts.push(appendTopNotch(notchX, 0, notchW, notchD));
  }

  parts.push(
    `L ${n(w - r)} 0`,
    arcTopRight(w, 0, r),
    `L ${n(w)} ${n(h - r)}`,
    arcBottomRight(w, h, r)
  );

  if (hasNotch) {
    parts.push(appendBottomTab(notchX, h, notchW, notchD));
  }

  parts.push(`L ${n(r)} ${n(h)}`, arcBottomLeft(0, h, r), 'Z');
  return parts.join(' ');
}

/**
 * Generates a single-branch or multi-branch C-Block path with smooth inner cavities,
 * spine, inner tabs/notches, optional divider jaws (e.g. if / else), and bottom tab.
 */
export function buildCBlockPath(layout: ComputedBlockLayout): string {
  const w = Math.max(LAYOUT_METRICS.MIN_C_BLOCK_WIDTH, layout.box.width);
  const h = Math.max(48, layout.box.height);
  const branches = layout.branches;

  if (branches.length === 0) {
    return buildStatementPath(w, h);
  }

  const rOuter = Math.min(LAYOUT_METRICS.CORNER_RADIUS, layout.headerHeight * 0.45, w * 0.25);
  const spineW = LAYOUT_METRICS.SPINE_WIDTH;
  const notchX = LAYOUT_METRICS.NOTCH_OFFSET_X;
  const innerNotchX = spineW + LAYOUT_METRICS.NOTCH_OFFSET_X;
  const notchW = LAYOUT_METRICS.NOTCH_WIDTH;
  const notchD = LAYOUT_METRICS.NOTCH_DEPTH;
  const hasOuterNotch = w - rOuter >= notchX + notchW + 4;

  const headerBottomY = branches[0].offsetY;
  const rHeaderBottom = Math.min(
    LAYOUT_METRICS.INNER_CORNER_RADIUS,
    layout.headerHeight * 0.42,
    (w - spineW) * 0.25
  );

  const parts: string[] = [`M 0 ${n(rOuter)}`, arcTopLeft(0, 0, rOuter)];

  if (hasOuterNotch) {
    parts.push(appendTopNotch(notchX, 0, notchW, notchD));
  }

  parts.push(
    `L ${n(w - rOuter)} 0`,
    arcTopRight(w, 0, rOuter),
    `L ${n(w)} ${n(headerBottomY - rHeaderBottom)}`,
    arcBottomRight(w, headerBottomY, rHeaderBottom)
  );

  for (let i = 0; i < branches.length; i++) {
    const branch = branches[i];
    const branchTop = branch.offsetY;
    const branchBottom = branch.offsetY + branch.height;
    const ir = Math.min(
      LAYOUT_METRICS.INNER_CORNER_RADIUS,
      branch.height * 0.42,
      (w - spineW) * 0.25
    );
    const hasInnerNotch = w - ir >= innerNotchX + notchW + 4;

    // Branch ceiling going right-to-left with smooth inner tab
    if (hasInnerNotch) {
      parts.push(appendBottomTab(innerNotchX, branchTop, notchW, notchD));
    }
    parts.push(
      `L ${n(spineW + ir)} ${n(branchTop)}`,
      arcInnerTopLeft(spineW, branchTop, ir),
      `L ${n(spineW)} ${n(branchBottom - ir)}`,
      arcInnerBottomLeft(spineW, branchBottom, ir)
    );

    // Branch floor going left-to-right with smooth inner notch
    if (hasInnerNotch) {
      parts.push(appendTopNotch(innerNotchX, branchBottom, notchW, notchD));
    }

    if (i < branches.length - 1) {
      const nextBranch = branches[i + 1];
      const dividerH = nextBranch.offsetY - branchBottom;
      const rDiv = Math.min(
        LAYOUT_METRICS.INNER_CORNER_RADIUS,
        dividerH * 0.42,
        (w - spineW) * 0.25
      );
      parts.push(
        `L ${n(w - rDiv)} ${n(branchBottom)}`,
        arcTopRight(w, branchBottom, rDiv),
        `L ${n(w)} ${n(nextBranch.offsetY - rDiv)}`,
        arcBottomRight(w, nextBranch.offsetY, rDiv)
      );
    } else {
      // Bottom footer jaw
      const footerH = h - branchBottom;
      const rFooterTop = Math.min(
        LAYOUT_METRICS.INNER_CORNER_RADIUS,
        footerH * 0.45,
        (w - spineW) * 0.25
      );
      const rFooterBottom = Math.min(
        LAYOUT_METRICS.CORNER_RADIUS,
        footerH * 0.48,
        w * 0.25
      );
      parts.push(
        `L ${n(w - rFooterTop)} ${n(branchBottom)}`,
        arcTopRight(w, branchBottom, rFooterTop),
        `L ${n(w)} ${n(h - rFooterBottom)}`,
        arcBottomRight(w, h, rFooterBottom)
      );

      if (hasOuterNotch) {
        parts.push(appendBottomTab(notchX, h, notchW, notchD));
      }

      parts.push(`L ${n(rFooterBottom)} ${n(h)}`, arcBottomLeft(0, h, rFooterBottom), 'Z');
    }
  }

  return parts.join(' ');
}

/**
 * Generates a fully rounded pill capsule path for Expression blocks using pure cubic Bézier arcs.
 */
export function buildExpressionPath(width: number, height: number): string {
  const w = Math.max(16, width);
  const h = Math.max(16, height);
  const r = Math.min(h * 0.5, w * 0.5);
  const k = r * KAPPA;

  return [
    `M ${n(r)} 0`,
    `L ${n(w - r)} 0`,
    `C ${n(w - r + k)} 0, ${n(w)} ${n(r - k)}, ${n(w)} ${n(r)}`,
    `L ${n(w)} ${n(h - r)}`,
    `C ${n(w)} ${n(h - r + k)}, ${n(w - r + k)} ${n(h)}, ${n(w - r)} ${n(h)}`,
    `L ${n(r)} ${n(h)}`,
    `C ${n(r - k)} ${n(h)}, 0 ${n(h - r + k)}, 0 ${n(h - r)}`,
    `L 0 ${n(r)}`,
    `C 0 ${n(r - k)}, ${n(r - k)} 0, ${n(r)} 0`,
    'Z',
  ].join(' ');
}

/**
 * Generates a chamfered hexagonal capsule path with smooth Bézier-filleted vertices (zero sharp corners)
 * for Boolean blocks.
 */
export function buildBooleanPath(width: number, height: number): string {
  const w = Math.max(24, width);
  const h = Math.max(18, height);
  const tip = Math.min(h * 0.44, w * 0.28, 16);
  const midY = h * 0.5;

  const vertices: ReadonlyArray<readonly [number, number]> = [
    [tip, 0],
    [w - tip, 0],
    [w, midY],
    [w - tip, h],
    [tip, h],
    [0, midY],
  ];

  const fillet = Math.min(tip * 0.42, 6);
  const count = vertices.length;
  const segments: string[] = [];

  for (let i = 0; i < count; i++) {
    const prev = vertices[(i + count - 1) % count];
    const curr = vertices[i];
    const next = vertices[(i + 1) % count];

    const dxIn = prev[0] - curr[0];
    const dyIn = prev[1] - curr[1];
    const lenIn = Math.hypot(dxIn, dyIn) || 1;
    const fIn = Math.min(fillet, lenIn * 0.45);

    const dxOut = next[0] - curr[0];
    const dyOut = next[1] - curr[1];
    const lenOut = Math.hypot(dxOut, dyOut) || 1;
    const fOut = Math.min(fillet, lenOut * 0.45);

    const ax = curr[0] + (dxIn / lenIn) * fIn;
    const ay = curr[1] + (dyIn / lenIn) * fIn;
    const bx = curr[0] + (dxOut / lenOut) * fOut;
    const by = curr[1] + (dyOut / lenOut) * fOut;

    if (i === 0) {
      segments.push(`M ${n(ax)} ${n(ay)}`);
    } else {
      segments.push(`L ${n(ax)} ${n(ay)}`);
    }
    segments.push(`Q ${n(curr[0])} ${n(curr[1])}, ${n(bx)} ${n(by)}`);
  }

  segments.push('Z');
  return segments.join(' ');
}

/**
 * Generates the exact SVG path for any block shape from its ComputedBlockLayout.
 */
export function buildBlockSvgPath(
  shape: BlockShape,
  layout: ComputedBlockLayout,
  collapsed = false
): string {
  const { width, height } = layout.box;
  if (collapsed && shape === 'c-block') {
    return buildStatementPath(width, height);
  }
  switch (shape) {
    case 'hat':
      return buildHatPath(width, height);
    case 'statement':
      return buildStatementPath(width, height);
    case 'c-block':
      return buildCBlockPath(layout);
    case 'expression':
      return buildExpressionPath(width, height);
    case 'boolean':
      return buildBooleanPath(width, height);
  }
}

/**
 * Generates an inline slot recess SVG path (chamfered hex for boolean slots, smooth capsule otherwise).
 */
export function buildSlotSvgPath(
  width: number,
  height: number,
  valueType: ValueType
): string {
  if (valueType === 'boolean') {
    return buildBooleanPath(width, height);
  }
  return buildExpressionPath(width, height);
}
