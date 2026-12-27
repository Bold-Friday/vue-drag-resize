/** What the documentation promises in words and other tests do not check. */
import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { VueDragResize } from '../src';
import { drag, key, models, mountBlock, pointer, resizeContent, resizeParent } from './helpers';

it('api.md: writing the same number once more does not return the block, moveTo() does', async () => {
  const { props, vm, box } = mountBlock({ x: 10, y: 10 });
  await drag(document.querySelector('.vdr')!, 40, 0);
  props.x = 10;
  await nextTick();
  expect(box()).toEqual([50, 10, 200, 200]);
  vm.moveTo(10, 10);
  await nextTick();
  expect(box()).toEqual([10, 10, 200, 200]);
});

it('api.md: a listener of update:x next to :x holds the block, `dragging` does not', async () => {
  const held = mountBlock({ x: 10, y: 10, 'onUpdate:x': () => {} });
  await drag(held.el, 40, 0);
  expect(held.box()[0]).toBe(10);
  const free = mountBlock({ x: 10, y: 10, onDragging: () => {} });
  await drag(free.el, 40, 0);
  expect(free.box()[0]).toBe(50);
});

it('api.md: a refused update:isActive changes nothing', async () => {
  const { el, isActive } = mountBlock({ isActive: false, 'onUpdate:isActive': () => {} });
  pointer(el, 'pointerdown');
  pointer(el, 'pointerup');
  await nextTick();
  await nextTick();
  expect(isActive()).toBe(true);
});

it('api.md: with axis="x" a new y stays after the next movement and after Escape', async () => {
  const { el, props, box } = mountBlock({ x: 10, y: 10, axis: 'x' });
  pointer(el, 'pointerdown', 0, 0);
  pointer(el, 'pointermove', 20, 0);
  props.y = 70;
  await nextTick();
  pointer(el, 'pointermove', 30, 5);
  await nextTick();
  expect(box()).toEqual([40, 70, 200, 200]);
  await key(document.body, 'Escape');
  expect(box()).toEqual([10, 70, 200, 200]);
});

it('api.md: a press on an inactive block sends activated, update:isActive, clicked', () => {
  const order: string[] = [];
  const note = (name: string) => () => order.push(name);
  const { el } = mountBlock({ onClicked: note('clicked'), onActivated: note('activated'), 'onUpdate:isActive': note('update:isActive') });
  pointer(el, 'pointerdown');
  expect(order).toEqual(['activated', 'update:isActive', 'clicked']);
});

it('api.md: isActive set in `clicked` selects on the first press and lets the second one drag', async () => {
  const active = ref(false);
  const wrapper = mount(
    defineComponent(() => () => [
      h(VueDragResize, { isActive: active.value, preventActiveBehavior: true, onClicked: () => (active.value = true) }),
    ]),
    { attachTo: document.body },
  );
  const el = wrapper.find<HTMLElement>('.vdr').element;
  await drag(el, 30, 0);
  expect([el.style.left, active.value]).toEqual(['0px', true]);
  await drag(el, 30, 0);
  expect(el.style.left).toBe('30px');
});

it('api.md: with preventActiveBehavior isActive can be set in @focusin', async () => {
  const active = ref(false);
  const wrapper = mount(
    defineComponent(() => () => [
      h(VueDragResize, { isActive: active.value, preventActiveBehavior: true, onFocusin: () => (active.value = true) }),
    ]),
    { attachTo: document.body },
  );
  const el = wrapper.find<HTMLElement>('.vdr').element;
  el.focus();
  await nextTick();
  await key(el, 'ArrowRight');
  expect(el.style.left).toBe('1px');
});

it('api.md: with dragThreshold 0 a press without a movement is not a drag', async () => {
  const { el, sent } = mountBlock({ dragThreshold: 0 });
  await drag(el, 0, 0);
  expect(sent('dragstart')).toHaveLength(0);
  await drag(el, 1, 0);
  expect(sent('dragstart')).toHaveLength(1);
});

it('api.md: @pointerdown.stop hides the press of the block and of its handles from the page, and the block still works', async () => {
  const { wrapper, el, handle, box } = mountBlock({ isActive: true, onPointerdown: (event: Event) => event.stopPropagation() });
  let seen = 0;
  wrapper.element.addEventListener('pointerdown', () => seen++);
  await drag(el, 30, 0);
  await drag(handle('br'), 10, 10);
  expect([box(), seen]).toEqual([[30, 0, 210, 210], 0]);
});

it('api.md: resizeTo() also sends update:x when the larger block has to move, and nothing for the other sides', async () => {
  const { vm, box, sent, props } = mountBlock({ x: 300, y: 0, w: 200, h: 100, parentLimitation: true });
  models(props, 'x', 'y', 'w', 'h');
  await nextTick();
  vm.resizeTo(400, 100);
  await nextTick();
  expect(box()).toEqual([100, 0, 400, 100]);
  expect([sent('update:w'), sent('update:x'), sent('update:y'), sent('update:h')]).toEqual([[[400]], [[100]], [], []]);
});

it('api.md: moveTo() and resizeTo() do nothing during a gesture, a new prop is applied', async () => {
  const { el, vm, props, box } = mountBlock();
  pointer(el, 'pointerdown', 0, 0);
  pointer(el, 'pointermove', 20, 0);
  vm.resizeTo(300, 300);
  vm.moveTo(0, 0);
  props.w = 250;
  await nextTick();
  expect(box()).toEqual([20, 0, 250, 200]);
});

it('api.md: a cancel by code has no browser event in the end event', async () => {
  const { el, vm, sent } = mountBlock();
  pointer(el, 'pointerdown', 0, 0);
  pointer(el, 'pointermove', 20, 0);
  vm.cancel();
  await nextTick();
  await nextTick();
  expect(sent('dragstop')[0]![1]).toBeUndefined();
});

it('api.md: an auto block moved by its content stays there until the parent changes or a new position comes', async () => {
  const { props, box, el } = mountBlock({ x: 10, y: 340, w: 200, h: 'auto', parentLimitation: true });
  const top = () => parseFloat(el.style.top);
  await resizeContent(200, 40);
  expect(top()).toBe(340);
  await resizeContent(200, 100);
  expect(top()).toBe(300);
  await resizeContent(200, 40);
  expect(top()).toBe(300);
  await resizeParent(500, 390);
  expect(top()).toBe(340);
  await resizeContent(200, 100);
  await resizeContent(200, 40);
  expect(top()).toBe(290);
  props.y = 320;
  await nextTick();
  expect(top()).toBe(320);
  expect(box()[0]).toBe(10);
});

it('api.md: a gesture that code starts before the answer to a key: the end event may have a refused number', async () => {
  const { el, sent, box } = mountBlock({ x: 100, isActive: true, 'onUpdate:x': () => {} });
  el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  pointer(el, 'pointerdown', 0, 0);
  pointer(el, 'pointermove', 0, 20);
  expect((sent('dragstop')[0]![0] as { left: number }).left).toBe(101);
  pointer(el, 'pointerup', 0, 20);
  await nextTick();
  await nextTick();
  expect(box()[0]).toBe(100);
});

it('accessibility.md: one Escape returns every step of the visit, also those on a handle, and sends one end of a resize', async () => {
  const { el, handle, box, sent } = mountBlock({ x: 10, y: 10, w: 200, h: 100 });
  el.focus();
  await nextTick();
  await key(el, 'ArrowRight');
  await key(el, 'ArrowDown', { shiftKey: true });
  handle('br').focus();
  await key(handle('br'), 'ArrowRight');
  expect(box()).toEqual([11, 20, 201, 100]);
  const before = [sent('dragstop').length, sent('resizestop').length];
  await key(handle('br'), 'Escape');
  expect(box()).toEqual([10, 10, 200, 100]);
  expect([sent('dragstop').length, sent('resizestop').length]).toEqual([before[0], before[1]! + 1]);
});

it('api.md: the handles of a block with isResizable off are in the HTML and hidden by the class', () => {
  const { handle } = mountBlock({ isActive: true, isResizable: false });
  expect(handle('br').classList).toContain('not-resizable');
});
