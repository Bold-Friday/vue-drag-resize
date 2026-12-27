/**
 * happy-dom has no layout. This file replaces the parts of it that the component needs:
 * - `clientWidth` / `clientHeight` of an element with the class `parent` come from `layout.parent`;
 * - `offsetWidth` / `offsetHeight` of the content come from its style, or from `layout.content` for `auto`;
 * - `ResizeObserver` reports only when a test calls `resizeParent()` or `resizeContent()`;
 * - pointer capture is only recorded.
 */
import { config, enableAutoUnmount } from '@vue/test-utils';
import { afterEach, beforeEach, vi } from 'vitest';
import { capture, layout, observers } from './helpers';

if (typeof window !== 'undefined') {
  const define = (name: string, get: (el: HTMLElement) => number) =>
    Object.defineProperty(HTMLElement.prototype, name, {
      configurable: true,
      get(this: HTMLElement) {
        return get(this);
      },
    });
  const isParent = (el: HTMLElement) => el.classList.contains('parent');
  define('clientWidth', (el) => (isParent(el) ? layout.parent.w : 0));
  define('clientHeight', (el) => (isParent(el) ? layout.parent.h : 0));
  define('offsetWidth', (el) => parseFloat(el.style.width) || layout.content.w);
  define('offsetHeight', (el) => parseFloat(el.style.height) || layout.content.h);

  Element.prototype.setPointerCapture = function (id: number) {
    capture.push({ el: this, id });
  };

  vi.stubGlobal(
    'ResizeObserver',
    class {
      targets = new Set<Element>();
      constructor(public callback: () => void) {
        observers.add(this);
      }
      observe(el: Element) {
        this.targets.add(el);
      }
      unobserve(el: Element) {
        this.targets.delete(el);
      }
      disconnect() {
        observers.delete(this);
      }
    },
  );

  beforeEach(() => {
    layout.parent = { w: 500, h: 400 };
    layout.content = { w: 120, h: 40 };
    capture.length = 0;
  });

  enableAutoUnmount(afterEach);
  // The click after a drag is swallowed until the next task. Do not let that reach the next test.
  afterEach(() => new Promise<void>((resolve) => setTimeout(resolve)));
  // Any Vue warning is a failure.
  config.global.config.warnHandler = (message) => {
    throw new Error(`[Vue warn] ${message}`);
  };
}
