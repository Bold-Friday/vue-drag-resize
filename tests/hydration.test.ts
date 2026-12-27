import { expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { VueDragResize } from '../src';

it.each<Record<string, unknown>>([
  { x: 10, y: 20, isActive: true, 'aria-label': 'Box' },
  { w: 'auto', h: 'auto', dragHandle: '.a' },
  { stickSize: 12, parentScaleX: 2, axis: 'x', keyboard: false },
])('#121 the markup of the server and of the browser is the same: %o', async (props) => {
  const App = () => h('div', { class: 'parent' }, h(VueDragResize, props, { default: () => 'text' }));
  const host = document.createElement('div');
  document.body.append(host);
  host.innerHTML = await renderToString(createSSRApp(App));
  const el = host.querySelector('.vdr');
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const app = createSSRApp(App);
  app.mount(host);
  await nextTick();
  expect(warn.mock.calls).toEqual([]);
  expect(error.mock.calls).toEqual([]);
  expect(host.querySelector('.vdr')).toBe(el);
  app.unmount();
  host.remove();
  vi.restoreAllMocks();
});
