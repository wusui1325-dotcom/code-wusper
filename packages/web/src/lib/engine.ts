// WusperBlock AST & Transpiler v0.2 — supports all 10 block categories, branches, nested expressions & Loop Guard
import { FULL_BLOCK_CATALOG, TEN_CATEGORIES } from './blocksCatalog';
import { BlockExtensionManifest } from './extensions';

export type BlockShape = 'hat' | 'statement' | 'c-block' | 'expression' | 'boolean';

export interface BlockInputValue {
  kind: 'literal' | 'field' | 'block';
  value?: string;
  blockId?: string;
}

export interface BlockNode {
  id: string;
  type: string;
  pos: { x: number; y: number };
  inputs?: Record<string, BlockInputValue>;
  branches?: Record<string, string | null>;
  next?: string | null;
  disabled?: boolean;
  collapsed?: boolean;
  comment?: string;
}

export interface ModuleAst {
  id: string;
  name: string;
  nodes: Record<string, BlockNode>;
}

export interface ProjectAst {
  schemaVersion: '1.0.0';
  modules: ModuleAst[];
}

export interface BlockDefinition {
  type: string;
  category: string;
  label: string;
  shape: BlockShape;
  accentColor: string;
  defaultInputs?: Record<string, { kind: 'literal' | 'field'; value: string }>;
}

export const BLOCK_CATEGORIES = TEN_CATEGORIES;

export const BLOCK_DEFINITIONS: BlockDefinition[] = FULL_BLOCK_CATALOG.map((b) => ({
  type: b.type,
  category: b.category,
  label: b.label,
  shape: b.shape,
  accentColor: b.accentColor,
  defaultInputs: b.slots
    ? Object.fromEntries(
        b.slots.map((s) => [s.name, { kind: s.kind === 'field' ? 'field' : 'literal', value: s.defaultValue ?? '' }])
      )
    : undefined
}));

export function createStarterAst(projectName: string): ProjectAst {
  return {
    schemaVersion: '1.0.0',
    modules: [
      {
        id: 'mod_main',
        name: 'main',
        nodes: {
          blk_1: {
            id: 'blk_1',
            type: 'event.on_start',
            pos: { x: 64, y: 56 },
            next: 'blk_2'
          },
          blk_2: {
            id: 'blk_2',
            type: 'ui.print',
            pos: { x: 64, y: 114 },
            inputs: { text: { kind: 'literal', value: `你好，${projectName}` } },
            next: 'blk_3'
          },
          blk_3: {
            id: 'blk_3',
            type: 'ui.button',
            pos: { x: 64, y: 212 },
            inputs: {
              label: { kind: 'literal', value: '開始互動' },
              message: { kind: 'literal', value: '按鈕已觸發！' }
            },
            next: 'blk_4'
          },
          blk_4: {
            id: 'blk_4',
            type: 'debug.log',
            pos: { x: 64, y: 344 },
            inputs: { message: { kind: 'literal', value: '程式執行完成' } },
            next: null
          }
        }
      }
    ]
  };
}

function esc(val: string | undefined): string {
  return JSON.stringify(val ?? '');
}

function compileExpr(node: BlockNode, key: string, allNodes: Record<string, BlockNode>, fallback = ''): string {
  const inp = node.inputs?.[key];
  if (!inp) return esc(fallback);
  if (inp.kind === 'block' && inp.blockId && allNodes[inp.blockId]) {
    const child = allNodes[inp.blockId];
    switch (child.type) {
      case 'data.get_var': {
        const vname = (child.inputs?.name?.value || 'x').replace(/[^a-zA-Z0-9_]/g, '_');
        return `__state[${esc(vname)}]`;
      }
      case 'math.random': {
        const min = Number(child.inputs?.min?.value || 1);
        const max = Number(child.inputs?.max?.value || 100);
        return `(Math.floor(Math.random() * (${max} - ${min} + 1)) + ${min})`;
      }
      case 'str.concat':
        return `(String(${compileExpr(child, 'a', allNodes)}) + String(${compileExpr(child, 'b', allNodes)}))`;
      default:
        return esc('');
    }
  }
  return esc(inp.value ?? fallback);
}

function compileNode(node: BlockNode, allNodes: Record<string, BlockNode>, extTemplates: Record<string, string>, indent = ''): string[] {
  if (node.disabled) return [`${indent}// (disabled) ${node.type}`];
  const lines: string[] = [`${indent}wb.trace(${esc(node.id)});`];

  const compileBranch = (branchKey: string, nextIndent: string): string[] => {
    const out: string[] = [];
    let curId = node.branches?.[branchKey] || null;
    const seen = new Set<string>();
    while (curId && allNodes[curId] && !seen.has(curId)) {
      seen.add(curId);
      out.push(...compileNode(allNodes[curId], allNodes, extTemplates, nextIndent));
      curId = allNodes[curId].next || null;
    }
    return out;
  };

  switch (node.type) {
    case 'event.on_start':
      lines.push(`${indent}console.info("▶ 程式啟動");`);
      break;
    case 'event.on_key':
      lines.push(`${indent}wb.onKey(${compileExpr(node, 'key', allNodes)}, async () => {`);
      lines.push(...compileBranch('body', indent + '  '));
      lines.push(`${indent}});`);
      break;
    case 'event.broadcast':
      lines.push(`${indent}wb.broadcast(${compileExpr(node, 'name', allNodes)}, ${compileExpr(node, 'payload', allNodes)});`);
      break;
    case 'control.repeat': {
      const times = Math.max(0, Math.min(1000, Number(node.inputs?.times?.value || 3)));
      const inner = compileBranch('body', indent + '    ');
      lines.push(`${indent}{`);
      lines.push(`${indent}  const __t0 = Date.now();`);
      lines.push(`${indent}  for (let __i = 1; __i <= ${times}; __i++) {`);
      lines.push(`${indent}    wb.loopGuard(__t0, __i);`);
      if (inner.length > 0) lines.push(...inner);
      else lines.push(`${indent}    wb.print("循環 #" + __i);`);
      lines.push(`${indent}  }`);
      lines.push(`${indent}}`);
      break;
    }
    case 'control.if_else':
      lines.push(`${indent}if (${node.inputs?.cond?.value === 'false' ? 'false' : 'true'}) {`);
      lines.push(...compileBranch('body', indent + '  '));
      lines.push(`${indent}} else {`);
      lines.push(...compileBranch('else', indent + '  '));
      lines.push(`${indent}}`);
      break;
    case 'control.wait':
      lines.push(`${indent}await wb.wait(${Number(node.inputs?.ms?.value || 500)});`);
      break;
    case 'control.try_catch':
      lines.push(`${indent}try {`);
      lines.push(...compileBranch('body', indent + '  '));
      lines.push(`${indent}} catch (__err) {`);
      lines.push(`${indent}  console.error(__err.message || __err);`);
      lines.push(...compileBranch('catch', indent + '  '));
      lines.push(`${indent}}`);
      break;
    case 'data.set_var': {
      const name = (node.inputs?.name?.value || 'x').replace(/[^a-zA-Z0-9_]/g, '_');
      lines.push(`${indent}__state[${esc(name)}] = ${compileExpr(node, 'value', allNodes)};`);
      lines.push(`${indent}console.log(${esc(name)}, "=", __state[${esc(name)}]);`);
      break;
    }
    case 'fn.define': {
      const fnName = (node.inputs?.name?.value || 'myFunc').replace(/[^a-zA-Z0-9_]/g, '_');
      lines.push(`${indent}__fns[${esc(fnName)}] = async () => {`);
      lines.push(...compileBranch('body', indent + '  '));
      lines.push(`${indent}};`);
      break;
    }
    case 'fn.call': {
      const fnName = (node.inputs?.name?.value || 'myFunc').replace(/[^a-zA-Z0-9_]/g, '_');
      lines.push(`${indent}if (__fns[${esc(fnName)}]) await __fns[${esc(fnName)}]();`);
      break;
    }
    case 'ui.heading':
      lines.push(`${indent}wb.heading(${compileExpr(node, 'text', allNodes)});`);
      break;
    case 'ui.print':
      lines.push(`${indent}wb.print(${compileExpr(node, 'text', allNodes)});`);
      break;
    case 'ui.card':
      lines.push(`${indent}wb.card(${compileExpr(node, 'title', allNodes)}, ${compileExpr(node, 'body', allNodes)});`);
      break;
    case 'ui.button':
      lines.push(`${indent}wb.createButton(${compileExpr(node, 'label', allNodes)}, () => wb.print(${compileExpr(node, 'message', allNodes)}));`);
      break;
    case 'ui.toast':
      lines.push(`${indent}wb.toast(${compileExpr(node, 'text', allNodes)});`);
      break;
    case 'canvas.create':
      lines.push(`${indent}wb.createCanvas(${Number(node.inputs?.width?.value || 300)}, ${Number(node.inputs?.height?.value || 180)});`);
      break;
    case 'canvas.rect':
      lines.push(
        `${indent}wb.drawRect(${Number(node.inputs?.x?.value || 24)}, ${Number(node.inputs?.y?.value || 24)}, ${Number(node.inputs?.w?.value || 80)}, ${Number(node.inputs?.h?.value || 50)}, "#0a0a0a");`
      );
      break;
    case 'audio.beep':
      lines.push(`${indent}wb.beep(${Number(node.inputs?.freq?.value || 523)}, ${Number(node.inputs?.ms?.value || 160)});`);
      break;
    case 'net.http_fetch': {
      const urlExpr = compileExpr(node, 'url', allNodes);
      const useProxy = node.inputs?.useProxy?.value === 'true';
      const target = useProxy ? `("https://proxy.code.wusper.com/?url=" + encodeURIComponent(${urlExpr}))` : urlExpr;
      lines.push(`${indent}try {`);
      lines.push(`${indent}  const __res = await fetch(${target});`);
      lines.push(`${indent}  const __txt = await __res.text();`);
      lines.push(`${indent}  wb.print("HTTP " + __res.status + ": " + __txt.slice(0, 180));`);
      lines.push(`${indent}} catch (__e) { console.error("網路錯誤:", __e.message || __e); }`);
      break;
    }
    case 'sys.storage_set':
      lines.push(`${indent}wb.storageSet(${compileExpr(node, 'key', allNodes)}, ${compileExpr(node, 'value', allNodes)});`);
      break;
    case 'debug.log':
      lines.push(`${indent}console.log(${compileExpr(node, 'message', allNodes)});`);
      break;
    case 'debug.timer_start':
      lines.push(`${indent}wb.timerStart(${compileExpr(node, 'label', allNodes)});`);
      break;
    case 'debug.timer_end':
      lines.push(`${indent}wb.timerEnd(${compileExpr(node, 'label', allNodes)});`);
      break;
    default: {
      const tpl = extTemplates[node.type];
      if (tpl) {
        const rendered = tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => compileExpr(node, k, allNodes));
        lines.push(`${indent}${rendered}`);
      } else {
        lines.push(`${indent}console.warn("未知積木:", ${esc(node.type)});`);
      }
      break;
    }
  }
  return lines;
}

export function transpileAstToJs(ast: ProjectAst, extensions: BlockExtensionManifest[] = []): string {
  if (!ast.modules || ast.modules.length === 0) return '// Empty project\n';

  const extTemplates: Record<string, string> = {};
  for (const ext of extensions) {
    if (ext.templates) Object.assign(extTemplates, ext.templates);
  }

  const lines: string[] = [
    'const __state = Object.create(null);',
    'const __fns = Object.create(null);',
    ''
  ];

  // Compile non-main helper modules first so functions are registered before main runs
  const orderedModules = [
    ...ast.modules.filter((m) => m.name !== 'main'),
    ...ast.modules.filter((m) => m.name === 'main')
  ];

  for (const mod of orderedModules) {
    const allNodes = mod.nodes || {};
    const childIds = new Set<string>();
    for (const n of Object.values(allNodes)) {
      if (n.inputs) {
        for (const inp of Object.values(n.inputs)) {
          if (inp.kind === 'block' && inp.blockId) childIds.add(inp.blockId);
        }
      }
      if (n.branches) {
        for (const bid of Object.values(n.branches)) {
          let cur = bid;
          while (cur && allNodes[cur] && !childIds.has(cur)) {
            childIds.add(cur);
            cur = allNodes[cur].next || null;
          }
        }
      }
    }
    const topNodes = Object.values(allNodes)
      .filter((n) => !childIds.has(n.id))
      .sort((a, b) => a.pos.y - b.pos.y);
    if (topNodes.length > 0) {
      lines.push(`// --- module: ${mod.name} ---`);
      for (const node of topNodes) {
        lines.push(...compileNode(node, allNodes, extTemplates));
      }
    }
  }

  return lines.join('\n');
}
