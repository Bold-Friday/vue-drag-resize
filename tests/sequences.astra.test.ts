/**
 * Дополнение к sequences.test.ts. Здесь точный результат считаем независимо от библиотеки.
 * Каждый номер запускает все семейства. Для одного зерна можно поставить одинаковые FIRST и LAST.
 */
import { expect, it } from 'vitest';
import { nextTick } from 'vue';
import { layout, mountBlock, pointer, resizeContent } from './helpers';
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
  for (let n = 0; n < 5; n++) await nextTick();
}

function arrow(el: HTMLElement, key: string, shiftKey = false) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));
}

type RecordStep = (step: string, actual: unknown, expected: unknown) => void;
type Sequence = (pick: ReturnType<typeof source>, record: RecordStep) => Promise<void>;

const groups: Record<string, Sequence> = {
  'A — ограничение и серия клавиш в одном такте': async (pick, record) => {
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
        record('dx=' + dx + (pause ? ' + такт' : ''), seen.every(value => value <= limit), true);
      }
      await flush();
      record('все dragstop по порядку', seen, expected);
      record('модель и экран', [b.props.x, b.box()[0]], [x, x]);
    } finally { b.wrapper.unmount(); }
  },

  'B — отказ от размера, расширение и повторное сужение': async (pick, record) => {
    const width = 410 + pick(150);
    const small = width - 30 - pick(90);
    const b = mountBlock({ w: width, parentLimitation: true, parentW: width + 10, axis: 'y' });
    let accept = false;
    b.props['onUpdate:w'] = (v: number) => { if (accept) b.props.w = v; };
    try {
      await flush();
      b.props.parentW = small;
      await flush();
      record('отказ', [b.props.w, b.box()[2]], [width, small]);
      for (let n = pick(4); n > 0; n--) {
        b.vm.moveTo(0, pick(60));
        await flush();
      }
      record('нет повтора при движении', b.sent('update:w'), [[small]]);
      b.props.parentW = width + pick(80);
      await flush();
      record('расширение', b.box()[2], width);
      accept = true;
      const last = small - pick(2);
      b.props.parentW = last;
      await flush();
      record('повторное сужение', [b.props.w, b.box()[2]], [last, last]);
    } finally { b.wrapper.unmount(); }
  },

  'C — выбор оси на пороге, две шкалы, внешнее поле и отмена': async (pick, record) => {
    const axis = pick(2) ? 'x' : 'y';
    const x = 30 + pick(40), y = 20 + pick(30);
    const sx = [0.5, 1, 2][pick(3)]!, sy = [0.5, 1, 2][pick(3)]!;
    const b = mountBlock({ x, y, axis: 'both', parentScaleX: sx, parentScaleY: sy, dragThreshold: 5 });
    try {
      pointer(b.el, 'pointerdown');
      pointer(b.el, 'pointermove', 1, 2);
      b.props.axis = axis;
      await flush();
      record('до порога', b.box().slice(0, 2), [x, y]);
      const tx = 10 + 2 * pick(9), ty = -16 - 2 * pick(6);
      pointer(b.el, 'pointermove', tx, ty);
      await flush();
      record('первое движение ' + axis, b.box().slice(0, 2), [x + (axis === 'x' ? tx / sx : 0), y + (axis === 'y' ? ty / sy : 0)]);
      const external = 70 + pick(30);
      b.props[axis === 'x' ? 'y' : 'x'] = external;
      b.props.axis = axis === 'x' ? 'y' : 'x';
      await flush();
      pointer(b.el, 'pointermove', 2 * tx, 2 * ty);
      await flush();
      record('ось зафиксирована', b.box().slice(0, 2), axis === 'x' ? [x + 2 * tx / sx, external] : [external, y + 2 * ty / sy]);
      b.vm.cancel();
      pointer(b.el, 'pointerup');
      await flush();
      record('отмена', b.box().slice(0, 2), axis === 'x' ? [x, external] : [external, y]);
    } finally { b.wrapper.unmount(); }
  },

  'D — два блока, независимые события в одном такте': async (pick, record) => {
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
      record('до такта', [...log], cancel ? ['A+', 'B+'] : ['A+', 'B+', 'B' + dx]);
      await flush();
      record('после такта', log, cancel ? ['A+', 'B+', 'A1', 'B0'] : ['A+', 'B+', 'B' + dx, 'A1']);
    } finally { a.wrapper.unmount(); b.wrapper.unmount(); }
  },

  'E — автоматическая высота при переносе текста и изменении ширины': async (pick, record) => {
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
        record('ширина ' + content.style.width, [end?.height, b.sent('resizestop').length], [content.offsetHeight, n + 1]);
        await resizeContent(width, content.offsetHeight);
      }
    } finally { b.wrapper.unmount(); }
  },

  'F — фиксированная ширина и округление X приложением у правого края': async (pick, record) => {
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
      record('координата и ширина, зазор ' + gap, [b.props.x, b.props.w, ...b.box()], [left, w, left, 0, w, 200]);
      record('принятый итог', b.sent('resizestop').map(([r]) => r), [{ left, top: 0, width: w, height: 200 }]);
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
    expect(failed, 'Зёрна ' + failed.join(', ') + '. Пример ' + example).toEqual([]);
  });
}
