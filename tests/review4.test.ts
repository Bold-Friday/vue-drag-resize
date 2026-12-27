/**
 * Rare cases that were found in the fourth review of the code before the stable 3.0. U01-U07 are their numbers in that review.
 */
import { mount } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { useDragResize, VueDragResize, type DragResizeRect } from '../src';
import { GESTURE_EVENTS, key, layout, models, mountBlock, observers, pointer, resizeParent } from './helpers';

async function flush() {
  for (let n = 0; n < 5; n++) await nextTick();
}

function arrow(el: Element, name = 'ArrowRight') {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
}

it('U01: the second of two arrow keys in one tick starts from what the page has accepted', async () => {
  const seen: number[] = [];
  const { props, el, box } = mountBlock({
    x: 100, isActive: true, onDragstop: (r: DragResizeRect) => seen.push(r.left),
  });
  props['onUpdate:x'] = (x: number) => (props.x = Math.min(100, x));
  await flush();
  arrow(el);
  arrow(el, 'ArrowLeft');
  await flush();
  expect([seen, props.x, box()[0]]).toEqual([[100, 99], 99, 99]);
});

it('U02, a known limit: a block removed before the answer sends its end once, with the number that the page has refused', async () => {
  const visible = ref(true);
  const seen: number[] = [];
  const x = ref(100);
  const wrapper = mount(defineComponent(() => () => visible.value ? h(VueDragResize, {
    x: x.value,
    isActive: true,
    'onUpdate:x': (n: number) => {
      x.value = Math.min(100, n);
      visible.value = false;
    },
    onDragstop: (r: DragResizeRect) => seen.push(r.left),
  }) : null), { attachTo: document.body });
  arrow(wrapper.get('.vdr').element);
  await flush();
  expect(wrapper.find('.vdr').exists()).toBe(false);
  expect([x.value, seen]).toEqual([100, [101]]);
});

it('U03: cancel() in the end event of the previous step does not leave a gesture that nobody ends', async () => {
  const { props, el, vm, sent } = mountBlock({ isActive: true });
  props.onDragstop = (_r: DragResizeRect, event?: Event) => {
    if (event?.type === 'keydown') vm.cancel();
  };
  await flush();
  arrow(el);
  pointer(el, 'pointerdown');
  pointer(el, 'pointermove', 20);
  pointer(el, 'pointerup', 20);
  await flush();
  expect([document.documentElement.style.getPropertyValue('user-select'), el.classList.contains('vdr--dragging'),
    sent('dragstart').length - sent('dragstop').length]).toEqual(['', false, 0]);
});

it('U04: a refused width is offered again after it was not needed for a while', async () => {
  let accept = false;
  const { props, box, sent } = mountBlock({ parentLimitation: true, parentW: 600, w: 600 });
  props['onUpdate:w'] = (n: number) => { if (accept) props.w = n; };
  await flush();
  props.parentW = 500;
  await flush();
  expect([props.w, box()[2]]).toEqual([600, 500]);
  props.parentW = 600;
  await flush();
  expect([props.w, box()[2]]).toEqual([600, 600]);
  accept = true;
  props.parentW = 500;
  await flush();
  expect([props.w, box()[2], sent('update:w')]).toEqual([500, 500, [[500], [500]]]);
});

it('U05: the end event of a key has the new height of an `auto` block whose text has wrapped', async () => {
  const { el, sent, handle } = mountBlock({ w: 150, h: 'auto', isActive: true });
  const content = el.querySelector<HTMLElement>('.vdr-content')!;
  Object.defineProperty(content, 'offsetHeight', {
    configurable: true, get: () => parseFloat(content.style.width) < 150 ? 40 : 20,
  });
  await resizeParent(500, 400);
  await flush();
  await key(handle('mr'), 'ArrowLeft');
  await flush();
  expect(content.offsetHeight).toBe(40);
  expect(sent('resizestop').map(([r]) => r)).toEqual([{ left: 0, top: 0, width: 149, height: 40 }]);
});

it('U06: a handle that was turned off after the press does not start a resize', async () => {
  const { handle, props, box, sent } = mountBlock({ w: 100, isActive: true });
  pointer(handle('mr'), 'pointerdown');
  props.isResizable = false;
  await flush();
  pointer(document.body, 'pointermove', 20);
  pointer(document.body, 'pointerup', 20);
  await flush();
  expect([box()[2], sent('resizestart').length]).toEqual([100, 0]);
});

it('U07: the end event waits for the answer to a correction of another side', async () => {
  const { props, box, handle, sent } = mountBlock({
    x: 90, w: 405, parentLimitation: true, isActive: true, 'onUpdate:w': () => {},
  });
  props['onUpdate:x'] = (x: number) => (props.x = Math.floor(x / 10) * 10);
  await flush();
  await key(handle('ml'), 'ArrowRight', { shiftKey: true });
  await flush();
  expect([props.x, props.w, box()]).toEqual([90, 405, [90, 0, 405, 200]]);
  expect(sent('resizestop').map(([r]) => r)).toEqual([{ left: 90, top: 0, width: 405, height: 200 }]);
});

it('U06: the same if only this handle is taken away, or the block is deactivated', async () => {
  for (const change of [{ sticks: ['tl'] }, { isActive: false }]) {
    const { handle, props, box, sent, wrapper } = mountBlock({ w: 100, isActive: true });
    pointer(handle('mr'), 'pointerdown');
    Object.assign(props, change);
    await flush();
    pointer(document.body, 'pointermove', 20);
    pointer(document.body, 'pointerup', 20);
    await flush();
    expect([box()[2], sent('resizestart').length]).toEqual([100, 0]);
    wrapper.unmount();
  }
});

it('the end event waits for the answer to a correction that the page accepts', async () => {
  const { props, box, handle, sent } = mountBlock({
    x: 90, w: 405, parentLimitation: true, isActive: true, 'onUpdate:w': () => {},
  });
  models(props, 'x');
  await flush();
  await key(handle('ml'), 'ArrowRight', { shiftKey: true });
  await flush();
  expect([props.x, box()]).toEqual([95, [95, 0, 405, 200]]);
  expect(sent('resizestop').map(([r]) => r)).toEqual([{ left: 95, top: 0, width: 405, height: 200 }]);
});

it('an arrow key and Escape in one tick: the step and its return, each with its own end', async () => {
  const { props, el, box, sent } = mountBlock({ x: 50, isActive: true });
  models(props, 'x');
  await flush();
  arrow(el);
  arrow(el, 'Escape');
  await flush();
  expect([props.x, box()[0], sent('dragstop').map(([r]) => (r as DragResizeRect).left)]).toEqual([50, 50, [51, 50]]);
});

/** Every event that a block sends while the pointer drags or resizes it, or a key moves it. */
const EVENTS = ['activated', 'update:isActive', 'update:x', 'update:w', ...GESTURE_EVENTS];

it.each(EVENTS)('any listener may remove the block or cancel the gesture: %s', async (name) => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const failed = vi.spyOn(console, 'error');
  const warned = vi.spyOn(console, 'warn');
  const onError = vi.fn();
  window.addEventListener('error', onError);
  const added: string[] = [];
  const add = vi.spyOn(document, 'addEventListener');
  const remove = vi.spyOn(document, 'removeEventListener');
  const ariaValueText = vi.fn(() => '');
  let calls = 0;
  try {
    for (const what of ['remove', 'cancel']) {
      for (const how of ['drag', 'resize', 'key']) {
        const block = mountBlock({ x: 50, isActive: how !== 'drag', ariaValueText });
        const { props, el, vm, wrapper, handle, sent } = block;
        models(props, 'x', 'w');
        const old = props[`on${name[0]!.toUpperCase()}${name.slice(1)}`] as ((value: unknown) => void) | undefined;
        let isGone = false;
        props[`on${name[0]!.toUpperCase()}${name.slice(1)}`] = (value: unknown) => {
          calls++;
          old?.(value);
          if (what === 'cancel') return vm.cancel();
          isGone = true;
          wrapper.unmount();
        };
        await flush();
        if (how === 'key') arrow(el);
        else {
          pointer(how === 'drag' ? el : handle('ml'), 'pointerdown');
          pointer(document.body, 'pointermove', 20);
          pointer(document.body, 'pointerup', 20);
        }
        const step = `${what} in ${name}, ${how}`;
        const starts = sent('dragstart').length + sent('resizestart').length;
        await flush();
        if (what === 'cancel') expect(sent('dragstop').length + sent('resizestop').length, step).toBe(starts);
        expect(document.documentElement.style.getPropertyValue('user-select'), step).toBe('');
        if (!isGone) {
          expect(el.className, step).not.toMatch(/vdr--(dragging|resizing)/);
          wrapper.unmount();
        }
        ariaValueText.mockClear();
        vi.runAllTimers();
        expect(ariaValueText, step).not.toHaveBeenCalled();
        expect(observers.size, step).toBe(0);
      }
    }
    for (const [type, listener, options] of add.mock.calls) {
      const isRemoved = remove.mock.calls.some(([t, l]) => t === type && l === listener);
      if (!isRemoved && !(options as AddEventListenerOptions).signal?.aborted) added.push(type);
    }
    expect(added).toEqual([]);
    expect(calls).toBeGreaterThan(0);
    expect([failed.mock.calls, warned.mock.calls, onError.mock.calls]).toEqual([[], [], []]);
  } finally {
    window.removeEventListener('error', onError);
    vi.restoreAllMocks();
    vi.useRealTimers();
  }
});

it('a key that first finds a smaller parent, and a listener removes the block for that correction', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    const ariaValueText = vi.fn(() => '');
    const log: unknown[] = [];
    const { props, el, wrapper } = mountBlock({ x: 300, isActive: true, parentLimitation: true, ariaValueText });
    props.onDragstart = () => log.push('dragstart');
    props['onUpdate:x'] = (x: number) => {
      log.push(x);
      wrapper.unmount();
    };
    await flush();
    layout.parent = { w: 400, h: 400 }; // the observer has not reported it yet
    arrow(el, 'ArrowLeft');
    await flush();
    vi.runAllTimers();
    expect([log, ariaValueText.mock.calls]).toEqual([[200], []]);
  } finally {
    vi.useRealTimers();
  }
});

it('a listener that ends a cancelled gesture and presses again keeps the new press', async () => {
  const { props, el, vm, box } = mountBlock({ x: 50, isActive: true });
  let isCancelling = false;
  props['onUpdate:x'] = (x: number) => {
    props.x = x;
    if (!isCancelling) return;
    isCancelling = false;
    pointer(document.body, 'pointerup', 20);
    pointer(el, 'pointerdown', 20);
  };
  await flush();
  pointer(el, 'pointerdown');
  pointer(document.body, 'pointermove', 20);
  await flush();
  isCancelling = true;
  vm.cancel();
  pointer(document.body, 'pointermove', 60);
  pointer(document.body, 'pointerup', 60);
  await flush();
  expect([props.x, box()[0]]).toEqual([90, 90]);
});

it('a block removed while it appears does not become active', async () => {
  const log: string[] = [];
  const isVisible = ref(false);
  const Block = defineComponent(() => {
    const { root, content, rootAttrs, contentAttrs } = useDragResize(
      { x: 450, w: 100, h: 100, isActive: true, parentLimitation: true },
      (event, ..._args) => {
        log.push(event);
        wrapper.unmount();
      },
    );
    return () => h('div', { ref: root, ...rootAttrs.value }, h('div', { ref: content, ...contentAttrs.value }));
  });
  const wrapper = mount(defineComponent(() => () => h('div', { class: 'parent' }, isVisible.value ? [h(Block)] : [])), {
    attachTo: document.body,
  });
  isVisible.value = true;
  await flush();
  expect(log).toEqual(['update:x']);
});

/** Vue itself drops the events of a removed component. The callback of `useDragResize()` has no such protection. */
it.each(['activated', 'clicked', 'update:x', 'dragstart', 'dragging', 'dragstop'])(
  'useDragResize() is silent after its block was removed in %s',
  async (name) => {
    const log: string[] = [];
    const wrapper = mount(defineComponent(() => {
      const { root, content, rootAttrs, contentAttrs } = useDragResize({ x: 10, y: 10, w: 100, h: 100 }, (event, ..._args) => {
        log.push(event);
        if (event === name) wrapper.unmount();
      });
      return () => h('div', { ref: root, ...rootAttrs.value }, h('div', { ref: content, ...contentAttrs.value }));
    }), { attachTo: document.body });
    const el = wrapper.element;
    pointer(el, 'pointerdown');
    pointer(document.body, 'pointermove', 20, 20);
    pointer(document.body, 'pointerup', 20, 20);
    await flush();
    expect(log.at(-1)).toBe(name);
  },
);
