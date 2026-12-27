/**
 * Checks the gestures in a browser that Playwright does not run here: `node scripts/check-browser.mjs firefox`,
 * `safari` or `safari-preview`. Builds the playground into a temporary folder and opens it in the installed browser.
 * Mouse, keyboard and touch input comes from the browser's own automation (WebDriver), not from scripts on the page.
 *
 * Firefox runs without a window, with its own temporary profile. `FIREFOX` is the path to it.
 * Safari opens a window for a few seconds. "Allow remote automation" must be on in its developer settings.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const BROWSERS = {
  firefox: () => openFirefox(process.env.FIREFOX ?? '/Applications/Firefox.app/Contents/MacOS/firefox'),
  safari: () => openSafari('/usr/bin/safaridriver', 'safari'),
  'safari-preview': () =>
    openSafari('/Applications/Safari Technology Preview.app/Contents/MacOS/safaridriver', 'Safari Technology Preview'),
};
const name = process.argv[2];
if (!Object.hasOwn(BROWSERS, name)) {
  console.error(`Usage: node scripts/check-browser.mjs ${Object.keys(BROWSERS).join(' | ')}`);
  process.exit(2);
}

/** Codes of the keys in WebDriver. */
const KEYS = { Tab: '\uE004', Shift: '\uE008', Escape: '\uE00C', Left: '\uE012', Up: '\uE013', Right: '\uE014', Down: '\uE015' };

// --- Browsers. Each one gives `open(url)`, `run(function, ...args)`, `perform(actions)` and `close()` -----------------

function exited(child) {
  return child.exitCode !== null || child.signalCode !== null
    ? Promise.resolve()
    : new Promise((resolve) => child.once('exit', resolve));
}

/** Waits for the process to end by itself, then stops it. Only the process that this script has started. */
async function stop(child, patience = 0) {
  await Promise.race([exited(child), sleep(patience)]);
  child.kill();
  await Promise.race([exited(child), sleep(5000)]);
  child.kill('SIGKILL');
}

/** Firefox speaks WebDriver BiDi by itself, without geckodriver. */
async function openFirefox(path) {
  const profile = await mkdtemp(join(tmpdir(), 'vdr-firefox-'));
  const prefs = {
    'app.update.disabledForTesting': true,
    'browser.shell.checkDefaultBrowser': false,
    'datareporting.policy.dataSubmissionEnabled': false,
    'toolkit.telemetry.server': '',
    // Nothing but this computer: every other address goes to a closed port.
    'network.proxy.type': 1,
    'network.proxy.http': '127.0.0.1',
    'network.proxy.http_port': 9,
    'network.proxy.ssl': '127.0.0.1',
    'network.proxy.ssl_port': 9,
  };
  const lines = Object.entries(prefs).map(([key, value]) => `user_pref(${JSON.stringify(key)}, ${JSON.stringify(value)});`);
  await writeFile(join(profile, 'user.js'), lines.join('\n'));
  const firefox = spawn(path, ['-headless', '-no-remote', '-profile', profile, '--remote-debugging-port', '0', 'about:blank']);
  const clean = async (patience) => {
    await stop(firefox, patience);
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  };

  try {
    const address = await new Promise((resolve, reject) => {
      let text = '';
      firefox.stderr.on('data', (data) => {
        text += data;
        const match = /WebDriver BiDi listening on (ws:\/\/\S+)/.exec(text);
        if (match) resolve(match[1]);
      });
      firefox.on('error', reject);
      firefox.on('exit', () => reject(new Error(`Firefox has closed:\n${text}`)));
      setTimeout(() => reject(new Error(`Firefox does not answer:\n${text}`)), 90_000).unref();
    });
    const socket = new WebSocket(`${address}/session`);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', () => reject(new Error('No connection to Firefox')), { once: true });
    });
    let id = 0;
    const waiting = new Map();
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      const answer = waiting.get(message.id);
      if (!answer) return;
      waiting.delete(message.id);
      if (message.type === 'error') answer.reject(new Error(`${message.error}: ${message.message}`));
      else answer.resolve(message.result);
    });
    const send = (method, params) =>
      new Promise((resolve, reject) => {
        waiting.set(++id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });

    const { capabilities } = await send('session.new', { capabilities: {} });
    // Not the first tab: without a window it is never active, and Firefox sends it no focus events at all.
    const { context } = await send('browsingContext.create', { type: 'tab' });
    await send('browsingContext.setViewport', { context, viewport: { width: 1240, height: 900 } });
    return {
      title: `Firefox ${capabilities.browserVersion}`,
      touch: true,
      open: (url) => send('browsingContext.navigate', { context, url, wait: 'complete' }),
      async run(fn, ...args) {
        // The values go as JSON: BiDi has its own format for objects.
        const answer = await send('script.evaluate', {
          expression: `Promise.resolve((${fn})(...${JSON.stringify(args)})).then((value) => JSON.stringify(value))`,
          target: { context },
          awaitPromise: true,
        });
        if (answer.type === 'exception') throw new Error(answer.exceptionDetails.text);
        return answer.result.value === undefined ? undefined : JSON.parse(answer.result.value);
      },
      perform: (actions) => send('input.performActions', { context, actions }),
      async close() {
        await Promise.race([send('browser.close', {}).catch(() => {}), sleep(5000)]);
        await clean(5000);
      },
    };
  } catch (error) {
    await clean();
    throw error;
  }
}

async function openSafari(path, browserName) {
  const port = await new Promise((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const free = probe.address().port;
      probe.close(() => resolve(free));
    });
  });
  const driver = spawn(path, ['-p', String(port)], { stdio: 'inherit' });
  let failure;
  driver.on('error', (error) => (failure = error));
  const send = async (method, path, body) => {
    const response = await fetch(`http://localhost:${port}${path}`, { method, body: body && JSON.stringify(body) });
    const { value } = await response.json();
    if (!response.ok) throw new Error(`${value.error}: ${value.message}`);
    return value;
  };

  try {
    for (let i = 0; !failure && !(await send('GET', '/status').catch(() => null)); i++) {
      if (i === 100) throw new Error('safaridriver does not answer');
      await sleep(100);
    }
    if (failure) throw failure;
    const { sessionId, capabilities } = await send('POST', '/session', { capabilities: { alwaysMatch: { browserName } } });
    const post = (path, body) => send('POST', `/session/${sessionId}${path}`, body);
    const close = async () => {
      await send('DELETE', `/session/${sessionId}`).catch(() => {});
      await stop(driver);
    };
    try {
      await post('/window/rect', { x: 0, y: 0, width: 1240, height: 900 });
    } catch (error) {
      await close();
      throw error;
    }
    return {
      title: `${capabilities.browserName} ${capabilities.browserVersion}`,
      touch: false,
      open: (url) => post('/url', { url }),
      async run(fn, ...args) {
        const script = `const done = arguments[arguments.length - 1];
          Promise.resolve().then(() => (${fn})(...${JSON.stringify(args)}))
            .then((value) => done({ value }), (error) => done({ error: String(error) }));`;
        const { value, error } = await post('/execute/async', { script, args: [] });
        if (error) throw new Error(error);
        return value;
      },
      perform: (actions) => post('/actions', { actions }),
      close,
    };
  } catch (error) {
    await stop(driver);
    throw error;
  }
}

// --- The page ---------------------------------------------------------------------------------------------------------

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const dist = await mkdtemp(join(tmpdir(), 'vdr-playground-'));
const server = createServer(async (request, response) => {
  const path = normalize(new URL(request.url, 'http://x').pathname).slice(1) || 'index.html';
  try {
    const body = await readFile(join(dist, path));
    response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});

let browser;
let failed = 0;
try {
  await build({
    root: fileURLToPath(new URL('../playground', import.meta.url)),
    logLevel: 'error',
    build: { outDir: dist, emptyOutDir: true },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  browser = await BROWSERS[name]();
  console.log(browser.title);
  await runChecks(browser);
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
  await rm(dist, { recursive: true, force: true });
}
process.exitCode = failed ? 1 : 0;

// --- Checks -----------------------------------------------------------------------------------------------------------

async function runChecks({ open, run, perform, touch }) {
  let visit = 0;
  /** Every check starts with a new page. The number makes the address new: after `#link` it would be only a jump. */
  async function openPage() {
    await open(`http://127.0.0.1:${server.address().port}/?${++visit}`);
    for (let i = 0; !(await run(() => !!document.querySelector('.vdr'))); i++) {
      assert.ok(i < 100, 'the page is empty');
      await sleep(50);
    }
    await run(() => {
      // On the window, so before the library. The events are kept as they are: `defaultPrevented` is read later.
      window.seen = [];
      window.reached = 0;
      for (const type of ['click', 'dragstart', 'pointercancel', 'gotpointercapture', 'error']) {
        window.addEventListener(type, (event) => window.seen.push({ event, target: event.target }), true);
      }
      // What the page itself gets of the clicks.
      window.addEventListener('click', () => window.reached++);
    });
    await settle();
  }
  // Safari may stop the animation frames of a window that is covered by another one.
  const settle = () =>
    run(() => new Promise((resolve) => {
      requestAnimationFrame(() => setTimeout(resolve, 30));
      setTimeout(resolve, 300);
    }));

  const area = (test) => `[data-test=${test}]`;
  const text = (test) => run((selector) => document.querySelector(selector).textContent, area(test));
  const selection = () => run(() => String(getSelection()));
  /** What the library sets on the whole page during a gesture. */
  const userSelect = () => run(() => {
    const { style } = document.documentElement;
    return style.getPropertyValue('user-select') || style.getPropertyValue('-webkit-user-select');
  });
  /** Left, top, width and height of a block inside its area. */
  const box = (test) => run((selector) => {
    const [outer, inner] = [selector, `${selector} .vdr`].map((s) => document.querySelector(s).getBoundingClientRect());
    return [inner.x - outer.x, inner.y - outer.y, inner.width, inner.height].map(Math.round);
  }, area(test));
  const seen = (type) => run((type) => window.seen.filter(({ event }) => event.type === type).map(({ event, target }) => ({
    detail: event.detail,
    pointerId: event.pointerId ?? null,
    pointerType: event.pointerType ?? null,
    interface: event.constructor.name,
    target: target.dataset?.test ?? (target.className || target.nodeName),
    prevented: event.defaultPrevented,
    message: event.message ?? null,
  })), type);
  const show = (title, { detail, pointerId, pointerType, interface: kind, target, prevented }) =>
    console.log(`      ${title}: ${kind}, detail ${detail}, pointerId ${pointerId}, pointerType ${JSON.stringify(pointerType)}, ` +
      `target "${target}", defaultPrevented ${prevented}`);

  /** Scrolls the element into view and returns its middle, or the point at `dx`, `dy` from its left top corner. */
  const point = (selector, dx, dy) => run((selector, dx, dy) => {
    const el = document.querySelector(selector);
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const { x, y, width, height } = el.getBoundingClientRect();
    return { x: Math.round(x + (dx ?? width / 2)), y: Math.round(y + (dy ?? height / 2)) };
  }, selector, dx, dy);

  const pointer = (pointerType, actions) =>
    perform([{ type: 'pointer', id: pointerType, parameters: { pointerType }, actions }]);
  const move = ({ x, y }, duration = 0) => ({ type: 'pointerMove', x, y, duration, origin: 'viewport' });
  const down = { type: 'pointerDown', button: 0 };
  const up = { type: 'pointerUp', button: 0 };
  /** Presses and moves in steps. The first one is a single pixel: less than the threshold, where a browser starts a selection. */
  async function hold(from, dx, dy, type = 'mouse') {
    const steps = [0.2, 0.4, 0.6, 0.8, 1].map((part) => ({ x: from.x + Math.round(dx * part), y: from.y + Math.round(dy * part) }));
    const first = { x: from.x + Math.sign(dx), y: from.y + (dx ? 0 : Math.sign(dy)) };
    await pointer(type, [move(from), down, move(first, 16), ...steps.map((step) => move(step, 16))]);
    await settle();
  }
  async function release(type = 'mouse') {
    await pointer(type, [up]);
    await settle();
  }
  async function drag(from, dx, dy, type) {
    await hold(from, dx, dy, type);
    await release(type);
  }
  async function click(selector, type = 'mouse') {
    await pointer(type, [move(await point(selector)), down, up]);
    await settle();
  }
  async function press(key, { shift = false } = {}) {
    const stroke = [{ type: 'keyDown', value: KEYS[key] }, { type: 'keyUp', value: KEYS[key] }];
    const actions = shift ? [{ type: 'keyDown', value: KEYS.Shift }, ...stroke, { type: 'keyUp', value: KEYS.Shift }] : stroke;
    await perform([{ type: 'key', id: 'keyboard', actions }]);
    await settle();
  }

  async function check(title, body) {
    try {
      await openPage();
      await body();
      assert.deepEqual(await seen('error'), [], 'errors on the page');
      console.log(`ok    ${title}`);
    } catch (error) {
      failed++;
      console.log(`FAIL  ${title}\n      ${error.message.replace(/\n/g, '\n      ')}`);
      // Nothing may stay pressed for the next check.
      await pointer('mouse', [up]).catch(() => {});
    }
  }

  await check('a mouse drags a block by its text: exact distance, no selection, no user-select left', async () => {
    await hold(await point(`${area('basic')} .vdr`), 60, 40);
    assert.equal(await text('model'), '80 60 200 100');
    assert.equal(await selection(), '', 'selection during the drag');
    assert.equal(await userSelect(), 'none');
    assert.equal((await seen('gotpointercapture')).length, 1, 'the pointer is captured');
    await release();
    assert.equal(await text('model'), '80 60 200 100');
    assert.deepEqual(await box('basic'), [80, 60, 200, 100]);
    assert.equal(await selection(), '', 'selection after the drag');
    assert.equal(await userSelect(), '');
  });

  await check('the user-select of the page itself comes back after a drag', async () => {
    await run(() => document.documentElement.style.setProperty('-webkit-user-select', 'text', 'important'));
    const before = await run(() => document.documentElement.getAttribute('style'));
    await hold(await point(`${area('basic')} .vdr`), 30, 0);
    assert.equal(await userSelect(), 'none');
    await release();
    assert.equal(await run(() => document.documentElement.getAttribute('style')), before);
  });

  await check('handles resize a block', async () => {
    await click(`${area('basic')} .vdr`);
    await drag(await point(`${area('basic')} .vdr-stick-br`), 40, 20);
    assert.equal(await text('model'), '20 20 240 120', 'bottom right');
    await drag(await point(`${area('basic')} .vdr-stick-ml`), 30, 0);
    assert.equal(await text('model'), '50 20 210 120', 'left');
    assert.deepEqual(await box('basic'), [50, 20, 210, 120]);
    assert.equal(await selection(), '');
    assert.equal(await userSelect(), '');
  });

  await check('text is selected in a field and outside of dragHandle, and the block stays', async () => {
    await click(area('input'));
    await perform([{ type: 'key', id: 'keyboard', actions: [...'hello'].flatMap((value) => [{ type: 'keyDown', value }, { type: 'keyUp', value }]) }]);
    // Below the press area of the corner handle, which takes 12 pixels inside the block.
    await drag(await point(area('input'), 60, 15), -58, 0);
    const chosen = await run((selector) => {
      const el = document.querySelector(selector);
      return el.value.slice(el.selectionStart, el.selectionEnd);
    }, area('input'));
    assert.ok(chosen.length > 3, `selected in the field: "${chosen}"`);
    assert.deepEqual(await box('content'), [20, 10, 260, 170]);

    await drag(await point(`${area('handle')} p`, 20), 100, 0);
    assert.ok((await selection()).length > 3, `selected in the text: "${await selection()}"`);
    assert.deepEqual(await box('handle'), [20, 20, 200, 120]);
    // Not in the middle: the press area of the top handle is there.
    await drag(await point(`${area('handle')} .bar`, 60), 25, 15);
    assert.deepEqual(await box('handle'), [45, 35, 200, 120], 'dragged by dragHandle');
  });

  await check('a button is clicked without a movement and is not clicked after a drag', async () => {
    await click(area('button'));
    assert.equal(await text('button'), 'Button 1');
    assert.deepEqual(await box('content'), [20, 10, 260, 170]);
    await drag(await point(area('button')), 30, 20);
    assert.deepEqual(await box('content'), [50, 30, 260, 170]);
    const clicks = await seen('click');
    show('plain click', clicks[0]);
    if (clicks[1]) show('click after a drag', clicks[1]);
    else console.log('      click after a drag: the browser has not sent it');
    assert.equal(await text('button'), 'Button 1', 'no press after a drag');
    assert.equal(await run(() => window.reached), 1, 'clicks that reached the page');
    await click(area('button'));
    assert.equal(await text('button'), 'Button 2', 'the next click works');
  });

  await check('a drag released outside the block sends no click to the page', async () => {
    await drag(await point(`${area('limited')} .vdr`), 0, 180);
    assert.deepEqual(await box('limited'), [40, 120, 100, 80]);
    const [after] = await seen('click');
    if (after) show('click after a drag', after);
    else console.log('      click after a drag: the browser has not sent it');
    assert.equal(await run(() => window.reached), 0);
  });

  await check('a block is dragged by a link and by a picture, the link is not opened', async () => {
    await drag(await point(area('link')), 30, 10);
    assert.deepEqual(await box('content'), [50, 20, 260, 170], 'by the link');
    const [after] = await seen('click');
    if (after) show('click after a drag', after);
    else console.log('      click after a drag: the browser has not sent it');
    await drag(await point(area('picture')), 20, 5);
    assert.deepEqual(await box('content'), [70, 25, 260, 170], 'by the picture');
    const native = await seen('dragstart');
    console.log(`      native dragstart: ${native.length ? native.map((e) => `"${e.target}", defaultPrevented ${e.prevented}`).join('; ') : 'none'}`);
    assert.ok(native.every(({ prevented }) => prevented));
    assert.deepEqual(await seen('pointercancel'), []);
    assert.equal(await text('link'), 'Link 0');
    assert.equal(await run(() => location.hash), '');
    await click(area('link'));
    assert.equal(await text('link'), 'Link 1');
    assert.equal(await run(() => location.hash), '#link', 'a plain click opens the link');
  });

  await check('keyboard: arrows, Shift, a handle, Escape', async () => {
    await run((selector) => document.querySelector(selector).focus(), `${area('basic')} .vdr`);
    await press('Right');
    assert.equal(await text('model'), '21 20 200 100');
    await press('Down', { shift: true });
    assert.equal(await text('model'), '21 30 200 100');
    await run((selector) => document.querySelector(selector).focus(), `${area('basic')} .vdr-stick-br`);
    await press('Right', { shift: true });
    await press('Up');
    assert.equal(await text('model'), '21 30 210 99');
    await sleep(400);
    assert.equal(await run((selector) => document.querySelector(selector).textContent, `${area('basic')} [aria-live]`), 'x 21, y 30, width 210, height 99');
    await press('Escape');
    assert.equal(await text('model'), '20 20 200 100');
  });

  await check('Tab goes to the block and then to its handles', async () => {
    assert.equal(await run(() => document.hasFocus()), true, 'the page is active');
    const focused = () => run(() => document.activeElement.getAttribute('aria-label'));
    await press('Tab');
    assert.equal(await focused(), 'Basic block');
    await press('Tab');
    assert.equal(await focused(), 'Resize from top left');
  });

  await check('Escape in the middle of a drag returns the block', async () => {
    await hold(await point(`${area('basic')} .vdr`), 70, 30);
    assert.equal(await text('model'), '90 50 200 100');
    await press('Escape');
    assert.equal(await text('model'), '20 20 200 100');
    assert.equal(await userSelect(), '');
    await release();
    assert.equal(await text('model'), '20 20 200 100');
    assert.equal(await run(() => window.reached), 0, 'clicks that reached the page');
    await drag(await point(`${area('basic')} .vdr`), 10, 10);
    assert.equal(await text('model'), '30 30 200 100', 'the next drag works');
  });

  if (!touch) return;
  await check('touch from the browser automation: a drag, a tap on a button', async () => {
    await drag(await point(`${area('basic')} .vdr`), 40, 48, 'touch');
    assert.equal(await text('model'), '60 68 200 100');
    await click(area('button'), 'touch');
    assert.equal(await text('button'), 'Button 1');
    await drag(await point(area('button')), 30, 20, 'touch');
    assert.deepEqual(await box('content'), [50, 30, 260, 170]);
    const clicks = await seen('click');
    for (const event of clicks) show('click', event);
    assert.equal(await text('button'), 'Button 1');
  });
}
