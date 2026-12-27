import { describe, expect, it } from 'vitest';
import { clamp, fitRect, moveRect, resizeRect, snap, type Rect, type ResizeOptions } from '../src/geometry';
import type { Handle } from '../src/types';

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const FREE: ResizeOptions = { minW: 0, minH: 0, maxW: Infinity, maxH: Infinity };
const area = { w: 500, h: 400 };

function expectRect(actual: Rect, expected: Rect) {
  for (const side of ['x', 'y', 'w', 'h'] as const) expect(actual[side], side).toBeCloseTo(expected[side], 6);
}

describe('clamp and snap', () => {
  it.each([
    [5, 0, 10, 5],
    [-1, 0, 10, 0],
    [11, 0, 10, 10],
    [5, 8, 2, 8], // empty range: the minimum wins
  ])('clamp(%d, %d, %d) = %d', (value, min, max, result) => expect(clamp(value, min, max)).toBe(result));

  it.each([
    [24, 50, 0],
    [25, 50, 50],
    [-20, 50, 0],
    [-30, 50, -50],
    [13.3, 0, 13.3], // no grid
    [0.26, 0.25, 0.25],
  ])('snap(%d, %d) = %d', (value, step, result) => expect(snap(value, step)).toBe(result));
});

describe('moveRect', () => {
  it('moves by a fractional distance and keeps the size', () => {
    expect(moveRect(r(10, 20, 100, 50), 0.5, -3.25)).toEqual(r(10.5, 16.75, 100, 50));
  });

  it('does not change the start rectangle', () => {
    const start = r(0, 0, 10, 10);
    moveRect(start, 5, 5);
    expect(start).toEqual(r(0, 0, 10, 10));
  });

  it.each([
    ['x', r(15, 0, 10, 10)],
    ['y', r(0, 7, 10, 10)],
    ['both', r(15, 7, 10, 10)],
    ['none', r(0, 0, 10, 10)],
  ] as const)('axis %s', (axis, expected) => {
    expect(moveRect(r(0, 0, 10, 10), 15, 7, { axis })).toEqual(expected);
  });

  it('does not snap or limit the axis that may not move', () => {
    const start = r(13, 777, 10, 10);
    expect(moveRect(start, 40, 40, { axis: 'x', grid: { x: 50, y: 50 }, bounds: area })).toEqual(r(50, 777, 10, 10));
  });

  it.each([
    [-1000, -1000, 0, 0],
    [1000, 1000, 400, 350],
    [1000, -1000, 400, 0],
    [399.5, 0, 400, 10],
  ])('stays in the area when moved by %d, %d', (dx, dy, x, y) => {
    expect(moveRect(r(10, 10, 100, 50), dx, dy, { bounds: area })).toEqual(r(x, y, 100, 50));
  });

  it('lets a block larger than the area be moved across it, without showing a gap', () => {
    const big = r(0, 0, 800, 400);
    expect(moveRect(big, -100, 0, { bounds: area }).x).toBe(-100);
    expect(moveRect(big, -1000, 0, { bounds: area }).x).toBe(-300);
    expect(moveRect(big, 1000, 0, { bounds: area }).x).toBe(0);
  });

  it('limits only the axis with a known size', () => {
    expect(moveRect(r(0, 0, 10, 10), -5, -5, { bounds: { w: Infinity, h: 100 } })).toEqual(r(-5, 0, 10, 10));
  });

  it('snaps the edge that is closer to the grid', () => {
    const grid = { x: 50, y: 50 };
    expect(moveRect(r(0, 0, 100, 100), 60, 80, { grid })).toEqual(r(50, 100, 100, 100));
    // The right edge (70 + 130 = 200) is exactly on the grid, the left one is not.
    expect(moveRect(r(0, 0, 130, 100), 68, 0, { grid }).x).toBe(70);
  });

  it('a limit is stronger than the grid', () => {
    expect(moveRect(r(0, 0, 100, 100), 420, 0, { grid: { x: 50, y: 50 }, bounds: { w: 480, h: 400 } }).x).toBe(380);
  });
});

describe('resizeRect without ratio', () => {
  it.each<[Handle, Rect]>([
    ['tl', r(110, 120, 90, 80)],
    ['tm', r(100, 120, 100, 80)],
    ['tr', r(100, 120, 110, 80)],
    ['mr', r(100, 100, 110, 100)],
    ['br', r(100, 100, 110, 120)],
    ['bm', r(100, 100, 100, 120)],
    ['bl', r(110, 100, 90, 120)],
    ['ml', r(110, 100, 90, 100)],
  ])('handle %s moves only its own edges', (handle, expected) => {
    expect(resizeRect(r(100, 100, 100, 100), handle, 10, 20, FREE)).toEqual(expected);
  });

  it('keeps fractions', () => {
    expectRect(resizeRect(r(0.5, 0, 100.25, 50), 'mr', 0.5, 0, FREE), r(0.5, 0, 100.75, 50));
  });

  it('keeps the opposite edge in place at the minimum', () => {
    const limits = { ...FREE, minW: 40, minH: 30 };
    expect(resizeRect(r(100, 100, 100, 100), 'tl', 500, 500, limits)).toEqual(r(160, 170, 40, 30));
    expect(resizeRect(r(100, 100, 100, 100), 'br', -500, -500, limits)).toEqual(r(100, 100, 40, 30));
  });

  it('keeps the opposite edge in place at the maximum', () => {
    const limits = { ...FREE, maxW: 150, maxH: 120 };
    expect(resizeRect(r(100, 100, 100, 100), 'tl', -500, -500, limits)).toEqual(r(50, 80, 150, 120));
    expect(resizeRect(r(100, 100, 100, 100), 'br', 500, 500, limits)).toEqual(r(100, 100, 150, 120));
  });

  it('the minimum wins over a smaller maximum', () => {
    expect(resizeRect(r(0, 0, 100, 100), 'mr', 0, 0, { ...FREE, minW: 80, maxW: 60 }).w).toBeGreaterThanOrEqual(80);
  });

  it('never gives a negative size', () => {
    expect(resizeRect(r(0, 0, 100, 100), 'mr', -300, 0, FREE)).toEqual(r(0, 0, 0, 100));
  });

  it('a block smaller than the minimum does not jump and can only grow', () => {
    const limits = { ...FREE, minW: 50, minH: 50 };
    const small = r(10, 10, 30, 30);
    expect(resizeRect(small, 'mr', 100, 0, limits)).toEqual(r(10, 10, 130, 30));
    expect(resizeRect(small, 'bm', 0, 5, limits)).toEqual(r(10, 10, 30, 35));
    expect(resizeRect(small, 'bm', 0, -5, limits)).toEqual(r(10, 10, 30, 30));
  });

  it('a block larger than the maximum does not jump and can only shrink', () => {
    const limits = { ...FREE, maxW: 100 };
    expect(resizeRect(r(0, 0, 200, 50), 'mr', 10, 0, limits).w).toBe(200);
    expect(resizeRect(r(0, 0, 200, 50), 'mr', -30, 0, limits).w).toBe(170);
  });

  it('stops at the edges of the area', () => {
    const options = { ...FREE, bounds: area };
    expect(resizeRect(r(100, 100, 100, 100), 'br', 999, 999, options)).toEqual(r(100, 100, 400, 300));
    expect(resizeRect(r(100, 100, 100, 100), 'tl', -999, -999, options)).toEqual(r(0, 0, 200, 200));
  });

  it('a block outside the area does not jump when it is resized', () => {
    expect(resizeRect(r(450, 0, 100, 100), 'mr', 5, 0, { ...FREE, bounds: area })).toEqual(r(450, 0, 100, 100));
    expect(resizeRect(r(450, 0, 100, 100), 'mr', -5, 0, { ...FREE, bounds: area })).toEqual(r(450, 0, 95, 100));
  });

  it('snaps only the edge that is dragged', () => {
    const options = { ...FREE, grid: { x: 50, y: 50 } };
    expect(resizeRect(r(13, 17, 100, 100), 'mr', 30, 40, options)).toEqual(r(13, 17, 137, 100));
    expect(resizeRect(r(13, 17, 100, 100), 'tl', 30, 40, options)).toEqual(r(50, 50, 63, 67));
  });
});

describe('resizeRect with ratio', () => {
  const ratio = { ...FREE, keepRatio: true };

  it('on a corner the smaller side leads', () => {
    expectRect(resizeRect(r(0, 0, 200, 100), 'br', 100, 20, ratio), r(0, 0, 240, 120));
    expectRect(resizeRect(r(0, 0, 200, 100), 'br', 20, 100, ratio), r(0, 0, 220, 110));
  });

  it('on a corner the opposite corner stays in place', () => {
    expectRect(resizeRect(r(100, 100, 200, 100), 'tl', -20, -10, ratio), r(80, 90, 220, 110));
    expectRect(resizeRect(r(100, 100, 200, 100), 'tr', 20, -10, ratio), r(100, 90, 220, 110));
    expectRect(resizeRect(r(100, 100, 200, 100), 'bl', -20, 10, ratio), r(80, 100, 220, 110));
  });

  it('on an edge the other side grows from its center', () => {
    expectRect(resizeRect(r(100, 100, 200, 100), 'mr', 20, 0, ratio), r(100, 95, 220, 110));
    expectRect(resizeRect(r(100, 100, 200, 100), 'bm', 0, 10, ratio), r(90, 100, 220, 110));
  });

  it('respects the minimum and the maximum of both sides', () => {
    const limits = { ...ratio, minW: 50, minH: 50, maxW: 300, maxH: 300 };
    expectRect(resizeRect(r(0, 0, 200, 100), 'br', -999, -999, limits), r(0, 0, 100, 50));
    expectRect(resizeRect(r(0, 0, 200, 100), 'br', 999, 999, limits), r(0, 0, 300, 150));
  });

  it('stops when any side reaches the edge of the area', () => {
    const options = { ...ratio, bounds: area };
    expectRect(resizeRect(r(0, 0, 200, 100), 'br', 999, 999, options), r(0, 0, 500, 250));
    // 20 pixels above the block, so it may grow by 40 in height.
    expectRect(resizeRect(r(100, 20, 200, 100), 'mr', 999, 0, options), r(100, 0, 280, 140));
  });

  it('without an area the edge handles are not limited by the parent', () => {
    expectRect(resizeRect(r(-50, -50, 200, 100), 'mr', 200, 0, ratio), r(-50, -100, 400, 200));
  });

  it('snaps the leading side and keeps the ratio', () => {
    expectRect(resizeRect(r(0, 0, 200, 100), 'mr', 60, 0, { ...ratio, grid: { x: 50, y: 50 } }), r(0, -12.5, 250, 125));
  });

  it('keeps the ratio through odd sizes', () => {
    const next = resizeRect(r(0, 0, 333, 77), 'br', 41.3, 999, ratio);
    expect(next.w / next.h).toBeCloseTo(333 / 77, 10);
  });

  it('ignores the ratio of a block without a size', () => {
    expect(resizeRect(r(0, 0, 0, 0), 'br', 10, 20, ratio)).toEqual(r(0, 0, 10, 20));
  });
});

describe('fitRect', () => {
  it.each([
    [r(10, 10, 100, 100), r(10, 10, 100, 100)],
    [r(-10, 390, 100, 100), r(0, 300, 100, 100)],
    [r(10, 10, 900, 100), r(0, 10, 500, 100)],
    [r(10.5, 0, 100, 100), r(10.5, 0, 100, 100)],
  ])('%o -> %o', (rect, expected) => expect(fitRect(rect, area)).toEqual(expected));

  it('reduces both sides when the ratio is kept', () => {
    expectRect(fitRect(r(0, 0, 1000, 200), area, { keepRatio: true }), r(0, 0, 500, 100));
  });

  it('only moves a side with a fixed size', () => {
    expect(fitRect(r(450, 0, 100, 900), area, { fixedH: true })).toEqual(r(400, 0, 100, 900));
  });

  it('changes nothing without an area', () => {
    expect(fitRect(r(-5, 9999, 1, 1), { w: Infinity, h: Infinity })).toEqual(r(-5, 9999, 1, 1));
  });
});
