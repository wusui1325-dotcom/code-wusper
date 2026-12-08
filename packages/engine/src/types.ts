export type ValueType = 'number' | 'string' | 'boolean' | 'object' | 'array' | 'any';

export type BlockShape = 'hat' | 'statement' | 'c-block' | 'expression' | 'boolean';

export type BlockInputKind = 'literal' | 'field' | 'block';

export interface BlockInputValue {
  kind: BlockInputKind;
  value?: string;
  blockId?: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface BlockNode {
  id: string;
  type: string;
  /**
   * Authoritative absolute canvas coordinate for top-level root blocks.
   * Attached child blocks have their world coordinates dynamically computed by the layout engine.
   */
  pos: Point;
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

export type BlockSlotKind = 'input' | 'field' | 'select';

export interface BlockSlotOption {
  label: string;
  value: string;
}

export interface BlockSlotDefinition {
  name: string;
  label?: string;
  valueType: ValueType;
  kind: BlockSlotKind;
  defaultValue?: string;
  options?: ReadonlyArray<string | BlockSlotOption>;
}

export interface BlockBranchDefinition {
  name: string;
  label: string;
}

export interface BlockDefinition {
  type: string;
  category: string;
  label: string;
  shape: BlockShape;
  returnType?: ValueType;
  accentColor: string;
  slots?: BlockSlotDefinition[];
  branches?: BlockBranchDefinition[];
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type PortKind = 'prev' | 'next' | 'branch' | 'input' | 'output';

export interface ConnectionPort {
  id: string;
  blockId: string;
  kind: PortKind;
  slotName?: string;
  valueType: ValueType;
  x: number;
  y: number;
  hitRadius: number;
}

export interface HeaderTextToken {
  kind: 'text';
  text: string;
  isSlotLabel: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HeaderSlotToken {
  kind: 'slot';
  slotName: string;
  slotDef: BlockSlotDefinition;
  rect: Rect;
  embeddedBlockId?: string;
}

export type HeaderToken = HeaderTextToken | HeaderSlotToken;

export interface BranchLayoutInfo {
  name: string;
  label: string;
  offsetY: number;
  height: number;
  dividerOffsetY: number | null;
  dividerHeight: number;
}

export interface ComputedBlockLayout {
  blockId: string;
  /** Exact bounding box of this single block (including embedded expressions & C-block cavity expansion). */
  box: Rect;
  /** Combined bounding box encompassing this block, embedded expressions, branch subtrees, and next chain. */
  subtreeBox: Rect;
  headerHeight: number;
  branchOffsets: Record<string, number>;
  slotRects: Record<string, Rect>;
  ports: ConnectionPort[];
  branchHeights: Record<string, number>;
  branches: BranchLayoutInfo[];
  headerTokens: HeaderToken[];
  depth: number;
  parentId: string | null;
  rootId: string;
  isHidden: boolean;
}

export interface ModuleLayoutResult {
  layouts: Record<string, ComputedBlockLayout>;
  rootIds: string[];
  visibleBlockIds: string[];
  allPorts: ConnectionPort[];
  worldBounds: Rect;
}

export type ColorMode = 'mono' | 'semantic';

export interface CanvasCamera {
  panX: number;
  panY: number;
  zoom: number;
}

export type SnapMode = 'after-next' | 'into-branch' | 'before-prev' | 'into-input';

export interface SnapCandidate {
  draggedBlockId: string;
  draggedPort: ConnectionPort;
  targetPort: ConnectionPort;
  distance: number;
  ghostOffset: Point;
  snapMode: SnapMode;
}

export interface PegboardCanvasProps {
  ast: ProjectAst;
  activeModuleId: string;
  definitions: Record<string, BlockDefinition>;
  readOnly?: boolean;
  colorMode?: ColorMode;
  highlightedBlockId?: string | null;
  onChange: (nextAst: ProjectAst) => void;
  onSelectBlock?: (blockId: string | null) => void;
}
