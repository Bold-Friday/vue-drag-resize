import { describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import VueDragResizeDefault, { VueDragResize } from '../src';
import { ensureStyles } from '../src/styles';
import { click, drag, key, models, mountBlock, pointer, pointerClick, rectOf } from './helpers';

describe('compatibility with 1.x and 2.x', () => {
  it('the default export is the component', () => expect(VueDragResizeDefault).toBe(VueDragResize));

  it('keeps the names and the default values of the props', () => {
    const { block } = mountBlock();
    expect(block.props()).toMatchObject({
      isActive: false,
      preventActiveBehavior: false,
      isDraggable: true,
      isResizable: true,
      aspectRatio: false,
      parentLimitation: false,
      snapToGrid: false,
      gridX: 50,
      gridY: 50,
      parentW: 0,
      parentH: 0,
      parentScaleX: 1,
      parentScaleY: 1,
      w: 200,
      h: 200,
      minw: 50,
      minh: 50,
      x: 0,
      y: 0,
      z: 'auto',
      stickSize: 8,
      sticks: ['tl', 'tm', 'tr', 'mr', 'br', 'bm', 'bl', 'ml'],
      axis: 'both',
      dragHandle: undefined,
      dragCancel: undefined,
      contentClass: '',
    });
  });

  it('keeps the markup and the class names, and adds the new ones', async () => {
    const { el, props } = mountBlock({ isActive: true, contentClass: 'card', z: 7, sticks: ['tl', 'mr'] }, () => h('b'));
    expect([...el.classList]).toEqual(['vdr', 'active', 'vdr--active', 'card']);
    expect(el.style.zIndex).toBe('7');
    expect([...el.children].map((child) => child.className)).toEqual([
      'content-container vdr-content',
      'vdr-stick vdr-handle vdr-stick-tl vdr-handle-tl',
      'vdr-stick vdr-handle vdr-stick-mr vdr-handle-mr',
      'vdr-live',
    ]);
    expect(el.querySelector('.content-container > b')).not.toBeNull();
    Object.assign(props, { isActive: false, isResizable: false });
    await nextTick();
    expect([...el.classList]).toEqual(['vdr', 'inactive', 'card']);
    expect([...el.querySelector('.vdr-stick')!.classList]).toContain('not-resizable');
  });

  it('sends the same events in the same order: press, activity, movement, end', async () => {
    const log: string[] = [];
    const names = ['Clicked', 'Activated', 'Dragstart', 'Dragging', 'Dragstop', 'Resizestart', 'Resizing', 'Resizestop'];
    const { el, handle } = mountBlock(Object.fromEntries(names.map((name) => [`on${name}`, () => log.push(name)])));
    await drag(el, 10, 10);
    await drag(handle('br'), 10, 10);
    expect(log).toEqual(['Activated', 'Clicked', 'Dragstart', 'Dragging', 'Dragstop', 'Resizestart', 'Resizing', 'Resizestop']);
  });

  it('events of a gesture carry whole pixels and the browser event', () => {
    const { el, sent } = mountBlock({ x: 5, y: 5, w: 100, h: 50, parentScaleX: 3, parentScaleY: 3 });
    pointer(el, 'pointerdown', 0, 0);
    const move = pointer(el, 'pointermove', 10, 20);
    const up = pointer(el, 'pointerup', 10, 20);
    expect(sent('dragstart')).toEqual([[rectOf(5, 5, 100, 50), move]]);
    expect(sent('dragging')).toEqual([[rectOf(8, 12, 100, 50), move]]);
    expect(sent('dragstop')).toEqual([[rectOf(8, 12, 100, 50), up]]);
  });

  it('`activated` is sent on mount if the block is active, and follows isActive', async () => {
    const { props, sent } = mountBlock({ isActive: true });
    expect(sent('activated')).toEqual([[]]);
    props.isActive = false;
    await nextTick();
    expect(sent('deactivated')).toEqual([[]]);
    expect(sent('update:isActive')).toEqual([]);
  });

  it('preventActiveBehavior: only isActive decides', async () => {
    const { el, props, isActive, box, sent } = mountBlock({ preventActiveBehavior: true });
    await drag(el, 50, 50);
    expect(isActive()).toBe(false);
    expect(box().slice(0, 2)).toEqual([0, 0]);
    expect(sent('clicked')).toHaveLength(1);
    props.isActive = true;
    await nextTick();
    click(document.body);
    await nextTick();
    expect(isActive()).toBe(true);
    await drag(el, 50, 50);
    expect(box().slice(0, 2)).toEqual([50, 50]);
  });

  it('another button activates the block but does not click or drag', async () => {
    const { el, sent, isActive } = mountBlock();
    await drag(el, 50, 50, { button: 2, buttons: 2 });
    expect(isActive()).toBe(true);
    expect(sent('clicked')).toEqual([]);
    expect(sent('dragstart')).toEqual([]);
  });

  it.each([
    ['x', [40, 0]],
    ['y', [0, 30]],
    ['none', [0, 0]],
  ])('axis %s', async (axis, expected) => {
    const { el, box } = mountBlock({ axis });
    await drag(el, 40, 30);
    expect(box().slice(0, 2)).toEqual(expected);
  });

  it('takes the scale of the parent into account', async () => {
    const { el, handle, box } = mountBlock({ parentScaleX: 2, parentScaleY: 0.5 });
    await drag(el, 40, 30);
    expect(box().slice(0, 2)).toEqual([20, 60]);
    await drag(handle('br'), 40, 30);
    expect(box().slice(2)).toEqual([220, 260]);
  });

  it('snapToGrid snaps moving and resizing', async () => {
    const { el, handle, box } = mountBlock({ w: 100, h: 100, snapToGrid: true, gridX: 40, gridY: 25 });
    await drag(el, 47, 40);
    expect(box().slice(0, 2)).toEqual([40, 50]);
    await drag(handle('br'), 30, 30);
    expect(box()).toEqual([40, 50, 120, 125]);
  });

  it('stickSize changes the size of the handles only when it differs from the default', async () => {
    const { handle, props } = mountBlock();
    expect(handle('tl').style.getPropertyValue('--vdr-handle-size')).toBe('');
    props.stickSize = 14;
    await nextTick();
    expect(handle('tl').style.getPropertyValue('--vdr-handle-size')).toBe('14px');
  });
});

describe('v-model', () => {
  it('a gesture updates only the sides that have changed (#36, #164)', async () => {
    const { el, handle, props, sent } = mountBlock({ x: 0, y: 0, w: 100, h: 100 });
    models(props, 'x', 'y', 'w', 'h');
    await nextTick();
    await drag(el, 10, 20);
    expect(props).toMatchObject({ x: 10, y: 20, w: 100, h: 100 });
    expect(sent('update:w')).toEqual([]);
    await drag(handle('br'), 5, 6);
    expect(props).toMatchObject({ x: 10, y: 20, w: 105, h: 106 });
    expect(sent('update:x')).toEqual([[10]]);
  });

  it('10 by a gesture, then 20 and again 10 from code: the block returns to 10', async () => {
    const { el, props, box } = mountBlock({ x: 0 });
    models(props, 'x');
    await nextTick();
    await drag(el, 10, 0);
    expect(props.x).toBe(10);
    props.x = 20;
    await nextTick();
    expect(box()[0]).toBe(20);
    props.x = 10;
    await nextTick();
    expect(box()[0]).toBe(10);
  });

  it('the same without v-model', async () => {
    const { el, props, box } = mountBlock({ x: 0 });
    await drag(el, 10, 0);
    for (const x of [20, 10]) {
      props.x = x;
      await nextTick();
      expect(box()[0]).toBe(x);
    }
  });

  it('10.4 inside, 10 sent, 10 returned: the block does not twitch', async () => {
    const { el, props, box } = mountBlock({ x: 0, parentScaleX: 2.5 });
    models(props, 'x');
    await nextTick();
    await drag(el, 26, 0);
    expect(props.x).toBe(10);
    expect(box()[0]).toBeCloseTo(10.4, 5);
  });

  it('values given by the page during a gesture apply at once and stay after a release without a movement', async () => {
    const { el, props, box } = mountBlock({ x: 0, y: 0 });
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 50, 60);
    Object.assign(props, { x: 300, y: 310, w: 320, h: 330 });
    await nextTick();
    expect(box()).toEqual([300, 310, 320, 330]);
    pointer(el, 'pointerup', 50, 60);
    await nextTick();
    await nextTick();
    expect(box()).toEqual([300, 310, 320, 330]);
  });

  it('is corrected when the block is brought inside the parent', async () => {
    const { props, sent } = mountBlock({ x: 450, y: 0, w: 100, h: 100, parentLimitation: true, 'onUpdate:x': () => {} });
    expect(sent('update:x')).toEqual([[400]]);
    props.x = 700;
    await nextTick();
    expect(sent('update:x')).toEqual([[400], [400]]);
  });

  it('the page may limit the block by its own rule (#99)', async () => {
    const { el, props, box } = mountBlock({ y: 50 });
    props['onUpdate:y'] = (y: number) => (props.y = Math.max(50, y));
    await nextTick();
    await drag(el, 0, -40);
    expect(props.y).toBe(50);
    expect(box()[1]).toBe(50);
  });

  it('a limit of the page works during a drag too, and the block follows the pointer again after it', async () => {
    const { el, props, box } = mountBlock({ x: 0 });
    props['onUpdate:x'] = (x: number) => (props.x = Math.min(100, x));
    await nextTick();
    pointer(el, 'pointerdown', 0, 0);
    for (const [x, shown] of [[80, 80], [150, 100], [160, 100], [50, 50]] as const) {
      pointer(el, 'pointermove', x, 0);
      await nextTick();
      await nextTick();
      expect(box()[0]).toBe(shown);
    }
    pointer(el, 'pointerup', 50, 0);
    await nextTick();
    await nextTick();
    expect([box()[0], props.x]).toEqual([50, 50]);
  });

  it('a gesture does not touch or send the sides that it does not own', async () => {
    const { el, vm, props, box, sent } = mountBlock({ axis: 'x', y: 10 });
    models(props, 'x', 'y');
    await nextTick();
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 20, 0);
    props.y = 70;
    await nextTick();
    pointer(el, 'pointermove', 40, 0);
    expect(sent('dragging').at(-1)![0]).toEqual(rectOf(40, 70, 200, 200));
    vm.cancel();
    await nextTick();
    expect(box().slice(0, 2)).toEqual([0, 70]);
    expect(sent('update:y')).toEqual([]);
  });

  it('an owner that refuses every value does not start a loop', async () => {
    const { el, box, sent } = mountBlock({ x: 450, w: 100, parentLimitation: true, 'onUpdate:x': () => {} });
    for (let i = 0; i < 10; i++) await nextTick();
    expect(sent('update:x')).toEqual([[400]]);
    await drag(el, -100, 0);
    for (let i = 0; i < 10; i++) await nextTick();
    // The last 400: the owner keeps 450, and this is brought inside the parent again.
    expect(sent('update:x')).toEqual([[400], [300], [400]]);
    expect(box()[0]).toBe(400);
  });

  it('the page may undo a drag in dragstop (#49)', async () => {
    const { el, props, box } = mountBlock({ x: 10 });
    models(props, 'x');
    props.onDragstop = () => (props.x = 10);
    await nextTick();
    await drag(el, 100, 0);
    expect(box()[0]).toBe(10);
  });

  it('without v-model the block stays where the user has put it', async () => {
    const { el, props, box } = mountBlock({ x: 10 });
    await drag(el, 100, 0);
    props.z = 5; // an unrelated update
    await nextTick();
    expect(box()[0]).toBe(110);
  });

  it('isActive', async () => {
    const { el, props } = mountBlock({ isActive: false });
    models(props, 'isActive');
    await nextTick();
    click(el);
    expect(props.isActive).toBe(true);
    await nextTick();
    click(document.body);
    expect(props.isActive).toBe(false);
  });
});

describe('new props and methods', () => {
  it('maxw and maxh limit the size (#169)', async () => {
    const { handle, box } = mountBlock({ isActive: true, maxw: 250, maxh: 220 });
    await drag(handle('br'), 500, 500);
    expect(box().slice(2)).toEqual([250, 220]);
  });

  it('gridX = 0 turns the grid off along x only', async () => {
    const { el, handle, box } = mountBlock({ w: 100, h: 100, snapToGrid: true, gridX: 0, gridY: 20 });
    await drag(el, 13, 13);
    expect(box()).toEqual([13, 20, 100, 100]);
    await drag(handle('br'), 7, 7);
    expect(box()).toEqual([13, 20, 107, 100]);
    await key(el, 'ArrowRight');
    await key(el, 'ArrowDown');
    expect(box()).toEqual([14, 40, 107, 100]);
    await key(handle('br'), 'ArrowRight');
    await key(handle('br'), 'ArrowDown');
    expect(box()).toEqual([14, 40, 108, 120]);
  });

  it('moveTo and resizeTo change the block, tell v-model and send no gesture events', async () => {
    const { vm, box, sent } = mountBlock({ parentLimitation: true, w: 100, h: 100 });
    vm.moveTo(30, 40);
    vm.resizeTo(150, 160);
    await nextTick();
    expect(box()).toEqual([30, 40, 150, 160]);
    vm.moveTo(9999, 0);
    await nextTick();
    expect(box()[0]).toBe(350);
    expect(sent('update:x')).toEqual([[30], [350]]);
    expect(sent('update:w')).toEqual([[150]]);
    expect(sent('dragging')).toEqual([]);
    expect(sent('resizestop')).toEqual([]);
  });

  it('cancel() in the middle of a drag returns the block and ends the gesture (#98)', async () => {
    const { el, vm, props, box, sent } = mountBlock({ x: 10, y: 10 });
    models(props, 'x', 'y');
    props.onDragging = (rect: { left: number }) => rect.left > 100 && vm.cancel();
    await nextTick();
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 50, 50);
    pointer(el, 'pointermove', 150, 50);
    pointer(el, 'pointermove', 30, 30);
    await nextTick();
    expect(box().slice(0, 2)).toEqual([10, 10]);
    expect(props).toMatchObject({ x: 10, y: 10 });
    expect(sent('dragstop')).toEqual([[rectOf(10, 10, 200, 200), undefined]]);
  });

  it('Escape cancels a pointer gesture, returns v-model and swallows the click', async () => {
    const { el, handle, props, box, sent } = mountBlock({ isActive: true, x: 10, y: 10, w: 100, h: 100 }, () => h('button'));
    models(props, 'x', 'y', 'w', 'h');
    await nextTick();
    pointer(handle('tl'), 'pointerdown', 0, 0);
    pointer(handle('tl'), 'pointermove', -5, -5);
    await nextTick();
    expect(props).toMatchObject({ x: 5, y: 5, w: 105, h: 105 });
    const event = await key(document.body, 'Escape');
    expect(event.defaultPrevented).toBe(true);
    expect(box()).toEqual([10, 10, 100, 100]);
    expect(props).toMatchObject({ x: 10, y: 10, w: 100, h: 100 });
    expect(sent('resizestop')).toHaveLength(1);
    const onClick = vi.fn();
    el.querySelector('button')!.addEventListener('click', onClick);
    pointer(document.body, 'pointerup', -5, -5);
    pointerClick(el.querySelector('button')!);
    expect(onClick).not.toHaveBeenCalled();
    expect(sent('resizestop')).toHaveLength(1);
  });

  it('the click after a drag is swallowed around the block too, but not after the pointer is pressed again', async () => {
    const { el, vm, wrapper } = mountBlock();
    const parent = wrapper.get('.parent').element;
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 30, 0);
    pointer(document.body, 'pointerup', 30, 0);
    expect(pointerClick(parent, { pointerId: 5 })).toBe(true); // of another pointer
    expect(pointerClick(parent)).toBe(false);

    await new Promise((resolve) => setTimeout(resolve));
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 30, 0);
    vm.cancel(); // and the release is lost
    pointer(parent, 'pointerdown', 0, 0);
    pointer(parent, 'pointerup', 0, 0);
    expect(pointerClick(parent)).toBe(true);
  });

  it('classes show the current gesture', async () => {
    const { el, handle } = mountBlock({ isActive: true });
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 9, 0);
    await nextTick();
    expect(el.classList.contains('vdr--dragging')).toBe(true);
    pointer(el, 'pointerup', 9, 0);
    pointer(handle('br'), 'pointerdown', 0, 0);
    pointer(handle('br'), 'pointermove', 9, 0);
    await nextTick();
    expect(el.classList.contains('vdr--dragging')).toBe(false);
    expect(el.classList.contains('vdr--resizing')).toBe(true);
  });
});

describe('pointer', () => {
  it('a second finger does not disturb the gesture', async () => {
    const { el, box, sent } = mountBlock();
    pointer(el, 'pointerdown', 0, 0, { pointerId: 1 });
    pointer(el, 'pointermove', 20, 0, { pointerId: 1 });
    pointer(el, 'pointerdown', 500, 500, { pointerId: 2 });
    pointer(el, 'pointermove', 900, 900, { pointerId: 2 });
    pointer(el, 'pointerup', 900, 900, { pointerId: 2 });
    await nextTick();
    expect(box().slice(0, 2)).toEqual([20, 0]);
    expect(sent('dragstop')).toEqual([]);
  });

  it('pointercancel ends the gesture where the block is', async () => {
    const { el, box, sent } = mountBlock();
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 20, 0);
    pointer(el, 'pointercancel', 0, 0);
    await nextTick();
    expect(box()[0]).toBe(20);
    expect(sent('dragstop')).toHaveLength(1);
  });

  it('a release that the page did not see ends the gesture on the next movement', async () => {
    const { el, box, sent } = mountBlock();
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 20, 0);
    pointer(el, 'pointermove', 300, 0, { buttons: 0 });
    await nextTick();
    expect(box()[0]).toBe(20);
    expect(sent('dragstop')).toHaveLength(1);
  });

  it('removing the block during a gesture leaves nothing behind', () => {
    const { el, wrapper } = mountBlock();
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 20, 0);
    wrapper.unmount();
    expect(document.documentElement.style.getPropertyValue('user-select')).toBe('');
    expect(() => pointer(document.body, 'pointermove', 40, 0)).not.toThrow();
  });

  it("the browser's own dragging of links and images is off, but not in fields or in a fixed block", async () => {
    const { el, props } = mountBlock({}, () => [h('img'), h('input')]);
    const native = (selector: string) =>
      el.querySelector(selector)!.dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }));
    expect(native('img')).toBe(false);
    expect(native('input')).toBe(true);
    props.isDraggable = false;
    await nextTick();
    expect(native('img')).toBe(true);
  });
});

describe('touch', () => {
  const bar = () => [h('div', { class: 'bar' })];

  it.each([
    [{}, 'none'],
    [{ axis: 'x' }, 'pan-y'],
    [{ axis: 'y' }, 'pan-x'],
    [{ axis: 'none' }, ''],
    [{ isDraggable: false }, ''],
    [{ dragHandle: '.bar' }, ''],
  ])('%o: touch-action of the body is "%s", of the handles always "none"', (props, expected) => {
    const { el, handle } = mountBlock(props, bar);
    expect(el.style.touchAction).toBe(expected);
    expect(handle('br').style.touchAction).toBe('none');
  });

  it('with dragHandle the matching elements get it, including those that appear later', async () => {
    const { el, props } = mountBlock({ dragHandle: '.bar' }, bar);
    const first = el.querySelector<HTMLElement>('.bar')!;
    expect(first.style.touchAction).toBe('none');
    const later = document.createElement('div');
    later.className = 'bar';
    el.querySelector('.content-container')!.append(later);
    await new Promise((resolve) => setTimeout(resolve));
    expect(later.style.touchAction).toBe('none');
    props.dragHandle = undefined;
    await nextTick();
    expect(first.style.touchAction).toBe('');
  });

  it('press areas of a 50 x 50 block are limited by the distance between the handles', async () => {
    const { handle, props } = mountBlock({ w: 50, h: 50 });
    const gap = (name: string) => ['x', 'y'].map((axis) => handle(name).style.getPropertyValue(`--vdr-gap-${axis}`));
    expect(gap('tl')).toEqual(['25px', '25px']);
    props.sticks = ['tl', 'br'];
    await nextTick();
    expect(gap('tl')).toEqual(['50px', '50px']);
  });
});

describe('the press that selects a block', () => {
  const setup = (props: Record<string, unknown> = {}) => {
    const mounted = mountBlock(props);
    /** Whether a press goes through the handles. `tests/browser` checks where the click then lands. */
    const isOpen = async () => {
      await nextTick();
      return mounted.handle('tl').style.pointerEvents === 'none';
    };
    return { ...mounted, isOpen };
  };
  const touch = { pointerType: 'touch' };

  it('goes through the handles until its click', async () => {
    const { el, isActive, isOpen } = setup();
    expect(await isOpen()).toBe(false);
    pointer(el, 'pointerdown', 5, 5, touch);
    expect(await isOpen()).toBe(true);
    expect(isActive()).toBe(true);
    pointer(el, 'pointerup', 5, 5, touch);
    expect(await isOpen()).toBe(true);
    pointerClick(el, touch);
    expect(await isOpen()).toBe(false);
    // The block is selected now: the next press does not change the handles.
    pointer(el, 'pointerdown', 5, 5, touch);
    expect(await isOpen()).toBe(false);
  });

  it('does the same when the owner selects the block in `clicked`', async () => {
    const { el, props, isActive, isOpen } = setup({ preventActiveBehavior: true });
    props.onClicked = () => (props.isActive = true);
    await nextTick();
    pointer(el, 'pointerdown', 5, 5);
    expect(await isOpen()).toBe(true);
    expect(isActive()).toBe(true);
  });

  it('gives the handles back without a click: after a while, a cancel, a drag, or a lost release', async () => {
    const press = (init = {}) => {
      const mounted = setup();
      pointer(mounted.el, 'pointerdown', 5, 5, init);
      return mounted;
    };
    vi.useFakeTimers();
    try {
      const long = press(touch);
      pointer(long.el, 'pointerup', 5, 5, touch);
      vi.advanceTimersByTime(399);
      expect(await long.isOpen()).toBe(true);
      vi.advanceTimersByTime(1);
      expect(await long.isOpen()).toBe(false);

      const cancelled = press(touch);
      pointer(cancelled.el, 'pointercancel', 5, 5, touch);
      expect(await cancelled.isOpen()).toBe(false);

      const dragged = press(touch);
      pointer(dragged.el, 'pointermove', 50, 5, touch);
      pointer(dragged.el, 'pointerup', 50, 5, touch);
      vi.advanceTimersByTime(0);
      expect(await dragged.isOpen()).toBe(false);

      const lost = press();
      pointer(document, 'pointermove', 6, 6, { buttons: 0 });
      expect(await lost.isOpen()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('default styles', () => {
  const page = () => document.implementation.createHTMLDocument();

  it('are added to the start of <head> once', () => {
    mountBlock();
    mountBlock();
    expect(document.querySelectorAll('style[data-vdr]')).toHaveLength(1);

    const doc = page();
    doc.head.innerHTML = '<style>.vdr { color: red }</style>';
    ensureStyles(doc);
    ensureStyles(doc);
    expect(doc.head.children).toHaveLength(2);
    expect(doc.head.firstElementChild!.hasAttribute('data-vdr')).toBe(true);
    expect(doc.head.firstElementChild!.textContent).toContain('.vdr');
  });

  it('are not added when the page has set --vdr-css', () => {
    const doc = page();
    const getComputedStyle = () => ({ getPropertyValue: (name: string) => (name === '--vdr-css' ? ' 1' : '') });
    Object.defineProperty(doc, 'defaultView', { value: { getComputedStyle } });
    ensureStyles(doc);
    expect(doc.querySelector('style')).toBeNull();
  });

  it('do not break the page if inline styles are forbidden', () => {
    const doc = page();
    doc.head.prepend = () => {
      throw new Error('forbidden');
    };
    expect(() => ensureStyles(doc)).not.toThrow();
  });
});
