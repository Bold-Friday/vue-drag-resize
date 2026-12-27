import {
  computed,
  getCurrentInstance,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  readonly,
  ref,
  shallowRef,
  toValue,
  watch,
  type ComputedRef,
  type CSSProperties,
  type HTMLAttributes,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue';
import { fitRect, handleGaps, moveRect, resizeRect, sideX, sideY, type Bounds, type Grid, type Rect } from './geometry';
import type { Axis, DragResizeEmits, DragResizeMethods, DragResizeProps, DragResizeRect, GestureEvent, Handle, Size } from './types';

export const ALL_HANDLES: Handle[] = ['tl', 'tm', 'tr', 'mr', 'br', 'bm', 'bl', 'ml'];

/** Default values, shared by the component and `useDragResize()`. */
export const DEFAULTS = {
  isActive: false,
  preventActiveBehavior: false,
  isDraggable: true,
  isResizable: true,
  aspectRatio: false,
  parentLimitation: false,
  snapToGrid: false,
  gridX: 50,
  gridY: 50,
  parentW: 0,
  parentH: 0,
  parentScaleX: 1,
  parentScaleY: 1,
  w: 200,
  h: 200,
  minw: 50,
  minh: 50,
  maxw: Infinity,
  maxh: Infinity,
  x: 0,
  y: 0,
  z: 'auto',
  axis: 'both',
  dragThreshold: 3,
  keyboard: true,
} as const satisfies DragResizeProps;

/** Options of `useDragResize()`: the component's props, except those that only affect its own markup. */
export type UseDragResizeOptions = Omit<DragResizeProps, 'stickSize' | 'contentClass'>;

/** Receives every event of `useDragResize()`, with the same names and arguments as the component's events. */
export type DragResizeEmit = <K extends keyof DragResizeEmits>(event: K, ...args: DragResizeEmits[K]) => void;

/** What `useDragResize()` returns. */
export interface UseDragResizeReturn extends DragResizeMethods {
  /** Template ref of the outer element, which carries the position. */
  root: Ref<HTMLElement | null>;
  /** Template ref of the inner element, which carries the size. */
  content: Ref<HTMLElement | null>;
  /** Position and size, the same numbers as in the events. */
  rect: ComputedRef<DragResizeRect>;
  isActive: Readonly<Ref<boolean>>;
  isDragging: Readonly<Ref<boolean>>;
  isResizing: Readonly<Ref<boolean>>;
  /**
   * Style, ARIA attributes and listeners of the outer element. The element must be absolutely positioned.
   * @example <div ref="root" v-bind="rootAttrs">
   */
  rootAttrs: ComputedRef<HTMLAttributes>;
  /**
   * Style of the inner element.
   * @example <div ref="content" v-bind="contentAttrs">
   */
  contentAttrs: ComputedRef<HTMLAttributes>;
  /**
   * Style, ARIA attributes and listeners of one resize handle. Show the handles while `isActive` is true.
   * @example <div v-for="handle in handles" v-bind="handleAttrs(handle)">
   */
  handleAttrs(handle: Handle): HTMLAttributes;
  /** What to tell a screen reader after a change from the keyboard. Put it into an element with `aria-live="polite"`. */
  announcement: Readonly<Ref<string>>;
}

type Side = keyof Rect;
const SIDES: Side[] = ['x', 'y', 'w', 'h'];

/** What a drag changes. */
const MOVED: Record<Axis, Side[]> = { both: ['x', 'y'], x: ['x'], y: ['y'], none: [] };

/** A press on a field belongs to the field. Buttons and links can be both pressed and dragged. */
const FIELDS = 'input, textarea, select, option, [contenteditable]:not([contenteditable="false"])';

const ARROWS: Record<string, [dx: number, dy: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const HANDLE_LABELS: Record<Handle, string> = {
  tl: 'Resize from top left',
  tm: 'Resize from top',
  tr: 'Resize from top right',
  mr: 'Resize from right',
  br: 'Resize from bottom right',
  bm: 'Resize from bottom',
  bl: 'Resize from bottom left',
  ml: 'Resize from left',
};

/** How long the keyboard must be quiet before the result is announced. */
const ANNOUNCE_DELAY = 300;
/** How long to wait for the click of a tap. The browser sends it later than the release of the finger, or not at all. */
const TAP_CLICK_DELAY = 400;

interface Point {
  x: number;
  y: number;
}

/** Position on the page, so that scrolling during a drag counts. The same as `pageX`, which test environments may lack. */
function pointOf(event: PointerEvent): Point {
  return { x: event.clientX + (event.view ?? window).scrollX, y: event.clientY + (event.view ?? window).scrollY };
}

/** Position and size, and which sides take the size of the content. */
interface Snapshot {
  rect: Rect;
  /** What was asked for before the limits, if it is not `rect`. */
  wanted?: Rect;
  auto: { w: boolean; h: boolean };
}

/** `base` with the given sides of `other`. */
function withSides(base: Snapshot, sides: Side[], other: Snapshot): Required<Snapshot> {
  const next = { rect: { ...base.rect }, wanted: { ...(base.wanted ?? base.rect) }, auto: { ...base.auto } };
  for (const side of sides) {
    next.rect[side] = other.rect[side];
    next.wanted[side] = (other.wanted ?? other.rect)[side];
    if (side === 'w' || side === 'h') next.auto[side] = other.auto[side];
  }
  return next;
}

interface Gesture {
  kind: 'drag' | 'resize';
  /** False between the press and the moment the pointer has moved far enough. */
  started: boolean;
  start: Snapshot;
  /** What the gesture changes. It leaves the other sides alone. */
  sides: Side[];
  handle?: Handle;
  /** Shift since the start: of the pointer on the page, or of the block for the keyboard. */
  dx: number;
  dy: number;
  /** The direction of the arrow key. */
  direction?: 'x' | 'y';
  /** Missing for keyboard gestures. */
  pointer?: Point & { id: number; target: Element };
}

// --- All blocks of a document share one listener for presses outside -------------------------------------------------

interface Block {
  el: Element;
  deselect(): void;
}

const blocksOf = new WeakMap<Document, Set<Block>>();
const blockElements = new WeakSet<EventTarget>();

function closestBlock(el: Element): Element | null {
  let node: Element | null = el;
  while (node && !blockElements.has(node)) node = node.parentElement;
  return node;
}

/** Deactivates every block that the event did not go through. */
function deselectOthers(doc: Document, event: Event) {
  const path = event.composedPath();
  for (const block of [...(blocksOf.get(doc) ?? [])]) {
    if (!path.includes(block.el)) block.deselect();
  }
}

function onDocumentPress(event: Event) {
  deselectOthers(event.currentTarget as Document, event);
}

function register(block: Block): () => void {
  const doc = block.el.ownerDocument;
  const blocks = blocksOf.get(doc) ?? new Set();
  blocksOf.set(doc, blocks);
  if (blocks.size === 0) doc.addEventListener('pointerdown', onDocumentPress, true);
  blocks.add(block);
  blockElements.add(block.el);
  return () => {
    blocks.delete(block);
    blockElements.delete(block.el);
    if (blocks.size === 0) doc.removeEventListener('pointerdown', onDocumentPress, true);
  };
}

// --- Page-wide effects of a gesture ----------------------------------------------------------------------------------

/** Changes an inline style. The returned function puts the old value back, unless the page has changed it since. */
function overrideStyle({ style }: HTMLElement, name: string, value: string): () => void {
  const before = style.getPropertyValue(name);
  const priority = style.getPropertyPriority(name);
  style.setProperty(name, value);
  return () => {
    if (style.getPropertyValue(name) === value) style.setProperty(name, before, priority);
  };
}

const selectionLocks = new WeakMap<Document, { count: number; undo: (() => void)[] }>();

/** Turns text selection off during a gesture. Counts, because two fingers can drag two blocks. */
function lockSelection(doc: Document): () => void {
  const lock = selectionLocks.get(doc) ?? { count: 0, undo: [] };
  selectionLocks.set(doc, lock);
  if (lock.count++ === 0) {
    lock.undo = ['user-select', '-webkit-user-select'].map((name) => overrideStyle(doc.documentElement, name, 'none'));
    // The browser may have started a selection before the pointer passed the threshold.
    doc.getSelection()?.removeAllRanges();
  }
  return () => {
    // In reverse order: in some browsers the second name is an alias of the first.
    if (--lock.count === 0) lock.undo.reverse().forEach((undo) => undo());
  };
}

/**
 * Whether the browser has sent this click for a press of the pointer on the block. The target is inside the block, or around it
 * if the pointer was released outside. Any other click has nothing to do with the press.
 */
function isClickOf(event: MouseEvent, block: Element, pointerId: number): boolean {
  // Not from a pointer: `element.click()` in a listener, or the keyboard.
  if (event.detail === 0) return false;
  // Not every browser gives a click the number of its pointer.
  const from = (event as PointerEvent).pointerId;
  if (from > 0 && from !== pointerId) return false;
  return event.composedPath().includes(block) || (event.target as Node).contains(block);
}

/** Swallows the click that the browser sends right after the pointer is released. */
function swallowNextClick(block: Element, pointerId: number) {
  const doc = block.ownerDocument;
  const swallow = (event: MouseEvent) => {
    if (!isClickOf(event, block, pointerId)) return;
    event.preventDefault();
    event.stopPropagation();
    doc.removeEventListener('click', swallow, true);
  };
  doc.addEventListener('click', swallow, true);
  setTimeout(() => doc.removeEventListener('click', swallow, true));
}

/**
 * The engine behind `<VueDragResize>`: state, pointer and keyboard gestures, without markup or styles. For blocks with your
 * own markup.
 *
 * Bind `root` and `rootAttrs` to an absolutely positioned element, `content` and `contentAttrs` to the element inside it
 * that carries the size, and `handleAttrs(handle)` to every resize handle.
 *
 * @experimental The names of the options are stable, the returned object may change in 3.1.
 * @param options The component's props as a plain object, a reactive object, a ref or a getter.
 * @param emit Called with the event name and its arguments.
 * @example
 * const { root, content, rootAttrs, contentAttrs, handleAttrs } = useDragResize(
 *   { x: 10, y: 10, w: 200, h: 100 },
 *   (event, ...args) => console.log(event, args),
 * );
 */
export function useDragResize(
  options: MaybeRefOrGetter<UseDragResizeOptions>,
  emit: DragResizeEmit = () => {},
): UseDragResizeReturn {
  const root = ref<HTMLElement | null>(null);
  const content = ref<HTMLElement | null>(null);

  function opt<K extends keyof typeof DEFAULTS>(key: K): NonNullable<UseDragResizeOptions[K]> {
    return (toValue(options)[key] ?? DEFAULTS[key]) as NonNullable<UseDragResizeOptions[K]>;
  }

  /** A position or size prop as a number, or `'auto'`. `NaN` if it is not a number. */
  function sideProp(side: Side): number | 'auto' {
    const value = opt(side);
    if (value === 'auto') return value;
    return side === 'w' || side === 'h' ? Math.max(0, Number(value)) : Number(value);
  }

  // --- State ----------------------------------------------------------------------------------------------------------

  const isActive = ref(opt('isActive'));
  const isDragging = ref(false);
  const isResizing = ref(false);

  /** Sides that take the size of the content. `rect` then holds the measured size. */
  const auto = reactive({ w: false, h: false });
  /** What is on the screen. May be fractional. */
  const rect = shallowRef<Rect>({ x: 0, y: 0, w: 0, h: 0 });
  /** What was asked for by the props or the user, before it was fitted into the parent. */
  let wanted: Rect = rect.value;
  /** The last value exchanged with the owner for each side: either the owner gave it to us or we sent it. */
  const known: Record<Side, number | 'auto'> = { x: 0, y: 0, w: 0, h: 0 };

  /** What was sent, but the owner has kept another value. It is not told the same again until something changes. */
  const refused: Partial<Record<Side, number | 'auto'>> = {};
  /** What the last end event has told. */
  let ended: Partial<Rect> = {};
  /** The last size of the content while it was `auto`. */
  const measured = { w: 0, h: 0 };
  /** Where the limits have put an `auto` block. It stays there when its content gets smaller, until the limits change. */
  const held: Partial<Record<'x' | 'y', number>> = {};
  /** The page is about to be updated, and `measured` may be the size of before. The place is not final: not held and not sent. */
  let isOutdated = false;
  let area: Bounds = { w: Infinity, h: Infinity };
  /** From the moment something is sent until the owner has answered. */
  let isAwaiting = false;
  /**
   * The block is being removed from the page. Any listener can do this, or cancel the gesture. So after every `emit`, whatever
   * still has to be done checks `isRemoved`, or `gesture`, which a removal clears too.
   */
  let isRemoved = false;
  /** There is nothing to work with: every entry from the outside checks this first. An event may still reach a removed element. */
  const isGone = () => isRemoved || !root.value;

  /**
   * What is put off until the next tick, by its kind. The number changes when what was put off has lost its meaning:
   * - `size`: a newer request to measure;
   * - `answer`: something newer was sent, only its answer counts;
   * - `stop`: the end event was sent already;
   * - `input`: the user has turned to something else, so a key of before must not act. A gesture of the pointer has started or
   *   ended, was cancelled, the focus has left its place, or a method has moved the block.
   */
  const turn = { size: 0, answer: 0, stop: 0, input: 0 };

  /** The only way to put something off. By then the world may be another one, so the kind has to be named. */
  function later(kind: keyof typeof turn, action: () => void) {
    const mine = turn[kind];
    void nextTick(() => {
      if (!isRemoved && turn[kind] === mine) action();
    });
  }

  let gesture: Gesture | null = null;
  let unlockSelection: (() => void) | null = null;
  const parentSize = shallowRef({ w: 0, h: 0 });

  function outerRect(): DragResizeRect {
    const { x, y, w, h } = rect.value;
    // `+ 0` turns -0 into 0.
    return { left: Math.round(x) + 0, top: Math.round(y) + 0, width: Math.round(w) + 0, height: Math.round(h) + 0 };
  }

  function snapshot(): Snapshot {
    return { rect: rect.value, wanted, auto: { ...auto } };
  }

  function isAuto(side: Side, state: Snapshot['auto'] = auto): boolean {
    return (side === 'w' || side === 'h') && state[side];
  }

  /** Takes the props that are new to us. The last value exchanged is our own one coming back: it would lose the fraction. */
  function takeProps(sides: Side[], isAnswer = false): boolean {
    let taken = false;
    for (const side of sides) {
      const value = sideProp(side);
      if (value === known[side] || Number.isNaN(value)) continue;
      refused[side] = isAnswer ? known[side] : undefined;
      known[side] = value;
      if (side === 'w' || side === 'h') {
        auto[side] = value === 'auto';
      } else {
        delete held[side];
      }
      wanted = { ...wanted, [side]: value === 'auto' ? measured[side as 'w' | 'h'] : value };
      taken = true;
    }
    return taken;
  }

  takeProps(SIDES);
  rect.value = wanted;

  function bounds(): Bounds {
    const limited = opt('parentLimitation');
    // A parent without a size is hidden or not laid out yet: there is nothing to limit by.
    const w = opt('parentW') || parentSize.value.w;
    const h = opt('parentH') || parentSize.value.h;
    return { w: limited && w > 0 ? w : Infinity, h: limited && h > 0 ? h : Infinity };
  }

  function grid(): Grid {
    return opt('snapToGrid') ? { x: opt('gridX'), y: opt('gridY') } : { x: 0, y: 0 };
  }

  /** What was asked for, inside the limits. */
  function fit(): Rect {
    const before = area;
    area = bounds();
    // Other limits, or a size in pixels: back to the place that was asked for.
    if (!auto.w || area.w !== before.w) delete held.x;
    if (!auto.h || area.h !== before.h) delete held.y;
    const next = fitRect({ ...wanted, ...held }, area, opt('aspectRatio') && !auto.w && !auto.h);
    // The size of the content may depend on the place, for example if it shows `x`. Going back would never end then.
    if (auto.w && !isOutdated) held.x = next.x;
    if (auto.h && !isOutdated) held.y = next.y;
    return next;
  }

  /** Shows what was asked for, fitted into the parent, and tells `v-model` about every side that is new to it. */
  function settle() {
    const next = fit();
    rect.value = next;
    let sent = false;
    for (const side of SIDES) {
      if (rect.value !== next || isRemoved) break; // a listener has changed the block again, or removed it
      if (isOutdated && (side === 'x' || side === 'y')) continue; // both at once: an owner may save them as a pair
      const value = isAuto(side) ? 'auto' : Math.round(next[side]) + 0;
      if (value === refused[side]) continue;
      refused[side] = undefined; // the block has another number now: the old refusal says nothing about the next time
      if (value === known[side] || (value !== 'auto' && next[side] === known[side])) continue;
      known[side] = value;
      sent = true;
      (emit as (event: string, value: Size) => void)(`update:${side}`, value);
    }
    if (!sent) return;
    isAwaiting = true;
    turn.answer++;
    later('answer', () => {
      isAwaiting = false;
      obeyOwner();
    });
  }

  /** The same for a command from code. The content may change in the same update, so an `auto` side is measured after it. */
  function settleCommand() {
    // Without limits the size says nothing about the place.
    isOutdated = opt('parentLimitation') && (auto.w || auto.h);
    settle();
    if (auto.w || auto.h) measureLater();
  }

  function measureLater() {
    turn.size++;
    later('size', () => {
      const { x, y } = rect.value;
      onLayoutChange();
      // The content may show the place. If it is now as large as in the last frame, the observer says nothing.
      if (isAwaiting || rect.value.x !== x || rect.value.y !== y) measureLater();
    });
  }

  /** Changes only the given sides. */
  function apply(sides: Side[], next: Snapshot, show = settle) {
    const merged = withSides({ rect: wanted, auto }, sides, next);
    wanted = opt('parentLimitation') ? merged.wanted : merged.rect;
    Object.assign(auto, merged.auto);
    for (const side of sides) {
      refused[side] = undefined;
      if (side === 'x' || side === 'y') held[side] = next.rect[side];
    }
    show();
  }

  /** The parent or the content has a new size. */
  function onLayoutChange() {
    if (isGone()) return;
    const parent = root.value!.parentElement;
    const el = content.value;
    parentSize.value = { w: parent?.clientWidth ?? 0, h: parent?.clientHeight ?? 0 };
    isOutdated = false;
    if (el && auto.w) wanted = { ...wanted, w: (measured.w = el.offsetWidth) };
    if (el && auto.h) wanted = { ...wanted, h: (measured.h = el.offsetHeight) };
    settle();
  }

  // --- Props ----------------------------------------------------------------------------------------------------------

  const instance = getCurrentInstance();

  /** With `v-model` the owner has the last word, the same rule as in Vue's own `defineModel()`. */
  function isControlled(side: Side): boolean {
    const props = instance?.vnode.props;
    return !!props && side in props && `onUpdate:${side}` in props;
  }

  /** What the owner did not accept is undone. If this has moved another side, the owner is told about that side. */
  function obeyOwner() {
    if (takeProps(SIDES.filter(isControlled), true)) settleCommand();
  }

  watch(
    () => SIDES.map(sideProp),
    (now, before) => {
      const changed = SIDES.filter((_, i) => !Object.is(now[i], before[i]));
      const plain = changed.filter((side) => !isControlled(side));
      if (takeProps(changed)) {
        // A command from code, like `moveTo()`. The result of the last gesture, saved by its listener, is not one.
        if (plain.some((side) => sideProp(side) !== Math.round(ended[side]!))) turn.input++;
        settleCommand();
      }
      // Our own number saved in a plain prop. The content may show it, and the observer may miss the change, see `measureLater`.
      else if (plain.length && (auto.w || auto.h)) measureLater();
    },
  );

  watch(
    () => [opt('parentLimitation'), opt('parentW'), opt('parentH'), opt('aspectRatio')] as const,
    ([limited], [wasLimited]) => {
      // When the limit is lifted, the block stays where it is seen now.
      if (wasLimited && !limited) wanted = rect.value;
      settleCommand();
    },
  );

  // --- Activity -------------------------------------------------------------------------------------------------------

  function setActive(value: boolean, byUser: boolean) {
    if (isActive.value === value || isRemoved) return;
    isActive.value = value;
    if (value) emit('activated');
    else emit('deactivated');
    if (byUser && isActive.value === value && !isRemoved) emit('update:isActive', value);
  }

  function setActiveByUser(value: boolean) {
    if (!opt('preventActiveBehavior')) setActive(value, true);
  }

  watch(
    () => opt('isActive'),
    (value) => setActive(value, false),
  );

  function onFocus(event: FocusEvent) {
    if (isGone() || opt('preventActiveBehavior')) return;
    deselectOthers((event.currentTarget as Element).ownerDocument, event);
    setActive(true, true);
  }

  // --- Gestures: one life cycle for pointer and keyboard --------------------------------------------------------------

  function createGesture(init: Omit<Gesture, 'started' | 'start'>): Gesture {
    return { ...init, started: false, start: snapshot() };
  }

  /** Where the gesture brings the block: its start and the shift since then. */
  function preview(g: Gesture): Snapshot {
    // The size of an `auto` side may have changed together with the content.
    const sides = g.sides.filter((side) => !isAuto(side) || !isAuto(side, g.start.auto));
    const from = withSides(snapshot(), sides, g.start).rect;
    const dx = g.pointer ? g.dx / (opt('parentScaleX') || 1) : g.dx;
    const dy = g.pointer ? g.dy / (opt('parentScaleY') || 1) : g.dy;
    const limits = { grid: grid(), bounds: bounds() };
    const next =
      g.kind === 'drag'
        ? moveRect(from, dx, dy, limits)
        : resizeRect(from, g.handle!, dx, dy, {
            ...limits,
            minW: opt('minw'),
            minH: opt('minh'),
            maxW: opt('maxw'),
            maxH: opt('maxh'),
            keepRatio: opt('aspectRatio'),
            lead: g.direction,
          });
    // A side that the user has resized is not `auto` any more. The other one keeps following the content.
    return { rect: next, auto: { w: auto.w && next.w === from.w, h: auto.h && next.h === from.h } };
  }

  function begin(g: Gesture, event: GestureEvent) {
    sendStop?.();
    if (gesture !== g) return; // cancelled by the listener of the previous end
    g.started = true;
    g.start = snapshot();
    if (g.kind === 'drag') isDragging.value = true;
    else isResizing.value = true;
    if (g.pointer) {
      clearTimeout(announceTimer); // it would tell a place in the middle of the drag
      const { target, id } = g.pointer;
      unlockSelection = lockSelection(target.ownerDocument);
      try {
        // Only now, not on the press: a captured pointer would take the click away from the content.
        target.setPointerCapture(id);
      } catch {
        // The pointer is already gone. The document listeners are enough.
      }
    }
    if (g.kind === 'drag') emit('dragstart', outerRect(), event);
    else emit('resizestart', outerRect(), event);
  }

  function change(g: Gesture, next: Snapshot, event: GestureEvent) {
    apply(g.sides, next);
    if (gesture !== g) return; // a listener has cancelled the gesture
    if (g.kind === 'drag') emit('dragging', outerRect(), event);
    else emit('resizing', outerRect(), event);
  }

  function release() {
    gesture = null;
    isDragging.value = false;
    isResizing.value = false;
    unlockSelection?.();
    unlockSelection = null;
  }

  /** Sends the end of a gesture that waits for the answer of the owner. */
  let sendStop: (() => void) | null = null;

  /**
   * The result is what is on the screen. A cancel and a step of the keyboard have just changed it: they wait for the owner, so
   * that the event does not carry a value that the owner refuses, and for the page, so that an `auto` side has its new size.
   */
  function finish(event?: GestureEvent, afterAnswer = false) {
    const g = gesture;
    release();
    if (g?.pointer) turn.input++;
    if (!g?.started) return;
    if (g.pointer) escapeTo = null;
    const send = () => {
      sendStop = null;
      turn.stop++;
      ended = rect.value;
      if (g.kind === 'drag') emit('dragstop', outerRect(), event);
      else emit('resizestop', outerRect(), event);
    };
    if (!afterAnswer) return send();
    sendStop = send;
    let shown = rect.value;
    // The first one may move the block, and the content may depend on its place. After the second one it is as it is.
    let measurements = 2;
    const wait = () => {
      const isAutoSized = auto.w || auto.h;
      const isLate = isAutoSized && rect.value !== shown; // the page does not have the last numbers yet
      shown = rect.value;
      if (isAutoSized && !isLate && !isAwaiting && measurements-- > 0) onLayoutChange();
      if (sendStop !== send) return; // by a listener of `update:x`
      if (isLate || isAwaiting) later('stop', wait);
      else send();
    };
    later('stop', wait);
  }

  function cancelGesture(event?: GestureEvent) {
    turn.input++;
    const g = gesture;
    if (g?.started) apply(g.sides, g.start);
    if (gesture === g) finish(event, true); // a listener of `update:x` may have ended it
  }

  // --- Pointer --------------------------------------------------------------------------------------------------------

  /** Document listeners of a press. They live until the pointer is released, even if the gesture is cancelled. */
  let listeners: AbortController | null = null;

  /** A press on a handle also reaches the root. This is how the root knows that it is not a press on the body. */
  let handlePress: PointerEvent | null = null;

  function isDragArea(target: Element): boolean {
    const matches = (selector: string) => {
      const match = target.closest(selector);
      return !!match && root.value!.contains(match);
    };
    const { dragHandle, dragCancel } = toValue(options);
    if (matches(FIELDS) || (dragCancel && matches(dragCancel))) return false;
    return !dragHandle || matches(dragHandle);
  }

  /** An inactive block becomes active on the press, unless this is turned off. */
  function canDrag(): boolean {
    return opt('isDraggable') && opt('axis') !== 'none' && (isActive.value || !opt('preventActiveBehavior'));
  }

  function canResize(handle: Handle): boolean {
    return isActive.value && opt('isResizable') && (toValue(options).sticks ?? ALL_HANDLES).includes(handle);
  }

  function press(kind: Gesture['kind'], event: PointerEvent, handle?: Handle) {
    const target = event.currentTarget as Element;
    const id = event.pointerId;
    const g = createGesture({ kind, handle, dx: 0, dy: 0, sides: SIDES, pointer: { ...pointOf(event), id, target } });
    gesture = g;
    turn.input++;

    listeners = new AbortController();
    const { signal } = listeners;
    const block = root.value!;
    const doc = target.ownerDocument;
    const on = (type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', handler: (event: PointerEvent) => void) =>
      doc.addEventListener(type, (ev) => ev.pointerId === id && handler(ev), { capture: true, signal });
    const stop = (ev: PointerEvent) => {
      listeners?.abort();
      listeners = null;
      if (gesture === g) finish(ev);
    };
    on('pointermove', (ev) => {
      // No button: it was released where the page could not see it.
      if (ev.pointerType === 'mouse' && ev.buttons === 0) stop(ev);
      else if (gesture === g) track(g, ev);
    });
    on('pointerup', (ev) => {
      stop(ev);
      // After the events, so that their listeners can click whatever they want.
      if (g.started) swallowNextClick(block, id);
    });
    on('pointercancel', stop);
    // The same pointer is pressed again: its release was lost, for example in a system menu.
    on('pointerdown', stop);
    doc.addEventListener('keydown', onEscape, { capture: true, signal });
  }

  function track(g: Gesture, event: PointerEvent) {
    const { x, y } = pointOf(event);
    const dx = x - g.pointer!.x;
    const dy = y - g.pointer!.y;
    if (dx === g.dx && dy === g.dy) return;
    // The handle was taken away after the press.
    if (!g.started && g.kind === 'resize' && !canResize(g.handle!)) return release();
    if (!g.started && g.kind === 'drag' && (Math.hypot(dx, dy) < opt('dragThreshold') || !canDrag())) return;
    g.dx = dx;
    g.dy = dy;
    if (!g.started) {
      onLayoutChange(); // the observer may be late
      if (gesture !== g) return; // cancelled by a listener of `update:x`
      if (g.kind === 'drag') g.sides = MOVED[opt('axis')];
      begin(g, event);
    }
    if (gesture === g) change(g, preview(g), event); // may be cancelled in the start event
  }

  /** The press that selects the block is not over. The handles have just appeared under the pointer and must not take its click. */
  const isSelecting = ref(false);
  let selecting: AbortController | null = null;

  function letClickThrough({ pointerId, pointerType }: PointerEvent) {
    selecting?.abort();
    const press = new AbortController();
    const tap = new AbortController();
    selecting = press;
    isSelecting.value = true;
    const block = root.value!;
    const doc = block.ownerDocument;
    const end = () => {
      press.abort();
      tap.abort();
      if (selecting === press) isSelecting.value = false; // otherwise the block is removed, or this is already another press
    };
    const on = (type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', handler: (event: PointerEvent) => void) =>
      doc.addEventListener(type, (ev) => ev.pointerId === pointerId && handler(ev), { capture: true, signal: press.signal });
    on('pointerup', () => {
      press.abort();
      doc.addEventListener('click', (ev) => isClickOf(ev, block, pointerId) && end(), { capture: true, signal: tap.signal });
      // The click of a mouse comes in the same task. After a drag there is nothing to wait for.
      setTimeout(end, pointerType === 'mouse' || gesture?.started ? 0 : TAP_CLICK_DELAY);
    });
    on('pointercancel', end);
    // Another finger: there will be no click. Or the same pointer: its release was lost, for example in a system menu.
    doc.addEventListener('pointerdown', end, { capture: true, signal: press.signal });
    on('pointermove', (ev) => ev.pointerType === 'mouse' && ev.buttons === 0 && end());
    // A touch that the page has prevented sends no click. This is known only after all its listeners.
    for (const type of ['touchstart', 'touchend'] as const) {
      const check = (ev: TouchEvent) => setTimeout(() => ev.defaultPrevented && end());
      block.addEventListener(type, check, { capture: true, passive: true, signal: tap.signal });
    }
  }

  function onPointerdown(event: PointerEvent) {
    if (isGone()) return;
    const path = event.composedPath();
    // With nested blocks only the one closest to the target reacts.
    if (path.find((node) => blockElements.has(node)) !== root.value) return;
    // While one pointer is down, this is another finger.
    if (event === handlePress || listeners) return;
    // Before the events: with `preventActiveBehavior` the owner may select the block in `clicked`.
    // Not for a second finger: it sends no click.
    if (!isActive.value && event.isPrimary) letClickThrough(event);
    setActiveByUser(true);
    if (event.button !== 0 || isRemoved) return;
    emit('clicked', event);
    if (!isRemoved && !listeners && canDrag() && isDragArea(path[0] as Element)) press('drag', event);
  }

  function onHandlePointerdown(handle: Handle, event: PointerEvent) {
    if (isGone() || event.button !== 0) return;
    handlePress = event;
    if (canResize(handle) && !listeners) press('resize', event, handle);
  }

  /** Otherwise the browser would start its own drag of an image or a link and take the pointer away. */
  function onNativeDragstart(event: DragEvent) {
    if (!isGone() && canDrag() && isDragArea(event.target as Element)) event.preventDefault();
  }

  // --- Keyboard -------------------------------------------------------------------------------------------------------

  /** The sides changed from the keyboard and their first values, for Escape. A new visit or a gesture of the pointer starts over. */
  let escapeTo: Pick<Gesture, 'sides' | 'start'> | null = null;

  function onFocusin(event: FocusEvent) {
    if (isGone()) return;
    // Moving between the block and its own handles is not a new visit.
    if (!root.value!.contains(event.relatedTarget as Node | null)) escapeTo = null;
  }

  function onFocusout() {
    turn.input++;
  }

  /** Escape while the pointer is down. */
  function onEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !opt('keyboard') || !gesture?.started) return;
    event.preventDefault();
    cancelGesture(event);
  }

  /** Every key press is a complete gesture with the same events as a gesture of the pointer. */
  function step(g: Gesture, next: Snapshot, event: KeyboardEvent) {
    const { rect: r, auto: a } = g.start;
    if (g.sides.every((side) => next.rect[side] === r[side] && isAuto(side, next.auto) === isAuto(side, a))) return;
    event.preventDefault();
    gesture = g;
    begin(g, event);
    if (gesture === g) change(g, next, event);
    if (gesture !== g) return; // a listener has cancelled the step
    const { sides, start } = escapeTo ?? g;
    escapeTo = { sides: [...new Set([...sides, ...g.sides])], start: withSides(g.start, sides, start) };
    finish(event, true);
    announceLater();
  }

  function onKeydown(event: KeyboardEvent, handle?: Handle) {
    // Keys pressed in a field, a button or another block inside this one belong to that element.
    if (event.target !== event.currentTarget) return;
    // Prevented: somebody has already used this key, for example Escape has just cancelled a gesture of the pointer.
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    pressKey(event, handle);
  }

  function pressKey(event: KeyboardEvent, handle?: Handle) {
    if (!opt('keyboard') || !isActive.value || gesture || isGone()) return;
    /** A step starts from what the owner has accepted. Only code can send two keys before the answer to the first one. */
    const isTooEarly = () => {
      if (!sendStop) return false;
      event.preventDefault();
      later('input', () => pressKey(event, handle));
      return true;
    };

    if (event.key === 'Escape') {
      if (!escapeTo || isTooEarly()) return;
      const { sides, start } = escapeTo;
      step(createGesture({ kind: sides.includes('w') ? 'resize' : 'drag', sides, dx: 0, dy: 0 }), start, event);
      escapeTo = null;
      return;
    }

    // A handle is a button for screen readers, but there is nothing to press. Space must not scroll the page either.
    if (handle && event.key === ' ') event.preventDefault();

    const arrow = ARROWS[event.key];
    if (!arrow) return;
    const direction = arrow[0] ? 'x' : 'y';
    if (handle) {
      if (!canResize(handle) || (direction === 'x' ? sideX(handle) : sideY(handle)) === 0) return;
    } else if (!opt('isDraggable') || (opt('axis') !== 'both' && opt('axis') !== direction)) {
      return;
    }
    if (isTooEarly()) return;
    const distance = (grid()[direction] || 1) * (event.shiftKey ? 10 : 1);
    event.preventDefault(); // even at the edge the page must not scroll
    onLayoutChange(); // the observer may be late
    if (gesture || isRemoved) return; // by a listener of `update:x`
    const [dx, dy] = [arrow[0] * distance, arrow[1] * distance];
    const sides = handle ? SIDES : MOVED[direction];
    const g = createGesture({ kind: handle ? 'resize' : 'drag', handle, sides, dx, dy, direction });
    step(g, preview(g), event);
  }

  const keyShortcuts = computed(() => {
    if (!opt('keyboard')) return undefined;
    const axis = opt('isDraggable') ? opt('axis') : 'none';
    const keys = [
      ...(axis === 'both' || axis === 'x' ? ['ArrowLeft', 'ArrowRight'] : []),
      ...(axis === 'both' || axis === 'y' ? ['ArrowUp', 'ArrowDown'] : []),
    ];
    return [...keys, ...keys.map((key) => `Shift+${key}`), 'Escape'].join(' ');
  });

  const announcement = ref('');
  let announceTimer: ReturnType<typeof setTimeout> | undefined;

  function announceLater() {
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => {
      const box = outerRect();
      announcement.value =
        toValue(options).ariaValueText?.(box) ?? `x ${box.left}, y ${box.top}, width ${box.width}, height ${box.height}`;
    }, ANNOUNCE_DELAY);
  }

  // --- Touch ----------------------------------------------------------------------------------------------------------

  /** Elements that match `dragHandle`, with a way to undo. They must not scroll the page, and the rest of the block must. */
  const touchHandles = new Map<HTMLElement, () => void>();

  function updateTouchHandles() {
    const { dragHandle } = toValue(options);
    const matches = dragHandle && root.value && canDrag() ? root.value.querySelectorAll<HTMLElement>(dragHandle) : [];
    // The same rule as for a press: what is inside a nested block belongs to that block.
    const found = new Set([...matches].filter((el) => closestBlock(el) === root.value));
    for (const [el, undo] of touchHandles) {
      if (found.has(el)) continue;
      undo();
      touchHandles.delete(el);
    }
    for (const el of found) {
      if (!touchHandles.has(el)) touchHandles.set(el, overrideStyle(el, 'touch-action', 'none'));
    }
  }

  function bodyTouchAction(): CSSProperties['touchAction'] {
    if (!canDrag() || toValue(options).dragHandle) return undefined;
    // The direction in which the block cannot move is left for scrolling the page.
    return opt('axis') === 'x' ? 'pan-y' : opt('axis') === 'y' ? 'pan-x' : 'none';
  }

  // --- Methods --------------------------------------------------------------------------------------------------------

  const methods: DragResizeMethods = {
    moveTo(x, y) {
      if (isRemoved || gesture?.started) return;
      turn.input++;
      apply(MOVED.both, { rect: { ...rect.value, x, y }, auto }, settleCommand);
    },
    resizeTo(w, h) {
      if (isRemoved || gesture?.started) return;
      turn.input++;
      apply(['w', 'h'], { rect: { ...rect.value, w: Math.max(0, w), h: Math.max(0, h) }, auto: { w: false, h: false } });
    },
    cancel: () => cancelGesture(),
  };

  // --- Life cycle -----------------------------------------------------------------------------------------------------

  let stopWatching = () => {};

  onMounted(() => {
    const el = root.value;
    if (!el) return;
    const unregister = register({ el, deselect: () => setActiveByUser(false) });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onLayoutChange);
    if (el.parentElement) observer?.observe(el.parentElement);
    if (content.value) observer?.observe(content.value);
    // Handles that appear later, or get their class later. Styles change on every step of a drag and do not matter.
    const mutations = new MutationObserver((records) => {
      if (records.some((record) => record.attributeName !== 'style')) updateTouchHandles();
    });
    watch(
      () => [toValue(options).dragHandle, canDrag()],
      ([dragHandle]) => {
        mutations.disconnect();
        if (dragHandle) mutations.observe(el, { childList: true, subtree: true, attributes: true });
        updateTouchHandles();
      },
      { immediate: true, flush: 'post' },
    );
    stopWatching = () => {
      unregister();
      observer?.disconnect();
      mutations.disconnect();
      clearTimeout(announceTimer);
    };
    onLayoutChange();
    if (isActive.value && !isRemoved) emit('activated');
  });

  onBeforeUnmount(() => {
    isRemoved = true;
    release();
    sendStop?.();
    listeners?.abort();
    selecting?.abort();
    selecting = null;
    stopWatching();
  });

  // --- Bindings -------------------------------------------------------------------------------------------------------

  const rootAttrs = computed(() => {
    const style: CSSProperties = {
      left: `${rect.value.x}px`,
      top: `${rect.value.y}px`,
      zIndex: opt('z'),
      touchAction: bodyTouchAction(),
    };
    if (auto.w) {
      // Plain `auto` would squeeze the block when it comes close to the right edge of the parent.
      style.width = 'max-content';
      style.maxWidth = '100%';
    }
    return {
      style,
      role: 'group',
      tabindex: opt('keyboard') ? 0 : undefined,
      'aria-roledescription': 'draggable resizable item',
      'aria-label': toValue(options).ariaLabel,
      'aria-keyshortcuts': keyShortcuts.value,
      onPointerdown,
      onKeydown: (event: KeyboardEvent) => onKeydown(event),
      onFocus,
      onFocusin,
      onFocusout,
      onDragstart: onNativeDragstart,
    };
  });

  const contentAttrs = computed(() => {
    const { w, h } = bounds();
    return {
      style: {
        width: auto.w ? 'auto' : `${rect.value.w}px`,
        height: auto.h ? 'auto' : `${rect.value.h}px`,
        maxWidth: auto.w && w < Infinity ? `${w}px` : undefined,
        maxHeight: auto.h && h < Infinity ? `${h}px` : undefined,
      },
    };
  });

  /** Distance between neighboring handles, the limit for their press areas. */
  const gaps = computed(() => handleGaps(rect.value, toValue(options).sticks ?? ALL_HANDLES));

  function handleAttrs(handle: Handle) {
    const byKeyboard = opt('keyboard') && isActive.value && opt('isResizable');
    return {
      ...(byKeyboard
        ? { tabindex: 0, role: 'button', 'aria-label': HANDLE_LABELS[handle] }
        : { 'aria-hidden': true as const }),
      style: {
        touchAction: 'none',
        pointerEvents: isSelecting.value ? 'none' : undefined,
        '--vdr-gap-x': `${gaps.value.x}px`,
        '--vdr-gap-y': `${gaps.value.y}px`,
      } as CSSProperties,
      onPointerdown: (event: PointerEvent) => onHandlePointerdown(handle, event),
      onKeydown: (event: KeyboardEvent) => onKeydown(event, handle),
    };
  }

  return {
    root,
    content,
    rect: computed(outerRect),
    isActive: readonly(isActive),
    isDragging: readonly(isDragging),
    isResizing: readonly(isResizing),
    rootAttrs,
    contentAttrs,
    handleAttrs,
    announcement: readonly(announcement),
    ...methods,
  };
}
