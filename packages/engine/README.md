# `@code-wusper/engine`

Zero-dependency (React + Lucide only) high-performance visual block canvas engine designed with a monochrome flat streamlined aesthetic and CSS-variable theming.

## Features

- **Two-Phase Recursive Layout Engine** ([`layoutEngine.ts`](./src/layoutEngine.ts) + [`measure.ts`](./src/measure.ts)): Dynamic Canvas 2D `measureText` caching, recursive Measure -> Place layout for embedded expressions, multi-branch C-blocks (36px minimum empty branch height), collapsed states, and zero-gap notch/tab interlocking.
- **Smooth Bézier SVG Path Generator** ([`svgPath.ts`](./src/svgPath.ts)): Streamlined curves with zero sharp right angles for `hat`, `statement`, `c-block`, `expression`, and `boolean` shapes plus left 3px category accent bars clipped to exact contours.
- **2D Quadtree Spatial Index & Magnetic Snap Engine** ([`quadtree.ts`](./src/quadtree.ts) + [`snapEngine.ts`](./src/snapEngine.ts)): $O(\log N)$ port queries, `ValueType` compatibility checks, real-time ghost preview, atomic AST tree restructuring, chain splicing, and `subtreeBox`-based auto-arrange.
- **Infinite Pegboard Canvas** ([`PegboardCanvas.tsx`](./src/components/PegboardCanvas.tsx), [`BlockItem.tsx`](./src/components/BlockItem.tsx), [`Minimap.tsx`](./src/components/Minimap.tsx)): Cursor-centered wheel zoom (`0.25x`–`2.0x`), two-finger pinch zoom, Space/middle-mouse pan, 200px-buffered viewport culling, marquee multi-select batch move, native IME-safe HTML input overlays, right-click context menu, real-time minimap, and pulsing highlight auto-centering.
- **100-Step Undo / Redo History** ([`history.ts`](./src/history.ts)): Transaction coalescing merges full drag sequences into a single undoable step (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, `Ctrl/Cmd+Y`).

## Scripts

```bash
npm --workspace @code-wusper/engine run typecheck
npm --workspace @code-wusper/engine run test
```
