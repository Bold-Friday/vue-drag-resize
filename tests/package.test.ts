/** Checks of the built files. `npm test` builds them first. */
import { execFileSync, execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, it, vi } from 'vitest';
import * as Vue from 'vue';

const root = join(fileURLToPath(import.meta.url), '../..');
const dist = (name: string) => join(root, 'dist', name);
const nodeRequire = createRequire(import.meta.url);

function renders(component: Vue.Component) {
  const host = document.createElement('div');
  document.body.append(host);
  const app = Vue.createApp({ render: () => Vue.h(component, { x: 7 } as object, () => 'text') });
  app.mount(host);
  const el = host.querySelector<HTMLElement>('.vdr');
  expect(el?.style.left).toBe('7px');
  expect(el?.textContent).toContain('text');
  app.unmount();
  host.remove();
}

it('#94 the file for the <script> tag gives the component itself as `VueDragResize`', () => {
  vi.stubGlobal('Vue', Vue);
  const code = readFileSync(dist('index.global.js'), 'utf8');
  const component = new Function(`${code}; return VueDragResize;`)() as Vue.Component & { default?: unknown };
  vi.unstubAllGlobals();
  expect(component.default).toBeUndefined();
  renders(component);
});

it('#150 require() gives the component and does not touch a global Vue', () => {
  vi.stubGlobal('Vue', {}); // 1.x called `Vue.use()` here
  const lib = nodeRequire(dist('index.cjs')) as typeof import('../src');
  vi.unstubAllGlobals();
  expect(Object.keys(lib).sort()).toEqual(['VueDragResize', 'default', 'useDragResize']);
  expect(lib.default).toBe(lib.VueDragResize);
  renders(lib.default);
});

it('#121 #124 both module formats load in plain Node', () => {
  const run = (code: string) =>
    execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', cwd: root }).trim();
  const esm = JSON.stringify(pathToFileURL(dist('index.js')).href);
  const cjs = JSON.stringify(dist('index.cjs'));
  expect(run(`import V, { useDragResize } from ${esm}; console.log(V.name, typeof useDragResize)`)).toBe('VueDragResize function');
  expect(run(`import { createRequire } from 'node:module'; console.log(createRequire(${cjs})(${cjs}).default.name)`)).toBe('VueDragResize');
});

it('style.css carries the mark that stops the automatic styles', () => {
  expect(readFileSync(dist('style.css'), 'utf8')).toMatch(/:root\s*{[^}]*--vdr-css:\s*1/);
});

// With two of them npm takes the first `README.*` that it finds, and 3.0.0-rc.0 had the Chinese page on npmjs.com.
it('the archive for npm has one README and the migration guide', () => {
  const output = execSync('npm pack --dry-run --json --ignore-scripts', { encoding: 'utf8', cwd: root });
  const [{ files }] = JSON.parse(output) as [{ files: { path: string }[] }];
  const names = files.map((file) => file.path);
  expect(names.filter((name) => /^readme/i.test(name))).toEqual(['README.md']);
  expect(names).toContain('MIGRATION.md');
}, 30_000);
