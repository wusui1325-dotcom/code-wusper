import React, { useMemo, useRef } from 'react';
import { unionRects } from '../quadtree';
import type {
  BlockDefinition,
  BlockNode,
  CanvasCamera,
  ColorMode,
  ComputedBlockLayout,
  Rect,
} from '../types';

export interface MinimapProps {
  nodes: Record<string, BlockNode>;
  definitions: Record<string, BlockDefinition>;
  layouts: Record<string, ComputedBlockLayout>;
  visibleBlockIds: readonly string[];
  worldBounds: Rect;
  viewportWidth: number;
  viewportHeight: number;
  camera: CanvasCamera;
  colorMode: ColorMode;
  selectedBlockIds: ReadonlySet<string>;
  highlightedBlockId?: string | null;
  onNavigate: (worldCenterX: number, worldCenterY: number) => void;
}

const MINIMAP_WIDTH = 192;
const MINIMAP_HEIGHT = 126;
const MINIMAP_PADDING = 10;

interface MinimapBlocksLayerProps {
  nodes: Record<string, BlockNode>;
  definitions: Record<string, BlockDefinition>;
  layouts: Record<string, ComputedBlockLayout>;
  visibleBlockIds: readonly string[];
  colorMode: ColorMode;
  selectedBlockIds: ReadonlySet<string>;
  highlightedBlockId?: string | null;
}

const MinimapBlocksLayer: React.FC<MinimapBlocksLayerProps> = React.memo(
  ({
    nodes,
    definitions,
    layouts,
    visibleBlockIds,
    colorMode,
    selectedBlockIds,
    highlightedBlockId,
  }) => {
    return (
      <g>
        {visibleBlockIds.map((id) => {
          const layout = layouts[id];
          if (!layout || layout.isHidden) return null;
          const node = nodes[id];
          const def = node ? definitions[node.type] : undefined;
          const isHighlighted = highlightedBlockId === id;
          const isSelected = selectedBlockIds.has(id);

          const fill = isHighlighted
            ? 'var(--danger, #dc2626)'
            : isSelected
              ? 'var(--accent, #0a0a0a)'
              : colorMode === 'semantic' && def
                ? def.accentColor
                : 'var(--text-secondary, #6b7280)';

          const opacity = isHighlighted ? 1 : isSelected ? 0.9 : colorMode === 'semantic' ? 0.55 : 0.36;

          return (
            <rect
              key={id}
              x={layout.box.x}
              y={layout.box.y}
              width={Math.max(4, layout.box.width)}
              height={Math.max(4, layout.box.height)}
              rx={4}
              fill={fill}
              fillOpacity={opacity}
            />
          );
        })}
      </g>
    );
  }
);

MinimapBlocksLayer.displayName = 'MinimapBlocksLayer';

export const Minimap: React.FC<MinimapProps> = React.memo(
  ({
    nodes,
    definitions,
    layouts,
    visibleBlockIds,
    worldBounds,
    viewportWidth,
    viewportHeight,
    camera,
    colorMode,
    selectedBlockIds,
    highlightedBlockId,
    onNavigate,
  }) => {
    const svgRef = useRef<SVGSVGElement | null>(null);
    const isDraggingRef = useRef(false);

    const safeZoom = Math.max(0.05, camera.zoom);
    const viewportWorldRect: Rect = useMemo(
      () => ({
        x: -camera.panX / safeZoom,
        y: -camera.panY / safeZoom,
        width: viewportWidth / safeZoom,
        height: viewportHeight / safeZoom,
      }),
      [camera.panX, camera.panY, safeZoom, viewportWidth, viewportHeight]
    );

    const sceneBounds = useMemo(() => {
      const hasWorld = worldBounds.width > 0 && worldBounds.height > 0;
      const combined = hasWorld ? unionRects(worldBounds, viewportWorldRect) : viewportWorldRect;
      const pad = 120;
      return {
        x: combined.x - pad,
        y: combined.y - pad,
        width: Math.max(400, combined.width + pad * 2),
        height: Math.max(300, combined.height + pad * 2),
      };
    }, [worldBounds, viewportWorldRect]);

    const { scale, offsetX, offsetY } = useMemo(() => {
      const innerW = MINIMAP_WIDTH - MINIMAP_PADDING * 2;
      const innerH = MINIMAP_HEIGHT - MINIMAP_PADDING * 2;
      const s = Math.min(innerW / sceneBounds.width, innerH / sceneBounds.height);
      const renderedW = sceneBounds.width * s;
      const renderedH = sceneBounds.height * s;
      return {
        scale: s,
        offsetX: MINIMAP_PADDING + (innerW - renderedW) * 0.5 - sceneBounds.x * s,
        offsetY: MINIMAP_PADDING + (innerH - renderedH) * 0.5 - sceneBounds.y * s,
      };
    }, [sceneBounds]);

    const navigateFromClientPoint = (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      const worldX = (localX - offsetX) / scale;
      const worldY = (localY - offsetY) / scale;
      onNavigate(worldX, worldY);
    };

    return (
      <div
        data-engine-minimap="true"
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          right: 16,
          bottom: 16,
          width: MINIMAP_WIDTH,
          height: MINIMAP_HEIGHT,
          borderRadius: 14,
          background: 'var(--bg-elevated, #ffffff)',
          border: '1px solid var(--border, #e5e7eb)',
          boxShadow: 'var(--shadow-md, 0 8px 24px rgba(10, 10, 10, 0.08))',
          overflow: 'hidden',
          zIndex: 40,
          userSelect: 'none',
          touchAction: 'none',
        }}
      >
        <svg
          ref={svgRef}
          width={MINIMAP_WIDTH}
          height={MINIMAP_HEIGHT}
          style={{ display: 'block', cursor: 'crosshair' }}
          onPointerDown={(e) => {
            e.stopPropagation();
            isDraggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            navigateFromClientPoint(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!isDraggingRef.current) return;
            e.stopPropagation();
            navigateFromClientPoint(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (!isDraggingRef.current) return;
            e.stopPropagation();
            isDraggingRef.current = false;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          }}
          onPointerCancel={() => {
            isDraggingRef.current = false;
          }}
        >
          <g transform={`translate(${offsetX}, ${offsetY}) scale(${scale})`}>
            <MinimapBlocksLayer
              nodes={nodes}
              definitions={definitions}
              layouts={layouts}
              visibleBlockIds={visibleBlockIds}
              colorMode={colorMode}
              selectedBlockIds={selectedBlockIds}
              highlightedBlockId={highlightedBlockId}
            />

            <rect
              x={viewportWorldRect.x}
              y={viewportWorldRect.y}
              width={viewportWorldRect.width}
              height={viewportWorldRect.height}
              rx={16}
              fill="var(--accent, #0a0a0a)"
              fillOpacity={0.07}
              stroke="var(--accent, #0a0a0a)"
              strokeWidth={Math.max(1.5 / scale, 2)}
            />
          </g>
        </svg>
      </div>
    );
  }
);

Minimap.displayName = 'Minimap';
