/**
 * Pure geometry of the block: no DOM, no Vue.
 *
 * All rectangles are in the parent's own coordinates (before any CSS scale). Numbers may be fractional; rounding happens
 * only when values leave the component.
 */
import type { Axis, Handle } from './types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Size of the area the block must stay in. `Infinity` on an axis means "no limit on this axis". */
export interface Bounds {
  w: number;
  h: number;
}

/** Grid step per axis. `0` means "no grid on this axis". */
export interface Grid {
  x: number;
  y: number;
}

export interface SizeLimits {
  minW: number;
  minH: number;
  maxW: number;
  maxH: number;
}

export interface MoveOptions {
  axis?: Axis;
  grid?: Grid;
  bounds?: Bounds;
}

export interface ResizeOptions extends SizeLimits {
  grid?: Grid;
  bounds?: Bounds;
  keepRatio?: boolean;
  /** Move only this edge of a corner handle. With `keepRatio` the other one follows. */
  lead?: 'x' | 'y';
}

export const NO_BOUNDS: Bounds = { w: Infinity, h: Infinity };
export const NO_GRID: Grid = { x: 0, y: 0 };

/** Which edge a handle moves on each axis: `-1` left/top, `1` right/bottom, `0` neither. */
type Side = -1 | 0 | 1;

/** If the range is empty, the minimum wins. */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function snap(value: number, step: number): number {
  // `+ 0` turns -0 into 0.
  return step > 0 ? Math.round(value / step) * step + 0 : value;
}

/**
 * Keeps a position inside the area. A block larger than the area may be moved so that any part of it can be seen, but the
 * area always stays covered.
 */
function clampPosition(pos: number, size: number, area: number): number {
  if (area === Infinity) return pos;
  const room = area - size;
  return clamp(pos, Math.min(0, room), Math.max(0, room));
}

/** Moves a block so that the edge closest to a grid line lands on it. */
function snapPosition(pos: number, size: number, step: number): number {
  const byStart = snap(pos, step);
  const byEnd = snap(pos + size, step) - size;
  return Math.abs(byEnd - pos) < Math.abs(byStart - pos) ? byEnd : byStart;
}

/** Moves `start` by `dx`, `dy`. An axis that is not allowed to move is left exactly as it was. */
export function moveRect(start: Rect, dx: number, dy: number, options: MoveOptions = {}): Rect {
  const { axis = 'both', grid = NO_GRID, bounds = NO_BOUNDS } = options;
  const next = { ...start };
  if (axis === 'both' || axis === 'x') {
    next.x = clampPosition(snapPosition(start.x + dx, start.w, grid.x), start.w, bounds.w);
  }
  if (axis === 'both' || axis === 'y') {
    next.y = clampPosition(snapPosition(start.y + dy, start.h, grid.y), start.h, bounds.h);
  }
  return next;
}

export function sideX(handle: Handle): Side {
  return handle[1] === 'l' ? -1 : handle[1] === 'r' ? 1 : 0;
}

export function sideY(handle: Handle): Side {
  return handle[0] === 't' ? -1 : handle[0] === 'b' ? 1 : 0;
}

/** Size after moving one edge, snapped to the grid but not limited yet. */
function rawSize(pos: number, size: number, side: Side, delta: number, step: number): number {
  if (side === 1) return snap(pos + size + delta, step) - pos;
  if (side === -1) return pos + size - snap(pos + delta, step);
  return size;
}

/** The largest size the area allows while the opposite edge (or the center) stays in place. Never less than now. */
function roomFor(pos: number, size: number, side: Side, area: number): number {
  if (area === Infinity) return Infinity;
  const before = pos + size;
  const after = area - pos;
  const room = side === 1 ? after : side === -1 ? before : 2 * Math.min(before, after) - size;
  return Math.max(size, room);
}

/** Puts a block of a new size so that the edge opposite to the handle (or the center) stays in place. */
function anchor(pos: number, size: number, side: Side, nextSize: number): number {
  if (side === 1) return pos;
  if (side === -1) return pos + size - nextSize;
  return pos + (size - nextSize) / 2;
}

/**
 * Resizes `start` by dragging `handle` by `dx`, `dy`.
 *
 * A block that is already smaller than the minimum, larger than the maximum or outside the area does not jump: the limit is
 * relaxed to its current size, so it can only change towards the allowed range.
 */
export function resizeRect(start: Rect, handle: Handle, dx: number, dy: number, options: ResizeOptions): Rect {
  const { grid = NO_GRID, bounds = NO_BOUNDS, keepRatio = false, lead } = options;
  const sx = sideX(handle);
  const sy = sideY(handle);
  const pullsX = sx !== 0 && lead !== 'y';
  const pullsY = sy !== 0 && lead !== 'x';
  if (!pullsX && !pullsY) return { ...start };

  const minW = Math.min(options.minW, start.w);
  const minH = Math.min(options.minH, start.h);
  const maxW = Math.max(options.maxW, options.minW, start.w);
  const maxH = Math.max(options.maxH, options.minH, start.h);

  if (keepRatio && start.w > 0 && start.h > 0) {
    // Everything is expressed as one scale factor, so the ratio cannot drift.
    const scaleX = !pullsX ? Infinity : (start.w + sx * dx) / start.w;
    const scaleY = !pullsY ? Infinity : (start.h + sy * dy) / start.h;
    // On a corner the axis that gives the smaller block leads. Only the leading axis snaps to the grid.
    const wanted =
      scaleX <= scaleY
        ? rawSize(start.x, start.w, sx, dx, grid.x) / start.w
        : rawSize(start.y, start.h, sy, dy, grid.y) / start.h;
    const min = Math.max(minW / start.w, minH / start.h);
    const max = Math.min(
      maxW / start.w,
      maxH / start.h,
      roomFor(start.x, start.w, sx, bounds.w) / start.w,
      roomFor(start.y, start.h, sy, bounds.h) / start.h,
    );
    const scale = clamp(wanted, min, max);
    const w = start.w * scale;
    const h = start.h * scale;
    return { x: anchor(start.x, start.w, sx, w), y: anchor(start.y, start.h, sy, h), w, h };
  }

  const next = { ...start };
  if (pullsX) {
    const max = Math.min(maxW, roomFor(start.x, start.w, sx, bounds.w));
    next.w = clamp(rawSize(start.x, start.w, sx, dx, grid.x), minW, max);
    next.x = anchor(start.x, start.w, sx, next.w);
  }
  if (pullsY) {
    const max = Math.min(maxH, roomFor(start.y, start.h, sy, bounds.h));
    next.h = clamp(rawSize(start.y, start.h, sy, dy, grid.y), minH, max);
    next.y = anchor(start.y, start.h, sy, next.h);
  }
  return next;
}

export interface FitOptions {
  keepRatio?: boolean;
  /** Leave the width as it is, only move the block. */
  fixedW?: boolean;
  /** Leave the height as it is, only move the block. */
  fixedH?: boolean;
}

/** Fits a block into the area: first reduces a block that is too large, then moves it inside. */
export function fitRect(rect: Rect, bounds: Bounds, options: FitOptions = {}): Rect {
  let w = options.fixedW ? rect.w : Math.min(rect.w, bounds.w);
  let h = options.fixedH ? rect.h : Math.min(rect.h, bounds.h);
  if (options.keepRatio && !options.fixedW && !options.fixedH && rect.w > 0 && rect.h > 0) {
    const scale = Math.min(w / rect.w, h / rect.h);
    w = rect.w * scale;
    h = rect.h * scale;
  }
  return { x: clampPosition(rect.x, w, bounds.w), y: clampPosition(rect.y, h, bounds.h), w, h };
}

/**
 * Distance between the centers of neighboring handles along each axis. The press area of a handle must not be larger, or the
 * areas of a small block would overlap.
 */
export function handleGaps(rect: Rect, handles: readonly Handle[]): { x: number; y: number } {
  const middleX = handles.some((handle) => sideX(handle) === 0);
  const middleY = handles.some((handle) => sideY(handle) === 0);
  return { x: middleX ? rect.w / 2 : rect.w, y: middleY ? rect.h / 2 : rect.h };
}
