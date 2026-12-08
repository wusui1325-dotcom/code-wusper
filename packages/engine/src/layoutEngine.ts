import { BLOCK_FONTS, measureLineHeight, measureTextWidth } from './measure';
import type { Quadtree, QuadtreeItem } from './quadtree';
import { unionRects } from './quadtree';
import type {
  BlockBranchDefinition,
  BlockDefinition,
  BlockNode,
  BlockShape,
  BlockSlotDefinition,
  BranchLayoutInfo,
  CanvasCamera,
  ComputedBlockLayout,
  ConnectionPort,
  HeaderToken,
  ModuleAst,
  ModuleLayoutResult,
  Rect,
  ValueType,
} from './types';

export const LAYOUT_METRICS = {
  CORNER_RADIUS: 12,
  INNER_CORNER_RADIUS: 10,
  NOTCH_OFFSET_X: 20,
  NOTCH_WIDTH: 28,
  NOTCH_DEPTH: 5,
  NOTCH_CENTER_X: 34,
  HAT_ARC_HEIGHT: 14,
  SPINE_WIDTH: 18,
  MIN_BRANCH_HEIGHT: 36,
  DIVIDER_MIN_HEIGHT: 30,
  FOOTER_HEIGHT: 22,
  ACCENT_BAR_WIDTH: 3,

  HEADER_PAD_LEFT: 14,
  HEADER_PAD_RIGHT: 14,
  HEADER_PAD_Y: 8,
  EXPRESSION_PAD_X: 12,
  EXPRESSION_PAD_Y: 4,
  BOOLEAN_TIP_PAD_X: 18,
  BOOLEAN_PAD_Y: 4,
  TOKEN_GAP: 6,
  SLOT_LABEL_GAP: 4,
  SLOT_PAD_X: 8,
  SLOT_PAD_Y: 3,
  SELECT_CHEVRON_WIDTH: 14,
  MIN_SLOT_WIDTH: 44,
  MIN_SELECT_WIDTH: 64,
  MIN_SLOT_HEIGHT: 26,
  MIN_STATEMENT_WIDTH: 120,
  MIN_HAT_WIDTH: 148,
  MIN_C_BLOCK_WIDTH: 148,
  MIN_EXPRESSION_WIDTH: 48,
  MIN_BOOLEAN_WIDTH: 58,

  STACK_PORT_HIT_RADIUS: 28,
  INPUT_PORT_HIT_RADIUS: 26,
  OUTPUT_PORT_HIT_RADIUS: 26,
  VIEWPORT_CULL_BUFFER: 200,
} as const;

export interface BlockQuadtreeItem extends QuadtreeItem {
  blockId: string;
}

type RawHeaderPart =
  | { kind: 'text'; text: string; isSlotLabel: boolean }
  | { kind: 'slot'; slot: BlockSlotDefinition };

interface MeasuredToken {
  kind: 'text' | 'slot';
  text?: string;
  isSlotLabel?: boolean;
  slot?: BlockSlotDefinition;
  embeddedBlockId?: string;
  width: number;
  height: number;
  gapBefore: number;
}

interface MeasuredBranch {
  name: string;
  label: string;
  height: number;
  dividerHeight: number;
  headBlockId: string | null;
}

interface MeasuredBlock {
  blockId: string;
  shape: BlockShape;
  width: number;
  height: number;
  headerHeight: number;
  headerContentTopOffset: number;
  headerContentHeight: number;
  padLeft: number;
  tokens: MeasuredToken[];
  branches: MeasuredBranch[];
  collapsed: boolean;
}

const FALLBACK_DEFINITION: BlockDefinition = {
  type: 'unknown',
  category: 'default',
  label: 'Block',
  shape: 'statement',
  accentColor: '#52525b',
};

const PLACEHOLDER_REGEX = /\{([a-zA-Z0-9_.-]+)\}/g;

function getDefinition(
  node: BlockNode,
  definitions: Record<string, BlockDefinition>
): BlockDefinition {
  const def = definitions[node.type];
  if (def) return def;
  return {
    ...FALLBACK_DEFINITION,
    type: node.type,
    label: node.type,
  };
}

function getEffectiveBranches(def: BlockDefinition): BlockBranchDefinition[] {
  if (def.shape !== 'c-block') return [];
  if (def.branches && def.branches.length > 0) {
    return def.branches;
  }
  return [{ name: 'body', label: '' }];
}

function resolveSlotDisplayText(
  node: BlockNode,
  slot: BlockSlotDefinition
): string {
  const inputVal = node.inputs?.[slot.name];
  const rawValue = inputVal?.value ?? slot.defaultValue ?? '';
  if (slot.kind === 'select' && slot.options && slot.options.length > 0) {
    for (let i = 0; i < slot.options.length; i++) {
      const opt = slot.options[i];
      if (typeof opt === 'string') {
        if (opt === rawValue) return opt;
      } else if (opt.value === rawValue) {
        return opt.label;
      }
    }
    const first = slot.options[0];
    return typeof first === 'string' ? first : first.label;
  }
  return rawValue;
}

function parseHeaderParts(def: BlockDefinition): RawHeaderPart[] {
  const slots = def.slots ?? [];
  if (slots.length === 0) {
    return [{ kind: 'text', text: def.label, isSlotLabel: false }];
  }

  const slotMap = new Map<string, BlockSlotDefinition>();
  for (let i = 0; i < slots.length; i++) {
    slotMap.set(slots[i].name, slots[i]);
  }

  const parts: RawHeaderPart[] = [];
  const usedSlots = new Set<string>();
  let matchedAny = false;
  let lastIndex = 0;
  PLACEHOLDER_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null = PLACEHOLDER_REGEX.exec(def.label);

  while (match !== null) {
    const slotName = match[1];
    const slotDef = slotMap.get(slotName);
    if (slotDef) {
      matchedAny = true;
      const before = def.label.slice(lastIndex, match.index).trim();
      if (before.length > 0) {
        parts.push({ kind: 'text', text: before, isSlotLabel: false });
      }
      parts.push({ kind: 'slot', slot: slotDef });
      usedSlots.add(slotName);
      lastIndex = match.index + match[0].length;
    }
    match = PLACEHOLDER_REGEX.exec(def.label);
  }

  if (matchedAny) {
    const trailing = def.label.slice(lastIndex).trim();
    if (trailing.length > 0) {
      parts.push({ kind: 'text', text: trailing, isSlotLabel: false });
    }
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (!usedSlots.has(slot.name)) {
        if (slot.label && slot.label.length > 0) {
          parts.push({ kind: 'text', text: slot.label, isSlotLabel: true });
        }
        parts.push({ kind: 'slot', slot });
      }
    }
    return parts;
  }

  if (def.label.length > 0) {
    parts.push({ kind: 'text', text: def.label, isSlotLabel: false });
  }
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (slot.label && slot.label.length > 0) {
      parts.push({ kind: 'text', text: slot.label, isSlotLabel: true });
    }
    parts.push({ kind: 'slot', slot });
  }
  return parts;
}

function getHorizontalPadding(shape: BlockShape): { left: number; right: number } {
  if (shape === 'boolean') {
    return {
      left: LAYOUT_METRICS.BOOLEAN_TIP_PAD_X,
      right: LAYOUT_METRICS.BOOLEAN_TIP_PAD_X,
    };
  }
  if (shape === 'expression') {
    return {
      left: LAYOUT_METRICS.EXPRESSION_PAD_X,
      right: LAYOUT_METRICS.EXPRESSION_PAD_X,
    };
  }
  return {
    left: LAYOUT_METRICS.HEADER_PAD_LEFT,
    right: LAYOUT_METRICS.HEADER_PAD_RIGHT,
  };
}

function getMinWidthForShape(shape: BlockShape): number {
  switch (shape) {
    case 'hat':
      return LAYOUT_METRICS.MIN_HAT_WIDTH;
    case 'c-block':
      return LAYOUT_METRICS.MIN_C_BLOCK_WIDTH;
    case 'expression':
      return LAYOUT_METRICS.MIN_EXPRESSION_WIDTH;
    case 'boolean':
      return LAYOUT_METRICS.MIN_BOOLEAN_WIDTH;
    case 'statement':
      return LAYOUT_METRICS.MIN_STATEMENT_WIDTH;
  }
}

function getVerticalHeaderPadding(shape: BlockShape): { top: number; bottom: number } {
  switch (shape) {
    case 'hat':
      return {
        top: LAYOUT_METRICS.HAT_ARC_HEIGHT + LAYOUT_METRICS.HEADER_PAD_Y,
        bottom: LAYOUT_METRICS.HEADER_PAD_Y,
      };
    case 'expression':
      return {
        top: LAYOUT_METRICS.EXPRESSION_PAD_Y,
        bottom: LAYOUT_METRICS.EXPRESSION_PAD_Y,
      };
    case 'boolean':
      return {
        top: LAYOUT_METRICS.BOOLEAN_PAD_Y,
        bottom: LAYOUT_METRICS.BOOLEAN_PAD_Y,
      };
    case 'statement':
    case 'c-block':
      return {
        top: Math.max(LAYOUT_METRICS.HEADER_PAD_Y, LAYOUT_METRICS.NOTCH_DEPTH + 4),
        bottom: LAYOUT_METRICS.HEADER_PAD_Y,
      };
  }
}

function getOutputValueType(def: BlockDefinition): ValueType {
  if (def.returnType) return def.returnType;
  if (def.shape === 'boolean') return 'boolean';
  return 'any';
}

/**
 * Two-phase recursive layout engine (Phase 1: Measure bottom-up, Phase 2: Place top-down).
 * Handles arbitrarily long next-chains iteratively to avoid call-stack overflow while
 * measuring embedded expressions and multi-branch nested C-blocks with exact dynamic bounds.
 */
export function computeModuleLayout(
  module: ModuleAst,
  definitions: Record<string, BlockDefinition>
): ModuleLayoutResult {
  const nodes = module.nodes;
  const allNodeIds = Object.keys(nodes);
  const layouts: Record<string, ComputedBlockLayout> = Object.create(null);

  if (allNodeIds.length === 0) {
    return {
      layouts,
      rootIds: [],
      visibleBlockIds: [],
      allPorts: [],
      worldBounds: { x: 0, y: 0, width: 0, height: 0 },
    };
  }

  // Identify attached children so top-level roots can be isolated cleanly.
  const attachedIds = new Set<string>();
  for (let i = 0; i < allNodeIds.length; i++) {
    const node = nodes[allNodeIds[i]];
    if (node.next && nodes[node.next]) {
      attachedIds.add(node.next);
    }
    if (node.branches) {
      const branchKeys = Object.keys(node.branches);
      for (let b = 0; b < branchKeys.length; b++) {
        const childId = node.branches[branchKeys[b]];
        if (childId && nodes[childId]) {
          attachedIds.add(childId);
        }
      }
    }
    if (node.inputs) {
      const inputKeys = Object.keys(node.inputs);
      for (let k = 0; k < inputKeys.length; k++) {
        const val = node.inputs[inputKeys[k]];
        if (val && val.kind === 'block' && val.blockId && nodes[val.blockId]) {
          attachedIds.add(val.blockId);
        }
      }
    }
  }

  const rootIds: string[] = [];
  for (let i = 0; i < allNodeIds.length; i++) {
    const id = allNodeIds[i];
    if (!attachedIds.has(id)) {
      rootIds.push(id);
    }
  }

  const measuredMap = new Map<string, MeasuredBlock>();
  const measuringGuard = new Set<string>();

  const labelLineH = measureLineHeight(BLOCK_FONTS.label);
  const slotLabelLineH = measureLineHeight(BLOCK_FONTS.slotLabel);
  const inputLineH = measureLineHeight(BLOCK_FONTS.input);
  const dividerLineH = measureLineHeight(BLOCK_FONTS.divider);
  const collapsedBadgeLineH = measureLineHeight(BLOCK_FONTS.collapsedBadge);
  const defaultSlotHeight = Math.max(
    LAYOUT_METRICS.MIN_SLOT_HEIGHT,
    inputLineH + LAYOUT_METRICS.SLOT_PAD_Y * 2
  );

  function measureChainHeight(headId: string | null): number {
    if (!headId || !nodes[headId]) return 0;
    let total = 0;
    let currId: string | null = headId;
    const chainVisited = new Set<string>();

    while (currId && nodes[currId] && !chainVisited.has(currId)) {
      chainVisited.add(currId);
      const m = measureBlock(currId);
      total += m.height;
      currId = nodes[currId].next ?? null;
    }
    return total;
  }

  function measureBlock(blockId: string): MeasuredBlock {
    const cached = measuredMap.get(blockId);
    if (cached) return cached;

    const node = nodes[blockId];
    const def = getDefinition(node, definitions);
    const shape = def.shape;
    const isCollapsed = Boolean(node.collapsed);

    // Cycle safety guard
    if (measuringGuard.has(blockId)) {
      const fallback: MeasuredBlock = {
        blockId,
        shape,
        width: getMinWidthForShape(shape),
        height: Math.max(36, labelLineH + LAYOUT_METRICS.HEADER_PAD_Y * 2),
        headerHeight: Math.max(36, labelLineH + LAYOUT_METRICS.HEADER_PAD_Y * 2),
        headerContentTopOffset: LAYOUT_METRICS.HEADER_PAD_Y,
        headerContentHeight: labelLineH,
        padLeft: LAYOUT_METRICS.HEADER_PAD_LEFT,
        tokens: [],
        branches: [],
        collapsed: isCollapsed,
      };
      return fallback;
    }

    measuringGuard.add(blockId);

    const { left: padLeft, right: padRight } = getHorizontalPadding(shape);
    const { top: padTop, bottom: padBottom } = getVerticalHeaderPadding(shape);

    const tokens: MeasuredToken[] = [];
    let contentWidth = 0;
    let contentHeight = labelLineH;

    if (isCollapsed) {
      const labelW = measureTextWidth(def.label, BLOCK_FONTS.label);
      tokens.push({
        kind: 'text',
        text: def.label,
        isSlotLabel: false,
        width: labelW,
        height: labelLineH,
        gapBefore: 0,
      });
      const badgeText = '…';
      const badgeW = measureTextWidth(badgeText, BLOCK_FONTS.collapsedBadge) + 12;
      const badgeH = Math.max(18, collapsedBadgeLineH + 2);
      tokens.push({
        kind: 'text',
        text: badgeText,
        isSlotLabel: true,
        width: badgeW,
        height: badgeH,
        gapBefore: LAYOUT_METRICS.TOKEN_GAP,
      });
      contentWidth = labelW + LAYOUT_METRICS.TOKEN_GAP + badgeW;
      contentHeight = Math.max(labelLineH, badgeH);
    } else {
      const rawParts = parseHeaderParts(def);
      let prevWasSlotLabel = false;

      for (let i = 0; i < rawParts.length; i++) {
        const part = rawParts[i];
        const gapBefore =
          i === 0
            ? 0
            : prevWasSlotLabel && part.kind === 'slot'
              ? LAYOUT_METRICS.SLOT_LABEL_GAP
              : LAYOUT_METRICS.TOKEN_GAP;

        if (part.kind === 'text') {
          const font = part.isSlotLabel ? BLOCK_FONTS.slotLabel : BLOCK_FONTS.label;
          const lineH = part.isSlotLabel ? slotLabelLineH : labelLineH;
          const textW = measureTextWidth(part.text, font);
          tokens.push({
            kind: 'text',
            text: part.text,
            isSlotLabel: part.isSlotLabel,
            width: textW,
            height: lineH,
            gapBefore,
          });
          contentWidth += gapBefore + textW;
          if (lineH > contentHeight) contentHeight = lineH;
          prevWasSlotLabel = part.isSlotLabel;
        } else {
          const slot = part.slot;
          const inputVal = node.inputs?.[slot.name];
          const embeddedId =
            inputVal?.kind === 'block' &&
            inputVal.blockId &&
            nodes[inputVal.blockId] &&
            !measuringGuard.has(inputVal.blockId)
              ? inputVal.blockId
              : undefined;

          let slotW: number;
          let slotH: number;

          if (embeddedId !== undefined) {
            const childMeasured = measureBlock(embeddedId);
            slotW = childMeasured.width;
            slotH = childMeasured.height;
          } else {
            const displayText = resolveSlotDisplayText(node, slot);
            const textW = measureTextWidth(displayText, BLOCK_FONTS.input);
            const extraChevron =
              slot.kind === 'select' ? LAYOUT_METRICS.SELECT_CHEVRON_WIDTH : 0;
            const minSlotW =
              slot.kind === 'select'
                ? LAYOUT_METRICS.MIN_SELECT_WIDTH
                : LAYOUT_METRICS.MIN_SLOT_WIDTH;
            const extraBooleanBevel =
              slot.valueType === 'boolean' && slot.kind === 'input' ? 12 : 0;
            slotW = Math.max(
              minSlotW,
              Math.ceil(textW + LAYOUT_METRICS.SLOT_PAD_X * 2 + extraChevron + extraBooleanBevel)
            );
            slotH = defaultSlotHeight;
          }

          tokens.push({
            kind: 'slot',
            slot,
            embeddedBlockId: embeddedId,
            width: slotW,
            height: slotH,
            gapBefore,
          });
          contentWidth += gapBefore + slotW;
          if (slotH > contentHeight) contentHeight = slotH;
          prevWasSlotLabel = false;
        }
      }
    }

    const headerHeight = Math.ceil(contentHeight + padTop + padBottom);
    let blockWidth = Math.max(
      getMinWidthForShape(shape),
      Math.ceil(padLeft + contentWidth + padRight)
    );
    let blockHeight = headerHeight;

    const measuredBranches: MeasuredBranch[] = [];
    if (shape === 'c-block' && !isCollapsed) {
      const branchDefs = getEffectiveBranches(def);
      let branchesTotalH = 0;

      for (let b = 0; b < branchDefs.length; b++) {
        const bDef = branchDefs[b];
        const dividerHeight =
          b === 0
            ? 0
            : Math.max(
                LAYOUT_METRICS.DIVIDER_MIN_HEIGHT,
                Math.ceil(dividerLineH + LAYOUT_METRICS.NOTCH_DEPTH + 8)
              );

        if (b > 0 && bDef.label.length > 0) {
          const dividerLabelW = measureTextWidth(bDef.label, BLOCK_FONTS.divider);
          const neededDividerW = Math.ceil(
            LAYOUT_METRICS.SPINE_WIDTH + 12 + dividerLabelW + LAYOUT_METRICS.HEADER_PAD_RIGHT
          );
          if (neededDividerW > blockWidth) {
            blockWidth = neededDividerW;
          }
        }

        const headBlockId = node.branches?.[bDef.name] ?? null;
        const validHead = headBlockId && nodes[headBlockId] ? headBlockId : null;
        const chainH = validHead ? measureChainHeight(validHead) : 0;
        const branchHeight = Math.max(LAYOUT_METRICS.MIN_BRANCH_HEIGHT, chainH);

        measuredBranches.push({
          name: bDef.name,
          label: bDef.label,
          height: branchHeight,
          dividerHeight,
          headBlockId: validHead,
        });

        branchesTotalH += dividerHeight + branchHeight;
      }

      blockHeight = headerHeight + branchesTotalH + LAYOUT_METRICS.FOOTER_HEIGHT;
    }

    measuringGuard.delete(blockId);

    const measured: MeasuredBlock = {
      blockId,
      shape,
      width: blockWidth,
      height: blockHeight,
      headerHeight,
      headerContentTopOffset: padTop,
      headerContentHeight: contentHeight,
      padLeft,
      tokens,
      branches: measuredBranches,
      collapsed: isCollapsed,
    };

    measuredMap.set(blockId, measured);
    return measured;
  }

  // Phase 2: Top-down Placement
  const visibleBlockIds: string[] = [];
  const allPorts: ConnectionPort[] = [];
  const placedSet = new Set<string>();

  function markHiddenSubtree(
    startId: string,
    anchorX: number,
    anchorY: number,
    depth: number,
    parentId: string,
    rootId: string
  ): void {
    const stack: Array<{ id: string; parentId: string; depth: number }> = [
      { id: startId, parentId, depth },
    ];
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (placedSet.has(current.id)) continue;
      const node = nodes[current.id];
      if (!node) continue;
      placedSet.add(current.id);

      const box: Rect = { x: anchorX, y: anchorY, width: 0, height: 0 };
      layouts[current.id] = {
        blockId: current.id,
        box,
        subtreeBox: box,
        headerHeight: 0,
        branchOffsets: {},
        branchHeights: {},
        branches: [],
        slotRects: {},
        headerTokens: [],
        ports: [],
        depth: current.depth,
        parentId: current.parentId,
        rootId,
        isHidden: true,
      };

      if (node.next && nodes[node.next]) {
        stack.push({ id: node.next, parentId: current.id, depth: current.depth });
      }
      if (node.branches) {
        const bKeys = Object.keys(node.branches);
        for (let i = 0; i < bKeys.length; i++) {
          const cid = node.branches[bKeys[i]];
          if (cid && nodes[cid]) {
            stack.push({ id: cid, parentId: current.id, depth: current.depth + 1 });
          }
        }
      }
      if (node.inputs) {
        const iKeys = Object.keys(node.inputs);
        for (let i = 0; i < iKeys.length; i++) {
          const val = node.inputs[iKeys[i]];
          if (val?.kind === 'block' && val.blockId && nodes[val.blockId]) {
            stack.push({ id: val.blockId, parentId: current.id, depth: current.depth + 1 });
          }
        }
      }
    }
  }

  function placeChain(
    headId: string,
    startX: number,
    startY: number,
    depth: number,
    initialParentId: string | null,
    rootId: string
  ): Rect | null {
    const chainIds: string[] = [];
    let currId: string | null = headId;
    let cursorY = startY;
    let prevId: string | null = initialParentId;

    while (currId && nodes[currId] && !placedSet.has(currId)) {
      placedSet.add(currId);
      chainIds.push(currId);

      const node: BlockNode = nodes[currId];
      const def = getDefinition(node, definitions);
      const m = measureBlock(currId);
      const box: Rect = {
        x: startX,
        y: cursorY,
        width: m.width,
        height: m.height,
      };

      const slotRects: Record<string, Rect> = {};
      const headerTokens: HeaderToken[] = [];
      const ports: ConnectionPort[] = [];

      // Paint order: parent before its embedded children and branch children
      visibleBlockIds.push(currId);

      // Lay out header tokens with exact dynamic coordinates
      let cursorX = startX + m.padLeft;
      const contentTopY = cursorY + m.headerContentTopOffset;

      for (let i = 0; i < m.tokens.length; i++) {
        const tok = m.tokens[i];
        cursorX += tok.gapBefore;
        const tokY = contentTopY + (m.headerContentHeight - tok.height) * 0.5;

        if (tok.kind === 'text') {
          headerTokens.push({
            kind: 'text',
            text: tok.text ?? '',
            isSlotLabel: Boolean(tok.isSlotLabel),
            x: cursorX,
            y: tokY,
            width: tok.width,
            height: tok.height,
          });
        } else if (tok.slot) {
          const slotRect: Rect = {
            x: cursorX,
            y: tokY,
            width: tok.width,
            height: tok.height,
          };
          slotRects[tok.slot.name] = slotRect;
          headerTokens.push({
            kind: 'slot',
            slotName: tok.slot.name,
            slotDef: tok.slot,
            rect: slotRect,
            embeddedBlockId: tok.embeddedBlockId,
          });

          if (tok.slot.kind === 'input') {
            ports.push({
              id: `${currId}:input:${tok.slot.name}`,
              blockId: currId,
              kind: 'input',
              slotName: tok.slot.name,
              valueType: tok.slot.valueType,
              x: slotRect.x + slotRect.width * 0.5,
              y: slotRect.y + slotRect.height * 0.5,
              hitRadius: LAYOUT_METRICS.INPUT_PORT_HIT_RADIUS,
            });
          }
        }
        cursorX += tok.width;
      }

      // Build stack / expression ports
      if (m.shape === 'statement' || m.shape === 'c-block') {
        ports.push({
          id: `${currId}:prev`,
          blockId: currId,
          kind: 'prev',
          valueType: 'any',
          x: box.x + LAYOUT_METRICS.NOTCH_CENTER_X,
          y: box.y,
          hitRadius: LAYOUT_METRICS.STACK_PORT_HIT_RADIUS,
        });
      }
      if (m.shape === 'hat' || m.shape === 'statement' || m.shape === 'c-block') {
        ports.push({
          id: `${currId}:next`,
          blockId: currId,
          kind: 'next',
          valueType: 'any',
          x: box.x + LAYOUT_METRICS.NOTCH_CENTER_X,
          y: box.y + box.height,
          hitRadius: LAYOUT_METRICS.STACK_PORT_HIT_RADIUS,
        });
      }
      if (m.shape === 'expression' || m.shape === 'boolean') {
        ports.push({
          id: `${currId}:output`,
          blockId: currId,
          kind: 'output',
          valueType: getOutputValueType(def),
          x: box.x + box.width * 0.5,
          y: box.y + box.height * 0.5,
          hitRadius: LAYOUT_METRICS.OUTPUT_PORT_HIT_RADIUS,
        });
      }

      // Compute branch offsets & branch ports for non-collapsed C-blocks
      const branchOffsets: Record<string, number> = {};
      const branchHeights: Record<string, number> = {};
      const branchInfos: BranchLayoutInfo[] = [];

      if (m.shape === 'c-block' && !m.collapsed) {
        let localY = m.headerHeight;
        for (let b = 0; b < m.branches.length; b++) {
          const mb = m.branches[b];
          const dividerOffsetY = mb.dividerHeight > 0 ? localY : null;
          localY += mb.dividerHeight;
          const offsetY = localY;
          branchOffsets[mb.name] = offsetY;
          branchHeights[mb.name] = mb.height;
          branchInfos.push({
            name: mb.name,
            label: mb.label,
            offsetY,
            height: mb.height,
            dividerOffsetY,
            dividerHeight: mb.dividerHeight,
          });
          ports.push({
            id: `${currId}:branch:${mb.name}`,
            blockId: currId,
            kind: 'branch',
            slotName: mb.name,
            valueType: 'any',
            x: box.x + LAYOUT_METRICS.SPINE_WIDTH + LAYOUT_METRICS.NOTCH_CENTER_X,
            y: box.y + offsetY,
            hitRadius: LAYOUT_METRICS.STACK_PORT_HIT_RADIUS,
          });
          localY += mb.height;
        }
      }

      for (let p = 0; p < ports.length; p++) {
        allPorts.push(ports[p]);
      }

      let subtreeBox: Rect = box;

      // Place or hide embedded expression children
      if (m.collapsed) {
        if (node.inputs) {
          const iKeys = Object.keys(node.inputs);
          for (let i = 0; i < iKeys.length; i++) {
            const val = node.inputs[iKeys[i]];
            if (val?.kind === 'block' && val.blockId && nodes[val.blockId]) {
              markHiddenSubtree(val.blockId, box.x, box.y, depth + 1, currId, rootId);
            }
          }
        }
        if (node.branches) {
          const bKeys = Object.keys(node.branches);
          for (let i = 0; i < bKeys.length; i++) {
            const cid = node.branches[bKeys[i]];
            if (cid && nodes[cid]) {
              markHiddenSubtree(cid, box.x, box.y, depth + 1, currId, rootId);
            }
          }
        }
      } else {
        for (let i = 0; i < headerTokens.length; i++) {
          const ht = headerTokens[i];
          if (ht.kind === 'slot' && ht.embeddedBlockId) {
            const childBox = placeChain(
              ht.embeddedBlockId,
              ht.rect.x,
              ht.rect.y,
              depth + 1,
              currId,
              rootId
            );
            if (childBox) {
              subtreeBox = unionRects(subtreeBox, childBox);
            }
          }
        }

        for (let b = 0; b < m.branches.length; b++) {
          const mb = m.branches[b];
          if (mb.headBlockId) {
            const branchX = box.x + LAYOUT_METRICS.SPINE_WIDTH;
            const branchY = box.y + branchOffsets[mb.name];
            const branchSubtree = placeChain(
              mb.headBlockId,
              branchX,
              branchY,
              depth + 1,
              currId,
              rootId
            );
            if (branchSubtree) {
              subtreeBox = unionRects(subtreeBox, branchSubtree);
            }
          }
        }
      }

      layouts[currId] = {
        blockId: currId,
        box,
        subtreeBox,
        headerHeight: m.headerHeight,
        branchOffsets,
        branchHeights,
        branches: branchInfos,
        slotRects,
        headerTokens,
        ports,
        depth,
        parentId: prevId,
        rootId,
        isHidden: false,
      };

      cursorY += m.height;
      prevId = currId;
      currId = node.next ?? null;
    }

    // Propagate next-chain subtreeBox bottom-up iteratively
    for (let i = chainIds.length - 2; i >= 0; i--) {
      const currLayout = layouts[chainIds[i]];
      const nextLayout = layouts[chainIds[i + 1]];
      currLayout.subtreeBox = unionRects(currLayout.subtreeBox, nextLayout.subtreeBox);
    }

    return chainIds.length > 0 ? layouts[chainIds[0]].subtreeBox : null;
  }

  let worldBounds: Rect | null = null;

  for (let i = 0; i < rootIds.length; i++) {
    const rid = rootIds[i];
    const rootNode = nodes[rid];
    const subtreeBox = placeChain(rid, rootNode.pos.x, rootNode.pos.y, 0, null, rid);
    if (subtreeBox) {
      worldBounds = worldBounds ? unionRects(worldBounds, subtreeBox) : subtreeBox;
    }
  }

  // Fallback for disconnected cycles so no AST node is ever dropped
  for (let i = 0; i < allNodeIds.length; i++) {
    const id = allNodeIds[i];
    if (!placedSet.has(id)) {
      rootIds.push(id);
      const node = nodes[id];
      const subtreeBox = placeChain(id, node.pos.x, node.pos.y, 0, null, id);
      if (subtreeBox) {
        worldBounds = worldBounds ? unionRects(worldBounds, subtreeBox) : subtreeBox;
      }
    }
  }

  return {
    layouts,
    rootIds,
    visibleBlockIds,
    allPorts,
    worldBounds: worldBounds ?? { x: 0, y: 0, width: 0, height: 0 },
  };
}

/**
 * Computes the visible world-space viewport rectangle expanded by bufferPx on all sides.
 */
export function computeVisibleWorldRect(
  viewportWidth: number,
  viewportHeight: number,
  camera: CanvasCamera,
  bufferPx: number = LAYOUT_METRICS.VIEWPORT_CULL_BUFFER
): Rect {
  const safeZoom = Math.max(0.05, camera.zoom);
  const worldX = -camera.panX / safeZoom;
  const worldY = -camera.panY / safeZoom;
  const worldW = viewportWidth / safeZoom;
  const worldH = viewportHeight / safeZoom;

  return {
    x: worldX - bufferPx,
    y: worldY - bufferPx,
    width: worldW + bufferPx * 2,
    height: worldH + bufferPx * 2,
  };
}

/**
 * Queries the spatial block Quadtree for only the blocks intersecting the visible world viewport
 * (plus any explicitly pinned IDs such as actively dragged or highlighted blocks), preserving z-order.
 */
export function cullVisibleBlockIds(
  blockQuadtree: Quadtree<BlockQuadtreeItem>,
  visibleWorldRect: Rect,
  zOrderIndex: ReadonlyMap<string, number>,
  alwaysIncludeIds?: ReadonlySet<string>
): string[] {
  const hits = blockQuadtree.query(visibleWorldRect);
  const seen = new Set<string>();
  const result: string[] = [];

  for (let i = 0; i < hits.length; i++) {
    const id = hits[i].blockId;
    if (!seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }

  if (alwaysIncludeIds) {
    alwaysIncludeIds.forEach((id) => {
      if (!seen.has(id) && zOrderIndex.has(id)) {
        seen.add(id);
        result.push(id);
      }
    });
  }

  result.sort((a, b) => (zOrderIndex.get(a) ?? 0) - (zOrderIndex.get(b) ?? 0));
  return result;
}
