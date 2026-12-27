/**
 * `npm run check:pack`
 *
 * Installs the library the way people get it, from the archive that goes to npm, into three new projects in a temporary
 * folder: Vite, Vite with the oldest supported Vue, and Nuxt. Each one is type-checked, built and opened in the installed
 * Chrome.
 *
 * Then the same check runs with an archive that has no styles. It must fail: this proves that the check can see it.
 *
 * `node scripts/check-pack.mjs vite` checks only one of them, `oldest-vue` and `nuxt` are the others. Everything is deleted at the end.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const root = join(import.meta.dirname, '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const { devDependencies: versions, peerDependencies } = JSON.parse(read('package.json'));
const oldestVue = peerDependencies.vue.replace('^', '');
const work = realpathSync(mkdtempSync(join(tmpdir(), 'vdr-pack-')));

/** If the package had no types, `Props` would be `any`, and the line under the comment would not be an error. */
const TYPE_CHECK = `import VueDragResize from 'vue-drag-resize';
type Props = InstanceType<typeof VueDragResize>['$props'];
export const right: Props = { x: 1, w: 'auto', onDragstop: (rect) => rect.left.toFixed() };
// @ts-expect-error \`x\` is a number
export const wrong: Props = { x: 'left' };
`;
const TYPES = { typescript: versions.typescript, 'vue-tsc': versions['vue-tsc'] };

const VITE = {
  dependencies: {
    ...TYPES,
    vue: '^3',
    vite: versions.vite,
    '@vitejs/plugin-vue': versions['@vitejs/plugin-vue'],
    '@vue/tsconfig': versions['@vue/tsconfig'],
  },
  files: {
    'index.html': '<!doctype html><div id="app"></div><script type="module" src="/src/main.ts"></script>',
    'vite.config.ts': "import vue from '@vitejs/plugin-vue';\nexport default { plugins: [vue()] };\n",
    'tsconfig.json': '{ "extends": "@vue/tsconfig/tsconfig.dom.json", "compilerOptions": { "types": ["vite/client"] }, "include": ["src"] }',
    'src/main.ts': "import { createApp } from 'vue';\nimport App from './App.vue';\ncreateApp(App).mount('#app');\n",
    'src/App.vue': read('examples/basic.vue'),
    'src/type-check.ts': TYPE_CHECK,
  },
  typecheck: ['vue-tsc', '--noEmit'],
  build: ['vite', 'build'],
  output: 'dist',
  box: [40, 40, 220, 120],
};

// `@vue/tsconfig` does not install next to Vue 3.3. These are its settings that matter here.
const OLD_TSCONFIG = {
  compilerOptions: {
    target: 'ESNext',
    module: 'ESNext',
    moduleResolution: 'Bundler',
    lib: ['ES2022', 'DOM', 'DOM.Iterable'],
    types: ['vite/client'],
    strict: true,
    skipLibCheck: true,
  },
  include: ['src'],
};
const { '@vue/tsconfig': _, ...oldDependencies } = VITE.dependencies;

const APPS = {
  vite: VITE,
  'oldest-vue': {
    ...VITE,
    dependencies: { ...oldDependencies, vue: oldestVue },
    files: { ...VITE.files, 'tsconfig.json': JSON.stringify(OLD_TSCONFIG) },
  },
  nuxt: {
    dependencies: { ...TYPES, nuxt: '^4' },
    files: {
      'nuxt.config.ts': "export default defineNuxtConfig({ compatibilityDate: '2026-12-01', telemetry: false });\n",
      'tsconfig.json': JSON.stringify({
        files: [],
        references: ['app', 'server', 'shared', 'node'].map((name) => ({ path: `./.nuxt/tsconfig.${name}.json` })),
      }),
      'app/app.vue': read('examples/nuxt.vue'),
      'app/type-check.ts': TYPE_CHECK,
    },
    typecheck: ['nuxt', 'typecheck'],
    build: ['nuxt', 'generate'],
    output: '.output/public',
    box: [40, 30, 220, 120],
    server: true,
  },
};

function run(cwd, command, ...args) {
  console.log(`> ${command} ${args.join(' ')}`);
  // A cache of its own, so that nothing is left in the home folder.
  const env = { ...process.env, npm_config_cache: join(work, 'npm-cache'), NUXT_TELEMETRY_DISABLED: '1', CI: '1' };
  try {
    return execFileSync(command, args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    throw new Error(`${command} ${args.join(' ')}\n${error.stdout}\n${error.stderr}`);
  }
}

const pack = (folder) => run(folder, 'npm', 'pack', '--silent', '--ignore-scripts', '--pack-destination', work).trim();
const megabytes = (folder) => Math.round(parseInt(execFileSync('du', ['-sk', folder], { encoding: 'utf8' })) / 1024);

/** The same archive without `style.css` and without the line that puts the styles on the page. */
function packWithoutStyles(archive) {
  run(work, 'tar', 'xzf', archive);
  const dist = join(work, 'package/dist');
  writeFileSync(join(dist, 'style.css'), '');
  for (const name of ['index.js', 'index.cjs']) {
    const code = readFileSync(join(dist, name), 'utf8');
    const broken = code.replace(/\w+\.head\.prepend\(\w+\)/, 'void 0');
    assert.notEqual(broken, code, `the line that adds the styles is not found in ${name}`);
    writeFileSync(join(dist, name), broken);
  }
  mkdirSync(join(work, 'broken'));
  run(join(work, 'package'), 'npm', 'pack', '--silent', '--ignore-scripts', '--pack-destination', join(work, 'broken'));
  return join(work, 'broken', archive);
}

/** Opens the built page and throws if the block is not where it must be. */
async function checkPage(folder, app) {
  const [x, y, w, h] = app.box;
  const look = (page) =>
    page.locator('.vdr').evaluate((el) => {
      const { width, height } = el.querySelector('.vdr-content').getBoundingClientRect();
      return { position: getComputedStyle(el).position, box: [el.offsetLeft, el.offsetTop, width, height] };
    });
  const server = await preview({
    root: folder,
    configFile: false,
    logLevel: 'error',
    build: { outDir: app.output },
    preview: { host: '127.0.0.1', port: 4870 },
  });
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const url = server.resolvedUrls.local[0];
    if (app.server) {
      const html = readFileSync(join(folder, app.output, 'index.html'), 'utf8');
      for (const part of [`left:${x}px;top:${y}px`, `width:${w}px;height:${h}px`]) {
        assert.ok(html.includes(part), `the HTML from the server has ${part}`);
      }
      // What people see before the script has started.
      const context = await browser.newContext({ javaScriptEnabled: false });
      const page = await context.newPage();
      await page.goto(url);
      assert.deepEqual(await look(page), { position: 'absolute', box: app.box }, 'without JavaScript');
    }
    const page = await browser.newPage();
    const problems = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      // The projects have no icon, and the browser asks for one.
      const isIcon = message.location().url.endsWith('/favicon.ico');
      if (['error', 'warning'].includes(message.type()) && !isIcon) problems.push(message.text());
    });
    await page.goto(url, { waitUntil: 'networkidle' });
    assert.deepEqual(await look(page), { position: 'absolute', box: app.box }, 'the block is in its place');
    const { x: left, y: top } = await page.locator('.vdr').boundingBox();
    await page.mouse.move(left + 60, top + 60);
    await page.mouse.down();
    await page.mouse.move(left + 110, top + 90, { steps: 5 });
    await page.mouse.up();
    assert.deepEqual((await look(page)).box, [x + 50, y + 30, w, h], 'the block can be dragged');
    assert.deepEqual(problems, [], 'no errors or warnings in the console');
  } finally {
    await browser.close();
    await server.close();
  }
}

async function checkApp(name, archive, brokenArchive) {
  const app = APPS[name];
  const folder = join(work, name);
  const install = (...what) => run(folder, 'npm', 'install', '--ignore-scripts', '--no-audit', '--no-fund', '--loglevel=error', ...what);
  const files = {
    ...app.files,
    'package.json': JSON.stringify({ name: `check-${name}`, private: true, type: 'module', dependencies: app.dependencies }),
  };
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, file)), { recursive: true });
    writeFileSync(join(folder, file), text);
  }

  install(archive);
  const installed = (pkg) => JSON.parse(readFileSync(join(folder, 'node_modules', pkg, 'package.json'), 'utf8')).version;
  console.log(`  ${[app.build[0], 'vue', 'typescript', 'vue-tsc', 'vue-drag-resize'].map((pkg) => `${pkg} ${installed(pkg)}`).join(', ')}`);
  run(folder, 'npx', ...app.typecheck);
  run(folder, 'npx', ...app.build);
  await checkPage(folder, app);
  console.log(`ok    ${name}: types, build, page in Chrome`);

  install(brokenArchive);
  run(folder, 'npx', ...app.build);
  await assert.rejects(checkPage(folder, app), { message: /in its place|without JavaScript/ }, 'the check must fail without the styles');
  console.log(`ok    ${name}: the check fails for an archive without styles`);
  console.log(`      ${megabytes(folder)} MB on the disk`);
}

try {
  run(root, 'npm', 'run', 'build');
  const archive = pack(root);
  const brokenArchive = packWithoutStyles(archive);
  const names = process.argv.slice(2);
  for (const name of names.length ? names : Object.keys(APPS)) await checkApp(name, join(work, archive), brokenArchive);
  console.log(`      ${megabytes(work)} MB in all, with the npm cache. Deleted.`);
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 5 });
}
