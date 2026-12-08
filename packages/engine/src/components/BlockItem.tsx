import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, MessageSquare } from 'lucide-react';
import { BLOCK_FONTS } from '../measure';
import { LAYOUT_METRICS } from '../layoutEngine';
import { buildBlockSvgPath, buildSlotSvgPath } from '../svgPath';
import type {
  BlockDefinition,
  BlockNode,
  BlockSlotDefinition,
  ColorMode,
  ComputedBlockLayout,
  Point,
} from '../types';

export interface BlockItemProps {
  node: BlockNode;
  definition: BlockDefinition;
  layout: ComputedBlockLayout;
  colorMode: ColorMode;
  isSelected: boolean;
  isHighlighted: boolean;
  isDragging: boolean;
  isJustSnapped: boolean;
  dragOffset?: Point | null;
  readOnly: boolean;
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>, blockId: string) => void;
  onContextMenu: (event: React.MouseEvent<HTMLDivElement>, blockId: string) => void;
  onInputChange: (
    blockId: string,
    slotName: string,
    value: string,
    kind: 'literal' | 'field'
  ) => void;
  onToggleCollapse?: (blockId: string) => void;
}

interface SlotInputOverlayProps {
  blockId: string;
  slotDef: BlockSlotDefinition;
  value: string;
  inputKind: 'literal' | 'field';
  x: number;
  y: number;
  width: number;
  height: number;
  readOnly: boolean;
  onInputChange: (
    blockId: string,
    slotName: string,
    value: string,
    kind: 'literal' | 'field'
  ) => void;
}

const SlotInputOverlay: React.FC<SlotInputOverlayProps> = React.memo(
  ({ blockId, slotDef, value, inputKind, x, y, width, height, readOnly, onInputChange }) => {
    const [draft, setDraft] = useState(value);
    const isComposingRef = useRef(false);

    useEffect(() => {
      if (!isComposingRef.current) {
        setDraft(value);
      }
    }, [value]);

    const stopPropagation = (e: React.SyntheticEvent) => {
      e.stopPropagation();
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
      if (e.key === 'Escape') {
        e.currentTarget.blur();
        return;
      }
      e.stopPropagation();
    };

    if (slotDef.kind === 'select' && slotDef.options && slotDef.options.length > 0) {
      const normalizedOptions = slotDef.options.map((opt) =>
        typeof opt === 'string' ? { label: opt, value: opt } : opt
      );
      const currentVal = normalizedOptions.some((o) => o.value === value)
        ? value
        : normalizedOptions[0].value;

      return (
        <div
          style={{
            position: 'absolute',
            left: x,
            top: y,
            width,
            height,
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
          }}
          onPointerDown={stopPropagation}
          onMouseDown={stopPropagation}
        >
          <select
            aria-label={slotDef.label ?? slotDef.name}
            value={currentVal}
            disabled={readOnly}
            onKeyDown={handleKeyDown}
            onChange={(e) => {
              onInputChange(blockId, slotDef.name, e.target.value, 'field');
            }}
            style={{
              width: '100%',
              height: '100%',
              padding: '0 20px 0 8px',
              margin: 0,
              border: 'none',
              outline: 'none',
              background: 'transparent',
              color: 'var(--text-primary, #0a0a0a)',
              font: BLOCK_FONTS.input,
              appearance: 'none',
              WebkitAppearance: 'none',
              cursor: readOnly ? 'default' : 'pointer',
              textOverflow: 'ellipsis',
            }}
          >
            {normalizedOptions.map((opt) => (
              <option
                key={opt.value}
                value={opt.value}
                style={{
                  background: 'var(--bg-elevated, #ffffff)',
                  color: 'var(--text-primary, #0a0a0a)',
                }}
              >
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={12}
            strokeWidth={2}
            style={{
              position: 'absolute',
              right: 6,
              pointerEvents: 'none',
              color: 'var(--text-secondary, #6b7280)',
            }}
          />
        </div>
      );
    }

    const horizontalPad = slotDef.valueType === 'boolean' && slotDef.kind === 'input' ? 12 : 8;

    return (
      <input
        type="text"
        aria-label={slotDef.label ?? slotDef.name}
        value={draft}
        readOnly={readOnly}
        spellCheck={false}
        autoComplete="off"
        onPointerDown={stopPropagation}
        onMouseDown={stopPropagation}
        onDoubleClick={stopPropagation}
        onKeyDown={handleKeyDown}
        onCompositionStart={() => {
          isComposingRef.current = true;
        }}
        onCompositionEnd={(e) => {
          isComposingRef.current = false;
          const committed = e.currentTarget.value;
          setDraft(committed);
          onInputChange(blockId, slotDef.name, committed, inputKind);
        }}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          if (!isComposingRef.current) {
            onInputChange(blockId, slotDef.name, next, inputKind);
          }
        }}
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width,
          height,
          padding: `0 ${horizontalPad}px`,
          margin: 0,
          border: 'none',
          outline: 'none',
          background: 'transparent',
          color: 'var(--text-primary, #0a0a0a)',
          font: BLOCK_FONTS.input,
          textAlign: slotDef.valueType === 'number' ? 'center' : 'left',
          pointerEvents: 'auto',
          cursor: readOnly ? 'default' : 'text',
          boxSizing: 'border-box',
        }}
      />
    );
  }
);

SlotInputOverlay.displayName = 'SlotInputOverlay';

function sanitizeClipId(id: string): string {
  return `cw-clip-${id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

export const BlockItem: React.FC<BlockItemProps> = React.memo(
  ({
    node,
    definition,
    layout,
    colorMode,
    isSelected,
    isHighlighted,
    isDragging,
    isJustSnapped,
    dragOffset,
    readOnly,
    onPointerDown,
    onContextMenu,
    onInputChange,
    onToggleCollapse,
  }) => {
    const shape = definition.shape;
    const isCollapsed = Boolean(node.collapsed);
    const isDisabled = Boolean(node.disabled);
    const { box } = layout;

    const outlinePath = useMemo(
      () => buildBlockSvgPath(shape, layout, isCollapsed),
      [shape, layout, isCollapsed]
    );

    const hasBottomTab = shape === 'hat' || shape === 'statement' || shape === 'c-block';
    const svgHeight = box.height + (hasBottomTab ? LAYOUT_METRICS.NOTCH_DEPTH + 2 : 2);
    const clipId = sanitizeClipId(node.id);

    const isNestedInline =
      layout.depth > 0 && (shape === 'expression' || shape === 'boolean');

    const baseFill =
      colorMode === 'semantic'
        ? isNestedInline
          ? `color-mix(in srgb, ${definition.accentColor} 8%, var(--bg-surface, #f7f7f8))`
          : `color-mix(in srgb, ${definition.accentColor} 5%, var(--bg-elevated, #ffffff))`
        : isNestedInline
          ? 'var(--bg-surface, #f7f7f8)'
          : 'var(--bg-elevated, #ffffff)';

    const accentBarColor =
      colorMode === 'semantic'
        ? definition.accentColor
        : shape === 'expression' || shape === 'boolean'
          ? 'var(--text-secondary, #6b7280)'
          : 'var(--accent, #0a0a0a)';

    const strokeColor = isSelected
      ? colorMode === 'semantic'
        ? definition.accentColor
        : 'var(--accent, #0a0a0a)'
      : 'var(--border-strong, #d1d5db)';

    const translateX = box.x + (dragOffset ? dragOffset.x : 0);
    const translateY = box.y + (dragOffset ? dragOffset.y : 0);

    const wrapperClassName = isJustSnapped ? 'cw-block-node cw-block-snap-settle' : 'cw-block-node';

    return (
      <div
        data-block-id={node.id}
        data-block-shape={shape}
        data-selected={isSelected ? 'true' : 'false'}
        data-highlighted={isHighlighted ? 'true' : 'false'}
        className={wrapperClassName}
        onPointerDown={(e) => onPointerDown(e, node.id)}
        onContextMenu={(e) => onContextMenu(e, node.id)}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: box.width,
          height: box.height,
          transform: `translate3d(${translateX}px, ${translateY}px, 0)`,
          zIndex: isDragging ? 1000 + layout.depth : 10 + layout.depth,
          opacity: isDisabled ? 0.5 : 1,
          pointerEvents: 'none',
          cursor: readOnly ? 'default' : isDragging ? 'grabbing' : 'grab',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          touchAction: 'none',
          willChange: isDragging ? 'transform' : 'auto',
          filter: isDragging
            ? 'drop-shadow(0 12px 24px rgba(0, 0, 0, 0.18))'
            : isSelected
              ? 'drop-shadow(0 4px 12px rgba(0, 0, 0, 0.10))'
              : 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.05))',
        }}
      >
        <svg
          width={box.width}
          height={svgHeight}
          viewBox={`0 0 ${box.width} ${svgHeight}`}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          <defs>
            <clipPath id={clipId}>
              <path d={outlinePath} />
            </clipPath>
          </defs>

          {/* Main streamlined Bézier silhouette */}
          <path
            d={outlinePath}
            fill={baseFill}
            stroke={strokeColor}
            strokeWidth={isSelected ? 1.75 : 1.15}
            strokeDasharray={isDisabled ? '5 3' : undefined}
            strokeLinejoin="round"
            style={{
              pointerEvents: 'auto',
              cursor: readOnly ? 'default' : isDragging ? 'grabbing' : 'grab',
            }}
          />

          {/* Left 3px category accent strip smoothly clipped to the Bézier contour */}
          <rect
            x={0}
            y={0}
            width={LAYOUT_METRICS.ACCENT_BAR_WIDTH + 0.5}
            height={svgHeight}
            fill={accentBarColor}
            clipPath={`url(#${clipId})`}
          />

          {/* Empty input / field / select slot recesses */}
          {!isCollapsed &&
            layout.headerTokens.map((tok) => {
              if (tok.kind !== 'slot' || tok.embeddedBlockId) return null;
              const localX = tok.rect.x - box.x;
              const localY = tok.rect.y - box.y;
              const slotPath = buildSlotSvgPath(
                tok.rect.width,
                tok.rect.height,
                tok.slotDef.valueType
              );
              return (
                <g key={tok.slotName} transform={`translate(${localX}, ${localY})`}>
                  <path
                    d={slotPath}
                    fill="var(--bg-surface, #f7f7f8)"
                    stroke="var(--border, #e5e7eb)"
                    strokeWidth={1}
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}

          {/* Highlighted block pulsing danger outline */}
          {isHighlighted && (
            <path
              d={outlinePath}
              fill="none"
              stroke="var(--danger, #dc2626)"
              strokeWidth={2.5}
              strokeLinejoin="round"
              className="cw-block-highlight-pulse"
            />
          )}
        </svg>

        {/* Header text labels & lightweight native HTML input overlays */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
          }}
        >
          {layout.headerTokens.map((tok, index) => {
            if (tok.kind === 'text') {
              const localX = tok.x - box.x;
              const localY = tok.y - box.y;
              const isCollapsedBadge = isCollapsed && tok.isSlotLabel;

              if (isCollapsedBadge) {
                return (
                  <button
                    key={`badge-${index}`}
                    type="button"
                    disabled={readOnly}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleCollapse?.(node.id);
                    }}
                    style={{
                      position: 'absolute',
                      left: localX,
                      top: localY,
                      width: tok.width,
                      height: tok.height,
                      padding: 0,
                      borderRadius: 9999,
                      border: '1px solid var(--border, #e5e7eb)',
                      background: 'var(--bg-surface, #f7f7f8)',
                      color: 'var(--text-secondary, #6b7280)',
                      font: BLOCK_FONTS.collapsedBadge,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      pointerEvents: readOnly ? 'none' : 'auto',
                      cursor: readOnly ? 'default' : 'pointer',
                    }}
                  >
                    {tok.text}
                  </button>
                );
              }

              return (
                <span
                  key={`txt-${index}`}
                  style={{
                    position: 'absolute',
                    left: localX,
                    top: localY,
                    height: tok.height,
                    lineHeight: `${tok.height}px`,
                    font: tok.isSlotLabel ? BLOCK_FONTS.slotLabel : BLOCK_FONTS.label,
                    color: tok.isSlotLabel
                      ? 'var(--text-secondary, #6b7280)'
                      : 'var(--text-primary, #0a0a0a)',
                    whiteSpace: 'nowrap',
                    pointerEvents: 'none',
                  }}
                >
                  {tok.text}
                </span>
              );
            }

            if (tok.embeddedBlockId) {
              return null;
            }

            const inputVal = node.inputs?.[tok.slotName];
            const value = inputVal?.value ?? tok.slotDef.defaultValue ?? '';
            const inputKind: 'literal' | 'field' =
              tok.slotDef.kind === 'field' || tok.slotDef.kind === 'select'
                ? 'field'
                : inputVal?.kind === 'field'
                  ? 'field'
                  : 'literal';

            return (
              <SlotInputOverlay
                key={`slot-${tok.slotName}`}
                blockId={node.id}
                slotDef={tok.slotDef}
                value={value}
                inputKind={inputKind}
                x={tok.rect.x - box.x}
                y={tok.rect.y - box.y}
                width={tok.rect.width}
                height={tok.rect.height}
                readOnly={readOnly}
                onInputChange={onInputChange}
              />
            );
          })}

          {/* Multi-branch C-block divider labels (e.g. else / else if) */}
          {!isCollapsed &&
            layout.branches.map((branch) => {
              if (branch.dividerOffsetY === null || !branch.label) return null;
              return (
                <span
                  key={`div-${branch.name}`}
                  style={{
                    position: 'absolute',
                    left: LAYOUT_METRICS.SPINE_WIDTH + 10,
                    top: branch.dividerOffsetY + (branch.dividerHeight - 17) * 0.5 + 2,
                    font: BLOCK_FONTS.divider,
                    color: 'var(--text-secondary, #6b7280)',
                    whiteSpace: 'nowrap',
                    pointerEvents: 'none',
                  }}
                >
                  {branch.label}
                </span>
              );
            })}

          {/* Optional block comment indicator */}
          {node.comment && node.comment.trim().length > 0 && (
            <span
              title={node.comment}
              style={{
                position: 'absolute',
                right: 6,
                top: shape === 'hat' ? LAYOUT_METRICS.HAT_ARC_HEIGHT + 4 : 4,
                color: 'var(--text-secondary, #6b7280)',
                display: 'inline-flex',
                pointerEvents: 'auto',
              }}
            >
              <MessageSquare size={11} strokeWidth={2} />
            </span>
          )}
        </div>
      </div>
    );
  }
);

BlockItem.displayName = 'BlockItem';
