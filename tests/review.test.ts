/**
 * Mistakes that were found in the review of the code before the release of 3.0. R01-R17 are their numbers in that review.
 *
 * The expected results of R01 and R02 have changed since: a value from the page now applies at once, also during a gesture, and
 * the next movement of the pointer decides about x and y again. R08 was decided differently from the start.
 */
import { createRequire } from 'node:module';
import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { VueDragResize } from '../src';
import { boxOf, click, drag, key, models, mountBlock, pointer, resizeContent, resizeParent } from './helpers';

async function flush() {
  await nextTick();
  await nextTick();
  await nextTick();
}

function start(el: Element, dx = 20, dy = 0) {
  pointer(el, 'pointerdown');
  pointer(el, 'pointermove', dx, dy);
}

it.each([[false, 200], [true, 100]] as const)('#68: 1000 x 200 in a parent of 500 x 400, aspectRatio=%s', async (aspectRatio, height) => {
  const { box } = mountBlock({ parentLimitation: true, w: 1000, h: 200, aspectRatio });
  await flush();
  expect(box()).toEqual([0, 0, 500, height]);
});

it('R01: a value that the page writes to v-model during a drag stays until the pointer moves again', async () => {
  const { el, props, box } = mountBlock({ x: 0 });
  models(props, 'x');
  await flush();
  start(el);
  await flush();
  expect(props.x).toBe(20);
  props.x = 300;
  await flush();
  expect(box()[0]).toBe(300);
  pointer(el, 'pointermove', 40);
  await flush();
  expect(box()[0]).toBe(40);
  pointer(el, 'pointerup', 40);
  await flush();
  expect([box()[0], props.x]).toEqual([40, 40]);
});

it('R02: cancelling a drag does not lose a new width from the page', async () => {
  const { el, props, vm, box } = mountBlock({ w: 100 });
  start(el);
  props.w = 150;
  await flush();
  expect(box()).toEqual([20, 0, 150, 200]);
  vm.cancel();
  pointer(el, 'pointerup', 20);
  await flush();
  expect(box()).toEqual([0, 0, 150, 200]);
});

it('R03: one Escape on the block itself cancels only the current gesture', async () => {
  const { el, box, sent } = mountBlock();
  el.focus();
  await key(el, 'ArrowRight');
  expect(box()[0]).toBe(1);
  start(el);
  await flush();
  expect(box()[0]).toBe(21);
  await key(el, 'Escape');
  pointer(el, 'pointerup', 20);
  await flush();
  expect([box()[0], sent('dragstop').length]).toEqual([1, 2]);
});

it('R04: Escape during a drag does not turn an auto size in v-model into a number', async () => {
  const { el, props, sent } = mountBlock({ w: 'auto', h: 'auto' });
  models(props, 'w', 'h');
  await flush();
  start(el);
  await key(document.body, 'Escape');
  pointer(el, 'pointerup', 20);
  await flush();
  expect([props.w, props.h, sent('update:w'), sent('update:h')]).toEqual(['auto', 'auto', [], []]);
});

it('R04: Escape after a resize returns v-model to auto', async () => {
  const { el, props, handle } = mountBlock({ w: 'auto' });
  models(props, 'w');
  el.focus();
  await flush();
  handle('mr').focus();
  await key(handle('mr'), 'ArrowRight');
  expect(props.w).toBe(121);
  await key(handle('mr'), 'Escape');
  expect([props.w, el.querySelector<HTMLElement>('.vdr-content')!.style.width]).toEqual(['auto', 'auto']);
});

it('R05: #91 when the parent shrinks, dragstop is the same as the screen', async () => {
  const { el, box, sent } = mountBlock({ w: 200, h: 100, parentLimitation: true });
  start(el);
  await resizeParent(120, 400);
  const during = box();
  pointer(el, 'pointerup', 20);
  await flush();
  const stop = sent('dragstop')[0]![0] as { width: number };
  expect([during[2], stop.width, box()[2]]).toEqual([120, 120, 120]);
});

it('R05: #91 during a resize new limits apply to the opposite edge too, at once', async () => {
  const { handle, props, box, sent } = mountBlock({ x: 350, w: 100, isActive: true, parentLimitation: true });
  const mr = handle('mr');
  start(mr);
  props.parentW = 300;
  await flush();
  const during = box();
  pointer(mr, 'pointerup', 20);
  await flush();
  const stop = sent('resizestop')[0]![0] as { left: number; width: number };
  expect([during[0]! + during[2]!, stop.left + stop.width, box()[0]! + box()[2]!]).toEqual([300, 300, 300]);
});

it('R06: after cancel and pointercancel a click elsewhere works', async () => {
  const { el, wrapper, vm } = mountBlock();
  start(el);
  vm.cancel();
  pointer(el, 'pointercancel');
  wrapper.unmount();
  await new Promise((resolve) => setTimeout(resolve, 5));
  const button = document.createElement('button');
  document.body.append(button);
  try {
    expect(click(button)).toBe(true);
  } finally {
    button.remove();
  }
});

it('after Escape and pointercancel the next click on the page works while the block is still there', async () => {
  const { el } = mountBlock();
  start(el);
  await key(document.body, 'Escape');
  pointer(el, 'pointercancel');
  await new Promise((resolve) => setTimeout(resolve, 5));
  const button = document.createElement('button');
  document.body.append(button);
  try {
    expect(click(button)).toBe(true);
  } finally {
    button.remove();
  }
});

it('R07: Escape returns to the result of the drag that the page has accepted', async () => {
  const { el, props, box } = mountBlock({ x: 0 });
  models(props, 'x');
  props.onDragstop = (_: unknown, event: Event) => {
    if (event.type === 'pointerup') props.x = 10;
  };
  el.focus();
  await flush();
  await drag(el, 50, 0);
  expect(box()[0]).toBe(10);
  await key(el, 'ArrowRight');
  expect(box()[0]).toBe(11);
  await key(el, 'Escape');
  expect(box()[0]).toBe(10);
});

// The review suggested to keep 10.4 here. Decided otherwise: a direct order of the page wins. Our own rounded value coming back
// is another case, see "10.4 inside, 10 sent, 10 returned" in component.test.ts.
it('R08: 10.4 and then 10 from the page: the block goes to 10', async () => {
  const { props, box } = mountBlock({ x: 10.4 });
  props.x = 10;
  await flush();
  expect(box()[0]).toBe(10);
});

it('R09: the class of a mounted handle can be turned on and off', async () => {
  const active = ref(false);
  const { el } = mountBlock({ dragHandle: '.bar' }, () => h('header', { class: active.value ? 'bar' : '' }));
  const header = el.querySelector('header')!;
  const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
  await tick();
  active.value = true;
  await tick();
  const enabled = header.style.touchAction;
  active.value = false;
  await tick();
  expect([enabled, header.style.touchAction]).toEqual(['none', '']);
});

it("R10: after a gesture the page's own user-select is back", async () => {
  const { el } = mountBlock();
  const style = document.documentElement.style;
  style.setProperty('user-select', 'none', 'important');
  try {
    await drag(el, 10, 0);
    expect([style.getPropertyValue('user-select'), style.getPropertyPriority('user-select')]).toEqual(['none', 'important']);
  } finally {
    style.removeProperty('user-select');
  }
});

it('R11: dragHandle of the outer block does not stop scrolling inside a fixed nested block', () => {
  const { el } = mountBlock({ dragHandle: '.bar' }, () =>
    h(VueDragResize, { isDraggable: false }, () => h('div', { class: 'bar' })));
  expect(el.querySelector<HTMLElement>('.bar')!.style.touchAction).toBe('');
});

it('R12: a dragstop listener can click a button outside the block', async () => {
  const external = document.createElement('button');
  document.body.append(external);
  let clicks = 0;
  external.onclick = () => { clicks++; };
  try {
    const { el } = mountBlock({ onDragstop: () => external.click() });
    await drag(el, 10, 0);
    expect(clicks).toBe(1);
  } finally {
    external.remove();
  }
});

it("R13: turning dragHandle off puts the page's own style back", async () => {
  const { el, props } = mountBlock({ dragHandle: '.bar' }, () =>
    h('header', { class: 'bar', style: { touchAction: 'pan-y' } }));
  const bar = el.querySelector('header')!;
  expect(bar.style.touchAction).toBe('none');
  props.dragHandle = undefined;
  await flush();
  expect(bar.style.touchAction).toBe('pan-y');
});

it('R14: an auto height does not go below the bottom edge', async () => {
  const { el, sent } = mountBlock({ h: 'auto', minh: 0, parentLimitation: true, parentH: 30 });
  await drag(el, 10, 0);
  const stop = sent('dragstop')[0]![0] as { top: number; height: number };
  expect(stop.top + stop.height).toBeLessThanOrEqual(30);
});

it('R15: Escape without changes from the keyboard does not undo a change of x from code', async () => {
  const { el, props, box } = mountBlock({ x: 0, isActive: true, isDraggable: false, isResizable: false });
  el.focus();
  await flush();
  props.x = 50;
  await flush();
  await key(el, 'Escape');
  expect(box()[0]).toBe(50);
});

it('R16: a change of aspectRatio alone applies at once, not on the next layout event', async () => {
  const { props, box } = mountBlock({ parentLimitation: true, parentW: 500, parentH: 400, w: 1000, h: 200 });
  await flush();
  expect(box()).toEqual([0, 0, 500, 200]);
  props.aspectRatio = true;
  await flush();
  expect(box()).toEqual([0, 0, 500, 100]);
  await resizeParent(510, 400); // parentW and parentH win, so nothing changes
  expect(box()).toEqual([0, 0, 500, 100]);
  props.aspectRatio = false;
  await flush();
  expect(box()).toEqual([0, 0, 500, 200]);
});

it('R17: a new parent size without limits does not repeat dragging', async () => {
  const { el, sent } = mountBlock({ parentLimitation: false });
  start(el);
  await resizeParent(510, 400);
  pointer(el, 'pointerup', 20);
  await flush();
  expect(sent('dragging')).toHaveLength(1);
});

it('#60, #69: removing a block by its key during a gesture does not touch its neighbor', async () => {
  const ids = ref([1, 2]);
  const wrapper = mount(defineComponent(() => () => h('div', { class: 'parent' },
    ids.value.map(id => h(VueDragResize, { key: id, x: id * 10 })))), { attachTo: document.body });
  const [first, second] = wrapper.findAll<HTMLElement>('.vdr').map(node => node.element);
  await drag(second!, 50, 30);
  start(first!);
  expect(document.documentElement.style.getPropertyValue('user-select')).toBe('none');
  ids.value.shift();
  await flush();
  pointer(document, 'pointermove', 80);
  pointer(document, 'pointerup', 80);
  await flush();
  expect(document.documentElement.style.getPropertyValue('user-select')).toBe('');
  expect(wrapper.get('.vdr').element).toBe(second);
  expect(boxOf(second!)).toEqual([70, 30, 200, 200]);
});

it('package.json: types come first for each format, and the only tag is next', () => {
  const pkg = createRequire(import.meta.url)('vue-drag-resize/package.json');
  expect(pkg.publishConfig.tag).toBe('next');
  expect(pkg).not.toHaveProperty('tag');
  const entry = pkg.exports['.'];
  for (const mode of ['import', 'require']) expect(Object.keys(entry[mode])[0]).toBe('types');
  expect(entry.import.types).toBe('./dist/index.d.ts');
  expect(entry.require.types).toBe('./dist/index.d.cts');
});

it('R17: writing the size of the parent in dragging does not repeat the event in a loop', async () => {
  let calls = 0;
  const { el, props } = mountBlock({
    parentW: 500, parentLimitation: true, w: 100,
    onDragging: () => {
      // The limit keeps a failure from hanging the test run.
      if (++calls < 5) props.parentW = 500 + calls;
    },
  });
  start(el);
  await flush();
  pointer(el, 'pointerup', 20);
  await flush();
  expect(calls).toBe(1);
});

it('R14: an auto height returns when the parent grows', async () => {
  const { el, props, sent } = mountBlock({ h: 'auto', minh: 0, parentLimitation: true, parentH: 30 });
  const style = el.querySelector<HTMLElement>('.vdr-content')!.style;
  await flush();
  expect([style.height, style.maxHeight]).toEqual(['auto', '30px']);
  props.parentH = 300;
  await resizeContent(120, 40);
  expect(style.maxHeight).toBe('300px');
  await drag(el, 10, 0);
  expect(sent('dragstop')[0]![0]).toMatchObject({ height: 40 });
  expect(sent('update:h')).toEqual([]);
});
