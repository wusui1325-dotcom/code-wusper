import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Copy,
  FoldVertical,
  LayoutGrid,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
  UnfoldVertical,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DEFAULT_HISTORY_LIMIT, HistoryManager } from '../history';
import { FONT_FAMILY } from '../measure';
import {
  computeModuleLayout,
  computeVisibleWorldRect,
  cullVisibleBlockIds,
  LAYOUT_METRICS,
} from '../layoutEngine';
import { buildBlockSvgPath } from '../svgPath';
import {
  applySnapToAst,
  autoArrangeAst,
  buildBlockQuadtree,
  buildPortQuadtree,
  collectSubtreeIds,
  deleteBlocksInAst,
  detachBlockFromAst,
  duplicateBlockSubtreeInAst,
  findSnapCandidate,
  moveBlocksInAst,
  toggleBlockCollapsedInAst,
  toggleBlockDisabledInAst,
  updateBlockInputInAst,
} from '../snapEngine';
import type {
  BlockDefinition,
  CanvasCamera,
  ModuleAst,
  PegboardCanvasProps,
  Point,
  ProjectAst,
  Rect,
  SnapCandidate,
} from '../types';
import { BlockItem } from './BlockItem';
import { Minimap } from './Minimap';

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.0;
const DRAG_THRESHOLD_PX = 4;

const ENGINE_SCOPED_STYLES = `
@keyframes cwHighlightPulse {
  0%, 100% {
    stroke-opacity: 1;
    filter: drop-shadow(0 0 4px var(--danger, #dc2626));
  }
  50% {
    stroke-opacity: 0.4;
    filter: drop-shadow(0 0 12px var(--danger, #dc2626));
  }
}
@keyframes cwSnapSettle {
  0% {
    filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.16));
  }
  100% {
    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.05));
  }
}
@keyframes cwPortPulse {
  0%, 100% {
    transform: scale(1);
    opacity: 0.95;
  }
  50% {
    transform: scale(1.22);
    opacity: 0.55;
  }
}
.cw-block-highlight-pulse {
  animation: cwHighlightPulse 1.2s var(--spring, cubic-bezier(0.22, 1, 0.36, 1)) infinite;
}
.cw-block-snap-settle {
  transition: transform 0.22s var(--spring, cubic-bezier(0.22, 1, 0.36, 1));
  animation: cwSnapSettle 0.26s var(--spring, cubic-bezier(0.22, 1, 0.36, 1));
}
.cw-port-ring {
  transform-box: fill-box;
  transform-origin: center;
  animation: cwPortPulse 0.9s var(--spring, cubic-bezier(0.22, 1, 0.36, 1)) infinite;
}
`;

function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(zoom * 1000) / 1000));
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

interface ActiveDragState {
  primaryBlockId: string;
  movedRootIds: string[];
  movingBlockIds: Set<string>;
  startClientX: number;
  startClientY: number;
  deltaX: number;
  deltaY: number;
  activated: boolean;
  isBatch: boolean;
}

interface PanState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startPanX: number;
  startPanY: number;
}

interface MarqueeState {
  pointerId: number;
  startWorldX: number;
  startWorldY: number;
  currWorldX: number;
  currWorldY: number;
}

interface ContextMenuState {
  blockId: string;
  x: number;
  y: number;
}

interface PinchGestureState {
  initialDistance: number;
  initialZoom: number;
  worldAnchorX: number;
  worldAnchorY: number;
}

const FALLBACK_DEF: BlockDefinition = {
  type: 'unknown',
  category: 'default',
  label: 'Block',
  shape: 'statement',
  accentColor: '#52525b',
};

const EMPTY_MODULE: ModuleAst = {
  id: '',
  name: '',
  nodes: {},
};

export const PegboardCanvas: React.FC<PegboardCanvasProps> = ({
  ast,
  activeModuleId,
  definitions,
  readOnly = false,
  colorMode = 'mono',
  highlightedBlockId = null,
  onChange,
  onSelectBlock,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const historyRef = useRef<HistoryManager<ProjectAst>>(
    new HistoryManager<ProjectAst>(DEFAULT_HISTORY_LIMIT)
  );
  const [historyTick, setHistoryTick] = useState(0);

  const [viewport, setViewport] = useState<{ width: number; height: number }>({
    width: 1200,
    height: 800,
  });
  const [camera, setCamera] = useState<CanvasCamera>({ panX: 0, panY: 0, zoom: 1 });
  const cameraRef = useRef<CanvasCamera>(camera);
  cameraRef.current = camera;

  const [spacePressed, setSpacePressed] = useState(false);
  const spacePressedRef = useRef(false);
  spacePressedRef.current = spacePressed;

  const [selectedBlockIds, setSelectedBlockIds] = useState<Set<string>>(() => new Set());
  const [dragState, setDragState] = useState<ActiveDragState | null>(null);
  const [snapCandidate, setSnapCandidate] = useState<SnapCandidate | null>(null);
  const [marquee, setMarquee] = useState<MarqueeState | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [recentlySnappedId, setRecentlySnappedId] = useState<string | null>(null);

  const panStateRef = useRef<PanState | null>(null);
  const activeTouchesRef = useRef<Map<number, Point>>(new Map());
  const pinchStateRef = useRef<PinchGestureState | null>(null);
  const dragPointerIdRef = useRef<number | null>(null);
  const cameraAnimRafRef = useRef<number | null>(null);
  const snapSettleTimerRef = useRef<number | null>(null);

  const astRef = useRef(ast);
  astRef.current = ast;

  const activeModule = useMemo<ModuleAst>(() => {
    return ast.modules.find((m) => m.id === activeModuleId) ?? EMPTY_MODULE;
  }, [ast.modules, activeModuleId]);

  // Two-phase recursive layout computation
  const layoutResult = useMemo(
    () => computeModuleLayout(activeModule, definitions),
    [activeModule, definitions]
  );

  // O(log N) spatial indexes for blocks (viewport culling & marquee) and ports (magnetic snap)
  const blockQuadtree = useMemo(
    () => buildBlockQuadtree(layoutResult.layouts, layoutResult.visibleBlockIds),
    [layoutResult.layouts, layoutResult.visibleBlockIds]
  );

  const portQuadtree = useMemo(
    () => buildPortQuadtree(layoutResult.allPorts),
    [layoutResult.allPorts]
  );

  const zOrderIndex = useMemo(() => {
    const map = new Map<string, number>();
    const ids = layoutResult.visibleBlockIds;
    for (let i = 0; i < ids.length; i++) {
      map.set(ids[i], i);
    }
    return map;
  }, [layoutResult.visibleBlockIds]);

  // Viewport culling with 200px world buffer
  const visibleWorldRect = useMemo(
    () =>
      computeVisibleWorldRect(
        viewport.width,
        viewport.height,
        camera,
        LAYOUT_METRICS.VIEWPORT_CULL_BUFFER
      ),
    [viewport.width, viewport.height, camera]
  );

  const alwaysIncludeIds = useMemo(() => {
    const set = new Set<string>();
    if (highlightedBlockId) set.add(highlightedBlockId);
    if (dragState?.activated) {
      dragState.movingBlockIds.forEach((id) => set.add(id));
    }
    return set;
  }, [highlightedBlockId, dragState]);

  const renderedBlockIds = useMemo(
    () => cullVisibleBlockIds(blockQuadtree, visibleWorldRect, zOrderIndex, alwaysIncludeIds),
    [blockQuadtree, visibleWorldRect, zOrderIndex, alwaysIncludeIds]
  );

  const cancelCameraAnimation = useCallback(() => {
    if (cameraAnimRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(cameraAnimRafRef.current);
      cameraAnimRafRef.current = null;
    }
  }, []);

  const commitChange = useCallback(
    (nextAst: ProjectAst, recordHistory = true) => {
      if (nextAst === astRef.current) return;
      if (recordHistory) {
        historyRef.current.push(astRef.current);
        setHistoryTick((t) => t + 1);
      }
      onChange(nextAst);
    },
    [onChange]
  );

  const handleUndo = useCallback(() => {
    if (readOnly) return;
    const prev = historyRef.current.undo(astRef.current);
    if (prev) {
      setHistoryTick((t) => t + 1);
      onChange(prev);
    }
  }, [onChange, readOnly]);

  const handleRedo = useCallback(() => {
    if (readOnly) return;
    const next = historyRef.current.redo(astRef.current);
    if (next) {
      setHistoryTick((t) => t + 1);
      onChange(next);
    }
  }, [onChange, readOnly]);

  const notifySelect = useCallback(
    (nextSet: Set<string>, primaryId: string | null) => {
      setSelectedBlockIds(nextSet);
      onSelectBlock?.(primaryId);
    },
    [onSelectBlock]
  );

  // Observe container dimensions for accurate viewport culling & auto-centering
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewport({ width: rect.width, height: rect.height });
      }
    };
    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => updateSize());
      observer.observe(el);
      return () => observer.disconnect();
    }
    return undefined;
  }, []);

  // Wheel zoom centered on cursor (registered non-passive to prevent browser page scroll/zoom)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelCameraAnimation();

      const rect = el.getBoundingClientRect();
      const cursorX = e.clientX - rect.left;
      const cursorY = e.clientY - rect.top;

      setCamera((prev) => {
        const zoomFactor = Math.exp(-e.deltaY * 0.0014);
        const nextZoom = clampZoom(prev.zoom * zoomFactor);
        if (nextZoom === prev.zoom) return prev;

        const worldX = (cursorX - prev.panX) / prev.zoom;
        const worldY = (cursorY - prev.panY) / prev.zoom;
        return {
          zoom: nextZoom,
          panX: cursorX - worldX * nextZoom,
          panY: cursorY - worldY * nextZoom,
        };
      });
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [cancelCameraAnimation]);

  // Smoothly pan to center `highlightedBlockId` whenever it changes
  useEffect(() => {
    if (!highlightedBlockId) return;
    const targetLayout = layoutResult.layouts[highlightedBlockId];
    if (!targetLayout || targetLayout.isHidden) return;

    const centerX = targetLayout.box.x + targetLayout.box.width * 0.5;
    const centerY = targetLayout.box.y + targetLayout.box.height * 0.5;
    const startCam = cameraRef.current;
    const targetPanX = viewport.width * 0.5 - centerX * startCam.zoom;
    const targetPanY = viewport.height * 0.5 - centerY * startCam.zoom;

    if (
      Math.abs(targetPanX - startCam.panX) < 2 &&
      Math.abs(targetPanY - startCam.panY) < 2
    ) {
      return;
    }

    cancelCameraAnimation();
    if (typeof requestAnimationFrame !== 'function') {
      setCamera((prev) => ({ ...prev, panX: targetPanX, panY: targetPanY }));
      return;
    }

    const durationMs = 280;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCamera((prev) => ({
        ...prev,
        panX: startCam.panX + (targetPanX - startCam.panX) * eased,
        panY: startCam.panY + (targetPanY - startCam.panY) * eased,
      }));
      if (progress < 1) {
        cameraAnimRafRef.current = requestAnimationFrame(step);
      } else {
        cameraAnimRafRef.current = null;
      }
    };

    cameraAnimRafRef.current = requestAnimationFrame(step);
    return cancelCameraAnimation;
  }, [highlightedBlockId, layoutResult.layouts, viewport.width, viewport.height, cancelCameraAnimation]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      cancelCameraAnimation();
      if (snapSettleTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(snapSettleTimerRef.current);
      }
    };
  }, [cancelCameraAnimation]);

  // Keyboard shortcuts: Space pan, Undo/Redo, Delete, Escape
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target)) return;

      if (e.code === 'Space' && !e.repeat) {
        setSpacePressed(true);
        return;
      }

      if (e.key === 'Escape') {
        setContextMenu(null);
        setMarquee(null);
        if (dragState) {
          historyRef.current.cancelTransaction();
          setDragState(null);
          setSnapCandidate(null);
        }
        notifySelect(new Set(), null);
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && !readOnly && selectedBlockIds.size > 0) {
        e.preventDefault();
        const ids = Array.from(selectedBlockIds);
        const nextAst = deleteBlocksInAst(
          astRef.current,
          activeModuleId,
          ids,
          definitions,
          layoutResult.layouts
        );
        commitChange(nextAst, true);
        notifySelect(new Set(), null);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };

    const handleWindowBlur = () => {
      setSpacePressed(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [
    activeModuleId,
    commitChange,
    definitions,
    dragState,
    handleRedo,
    handleUndo,
    layoutResult.layouts,
    notifySelect,
    readOnly,
    selectedBlockIds,
  ]);

  const clientToWorld = useCallback((clientX: number, clientY: number): Point => {
    const el = containerRef.current;
    const rect = el ? el.getBoundingClientRect() : { left: 0, top: 0 };
    const cam = cameraRef.current;
    return {
      x: (clientX - rect.left - cam.panX) / cam.zoom,
      y: (clientY - rect.top - cam.panY) / cam.zoom,
    };
  }, []);

  const triggerSnapSettle = useCallback((blockId: string) => {
    setRecentlySnappedId(blockId);
    if (typeof window !== 'undefined') {
      if (snapSettleTimerRef.current !== null) {
        window.clearTimeout(snapSettleTimerRef.current);
      }
      snapSettleTimerRef.current = window.setTimeout(() => {
        setRecentlySnappedId(null);
        snapSettleTimerRef.current = null;
      }, 280);
    }
  }, []);

  // Block drag initiation
  const handleBlockPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, blockId: string) => {
      // Allow middle-click pan anywhere over canvas
      if (e.button === 1 || spacePressedRef.current) {
        return;
      }
      if (e.button !== 0) return;

      e.stopPropagation();
      setContextMenu(null);
      cancelCameraAnimation();

      if (e.shiftKey) {
        const nextSet = new Set(selectedBlockIds);
        if (nextSet.has(blockId)) {
          nextSet.delete(blockId);
        } else {
          nextSet.add(blockId);
        }
        const primary = nextSet.size > 0 ? Array.from(nextSet)[nextSet.size - 1] : null;
        notifySelect(nextSet, primary);
        return;
      }

      const isAlreadyMultiSelected = selectedBlockIds.has(blockId) && selectedBlockIds.size > 1;
      let movedRootIds: string[];
      const movingBlockIds = new Set<string>();

      if (isAlreadyMultiSelected) {
        // Deduplicate selected blocks so descendants of an already selected block aren't double-moved
        const selectedArray = Array.from(selectedBlockIds);
        const ownedByOtherSelected = new Set<string>();
        for (let i = 0; i < selectedArray.length; i++) {
          const sid = selectedArray[i];
          const sub = collectSubtreeIds(activeModule, sid);
          sub.forEach((childId) => {
            if (childId !== sid) ownedByOtherSelected.add(childId);
          });
        }
        movedRootIds = selectedArray.filter((sid) => !ownedByOtherSelected.has(sid));
        for (let i = 0; i < movedRootIds.length; i++) {
          const sub = collectSubtreeIds(activeModule, movedRootIds[i]);
          sub.forEach((id) => movingBlockIds.add(id));
        }
      } else {
        const nextSet = new Set<string>([blockId]);
        notifySelect(nextSet, blockId);
        movedRootIds = [blockId];
        const sub = collectSubtreeIds(activeModule, blockId);
        sub.forEach((id) => movingBlockIds.add(id));
      }

      if (readOnly) return;

      dragPointerIdRef.current = e.pointerId;
      containerRef.current?.setPointerCapture(e.pointerId);

      setDragState({
        primaryBlockId: blockId,
        movedRootIds,
        movingBlockIds,
        startClientX: e.clientX,
        startClientY: e.clientY,
        deltaX: 0,
        deltaY: 0,
        activated: false,
        isBatch: movedRootIds.length > 1,
      });
    },
    [activeModule, cancelCameraAnimation, notifySelect, readOnly, selectedBlockIds]
  );

  // Canvas background pointer handlers (pan, two-finger pinch zoom, marquee box select)
  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      setContextMenu(null);
      cancelCameraAnimation();

      if (e.pointerType === 'touch') {
        activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeTouchesRef.current.size === 2) {
          // Begin two-finger pinch zoom
          panStateRef.current = null;
          setMarquee(null);
          const pts = Array.from(activeTouchesRef.current.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
          const midClientX = (pts[0].x + pts[1].x) * 0.5;
          const midClientY = (pts[0].y + pts[1].y) * 0.5;
          const el = containerRef.current;
          const rect = el ? el.getBoundingClientRect() : { left: 0, top: 0 };
          const cam = cameraRef.current;
          pinchStateRef.current = {
            initialDistance: dist,
            initialZoom: cam.zoom,
            worldAnchorX: (midClientX - rect.left - cam.panX) / cam.zoom,
            worldAnchorY: (midClientY - rect.top - cam.panY) / cam.zoom,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }

        // Single-finger touch on empty pegboard pans smoothly
        panStateRef.current = {
          pointerId: e.pointerId,
          startClientX: e.clientX,
          startClientY: e.clientY,
          startPanX: cameraRef.current.panX,
          startPanY: cameraRef.current.panY,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }

      // Middle mouse button OR Space + Left mouse button -> Pan
      if (e.button === 1 || (e.button === 0 && spacePressedRef.current)) {
        e.preventDefault();
        panStateRef.current = {
          pointerId: e.pointerId,
          startClientX: e.clientX,
          startClientY: e.clientY,
          startPanX: cameraRef.current.panX,
          startPanY: cameraRef.current.panY,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }

      // Left click on empty pegboard -> Marquee box selection
      if (e.button === 0) {
        const worldPt = clientToWorld(e.clientX, e.clientY);
        notifySelect(new Set(), null);
        setMarquee({
          pointerId: e.pointerId,
          startWorldX: worldPt.x,
          startWorldY: worldPt.y,
          currWorldX: worldPt.x,
          currWorldY: worldPt.y,
        });
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    },
    [cancelCameraAnimation, clientToWorld, notifySelect]
  );

  const handleCanvasPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      // Handle active multi-touch pinch zoom
      if (e.pointerType === 'touch' && activeTouchesRef.current.has(e.pointerId)) {
        activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeTouchesRef.current.size === 2 && pinchStateRef.current) {
          const pts = Array.from(activeTouchesRef.current.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
          const midClientX = (pts[0].x + pts[1].x) * 0.5;
          const midClientY = (pts[0].y + pts[1].y) * 0.5;
          const el = containerRef.current;
          const rect = el ? el.getBoundingClientRect() : { left: 0, top: 0 };
          const pinch = pinchStateRef.current;
          const nextZoom = clampZoom(pinch.initialZoom * (dist / pinch.initialDistance));
          setCamera({
            zoom: nextZoom,
            panX: midClientX - rect.left - pinch.worldAnchorX * nextZoom,
            panY: midClientY - rect.top - pinch.worldAnchorY * nextZoom,
          });
          return;
        }
      }

      // Handle canvas panning
      if (panStateRef.current && panStateRef.current.pointerId === e.pointerId) {
        const pan = panStateRef.current;
        const dx = e.clientX - pan.startClientX;
        const dy = e.clientY - pan.startClientY;
        setCamera((prev) => ({
          ...prev,
          panX: pan.startPanX + dx,
          panY: pan.startPanY + dy,
        }));
        return;
      }

      // Handle marquee selection
      if (marquee && marquee.pointerId === e.pointerId) {
        const worldPt = clientToWorld(e.clientX, e.clientY);
        const nextMarquee: MarqueeState = {
          ...marquee,
          currWorldX: worldPt.x,
          currWorldY: worldPt.y,
        };
        setMarquee(nextMarquee);

        const selectionRect: Rect = {
          x: Math.min(nextMarquee.startWorldX, nextMarquee.currWorldX),
          y: Math.min(nextMarquee.startWorldY, nextMarquee.currWorldY),
          width: Math.abs(nextMarquee.currWorldX - nextMarquee.startWorldX),
          height: Math.abs(nextMarquee.currWorldY - nextMarquee.startWorldY),
        };
        const hits = blockQuadtree.query(selectionRect);
        const nextSet = new Set<string>();
        for (let i = 0; i < hits.length; i++) {
          nextSet.add(hits[i].blockId);
        }
        notifySelect(nextSet, hits.length > 0 ? hits[0].blockId : null);
        return;
      }

      // Handle active block drag & O(log N) magnetic snap lookup
      if (dragState && dragPointerIdRef.current === e.pointerId) {
        const rawDx = e.clientX - dragState.startClientX;
        const rawDy = e.clientY - dragState.startClientY;
        const distScreen = Math.hypot(rawDx, rawDy);

        if (!dragState.activated && distScreen < DRAG_THRESHOLD_PX) {
          return;
        }

        if (!dragState.activated) {
          historyRef.current.beginTransaction(astRef.current);
        }

        const zoom = cameraRef.current.zoom;
        const deltaX = rawDx / zoom;
        const deltaY = rawDy / zoom;

        const nextDrag: ActiveDragState = {
          ...dragState,
          deltaX,
          deltaY,
          activated: true,
        };
        setDragState(nextDrag);

        if (!nextDrag.isBatch) {
          const candidate = findSnapCandidate({
            module: activeModule,
            definitions,
            layouts: layoutResult.layouts,
            portQuadtree,
            draggedBlockId: nextDrag.primaryBlockId,
            deltaX,
            deltaY,
          });
          setSnapCandidate(candidate);
        } else {
          setSnapCandidate(null);
        }
      }
    },
    [
      activeModule,
      blockQuadtree,
      clientToWorld,
      definitions,
      dragState,
      layoutResult.layouts,
      marquee,
      notifySelect,
      portQuadtree,
    ]
  );

  const finishInteraction = useCallback(
    (pointerId: number) => {
      if (activeTouchesRef.current.has(pointerId)) {
        activeTouchesRef.current.delete(pointerId);
        if (activeTouchesRef.current.size < 2) {
          pinchStateRef.current = null;
        }
      }

      if (panStateRef.current && panStateRef.current.pointerId === pointerId) {
        panStateRef.current = null;
      }

      if (marquee && marquee.pointerId === pointerId) {
        setMarquee(null);
      }

      if (dragState && dragPointerIdRef.current === pointerId) {
        dragPointerIdRef.current = null;
        const currentDrag = dragState;
        const currentCandidate = snapCandidate;
        setDragState(null);
        setSnapCandidate(null);

        if (!currentDrag.activated) {
          historyRef.current.cancelTransaction();
          return;
        }

        let nextAst = astRef.current;

        if (!currentDrag.isBatch && currentCandidate) {
          nextAst = applySnapToAst(
            astRef.current,
            activeModuleId,
            currentCandidate,
            definitions,
            layoutResult.layouts
          );
          triggerSnapSettle(currentDrag.primaryBlockId);
        } else if (!currentDrag.isBatch) {
          const origLayout = layoutResult.layouts[currentDrag.primaryBlockId];
          const origPos = origLayout
            ? { x: origLayout.box.x, y: origLayout.box.y }
            : activeModule.nodes[currentDrag.primaryBlockId]?.pos ?? { x: 0, y: 0 };
          const targetPos: Point = {
            x: Math.round(origPos.x + currentDrag.deltaX),
            y: Math.round(origPos.y + currentDrag.deltaY),
          };
          nextAst = detachBlockFromAst(
            astRef.current,
            activeModuleId,
            currentDrag.primaryBlockId,
            definitions,
            targetPos
          );
        } else {
          // Batch move all selected top-level roots as a single atomic AST update
          const moves: Record<string, Point> = {};
          for (let i = 0; i < currentDrag.movedRootIds.length; i++) {
            const rid = currentDrag.movedRootIds[i];
            const lay = layoutResult.layouts[rid];
            const base = lay
              ? { x: lay.box.x, y: lay.box.y }
              : activeModule.nodes[rid]?.pos ?? { x: 0, y: 0 };
            moves[rid] = {
              x: Math.round(base.x + currentDrag.deltaX),
              y: Math.round(base.y + currentDrag.deltaY),
            };
          }
          nextAst = moveBlocksInAst(
            astRef.current,
            activeModuleId,
            moves,
            definitions,
            true
          );
        }

        const committed = historyRef.current.commitTransaction(nextAst);
        if (committed) {
          setHistoryTick((t) => t + 1);
          onChange(nextAst);
        }
      }
    },
    [
      activeModule.nodes,
      activeModuleId,
      definitions,
      dragState,
      layoutResult.layouts,
      marquee,
      onChange,
      snapCandidate,
      triggerSnapSettle,
    ]
  );

  const handleCanvasPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      finishInteraction(e.pointerId);
    },
    [finishInteraction]
  );

  const handleBlockContextMenu = useCallback(
    (e: React.MouseEvent<HTMLDivElement>, blockId: string) => {
      e.preventDefault();
      e.stopPropagation();
      const el = containerRef.current;
      const rect = el ? el.getBoundingClientRect() : { left: 0, top: 0, width: 800, height: 600 };
      const menuW = 168;
      const menuH = 164;
      const rawX = e.clientX - rect.left;
      const rawY = e.clientY - rect.top;
      const clampedX = Math.max(8, Math.min(rect.width - menuW - 8, rawX));
      const clampedY = Math.max(8, Math.min(rect.height - menuH - 8, rawY));

      if (!selectedBlockIds.has(blockId)) {
        notifySelect(new Set([blockId]), blockId);
      }
      setContextMenu({ blockId, x: clampedX, y: clampedY });
    },
    [notifySelect, selectedBlockIds]
  );

  const handleInputChange = useCallback(
    (blockId: string, slotName: string, value: string, kind: 'literal' | 'field') => {
      if (readOnly) return;
      const nextAst = updateBlockInputInAst(
        astRef.current,
        activeModuleId,
        blockId,
        slotName,
        value,
        kind
      );
      commitChange(nextAst, true);
    },
    [activeModuleId, commitChange, readOnly]
  );

  const handleToggleCollapse = useCallback(
    (blockId: string) => {
      if (readOnly) return;
      const nextAst = toggleBlockCollapsedInAst(astRef.current, activeModuleId, blockId);
      commitChange(nextAst, true);
    },
    [activeModuleId, commitChange, readOnly]
  );

  const handleZoomBy = useCallback(
    (factor: number) => {
      cancelCameraAnimation();
      setCamera((prev) => {
        const nextZoom = clampZoom(prev.zoom * factor);
        if (nextZoom === prev.zoom) return prev;
        const cx = viewport.width * 0.5;
        const cy = viewport.height * 0.5;
        const wx = (cx - prev.panX) / prev.zoom;
        const wy = (cy - prev.panY) / prev.zoom;
        return {
          zoom: nextZoom,
          panX: cx - wx * nextZoom,
          panY: cy - wy * nextZoom,
        };
      });
    },
    [cancelCameraAnimation, viewport.width, viewport.height]
  );

  const handleResetView = useCallback(() => {
    cancelCameraAnimation();
    setCamera({ panX: 0, panY: 0, zoom: 1 });
  }, [cancelCameraAnimation]);

  const handleAutoArrange = useCallback(() => {
    if (readOnly) return;
    const nextAst = autoArrangeAst(astRef.current, activeModuleId, definitions);
    commitChange(nextAst, true);
    setCamera({ panX: 0, panY: 0, zoom: 1 });
  }, [activeModuleId, commitChange, definitions, readOnly]);

  const handleMinimapNavigate = useCallback(
    (worldCenterX: number, worldCenterY: number) => {
      cancelCameraAnimation();
      setCamera((prev) => ({
        ...prev,
        panX: viewport.width * 0.5 - worldCenterX * prev.zoom,
        panY: viewport.height * 0.5 - worldCenterY * prev.zoom,
      }));
    },
    [cancelCameraAnimation, viewport.width, viewport.height]
  );

  // Pegboard dot grid spacing scales cleanly with camera zoom
  const gridStep = camera.zoom < 0.5 ? 44 * camera.zoom : 22 * camera.zoom;
  const dotRadius = Math.max(0.9, Math.min(1.8, 1.25 * camera.zoom));

  const contextBlock = contextMenu ? activeModule.nodes[contextMenu.blockId] : null;
  const ghostBlockLayout =
    snapCandidate && dragState?.activated
      ? layoutResult.layouts[snapCandidate.draggedBlockId]
      : null;
  const ghostBlockNode =
    snapCandidate && dragState?.activated
      ? activeModule.nodes[snapCandidate.draggedBlockId]
      : null;
  const ghostBlockDef = ghostBlockNode ? definitions[ghostBlockNode.type] ?? FALLBACK_DEF : null;

  const canUndo = historyTick >= 0 && historyRef.current.canUndo;
  const canRedo = historyTick >= 0 && historyRef.current.canRedo;

  const marqueeBox: Rect | null = marquee
    ? {
        x: Math.min(marquee.startWorldX, marquee.currWorldX),
        y: Math.min(marquee.startWorldY, marquee.currWorldY),
        width: Math.abs(marquee.currWorldX - marquee.startWorldX),
        height: Math.abs(marquee.currWorldY - marquee.startWorldY),
      }
    : null;

  return (
    <div
      ref={containerRef}
      data-pegboard-canvas="true"
      data-color-mode={colorMode}
      data-rendered-count={renderedBlockIds.length}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={handleCanvasPointerUp}
      onPointerCancel={handleCanvasPointerUp}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        fontFamily: FONT_FAMILY,
        overflow: 'hidden',
        backgroundColor: 'var(--bg-primary, #ffffff)',
        backgroundImage: `radial-gradient(var(--dot-color, #d4d4d8) ${dotRadius}px, transparent ${dotRadius}px)`,
        backgroundSize: `${gridStep}px ${gridStep}px`,
        backgroundPosition: `${camera.panX}px ${camera.panY}px`,
        cursor: spacePressed ? 'grab' : 'default',
        userSelect: 'none',
        touchAction: 'none',
      }}
    >
      <style>{ENGINE_SCOPED_STYLES}</style>

      {/* World transform layer */}
      <div
        data-world-layer="true"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 0,
          height: 0,
          transformOrigin: '0 0',
          transform: `translate3d(${camera.panX}px, ${camera.panY}px, 0) scale(${camera.zoom})`,
        }}
      >
        {/* Translucent magnetic snap ghost silhouette & port highlight ring */}
        {snapCandidate && ghostBlockLayout && ghostBlockDef && (
          <svg
            data-snap-ghost="true"
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: 1,
              height: 1,
              overflow: 'visible',
              pointerEvents: 'none',
              zIndex: 950,
            }}
          >
            <g
              transform={`translate(${snapCandidate.ghostOffset.x}, ${snapCandidate.ghostOffset.y})`}
            >
              <path
                d={buildBlockSvgPath(
                  ghostBlockDef.shape,
                  ghostBlockLayout,
                  Boolean(ghostBlockNode?.collapsed)
                )}
                fill="var(--accent, #0a0a0a)"
                fillOpacity={0.12}
                stroke="var(--accent, #0a0a0a)"
                strokeWidth={1.75}
                strokeDasharray="6 4"
                strokeLinejoin="round"
              />
            </g>

            {/* Glowing target port highlight */}
            <circle
              cx={snapCandidate.targetPort.x}
              cy={snapCandidate.targetPort.y}
              r={10}
              fill="var(--success, #16a34a)"
              fillOpacity={0.22}
              stroke="var(--success, #16a34a)"
              strokeWidth={2}
              className="cw-port-ring"
            />
            <circle
              cx={snapCandidate.targetPort.x}
              cy={snapCandidate.targetPort.y}
              r={4}
              fill="var(--success, #16a34a)"
            />
          </svg>
        )}

        {/* Viewport-culled visible blocks */}
        {renderedBlockIds.map((id) => {
          const node = activeModule.nodes[id];
          const layout = layoutResult.layouts[id];
          if (!node || !layout || layout.isHidden) return null;
          const def = definitions[node.type] ?? {
            ...FALLBACK_DEF,
            type: node.type,
            label: node.type,
          };
          const isBeingDragged = Boolean(dragState?.activated && dragState.movingBlockIds.has(id));

          return (
            <BlockItem
              key={id}
              node={node}
              definition={def}
              layout={layout}
              colorMode={colorMode}
              isSelected={selectedBlockIds.has(id)}
              isHighlighted={highlightedBlockId === id}
              isDragging={isBeingDragged}
              isJustSnapped={recentlySnappedId === id}
              dragOffset={
                isBeingDragged && dragState
                  ? { x: dragState.deltaX, y: dragState.deltaY }
                  : null
              }
              readOnly={readOnly}
              onPointerDown={handleBlockPointerDown}
              onContextMenu={handleBlockContextMenu}
              onInputChange={handleInputChange}
              onToggleCollapse={handleToggleCollapse}
            />
          );
        })}

        {/* Multi-select marquee rectangle */}
        {marqueeBox && marqueeBox.width > 2 && marqueeBox.height > 2 && (
          <div
            data-marquee="true"
            style={{
              position: 'absolute',
              left: marqueeBox.x,
              top: marqueeBox.y,
              width: marqueeBox.width,
              height: marqueeBox.height,
              borderRadius: 8,
              border: '1.5px solid var(--accent, #0a0a0a)',
              background: 'var(--accent, #0a0a0a)',
              opacity: 0.1,
              pointerEvents: 'none',
              zIndex: 1200,
            }}
          />
        )}
      </div>

      {/* Monochrome streamlined bottom-left floating controls */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 16,
          bottom: 16,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          padding: 4,
          borderRadius: 9999,
          background: 'var(--bg-elevated, #ffffff)',
          border: '1px solid var(--border, #e5e7eb)',
          boxShadow: 'var(--shadow-md, 0 8px 24px rgba(10, 10, 10, 0.08))',
          zIndex: 40,
        }}
      >
        {!readOnly && (
          <>
            <ToolbarButton title="撤銷" disabled={!canUndo} onClick={handleUndo}>
              <Undo2 size={15} strokeWidth={1.85} />
            </ToolbarButton>
            <ToolbarButton title="重做" disabled={!canRedo} onClick={handleRedo}>
              <Redo2 size={15} strokeWidth={1.85} />
            </ToolbarButton>
            <div
              style={{
                width: 1,
                height: 18,
                background: 'var(--border, #e5e7eb)',
                margin: '0 2px',
              }}
            />
          </>
        )}

        <ToolbarButton title="縮小" disabled={camera.zoom <= MIN_ZOOM} onClick={() => handleZoomBy(0.84)}>
          <ZoomOut size={15} strokeWidth={1.85} />
        </ToolbarButton>
        <span
          style={{
            minWidth: 42,
            textAlign: 'center',
            fontSize: 12,
            fontWeight: 600,
            color: 'var(--text-secondary, #6b7280)',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {Math.round(camera.zoom * 100)}%
        </span>
        <ToolbarButton title="放大" disabled={camera.zoom >= MAX_ZOOM} onClick={() => handleZoomBy(1.18)}>
          <ZoomIn size={15} strokeWidth={1.85} />
        </ToolbarButton>
        <ToolbarButton title="重設視角" onClick={handleResetView}>
          <RotateCcw size={14} strokeWidth={1.85} />
        </ToolbarButton>

        {!readOnly && (
          <>
            <div
              style={{
                width: 1,
                height: 18,
                background: 'var(--border, #e5e7eb)',
                margin: '0 2px',
              }}
            />
            <ToolbarButton title="自動整理" onClick={handleAutoArrange}>
              <LayoutGrid size={15} strokeWidth={1.85} />
            </ToolbarButton>
          </>
        )}
      </div>

      {/* Real-time bottom-right Minimap */}
      <Minimap
        nodes={activeModule.nodes}
        definitions={definitions}
        layouts={layoutResult.layouts}
        visibleBlockIds={layoutResult.visibleBlockIds}
        worldBounds={layoutResult.worldBounds}
        viewportWidth={viewport.width}
        viewportHeight={viewport.height}
        camera={camera}
        colorMode={colorMode}
        selectedBlockIds={selectedBlockIds}
        highlightedBlockId={highlightedBlockId}
        onNavigate={handleMinimapNavigate}
      />

      {/* Right-click block context menu */}
      {contextMenu && contextBlock && (
        <div
          role="menu"
          data-context-menu="true"
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            left: contextMenu.x,
            top: contextMenu.y,
            minWidth: 164,
            padding: 6,
            borderRadius: 14,
            background: 'var(--bg-elevated, #ffffff)',
            border: '1px solid var(--border, #e5e7eb)',
            boxShadow: 'var(--shadow-lg, 0 18px 48px rgba(10, 10, 10, 0.12))',
            zIndex: 60,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          <ContextMenuItem
            disabled={readOnly}
            icon={<Copy size={14} strokeWidth={1.85} />}
            label="複製區塊"
            onClick={() => {
              if (readOnly) return;
              const { ast: nextAst, duplicatedRootId } = duplicateBlockSubtreeInAst(
                astRef.current,
                activeModuleId,
                contextMenu.blockId,
                layoutResult.layouts
              );
              commitChange(nextAst, true);
              if (duplicatedRootId) {
                notifySelect(new Set([duplicatedRootId]), duplicatedRootId);
              }
              setContextMenu(null);
            }}
          />
          <ContextMenuItem
            disabled={readOnly}
            icon={
              contextBlock.disabled ? (
                <CheckCircle2 size={14} strokeWidth={1.85} />
              ) : (
                <Ban size={14} strokeWidth={1.85} />
              )
            }
            label={contextBlock.disabled ? '啟用區塊' : '停用區塊'}
            onClick={() => {
              if (readOnly) return;
              const nextAst = toggleBlockDisabledInAst(
                astRef.current,
                activeModuleId,
                contextMenu.blockId
              );
              commitChange(nextAst, true);
              setContextMenu(null);
            }}
          />
          <ContextMenuItem
            disabled={readOnly}
            icon={
              contextBlock.collapsed ? (
                <UnfoldVertical size={14} strokeWidth={1.85} />
              ) : (
                <FoldVertical size={14} strokeWidth={1.85} />
              )
            }
            label={contextBlock.collapsed ? '展開區塊' : '折疊區塊'}
            onClick={() => {
              if (readOnly) return;
              handleToggleCollapse(contextMenu.blockId);
              setContextMenu(null);
            }}
          />
          <div
            style={{
              height: 1,
              margin: '4px 6px',
              background: 'var(--border, #e5e7eb)',
            }}
          />
          <ContextMenuItem
            disabled={readOnly}
            danger
            icon={<Trash2 size={14} strokeWidth={1.85} />}
            label="刪除區塊"
            onClick={() => {
              if (readOnly) return;
              const nextAst = deleteBlocksInAst(
                astRef.current,
                activeModuleId,
                [contextMenu.blockId],
                definitions,
                layoutResult.layouts
              );
              commitChange(nextAst, true);
              notifySelect(new Set(), null);
              setContextMenu(null);
            }}
          />
        </div>
      )}
    </div>
  );
};

interface ToolbarButtonProps {
  title: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

const ToolbarButton: React.FC<ToolbarButtonProps> = ({ title, disabled, onClick, children }) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    disabled={disabled}
    onClick={onClick}
    style={{
      width: 30,
      height: 30,
      borderRadius: 9999,
      border: 'none',
      background: 'transparent',
      color: 'var(--text-primary, #0a0a0a)',
      opacity: disabled ? 0.35 : 1,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: disabled ? 'default' : 'pointer',
      transition: 'background 0.16s var(--spring, cubic-bezier(0.22, 1, 0.36, 1))',
    }}
  >
    {children}
  </button>
);

interface ContextMenuItemProps {
  icon: React.ReactNode;
  label: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

const ContextMenuItem: React.FC<ContextMenuItemProps> = ({
  icon,
  label,
  danger,
  disabled,
  onClick,
}) => (
  <button
    type="button"
    role="menuitem"
    disabled={disabled}
    onClick={onClick}
    style={{
      width: '100%',
      padding: '8px 10px',
      borderRadius: 9,
      border: 'none',
      background: 'transparent',
      color: danger ? 'var(--danger, #dc2626)' : 'var(--text-primary, #0a0a0a)',
      opacity: disabled ? 0.4 : 1,
      fontSize: 13,
      fontWeight: 500,
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      textAlign: 'left',
      cursor: disabled ? 'default' : 'pointer',
    }}
  >
    {icon}
    <span>{label}</span>
  </button>
);
