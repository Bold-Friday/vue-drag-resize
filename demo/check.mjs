/**
 * Checks the built page in the installed Chrome, without a window: `npm run demo:build && node demo/check.mjs`.
 * With `DEMO_BASE` in the build, give the same `DEMO_BASE` to the check.
 * Needs no packages. `CHROME` is the path to the browser, `SHOTS` is a folder for screenshots (none by default).
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';

const CHROME =
  process.env.CHROME ??
  (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const DIST = new URL('./dist/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf' };

// Without DEMO_BASE the page is served from a folder it does not know: all its paths must be relative.
const BASE = process.env.DEMO_BASE || '/some/folder/';
const server = createServer(async (request, response) => {
  const path = normalize(new URL(request.url, 'http://x').pathname).replace(BASE, '') || 'index.html';
  try {
    const body = await readFile(join(DIST, path));
    response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const profile = await mkdtemp(join(tmpdir(), 'vdr-demo-'));
const chrome = spawn(CHROME, [
  '--headless=new',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--disable-background-networking',
  '--disable-component-update',
  '--disable-sync',
  '--hide-scrollbars',
  'about:blank',
]);
const browserUrl = await new Promise((resolve, reject) => {
  let text = '';
  chrome.stderr.on('data', (data) => {
    text += data;
    const match = /ws:\/\/\S+/.exec(text);
    if (match) resolve(match[0]);
  });
  chrome.on('error', reject);
  chrome.on('exit', () => reject(new Error(text)));
});

let failed = 0;
try {
  const targets = await (await fetch(`http://${new URL(browserUrl).host}/json`)).json();
  const socket = new WebSocket(targets.find(({ type }) => type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
  let id = 0;
  const waiting = new Map();
  const requests = [];
  const problems = [];
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const { resolve, reject } = waiting.get(message.id);
      waiting.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    } else if (message.method === 'Network.requestWillBeSent') requests.push(message.params.request.url);
    else if (message.method === 'Runtime.exceptionThrown') problems.push(message.params.exceptionDetails.text);
    else if (message.method === 'Log.entryAdded') problems.push(message.params.entry.text);
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      waiting.set(++id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  const run = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const settle = () => run('new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)))');

  async function open({ width = 1440, height = 900, mobile = false, theme = 'light' } = {}) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
    await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
    // Reduced motion also turns smooth scrolling off: a page that is still scrolling would move the pointer targets.
    const features = [
      { name: 'prefers-color-scheme', value: theme },
      { name: 'prefers-reduced-motion', value: 'reduce' },
    ];
    await send('Emulation.setEmulatedMedia', { features });
    await send('Page.navigate', { url: `${origin}${BASE}` });
    for (let i = 0; i < 100 && !(await run(`!!document.querySelector('.sheet .vdr')`).catch(() => false)); i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    await run('document.fonts.ready.then(() => {})');
    await settle();
  }

  /** Scrolls the element into view and returns the middle of it, or of a point inside it. */
  const point = (selector, x = 0.5, y = 0.5) =>
    run(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      const box = el.getBoundingClientRect();
      return { x: box.x + box.width * ${x}, y: box.y + box.height * ${y} };
    })()`);
  const mouse = (type, { x, y }) =>
    send('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      button: 'left',
      buttons: type === 'mouseReleased' ? 0 : 1,
      clickCount: 1,
    });
  async function drag(from, dx, dy, { release = true } = {}) {
    await mouse('mousePressed', from);
    for (let i = 1; i <= 5; i++) await mouse('mouseMoved', { x: from.x + (dx * i) / 5, y: from.y + (dy * i) / 5 });
    if (release) await mouse('mouseReleased', { x: from.x + dx, y: from.y + dy });
    await settle();
  }
  async function click(selector) {
    await drag(await point(selector), 0, 0);
  }
  async function key(name, modifiers = 0, count = 1) {
    for (let i = 0; i < count; i++) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, modifiers });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, modifiers });
    }
    await settle();
  }
  const box = (block) =>
    run(`(() => {
      const el = document.querySelector('.block--${block}');
      const { width, height } = el.querySelector('.vdr-content').style;
      return [el.style.left, el.style.top, width, height].map(parseFloat);
    })()`);
  const fields = () => run(`[...document.querySelectorAll('.panel > fieldset:first-of-type input')].map((el) => +el.value)`);
  const shot = async (name, full = false) => {
    if (!process.env.SHOTS) return;
    const { data } = await send('Page.captureScreenshot', { captureBeyondViewport: full });
    await writeFile(join(process.env.SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
  };
  async function check(name, body) {
    try {
      await body();
      console.log(`ok    ${name}`);
    } catch (error) {
      failed++;
      console.log(`FAIL  ${name}\n      ${error.message.replace(/\n/g, '\n      ')}`);
    }
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Log.enable');
  await open();

  await check('the page has the live-demo mark', async () => {
    assert.equal(await run(`document.querySelector('#app').dataset.vdrDemo`), 'ok');
    assert.equal(await run(`document.querySelectorAll('.sheet .vdr').length`), 4);
  });
  await shot('desktop-light');
  await shot('desktop-light-full', true);

  await check('one rectangle, three ways: mouse, keyboard, step buttons', async () => {
    const start = await box('date');
    const goal = [start[0] + 60, start[1] + 40, start[2] - 40, start[3]];

    await drag(await point('.block--date .date'), 60, 40);
    await drag(await point('.block--date .vdr-stick-mr'), -40, 0);
    assert.deepEqual(await box('date'), goal, 'mouse');
    assert.deepEqual(await fields(), goal, 'the fields follow the mouse');

    await click('.toolbar button:last-child');
    assert.deepEqual(await box('date'), start, 'Reset');
    await run(`document.querySelector('.block--date').focus()`);
    await key('ArrowRight', 0, 3);
    await key('ArrowDown', 0, 2);
    await run(`document.querySelector('.block--date .vdr-stick-mr').focus()`);
    await key('ArrowLeft', 0, 2);
    assert.deepEqual(await box('date'), goal, 'keyboard');

    await click('.toolbar button:last-child');
    for (let i = 0; i < 3; i++) await click('[aria-label="Increase x"]');
    for (let i = 0; i < 2; i++) await click('[aria-label="Increase y"]');
    for (let i = 0; i < 2; i++) await click('[aria-label="Decrease w"]');
    assert.deepEqual(await box('date'), goal, 'step buttons');
    assert.equal(await run(`document.querySelector('#panel-title').textContent`), 'Settings for Date', 'the panel keeps the selection');
    for (let i = 0; i < 7; i++) await click('.toolbar button:nth-of-type(1)');
    assert.deepEqual(await box('date'), start, 'Undo');
  });

  await check('typing a number moves the block', async () => {
    const [, ...rest] = await box('date');
    await run(`document.querySelector('.panel .number input').select()`);
    await send('Input.insertText', { text: '100' });
    await settle();
    assert.deepEqual(await box('date'), [100, ...rest]);
  });

  await check('Escape during a drag puts the block back and leaves nothing to undo', async () => {
    await click('.toolbar button:last-child');
    const start = await box('date');
    const from = await point('.block--date .date');
    await drag(from, 80, 60, { release: false });
    assert.notDeepEqual(await box('date'), start);
    await key('Escape');
    await mouse('mouseReleased', { x: from.x + 80, y: from.y + 60 });
    await settle();
    assert.deepEqual(await box('date'), start);
    assert.deepEqual(await fields(), start);
    assert.equal(await run(`document.querySelector('.toolbar button').disabled`), true);
  });

  await check('Escape takes back everything the keys have done, as the table of keys says', async () => {
    await click('.toolbar button:last-child');
    const start = await box('date');
    await run(`document.querySelector('.block--date').focus()`);
    await key('ArrowRight', 0, 2);
    await run(`document.querySelector('.block--date .vdr-stick-mr').focus()`);
    await key('ArrowLeft');
    assert.deepEqual(await box('date'), [start[0] + 40, start[1], start[2] - 20, start[3]]);
    await key('Escape');
    assert.deepEqual(await box('date'), start);
  });

  await check('a maximum cannot be less than its minimum', async () => {
    const input = (name) => `document.querySelector('[aria-label="Decrease ${name}"]').parentElement.querySelector('input')`;
    const limit = (name) => run(`+${input(name)}.value`);
    const type = async (name, text) => {
      await run(`${input(name)}.select()`);
      await send('Input.insertText', { text });
      await run(`${input(name)}.blur()`);
      await settle();
    };
    await click('.toolbar button:last-child');
    await type('maxw', '180');
    assert.equal(await limit('maxw'), 180);
    for (let i = 0; i < 3; i++) await click('[aria-label="Decrease maxw"]');
    assert.equal(await limit('maxw'), 160, 'the step button stops at minw');
    await type('maxw', '90');
    assert.equal(await limit('maxw'), 160, 'a smaller number is not taken');
    await click('[aria-label="Increase minw"]');
    await type('minw', '170');
    assert.equal(await limit('minw'), 160, 'minw does not pass maxw');
    await click('.toolbar button:last-child');
  });

  await check('the headline is edited in place and does not move; its free part drags it', async () => {
    const start = await box('headline');
    await drag(await point('.headline > div', 0.1, 0.25), 90, 30);
    assert.deepEqual(await box('headline'), start);
    assert.notEqual(await run('String(getSelection())'), '', 'the text can be selected');
    await click('.headline > div');
    await send('Input.insertText', { text: 'Z' });
    await settle();
    assert.match(await run(`document.querySelector('.headline > div').innerText`), /Z/);
    assert.match(await run(`document.querySelector('#code pre').textContent`), /<h1[^>]*>.*Z/);
    await drag(await point('.block--headline', 0.97, 0.9), -20, 10);
    assert.deepEqual(await box('headline'), [start[0] - 20, start[1] + 10, start[2], start[3]]);
  });

  await check('the graphic keeps its proportions', async () => {
    await click('.block--graphic');
    await drag(await point('.block--graphic .vdr-stick-tl'), 60, 20);
    const [, , w, h] = await box('graphic');
    assert.equal(w, h);
  });

  await check('the guest list moves only by the bar; the button is pressed or dragged, never both', async () => {
    const names = () => run(`parseInt(document.querySelector('.guests p').textContent)`);
    const start = await box('guests');
    await drag(await point('.guests p'), 40, 0);
    assert.deepEqual(await box('guests'), start, 'the body does not drag');
    await click('.bar button');
    assert.equal(await names(), 13, 'a press');
    await drag(await point('.bar button'), 40, -20);
    assert.deepEqual((await box('guests')).slice(0, 2), [start[0] + 40, start[1] - 20], 'dragged by the button');
    assert.equal(await names(), 13, 'no press after a drag');
    await drag(await point('.bar a'), -40, 20);
    assert.deepEqual((await box('guests')).slice(0, 2), start.slice(0, 2), 'dragged by the link');
    assert.equal(await run('location.hash'), '');
    await click('.bar a');
    assert.equal(await run('location.hash'), '#code');
  });

  await check('the copied code starts with the current number of guests and has no link to this page', async () => {
    const code = await run(`document.querySelector('#code pre').textContent`);
    assert.match(code, /const guests = ref\(13\)/);
    assert.doesNotMatch(code, /href/);
  });

  await check('the simplest example is copied with a parent that has a size', async () => {
    await run(`navigator.clipboard.writeText = async (text) => { window.copied = text; }`);
    await click('.simple .copy');
    const code = await run('window.copied');
    assert.match(code, /position: relative; height: 180px/);
    assert.equal(code.trim().split('\n').length, 8, 'the text under it says "Eight lines"');
    assert.equal(await run(`document.querySelector('.simple .vdr').parentElement.offsetHeight`), 180);
  });

  await check('at 200% the block follows the pointer', async () => {
    await run(`(() => {
      const el = document.querySelector('.range input');
      el.value = 200;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await settle();
    const [x, y] = await box('guests');
    await drag(await point('.bar b'), 40, -20);
    assert.deepEqual((await box('guests')).slice(0, 2), [x + 20, y - 10]);
    assert.match(await run(`document.querySelector('#code pre').textContent`), /:parentScaleX="2"/);
    await shot('desktop-scale-200');
  });

  await check('both themes come from the system, the button switches them', async () => {
    await open({ theme: 'dark' });
    assert.equal(await run('document.documentElement.dataset.theme'), 'dark');
    await shot('desktop-dark-full', true);
    await click('.theme');
    assert.equal(await run('document.documentElement.dataset.theme'), 'light');
    await run('localStorage.clear()');
  });

  await check('the fields stay in place when another block is selected', async () => {
    const top = () => run(`document.querySelector('.panel fieldset').getBoundingClientRect().top + scrollY`);
    const start = await top();
    for (const block of ['headline', 'graphic', 'guests']) {
      await run(`document.querySelector('.block--${block}').focus()`);
      await settle();
      assert.equal(await top(), start, block);
    }
    await shot('desktop-guest-list');
  });

  await check('a handle in focus has a ring of two studio colours in both themes', async () => {
    for (const theme of ['light', 'dark']) {
      await open({ theme });
      await run(`document.querySelector('.block--date').focus()`);
      await key('ArrowRight');
      await run(`document.querySelector('.block--date .vdr-stick-mr').focus()`);
      const ring = await run(`(() => {
        const { outlineColor, outlineWidth, boxShadow } = getComputedStyle(document.activeElement);
        return [outlineColor, outlineWidth, boxShadow];
      })()`);
      assert.deepEqual(ring, ['rgb(12, 59, 59)', '3px', 'rgb(245, 236, 227) 0px 0px 0px 2px']);
      await shot(`handle-focus-${theme}`);
    }
  });

  await check('nothing sticks out at 360 pixels, and a finger drags a block', async () => {
    await open({ width: 360, height: 740, mobile: true });
    await shot('phone');
    await shot('phone-full', true);
    assert.equal(await run('document.documentElement.scrollWidth'), 360);
    const start = await box('date');
    const from = await point('.block--date .date', 0.3);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (const step of [10, 15, 20]) {
      await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + step, y: from.y }] });
    }
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await settle();
    assert.deepEqual(await box('date'), [start[0] + 20, ...start.slice(1)]);
    assert.match(await run(`document.querySelector('.stage .place').textContent`), new RegExp(`Date · x ${start[0] + 20} `));
    await shot('phone-after-drag-full', true);
  });

  await check('turning the phone changes only the layout; Reset clears the rest', async () => {
    const boxes = async () => [await box('headline'), await box('date'), await box('graphic'), await box('guests')];
    const texts = () =>
      run(`[document.querySelector('.headline > div').innerText, parseInt(document.querySelector('.guests p').textContent)]`);
    const resize = async (width) => {
      await send('Emulation.setDeviceMetricsOverride', { width, height: 740, deviceScaleFactor: 1, mobile: false });
      await settle();
    };
    await open({ width: 1440, height: 740 });
    await click('.headline > div');
    await run(`getSelection().selectAllChildren(document.querySelector('.headline > div'))`);
    await send('Input.insertText', { text: 'MY TEXT' });
    await click('.bar button');
    await drag(await point('.block--graphic'), -200, 0);

    await resize(360);
    assert.deepEqual(await texts(), ['MY TEXT', 13]);
    const narrow = await boxes();
    await click('.toolbar button:nth-of-type(1)');
    const visible = (await run(`document.querySelector('.sheet').clientWidth`)) - (await box('graphic'))[0];
    assert.equal(visible, 40, 'Undo works and leaves the block on the sheet');

    await resize(1440);
    assert.deepEqual(await texts(), ['MY TEXT', 13]);
    await resize(360);
    await click('.toolbar button:last-child');
    assert.deepEqual(await texts(), ['QUIET\nTUESDAY', 12], 'Reset');
    assert.deepEqual(await boxes(), narrow, 'the layout after the turn is the usual one');
  });

  await check('no requests to other servers, no errors in the console', () => {
    assert.deepEqual(requests.filter((url) => !url.startsWith(origin) && !url.startsWith('data:')), []);
    assert.deepEqual(problems, []);
  });
  socket.close();
} finally {
  chrome.removeAllListeners('exit');
  const gone = new Promise((resolve) => chrome.once('exit', resolve));
  chrome.kill();
  await gone;
  server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 5 });
}
process.exitCode = failed ? 1 : 0;
