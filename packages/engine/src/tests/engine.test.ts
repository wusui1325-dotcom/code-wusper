import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  applySnapToModule,
  autoArrangeAst,
  buildBlockQuadtree,
  buildBlockSvgPath,
  buildPortQuadtree,
  clearMeasureCache,
  computeModuleLayout,
  computeVisibleWorldRect,
  cullVisibleBlockIds,
  DEFAULT_HISTORY_LIMIT,
  deleteBlocksInAst,
  detachBlockFromModule,
  duplicateBlockSubtreeInAst,
  findSnapCandidate,
  HistoryManager,
  isValueTypeCompatible,
  LAYOUT_METRICS,
  PegboardCanvas,
  Quadtree,
  rectContains,
  rectsIntersect,
  rectsStrictlyOverlap,
} from '../index';
import type {
  BlockDefinition,
  BlockNode,
  ModuleAst,
  ProjectAst,
  Rect,
} from '../index';

const TEST_DEFINITIONS: Record<string, BlockDefinition> = {
  'evt.start': {
    type: 'evt.start',
    category: 'events',
    label: '當程式啟動',
    shape: 'hat',
    accentColor: '#111827',
  },
  'ctrl.if_else': {
    type: 'ctrl.if_else',
    category: 'control',
    label: '如果 {cond} 則',
    shape: 'c-block',
    accentColor: '#2563eb',
    slots: [
      {
        name: 'cond',
        label: '條件',
        valueType: 'boolean',
        kind: 'input',
        defaultValue: 'true',
      },
    ],
    branches: [
      { name: 'then', label: '執行' },
      { name: 'else', label: '否則' },
    ],
  },
  'ctrl.repeat': {
    type: 'ctrl.repeat',
    category: 'control',
    label: '重複 {count} 次',
    shape: 'c-block',
    accentColor: '#7c3aed',
    slots: [
      {
        name: 'count',
        label: '次數',
        valueType: 'number',
        kind: 'input',
        defaultValue: '10',
      },
    ],
    branches: [{ name: 'body', label: '執行' }],
  },
  'stmt.multi_field': {
    type: 'stmt.multi_field',
    category: 'data',
    label: '設定屬性',
    shape: 'statement',
    accentColor: '#059669',
    slots: [
      { name: 'target', label: '目標', valueType: 'string', kind: 'field', defaultValue: 'itemA' },
      {
        name: 'mode',
        label: '模式',
        valueType: 'string',
        kind: 'select',
        defaultValue: 'add',
        options: [
          { label: '累加', value: 'add' },
          { label: '覆寫', value: 'set' },
        ],
      },
      { name: 'amount', label: '數值', valueType: 'number', kind: 'input', defaultValue: '42' },
    ],
  },
  'stmt.simple': {
    type: 'stmt.simple',
    category: 'io',
    label: '輸出 {msg}',
    shape: 'statement',
    accentColor: '#0f172a',
    slots: [
      { name: 'msg', label: '內容', valueType: 'any', kind: 'input', defaultValue: 'hello' },
    ],
  },
  'expr.math_add': {
    type: 'expr.math_add',
    category: 'math',
    label: '{a} + {b}',
    shape: 'expression',
    returnType: 'number',
    accentColor: '#d97706',
    slots: [
      { name: 'a', valueType: 'number', kind: 'input', defaultValue: '12' },
      { name: 'b', valueType: 'number', kind: 'input', defaultValue: '34' },
    ],
  },
  'expr.text_lit': {
    type: 'expr.text_lit',
    category: 'text',
    label: '文字 {val}',
    shape: 'expression',
    returnType: 'string',
    accentColor: '#0891b2',
    slots: [
      { name: 'val', valueType: 'string', kind: 'field', defaultValue: 'sample' },
    ],
  },
  'bool.compare': {
    type: 'bool.compare',
    category: 'logic',
    label: '{lhs} > {rhs}',
    shape: 'boolean',
    returnType: 'boolean',
    accentColor: '#dc2626',
    slots: [
      { name: 'lhs', valueType: 'number', kind: 'input', defaultValue: '100' },
      { name: 'rhs', valueType: 'number', kind: 'input', defaultValue: '50' },
    ],
  },
};

function makeProject(nodes: Record<string, BlockNode>): ProjectAst {
  return {
    schemaVersion: '1.0.0',
    modules: [
      {
        id: 'mod_main',
        name: 'main',
        nodes,
      },
    ],
  };
}

describe('Dynamic Bounding Box & Two-Phase Recursive Layout Engine', () => {
  it('lays out hat + double-nested c-block + embedded expressions + multi-field statement with zero overlap and zero gap', () => {
    clearMeasureCache();

    const mod: ModuleAst = {
      id: 'mod_main',
      name: 'main',
      nodes: {
        hat_1: {
          id: 'hat_1',
          type: 'evt.start',
          pos: { x: 80, y: 60 },
          next: 'outer_if',
        },
        outer_if: {
          id: 'outer_if',
          type: 'ctrl.if_else',
          pos: { x: 0, y: 0 },
          inputs: {
            cond: { kind: 'block', blockId: 'cond_cmp' },
          },
          branches: {
            then: 'inner_repeat',
            else: null, // empty branch must keep MIN_BRANCH_HEIGHT (36px)
          },
          next: 'after_stmt',
        },
        cond_cmp: {
          id: 'cond_cmp',
          type: 'bool.compare',
          pos: { x: 0, y: 0 },
          inputs: {
            lhs: { kind: 'block', blockId: 'nested_add' },
            rhs: { kind: 'literal', value: '50' },
          },
        },
        nested_add: {
          id: 'nested_add',
          type: 'expr.math_add',
          pos: { x: 0, y: 0 },
          inputs: {
            a: { kind: 'literal', value: '128' },
            b: { kind: 'literal', value: '256' },
          },
        },
        inner_repeat: {
          id: 'inner_repeat',
          type: 'ctrl.repeat',
          pos: { x: 0, y: 0 },
          inputs: {
            count: { kind: 'literal', value: '5' },
          },
          branches: {
            body: 'multi_stmt',
          },
          next: null,
        },
        multi_stmt: {
          id: 'multi_stmt',
          type: 'stmt.multi_field',
          pos: { x: 0, y: 0 },
          inputs: {
            target: { kind: 'field', value: 'velocityX' },
            mode: { kind: 'field', value: 'add' },
            amount: { kind: 'block', blockId: 'inline_add' },
          },
          next: null,
        },
        inline_add: {
          id: 'inline_add',
          type: 'expr.math_add',
          pos: { x: 0, y: 0 },
          inputs: {
            a: { kind: 'literal', value: '10' },
            b: { kind: 'literal', value: '20' },
          },
        },
        after_stmt: {
          id: 'after_stmt',
          type: 'stmt.simple',
          pos: { x: 0, y: 0 },
          inputs: {
            msg: { kind: 'literal', value: '完成運算' },
          },
          next: null,
        },
      },
    };

    const res = computeModuleLayout(mod, TEST_DEFINITIONS);
    expect(res.rootIds).toEqual(['hat_1']);

    const hat = res.layouts.hat_1;
    const outerIf = res.layouts.outer_if;
    const condCmp = res.layouts.cond_cmp;
    const nestedAdd = res.layouts.nested_add;
    const innerRepeat = res.layouts.inner_repeat;
    const multiStmt = res.layouts.multi_stmt;
    const inlineAdd = res.layouts.inline_add;
    const afterStmt = res.layouts.after_stmt;

    // 1. Next-chain exact interlocking: zero gap and zero overlap
    expect(hat.box.x).toBe(80);
    expect(hat.box.y).toBe(60);
    expect(outerIf.box.x).toBe(hat.box.x);
    expect(outerIf.box.y).toBe(hat.box.y + hat.box.height);
    expect(afterStmt.box.x).toBe(outerIf.box.x);
    expect(afterStmt.box.y).toBe(outerIf.box.y + outerIf.box.height);
    expect(rectsStrictlyOverlap(hat.box, outerIf.box)).toBe(false);
    expect(rectsStrictlyOverlap(outerIf.box, afterStmt.box)).toBe(false);

    // 2. Embedded expressions dynamically stretch parent slot & header without overlap
    expect(condCmp.box).toEqual(outerIf.slotRects.cond);
    expect(nestedAdd.box).toEqual(condCmp.slotRects.lhs);
    expect(inlineAdd.box).toEqual(multiStmt.slotRects.amount);
    expect(rectContains(outerIf.box, condCmp.box)).toBe(true);
    expect(rectContains(condCmp.box, nestedAdd.box)).toBe(true);
    expect(rectContains(multiStmt.box, inlineAdd.box)).toBe(true);
    expect(outerIf.headerHeight).toBeGreaterThan(condCmp.box.height);
    expect(condCmp.headerHeight).toBeGreaterThan(nestedAdd.box.height);

    // 3. Multi-field statement slots are strictly non-overlapping & contained inside box
    const multiSlots = [
      multiStmt.slotRects.target,
      multiStmt.slotRects.mode,
      multiStmt.slotRects.amount,
    ];
    for (let i = 0; i < multiSlots.length; i++) {
      expect(rectContains(multiStmt.box, multiSlots[i])).toBe(true);
      for (let j = i + 1; j < multiSlots.length; j++) {
        expect(rectsStrictlyOverlap(multiSlots[i], multiSlots[j])).toBe(false);
      }
    }

    // 4. Double-nested C-block exact cavity geometry & zero overlap with solid jaws/spines
    expect(innerRepeat.box.x).toBe(outerIf.box.x + LAYOUT_METRICS.SPINE_WIDTH);
    expect(innerRepeat.box.y).toBe(outerIf.box.y + outerIf.branchOffsets.then);
    expect(multiStmt.box.x).toBe(innerRepeat.box.x + LAYOUT_METRICS.SPINE_WIDTH);
    expect(multiStmt.box.y).toBe(innerRepeat.box.y + innerRepeat.branchOffsets.body);

    // Empty else branch retains exact minimum height 36px
    expect(outerIf.branchHeights.else).toBe(LAYOUT_METRICS.MIN_BRANCH_HEIGHT);
    expect(LAYOUT_METRICS.MIN_BRANCH_HEIGHT).toBe(36);

    // Verify solid structural parts of outerIf (header, spine, else-divider, footer) never overlap innerRepeat
    const outerHeaderRect: Rect = {
      x: outerIf.box.x,
      y: outerIf.box.y,
      width: outerIf.box.width,
      height: outerIf.headerHeight,
    };
    const outerSpineRect: Rect = {
      x: outerIf.box.x,
      y: outerIf.box.y,
      width: LAYOUT_METRICS.SPINE_WIDTH,
      height: outerIf.box.height,
    };
    const elseBranchInfo = outerIf.branches.find((b) => b.name === 'else')!;
    const outerDividerRect: Rect = {
      x: outerIf.box.x,
      y: outerIf.box.y + elseBranchInfo.dividerOffsetY!,
      width: outerIf.box.width,
      height: elseBranchInfo.dividerHeight,
    };
    const outerFooterRect: Rect = {
      x: outerIf.box.x,
      y: outerIf.box.y + outerIf.box.height - LAYOUT_METRICS.FOOTER_HEIGHT,
      width: outerIf.box.width,
      height: LAYOUT_METRICS.FOOTER_HEIGHT,
    };

    for (const solidPart of [outerHeaderRect, outerSpineRect, outerDividerRect, outerFooterRect]) {
      expect(rectsStrictlyOverlap(solidPart, innerRepeat.box)).toBe(false);
      expect(rectsStrictlyOverlap(solidPart, multiStmt.box)).toBe(false);
    }

    // Verify solid structural parts of innerRepeat never overlap multiStmt
    const innerHeaderRect: Rect = {
      x: innerRepeat.box.x,
      y: innerRepeat.box.y,
      width: innerRepeat.box.width,
      height: innerRepeat.headerHeight,
    };
    const innerSpineRect: Rect = {
      x: innerRepeat.box.x,
      y: innerRepeat.box.y,
      width: LAYOUT_METRICS.SPINE_WIDTH,
      height: innerRepeat.box.height,
    };
    const innerFooterRect: Rect = {
      x: innerRepeat.box.x,
      y: innerRepeat.box.y + innerRepeat.box.height - LAYOUT_METRICS.FOOTER_HEIGHT,
      width: innerRepeat.box.width,
      height: LAYOUT_METRICS.FOOTER_HEIGHT,
    };
    for (const solidPart of [innerHeaderRect, innerSpineRect, innerFooterRect]) {
      expect(rectsStrictlyOverlap(solidPart, multiStmt.box)).toBe(false);
    }

    // 5. SubtreeBox encloses the entire hierarchy tightly
    for (const layout of [hat, outerIf, condCmp, nestedAdd, innerRepeat, multiStmt, inlineAdd, afterStmt]) {
      expect(rectContains(hat.subtreeBox, layout.box)).toBe(true);
    }

    // 6. All 5 SVG path shapes generate smooth closed Bézier curves without NaN
    const shapesToCheck = [
      { shape: 'hat' as const, layout: hat },
      { shape: 'c-block' as const, layout: outerIf },
      { shape: 'statement' as const, layout: multiStmt },
      { shape: 'expression' as const, layout: inlineAdd },
      { shape: 'boolean' as const, layout: condCmp },
    ];
    for (const item of shapesToCheck) {
      const d = buildBlockSvgPath(item.shape, item.layout);
      expect(d.startsWith('M ')).toBe(true);
      expect(d.endsWith('Z')).toBe(true);
      expect(d.includes('NaN')).toBe(false);
      expect(/[CQ] /.test(d)).toBe(true);
    }
  });

  it('auto-arranges overlapping top-level stacks into strictly non-overlapping subtreeBoxes', () => {
    const ast = makeProject({
      h1: { id: 'h1', type: 'evt.start', pos: { x: 100, y: 100 }, next: 'c1' },
      c1: { id: 'c1', type: 'ctrl.if_else', pos: { x: 0, y: 0 }, branches: { then: 's1', else: null } },
      s1: { id: 's1', type: 'stmt.multi_field', pos: { x: 0, y: 0 } },
      h2: { id: 'h2', type: 'evt.start', pos: { x: 110, y: 110 }, next: 's2' },
      s2: { id: 's2', type: 'stmt.simple', pos: { x: 0, y: 0 } },
      s3: { id: 's3', type: 'stmt.multi_field', pos: { x: 115, y: 120 } },
    });

    const arranged = autoArrangeAst(ast, 'mod_main', TEST_DEFINITIONS);
    const layoutRes = computeModuleLayout(arranged.modules[0], TEST_DEFINITIONS);
    const rootBoxes = layoutRes.rootIds.map((id) => layoutRes.layouts[id].subtreeBox);

    expect(rootBoxes.length).toBe(3);
    for (let i = 0; i < rootBoxes.length; i++) {
      for (let j = i + 1; j < rootBoxes.length; j++) {
        expect(rectsStrictlyOverlap(rootBoxes[i], rootBoxes[j])).toBe(false);
      }
    }
  });
});

describe('2D Quadtree Spatial Index', () => {
  it('matches exact brute-force intersection results for range queries and rebuilds', () => {
    interface Item {
      id: string;
      bounds: Rect;
    }

    const items: Item[] = [];
    for (let i = 0; i < 400; i++) {
      const col = i % 20;
      const row = Math.floor(i / 20);
      items.push({
        id: `item_${i}`,
        bounds: {
          x: col * 140 + ((i * 17) % 30),
          y: row * 95 + ((i * 13) % 25),
          width: 80 + (i % 45),
          height: 36 + (i % 30),
        },
      });
    }

    const qt = new Quadtree<Item>({ x: 0, y: 0, width: 3200, height: 2200 }, 8, 8);
    for (const item of items) {
      qt.insert(item);
    }
    expect(qt.size).toBe(400);

    const queryRects: Rect[] = [
      { x: 250, y: 180, width: 420, height: 310 },
      { x: 1400, y: 900, width: 600, height: 400 },
      { x: -100, y: -100, width: 150, height: 150 },
      { x: 9999, y: 9999, width: 200, height: 200 },
    ];

    for (const range of queryRects) {
      const actual = qt
        .query(range)
        .map((x) => x.id)
        .sort();
      const expected = items
        .filter((x) => rectsIntersect(x.bounds, range))
        .map((x) => x.id)
        .sort();
      expect(actual).toEqual(expected);
    }

    // Verify fast bulk rebuild preserves exact query results
    qt.rebuild(items);
    expect(qt.size).toBe(400);
    const rebuiltActual = qt
      .query(queryRects[0])
      .map((x) => x.id)
      .sort();
    const rebuiltExpected = items
      .filter((x) => rectsIntersect(x.bounds, queryRects[0]))
      .map((x) => x.id)
      .sort();
    expect(rebuiltActual).toEqual(rebuiltExpected);
  });
});

describe('Magnetic Snap Engine: Compatibility, Attach, Splice & Detach', () => {
  it('enforces ValueType compatibility including strict boolean slot rules', () => {
    expect(isValueTypeCompatible('any', 'number')).toBe(true);
    expect(isValueTypeCompatible('boolean', 'any')).toBe(true);
    expect(isValueTypeCompatible('boolean', 'boolean')).toBe(true);
    expect(isValueTypeCompatible('boolean', 'number')).toBe(false);
    expect(isValueTypeCompatible('string', 'number')).toBe(false);
  });

  it('snaps statements to next & branch ports, splices chains, and detaches cleanly', () => {
    let mod: ModuleAst = {
      id: 'mod_main',
      name: 'main',
      nodes: {
        hat_1: { id: 'hat_1', type: 'evt.start', pos: { x: 100, y: 100 }, next: 'stmt_tail' },
        stmt_tail: { id: 'stmt_tail', type: 'stmt.simple', pos: { x: 0, y: 0 }, next: null },
        c_block: {
          id: 'c_block',
          type: 'ctrl.repeat',
          pos: { x: 500, y: 100 },
          branches: { body: null },
          next: null,
        },
        inner_stmt: { id: 'inner_stmt', type: 'stmt.simple', pos: { x: 500, y: 360 }, next: null },
      },
    };

    // 1. Snap c_block directly below hat_1 (must splice stmt_tail to c_block.next!)
    let layoutRes = computeModuleLayout(mod, TEST_DEFINITIONS);
    let portQt = buildPortQuadtree(layoutRes.allPorts);
    const hatNextPort = layoutRes.layouts.hat_1.ports.find((p) => p.kind === 'next')!;
    const cPrevPort = layoutRes.layouts.c_block.ports.find((p) => p.kind === 'prev')!;

    const snapToHat = findSnapCandidate({
      module: mod,
      definitions: TEST_DEFINITIONS,
      layouts: layoutRes.layouts,
      portQuadtree: portQt,
      draggedBlockId: 'c_block',
      deltaX: hatNextPort.x - cPrevPort.x + 4,
      deltaY: hatNextPort.y - cPrevPort.y - 3,
    });

    expect(snapToHat).not.toBeNull();
    expect(snapToHat!.snapMode).toBe('after-next');
    expect(snapToHat!.targetPort.blockId).toBe('hat_1');

    mod = applySnapToModule(mod, snapToHat!, TEST_DEFINITIONS, layoutRes.layouts);
    expect(mod.nodes.hat_1.next).toBe('c_block');
    expect(mod.nodes.c_block.next).toBe('stmt_tail');

    // 2. Snap inner_stmt into c_block's 'body' branch
    layoutRes = computeModuleLayout(mod, TEST_DEFINITIONS);
    portQt = buildPortQuadtree(layoutRes.allPorts);
    const branchPort = layoutRes.layouts.c_block.ports.find(
      (p) => p.kind === 'branch' && p.slotName === 'body'
    )!;
    const innerPrevPort = layoutRes.layouts.inner_stmt.ports.find((p) => p.kind === 'prev')!;

    const snapToBranch = findSnapCandidate({
      module: mod,
      definitions: TEST_DEFINITIONS,
      layouts: layoutRes.layouts,
      portQuadtree: portQt,
      draggedBlockId: 'inner_stmt',
      deltaX: branchPort.x - innerPrevPort.x,
      deltaY: branchPort.y - innerPrevPort.y + 2,
    });

    expect(snapToBranch).not.toBeNull();
    expect(snapToBranch!.snapMode).toBe('into-branch');
    expect(snapToBranch!.targetPort.slotName).toBe('body');

    mod = applySnapToModule(mod, snapToBranch!, TEST_DEFINITIONS, layoutRes.layouts);
    expect(mod.nodes.c_block.branches?.body).toBe('inner_stmt');

    // 3. Detach inner_stmt back out to free space
    mod = detachBlockFromModule(mod, 'inner_stmt', TEST_DEFINITIONS, { x: 640, y: 220 });
    expect(mod.nodes.c_block.branches?.body).toBeNull();
    expect(mod.nodes.inner_stmt.pos).toEqual({ x: 640, y: 220 });
  });

  it('embeds compatible expressions/booleans into input slots and rejects incompatible types', () => {
    let mod: ModuleAst = {
      id: 'mod_main',
      name: 'main',
      nodes: {
        c_if: { id: 'c_if', type: 'ctrl.if_else', pos: { x: 100, y: 100 }, branches: { then: null, else: null } },
        repeat_1: { id: 'repeat_1', type: 'ctrl.repeat', pos: { x: 100, y: 300 }, branches: { body: null } },
        bool_expr: { id: 'bool_expr', type: 'bool.compare', pos: { x: 520, y: 100 } },
        str_expr: { id: 'str_expr', type: 'expr.text_lit', pos: { x: 520, y: 220 } },
        num_expr: { id: 'num_expr', type: 'expr.math_add', pos: { x: 520, y: 320 } },
      },
    };

    const layoutRes = computeModuleLayout(mod, TEST_DEFINITIONS);
    const portQt = buildPortQuadtree(layoutRes.allPorts);

    const condInputPort = layoutRes.layouts.c_if.ports.find(
      (p) => p.kind === 'input' && p.slotName === 'cond'
    )!;
    const countInputPort = layoutRes.layouts.repeat_1.ports.find(
      (p) => p.kind === 'input' && p.slotName === 'count'
    )!;
    const boolOut = layoutRes.layouts.bool_expr.ports.find((p) => p.kind === 'output')!;
    const strOut = layoutRes.layouts.str_expr.ports.find((p) => p.kind === 'output')!;
    const numOut = layoutRes.layouts.num_expr.ports.find((p) => p.kind === 'output')!;

    // Reject boolean into number slot
    const rejectedBool = findSnapCandidate({
      module: mod,
      definitions: TEST_DEFINITIONS,
      layouts: layoutRes.layouts,
      portQuadtree: portQt,
      draggedBlockId: 'bool_expr',
      deltaX: countInputPort.x - boolOut.x,
      deltaY: countInputPort.y - boolOut.y,
    });
    expect(rejectedBool).toBeNull();

    // Reject string expression into number slot
    const rejectedStr = findSnapCandidate({
      module: mod,
      definitions: TEST_DEFINITIONS,
      layouts: layoutRes.layouts,
      portQuadtree: portQt,
      draggedBlockId: 'str_expr',
      deltaX: countInputPort.x - strOut.x,
      deltaY: countInputPort.y - strOut.y,
    });
    expect(rejectedStr).toBeNull();

    // Accept boolean into boolean slot
    const acceptedBool = findSnapCandidate({
      module: mod,
      definitions: TEST_DEFINITIONS,
      layouts: layoutRes.layouts,
      portQuadtree: portQt,
      draggedBlockId: 'bool_expr',
      deltaX: condInputPort.x - boolOut.x,
      deltaY: condInputPort.y - boolOut.y,
    });
    expect(acceptedBool).not.toBeNull();
    expect(acceptedBool!.snapMode).toBe('into-input');

    // Accept number expression into number slot
    const acceptedNum = findSnapCandidate({
      module: mod,
      definitions: TEST_DEFINITIONS,
      layouts: layoutRes.layouts,
      portQuadtree: portQt,
      draggedBlockId: 'num_expr',
      deltaX: countInputPort.x - numOut.x,
      deltaY: countInputPort.y - numOut.y,
    });
    expect(acceptedNum).not.toBeNull();

    mod = applySnapToModule(mod, acceptedBool!, TEST_DEFINITIONS, layoutRes.layouts);
    expect(mod.nodes.c_if.inputs?.cond).toEqual({ kind: 'block', blockId: 'bool_expr' });

    // Detaching embedded block restores default literal value on parent slot
    mod = detachBlockFromModule(mod, 'bool_expr', TEST_DEFINITIONS, { x: 600, y: 120 });
    expect(mod.nodes.c_if.inputs?.cond).toEqual({ kind: 'literal', value: 'true' });
  });

  it('duplicates subtrees with unique IDs and deletes blocks cleanly', () => {
    const ast = makeProject({
      s1: { id: 's1', type: 'stmt.simple', pos: { x: 50, y: 50 }, next: 's2' },
      s2: { id: 's2', type: 'stmt.simple', pos: { x: 50, y: 100 }, next: null },
    });
    const layoutRes = computeModuleLayout(ast.modules[0], TEST_DEFINITIONS);

    const { ast: dupAst, duplicatedRootId } = duplicateBlockSubtreeInAst(
      ast,
      'mod_main',
      's1',
      layoutRes.layouts
    );
    expect(duplicatedRootId).not.toBeNull();
    expect(Object.keys(dupAst.modules[0].nodes).length).toBe(4);

    const deleted = deleteBlocksInAst(dupAst, 'mod_main', ['s1'], TEST_DEFINITIONS, layoutRes.layouts);
    expect(deleted.modules[0].nodes.s1).toBeUndefined();
    expect(deleted.modules[0].nodes.s2).toBeDefined();
  });

  it('prevents self/descendant cycles and safely ejects displaced embedded expressions', () => {
    let mod: ModuleAst = {
      id: 'mod_main',
      name: 'main',
      nodes: {
        outer_c: {
          id: 'outer_c',
          type: 'ctrl.repeat',
          pos: { x: 100, y: 100 },
          inputs: { count: { kind: 'block', blockId: 'expr_old' } },
          branches: { body: 'child_stmt' },
          next: null,
        },
        child_stmt: { id: 'child_stmt', type: 'stmt.simple', pos: { x: 0, y: 0 }, next: null },
        expr_old: { id: 'expr_old', type: 'expr.math_add', pos: { x: 0, y: 0 } },
        expr_new: { id: 'expr_new', type: 'expr.math_add', pos: { x: 520, y: 100 } },
      },
    };

    const layoutRes = computeModuleLayout(mod, TEST_DEFINITIONS);
    const portQt = buildPortQuadtree(layoutRes.allPorts);

    // Dragging outer_c onto its own child_stmt's next port must be rejected (no cycles)
    const childNextPort = layoutRes.layouts.child_stmt.ports.find((p) => p.kind === 'next')!;
    const outerPrevPort = layoutRes.layouts.outer_c.ports.find((p) => p.kind === 'prev')!;
    const cyclicCandidate = findSnapCandidate({
      module: mod,
      definitions: TEST_DEFINITIONS,
      layouts: layoutRes.layouts,
      portQuadtree: portQt,
      draggedBlockId: 'outer_c',
      deltaX: childNextPort.x - outerPrevPort.x,
      deltaY: childNextPort.y - outerPrevPort.y,
    });
    expect(cyclicCandidate).toBeNull();

    // Snapping expr_new into occupied 'count' slot ejects expr_old cleanly as a root
    const countInputPort = layoutRes.layouts.outer_c.ports.find(
      (p) => p.kind === 'input' && p.slotName === 'count'
    )!;
    const newOutPort = layoutRes.layouts.expr_new.ports.find((p) => p.kind === 'output')!;
    const replaceCandidate = findSnapCandidate({
      module: mod,
      definitions: TEST_DEFINITIONS,
      layouts: layoutRes.layouts,
      portQuadtree: portQt,
      draggedBlockId: 'expr_new',
      deltaX: countInputPort.x - newOutPort.x,
      deltaY: countInputPort.y - newOutPort.y,
    });
    expect(replaceCandidate).not.toBeNull();
    mod = applySnapToModule(mod, replaceCandidate!, TEST_DEFINITIONS, layoutRes.layouts);
    expect(mod.nodes.outer_c.inputs?.count).toEqual({ kind: 'block', blockId: 'expr_new' });
    expect(mod.nodes.expr_old).toBeDefined();
    const afterLayout = computeModuleLayout(mod, TEST_DEFINITIONS);
    expect(afterLayout.rootIds).toContain('expr_old');
  });

  it('hides branch children when C-block is collapsed and seamlessly pulls next block upward', () => {
    const mod: ModuleAst = {
      id: 'mod_main',
      name: 'main',
      nodes: {
        c_block: {
          id: 'c_block',
          type: 'ctrl.repeat',
          pos: { x: 80, y: 80 },
          branches: { body: 'inner_1' },
          next: 'after_1',
          collapsed: true,
        },
        inner_1: { id: 'inner_1', type: 'stmt.simple', pos: { x: 0, y: 0 }, next: null },
        after_1: { id: 'after_1', type: 'stmt.simple', pos: { x: 0, y: 0 }, next: null },
      },
    };

    const res = computeModuleLayout(mod, TEST_DEFINITIONS);
    expect(res.layouts.inner_1.isHidden).toBe(true);
    expect(res.visibleBlockIds).not.toContain('inner_1');
    expect(res.layouts.after_1.box.y).toBe(
      res.layouts.c_block.box.y + res.layouts.c_block.box.height
    );
    expect(rectsStrictlyOverlap(res.layouts.c_block.box, res.layouts.after_1.box)).toBe(false);
  });
});

describe('Undo / Redo History Manager', () => {
  it('enforces 100-step limit and coalesces multi-frame drag transactions into a single step', () => {
    const history = new HistoryManager<number>(DEFAULT_HISTORY_LIMIT);
    expect(history.limit).toBe(100);

    for (let i = 0; i < 125; i++) {
      history.push(i);
    }
    expect(history.undoCount).toBe(100);
    expect(history.undo(125)).toBe(124);
    expect(history.redo(124)).toBe(125);

    history.clear();
    history.beginTransaction(1);
    // Repeated beginTransaction calls during drag must keep the original pre-drag snapshot
    history.beginTransaction(2);
    history.beginTransaction(3);
    expect(history.commitTransaction(10)).toBe(true);
    expect(history.undoCount).toBe(1);
    expect(history.undo(10)).toBe(1);
    expect(history.redo(1)).toBe(10);
  });
});

describe('3,000-Block Scale Performance, Single-Update Latency & Viewport Culling', () => {
  it('computes single-stack update in < 4ms, 3,000-block layout + Quadtree in < 50ms, and mounts only visible blocks', () => {
    const nodes: Record<string, BlockNode> = {};
    const stacks = 300;
    const blocksPerStack = 10; // 300 * 10 = 3,000 blocks

    for (let s = 0; s < stacks; s++) {
      const col = s % 20;
      const row = Math.floor(s / 20);
      const baseX = col * 360;
      const baseY = row * 560;

      for (let i = 0; i < blocksPerStack; i++) {
        const id = `b_${s}_${i}`;
        const nextId = i < blocksPerStack - 1 ? `b_${s}_${i + 1}` : null;
        if (i === 0) {
          nodes[id] = {
            id,
            type: 'evt.start',
            pos: { x: baseX, y: baseY },
            next: nextId,
          };
        } else if (i === 3) {
          nodes[id] = {
            id,
            type: 'ctrl.repeat',
            pos: { x: 0, y: 0 },
            inputs: { count: { kind: 'literal', value: String(i + 1) } },
            branches: { body: null },
            next: nextId,
          };
        } else {
          nodes[id] = {
            id,
            type: 'stmt.simple',
            pos: { x: 0, y: 0 },
            inputs: { msg: { kind: 'literal', value: `step_${i}` } },
            next: nextId,
          };
        }
      }
    }

    const ast = makeProject(nodes);
    const mod = ast.modules[0];
    expect(Object.keys(mod.nodes).length).toBe(3000);

    // Verify typical module update (< 4ms)
    const singleStackMod: ModuleAst = {
      id: 'mod_single',
      name: 'single',
      nodes: Object.fromEntries(Object.entries(nodes).slice(0, 40)),
    };
    computeModuleLayout(singleStackMod, TEST_DEFINITIONS);
    const singleT0 = performance.now();
    computeModuleLayout(singleStackMod, TEST_DEFINITIONS);
    const singleElapsedMs = performance.now() - singleT0;
    expect(singleElapsedMs).toBeLessThan(4);

    // Warm measure cache once to reflect steady-state runtime text metrics
    computeModuleLayout(mod, TEST_DEFINITIONS);

    const t0 = performance.now();
    const layoutRes = computeModuleLayout(mod, TEST_DEFINITIONS);
    const blockQt = buildBlockQuadtree(layoutRes.layouts, layoutRes.visibleBlockIds);
    const portQt = buildPortQuadtree(layoutRes.allPorts);
    const elapsedMs = performance.now() - t0;

    expect(layoutRes.visibleBlockIds.length).toBe(3000);
    expect(blockQt.size).toBe(3000);
    expect(portQt.size).toBeGreaterThan(3000);
    expect(elapsedMs).toBeLessThan(50);

    // Verify O(log N) magnetic snap lookup on 3,000 blocks completes well under 4ms
    const snapT0 = performance.now();
    findSnapCandidate({
      module: mod,
      definitions: TEST_DEFINITIONS,
      layouts: layoutRes.layouts,
      portQuadtree: portQt,
      draggedBlockId: 'b_1_1',
      deltaX: 12,
      deltaY: 12,
    });
    expect(performance.now() - snapT0).toBeLessThan(4);

    // Verify O(log N) viewport culling with 200px buffer mounts only a small visible subset
    const zOrder = new Map<string, number>();
    layoutRes.visibleBlockIds.forEach((id, idx) => zOrder.set(id, idx));
    const visibleRect = computeVisibleWorldRect(1200, 800, { panX: 0, panY: 0, zoom: 1 }, 200);
    const culledIds = cullVisibleBlockIds(blockQt, visibleRect, zOrder);

    expect(culledIds.length).toBeGreaterThan(0);
    expect(culledIds.length).toBeLessThan(300);

    // Verify actual React <PegboardCanvas> markup only mounts culled visible blocks & supports highlight + semantic mode
    const markup = renderToStaticMarkup(
      React.createElement(PegboardCanvas, {
        ast,
        activeModuleId: 'mod_main',
        definitions: TEST_DEFINITIONS,
        colorMode: 'semantic',
        highlightedBlockId: 'b_0_0',
        onChange: () => undefined,
      })
    );
    const mountedBlocks = markup.match(/data-block-id="/g)?.length ?? 0;
    expect(mountedBlocks).toBe(culledIds.length);
    expect(mountedBlocks).toBeLessThan(300);
    expect(markup).toContain('data-color-mode="semantic"');
    expect(markup).toContain('data-highlighted="true"');
    expect(markup).toContain('cw-block-highlight-pulse');
  });
});
