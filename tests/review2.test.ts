/**
 * Mistakes that were found in the second review of the code before the release of 3.0. S01-S10 are their numbers in that review.
 *
 * The expected results of S01, S02 and S05 follow the rule chosen after it: whoever writes last is right, nothing waits for the
 * end of the gesture, and while the block is held the pointer decides about x and y.
 */
import { expect, it } from 'vitest';
import { h, nextTick, watch } from 'vue';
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

it('S01: a value written after a synchronous limit stays until the pointer moves again', async () => {
  const { el, props, box } = mountBlock({ x: 0 });
  props['onUpdate:x'] = (x: number) => (props.x = Math.min(x, 100));
  await flush();
  await start(el, 150);
  expect(props.x).toBe(100);
  props.x = 75;
  await flush();
  expect(box()[0]).toBe(75);
  pointer(el, 'pointermove', 40);
  await flush();
  pointer(el, 'pointerup', 40);
  await flush();
  expect([box()[0], props.x]).toEqual([40, 40]);
});

it.each(['release', 'cancel'])('S02: four plain props written at once, saving on dragstop, %s', async (end) => {
  const { el, props, box, vm, sent } = mountBlock({ x: 0, y: 0, w: 100, h: 100 });
  props.onDragstop = (r: { left: number; top: number; width: number; height: number }) =>
    Object.assign(props, { x: r.left, y: r.top, w: r.width, h: r.height });
  await flush();
  await start(el);
  Object.assign(props, { x: 300, y: 110, w: 150, h: 120 });
  await flush();
  expect(box()).toEqual([300, 110, 150, 120]);
  if (end === 'cancel') vm.cancel();
  pointer(el, 'pointerup', 20);
  await flush();
  const [x, y] = end === 'cancel' ? [0, 0] : [300, 110];
  expect([box(), sent('dragstop')[0]![0]]).toEqual([[x, y, 150, 120], rectOf(x, y, 150, 120)]);
});

it('S03: a horizontal drag does not write the old width to the model', async () => {
  const { el, props, sent, box } = mountBlock({ x: 0, w: 100 });
  models(props, 'x', 'w');
  await flush();
  await start(el);
  props.w = 150;
  await flush();
  pointer(el, 'pointermove', 40);
  await flush();
  const during = props.w;
  pointer(el, 'pointerup', 40);
  await flush();
  expect([during, props.w, box()[2], sent('update:w')]).toEqual([150, 150, 150, []]);
});

it('S04: a block that still fits does not jump when the parent shrinks', async () => {
  const { el, box, sent } = mountBlock({ x: 350, w: 100, parentLimitation: true });
  await start(el, -150);
  expect(box()[0]).toBe(200);
  await resizeParent(300, 400);
  const during = box()[0];
  pointer(el, 'pointermove', -151);
  pointer(el, 'pointerup', -151);
  await flush();
  expect([during, box()[0], sent('dragstop')[0]![0]]).toEqual([
    200, 199, { left: 199, top: 0, width: 100, height: 200 },
  ]);
});

it.each(['sync', 'pre', 'post'] as const)('S05: a limit in a watcher, flush: %s, does not bring an old position back', async (flushMode) => {
  const { el, props, box } = mountBlock({ x: 0 });
  models(props, 'x');
  const stop = watch(() => props.x, x => {
    if (Number(x) > 100) props.x = 100;
  }, { flush: flushMode });
  try {
    await flush();
    await start(el, 150);
    expect(props.x).toBe(100);
    pointer(el, 'pointermove', 50);
    await flush();
    expect([props.x, box()[0]]).toEqual([50, 50]);
    pointer(el, 'pointerup', 50);
    await flush();
    expect([props.x, box()[0]]).toEqual([50, 50]);
  } finally {
    stop();
  }
});

it('S06: a click by a pointerup listener does not use up the protection from the click of the mouse', async () => {
  const { el } = mountBlock({}, () => [h('button', 'Drag'), h('button', 'Save')]);
  const buttons = el.querySelectorAll('button');
  const calls: string[] = [];
  el.addEventListener('click', event => {
    if (event.target === el) calls.push('block');
  });
  buttons[1]!.onclick = () => { calls.push('save'); };
  el.addEventListener('pointerup', () => buttons[1]!.click(), { once: true });
  await start(buttons[0]!);
  pointer(el, 'pointerup', 20);
  const normal = pointer(el, 'click', 20, 0, { buttons: 0, detail: 1 });
  expect([calls, normal.defaultPrevented]).toEqual([['save'], true]);
});

it('S07: after a cancelled gesture a second finger does not remove the protection from its click', async () => {
  const { el, vm } = mountBlock({}, () => h('button'));
  const button = el.querySelector('button')!;
  const first = { pointerId: 1, pointerType: 'touch' };
  const second = { pointerId: 2, pointerType: 'touch' };
  pointer(button, 'pointerdown', 0, 0, first);
  pointer(button, 'pointermove', 20, 0, first);
  vm.cancel();
  pointer(el, 'pointerdown', 80, 0, second);
  pointer(el, 'pointerup', 20, 0, first);
  const afterDrag = pointer(el, 'click', 20, 0, { ...first, buttons: 0, detail: 1 });
  pointer(el, 'pointerup', 80, 0, second);
  expect(afterDrag.defaultPrevented).toBe(true);
});

it('S08: the page changes the width by a plain prop and changes it back before the release', async () => {
  const { el, props, box } = mountBlock({ w: 100 });
  await start(el);
  props.w = 150;
  await flush();
  pointer(el, 'pointermove', 40);
  await flush();
  props.w = 100;
  await flush();
  pointer(el, 'pointerup', 40);
  await flush();
  expect([box()[2], props.w]).toEqual([100, 100]);
});

it.each(['mouse', 'keyboard'])('S09: an auto size is measured before the first change, even if ResizeObserver is late, %s', async (input) => {
  const { el, handle, box, sent } = mountBlock({ w: 'auto', isActive: true });
  el.focus();
  await flush();
  const mr = handle('mr');
  mr.focus();
  // The layout has changed already. The observer reports only before the next frame.
  layout.content.w = 180;
  expect(el.querySelector<HTMLElement>('.vdr-content')!.offsetWidth).toBe(180);
  if (input === 'mouse') {
    await start(mr, 10);
    pointer(mr, 'pointerup', 10);
  } else {
    await key(mr, 'ArrowRight', { shiftKey: true });
  }
  await flush();
  expect([box()[2], sent('resizestop')[0]![0]]).toEqual([190, { left: 0, top: 0, width: 190, height: 200 }]);
});

it('S10: Escape after a step cancelled by the page does not undo a value from the page', async () => {
  const { el, vm, props, box } = mountBlock({ x: 0 });
  props.onDragging = () => vm.cancel();
  el.focus();
  await flush();
  await key(el, 'ArrowRight');
  expect(box()[0]).toBe(0);
  props.x = 50;
  props.onDragging = undefined;
  await flush();
  expect(box()[0]).toBe(50);
  await key(el, 'Escape');
  expect(box()[0]).toBe(50);
});

it.each(['sync', 'pre', 'post'] as const)('S05: a limit in a watcher, flush: %s, does not break Escape', async (flushMode) => {
  const { el, props, box, sent } = mountBlock({ x: 0 });
  models(props, 'x');
  const stop = watch(() => props.x, x => {
    if (Number(x) > 100) props.x = 100;
  }, { flush: flushMode });
  try {
    await flush();
    await start(el, 150);
    expect(props.x).toBe(100);
    await key(document.body, 'Escape');
    pointer(el, 'pointerup', 150);
    await flush();
    expect([props.x, box()[0], sent('dragstop')[0]![0]]).toEqual([0, 0, { left: 0, top: 0, width: 200, height: 200 }]);
  } finally {
    stop();
  }
});

it('Escape after moves from the keyboard leaves a width that the page has set meanwhile', async () => {
  const { el, props, box } = mountBlock({ w: 100 });
  el.focus();
  await flush();
  await key(el, 'ArrowRight');
  props.w = 150;
  await flush();
  await key(el, 'ArrowRight');
  expect(box()).toEqual([2, 0, 150, 200]);
  await key(el, 'Escape');
  expect(box()).toEqual([0, 0, 150, 200]);
});
