/**
 * Mistakes that were found in the third review of the code before the release of 3.0. T01-T08 are their numbers in that review.
 */
import { expect, it } from 'vitest';
import { nextTick } from 'vue';
import { key, layout, models, mountBlock, pointer, rectOf, resizeParent } from './helpers';

async function flush() {
  await nextTick();
  await nextTick();
  await nextTick();
}

async function start(el: Element, dx = 20, dy = 0) {
  pointer(el, 'pointerdown');
  pointer(el, 'pointermove', dx, dy);
  await flush();
}

it('T01: a release does not move the block after the page has set its position', async () => {
  const { el, props, box, sent } = mountBlock({ x: 0 });
  models(props, 'x');
  await flush();
  await start(el);
  props.x = 300;
  await flush();
  const before = box()[0];
  pointer(el, 'pointerup', 21);
  await flush();
  expect([before, box()[0], props.x, sent('dragging').length, sent('dragstop')[0]![0]])
    .toEqual([300, 300, 300, 1, rectOf(300, 0, 200, 200)]);
});

it('T01: a new scale under a pointer that stands still does not add a movement on release', async () => {
  const { el, props, box, sent } = mountBlock({ parentScaleX: 1 });
  await start(el);
  props.parentScaleX = 2;
  await flush();
  expect(box()[0]).toBe(20);
  pointer(el, 'pointerup', 20);
  await flush();
  expect([box()[0], sent('dragging').length, sent('dragstop')[0]![0]]).toEqual([20, 1, rectOf(20, 0, 200, 200)]);
});

it('T02: when the page refuses a width and the limit moves the block, the model of x is told', async () => {
  const { props, handle, box, sent } = mountBlock({
    x: 100, w: 400, parentLimitation: true, isActive: true, 'onUpdate:w': () => {},
  });
  models(props, 'x');
  await flush();
  const ml = handle('ml');
  await start(ml, 50);
  pointer(ml, 'pointerup', 50);
  await flush();
  expect([box(), props.x, props.w, sent('resizestop')[0]![0]])
    .toEqual([[100, 0, 400, 200], 100, 400, rectOf(100, 0, 400, 200)]);
});

it('T03: a cancel by an update listener right before the start does not leave the page without selection', async () => {
  const { el, props, vm, sent } = mountBlock({ x: 400, w: 100, parentLimitation: true });
  props['onUpdate:x'] = () => vm.cancel();
  await flush();
  pointer(el, 'pointerdown');
  layout.parent.w = 300;
  pointer(el, 'pointermove', -10);
  pointer(el, 'pointerup', -10);
  await flush();
  expect([document.documentElement.style.getPropertyValue('user-select'), el.classList.contains('vdr--dragging'),
    sent('dragstart').length - sent('dragstop').length]).toEqual(['', false, 0]);
});

it('T04: Escape returns the side that the arrows have moved, even if axis is different now', async () => {
  const { el, props, box } = mountBlock({ axis: 'x', x: 0, y: 10 });
  el.focus();
  await flush();
  await key(el, 'ArrowRight');
  expect(box().slice(0, 2)).toEqual([1, 10]);
  Object.assign(props, { axis: 'y', y: 70 });
  await flush();
  await key(el, 'Escape');
  expect(box().slice(0, 2)).toEqual([0, 70]);
});

it('T04: a change of axis before the first movement counts', async () => {
  const { el, props, box } = mountBlock({ axis: 'x' });
  pointer(el, 'pointerdown');
  props.axis = 'y';
  await flush();
  pointer(el, 'pointermove', 20, 30);
  pointer(el, 'pointerup', 20, 30);
  await flush();
  expect(box().slice(0, 2)).toEqual([0, 30]);
});

it('T05: when the page refuses a width in pixels, resizestop has the real auto size', async () => {
  const { props, handle, el, sent } = mountBlock({ w: 'auto', isActive: true, 'onUpdate:w': () => {} });
  const mr = handle('mr');
  await start(mr, 10);
  const content = el.querySelector<HTMLElement>('.vdr-content')!;
  expect([props.w, content.style.width, content.offsetWidth]).toEqual(['auto', 'auto', 120]);
  pointer(mr, 'pointerup', 10);
  await flush();
  expect(sent('resizestop')[0]![0]).toEqual(rectOf(0, 0, 120, 200));
});

it('T06: after the parent has shrunk, a vertical movement of the right handle does not change the width', async () => {
  const { handle, box, sent } = mountBlock({ x: 350, w: 100, parentLimitation: true, isActive: true });
  const mr = handle('mr');
  await start(mr, 20);
  expect(box()).toEqual([350, 0, 120, 200]);
  await resizeParent(300, 400);
  const after = box();
  pointer(mr, 'pointermove', 20, 1);
  pointer(mr, 'pointerup', 20, 1);
  await flush();
  expect([after, box(), sent('resizestop')[0]![0]])
    .toEqual([[180, 0, 120, 200], [180, 0, 120, 200], rectOf(180, 0, 120, 200)]);
});

it('T07: a movement along y does not repeat the correction of the width that the page has refused', async () => {
  const { el, sent, box } = mountBlock({
    axis: 'y', w: 600, h: 50, parentLimitation: true, 'onUpdate:w': () => {},
  });
  await flush();
  expect(sent('update:w')).toEqual([[500]]);
  await start(el, 0, 10);
  pointer(el, 'pointermove', 0, 20);
  await flush();
  pointer(el, 'pointermove', 0, 30);
  await flush();
  pointer(el, 'pointerup', 0, 30);
  await flush();
  expect([box(), sent('update:w')]).toEqual([[0, 30, 500, 50], [[500]]]);
});

it('T08: with a limit of the page, dragstop of an arrow key has the x that was stored', async () => {
  const { el, props, box, sent } = mountBlock({ x: 100 });
  props['onUpdate:x'] = (x: number) => (props.x = Math.min(x, 100));
  el.focus();
  await flush();
  await key(el, 'ArrowRight');
  await flush();
  expect([props.x, box()[0]]).toEqual([100, 100]);
  expect(sent('update:x')).toEqual([[101]]);
  expect(sent('dragstop').map(([rect]) => rect)).toEqual([rectOf(100, 0, 200, 200)]);
});

it('T05 and T08: a refused width from the keyboard, a cancelled drag to a position that the page does not take', async () => {
  const auto = mountBlock({ w: 'auto', isActive: true, 'onUpdate:w': () => {} });
  await flush();
  await key(auto.handle('mr'), 'ArrowRight');
  await flush();
  expect(auto.sent('resizestop')).toEqual([[rectOf(0, 0, 120, 200), expect.any(KeyboardEvent)]]);

  const { el, props, vm, box, sent } = mountBlock({ x: 150 });
  props['onUpdate:x'] = (x: number) => (props.x = Math.min(x, 100));
  await flush();
  await start(el, -100);
  vm.cancel();
  await flush();
  expect([box()[0], props.x, sent('dragstop')[0]![0]]).toEqual([100, 100, rectOf(100, 0, 200, 200)]);
});

it('two arrow keys in a row: every step ends before the next one starts', async () => {
  const order: string[] = [];
  const names = ['dragstart', 'dragging', 'dragstop'];
  const listeners = names.map((name) => [`onD${name.slice(1)}`, () => order.push(name)]);
  const { el, wrapper } = mountBlock({ isActive: true, ...Object.fromEntries(listeners) });
  void key(el, 'ArrowRight');
  void key(el, 'ArrowRight');
  await flush();
  expect(order).toEqual([...names, ...names]);
  void key(el, 'ArrowRight');
  wrapper.unmount();
  expect(order).toEqual([...names, ...names, ...names]);
});

it('Escape after arrows along both axes returns each side to its value before the first step along it', async () => {
  const { el, props, box } = mountBlock({ x: 0, y: 10, isActive: true });
  await key(el, 'ArrowRight');
  props.y = 70;
  await flush();
  await key(el, 'ArrowDown');
  expect(box().slice(0, 2)).toEqual([1, 71]);
  await key(el, 'Escape');
  expect(box().slice(0, 2)).toEqual([0, 70]);
});
