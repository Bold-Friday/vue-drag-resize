/**
 * Random sequences of what a user, the page and the layout can do to one block. After every action the rules that must always
 * hold are checked. The seeds are fixed, so a failure repeats; the message has the seed and the whole sequence. Results that are
 * counted without the library are in sequences2.test.ts.
 */
import { afterEach, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { key, layout, mountBlock, observers, pointer, pointerClick, resizeParent } from './helpers';

type Rect = { left: number; top: number; width: number; height: number };
type Side = 'x' | 'y' | 'w' | 'h';
const SIDES: Side[] = ['x', 'y', 'w', 'h'];
/** With other seeds a rare failure is not real: happy-dom does not understand a position like `7e-15px`, browsers do. */
const ROUNDS = 130;

/** A small generator of random numbers (mulberry32). */
function randomFrom(seed: number) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return { int, chance: (part: number) => next() < part, pick: <T>(list: readonly T[]) => list[int(0, list.length - 1)]! };
}

/** The kinds of pages. */
const OWNERS = {
  'v-model that accepts everything': (value: number) => value,
  'v-model with a limit in the handler': (value: number, side: Side) => Math.min(value, { x: 220, y: 150, w: 180, h: 160 }[side]),
  'v-model that rounds down to tens': (value: number) => Math.floor(value / 10) * 10,
  'plain props, saved when a gesture ends': null,
};

async function flush() {
  for (let i = 0; i < 8; i++) await nextTick();
}

async function run(accept: (typeof OWNERS)[keyof typeof OWNERS], seed: number) {
  const { int, chance, pick } = randomFrom(seed);
  const steps: string[] = [];
  const log: { name: string; rect: Rect }[] = [];
  const listen = vi.spyOn(document, 'addEventListener');
  const unlisten = vi.spyOn(document, 'removeEventListener');
  /** Types of the listeners that are still on the document. */
  const listening = () =>
    listen.mock.calls
      .filter(([type, listener, options]) =>
        !(options as AddEventListenerOptions).signal?.aborted
        && !unlisten.mock.calls.some(([t, l]) => t === type && l === listener))
      .map(([type]) => type);

  layout.parent = { w: 500, h: 400 };
  const initial: Record<string, unknown> = {
    x: int(0, 200), y: int(0, 200), w: int(60, 180), h: int(60, 160), isActive: true,
    parentLimitation: chance(0.75), aspectRatio: chance(0.25), snapToGrid: chance(0.25), gridX: 20, gridY: 15,
    parentScaleX: pick([1, 1, 0.7]), axis: pick(['both', 'both', 'x', 'y']),
  };
  steps.push(JSON.stringify(initial));
  const { el, vm, props, handle, box, wrapper } = mountBlock(initial);
  let willCancel = false;
  const cancelIfAsked = () => {
    if (!willCancel) return;
    willCancel = false;
    vm.cancel();
  };
  for (const name of ['dragstart', 'dragging', 'dragstop', 'resizestart', 'resizing', 'resizestop']) {
    props[`on${name[0]!.toUpperCase()}${name.slice(1)}`] = (rect: Rect) => {
      log.push({ name, rect });
      cancelIfAsked();
      if (!accept && name.endsWith('stop')) Object.assign(props, { x: rect.left, y: rect.top, w: rect.width, h: rect.height });
    };
  }
  if (accept) {
    for (const side of SIDES) {
      props[`onUpdate:${side}`] = (value: number) => {
        props[side] = accept(value, side);
        cancelIfAsked();
      };
    }
  }
  await flush();

  /** The numbers on the screen as whole ones: the given one where it is the same number rounded. happy-dom cuts off the 7th digit. */
  const screen = (whole: unknown[]) =>
    box().map((value, i) => (Math.abs(value - Number(whole[i])) < 0.500002 ? whole[i] : Math.round(value)));
  const check = (what: string, actual: unknown, expected: unknown) =>
    expect(actual, `${what}; seed ${seed}\n${steps.join('\n')}\n`).toEqual(expected);
  let seen = 0;
  function checkRules() {
    const model = SIDES.map((side) => props[side]);
    if (accept) check('the model is what is on the screen', model, screen(model));
    if (props.parentLimitation) {
      const [left, top, width, height] = box() as [number, number, number, number];
      const inside = left >= 0 && top >= 0 && left + width <= layout.parent.w + 1e-6 && top + height <= layout.parent.h + 1e-6;
      check(`[${box()}] is inside ${layout.parent.w} x ${layout.parent.h}`, inside, true);
    }
  }

  let at: [number, number] = [0, 0];
  let down = false;
  let isObserverLate = false;
  let isPair = false;
  const target = () => (chance(0.5) ? el : handle(pick(['tl', 'tm', 'tr', 'mr', 'br', 'bm', 'bl', 'ml'])));
  /** The browser reports every movement before the release, so another place in the release itself means nothing. */
  const release = async (type: string) => {
    down = false;
    const before = box();
    pointer(document.body, type, at[0] + int(0, 5), at[1]);
    if (isPair) return;
    await flush();
    if (!accept) return;
    check('a release does not move the block', box(), before);
    check('or send movements', log.slice(seen).filter(({ name }) => /ing$/.test(name)), []);
  };
  const actions: [string, () => unknown][] = [
    ['press', () => {
      const on = target();
      at = [0, 0];
      down = true;
      steps.push(`  on ${on.className.match(/vdr-stick-\w\w/)?.[0] ?? 'the body'}`);
      pointer(on, 'pointerdown', ...at);
    }],
    ['move', () => {
      at = [at[0] + int(-90, 90), at[1] + int(-90, 90)];
      steps.push(`  to ${at}`);
      if (down) pointer(document.body, 'pointermove', ...at);
    }],
    ['release', () => release('pointerup')],
    ['pointercancel', () => release('pointercancel')],
    ['cancel()', () => vm.cancel()],
    ['cancel() by the next listener', () => (willCancel = true)],
    ['Escape', () => key(target(), 'Escape')],
    ['arrow', () => {
      const name = pick(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
      const shiftKey = chance(0.5);
      const on = target();
      steps.push(`  ${shiftKey ? 'Shift+' : ''}${name} on ${on.className.match(/vdr-stick-\w\w/)?.[0] ?? 'the body'}`);
      return key(on, name, { shiftKey });
    }],
    ['props', () => {
      const values = { x: int(-50, 450), y: int(-50, 350), w: int(20, 550), h: int(20, 450) };
      const changed = chance(0.3) ? values : { [pick(SIDES)]: int(0, 400) };
      steps.push(`  ${JSON.stringify(changed)}`);
      Object.assign(props, changed);
    }],
    ['parent', () => {
      const size = [int(80, 600), int(80, 500)] as const;
      steps.push(`  ${size.join(' x ')}`);
      return resizeParent(...size);
    }],
    ['parent, before the observer has reported it', () => {
      layout.parent = { w: int(80, 600), h: int(80, 500) };
      steps.push(`  ${layout.parent.w} x ${layout.parent.h}`);
      isObserverLate = true;
    }],
    ['switch', () => {
      const name = pick(['parentLimitation', 'aspectRatio', 'snapToGrid']);
      props[name] = !props[name];
      steps.push(`  ${name} ${props[name]}`);
    }],
    ['scale', () => {
      props.parentScaleX = pick([0.7, 1, 2]);
      steps.push(`  ${props.parentScaleX}`);
    }],
    ['axis', () => {
      props.axis = pick(['both', 'x', 'y', 'none']);
      steps.push(`  ${props.axis}`);
    }],
  ];
  /** Two actions together: the second one comes before Vue has updated the page. */
  const act = async (...pair: (() => (typeof actions)[number])[]) => {
    isPair = pair.length > 1;
    const report = isObserverLate;
    isObserverLate = false;
    const wasSeen = log.length;
    const done = pair.map((choose) => {
      const [name, action] = choose();
      steps.push(isPair ? `${name} (without a pause)` : name);
      return action();
    });
    const isActing = /vdr--(dragging|resizing)/.test(el.className);
    await Promise.all(done);
    await flush();
    if (isActing || /vdr--(dragging|resizing)/.test(el.className)) check('a gesture has sent its start', log.length > 0, true);
    const stop = log.slice(wasSeen).filter(({ name }) => name.endsWith('stop')).at(-1);
    const result = stop && Object.values(stop.rect);
    if (result && !isPair) check(`${stop.name} is what is on the screen`, result, screen(result));
    seen = log.length;
    if (report) await resizeParent(layout.parent.w, layout.parent.h);
    await flush();
    if (!isObserverLate) checkRules();
  };

  const [press, move] = actions as [(typeof actions)[number], (typeof actions)[number]];
  for (let i = int(4, 12); i > 0; i--) {
    const next = () => (chance(0.5) ? (down ? move : press) : pick(actions));
    if (chance(0.25)) await act(next, next);
    else await act(next);
  }
  await act(() => ['the last release', () => release('pointerup')]);

  const names = log.map(({ name }) => name).join(' ');
  check('every start has its end', names.replace(/dragstart( dragging)* dragstop|resizestart( resizing)* resizestop/g, '').trim(), '');
  await flush();
  check('no events without a new action', log.length, seen);
  check('selection of text', document.documentElement.style.getPropertyValue('user-select'), '');
  check('classes', /vdr--(dragging|resizing)/.test(el.className), false);
  const outside = document.body.appendChild(document.createElement('button'));
  check('a click outside', pointerClick(outside), true);
  outside.remove();
  if (chance(0.5)) {
    // Removed in the middle of a gesture, or right after a key.
    pointer(el, 'pointerdown');
    pointer(document.body, 'pointermove', 30, 30);
  } else void key(el, 'ArrowRight');
  wrapper.unmount();
  const sent = log.length;
  pointer(document.body, 'pointermove', 60, 60);
  pointer(document.body, 'pointerup', 60, 60);
  await flush();
  await new Promise((resolve) => setTimeout(resolve)); // the click after a drag is swallowed until the next task
  check('no events after the removal', log.length, sent);
  check('selection of text after the removal', document.documentElement.style.getPropertyValue('user-select'), '');
  check('listeners of the document after the removal', listening(), []);
  check('observers after the removal', observers.size, 0);
  listen.mockRestore();
  unlisten.mockRestore();
  return names.split(' ').filter((name) => name.endsWith('start')).length;
}

afterEach(() => vi.restoreAllMocks());

it.each(Object.keys(OWNERS) as (keyof typeof OWNERS)[])('random sequences: %s', async (owner) => {
  let gestures = 0;
  for (let seed = 1; seed <= ROUNDS; seed++) gestures += await run(OWNERS[owner], seed);
  expect(gestures, 'the sequences do have gestures').toBeGreaterThan(ROUNDS);
});
