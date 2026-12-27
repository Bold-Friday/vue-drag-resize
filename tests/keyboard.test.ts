import { describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { VueDragResize } from '../src';
import { boxOf, drag, GESTURE_EVENTS, key, models, mountBlock, rectOf } from './helpers';

async function mountFocused(props: Record<string, unknown> = {}, slot?: Parameters<typeof mountBlock>[1]) {
  const block = mountBlock({ x: 100, y: 100, w: 100, h: 100, ...props }, slot);
  block.el.focus();
  await nextTick();
  return block;
}

const shift = { shiftKey: true };

describe('moving with arrows (#191, #105)', () => {
  it('focus makes the block active, unless preventActiveBehavior is on', async () => {
    const block = await mountFocused();
    expect(block.isActive()).toBe(true);
    expect(block.sent('activated')).toHaveLength(1);
    const still = await mountFocused({ preventActiveBehavior: true });
    expect(still.isActive()).toBe(false);
    await key(still.el, 'ArrowRight');
    expect(still.box()[0]).toBe(100);
  });

  it('focus on another block takes the activity away', async () => {
    const first = await mountFocused();
    const second = await mountFocused();
    await nextTick();
    expect([first.isActive(), second.isActive()]).toEqual([false, true]);
  });

  it.each([
    ['ArrowRight', [101, 100]],
    ['ArrowLeft', [99, 100]],
    ['ArrowDown', [100, 101]],
    ['ArrowUp', [100, 99]],
  ])('%s moves by one pixel', async (name, expected) => {
    const { el, box } = await mountFocused();
    const event = await key(el, name);
    expect(box()).toEqual([...expected, 100, 100]);
    expect(event.defaultPrevented).toBe(true);
  });

  it('Shift makes the step 10 times longer', async () => {
    const { el, box } = await mountFocused();
    await key(el, 'ArrowRight', shift);
    expect(box()[0]).toBe(110);
  });

  it('on a grid the step is one cell, with Shift ten', async () => {
    const { el, box } = await mountFocused({ snapToGrid: true, gridX: 20, gridY: 30, y: 90 });
    await key(el, 'ArrowRight');
    expect(box()[0]).toBe(120);
    await key(el, 'ArrowDown', shift);
    expect(box()[1]).toBe(390);
  });

  it('sends the same events as the pointer, with the browser event', async () => {
    const { el, sent } = await mountFocused();
    const event = await key(el, 'ArrowRight');
    expect(sent('dragstart')).toEqual([[rectOf(100, 100, 100, 100), event]]);
    expect(sent('dragging')).toEqual([[rectOf(101, 100, 100, 100), event]]);
    expect(sent('dragstop')).toEqual([[rectOf(101, 100, 100, 100), event]]);
    expect(sent('update:x')).toEqual([[101]]);
    expect(sent('update:y')).toEqual([]);
  });

  it('at the edge of the parent nothing moves and nothing is sent', async () => {
    const { el, sent, box } = await mountFocused({ x: 0, parentLimitation: true });
    await key(el, 'ArrowLeft');
    expect(box()[0]).toBe(0);
    for (const name of GESTURE_EVENTS) expect(sent(name), name).toEqual([]);
  });

  it.each([
    [{ isDraggable: false }, 'ArrowRight'],
    [{ axis: 'y' }, 'ArrowRight'],
    [{ axis: 'x' }, 'ArrowUp'],
    [{ axis: 'none' }, 'ArrowUp'],
    [{ keyboard: false }, 'ArrowUp'],
  ])('%o: %s is left to the browser', async (props, name) => {
    const { el, box } = await mountFocused({ isActive: true, ...props });
    const event = await key(el, name);
    expect(event.defaultPrevented).toBe(false);
    expect(box()).toEqual([100, 100, 100, 100]);
  });

  it.each([{ altKey: true }, { ctrlKey: true }, { metaKey: true }])('arrows with %o belong to the browser', async (init) => {
    const { el, box } = await mountFocused();
    const event = await key(el, 'ArrowLeft', init);
    expect(event.defaultPrevented).toBe(false);
    expect(box()[0]).toBe(100);
  });

  it('arrows in a field inside the block do not move it', async () => {
    const { el, box } = await mountFocused({}, () => h('input'));
    const event = await key(el.querySelector('input')!, 'ArrowRight');
    expect(event.defaultPrevented).toBe(false);
    expect(box()[0]).toBe(100);
  });

  it('arrows in a nested block move only the nested block', async () => {
    const { el, box, isActive } = await mountFocused({}, () => h(VueDragResize, { class: 'inner' }));
    const inner = el.querySelector<HTMLElement>('.inner')!;
    inner.focus();
    await nextTick();
    expect(isActive()).toBe(true);
    await key(inner, 'ArrowRight');
    expect(boxOf(inner)[0]).toBe(1);
    expect(box()[0]).toBe(100);
  });
});

describe('resizing with arrows on a handle', () => {
  it('handles of an active block are buttons in the tab order, of an inactive block are not', async () => {
    const { handle, props } = mountBlock();
    expect(handle('br').hasAttribute('tabindex')).toBe(false);
    expect(handle('br').getAttribute('aria-hidden')).toBe('true');
    props.isActive = true;
    await nextTick();
    expect(handle('br').getAttribute('tabindex')).toBe('0');
    expect(handle('br').getAttribute('role')).toBe('button');
    expect(handle('br').getAttribute('aria-label')).toBe('Resize from bottom right');
    expect(handle('br').hasAttribute('aria-hidden')).toBe(false);
    props.keyboard = false;
    await nextTick();
    expect(handle('br').hasAttribute('tabindex')).toBe(false);
  });

  it.each([
    ['br', 'ArrowRight', [100, 100, 101, 100]],
    ['br', 'ArrowUp', [100, 100, 100, 99]],
    ['tl', 'ArrowLeft', [99, 100, 101, 100]],
    ['tl', 'ArrowDown', [100, 101, 100, 99]],
    ['mr', 'ArrowLeft', [100, 100, 99, 100]],
    ['tm', 'ArrowUp', [100, 99, 100, 101]],
  ])('handle %s, %s', async (name, arrow, expected) => {
    const { handle, box, sent } = await mountFocused();
    const event = await key(handle(name), arrow);
    expect(box()).toEqual(expected);
    expect(sent('resizestart')).toHaveLength(1);
    expect(sent('resizing')).toHaveLength(1);
    expect(sent('resizestop')[0]![1]).toBe(event);
    expect(sent('dragging')).toEqual([]);
  });

  it('Shift makes the step 10 times longer', async () => {
    const { handle, box } = await mountFocused();
    await key(handle('br'), 'ArrowRight', shift);
    expect(box()[2]).toBe(110);
  });

  it('an edge handle ignores the arrows along the edge', async () => {
    const { handle, box } = await mountFocused();
    const event = await key(handle('mr'), 'ArrowDown');
    expect(event.defaultPrevented).toBe(false);
    expect(box()).toEqual([100, 100, 100, 100]);
  });

  it('Enter and Space on a handle change nothing', async () => {
    const { handle, box, sent } = await mountFocused();
    for (const name of ['Enter', ' ']) await key(handle('br'), name);
    expect(box()).toEqual([100, 100, 100, 100]);
    for (const name of GESTURE_EVENTS) expect(sent(name), name).toEqual([]);
  });

  it('respects the minimum, the maximum and the parent', async () => {
    const { handle, box, props } = await mountFocused({ minw: 95, maxh: 105 });
    await key(handle('br'), 'ArrowLeft', shift);
    await key(handle('br'), 'ArrowDown', shift);
    expect(box().slice(2)).toEqual([95, 105]);
    Object.assign(props, { parentLimitation: true, parentW: 200 });
    await nextTick();
    await key(handle('mr'), 'ArrowRight', shift);
    expect(box()[2]).toBe(100);
  });

  it('keeps the ratio, and the pressed direction leads', async () => {
    const { handle, box } = await mountFocused({ w: 200, h: 100, aspectRatio: true });
    await key(handle('br'), 'ArrowRight', shift);
    expect(box()).toEqual([100, 100, 210, 105]);
    await key(handle('tl'), 'ArrowUp', shift);
    expect(box().map(Math.round)).toEqual([80, 90, 230, 115]);
  });

  it('on a grid changes only the edge of the pressed direction', async () => {
    const { handle, box } = await mountFocused({ x: 100, y: 103, h: 77, snapToGrid: true, gridX: 50, gridY: 50 });
    await key(handle('br'), 'ArrowRight');
    expect(box()).toEqual([100, 103, 150, 77]);
  });

  it('does nothing when isResizable is off', async () => {
    const { handle, box } = await mountFocused({ isResizable: false });
    await key(handle('br'), 'ArrowRight');
    expect(box()[2]).toBe(100);
  });
});

describe('Escape after changes from the keyboard', () => {
  it('returns the block and v-model to the state at the moment of focus', async () => {
    const { el, handle, props, box, sent } = mountBlock({ x: 100, y: 100, w: 100, h: 100 });
    models(props, 'x', 'y', 'w', 'h');
    await nextTick();
    el.focus();
    await nextTick();
    await key(el, 'ArrowRight');
    await key(el, 'ArrowDown', shift);
    await key(handle('br'), 'ArrowRight', shift);
    expect(box()).toEqual([101, 110, 110, 100]);
    const event = await key(el, 'Escape');
    expect(event.defaultPrevented).toBe(true);
    expect(box()).toEqual([100, 100, 100, 100]);
    expect(props).toMatchObject({ x: 100, y: 100, w: 100, h: 100 });
    expect(sent('resizestop').at(-1)![0]).toEqual(rectOf(100, 100, 100, 100));
  });

  it('works on a handle too: moving focus inside the block does not count as a new visit', async () => {
    const { el, handle, box } = await mountFocused();
    await key(el, 'ArrowRight');
    handle('br').focus();
    await key(handle('br'), 'ArrowRight');
    await key(handle('br'), 'Escape');
    expect(box()).toEqual([100, 100, 100, 100]);
  });

  it('returns to the end of the last pointer gesture if it was later than focus', async () => {
    const { el, box } = await mountFocused();
    await key(el, 'ArrowRight');
    await drag(el, 49, 0);
    await key(el, 'ArrowRight');
    await key(el, 'Escape');
    expect(box()[0]).toBe(150);
  });

  it('without changes belongs to the page', async () => {
    const { el, sent } = await mountFocused();
    expect((await key(el, 'Escape')).defaultPrevented).toBe(false);
    expect(sent('dragstop')).toEqual([]);
  });

  it("returns an auto size to 'auto'", async () => {
    const { el, handle } = await mountFocused({ w: 'auto', h: 'auto' });
    await key(handle('mr'), 'ArrowRight');
    const style = el.querySelector<HTMLElement>('.content-container')!.style;
    expect(style.width).toBe('121px');
    await key(el, 'Escape');
    expect([style.width, style.height]).toEqual(['auto', 'auto']);
  });
});

describe('screen readers', () => {
  it('describes the block', async () => {
    const { el, props } = mountBlock({ 'aria-label': 'Logo' });
    expect(el.getAttribute('role')).toBe('group');
    expect(el.getAttribute('aria-roledescription')).toBe('draggable resizable item');
    expect(el.getAttribute('aria-label')).toBe('Logo');
    expect(el.getAttribute('tabindex')).toBe('0');
    expect(el.getAttribute('aria-keyshortcuts')).toContain('Shift+ArrowLeft');
    props.axis = 'y';
    await nextTick();
    expect(el.getAttribute('aria-keyshortcuts')).toBe('ArrowUp ArrowDown Shift+ArrowUp Shift+ArrowDown Escape');
    props.keyboard = false;
    await nextTick();
    expect(el.hasAttribute('tabindex')).toBe(false);
    expect(el.hasAttribute('aria-keyshortcuts')).toBe(false);
  });

  it('announces the result once, 300 ms after the last key', async () => {
    const { el, props } = await mountFocused();
    const live = () => el.querySelector('[aria-live="polite"]')!.textContent;
    vi.useFakeTimers();
    await key(el, 'ArrowRight');
    vi.advanceTimersByTime(200);
    await key(el, 'ArrowRight');
    vi.advanceTimersByTime(299);
    await nextTick();
    expect(live()).toBe('');
    vi.advanceTimersByTime(1);
    await nextTick();
    expect(live()).toBe('x 102, y 100, width 100, height 100');
    props.ariaValueText = (rect: { left: number }) => `left ${rect.left}`;
    await nextTick();
    await key(el, 'ArrowRight');
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    await nextTick();
    expect(live()).toBe('left 103');
  });
});
