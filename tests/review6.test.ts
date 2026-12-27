/**
 * Mistakes that were found in the sixth review of the code before the stable 3.0. W01-W05 are their numbers in that review.
 *
 * W03 is not changed: the limit of two measurements stays, and its test describes it.
 */
import { describe, expect, it, vi } from 'vitest';
import { h, nextTick, ref } from 'vue';
import { drag, layout, models, mountBlock, pointer, resizeContent, resizeParent } from './helpers';
import type { DragResizeRect } from '../src';

async function drain() {
  for (let i = 0; i < 20; i++) await nextTick();
}

function press(el: Element, key = 'ArrowRight') {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

describe('blocks with an `auto` size', () => {
  it('W01: a return to `auto` does not move a block at the right edge by its old width', async () => {
    layout.content.w = 200;
    const b = mountBlock({ x: 0, w: 'auto', parentLimitation: true });
    models(b.props, 'x', 'w');
    await drain();
    Object.assign(b.props, { x: 400, w: 100 });
    await drain();
    await resizeContent(100, 40);
    expect(b.box()[0]).toBe(400);
    b.props.w = 'auto';
    await drain();
    await resizeContent(100, 40);
    await drain();
    const content = b.el.querySelector<HTMLElement>('.vdr-content')!;
    expect([b.props.x, b.box()[0], content.offsetWidth]).toEqual([400, 400, 100]);
  });

  it('W01: a shorter text and a new position in one update fit at the edge', async () => {
    const text = ref('a long text');
    layout.content.w = 200;
    const b = mountBlock({ x: 0, w: 'auto', parentLimitation: true }, () => h('span', text.value));
    models(b.props, 'x');
    await drain();
    text.value = 'short';
    b.props.x = 400;
    await nextTick();
    await resizeContent(100, 40);
    await drain();
    expect([b.box()[0], b.props.x]).toEqual([400, 400]);
  });

  /** The content takes 10 pixels for a letter, as soon as the page has the text. Nothing tells the block about it. */
  async function mountText(props: Record<string, unknown>, text: () => string, model: boolean) {
    const b = mountBlock({ parentLimitation: true, ...props }, () => h('span', { class: 'value' }, text()));
    const content = b.el.querySelector<HTMLElement>('.vdr-content')!;
    const get = () => content.querySelector('.value')!.textContent!.length * 10;
    Object.defineProperties(content, { offsetWidth: { configurable: true, get }, offsetHeight: { configurable: true, get } });
    if (model) models(b.props, 'x', 'y');
    await drain();
    await resizeContent(0, 0);
    await drain();
    return b;
  }
  const LONG = 'x'.repeat(20);
  const SHORT = 'x'.repeat(10);

  // The parent is 500 × 400. The last place for the short text is 400 × 300, for the long one 300 × 200.
  for (const [side, size, place, last] of [['x', 'w', 400, 300], ['y', 'h', 300, 200]] as const) {
    for (const model of [true, false]) {
      const how = `${side}, ${model ? 'v-model' : 'plain props'}`;
      const at = (b: ReturnType<typeof mountBlock>) => b.box()[side === 'x' ? 0 : 1];

      it(`W01: a shorter text and a new place from a prop, ${how}`, async () => {
        const text = ref(LONG);
        const b = await mountText({ [side]: 0, [size]: 'auto' }, () => text.value, model);
        text.value = SHORT;
        b.props[side] = place;
        await drain();
        expect([at(b), b.sent(`update:${side}`)]).toEqual([place, []]);
      });

      it(`W01: moveTo() and a shorter text, in any order, ${how}`, async () => {
        for (const isTextFirst of [true, false]) {
          const text = ref(LONG);
          const b = await mountText({ [side]: 0, [size]: 'auto' }, () => text.value, model);
          if (isTextFirst) text.value = SHORT;
          b.vm.moveTo(side === 'x' ? place : 0, side === 'y' ? place : 0);
          if (!isTextFirst) text.value = SHORT;
          await drain();
          expect([at(b), b.sent(`update:${side}`)]).toEqual([place, [[place]]]);
        }
      });

      it(`W01: a longer text and a new place give one correction, ${how}`, async () => {
        const text = ref(SHORT);
        const b = await mountText({ [side]: 0, [size]: 'auto' }, () => text.value, model);
        text.value = LONG;
        b.props[side] = place + 50;
        await drain();
        expect([at(b), b.sent(`update:${side}`)]).toEqual([last, [[last]]]);
      });
    }
  }

  it('W01: a shorter text together with other limits', async () => {
    const text = ref(LONG);
    const b = await mountText({ x: 450, w: 'auto', parentW: 500 }, () => text.value, true);
    expect(b.props.x).toBe(300);
    text.value = SHORT;
    b.props.parentW = 520;
    await drain();
    expect([b.box()[0], b.props.x]).toEqual([420, 420]);

    const free = await mountText({ x: 400, w: 'auto', parentLimitation: false }, () => text.value, true);
    text.value = 'x';
    await drain();
    text.value = SHORT;
    free.props.parentLimitation = true;
    await drain();
    expect([free.box()[0], free.sent('update:x')]).toEqual([400, []]);
  });

  it('W01: after a new place the block still follows a parent that gets smaller and larger', async () => {
    const text = ref(LONG);
    const b = await mountText({ x: 0, w: 'auto' }, () => text.value, true);
    text.value = SHORT;
    b.props.x = 400;
    await drain();
    await resizeParent(420, 400);
    await drain();
    expect([b.box()[0], b.props.x]).toEqual([320, 320]);
    await resizeParent(500, 400);
    await drain();
    expect([b.box()[0], b.props.x]).toEqual([400, 400]);
  });

  it('W01: a text that shows x goes back once after a new x from code', async () => {
    const shown = ref(99);
    const b = await mountText({ x: 99, w: 'auto', parentW: 120 }, () => String(shown.value), false);
    b.props['onUpdate:x'] = (x: number) => (b.props.x = shown.value = x);
    await drain();
    const before = b.sent('update:x').length;
    b.props.x = shown.value = 100;
    await drain();
    for (let i = 0; i < 5; i++) await resizeContent(0, 0);
    await drain();
    expect([b.box()[0], b.sent('update:x').slice(before)]).toEqual([90, [[90]]]);
  });

  it('W01: a correction that brings the text back to its size in the last frame is measured too', async () => {
    const shown = ref(280);
    // 65 pixels at 280 and 271, 40 at 320. The parent is 311 wide.
    const b = await mountText({ x: 0, w: 'auto', parentW: 311 }, () => String(shown.value), false);
    const content = b.el.querySelector<HTMLElement>('.vdr-content')!;
    Object.defineProperty(content, 'offsetWidth', { get: () => (content.textContent!.includes('320') ? 40 : 65) });
    b.props['onUpdate:x'] = (x: number) => (b.props.x = shown.value = x);
    await resizeContent(0, 0);
    await drain();
    // No report from the observer: for it nothing has changed.
    b.props.x = shown.value = 320;
    await drain();
    expect([b.box()[0], b.props.x, content.offsetWidth]).toEqual([246, 246, 65]);
  });

  for (const [side, size] of [['x', 'w'], ['y', 'h']] as const) {
    it(`W01: a number that a plain prop brings back is measured with its own text, ${side}`, async () => {
      // The text is 40 pixels at 255 and 140 at any other place. The parent is 289.
      const shown = ref(149);
      const text = () => 'x'.repeat(shown.value === 255 ? 4 : 14);
      const b = await mountText({ isActive: true, x: 0, y: 0, [side]: 149, [size]: 'auto', parentW: 289, parentH: 289 }, text, false);
      const save = (value: number) => (b.props[side] = shown.value = value);
      b.props.onDragging = () => save(255);
      b.props.onDragstop = (rect: DragResizeRect) => save(side === 'x' ? rect.left : rect.top);
      await drain();
      b.el.focus();
      press(b.el, side === 'x' ? 'ArrowLeft' : 'ArrowUp');
      await drain();
      const stops = b.sent('dragstop').map(([rect]) => (rect as DragResizeRect)[side === 'x' ? 'left' : 'top']);
      expect([stops, b.props[side], b.box()[side === 'x' ? 0 : 1]]).toEqual([[249], 249, 149]);
    });

    for (const parentLimitation of [false, true]) {
      it(`moveTo() in dragstop changes both numbers of v-model together, auto ${size}, limits ${parentLimitation}`, async () => {
        const b = mountBlock({ isActive: true, x: 10, y: 20, w: 100, h: 80, [size]: 'auto', parentLimitation });
        models(b.props, 'x', 'y');
        const saved: unknown[] = [];
        b.props.onDragstop = () => {
          b.vm.moveTo(10, 20);
          saved.push([b.props.x, b.props.y]);
        };
        await drain();
        await drag(b.el, 30, 30);
        // With limits the new text decides about the place, so both numbers come later.
        expect(saved).toEqual([parentLimitation ? [40, 50] : [10, 20]]);
        await drain();
        expect([b.props.x, b.props.y, ...b.box().slice(0, 2)]).toEqual([10, 20, 10, 20]);
      });
    }
  }
});

describe('keyboard and cancel', () => {
  it('W02: an arrow key that was put off does not change a newer position from a plain prop', async () => {
    const b = mountBlock({ isActive: true, x: 0 });
    b.el.focus();
    press(b.el);
    press(b.el);
    b.props.x = 300;
    await drain();
    expect([b.props.x, b.box()[0]]).toEqual([300, 300]);
  });

  it('W02: a result saved in a plain prop is not a new position, so every key is a step', async () => {
    const b = mountBlock({ isActive: true, x: 0 });
    b.props.onDragstop = (rect: DragResizeRect) => (b.props.x = rect.left);
    for (let i = 0; i < 3; i++) press(b.el);
    await drain();
    expect(b.sent('dragstop')).toHaveLength(3);
  });

  // Described in docs/api.md. Without the limit a text that shows its own place could put off the end event for ever.
  it('W03: the end of a step after two corrections of `auto` has the last measured width, not the one on the page', async () => {
    layout.content.w = 20;
    const b = mountBlock({ isActive: true, x: 99, w: 'auto', parentLimitation: true, parentW: 120 });
    models(b.props, 'x');
    const content = b.el.querySelector<HTMLElement>('.vdr-content')!;
    let reads = 0;
    Object.defineProperty(content, 'offsetWidth', {
      configurable: true,
      get: () => {
        if (++reads > 20) return 20;
        return b.props.x === 100 ? 30 : b.props.x === 90 ? 40 : 20;
      },
    });
    await resizeContent(20, 40);
    await drain();
    press(b.el);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(b.sent('dragstop')).toHaveLength(1);
    const stop = b.sent('dragstop')[0]![0] as DragResizeRect;
    expect([stop.left, stop.width]).toEqual([80, 40]);
    // The place is right, and it stays when the observer reports the new width.
    expect(content.offsetWidth).toBe(20);
    await resizeContent(20, 40);
    await drain();
    expect([b.box()[0], b.props.x, b.sent('dragstop').length]).toEqual([80, 80, 1]);
  });

  it('W04: after a cancelled step an `auto` block returns to its place when the parent has room again', async () => {
    const b = mountBlock({ isActive: true, x: 380, w: 'auto', parentLimitation: true });
    models(b.props, 'x');
    await drain();
    await resizeParent(420, 400);
    await drain();
    expect(b.box()[0]).toBe(300);
    press(b.el, 'ArrowLeft');
    press(b.el, 'Escape');
    await drain();
    expect(b.box()[0]).toBe(300);
    await resizeParent(500, 400);
    await drain();
    expect([b.box()[0], b.props.x]).toEqual([380, 380]);
  });

  it('W04: the same after `cancel()` of a resize, for a block with a size in pixels', async () => {
    const b = mountBlock({ isActive: true, x: 380, w: 120, parentLimitation: true });
    models(b.props, 'x', 'w');
    await drain();
    await resizeParent(100, 400);
    await drain();
    expect(b.box().slice(0, 3)).toEqual([0, 0, 100]);
    pointer(b.handle('mr'), 'pointerdown');
    pointer(document.body, 'pointermove', -30);
    b.vm.cancel();
    pointer(document.body, 'pointerup', -30);
    await drain();
    expect(b.box().slice(0, 3)).toEqual([0, 0, 100]);
    await resizeParent(500, 400);
    await drain();
    expect([b.box()[0], b.box()[2], b.props.x, b.props.w]).toEqual([380, 120, 380, 120]);
  });

  it('W04: when the limits are switched off during a drag, a cancel returns the block to where it was seen', async () => {
    const b = mountBlock({ isActive: true, x: 380, w: 120, parentLimitation: true });
    models(b.props, 'x');
    await resizeParent(420, 400);
    await drain();
    pointer(b.el, 'pointerdown');
    pointer(document.body, 'pointermove', -30);
    b.props.parentLimitation = false;
    await drain();
    b.vm.cancel();
    pointer(document.body, 'pointerup', -30);
    await drain();
    expect([b.box()[0], b.props.x]).toEqual([300, 300]);
  });

  it('W04: room that comes back during the drag is used at the cancel, by an `auto` block at the next change of the limits', async () => {
    for (const w of [120, 'auto']) {
      const b = mountBlock({ isActive: true, x: 380, w, parentLimitation: true });
      models(b.props, 'x');
      await resizeParent(420, 400);
      await drain();
      pointer(b.el, 'pointerdown');
      pointer(document.body, 'pointermove', -30);
      await resizeParent(510, 400);
      b.vm.cancel();
      pointer(document.body, 'pointerup', -30);
      await drain();
      expect(b.box()[0]).toBe(w === 'auto' ? 300 : 380);
      await resizeParent(500, 400);
      await drain();
      expect([b.box()[0], b.props.x]).toEqual([380, 380]);
      b.wrapper.unmount();
    }
  });

  it('W05: the timer of the keyboard does not announce a position in the middle of a drag with the mouse', async () => {
    const said: number[] = [];
    const b = mountBlock({
      isActive: true,
      x: 0,
      ariaValueText: (r: DragResizeRect) => {
        said.push(r.left);
        return String(r.left);
      },
    });
    b.el.focus();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      press(b.el);
      await drain();
      expect(b.box()[0]).toBe(1);
      vi.advanceTimersByTime(100);
      pointer(b.el, 'pointerdown');
      pointer(b.el, 'pointermove', 50);
      await drain();
      expect(b.box()[0]).toBe(51);
      vi.advanceTimersByTime(200);
      await drain();
      pointer(b.el, 'pointercancel');
      expect(said).not.toContain(51);
    } finally {
      vi.useRealTimers();
    }
  });
});
