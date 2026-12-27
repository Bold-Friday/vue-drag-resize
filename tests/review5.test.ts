/**
 * Mistakes that were found in the fifth review of the code before the stable 3.0. V01-V05 are their numbers in that review.
 */
import { expect, it } from 'vitest';
import { h, nextTick, ref } from 'vue';
import type { DragResizeRect } from '../src';
import { capture, key, models, mountBlock, pointer, resizeContent, resizeParent } from './helpers';

async function drain() {
  for (let i = 0; i < 15; i++) await nextTick();
}

function sendKey(el: Element, name = 'ArrowRight') {
  el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: name }));
}

it('V01: a cancel after the handle has come back to the first width returns `auto` to the model too', async () => {
  const { props, handle, el, vm, sent } = mountBlock({ isActive: true, w: 'auto' });
  models(props, 'w');
  await drain();
  const mr = handle('mr');
  pointer(mr, 'pointerdown');
  pointer(mr, 'pointermove', 10);
  await drain();
  expect(props.w).toBe(130);
  pointer(mr, 'pointermove', 0);
  await drain();
  expect(props.w).toBe(120);
  vm.cancel();
  pointer(mr, 'pointerup');
  await drain();
  const css = el.querySelector<HTMLElement>('.vdr-content')!.style;
  expect([css.width, props.w, sent('update:w')]).toEqual(['auto', 'auto', [[130], [120], ['auto']]]);
});

it('V01: Escape after two opposite arrow keys returns `auto` without waiting for a change of the content', async () => {
  const { props, handle, el, sent } = mountBlock({ isActive: true, w: 'auto' });
  models(props, 'w');
  await drain();
  const mr = handle('mr');
  mr.focus();
  await key(mr, 'ArrowRight');
  await drain();
  await key(mr, 'ArrowLeft');
  await drain();
  expect(props.w).toBe(120);
  await key(mr, 'Escape');
  await drain();
  const atEscape = props.w;
  await resizeContent(155, 40);
  await drain();
  expect([atEscape, props.w, el.querySelector<HTMLElement>('.vdr-content')!.style.width, sent('resizestop').length])
    .toEqual(['auto', 'auto', 'auto', 3]);
});

it('V02: an old key does not move the block after a later drag has ended', async () => {
  const { el, box, sent } = mountBlock({ x: 0, isActive: true });
  el.focus();
  sendKey(el);
  sendKey(el);
  pointer(el, 'pointerdown');
  pointer(el, 'pointermove', 30);
  pointer(el, 'pointerup', 30);
  const stops = sent('dragstop');
  const [afterRelease, event] = stops.at(-1)!;
  expect((event as Event).type).toBe('pointerup');
  const count = stops.length;
  await drain();
  expect([box()[0], sent('dragstop').length]).toEqual([(afterRelease as DragResizeRect).left, count]);
});

it('V03: a key of a handle does nothing after the focus has moved to a field', async () => {
  const { el, handle, box, sent } = mountBlock({ isActive: true, w: 100 }, () => h('input'));
  const mr = handle('mr');
  const input = el.querySelector('input')!;
  mr.focus();
  sendKey(mr);
  sendKey(mr);
  input.focus();
  const before = sent('resizestart').length;
  expect(before).toBeGreaterThan(0);
  const widthAtBlur = (sent('resizing').at(-1)![0] as DragResizeRect).width;
  await drain();
  expect(document.activeElement).toBe(input);
  expect([box()[2], sent('resizestart').length]).toEqual([widthAtBlur, before]);
});

it('V04: a handle is pressed whose block was removed by `deactivated` of another block', async () => {
  const first = mountBlock({ isActive: true });
  const second = mountBlock({ isActive: true });
  first.props.onDeactivated = () => second.wrapper.unmount();
  await drain();
  const mr = second.handle('mr');
  pointer(mr, 'pointerdown');
  expect(mr.isConnected).toBe(false);
  pointer(document.body, 'pointermove', 10);
  const selection = document.documentElement.style.getPropertyValue('user-select');
  pointer(document.body, 'pointerup', 10);
  await drain();
  expect([capture.length, selection]).toEqual([0, '']);
});

it('V05: a text that shows x does not make dragstop wait for ever', async () => {
  const label = ref(99);
  const { props, el, sent } = mountBlock({
    x: 99, w: 'auto', isActive: true, parentLimitation: true, parentW: 120,
  }, () => h('span', { class: 'value' }, String(label.value)));
  const content = el.querySelector<HTMLElement>('.vdr-content')!;
  let reads = 0;
  const updates: number[] = [];
  let stoppedBeforeLimit: boolean | undefined;
  // A digit takes 10 pixels. After 12 measurements the size stays the same,
  // so that a mistake in the library does not hang the test.
  Object.defineProperty(content, 'offsetWidth', { configurable: true, get: () => {
    if (++reads > 12) {
      stoppedBeforeLimit ??= sent('dragstop').length > 0;
      return 30;
    }
    return content.querySelector('.value')!.textContent!.length * 10;
  } });
  props['onUpdate:x'] = (x: number) => { updates.push(x); props.x = label.value = x; };
  await resizeContent(20, 40);
  await drain();
  reads = 0;
  updates.length = 0;
  sendKey(el);
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(sent('dragstop')).toHaveLength(1);
  expect(stoppedBeforeLimit, JSON.stringify({ reads, updates })).not.toBe(false);
  expect(updates.slice(0, 6)).not.toEqual([100, 90, 100, 90, 100, 90]);
});

it('V02: a method, a cancel or a press without a movement also drops the keys of before', async () => {
  for (const [what, x] of [['moveTo', 50], ['cancel', 1], ['press', 1]] as const) {
    const { el, box, vm, sent } = mountBlock({ x: 0, isActive: true });
    sendKey(el);
    sendKey(el);
    if (what === 'moveTo') vm.moveTo(50, 0);
    else if (what === 'cancel') vm.cancel();
    else {
      pointer(el, 'pointerdown');
      pointer(el, 'pointerup');
    }
    await drain();
    expect([what, box()[0], sent('dragstart').length, sent('dragstop').length]).toEqual([what, x, 1, 1]);
  }
});

it('two arrow keys and a removal in one tick: one start, one end', async () => {
  const log: string[] = [];
  const { el, wrapper } = mountBlock({ isActive: true, onDragstart: () => log.push('start'), onDragstop: () => log.push('stop') });
  sendKey(el);
  sendKey(el);
  wrapper.unmount();
  await drain();
  expect(log).toEqual(['start', 'stop']);
});

it('V04: every entry from the page is closed after the removal', async () => {
  const { el, handle, wrapper, vm } = mountBlock({ isActive: true, dragHandle: '.bar' }, () => h('div', { class: 'bar', tabindex: 0 }));
  const other = mountBlock({ isActive: true });
  const [mr, bar] = [handle('mr'), el.querySelector('.bar')!];
  const failed: unknown[] = [];
  const onError = (event: ErrorEvent) => failed.push(event.message);
  window.addEventListener('error', onError);
  wrapper.unmount();
  try {
    for (const target of [el, mr, bar]) {
      pointer(target, 'pointerdown');
      pointer(target, 'pointermove', 20);
      pointer(target, 'pointerup', 20);
      sendKey(target);
      for (const type of ['focus', 'focusin', 'focusout']) target.dispatchEvent(new FocusEvent(type, { bubbles: type !== 'focus' }));
      target.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true }));
    }
    vm.moveTo(5, 5);
    vm.resizeTo(70, 70);
    vm.cancel();
    await drain();
  } finally {
    window.removeEventListener('error', onError);
  }
  expect(failed).toEqual([]);
  expect([capture.length, document.documentElement.style.getPropertyValue('user-select')]).toEqual([0, '']);
  expect(other.isActive()).toBe(true);
});

it('V05: an `auto` block that a longer text has moved stays, a larger parent brings it back', async () => {
  const { props, box, sent } = mountBlock({ x: 380, w: 'auto', parentLimitation: true });
  models(props, 'x');
  await drain();
  await resizeContent(200, 40);
  await drain();
  expect([props.x, box()[0]]).toEqual([300, 300]);
  await resizeContent(120, 40);
  await drain();
  expect([props.x, box()[0]]).toEqual([300, 300]);
  await resizeParent(700, 400);
  await drain();
  expect([props.x, box()[0]]).toEqual([380, 380]);
  // What the page or a method asks for is taken as it is, even if it is the same number as before.
  await resizeParent(500, 400);
  await resizeContent(200, 40);
  await resizeContent(120, 40);
  await drain();
  props.x = 380;
  await drain();
  expect([props.x, box()[0]]).toEqual([380, 380]);
  expect(sent('update:x')).toEqual([[300], [380], [300]]);
});
