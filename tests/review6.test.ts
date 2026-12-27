/**
 * Mistakes that were found in the sixth review of the code before the stable 3.0. W01-W05 are their numbers in that review.
 *
 * They are not fixed yet, so every test is marked `it.fails`: it describes the right behavior and has to fail for now.
 * When the mistake is fixed, the marked test turns red. Then change `it.fails` to `it`.
 * R3 and R4 are the two pieces of work for 3.0.0-rc.1 that they wait for.
 */
import { describe, expect, it, vi } from 'vitest';
import { h, nextTick, ref } from 'vue';
import { layout, models, mountBlock, pointer, resizeContent, resizeParent } from './helpers';
import type { DragResizeRect } from '../src';

async function drain() {
  for (let i = 0; i < 20; i++) await nextTick();
}

function press(el: Element, key = 'ArrowRight') {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

describe('waits for R3, blocks with an `auto` size', () => {
  it.fails('W01: a return to `auto` does not move a block at the right edge by its old width', async () => {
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

  it.fails('W01: a shorter text and a new position in one update fit at the edge', async () => {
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
});

describe('waits for R4, keyboard and cancel', () => {
  it.fails('W02: an arrow key that was put off does not change a newer position from a plain prop', async () => {
    const b = mountBlock({ isActive: true, x: 0 });
    b.el.focus();
    press(b.el);
    press(b.el);
    b.props.x = 300;
    await drain();
    expect([b.props.x, b.box()[0]]).toEqual([300, 300]);
  });

  // The limit of two measurements stays. R4 describes it in docs/api.md and writes this test again.
  it.fails('W03: the end of a step after two corrections of `auto` has the real width', async () => {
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
    expect([stop.left, stop.width]).toEqual([b.box()[0], content.offsetWidth]);
  });

  it.fails('W04: after a cancelled step an `auto` block returns to its place when the parent has room again', async () => {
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

  it.fails('W05: the timer of the keyboard does not announce a position in the middle of a drag with the mouse', async () => {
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
