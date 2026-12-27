/**
 * Random sequences with a result that is counted here, without the library. sequences.test.ts checks only that the screen, the
 * model and the events agree with each other: if all of them were wrong in the same way, it would not notice.
 */
import { expect, it } from 'vitest';
import { nextTick } from 'vue';
import { layout, models, mountBlock, pointer, resizeContent } from './helpers';
import type { DragResizeRect } from '../src';

const FIRST = 1, LAST = 24;
function source(seed: number) {
  let state = seed;
  return (n: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * n);
  };
}

async function flush() {
  for (let n = 0; n < 15; n++) await nextTick();
}

function arrow(el: HTMLElement, key: string, shiftKey = false) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));
}

type RecordStep = (step: string, actual: unknown, expected: unknown) => void;
type Sequence = (pick: ReturnType<typeof source>, record: RecordStep) => Promise<void>;

const groups: Record<string, Sequence> = {
  'a limit in the handler, a series of keys with and without pauses': async (pick, record) => {
    const limit = 10 + pick(50);
    let x = limit - pick(4);
    const seen: number[] = [], expected: number[] = [];
    const b = mountBlock({ x, isActive: true, onDragstop: (r: DragResizeRect) => seen.push(r.left) });
    b.props['onUpdate:x'] = (v: number) => (b.props.x = Math.min(v, limit));
    try {
      await flush();
      for (let i = 0, count = 3 + pick(4); i < count; i++) {
        const dx = (pick(4) ? 1 : -1) * (pick(2) ? 10 : 1);
        const pause = pick(2) === 0;
        arrow(b.el, dx > 0 ? 'ArrowRight' : 'ArrowLeft', Math.abs(dx) === 10);
        x = Math.min(limit, x + dx);
        expected.push(x);
        if (pause) await flush();
        record('dx=' + dx + (pause ? ' + a tick' : ''), seen.every(value => value <= limit), true);
      }
      await flush();
      record('every dragstop, in order', seen, expected);
      record('the model and the screen', [b.props.x, b.box()[0]], [x, x]);
    } finally { b.wrapper.unmount(); }
  },

  'a refused size, a larger parent, a smaller parent again': async (pick, record) => {
    const width = 410 + pick(150);
    const small = width - 30 - pick(90);
    const b = mountBlock({ w: width, parentLimitation: true, parentW: width + 10, axis: 'y' });
    let accept = false;
    b.props['onUpdate:w'] = (v: number) => { if (accept) b.props.w = v; };
    try {
      await flush();
      b.props.parentW = small;
      await flush();
      record('refused', [b.props.w, b.box()[2]], [width, small]);
      for (let n = pick(4); n > 0; n--) {
        b.vm.moveTo(0, pick(60));
        await flush();
      }
      record('not sent again by a move', b.sent('update:w'), [[small]]);
      b.props.parentW = width + pick(80);
      await flush();
      record('larger parent', b.box()[2], width);
      accept = true;
      const last = small - pick(2);
      b.props.parentW = last;
      await flush();
      record('smaller parent again', [b.props.w, b.box()[2]], [last, last]);
    } finally { b.wrapper.unmount(); }
  },

  'the axis chosen at the threshold, two scales, a value from code, a cancel': async (pick, record) => {
    const axis = pick(2) ? 'x' : 'y';
    const x = 30 + pick(40), y = 20 + pick(30);
    const sx = [0.5, 1, 2][pick(3)]!, sy = [0.5, 1, 2][pick(3)]!;
    const b = mountBlock({ x, y, axis: 'both', parentScaleX: sx, parentScaleY: sy, dragThreshold: 5 });
    try {
      pointer(b.el, 'pointerdown');
      pointer(b.el, 'pointermove', 1, 2);
      b.props.axis = axis;
      await flush();
      record('before the threshold', b.box().slice(0, 2), [x, y]);
      const tx = 10 + 2 * pick(9), ty = -16 - 2 * pick(6);
      pointer(b.el, 'pointermove', tx, ty);
      await flush();
      record('first movement ' + axis, b.box().slice(0, 2), [x + (axis === 'x' ? tx / sx : 0), y + (axis === 'y' ? ty / sy : 0)]);
      const external = 70 + pick(30);
      b.props[axis === 'x' ? 'y' : 'x'] = external;
      b.props.axis = axis === 'x' ? 'y' : 'x';
      await flush();
      pointer(b.el, 'pointermove', 2 * tx, 2 * ty);
      await flush();
      record('the axis stays', b.box().slice(0, 2), axis === 'x' ? [x + 2 * tx / sx, external] : [external, y + 2 * ty / sy]);
      b.vm.cancel();
      pointer(b.el, 'pointerup');
      await flush();
      record('cancelled', b.box().slice(0, 2), axis === 'x' ? [x, external] : [external, y]);
    } finally { b.wrapper.unmount(); }
  },

  'no limits: the start and the shift, the opposite edge stays, Escape brings everything back': async (pick, record) => {
    const start = { x: 200 + pick(200), y: 200 + pick(200), w: 200 + pick(100), h: 200 + pick(100) };
    const sx = [0.5, 1, 2][pick(3)]!, sy = [0.5, 1, 2][pick(3)]!;
    const b = mountBlock({ ...start, isActive: true, parentScaleX: sx, parentScaleY: sy });
    models(b.props, 'x', 'y', 'w', 'h');
    const numbers = (r: typeof start) => [r.x, r.y, r.w, r.h];
    try {
      await flush();
      let { x, y, w, h } = start;
      for (let n = 0; n < 3; n++) {
        const handle = [null, 'tl', 'tm', 'tr', 'mr', 'br', 'bm', 'bl', 'ml'][pick(9)]!;
        // Even numbers, so that every scale gives whole pixels.
        const moves = [0, 1, 2].slice(0, 1 + pick(3)).map(() => [2 * (pick(21) - 10), 2 * (pick(21) - 10)] as const);
        const [mx, my] = moves.at(-1)!;
        const dx = mx / sx, dy = my / sy;
        const isMoved = moves.some(([a, c]) => (handle ? a || c : Math.hypot(a, c) >= 3));
        const next = !handle ? { x: x + dx, y: y + dy, w, h } : {
          x: handle.includes('l') ? x + dx : x,
          y: handle.startsWith('t') ? y + dy : y,
          w: handle.includes('l') ? w - dx : handle.endsWith('r') ? w + dx : w,
          h: handle.startsWith('t') ? h - dy : handle.startsWith('b') ? h + dy : h,
        };
        const isCancelled = pick(4) === 0;
        const stops = b.sent(handle ? 'resizestop' : 'dragstop').length;
        pointer(handle ? b.handle(handle) : b.el, 'pointerdown');
        for (const move of moves) pointer(document.body, 'pointermove', ...move);
        if (isCancelled) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        pointer(document.body, 'pointerup', mx, my);
        await flush();
        if (isMoved && !isCancelled) ({ x, y, w, h } = next);
        const expected = numbers({ x, y, w, h });
        const step = `${handle ?? 'body'} ${JSON.stringify(moves)}${isCancelled ? ' Escape' : ''}`;
        record(step, [b.box(), numbers(b.props as typeof start)], [expected, expected]);
        const ends = b.sent(handle ? 'resizestop' : 'dragstop').slice(stops).map(([r]) => Object.values(r as DragResizeRect));
        record('its end event', ends, isMoved ? [expected] : []);
      }
      const first = [x, y, w, h];
      const on = pick(2) ? b.el : b.handle('br');
      for (let n = 0; n < 4; n++) {
        arrow(on, ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'][pick(4)]!, !!pick(2));
        if (pick(2)) await flush();
      }
      await flush();
      arrow(on, 'Escape');
      await flush();
      record('Escape after the keys', [b.box(), numbers(b.props as typeof start)], [first, first]);
    } finally { b.wrapper.unmount(); }
  },

  'two blocks in one tick': async (pick, record) => {
    const log: string[] = [];
    const make = (id: string) => mountBlock({ isActive: true,
      onDragstart: () => log.push(id + '+'), onDragstop: (r: DragResizeRect) => log.push(id + r.left) });
    const a = make('A'), b = make('B');
    try {
      const dx = 5 + pick(45);
      const cancel = !!pick(2);
      arrow(a.el, 'ArrowRight');
      pointer(b.el, 'pointerdown');
      pointer(b.el, 'pointermove', dx);
      if (cancel) b.vm.cancel();
      pointer(b.el, 'pointerup', dx);
      record('before the tick', [...log], cancel ? ['A+', 'B+'] : ['A+', 'B+', 'B' + dx]);
      await flush();
      record('after the tick', log, cancel ? ['A+', 'B+', 'A1', 'B0'] : ['A+', 'B+', 'B' + dx, 'A1']);
    } finally { a.wrapper.unmount(); b.wrapper.unmount(); }
  },

  'the automatic height of a text that wraps': async (pick, record) => {
    const width = 110 + pick(60), line = 16 + pick(8);
    const b = mountBlock({ w: width, h: 'auto', isActive: true, parentLimitation: true });
    const content = b.el.querySelector<HTMLElement>('.vdr-content')!;
    Object.defineProperty(content, 'offsetHeight', { configurable: true,
      get: () => (parseFloat(content.style.width) < width ? 2 : 1) * line });
    try {
      await resizeContent(width, content.offsetHeight);
      await flush();
      const mr = b.handle('mr');
      for (let n = 0; n < 3; n++) {
        const shrink = pick(3) !== 0;
        arrow(mr, shrink ? 'ArrowLeft' : 'ArrowRight', !!pick(2));
        await flush();
        const end = b.sent('resizestop').at(-1)?.[0] as DragResizeRect;
        record('width ' + content.style.width, [end?.height, b.sent('resizestop').length], [content.offsetHeight, n + 1]);
        await resizeContent(width, content.offsetHeight);
      }
    } finally { b.wrapper.unmount(); }
  },

  'a text that shows x, at the right edge': async (pick, record) => {
    const area = 119 + pick(20);
    const updates: number[] = [];
    const b = mountBlock({ x: 99, w: 'auto', isActive: true, parentLimitation: true, parentW: area });
    const content = b.el.querySelector<HTMLElement>('.vdr-content')!;
    let reads = 0;
    // A digit takes 10 pixels. The limit is for a mistake in the library: it must not hang the test.
    Object.defineProperty(content, 'offsetWidth', { configurable: true, get: () => (++reads > 40 ? 30 : String(b.props.x).length * 10) });
    b.props['onUpdate:x'] = (v: number) => { updates.push(v); b.props.x = v; };
    try {
      await resizeContent(20, 40);
      await flush();
      arrow(b.el, 'ArrowRight');
      await new Promise((resolve) => setTimeout(resolve));
      // There is no room for three digits: the block is moved back, and the shorter text does not send it forward again.
      const x = area < 130 ? area - 30 : 100;
      const all = area < 130 ? [100, x] : [100];
      record('area ' + area, [updates, b.box()[0], reads > 40], [all, x, false]);
      record('one end', b.sent('dragstop').map(([r]) => r), [{ left: x, top: 0, width: x < 100 ? 20 : 30, height: 200 }]);
      for (let frame = 0; frame < 3; frame++) await resizeContent(20, 40);
      record('the observer changes nothing', updates, all);
      b.props.parentW = 200;
      await flush();
      record('a larger parent: back to the place that was asked for', [b.props.x, b.box()[0]], [100, 100]);
    } finally { b.wrapper.unmount(); }
  },

  'a fixed width and a rounded x at the right edge': async (pick, record) => {
    const x = 10 * (1 + pick(15));
    const gap = pick(15);
    const w = 500 - gap - x;
    const b = mountBlock({ x, w, parentLimitation: true, isActive: true, 'onUpdate:w': () => {} });
    b.props['onUpdate:x'] = (v: number) => (b.props.x = Math.floor(v / 10) * 10);
    try {
      await flush();
      arrow(b.handle('ml'), 'ArrowRight', true);
      await flush();
      const left = gap < 10 ? x : x + 10;
      record('position and size, gap ' + gap, [b.props.x, b.props.w, ...b.box()], [left, w, left, 0, w, 200]);
      record('the accepted result', b.sent('resizestop').map(([r]) => r), [{ left, top: 0, width: w, height: 200 }]);
    } finally { b.wrapper.unmount(); }
  },
};

for (const [name, run] of Object.entries(groups)) {
  it(name, async () => {
    const failed: number[] = [];
    let example = '';
    for (let seed = FIRST; seed <= LAST; seed++) {
      const steps: string[] = [];
      layout.parent = { w: 500, h: 400 };
      await run(source(seed * 7919), (step, actual, expected) => {
        steps.push(step);
        if (JSON.stringify(actual) === JSON.stringify(expected) || failed.at(-1) === seed) return;
        failed.push(seed);
        if (!example) example = JSON.stringify({ seed, steps, actual, expected });
      });
    }
    expect(failed, 'Seeds ' + failed.join(', ') + '. Example ' + example).toEqual([]);
  });
}
