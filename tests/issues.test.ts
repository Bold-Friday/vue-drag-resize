/**
 * One test (or more) per issue of the old versions. The number in the title is the issue on GitHub.
 *
 * Most of these tests fail on 2.0.3. A few pass there too and only guard the behavior that was asked about or promised in the
 * issue: #179, #60, #88, #35, #190, the limits by `parentW` and `parentH`, nested blocks.
 */
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, reactive, ref } from 'vue';
import { VueDragResize } from '../src';
import {
  boxOf,
  capture,
  click,
  drag,
  GESTURE_EVENTS,
  layout,
  models,
  mountBlock,
  pointer,
  pointerClick,
  rectOf,
  resizeContent,
  resizeParent,
} from './helpers';

function expectNoGestureEvents(sent: (name: string) => unknown[][]) {
  for (const name of [...GESTURE_EVENTS, 'activated', 'deactivated']) expect(sent(name), name).toEqual([]);
}

/** Mounts a list of blocks with `v-for`. */
function mountList(items: Record<string, unknown>[], keyOf: (item: Record<string, unknown>, index: number) => unknown) {
  const list = ref(items);
  const wrapper = mount(
    defineComponent(
      () => () =>
        h('div', { class: 'parent' }, [
          list.value.map((item, index) => h(VueDragResize, { ...item, id: undefined, key: String(keyOf(item, index)) })),
        ]),
    ),
    { attachTo: document.body },
  );
  return { list, boxes: () => wrapper.findAll<HTMLElement>('.vdr').map((block) => boxOf(block.element)) };
}

describe('changing x, y, w, h from code', () => {
  it('#139 x, y, w and h changed together are all applied', async () => {
    const { props, box } = mountBlock({ x: 0, y: 0, w: 200, h: 200 });
    Object.assign(props, { x: 10, y: 20, w: 300, h: 150 });
    await nextTick();
    expect(box()).toEqual([10, 20, 300, 150]);
  });

  it('#125 one change is enough, and it sends no events and does not activate the block', async () => {
    const { props, box, sent, isActive } = mountBlock({ x: 0, y: 0, w: 200, h: 200 });
    Object.assign(props, { x: 40, y: 50, w: 60, h: 70 });
    await nextTick();
    await nextTick();
    expect(box()).toEqual([40, 50, 60, 70]);
    expect(isActive()).toBe(false);
    expectNoGestureEvents(sent);
  });

  it('#128 the new value is the position, not a shift from the old prop', async () => {
    const { el, props, box } = mountBlock({ x: 0, y: 0 });
    await drag(el, 100, 60);
    expect(box().slice(0, 2)).toEqual([100, 60]);
    Object.assign(props, { x: 720, y: 30 });
    await nextTick();
    expect(box().slice(0, 2)).toEqual([720, 30]);
  });

  it('#128 no NaN with preventActiveBehavior on an inactive block', async () => {
    const { props, box } = mountBlock({ x: 0, y: 0, preventActiveBehavior: true });
    props.x = 30;
    await nextTick();
    expect(box()).toEqual([30, 0, 200, 200]);
  });

  it('#166 x and y can be changed again and again', async () => {
    const { props, box } = mountBlock({ x: 5, y: 5 });
    for (const [x, y] of [[10, 20], [30, 40], [0, 0], [7, 8]]) {
      Object.assign(props, { x, y });
      await nextTick();
      expect(box().slice(0, 2)).toEqual([x, y]);
    }
  });

  it('#179 every one of w, h, x, y is reactive on its own', async () => {
    const { props, box } = mountBlock({ x: 1, y: 2, w: 100, h: 110 });
    props.w = 101;
    await nextTick();
    expect(box()).toEqual([1, 2, 101, 110]);
    props.h = 111;
    await nextTick();
    expect(box()).toEqual([1, 2, 101, 111]);
    props.x = 3;
    await nextTick();
    expect(box()).toEqual([3, 2, 101, 111]);
    props.y = 4;
    await nextTick();
    expect(box()).toEqual([3, 4, 101, 111]);
  });

  it('#182 the size can be changed without a new key, while the block keeps its element', async () => {
    const { el, props, box, wrapper } = mountBlock({ w: 100, h: 100 });
    Object.assign(props, { w: 250, h: 260 });
    await nextTick();
    expect(box().slice(2)).toEqual([250, 260]);
    expect(wrapper.find('.vdr').element).toBe(el);
  });

  it('#187 changing x and y with a dragHandle does not throw', async () => {
    const { props, box } = mountBlock({ x: 0, y: 0, isActive: true, dragHandle: '.handle' });
    Object.assign(props, { x: 15, y: 25 });
    await nextTick();
    await nextTick();
    expect(box().slice(0, 2)).toEqual([15, 25]);
  });

  it('#187 @clicked.stop works, because `clicked` carries the browser event', () => {
    const outer = vi.fn();
    const { el, wrapper, sent } = mountBlock({ onClicked: (event: Event) => event.stopPropagation() });
    wrapper.element.addEventListener('pointerdown', outer);
    const event = pointer(el, 'pointerdown');
    expect(sent('clicked')).toEqual([[event]]);
    expect(outer).not.toHaveBeenCalled();
  });

  it('#23 y is exact after a change', async () => {
    const { props, box } = mountBlock({ y: 33 });
    expect(box()[1]).toBe(33);
    props.y = 58;
    await nextTick();
    expect(box()[1]).toBe(58);
  });

  it('#143 several blocks can be moved and resized from one store', async () => {
    const { list, boxes } = mountList(
      [
        { id: 1, x: 0, y: 0, w: 60, h: 60 },
        { id: 2, x: 100, y: 0, w: 60, h: 60 },
      ],
      (item) => item.id,
    );
    list.value = list.value.map((item) => ({ ...item, x: (item.x as number) + 5, y: 6, w: 70, h: 80 }));
    await nextTick();
    expect(boxes()).toEqual([
      [5, 6, 70, 80],
      [105, 6, 70, 80],
    ]);
  });

  it.each([183, 149, 152])('#%d removing a block from a list keyed by index does not mix up the others', async () => {
    const { list, boxes } = mountList(
      [
        { x: 10, y: 11, w: 60, h: 61 },
        { x: 20, y: 22, w: 70, h: 72 },
        { x: 30, y: 33, w: 80, h: 83 },
      ],
      (_, index) => index,
    );
    list.value.splice(0, 1);
    await nextTick();
    expect(boxes()).toEqual([
      [20, 22, 70, 72],
      [30, 33, 80, 83],
    ]);
  });

  it('#60 removing a block from a list with unique keys leaves the others where the user put them', async () => {
    const { list, boxes } = mountList(
      [
        { id: 'a', x: 0, y: 0 },
        { id: 'b', x: 10, y: 10 },
        { id: 'c', x: 20, y: 20 },
      ],
      (item) => item.id,
    );
    await drag(document.querySelectorAll('.vdr')[2]!, 100, 50);
    list.value.splice(0, 1);
    await nextTick();
    expect(boxes()).toEqual([
      [10, 10, 200, 200],
      [120, 70, 200, 200],
    ]);
  });

  it('a prop changed during a gesture applies at once and does not interrupt it', async () => {
    const { el, props, box } = mountBlock({ x: 0, y: 0 });
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 50, 0);
    props.x = 400;
    await nextTick();
    expect(box()[0]).toBe(400);
    pointer(el, 'pointermove', 60, 0);
    await nextTick();
    expect(box()[0]).toBe(60);
  });

  it('with parentLimitation a value from code is brought inside the parent', async () => {
    const { props, box } = mountBlock({ x: 0, y: 0, w: 100, h: 100, parentLimitation: true });
    Object.assign(props, { x: 450, y: -20 });
    await nextTick();
    expect(box()).toEqual([400, 0, 100, 100]);
  });
});

describe('endless loops of events', () => {
  it('#153 saving a fractional position on dragstop does not start a loop', async () => {
    const { el, props, sent } = mountBlock({
      x: 0,
      y: 0,
      parentScaleX: 0.7,
      parentScaleY: 0.7,
      onDragstop: (rect: { left: number; top: number }) => Object.assign(props, { x: rect.left, y: rect.top }),
    });
    await drag(el, 25, 31);
    for (let i = 0; i < 10; i++) await nextTick();
    expect(sent('dragstop')).toHaveLength(1);
    expect(sent('dragging')).toHaveLength(1);
    expect(sent('dragstop')[0]![0]).toEqual(rectOf(36, 44, 200, 200));
  });

  it('#153 our own rounded value coming back does not lose the fraction', async () => {
    const { el, props, box } = mountBlock({ x: 0, y: 0, parentScaleX: 0.7 });
    models(props, 'x');
    await nextTick();
    await drag(el, 25, 0);
    expect(props.x).toBe(36);
    expect(box()[0]).toBeCloseTo(25 / 0.7, 5);
  });

  it('#136 a new parent size with a dragHandle does not throw or loop', async () => {
    const { props, sent } = mountBlock({ parentW: 500, parentH: 400, x: 10, dragHandle: '.handle', parentLimitation: true });
    Object.assign(props, { parentW: 300, parentH: 300, x: 50 });
    for (let i = 0; i < 5; i++) await nextTick();
    expectNoGestureEvents(sent);
  });

  it('#136 the same in the middle of a drag by the handle: the drag goes on, without repeated events', async () => {
    const { el, props, box, sent } = mountBlock(
      { parentW: 500, parentH: 400, x: 10, w: 100, h: 100, dragHandle: '.handle', parentLimitation: true },
      () => h('div', { class: 'handle' }),
    );
    const bar = el.querySelector('.handle')!;
    pointer(bar, 'pointerdown', 0, 0);
    pointer(bar, 'pointermove', 340, 0);
    Object.assign(props, { parentW: 300, parentH: 300 });
    for (let i = 0; i < 5; i++) await nextTick();
    expect(box()).toEqual([200, 0, 100, 100]);
    pointer(bar, 'pointerup', 340, 0);
    for (let i = 0; i < 5; i++) await nextTick();
    expect(sent('dragging')).toHaveLength(1);
    expect(sent('dragstop').map(([rect]) => rect)).toEqual([rectOf(200, 0, 100, 100)]);
    expect(sent('update:x')).toEqual([[350], [200]]);
    expect(sent('resizestop')).toEqual([]);
  });

  it('#158 saving the size on resizestop sends resizestop once', async () => {
    const { handle, props, box, sent } = mountBlock({
      isActive: true,
      parentScaleX: 1.3,
      onResizestop: (r: Record<string, number>) => Object.assign(props, { x: r.left, y: r.top, w: r.width, h: r.height }),
    });
    await drag(handle('br'), 40, 25);
    for (let i = 0; i < 10; i++) await nextTick();
    // 200 + 40 / 1.3 = 230.77
    expect(sent('resizestop').map(([rect]) => rect)).toEqual([rectOf(0, 0, 231, 225)]);
    expect(sent('resizing')).toHaveLength(1);
    expect(box()[2]).toBeCloseTo(200 + 40 / 1.3, 5);
    expect(box()[3]).toBe(225);
    expect(['x', 'y', 'w', 'h'].map((side) => sent(`update:${side}`))).toEqual([[], [], [[231]], [[225]]]);
  });

  it('#159 aspectRatio with x, y saved on resizestop sends resizestop once', async () => {
    const { handle, props, box, sent } = mountBlock({
      isActive: true,
      x: 40,
      y: 70,
      w: 200,
      h: 133,
      aspectRatio: true,
      onResizestop: (rect: { left: number; top: number }) => Object.assign(props, { x: rect.left, y: rect.top }),
    });
    await drag(handle('tl'), -17, -23);
    for (let i = 0; i < 10; i++) await nextTick();
    // 217 / 200 * 133 = 144.305, and the bottom edge stays at 70 + 133.
    expect(sent('resizestop').map(([rect]) => rect)).toEqual([rectOf(23, 59, 217, 144)]);
    expect(sent('resizing')).toHaveLength(1);
    expect(box()[0]! + box()[2]!).toBeCloseTo(240, 5);
    expect(box()[1]! + box()[3]!).toBeCloseTo(203, 5);
    expect(box()[2]! / box()[3]!).toBeCloseTo(200 / 133, 5);
    expect(['x', 'y', 'w', 'h'].map((side) => sent(`update:${side}`))).toEqual([[[23]], [[59]], [[217]], [[144]]]);
  });
});

describe('fields, links and text inside the block', () => {
  const field = (tag: string) => () => h(tag, { class: 'field' });
  const inner = (el: Element) => el.querySelector<HTMLElement>('.field')!;

  it.each([51, 24, 109, 160, 174, 106])('#%d a press on an input is not prevented and does not drag', async () => {
    const { el, box } = mountBlock({ isActive: true }, field('input'));
    expect(pointer(inner(el), 'pointerdown').defaultPrevented).toBe(false);
    expect(inner(el).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))).toBe(true);
    await drag(inner(el), 50, 50);
    expect(box().slice(0, 2)).toEqual([0, 0]);
  });

  it.each(['textarea', 'select', 'option'])('#51 the same for %s', async (tag) => {
    const { el, sent } = mountBlock({}, field(tag));
    expect(pointer(inner(el), 'pointerdown').defaultPrevented).toBe(false);
    pointer(inner(el), 'pointerup');
    await drag(inner(el), 50, 50);
    expect(sent('dragstart')).toEqual([]);
  });

  it('#51 the input also works when the block is not draggable', () => {
    const { el } = mountBlock({ isDraggable: false, isActive: true }, field('input'));
    expect(pointer(inner(el), 'pointerdown').defaultPrevented).toBe(false);
  });

  it('#108 moving the pointer inside an input selects its text instead of dragging', async () => {
    const { el, sent } = mountBlock({}, field('input'));
    pointer(inner(el), 'pointerdown', 0, 0);
    const move = pointer(inner(el), 'pointermove', 30, 0);
    expect(move.defaultPrevented).toBe(false);
    expect(document.documentElement.style.getPropertyValue('user-select')).toBe('');
    expect(sent('dragging')).toEqual([]);
  });

  it('#14 text marked with dragCancel can be selected', async () => {
    const { el, sent } = mountBlock({ dragCancel: '.field' }, () => h('p', { class: 'field' }, [h('b', 'text')]));
    await drag(el.querySelector('b')!, 50, 0);
    expect(sent('dragstart')).toEqual([]);
  });

  it('#14 an editable element can be edited, unless it is turned off', async () => {
    const editable = ref('true');
    const { el, sent } = mountBlock({}, () => h('div', { class: 'field', contenteditable: editable.value }, 'text'));
    await drag(inner(el), 50, 0);
    expect(sent('dragstart')).toHaveLength(0);
    editable.value = 'false';
    await nextTick();
    await drag(inner(el), 50, 0);
    expect(sent('dragstart')).toHaveLength(1);
  });

  it('#71 text outside the dragHandle can be selected', async () => {
    const { el, sent } = mountBlock({ dragHandle: '.bar' }, () => [h('div', { class: 'bar' }), h('p', { class: 'field' })]);
    expect(pointer(inner(el), 'pointerdown', 0, 0).defaultPrevented).toBe(false);
    pointer(inner(el), 'pointermove', 40, 0);
    expect(document.documentElement.style.getPropertyValue('user-select')).toBe('');
    expect(sent('dragstart')).toEqual([]);
  });

  it('text selection is off only during a gesture', () => {
    const { el } = mountBlock();
    const userSelect = () => document.documentElement.style.getPropertyValue('user-select');
    pointer(el, 'pointerdown', 0, 0);
    expect(userSelect()).toBe('');
    pointer(el, 'pointermove', 20, 0);
    expect(userSelect()).toBe('none');
    pointer(el, 'pointerup', 20, 0);
    expect(userSelect()).toBe('');
  });

  // Only a browser makes a click out of a tap: see the touch test in `browser/playground.spec.ts`. Here: nothing that the
  // component does with a tap would take the click away.
  it.each([
    [67, 'checkbox', () => h('input', { type: 'checkbox', class: 'field' })],
    [73, 'link', () => h('a', { href: '#there', class: 'field' }, 'link')],
  ])('#%d a tap on a %s inside the block is not prevented, captured or stopped', (_issue, _name, slot) => {
    const { el, sent } = mountBlock({}, slot);
    const reached: string[] = [];
    const events = ['pointerdown', 'touchstart', 'pointerup', 'touchend'];
    const note = (event: Event) => reached.push(event.type);
    for (const type of events) document.body.addEventListener(type, note);
    for (const type of events) {
      const event = type.startsWith('pointer')
        ? pointer(inner(el), type, 5, 5, { pointerType: 'touch' })
        : new Event(type, { bubbles: true, cancelable: true });
      if (!type.startsWith('pointer')) inner(el).dispatchEvent(event);
      expect(event.defaultPrevented, type).toBe(false);
    }
    for (const type of events) document.body.removeEventListener(type, note);
    expect(reached).toEqual(events);
    expect(capture).toEqual([]);
    expect(sent('dragstart')).toEqual([]);
  });

  it('#73 a block can be dragged by a link with a finger', async () => {
    const { el, box } = mountBlock({}, () => h('a', { href: '#there', class: 'field' }, 'link'));
    await drag(inner(el), 30, 40, { pointerType: 'touch' });
    expect(box().slice(0, 2)).toEqual([30, 40]);
  });
});

describe('click or drag', () => {
  const button = () => h('button', { class: 'field' }, 'OK');

  it.each([83, 84])('#%d a button can be dragged by, and then it is not clicked', async () => {
    const { el, box } = mountBlock({}, button);
    const target = el.querySelector('button')!;
    const onClick = vi.fn();
    target.addEventListener('click', onClick);

    pointer(target, 'pointerdown', 0, 0);
    pointer(target, 'pointermove', 40, 0);
    pointer(target, 'pointerup', 40, 0);
    // A click by a listener works and does not use up the protection from the click that the browser sends.
    target.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    onClick.mockClear();
    expect(pointerClick(target)).toBe(false);
    await nextTick();
    expect(box()[0]).toBe(40);
    expect(onClick).not.toHaveBeenCalled();

    pointer(target, 'pointerdown', 40, 0);
    pointer(target, 'pointerup', 40, 0);
    expect(pointerClick(target)).toBe(true);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('#83 a click some time after a drag works even if the drag was not followed by one', async () => {
    vi.useFakeTimers();
    const { el } = mountBlock({}, button);
    const onClick = vi.fn();
    el.querySelector('button')!.addEventListener('click', onClick);
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 40, 0);
    pointer(el, 'pointerup', 40, 0);
    vi.runAllTimers();
    vi.useRealTimers();
    pointerClick(el.querySelector('button')!);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('#45 a click sends only `clicked`, and the content gets its click', () => {
    const { el, sent } = mountBlock({ isActive: true }, button);
    expect(click(el.querySelector('button')!)).toBe(true);
    expect(sent('clicked')).toHaveLength(1);
    for (const name of GESTURE_EVENTS.slice(1)) expect(sent(name), name).toEqual([]);
  });

  it('#185 small shifts of a finger are not a drag', async () => {
    const { el, sent, box } = mountBlock();
    const touch = { pointerType: 'touch' };
    pointer(el, 'pointerdown', 100, 100, touch);
    pointer(el, 'pointermove', 101, 100, touch);
    pointer(el, 'pointermove', 101, 102, touch);
    pointer(el, 'pointerup', 101, 102, touch);
    await nextTick();
    expect(sent('dragging')).toEqual([]);
    expect(sent('dragstop')).toEqual([]);
    expect(box().slice(0, 2)).toEqual([0, 0]);
  });

  it('#185 a press on a handle without a movement sends nothing', () => {
    const { handle, sent } = mountBlock({ isActive: true });
    pointer(handle('br'), 'pointerdown', 0, 0);
    pointer(handle('br'), 'pointerup', 0, 0);
    expectNoGestureEvents((name) => (name === 'activated' ? [] : sent(name)));
  });

  it('the drag starts at the threshold and the block then follows the pointer exactly', async () => {
    const { el, props, box } = mountBlock({ dragThreshold: 10 });
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 9, 0);
    await nextTick();
    expect(box()[0]).toBe(0);
    pointer(el, 'pointermove', 10, 0);
    await nextTick();
    expect(box()[0]).toBe(10);
    pointer(el, 'pointerup', 10, 0);
    props.dragThreshold = 0;
    await nextTick();
    await drag(el, 1, 0);
    expect(box()[0]).toBe(11);
  });
});

describe('dragHandle and dragCancel', () => {
  const bar = () => [h('div', { class: 'bar' }, [h('i', { class: 'icon' })]), h('p', { class: 'body' })];

  it('#120 dragHandle works: only the handle drags', async () => {
    const { el, box } = mountBlock({ dragHandle: '.bar' }, bar);
    await drag(el.querySelector('.body')!, 50, 50);
    expect(box().slice(0, 2)).toEqual([0, 0]);
    await drag(el.querySelector('.bar')!, 50, 50);
    expect(box().slice(0, 2)).toEqual([50, 50]);
  });

  it('#120 dragCancel works', async () => {
    const { el, box } = mountBlock({ dragCancel: '.bar' }, bar);
    await drag(el.querySelector('.icon')!, 50, 50);
    expect(box().slice(0, 2)).toEqual([0, 0]);
    await drag(el.querySelector('.body')!, 50, 50);
    expect(box().slice(0, 2)).toEqual([50, 50]);
  });

  it('#43 an icon inside the handle drags too', async () => {
    const { el, box } = mountBlock({ dragHandle: '.bar' }, bar);
    await drag(el.querySelector('.icon')!, 50, 50);
    expect(box().slice(0, 2)).toEqual([50, 50]);
  });

  it('#43 a handle added later works', async () => {
    const shown = ref(false);
    const { el, box } = mountBlock({ dragHandle: '.bar' }, () => (shown.value ? bar() : []));
    shown.value = true;
    await nextTick();
    await drag(el.querySelector('.bar')!, 50, 50);
    expect(box().slice(0, 2)).toEqual([50, 50]);
  });

  it('#43 a match outside the block does not count', async () => {
    const wrapper = mount(
      defineComponent(() => () => h('div', { class: 'parent bar' }, [h(VueDragResize, { dragHandle: '.bar' })])),
      { attachTo: document.body },
    );
    const el = wrapper.find<HTMLElement>('.vdr').element;
    await drag(el, 50, 50);
    expect(boxOf(el).slice(0, 2)).toEqual([0, 0]);
  });
});

describe('size of the parent', () => {
  it('#2 a parent that was hidden at first sets the limits when it is shown', async () => {
    layout.parent = { w: 0, h: 0 };
    const { el, box } = mountBlock({ x: 30, y: 30, w: 100, h: 100, parentLimitation: true });
    expect(box()).toEqual([30, 30, 100, 100]);
    await resizeParent(500, 400);
    await drag(el, 900, 900);
    expect(box()).toEqual([400, 300, 100, 100]);
  });

  it('#2 a parent that opens with an animation does not squash the block', async () => {
    const { props, box } = mountBlock({ x: 30, y: 30, w: 100, h: 100, parentLimitation: true });
    models(props, 'x', 'y', 'w', 'h');
    await nextTick();
    for (const height of [0, 1, 40, 400]) await resizeParent(500, height);
    expect(box()).toEqual([30, 30, 100, 100]);
    expect(props).toMatchObject({ x: 30, y: 30, w: 100, h: 100 });
  });

  it('#18 the limits follow the parent when it grows and shrinks', async () => {
    const { el, box } = mountBlock({ w: 100, h: 100, parentLimitation: true });
    await resizeParent(800, 600);
    await drag(el, 999, 999);
    expect(box().slice(0, 2)).toEqual([700, 500]);
    await resizeParent(300, 200);
    expect(box()).toEqual([200, 100, 100, 100]);
  });

  it('#68 a block larger than its parent is reduced to fit and cannot go off the edge', async () => {
    const { el, props, box } = mountBlock({ w: 1000, h: 300, x: 50, y: 200, parentLimitation: true });
    await nextTick();
    expect(box()).toEqual([0, 100, 500, 300]);
    await drag(el, 200, 200);
    expect(box()).toEqual([0, 100, 500, 300]);
    await drag(el, -900, -40);
    expect(box()).toEqual([0, 60, 500, 300]);
    Object.assign(props, { w: 501, h: 900 });
    await nextTick();
    expect(box()).toEqual([0, 0, 500, 400]);
  });

  it('#68 a smaller block near the edge is moved inside and stays there', async () => {
    const { el, box } = mountBlock({ w: 100, h: 100, x: 480, y: 390, parentLimitation: true });
    await nextTick();
    expect(box()).toEqual([400, 300, 100, 100]);
    await drag(el, 200, 200);
    expect(box()).toEqual([400, 300, 100, 100]);
    await drag(el, -900, -900);
    expect(box()).toEqual([0, 0, 100, 100]);
  });

  it('#91 parentLimitation turned on during a drag applies at once', async () => {
    const { el, props, box, sent } = mountBlock({ w: 100, h: 100 });
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 700, 700);
    await nextTick();
    expect(box().slice(0, 2)).toEqual([700, 700]);
    props.parentLimitation = true;
    await nextTick();
    await nextTick();
    expect(box().slice(0, 2)).toEqual([400, 300]);
    // It is not a movement of the pointer, so there is no second `dragging`.
    expect(sent('dragging')).toHaveLength(1);
    expect(sent('update:x')).toEqual([[700], [400]]);
    props.parentLimitation = false;
    await nextTick();
    pointer(el, 'pointermove', 600, 0);
    await nextTick();
    expect(box().slice(0, 2)).toEqual([600, 0]);
    props.parentLimitation = true;
    await nextTick();
    pointer(el, 'pointerup', 600, 0);
    expect(sent('dragstop').map(([rect]) => rect)).toEqual([rectOf(400, 0, 100, 100)]);
  });

  it('#88 the height does not grow when parentH grows', async () => {
    const { props, box } = mountBlock({ y: 300, w: 100, h: 100, parentW: 500, parentH: 400, parentLimitation: true });
    props.parentH = 900;
    await nextTick();
    expect(box()).toEqual([0, 300, 100, 100]);
  });

  it('parentW and parentH win over the measured size', async () => {
    const { el, box } = mountBlock({ w: 100, h: 100, parentW: 250, parentLimitation: true });
    await drag(el, 999, 999);
    expect(box().slice(0, 2)).toEqual([150, 300]);
  });
});

describe('activity with several blocks', () => {
  function mountTwo() {
    const events: string[] = [];
    const listeners = (name: string) => ({
      onActivated: () => events.push(`${name}+`),
      onDeactivated: () => events.push(`${name}-`),
    });
    const wrapper = mount(
      defineComponent(
        () => () =>
          h('div', { class: 'parent' }, [h(VueDragResize, listeners('a')), h(VueDragResize, { x: 250, ...listeners('b') })]),
      ),
      { attachTo: document.body },
    );
    const [a, b] = wrapper.findAll<HTMLElement>('.vdr').map((block) => block.element) as [HTMLElement, HTMLElement];
    return { a, b, events };
  }

  it.each([77, 81])('#%d a press on another block deactivates this one, exactly once', async () => {
    const { a, b, events } = mountTwo();
    click(a);
    click(b);
    click(document.body);
    await nextTick();
    expect(events).toEqual(['a+', 'a-', 'b+', 'b-']);
  });

  it('#77 a press by touch outside deactivates too', () => {
    const { a, events } = mountTwo();
    click(a);
    pointer(document.body, 'pointerdown', 0, 0, { pointerType: 'touch' });
    expect(events).toEqual(['a+', 'a-']);
  });

  it('#77 a press outside counts even if the page stops the event', () => {
    const { a, events } = mountTwo();
    const button = document.createElement('button');
    button.addEventListener('pointerdown', (event) => event.stopPropagation());
    document.body.append(button);
    click(a);
    click(button);
    expect(events).toEqual(['a+', 'a-']);
    button.remove();
  });

  it('#31 after a press outside the handles are hidden and do not work, then both come back', async () => {
    const { el, handle, sent, isActive } = mountBlock({ isActive: true });
    click(document.body);
    await nextTick();
    expect(isActive()).toBe(false);
    await drag(handle('br'), 50, 50);
    expect(sent('resizing')).toEqual([]);
    click(el);
    await nextTick();
    expect(isActive()).toBe(true);
    await drag(handle('br'), 50, 50);
    expect(sent('resizestop')).toHaveLength(1);
  });

  it('#50 an inactive outer block does not hide the handles of the active inner block', async () => {
    const { el } = mountBlock({ w: 300, h: 300 }, () => h(VueDragResize, { class: 'inner', isActive: true, w: 100, h: 100 }));
    const inner = el.querySelector<HTMLElement>('.inner')!;
    expect(el.classList.contains('inactive')).toBe(true);
    expect(getComputedStyle(el.querySelector(':scope > .vdr-stick')!).display).toBe('none');
    expect(getComputedStyle(inner.querySelector(':scope > .vdr-stick')!).display).not.toBe('none');
  });

  it('nested blocks: only the block closest to the pointer moves', async () => {
    const { el, box, sent, isActive } = mountBlock({ w: 300, h: 300 }, () => h(VueDragResize, { class: 'inner', w: 100, h: 100 }));
    const inner = el.querySelector<HTMLElement>('.inner')!;
    await drag(inner, 20, 20);
    expect(boxOf(inner).slice(0, 2)).toEqual([20, 20]);
    expect(box().slice(0, 2)).toEqual([0, 0]);
    expect(isActive()).toBe(false);
    expect(sent('clicked')).toEqual([]);

    await drag(inner.querySelector('.vdr-stick-br')!, 10, 10);
    expect(boxOf(inner)).toEqual([20, 20, 110, 110]);
    expect(box()).toEqual([0, 0, 300, 300]);
  });
});

describe('geometry', () => {
  it('#123 a block lower than minh does not jump when its width is changed', async () => {
    const { handle, box } = mountBlock({ isActive: true, y: 100, w: 200, h: 30, parentLimitation: true });
    await drag(handle('mr'), 20, 0);
    expect(box()).toEqual([0, 100, 220, 30]);
  });

  it('#61 with aspectRatio the size never becomes negative, even for a block outside the parent', async () => {
    const { handle, box } = mountBlock({ isActive: true, x: -300, y: -150, w: 200, h: 100, aspectRatio: true });
    await drag(handle('mr'), 100, 0);
    expect(box()).toEqual([-300, -175, 300, 150]);
    await drag(handle('br'), -999, -999);
    expect(box().slice(2)).toEqual([100, 50]);
  });

  it('#61 without parentLimitation the edge handles go beyond the parent', async () => {
    const { handle, box } = mountBlock({ isActive: true, x: 0, y: 0, w: 200, h: 100, aspectRatio: true });
    await drag(handle('mr'), 200, 0);
    expect(box()).toEqual([0, -50, 400, 200]);
  });

  it('#35 dragging never changes the size, even against the edges', async () => {
    const { el, box, sent } = mountBlock({ w: 123, h: 77, parentLimitation: true, snapToGrid: true, gridX: 30, gridY: 30 });
    const steps = [
      [900, 900, 377, 323],
      [-55, -900, 327, 0], // the right edge is on the line 450
      [-900, 13, 0, 13], // the bottom edge is on the line 90
      [44, 44, 57, 60], // the right edge is on the line 180
    ] as const;
    for (const [dx, dy, x, y] of steps) {
      await drag(el, dx, dy);
      expect(box()).toEqual([x, y, 123, 77]);
    }
    expect(sent('dragging').map(([rect]) => rect)).toEqual(steps.map(([, , x, y]) => rectOf(x, y, 123, 77)));
    expect([...sent('update:w'), ...sent('update:h')]).toEqual([]);
  });

  it('#69 listeners for movement exist only during a gesture', () => {
    const add = vi.spyOn(document, 'addEventListener');
    const { el } = mountBlock();
    mountBlock();
    mountBlock();
    expect(add.mock.calls.map(([type]) => type)).toEqual(['pointerdown']);
    pointer(el, 'pointerdown', 0, 0);
    expect(add.mock.calls.map(([type]) => type)).toContain('pointermove');
    pointer(el, 'pointermove', 10, 0);
    pointer(el, 'pointerup', 10, 0);
    const signal = (add.mock.calls.find(([type]) => type === 'pointermove')![2] as AddEventListenerOptions).signal;
    expect(signal?.aborted).toBe(true);
    add.mockRestore();
  });

  it('the vertical size of the handles follows parentScaleY', async () => {
    const { handle } = mountBlock({ isActive: true, parentScaleX: 2, parentScaleY: 0.5 });
    expect(handle('tl').style.getPropertyValue('--vdr-scale-x')).toBe('2');
    expect(handle('tl').style.getPropertyValue('--vdr-scale-y')).toBe('0.5');
  });
});

describe("size 'auto'", () => {
  it.each([41, 97, 115, 116])('#%d the block takes the size of its content and follows it', async () => {
    const { el, props, sent } = mountBlock({ w: 'auto', h: 'auto' });
    const style = el.querySelector<HTMLElement>('.content-container')!.style;
    expect([style.width, style.height]).toEqual(['auto', 'auto']);
    await drag(el, 10, 10);
    expect(sent('dragstop')[0]![0]).toEqual(rectOf(10, 10, 120, 40));
    await resizeContent(150, 60);
    await drag(el, 10, 10);
    expect(sent('dragstop')[1]![0]).toEqual(rectOf(20, 20, 150, 60));
    expect(props.w).toBe('auto');
  });

  it('#126 a block with an auto size can be resized and then has a size in pixels', async () => {
    const { handle, box, sent } = mountBlock({ isActive: true, w: 'auto', h: 'auto', minh: 10 });
    await drag(handle('br'), 30, 20);
    expect(box()).toEqual([0, 0, 150, 60]);
    expect(sent('resizestop')[0]![0]).toEqual(rectOf(0, 0, 150, 60));
    await resizeContent(300, 300);
    expect(box()).toEqual([0, 0, 150, 60]);
  });

  it('#126 after the width is dragged, the height still follows the content', async () => {
    const { handle, el, sent } = mountBlock({ isActive: true, w: 'auto', h: 'auto' });
    await drag(handle('mr'), 30, 0);
    const style = el.querySelector<HTMLElement>('.content-container')!.style;
    expect([style.width, style.height]).toEqual(['150px', 'auto']);
    await resizeContent(150, 25);
    await drag(handle('mr'), 10, 0);
    expect(sent('resizestop')[1]![0]).toEqual(rectOf(0, 0, 160, 25));
  });

  it("w can be switched between a number and 'auto'", async () => {
    const { props, el, box, sent } = mountBlock({ w: 'auto', h: 50 });
    props.w = 90;
    await nextTick();
    expect(box()).toEqual([0, 0, 90, 50]);
    props.w = 'auto';
    await nextTick();
    await nextTick();
    await drag(el, 5, 0);
    expect(sent('dragstop')[0]![0]).toEqual(rectOf(5, 0, 120, 50));
  });
});

describe('Vue 3', () => {
  it('#190 renders without warnings or errors in a typed component', () => {
    const errors: unknown[] = [];
    const Page = defineComponent({
      setup() {
        const state = reactive({ x: 5, y: 6 });
        return () => h('div', { class: 'parent' }, h(VueDragResize, state, () => 'text'));
      },
    });
    const wrapper = mount(Page, { attachTo: document.body, global: { config: { errorHandler: (e) => errors.push(e) } } });
    expect(errors).toEqual([]);
    expect(wrapper.find('.vdr > .content-container').text()).toBe('text');
  });
});

it('the pointer is captured only when a drag has started, so that a click reaches the content', () => {
  const { el } = mountBlock();
  pointer(el, 'pointerdown', 0, 0, { pointerId: 7 });
  expect(capture).toEqual([]);
  pointer(el, 'pointermove', 10, 0, { pointerId: 7 });
  expect(capture).toEqual([{ el, id: 7 }]);
});
