import type { Rect } from './types';

export interface QuadtreeItem {
  id: string;
  bounds: Rect;
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

export function rectsStrictlyOverlap(a: Rect, b: Rect, epsilon = 1e-6): boolean {
  return (
    a.x + epsilon < b.x + b.width &&
    a.x + a.width - epsilon > b.x &&
    a.y + epsilon < b.y + b.height &&
    a.y + a.height - epsilon > b.y
  );
}

export function rectContains(outer: Rect, inner: Rect, epsilon = 1e-6): boolean {
  return (
    inner.x >= outer.x - epsilon &&
    inner.y >= outer.y - epsilon &&
    inner.x + inner.width <= outer.x + outer.width + epsilon &&
    inner.y + inner.height <= outer.y + outer.height + epsilon
  );
}

export function unionRects(a: Rect, b: Rect): Rect {
  const minX = Math.min(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxX = Math.max(a.x + a.width, b.x + b.width);
  const maxY = Math.max(a.y + a.height, b.y + b.height);
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function expandRect(rect: Rect, padding: number): Rect {
  return {
    x: rect.x - padding,
    y: rect.y - padding,
    width: rect.width + padding * 2,
    height: rect.height + padding * 2,
  };
}

export function pointInRect(x: number, y: number, rect: Rect): boolean {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

interface QuadtreeNode<T extends QuadtreeItem> {
  bounds: Rect;
  midX: number;
  midY: number;
  depth: number;
  items: T[];
  children: [QuadtreeNode<T>, QuadtreeNode<T>, QuadtreeNode<T>, QuadtreeNode<T>] | null;
}

function createNode<T extends QuadtreeItem>(bounds: Rect, depth: number): QuadtreeNode<T> {
  return {
    bounds,
    midX: bounds.x + bounds.width * 0.5,
    midY: bounds.y + bounds.height * 0.5,
    depth,
    items: [],
    children: null,
  };
}

function getQuadrantIndex<T extends QuadtreeItem>(node: QuadtreeNode<T>, rect: Rect): number {
  const top = rect.y >= node.bounds.y && rect.y + rect.height <= node.midY;
  const bottom = rect.y >= node.midY && rect.y + rect.height <= node.bounds.y + node.bounds.height;
  const left = rect.x >= node.bounds.x && rect.x + rect.width <= node.midX;
  const right = rect.x >= node.midX && rect.x + rect.width <= node.bounds.x + node.bounds.width;

  if (top) {
    if (left) return 0;
    if (right) return 1;
  } else if (bottom) {
    if (left) return 2;
    if (right) return 3;
  }
  return -1;
}

export class Quadtree<T extends QuadtreeItem> {
  private root: QuadtreeNode<T>;
  private readonly maxObjects: number;
  private readonly maxDepth: number;
  private count = 0;

  constructor(bounds: Rect, maxObjects = 10, maxDepth = 8) {
    this.maxObjects = Math.max(2, maxObjects);
    this.maxDepth = Math.max(1, maxDepth);
    this.root = createNode(this.normalizeBounds(bounds), 0);
  }

  get size(): number {
    return this.count;
  }

  get bounds(): Rect {
    return this.root.bounds;
  }

  private normalizeBounds(bounds: Rect): Rect {
    const width = Math.max(1, bounds.width);
    const height = Math.max(1, bounds.height);
    return { x: bounds.x, y: bounds.y, width, height };
  }

  private subdivide(node: QuadtreeNode<T>): void {
    const halfW = node.bounds.width * 0.5;
    const halfH = node.bounds.height * 0.5;
    const { x, y } = node.bounds;
    const nextDepth = node.depth + 1;

    node.children = [
      createNode({ x, y, width: halfW, height: halfH }, nextDepth),
      createNode({ x: x + halfW, y, width: halfW, height: halfH }, nextDepth),
      createNode({ x, y: y + halfH, width: halfW, height: halfH }, nextDepth),
      createNode({ x: x + halfW, y: y + halfH, width: halfW, height: halfH }, nextDepth),
    ];
  }

  private insertIntoNode(node: QuadtreeNode<T>, item: T): void {
    if (node.children !== null) {
      const idx = getQuadrantIndex(node, item.bounds);
      if (idx !== -1) {
        this.insertIntoNode(node.children[idx], item);
        return;
      }
    }

    node.items.push(item);

    if (node.children === null && node.items.length > this.maxObjects && node.depth < this.maxDepth) {
      this.subdivide(node);
      const children = node.children!;
      let writeIdx = 0;
      for (let i = 0; i < node.items.length; i++) {
        const existing = node.items[i];
        const idx = getQuadrantIndex(node, existing.bounds);
        if (idx !== -1) {
          this.insertIntoNode(children[idx], existing);
        } else {
          node.items[writeIdx++] = existing;
        }
      }
      node.items.length = writeIdx;
    }
  }

  insert(item: T): boolean {
    this.insertIntoNode(this.root, item);
    this.count++;
    return true;
  }

  private queryNode(node: QuadtreeNode<T>, range: Rect, out: T[]): void {
    const items = node.items;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (rectsIntersect(item.bounds, range)) {
        out.push(item);
      }
    }

    const children = node.children;
    if (children === null) return;

    for (let i = 0; i < 4; i++) {
      const child = children[i];
      if (rectsIntersect(child.bounds, range)) {
        this.queryNode(child, range, out);
      }
    }
  }

  query(range: Rect, out: T[] = []): T[] {
    // Always evaluate root items even if query extends outside root bounds.
    this.queryNode(this.root, range, out);
    return out;
  }

  clear(newBounds?: Rect): void {
    const bounds = newBounds ? this.normalizeBounds(newBounds) : this.root.bounds;
    this.root = createNode(bounds, 0);
    this.count = 0;
  }

  rebuild(items: readonly T[], explicitBounds?: Rect): void {
    let bounds: Rect;
    if (explicitBounds) {
      bounds = this.normalizeBounds(explicitBounds);
    } else if (items.length === 0) {
      bounds = { x: 0, y: 0, width: 1000, height: 1000 };
    } else {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < items.length; i++) {
        const b = items[i].bounds;
        if (b.x < minX) minX = b.x;
        if (b.y < minY) minY = b.y;
        const r = b.x + b.width;
        const bot = b.y + b.height;
        if (r > maxX) maxX = r;
        if (bot > maxY) maxY = bot;
      }
      const pad = 16;
      bounds = {
        x: minX - pad,
        y: minY - pad,
        width: Math.max(100, maxX - minX + pad * 2),
        height: Math.max(100, maxY - minY + pad * 2),
      };
    }

    this.root = createNode(bounds, 0);
    this.count = 0;
    for (let i = 0; i < items.length; i++) {
      this.insertIntoNode(this.root, items[i]);
      this.count++;
    }
  }
}
