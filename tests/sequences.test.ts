/**
 * Random sequences of what a user, the page and the layout can do to one block. After every action the rules that must always
 * hold are checked. The seeds are fixed, so a failure repeats; the message has the seed and the whole sequence. Results that are
 * counted without the library are in sequences2.test.ts.
 */
import { expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { capture, key, layout, mountBlock, observers, pointer, pointerClick, resizeContent, resizeParent } from './helpers';

type Rect = { left: number; top: number; width: number; height: number };
type Side = 'x' | 'y' | 'w' | 'h';
const SIDES: Side[] = ['x', 'y', 'w', 'h'];
/**
 * With other seeds a rare failure is not real: happy-dom does not understand a position like `7e-15px`, browsers do. If a change
 * of the generator meets such a seed, take another `FIRST`.
 */
const ROUNDS = 130;
const FIRST = 401;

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

/** `undo` gets what has to be cleaned up after a failure too. */
async function run(accept: (typeof OWNERS)[keyof typeof OWNERS], seed: number, undo: (() => void)[]) {
  const { int, chance, pick } = randomFrom(seed);
  const steps: string[] = [];
  const log: { name: string; rect: Rect; type?: string }[] = [];
  const listen = vi.spyOn(document, 'addEventListener');
  const unlisten = vi.spyOn(document, 'removeEventListener');
  const observe = vi.spyOn(MutationObserver.prototype, 'observe');
  const disconnect = vi.spyOn(MutationObserver.prototype, 'disconnect');
  undo.push(() => vi.restoreAllMocks());
  /** Plays calls that add and remove in the order in which they came. Returns what is left. */
  const left = <T>(added: { mock: { invocationCallOrder: number[] } }, items: T[], removed: typeof added, gone: T[], same: (a: T, b: T) => boolean) => {
    const calls = [
      ...items.map((item, i) => ({ item, order: added.mock.invocationCallOrder[i]!, isAdded: true })),
      ...gone.map((item, i) => ({ item, order: removed.mock.invocationCallOrder[i]!, isAdded: false })),
    ].sort((a, b) => a.order - b.order);
    return calls.reduce<T[]>((list, { item, isAdded }) => {
      const others = list.filter((other) => !same(other, item));
      return isAdded ? [...others, item] : others;
    }, []);
  };
  /** Types of the listeners that are still on the document. */
  const listening = () =>
    left(listen, listen.mock.calls, unlisten, unlisten.mock.calls as typeof listen.mock.calls, (a, b) => a[0] === b[0] && a[1] === b[1])
      .filter(([, , options]) => !(options as AddEventListenerOptions).signal?.aborted)
      .map(([type]) => type);
  const mutationObservers = () =>
    left(observe, observe.mock.contexts, disconnect, disconnect.mock.contexts, (a, b) => a === b).length;

  layout.parent = { w: 500, h: 400 };
  layout.content = { w: 120, h: 40 };
  const initial: Record<string, unknown> = {
    x: int(0, 200), y: int(0, 200), w: int(60, 180), h: int(60, 160), isActive: true,
    parentLimitation: chance(0.75), aspectRatio: chance(0.25), snapToGrid: chance(0.25), gridX: 20, gridY: 15,
    parentScaleX: pick([1, 1, 0.7]), axis: pick(['both', 'both', 'x', 'y']),
    // The block itself, so that it can still be dragged by the body.
    dragHandle: chance(0.2) ? '.vdr' : undefined,
  };
  if (chance(0.3)) {
    initial.w = 'auto';
    // Close to the right edge, but inside: a correction before the page listens would be lost.
    layout.parent.w = int(150, 350);
    initial.x = layout.parent.w - 120 - int(0, 30);
  }
  if (chance(0.15)) initial.h = 'auto';
  steps.push(JSON.stringify(initial));
  const { el, vm, props, handle, box: styles, wrapper } = mountBlock(initial, () => h('input'));

  undo.push(() => el.isConnected && wrapper.unmount());
  await flush();

  // The content of an `auto` block shows the position: its size depends on it. After too many measurements it stays the same, so
  // that a mistake in the library does not hang the test.
  const content = el.querySelector<HTMLElement>('.vdr-content')!;
  let measurements = 0;
  let frozen: number[] | null = null;
  const sizeOf = (side: 'width' | 'height') => {
    const fixed = parseFloat(content.style[side]);
    if (!Number.isNaN(fixed)) return fixed;
    if (frozen) return frozen[side === 'width' ? 0 : 1]!;
    const own = side === 'width' ? 40 + (Math.abs(Number(props.x)) % 5) * 25 : 40 + (Math.abs(Number(props.y)) % 3) * 20;
    return Math.min(own, parseFloat(content.style[side === 'width' ? 'maxWidth' : 'maxHeight']) || Infinity);
  };
  for (const [name, side] of [['offsetWidth', 'width'], ['offsetHeight', 'height']] as const) {
    Object.defineProperty(content, name, {
      configurable: true,
      get: () => {
        if (++measurements > 60) frozen ??= [sizeOf('width'), sizeOf('height')];
        return sizeOf(side);
      },
    });
  }
  const box = () => [...styles().slice(0, 2), sizeOf('width'), sizeOf('height')];
  /** The browser reports a new size of the content once per frame. */
  let reported = '';
  async function reportContent() {
    for (let frame = 0; frame < 20; frame++) {
      const size = [sizeOf('width'), sizeOf('height')] as const;
      if (reported === String(size)) return true;
      reported = String(size);
      await resizeContent(...size);
      await flush();
    }
    return false;
  }

  /** The order of what the user does. A key must not act after something newer. */
  const times = new WeakMap<Event, number>();
  let time = 0;
  let leftAt = 0;
  const stamp = (event: Event) => {
    times.set(event, ++time);
    if (event.type === 'focusout') leftAt = time;
  };
  for (const type of ['keydown', 'pointerdown', 'pointermove', 'pointerup', 'focusout']) {
    window.addEventListener(type, stamp, true);
    undo.push(() => window.removeEventListener(type, stamp, true));
  }
  const outdated: string[] = [];
  let startedAt = 0;
  let willCancel = false;
  const cancelIfAsked = () => {
    if (!willCancel) return;
    willCancel = false;
    vm.cancel();
  };
  for (const name of ['dragstart', 'dragging', 'dragstop', 'resizestart', 'resizing', 'resizestop']) {
    props[`on${name[0]!.toUpperCase()}${name.slice(1)}`] = (rect: Rect, event?: Event) => {
      log.push({ name, rect, type: event?.type });
      if (name.endsWith('start')) {
        const at = times.get(event!)!;
        if (at < startedAt) outdated.push('a key after a newer gesture');
        if (event!.type === 'keydown' && at < leftAt) outdated.push('a key after the focus has left');
        startedAt = at;
      }
      cancelIfAsked();
      if (!accept && name.endsWith('stop')) Object.assign(props, {
        x: rect.left, y: rect.top,
        w: content.style.width === 'auto' ? 'auto' : rect.width, h: content.style.height === 'auto' ? 'auto' : rect.height,
      });
    };
  }
  if (accept) {
    for (const side of SIDES) {
      props[`onUpdate:${side}`] = (value: number | 'auto') => {
        props[side] = value === 'auto' ? value : accept(value, side);
        cancelIfAsked();
      };
    }
  }
  await flush();
  await reportContent();

  /** The numbers on the screen as whole ones: the given one where it is the same number rounded. happy-dom cuts off the 7th digit. */
  const screen = (whole: unknown[]) =>
    box().map((value, i) => (Math.abs(value - Number(whole[i])) < 0.500002 ? whole[i] : Math.round(value)));
  const check = (what: string, actual: unknown, expected: unknown) =>
    expect(actual, `${what}; seed ${seed}\n${steps.join('\n')}\n`).toEqual(expected);
  let seen = 0;
  function checkRules() {
    const model = SIDES.map((side, i) => (props[side] === 'auto' ? box()[i] : props[side]));
    const modes = [content.style.width === 'auto', content.style.height === 'auto'];
    if (accept) check('the model has `auto` where the screen has it', [props.w === 'auto', props.h === 'auto'], modes);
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
  /** Arrow keys that nothing can stop: each has to be a step. */
  let certain = 0;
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
    ['a whole drag', () => {
      const [dx, dy] = [int(-60, 60), int(-60, 60)];
      steps.push(`  by ${dx},${dy}`);
      if (down) return;
      pointer(target(), 'pointerdown');
      pointer(document.body, 'pointermove', dx, dy);
      pointer(document.body, 'pointerup', dx, dy);
    }],
    ['a handle there and back', () => {
      const [on, distance] = [pick(['tl', 'tr', 'mr', 'bm', 'br']), int(1, 40)];
      steps.push(`  ${on} by ${distance}`);
      if (down) return;
      pointer(handle(on), 'pointerdown');
      pointer(document.body, 'pointermove', distance, distance);
      pointer(document.body, 'pointermove');
      down = true;
      at = [0, 0];
    }],
    ['focus', () => {
      const on = pick([el, el.querySelector('input')!, handle('mr'), handle('tl')]);
      steps.push(`  on ${on.tagName} ${on.className}`);
      on.focus();
    }],
    ['arrow', () => {
      const name = pick(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
      const shiftKey = chance(0.5);
      const on = target();
      steps.push(`  ${shiftKey ? 'Shift+' : ''}${name} on ${on.className.match(/vdr-stick-\w\w/)?.[0] ?? 'the body'}`);
      if (chance(0.5)) on.focus();
      const along = name === 'ArrowLeft' || name === 'ArrowRight' ? 'x' : 'y';
      if (on === el && !down && !props.parentLimitation && [along, 'both'].includes(props.axis as string)) certain++;
      return key(on, name, { shiftKey });
    }],
    ['props', () => {
      const values = { x: int(-50, 450), y: int(-50, 350), w: int(20, 550), h: int(20, 450) };
      const changed = chance(0.3) ? values : chance(0.2) ? { [pick(['w', 'h'])]: 'auto' } : { [pick(SIDES)]: int(0, 400) };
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
  const BY_USER = ['press', 'move', 'release', 'pointercancel', 'cancel()', 'Escape', 'arrow', 'a whole drag', 'a handle there and back', 'focus'];
  /** Several actions together: the next one comes before Vue has updated the page. */
  const act = async (...choices: (() => (typeof actions)[number])[]) => {
    isPair = choices.length > 1;
    const report = isObserverLate;
    isObserverLate = false;
    const wasSeen = log.length;
    const before = String(box());
    const names: string[] = [];
    measurements = certain = 0;
    const done = choices.map((choose) => {
      const [name, action] = choose();
      names.push(name);
      steps.push(isPair ? `${name} (without a pause)` : name);
      return action();
    });
    await Promise.all(done);
    await flush();
    // A chain that never ends does not let the next task come, until the size is frozen.
    if (content.style.width === 'auto' || content.style.height === 'auto') await new Promise((resolve) => setTimeout(resolve));
    check('the measuring ends', frozen, null);
    const news = log.slice(wasSeen);
    const last = news.at(-1);
    // For an `auto` side the last word has the observer, see below.
    const sizes = (numbers: unknown[]) => numbers.filter((_, i) => i < 2 || !['width', 'height'].some((side, n) => n === i - 2 && content.style[side as 'width'] === 'auto'));
    // A release does not wait. In the tick of the last movement the page has not answered to that movement yet.
    const isEarly = last?.type?.startsWith('pointer') && (isPair || names[0] === 'a whole drag') && accept?.(777, 'x') !== 777;
    // A page that saves in the end event changes the text there, so the size may be another one after it.
    const isChangedByEnd = !accept && (content.style.width === 'auto' || content.style.height === 'auto');
    if (last?.name.endsWith('stop') && !isEarly && !isChangedByEnd && names.every((name) => BY_USER.includes(name))) {
      const result = Object.values(last.rect);
      check(`${last.name} is what is on the screen`, sizes(result), sizes(screen(result)));
    }
    if (!report && names.every((name) => BY_USER.includes(name)) && String(box()) !== before) check('a step sends events', news.length > 0, true);
    if (names.every((name) => name === 'arrow') && certain === names.length) {
      check('every key is a step', news.filter(({ name }) => name === 'dragstart').length, certain);
    }
    check('no key acts after something newer', outdated, []);
    seen = log.length;
    if (report) await resizeParent(layout.parent.w, layout.parent.h);
    await flush();
    if (isObserverLate) return;
    check('the size of the content comes to rest', await reportContent(), true);
    checkRules();
  };

  const [press, move] = actions as [(typeof actions)[number], (typeof actions)[number]];
  for (let i = int(4, 12); i > 0; i--) {
    const next = () => (chance(0.5) ? (down ? move : press) : pick(actions));
    const named = (...names: string[]) => () => {
      const chosen = pick(names);
      return actions.find(([name]) => name === chosen)!;
    };
    const arrow = named('arrow');
    // Code can send several keys before the page has answered to the first one.
    if (chance(0.15)) await act(arrow, arrow, named('focus', 'a whole drag', 'arrow', 'Escape', 'props'));
    else if (chance(0.1)) await act(named('a handle there and back')).then(() => act(named('cancel()', 'Escape')));
    else if (chance(0.3)) await act(...Array.from({ length: int(2, 4) }, () => next));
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
  const captured = capture.length;
  if (chance(0.2)) {
    // Removed by a listener of another block, before the press comes to the handle.
    const other = mountBlock({ isActive: true, onDeactivated: () => wrapper.unmount() });
    undo.push(() => other.wrapper.unmount());
    const on = target();
    steps.push('another block removes this one');
    pointer(on, 'pointerdown');
    pointer(document.body, 'pointermove', 30, 30);
    check('selection of text after a press on a removed block', document.documentElement.style.getPropertyValue('user-select'), '');
    check('the pointer is not captured', capture.length, captured);
    pointer(document.body, 'pointerup', 30, 30);
    other.wrapper.unmount();
    undo.pop();
  } else if (chance(0.5)) {
    // Removed in the middle of a gesture, or right after a key.
    pointer(el, 'pointerdown');
    pointer(document.body, 'pointermove', 30, 30);
  } else void key(el, 'ArrowRight');
  if (el.isConnected) wrapper.unmount();
  const sent = log.length;
  pointer(document.body, 'pointermove', 60, 60);
  pointer(document.body, 'pointerup', 60, 60);
  await flush();
  await new Promise((resolve) => setTimeout(resolve)); // the click after a drag is swallowed until the next task
  check('no events after the removal', log.length, sent);
  check('selection of text after the removal', document.documentElement.style.getPropertyValue('user-select'), '');
  check('listeners of the document after the removal', listening(), []);
  check('observers after the removal', [observers.size, mutationObservers()], [0, 0]);
  return names.split(' ').filter((name) => name.endsWith('start')).length;
}

it.each(Object.keys(OWNERS) as (keyof typeof OWNERS)[])('random sequences: %s', async (owner) => {
  let gestures = 0;
  for (let seed = FIRST; seed < FIRST + ROUNDS; seed++) {
    const undo: (() => void)[] = [];
    try {
      gestures += await run(OWNERS[owner], seed, undo);
    } finally {
      undo.reverse().forEach((step) => step());
    }
  }
  expect(gestures, 'the sequences do have gestures').toBeGreaterThan(ROUNDS);
  // A slow machine on CI needs more than the usual 5 seconds. A test that has run out of time goes on in the background, and its
  // listeners make the next one fail too.
}, 60_000);
