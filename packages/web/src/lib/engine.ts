// WusperBlock AST & Universal Transpiler v0.3 — compiles all 332+ built-in & extension blocks
import { FULL_BLOCK_CATALOG, FullBlockDefinition, TEN_CATEGORIES } from './blocksCatalog';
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

const CATALOG_MAP: Record<string, FullBlockDefinition> = Object.fromEntries(
  FULL_BLOCK_CATALOG.map((b) => [b.type, b])
);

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

function compileExpr(
  node: BlockNode,
  key: string,
  allNodes: Record<string, BlockNode>,
  extTemplates: Record<string, string>,
  fallback = ''
): string {
  const inp = node.inputs?.[key];
  if (!inp) return esc(fallback);
  if (inp.kind === 'block' && inp.blockId && allNodes[inp.blockId]) {
    const child = allNodes[inp.blockId];
    const tpl = CATALOG_MAP[child.type]?.emit || extTemplates[child.type];
    if (tpl) {
      return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => compileExpr(child, k, allNodes, extTemplates));
    }
    return esc('');
  }
  return esc(inp.value ?? fallback);
}

function compileNode(
  node: BlockNode,
  allNodes: Record<string, BlockNode>,
  extTemplates: Record<string, string>,
  indent = ''
): string[] {
  if (node.disabled) return [`${indent}// (disabled) ${node.type}`];
  const lines: string[] = [`${indent}wb.trace(${esc(node.id)});`];

  const compileBranch = (branchKey: string, nextIndent: string): string => {
    const out: string[] = [];
    let curId = node.branches?.[branchKey] || null;
    const seen = new Set<string>();
    while (curId && allNodes[curId] && !seen.has(curId)) {
      seen.add(curId);
      out.push(...compileNode(allNodes[curId], allNodes, extTemplates, nextIndent));
      curId = allNodes[curId].next || null;
    }
    return out.join('\n');
  };

  const def = CATALOG_MAP[node.type];
  const tpl = def?.emit || extTemplates[node.type];

  if (tpl) {
    const rendered = tpl.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      if (key === 'body' || key === 'else' || key === 'catch') {
        return compileBranch(key, indent + '  ');
      }
      return compileExpr(node, key, allNodes, extTemplates);
    });
    const isExprOnly = def && (def.shape === 'expression' || def.shape === 'boolean');
    lines.push(isExprOnly ? `${indent}void (${rendered});` : `${indent}${rendered}`);
  } else {
    lines.push(`${indent}console.warn("未知積木:", ${esc(node.type)});`);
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
    'window.__ext = window.__ext || {};',
    ''
  ];

  for (const ext of extensions) {
    if (ext.runtimeCode) {
      lines.push(`// --- extension runtime: ${ext.id} ---`);
      lines.push(ext.runtimeCode);
    }
  }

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

  lines.push('wb.syncInspector && wb.syncInspector(__state);');
  return lines.join('\n');
}
