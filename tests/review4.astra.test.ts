import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { VueDragResize, type DragResizeRect } from '../src';
import { key, mountBlock, pointer, resizeParent } from './helpers';

async function flush() {
  for (let n = 0; n < 5; n++) await nextTick();
}

function arrow(el: Element, name = 'ArrowRight') {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
}

it('U01: два шага за такт не отправляют отвергнутый X и не начинают второй шаг с него', async () => {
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

it('U02: при удалении в обработчике родитель не получает отвергнутый результат клавиши', async () => {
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
  expect([x.value, seen]).toEqual([100, [100]]);
});

it('U03: cancel из предыдущего dragstop не оставляет новый жест без очистки', async () => {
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

it('U04: после восстановления ширины новая подгонка снова предлагается приложению', async () => {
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

it('U05: после переноса строки resizestop клавиши сообщает новую автоматическую высоту', async () => {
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

it('U06: выключенная после нажатия ручка не начинает новый жест', async () => {
  const { handle, props, box, sent } = mountBlock({ w: 100, isActive: true });
  pointer(handle('mr'), 'pointerdown');
  props.isResizable = false;
  await flush();
  pointer(document.body, 'pointermove', 20);
  pointer(document.body, 'pointerup', 20);
  await flush();
  expect([box()[2], sent('resizestart').length]).toEqual([100, 0]);
});

it('U07: соседняя поправка, которую приложение тоже округлило, учтена в resizestop', async () => {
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
