import type { BlockQuadtreeItem } from './layoutEngine';
import { computeModuleLayout, LAYOUT_METRICS } from './layoutEngine';
import type { QuadtreeItem } from './quadtree';
import { Quadtree } from './quadtree';
import type {
  BlockDefinition,
  BlockInputKind,
  BlockNode,
  ComputedBlockLayout,
  ConnectionPort,
  ModuleAst,
  Point,
  PortKind,
  ProjectAst,
  Rect,
  SnapCandidate,
  SnapMode,
  ValueType,
} from './types';

export interface PortQuadtreeItem extends QuadtreeItem {
  port: ConnectionPort;
}

export function isValueTypeCompatible(source: ValueType, target: ValueType): boolean {
  return source === 'any' || target === 'any' || source === target;
}

export function arePortKindsCompatible(draggedKind: PortKind, targetKind: PortKind): boolean {
  if (draggedKind === 'prev' && (targetKind === 'next' || targetKind === 'branch')) {
    return true;
  }
  if (draggedKind === 'next' && targetKind === 'prev') {
    return true;
  }
  if (draggedKind === 'output' && targetKind === 'input') {
    return true;
  }
  return false;
}

export function buildPortQuadtree(
  allPorts: readonly ConnectionPort[],
  bounds?: Rect
): Quadtree<PortQuadtreeItem> {
  const items: PortQuadtreeItem[] = new Array(allPorts.length);
  for (let i = 0; i < allPorts.length; i++) {
    const port = allPorts[i];
    const r = port.hitRadius;
    items[i] = {
      id: port.id,
      port,
      bounds: {
        x: port.x - r,
        y: port.y - r,
        width: r * 2,
        height: r * 2,
      },
    };
  }
  const qt = new Quadtree<PortQuadtreeItem>(
    bounds ?? { x: 0, y: 0, width: 1000, height: 1000 },
    10,
    8
  );
  qt.rebuild(items, bounds);
  return qt;
}

export function buildBlockQuadtree(
  layouts: Record<string, ComputedBlockLayout>,
  visibleBlockIds: readonly string[],
  bounds?: Rect
): Quadtree<BlockQuadtreeItem> {
  const items: BlockQuadtreeItem[] = [];
  for (let i = 0; i < visibleBlockIds.length; i++) {
    const id = visibleBlockIds[i];
    const layout = layouts[id];
    if (!layout || layout.isHidden) continue;
    items.push({
      id,
      blockId: id,
      bounds: layout.box,
    });
  }
  const qt = new Quadtree<BlockQuadtreeItem>(
    bounds ?? { x: 0, y: 0, width: 1000, height: 1000 },
    10,
    8
  );
  qt.rebuild(items, bounds);
  return qt;
}

/**
 * Collects all block IDs belonging to the subtree rooted at rootBlockId
 * (including embedded inputs, branch children, and the full next-chain).
 */
export function collectSubtreeIds(module: ModuleAst, rootBlockId: string): Set<string> {
  const result = new Set<string>();
  const stack: string[] = [rootBlockId];

  while (stack.length > 0) {
    const id = stack.pop()!;
    if (result.has(id)) continue;
    const node = module.nodes[id];
    if (!node) continue;
    result.add(id);

    if (node.next && module.nodes[node.next]) {
      stack.push(node.next);
    }
    if (node.branches) {
      const bKeys = Object.keys(node.branches);
      for (let i = 0; i < bKeys.length; i++) {
        const cid = node.branches[bKeys[i]];
        if (cid && module.nodes[cid]) {
          stack.push(cid);
        }
      }
    }
    if (node.inputs) {
      const iKeys = Object.keys(node.inputs);
      for (let i = 0; i < iKeys.length; i++) {
        const val = node.inputs[iKeys[i]];
        if (val?.kind === 'block' && val.blockId && module.nodes[val.blockId]) {
          stack.push(val.blockId);
        }
      }
    }
  }

  return result;
}

/**
 * Collects block IDs owned internally by a single block (itself, embedded inputs, and branch bodies),
 * excluding blocks linked via `next`.
 */
function collectOwnedInternalIds(module: ModuleAst, blockId: string): Set<string> {
  const result = new Set<string>();
  const root = module.nodes[blockId];
  if (!root) return result;
  result.add(blockId);

  const stack: string[] = [];
  if (root.branches) {
    const bKeys = Object.keys(root.branches);
    for (let i = 0; i < bKeys.length; i++) {
      const cid = root.branches[bKeys[i]];
      if (cid && module.nodes[cid]) stack.push(cid);
    }
  }
  if (root.inputs) {
    const iKeys = Object.keys(root.inputs);
    for (let i = 0; i < iKeys.length; i++) {
      const val = root.inputs[iKeys[i]];
      if (val?.kind === 'block' && val.blockId && module.nodes[val.blockId]) {
        stack.push(val.blockId);
      }
    }
  }

  while (stack.length > 0) {
    const id = stack.pop()!;
    if (result.has(id)) continue;
    const node = module.nodes[id];
    if (!node) continue;
    result.add(id);

    if (node.next && module.nodes[node.next]) stack.push(node.next);
    if (node.branches) {
      const bKeys = Object.keys(node.branches);
      for (let i = 0; i < bKeys.length; i++) {
        const cid = node.branches[bKeys[i]];
        if (cid && module.nodes[cid]) stack.push(cid);
      }
    }
    if (node.inputs) {
      const iKeys = Object.keys(node.inputs);
      for (let i = 0; i < iKeys.length; i++) {
        const val = node.inputs[iKeys[i]];
        if (val?.kind === 'block' && val.blockId && module.nodes[val.blockId]) {
          stack.push(val.blockId);
        }
      }
    }
  }

  return result;
}

export function findChainTailId(module: ModuleAst, headId: string): string {
  const visited = new Set<string>();
  let curr = headId;
  while (curr && module.nodes[curr] && !visited.has(curr)) {
    visited.add(curr);
    const nextId = module.nodes[curr].next;
    if (!nextId || !module.nodes[nextId] || visited.has(nextId)) {
      return curr;
    }
    curr = nextId;
  }
  return headId;
}

export interface FindSnapCandidateParams {
  module: ModuleAst;
  definitions: Record<string, BlockDefinition>;
  layouts: Record<string, ComputedBlockLayout>;
  portQuadtree: Quadtree<PortQuadtreeItem>;
  draggedBlockId: string;
  deltaX: number;
  deltaY: number;
}

/**
 * Queries candidate magnetic snap ports in O(log N) via the 2D Port Quadtree,
 * applying shape, port-kind, and ValueType compatibility rules.
 */
export function findSnapCandidate(params: FindSnapCandidateParams): SnapCandidate | null {
  const { module, definitions, layouts, portQuadtree, draggedBlockId, deltaX, deltaY } = params;
  const draggedNode = module.nodes[draggedBlockId];
  const draggedLayout = layouts[draggedBlockId];
  if (!draggedNode || !draggedLayout || draggedLayout.isHidden) {
    return null;
  }

  const draggedDef = definitions[draggedNode.type];
  const excludedIds = collectSubtreeIds(module, draggedBlockId);
  const tailId = findChainTailId(module, draggedBlockId);
  const tailLayout = layouts[tailId];

  const activeDraggedPorts: ConnectionPort[] = [];
  for (let i = 0; i < draggedLayout.ports.length; i++) {
    const p = draggedLayout.ports[i];
    if (p.kind === 'prev' || p.kind === 'output') {
      activeDraggedPorts.push(p);
    }
  }
  if (tailLayout) {
    for (let i = 0; i < tailLayout.ports.length; i++) {
      const p = tailLayout.ports[i];
      if (p.kind === 'next') {
        activeDraggedPorts.push(p);
      }
    }
  }

  let bestCandidate: SnapCandidate | null = null;
  let bestDistance = Infinity;

  for (let i = 0; i < activeDraggedPorts.length; i++) {
    const dp = activeDraggedPorts[i];
    const px = dp.x + deltaX;
    const py = dp.y + deltaY;
    const searchRadius = Math.max(dp.hitRadius, 32);

    const hits = portQuadtree.query({
      x: px - searchRadius,
      y: py - searchRadius,
      width: searchRadius * 2,
      height: searchRadius * 2,
    });

    for (let j = 0; j < hits.length; j++) {
      const tp = hits[j].port;
      if (excludedIds.has(tp.blockId)) continue;
      if (!arePortKindsCompatible(dp.kind, tp.kind)) continue;
      if (!isValueTypeCompatible(dp.valueType, tp.valueType)) continue;

      // Enforce boolean capsule strictly embedding into boolean or any slots
      if (
        draggedDef?.shape === 'boolean' &&
        tp.kind === 'input' &&
        tp.valueType !== 'boolean' &&
        tp.valueType !== 'any'
      ) {
        continue;
      }

      const targetLayout = layouts[tp.blockId];
      if (!targetLayout || targetLayout.isHidden) continue;

      // Only allow prepending above top-level root stacks (attached children snap via parent next/branch)
      if (dp.kind === 'next' && tp.kind === 'prev' && targetLayout.parentId !== null) {
        continue;
      }

      const dist = Math.hypot(px - tp.x, py - tp.y);
      const maxDist = Math.max(dp.hitRadius, tp.hitRadius);
      if (dist > maxDist || dist >= bestDistance) continue;

      let snapMode: SnapMode;
      let ghostX: number;
      let ghostY: number;

      if (dp.kind === 'prev' && tp.kind === 'next') {
        snapMode = 'after-next';
        ghostX = targetLayout.box.x;
        ghostY = targetLayout.box.y + targetLayout.box.height;
      } else if (dp.kind === 'prev' && tp.kind === 'branch' && tp.slotName) {
        snapMode = 'into-branch';
        ghostX = targetLayout.box.x + LAYOUT_METRICS.SPINE_WIDTH;
        ghostY = targetLayout.box.y + (targetLayout.branchOffsets[tp.slotName] ?? targetLayout.headerHeight);
      } else if (dp.kind === 'next' && tp.kind === 'prev' && tailLayout) {
        snapMode = 'before-prev';
        const chainHeight = tailLayout.box.y + tailLayout.box.height - draggedLayout.box.y;
        ghostX = targetLayout.box.x;
        ghostY = targetLayout.box.y - chainHeight;
      } else if (dp.kind === 'output' && tp.kind === 'input' && tp.slotName) {
        const slotRect = targetLayout.slotRects[tp.slotName];
        if (!slotRect) continue;
        snapMode = 'into-input';
        ghostX = slotRect.x;
        ghostY = slotRect.y;
      } else {
        continue;
      }

      bestDistance = dist;
      bestCandidate = {
        draggedBlockId,
        draggedPort: { ...dp, x: px, y: py },
        targetPort: tp,
        distance: dist,
        ghostOffset: { x: ghostX, y: ghostY },
        snapMode,
      };
    }
  }

  return bestCandidate;
}

function getSlotDefaultValue(
  parentNode: BlockNode,
  slotName: string,
  definitions: Record<string, BlockDefinition>
): string {
  const def = definitions[parentNode.type];
  const slot = def?.slots?.find((s) => s.name === slotName);
  return slot?.defaultValue ?? '';
}

function updateActiveModule(
  ast: ProjectAst,
  activeModuleId: string,
  updater: (mod: ModuleAst) => ModuleAst
): ProjectAst {
  let changed = false;
  const nextModules = ast.modules.map((mod) => {
    if (mod.id !== activeModuleId) return mod;
    const updated = updater(mod);
    if (updated !== mod) changed = true;
    return updated;
  });
  if (!changed) return ast;
  return {
    ...ast,
    modules: nextModules,
  };
}

/**
 * Pure immutable detach: severs any incoming next, branch, or embedded input link pointing to blockId
 * and optionally updates blockId's root position.
 */
export function detachBlockFromModule(
  module: ModuleAst,
  blockId: string,
  definitions: Record<string, BlockDefinition>,
  newPos?: Point
): ModuleAst {
  const target = module.nodes[blockId];
  if (!target) return module;

  const nextNodes: Record<string, BlockNode> = { ...module.nodes };
  let mutated = false;

  const nodeIds = Object.keys(nextNodes);
  for (let i = 0; i < nodeIds.length; i++) {
    const id = nodeIds[i];
    if (id === blockId) continue;
    const node = nextNodes[id];
    let updatedNode = node;

    if (node.next === blockId) {
      updatedNode = { ...updatedNode, next: null };
    }

    if (node.branches) {
      let branchChanged = false;
      const nextBranches: Record<string, string | null> = { ...node.branches };
      const bKeys = Object.keys(nextBranches);
      for (let b = 0; b < bKeys.length; b++) {
        if (nextBranches[bKeys[b]] === blockId) {
          nextBranches[bKeys[b]] = null;
          branchChanged = true;
        }
      }
      if (branchChanged) {
        updatedNode = { ...updatedNode, branches: nextBranches };
      }
    }

    if (node.inputs) {
      let inputChanged = false;
      const nextInputs = { ...node.inputs };
      const iKeys = Object.keys(nextInputs);
      for (let k = 0; k < iKeys.length; k++) {
        const key = iKeys[k];
        const val = nextInputs[key];
        if (val?.kind === 'block' && val.blockId === blockId) {
          nextInputs[key] = {
            kind: 'literal',
            value: getSlotDefaultValue(node, key, definitions),
          };
          inputChanged = true;
        }
      }
      if (inputChanged) {
        updatedNode = { ...updatedNode, inputs: nextInputs };
      }
    }

    if (updatedNode !== node) {
      nextNodes[id] = updatedNode;
      mutated = true;
    }
  }

  if (newPos && (target.pos.x !== newPos.x || target.pos.y !== newPos.y)) {
    nextNodes[blockId] = {
      ...nextNodes[blockId],
      pos: { x: newPos.x, y: newPos.y },
    };
    mutated = true;
  }

  if (!mutated) return module;
  return {
    ...module,
    nodes: nextNodes,
  };
}

/**
 * Performs an atomic AST restructuring for a validated SnapCandidate:
 * detaches the dragged block from any previous parent, attaches it to the target port,
 * splices existing chains cleanly, and ejects any displaced embedded expression block safely.
 */
export function applySnapToModule(
  module: ModuleAst,
  candidate: SnapCandidate,
  definitions: Record<string, BlockDefinition>,
  layouts?: Record<string, ComputedBlockLayout>
): ModuleAst {
  const { draggedBlockId, targetPort, snapMode, ghostOffset } = candidate;
  if (!module.nodes[draggedBlockId] || !module.nodes[targetPort.blockId]) {
    return module;
  }

  // Prevent AST cycles defensively
  const draggedSubtree = collectSubtreeIds(module, draggedBlockId);
  if (draggedSubtree.has(targetPort.blockId)) {
    return module;
  }

  // Step 1: Detach dragged block from any old parent
  const detached = detachBlockFromModule(module, draggedBlockId, definitions, ghostOffset);
  const nextNodes: Record<string, BlockNode> = { ...detached.nodes };
  const targetNode = nextNodes[targetPort.blockId];
  const draggedNode = nextNodes[draggedBlockId];
  const tailId = findChainTailId(detached, draggedBlockId);
  const tailNode = nextNodes[tailId];

  if (snapMode === 'after-next') {
    const oldNext = targetNode.next ?? null;
    nextNodes[targetPort.blockId] = {
      ...targetNode,
      next: draggedBlockId,
    };
    if (oldNext && oldNext !== draggedBlockId && tailNode) {
      nextNodes[tailId] = {
        ...nextNodes[tailId],
        next: oldNext,
      };
    }
  } else if (snapMode === 'into-branch' && targetPort.slotName) {
    const branchName = targetPort.slotName;
    const oldBranchHead = targetNode.branches?.[branchName] ?? null;
    nextNodes[targetPort.blockId] = {
      ...targetNode,
      branches: {
        ...(targetNode.branches ?? {}),
        [branchName]: draggedBlockId,
      },
    };
    if (oldBranchHead && oldBranchHead !== draggedBlockId && tailNode) {
      nextNodes[tailId] = {
        ...nextNodes[tailId],
        next: oldBranchHead,
      };
    }
  } else if (snapMode === 'before-prev') {
    nextNodes[draggedBlockId] = {
      ...draggedNode,
      pos: { x: ghostOffset.x, y: ghostOffset.y },
    };
    if (tailNode) {
      nextNodes[tailId] = {
        ...nextNodes[tailId],
        next: targetPort.blockId,
      };
    }
  } else if (snapMode === 'into-input' && targetPort.slotName) {
    const slotName = targetPort.slotName;
    const existingInput = targetNode.inputs?.[slotName];
    if (
      existingInput?.kind === 'block' &&
      existingInput.blockId &&
      existingInput.blockId !== draggedBlockId &&
      nextNodes[existingInput.blockId]
    ) {
      // Eject displaced expression block cleanly nearby so it is never lost
      const targetBox = layouts?.[targetPort.blockId]?.box;
      const ejectPos: Point = targetBox
        ? { x: targetBox.x + targetBox.width + 24, y: targetBox.y + 12 }
        : { x: targetNode.pos.x + 180, y: targetNode.pos.y + 24 };
      nextNodes[existingInput.blockId] = {
        ...nextNodes[existingInput.blockId],
        pos: ejectPos,
      };
    }

    nextNodes[targetPort.blockId] = {
      ...targetNode,
      inputs: {
        ...(targetNode.inputs ?? {}),
        [slotName]: {
          kind: 'block',
          blockId: draggedBlockId,
        },
      },
    };
  }

  return {
    ...detached,
    nodes: nextNodes,
  };
}

export function detachBlockFromAst(
  ast: ProjectAst,
  activeModuleId: string,
  blockId: string,
  definitions: Record<string, BlockDefinition>,
  newPos?: Point
): ProjectAst {
  return updateActiveModule(ast, activeModuleId, (mod) =>
    detachBlockFromModule(mod, blockId, definitions, newPos)
  );
}

export function applySnapToAst(
  ast: ProjectAst,
  activeModuleId: string,
  candidate: SnapCandidate,
  definitions: Record<string, BlockDefinition>,
  layouts?: Record<string, ComputedBlockLayout>
): ProjectAst {
  return updateActiveModule(ast, activeModuleId, (mod) =>
    applySnapToModule(mod, candidate, definitions, layouts)
  );
}

export function moveBlocksInAst(
  ast: ProjectAst,
  activeModuleId: string,
  moves: Record<string, Point>,
  definitions: Record<string, BlockDefinition>,
  detachMovedIds = false
): ProjectAst {
  const moveIds = Object.keys(moves);
  if (moveIds.length === 0) return ast;

  return updateActiveModule(ast, activeModuleId, (mod) => {
    let working = mod;
    if (detachMovedIds) {
      for (let i = 0; i < moveIds.length; i++) {
        const id = moveIds[i];
        working = detachBlockFromModule(working, id, definitions, moves[id]);
      }
      return working;
    }

    const nextNodes: Record<string, BlockNode> = { ...working.nodes };
    let changed = false;
    for (let i = 0; i < moveIds.length; i++) {
      const id = moveIds[i];
      const existing = nextNodes[id];
      const pos = moves[id];
      if (existing && (existing.pos.x !== pos.x || existing.pos.y !== pos.y)) {
        nextNodes[id] = { ...existing, pos: { x: pos.x, y: pos.y } };
        changed = true;
      }
    }
    return changed ? { ...working, nodes: nextNodes } : working;
  });
}

let idCounter = 1;
function generateUniqueBlockId(nodes: Record<string, BlockNode>, prefix = 'blk'): string {
  let candidate = `${prefix}_${Date.now().toString(36)}_${(idCounter++).toString(36)}`;
  while (nodes[candidate]) {
    candidate = `${prefix}_${Date.now().toString(36)}_${(idCounter++).toString(36)}`;
  }
  return candidate;
}

export function duplicateBlockSubtreeInAst(
  ast: ProjectAst,
  activeModuleId: string,
  blockId: string,
  layouts: Record<string, ComputedBlockLayout>,
  offset: Point = { x: 28, y: 28 }
): { ast: ProjectAst; duplicatedRootId: string | null } {
  let duplicatedRootId: string | null = null;

  const nextAst = updateActiveModule(ast, activeModuleId, (mod) => {
    if (!mod.nodes[blockId]) return mod;
    const subtreeIds = collectSubtreeIds(mod, blockId);
    const nextNodes: Record<string, BlockNode> = { ...mod.nodes };
    const idMap = new Map<string, string>();

    subtreeIds.forEach((oldId) => {
      const newId = generateUniqueBlockId(nextNodes);
      idMap.set(oldId, newId);
      // Reserve ID immediately so subsequent generated IDs remain unique
      nextNodes[newId] = mod.nodes[oldId];
    });

    const sourceLayout = layouts[blockId];
    const basePos: Point = sourceLayout
      ? { x: sourceLayout.box.x + offset.x, y: sourceLayout.box.y + offset.y }
      : { x: mod.nodes[blockId].pos.x + offset.x, y: mod.nodes[blockId].pos.y + offset.y };

    subtreeIds.forEach((oldId) => {
      const orig = mod.nodes[oldId];
      const newId = idMap.get(oldId)!;

      let clonedInputs: BlockNode['inputs'];
      if (orig.inputs) {
        clonedInputs = {};
        const iKeys = Object.keys(orig.inputs);
        for (let i = 0; i < iKeys.length; i++) {
          const k = iKeys[i];
          const val = orig.inputs[k];
          if (val.kind === 'block' && val.blockId && idMap.has(val.blockId)) {
            clonedInputs[k] = { kind: 'block', blockId: idMap.get(val.blockId) };
          } else {
            clonedInputs[k] = { ...val };
          }
        }
      }

      let clonedBranches: BlockNode['branches'];
      if (orig.branches) {
        clonedBranches = {};
        const bKeys = Object.keys(orig.branches);
        for (let i = 0; i < bKeys.length; i++) {
          const k = bKeys[i];
          const cid = orig.branches[k];
          clonedBranches[k] = cid && idMap.has(cid) ? idMap.get(cid)! : null;
        }
      }

      const clonedNext =
        orig.next && idMap.has(orig.next) ? idMap.get(orig.next)! : null;

      nextNodes[newId] = {
        ...orig,
        id: newId,
        pos: oldId === blockId ? basePos : { x: orig.pos.x + offset.x, y: orig.pos.y + offset.y },
        inputs: clonedInputs,
        branches: clonedBranches,
        next: clonedNext,
      };
    });

    duplicatedRootId = idMap.get(blockId) ?? null;
    return { ...mod, nodes: nextNodes };
  });

  return { ast: nextAst, duplicatedRootId };
}

export function deleteBlocksInAst(
  ast: ProjectAst,
  activeModuleId: string,
  blockIds: readonly string[],
  definitions: Record<string, BlockDefinition>,
  layouts?: Record<string, ComputedBlockLayout>
): ProjectAst {
  if (blockIds.length === 0) return ast;

  return updateActiveModule(ast, activeModuleId, (mod) => {
    const toRemove = new Set<string>();
    for (let i = 0; i < blockIds.length; i++) {
      const owned = collectOwnedInternalIds(mod, blockIds[i]);
      owned.forEach((id) => toRemove.add(id));
    }
    if (toRemove.size === 0) return mod;

    const nextNodes: Record<string, BlockNode> = { ...mod.nodes };

    // Rewire any surviving parent or surviving `next` continuation cleanly
    const survivingIds = Object.keys(nextNodes).filter((id) => !toRemove.has(id));
    const findFirstSurvivingNext = (startId: string | null | undefined): string | null => {
      let curr = startId ?? null;
      const guard = new Set<string>();
      while (curr && nextNodes[curr] && !guard.has(curr)) {
        guard.add(curr);
        if (!toRemove.has(curr)) return curr;
        curr = nextNodes[curr].next ?? null;
      }
      return null;
    };

    for (let i = 0; i < survivingIds.length; i++) {
      const id = survivingIds[i];
      const node = nextNodes[id];
      let updated = node;

      if (node.next && toRemove.has(node.next)) {
        const spliced = findFirstSurvivingNext(node.next);
        updated = { ...updated, next: spliced };
      }

      if (node.branches) {
        let bChanged = false;
        const nextBranches: Record<string, string | null> = { ...node.branches };
        const bKeys = Object.keys(nextBranches);
        for (let b = 0; b < bKeys.length; b++) {
          const key = bKeys[b];
          const cid = nextBranches[key];
          if (cid && toRemove.has(cid)) {
            nextBranches[key] = findFirstSurvivingNext(cid);
            bChanged = true;
          }
        }
        if (bChanged) {
          updated = { ...updated, branches: nextBranches };
        }
      }

      if (node.inputs) {
        let iChanged = false;
        const nextInputs = { ...node.inputs };
        const iKeys = Object.keys(nextInputs);
        for (let k = 0; k < iKeys.length; k++) {
          const key = iKeys[k];
          const val = nextInputs[key];
          if (val?.kind === 'block' && val.blockId && toRemove.has(val.blockId)) {
            nextInputs[key] = {
              kind: 'literal',
              value: getSlotDefaultValue(node, key, definitions),
            };
            iChanged = true;
          }
        }
        if (iChanged) {
          updated = { ...updated, inputs: nextInputs };
        }
      }

      if (updated !== node) {
        nextNodes[id] = updated;
      }
    }

    // Preserve world position of any newly orphaned surviving next-head
    toRemove.forEach((removedId) => {
      const removed = mod.nodes[removedId];
      if (removed?.next && !toRemove.has(removed.next) && nextNodes[removed.next]) {
        const nextLayout = layouts?.[removed.next];
        if (nextLayout) {
          nextNodes[removed.next] = {
            ...nextNodes[removed.next],
            pos: { x: nextLayout.box.x, y: nextLayout.box.y },
          };
        }
      }
    });

    toRemove.forEach((id) => {
      delete nextNodes[id];
    });

    return { ...mod, nodes: nextNodes };
  });
}

export function toggleBlockDisabledInAst(
  ast: ProjectAst,
  activeModuleId: string,
  blockId: string
): ProjectAst {
  return updateActiveModule(ast, activeModuleId, (mod) => {
    const node = mod.nodes[blockId];
    if (!node) return mod;
    return {
      ...mod,
      nodes: {
        ...mod.nodes,
        [blockId]: {
          ...node,
          disabled: !node.disabled,
        },
      },
    };
  });
}

export function toggleBlockCollapsedInAst(
  ast: ProjectAst,
  activeModuleId: string,
  blockId: string
): ProjectAst {
  return updateActiveModule(ast, activeModuleId, (mod) => {
    const node = mod.nodes[blockId];
    if (!node) return mod;
    return {
      ...mod,
      nodes: {
        ...mod.nodes,
        [blockId]: {
          ...node,
          collapsed: !node.collapsed,
        },
      },
    };
  });
}

export function updateBlockInputInAst(
  ast: ProjectAst,
  activeModuleId: string,
  blockId: string,
  slotName: string,
  value: string,
  kind: Exclude<BlockInputKind, 'block'> = 'literal'
): ProjectAst {
  return updateActiveModule(ast, activeModuleId, (mod) => {
    const node = mod.nodes[blockId];
    if (!node) return mod;
    const prevVal = node.inputs?.[slotName];
    if (prevVal && prevVal.kind === kind && prevVal.value === value) {
      return mod;
    }
    return {
      ...mod,
      nodes: {
        ...mod.nodes,
        [blockId]: {
          ...node,
          inputs: {
            ...(node.inputs ?? {}),
            [slotName]: { kind, value },
          },
        },
      },
    };
  });
}

export interface AutoArrangeOptions {
  startX?: number;
  startY?: number;
  gapX?: number;
  gapY?: number;
  maxRowWidth?: number;
}

/**
 * Arranges all top-level stacks cleanly using their exact computed `subtreeBox` dimensions,
 * guaranteeing zero overlap between any two stacks.
 */
export function autoArrangeAst(
  ast: ProjectAst,
  activeModuleId: string,
  definitions: Record<string, BlockDefinition>,
  options: AutoArrangeOptions = {}
): ProjectAst {
  const startX = options.startX ?? 48;
  const startY = options.startY ?? 48;
  const gapX = options.gapX ?? 48;
  const gapY = options.gapY ?? 48;

  return updateActiveModule(ast, activeModuleId, (mod) => {
    const layoutRes = computeModuleLayout(mod, definitions);
    if (layoutRes.rootIds.length === 0) return mod;

    // Sort hat blocks first, then preserve intuitive top-to-bottom / left-to-right reading order
    const orderedRoots = [...layoutRes.rootIds].sort((a, b) => {
      const defA = definitions[mod.nodes[a]?.type];
      const defB = definitions[mod.nodes[b]?.type];
      const isHatA = defA?.shape === 'hat' ? 0 : 1;
      const isHatB = defB?.shape === 'hat' ? 0 : 1;
      if (isHatA !== isHatB) return isHatA - isHatB;
      const posA = mod.nodes[a].pos;
      const posB = mod.nodes[b].pos;
      if (Math.abs(posA.y - posB.y) > 40) return posA.y - posB.y;
      return posA.x - posB.x;
    });

    let totalArea = 0;
    let maxSingleWidth = 0;
    for (let i = 0; i < orderedRoots.length; i++) {
      const sub = layoutRes.layouts[orderedRoots[i]]?.subtreeBox;
      if (!sub) continue;
      totalArea += (sub.width + gapX) * (sub.height + gapY);
      if (sub.width > maxSingleWidth) maxSingleWidth = sub.width;
    }

    const rowLimit =
      options.maxRowWidth ?? Math.max(960, maxSingleWidth + gapX, Math.sqrt(totalArea) * 1.45);

    const nextNodes: Record<string, BlockNode> = { ...mod.nodes };
    let cursorX = startX;
    let cursorY = startY;
    let rowMaxHeight = 0;

    for (let i = 0; i < orderedRoots.length; i++) {
      const rid = orderedRoots[i];
      const layout = layoutRes.layouts[rid];
      if (!layout) continue;
      const sub = layout.subtreeBox;

      if (cursorX > startX && cursorX + sub.width > startX + rowLimit) {
        cursorX = startX;
        cursorY += rowMaxHeight + gapY;
        rowMaxHeight = 0;
      }

      // Account for any slight offset between root box and subtreeBox origin
      const offsetX = layout.box.x - sub.x;
      const offsetY = layout.box.y - sub.y;

      nextNodes[rid] = {
        ...nextNodes[rid],
        pos: {
          x: Math.round(cursorX + offsetX),
          y: Math.round(cursorY + offsetY),
        },
      };

      cursorX += sub.width + gapX;
      if (sub.height > rowMaxHeight) {
        rowMaxHeight = sub.height;
      }
    }

    return {
      ...mod,
      nodes: nextNodes,
    };
  });
}
