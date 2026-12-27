// @vitest-environment node
import { expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { VueDragResize } from '../src';

const render = (props: Record<string, unknown>) =>
  renderToString(createSSRApp(() => h(VueDragResize, props, { default: () => 'text' })));

it('#121 imports and renders without window and document', async () => {
  expect(typeof window).toBe('undefined');
  expect(typeof document).toBe('undefined');
  const html = await render({ x: 10, y: 20, w: 100, h: 50, isActive: true });
  expect(html).toContain('left:10px;top:20px;');
  expect(html).toContain('width:100px;height:50px;');
  expect(html).toContain('text');
  expect(html.match(/class="vdr-stick /g)).toHaveLength(8);
});

it("#124 renders an 'auto' size on the server", async () => {
  expect(await render({ w: 'auto', h: 'auto' })).toContain('width:auto;height:auto;');
});
