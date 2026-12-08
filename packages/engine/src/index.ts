// Types & Contracts
export type {
  BlockBranchDefinition,
  BlockDefinition,
  BlockInputKind,
  BlockInputValue,
  BlockNode,
  BlockShape,
  BlockSlotDefinition,
  BlockSlotKind,
  BlockSlotOption,
  BranchLayoutInfo,
  CanvasCamera,
  ColorMode,
  ComputedBlockLayout,
  ConnectionPort,
  HeaderSlotToken,
  HeaderTextToken,
  HeaderToken,
  ModuleAst,
  ModuleLayoutResult,
  PegboardCanvasProps,
  Point,
  PortKind,
  ProjectAst,
  Rect,
  SnapCandidate,
  SnapMode,
  ValueType,
} from './types';

// Text Measurement
export {
  BLOCK_FONTS,
  clearMeasureCache,
  FONT_FAMILY,
  getMeasureCacheSize,
  measureLineHeight,
  measureTextWidth,
  setCustomTextMeasurer,
} from './measure';
export type { TextMeasureFn } from './measure';

// Two-Phase Layout Engine & Viewport Culling
export {
  computeModuleLayout,
  computeVisibleWorldRect,
  cullVisibleBlockIds,
  LAYOUT_METRICS,
} from './layoutEngine';
export type { BlockQuadtreeItem } from './layoutEngine';

// SVG Bézier Streamlined Path Generators
export {
  buildBlockSvgPath,
  buildBooleanPath,
  buildCBlockPath,
  buildExpressionPath,
  buildHatPath,
  buildSlotSvgPath,
  buildStatementPath,
} from './svgPath';

// 2D Quadtree Spatial Index
export {
  expandRect,
  pointInRect,
  Quadtree,
  rectContains,
  rectsIntersect,
  rectsStrictlyOverlap,
  unionRects,
} from './quadtree';
export type { QuadtreeItem } from './quadtree';

// Magnetic Snap Engine & Atomic AST Restructuring
export {
  applySnapToAst,
  applySnapToModule,
  arePortKindsCompatible,
  autoArrangeAst,
  buildBlockQuadtree,
  buildPortQuadtree,
  collectSubtreeIds,
  deleteBlocksInAst,
  detachBlockFromAst,
  detachBlockFromModule,
  duplicateBlockSubtreeInAst,
  findChainTailId,
  findSnapCandidate,
  isValueTypeCompatible,
  moveBlocksInAst,
  toggleBlockCollapsedInAst,
  toggleBlockDisabledInAst,
  updateBlockInputInAst,
} from './snapEngine';
export type { AutoArrangeOptions, FindSnapCandidateParams, PortQuadtreeItem } from './snapEngine';

// Undo / Redo History Manager
export { DEFAULT_HISTORY_LIMIT, HistoryManager } from './history';

// React Canvas Components
export { BlockItem } from './components/BlockItem';
export type { BlockItemProps } from './components/BlockItem';
export { Minimap } from './components/Minimap';
export type { MinimapProps } from './components/Minimap';
export { PegboardCanvas } from './components/PegboardCanvas';
