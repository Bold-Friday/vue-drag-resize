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
  type CSSProperties,
  type MaybeRefOrGetter,
} from 'vue';
import { fitRect, moveRect, resizeRect, type Bounds, type Grid, type Rect } from './geometry';
import type { Axis, DragResizeEmits, DragResizeMethods, DragResizeProps, DragResizeRect, GestureEvent, Handle } from './types';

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

type Side = keyof Rect;
const SIDES: Side[] = ['x', 'y', 'w', 'h'];

/** A press on a field belongs to the field. Buttons and links can be both pressed and dragged. */
const FIELDS = 'input, textarea, select, option, [contenteditable]:not([contenteditable="false"])';

const ARROWS: Record<string, [dx: number, dy: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

interface Gesture {
  kind: 'drag' | 'resize';
  /** False between the press and the moment the pointer has moved far enough. */
  started: boolean;
  start: Rect;
  startAuto: { w: boolean; h: boolean };
  handle?: Handle;
  /** Set by the keyboard: only the pressed direction moves. */
  axis?: Axis;
  /** Missing for keyboard gestures. */
  pointer?: { id: number; pageX: number; pageY: number; target: Element };
  /** The last step, to repeat it when the limits change. */
  last?: { pageX: number; pageY: number; event: GestureEvent };
  /** Removes the document listeners of this gesture. */
  listeners: AbortController;
}

// --- All blocks of a document share one listener for presses outside -------------------------------------------------

interface Block {
  el: Element;
  deselect(): void;
}

const blocksOf = new WeakMap<Document, Set<Block>>();
const blockElements = new WeakSet<EventTarget>();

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

let selectionLocks = 0;

/** Turns text selection off during a gesture. Counts, because two fingers can drag two blocks. */
function lockSelection(doc: Document): () => void {
  const { style } = doc.documentElement;
  if (selectionLocks++ === 0) {
    style.setProperty('user-select', 'none');
    style.setProperty('-webkit-user-select', 'none');
    // The browser may have started a selection before the pointer passed the threshold.
    doc.getSelection()?.removeAllRanges();
  }
  return () => {
    if (--selectionLocks > 0) return;
    style.removeProperty('user-select');
    style.removeProperty('-webkit-user-select');
  };
}

/** Swallows the click that the browser sends right after the pointer is released. */
function swallowNextClick(doc: Document) {
  const swallow = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  doc.addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => doc.removeEventListener('click', swallow, true));
}

/**
 * The engine behind `<VueDragResize>`: state, pointer and keyboard gestures, without markup or styles.
 *
 * Bind `root` and `rootAttrs` to an absolutely positioned element, `content` and `contentAttrs` to the element inside it
 * that carries the size, and `handleAttrs(handle)` to every resize handle.
 *
 * @param options The component's props as a plain object, a reactive object, a ref or a getter.
 * @param emit Called with the event name and its arguments.
 * @example
 * const { root, content, rootAttrs, contentAttrs, handleAttrs } = useDragResize(
 *   { x: 10, y: 10, w: 200, h: 100 },
 *   (event, ...args) => console.log(event, args),
 * );
 */
export function useDragResize(options: MaybeRefOrGetter<UseDragResizeOptions>, emit: DragResizeEmit = () => {}) {
  /** Outer element: position. */
  const root = ref<HTMLElement | null>(null);
  /** Inner element: size. */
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
  /** The last value the owner knows for each side: either the owner gave it to us or we sent it. */
  const known: Record<Side, number | 'auto'> = { x: 0, y: 0, w: 0, h: 0 };

  let gesture: Gesture | null = null;
  let unlockSelection: (() => void) | null = null;
  /** Props that changed during the gesture. */
  const changedInGesture = new Set<Side>();
  let parentSize = { w: 0, h: 0 };

  function outerRect(): DragResizeRect {
    const { x, y, w, h } = rect.value;
    // `+ 0` turns -0 into 0.
    return { left: Math.round(x) + 0, top: Math.round(y) + 0, width: Math.round(w) + 0, height: Math.round(h) + 0 };
  }

  /** Takes one side from the props. Returns false if the value is not usable. */
  function takeProp(side: Side): boolean {
    const value = sideProp(side);
    if (Number.isNaN(value)) return false;
    if (side === 'w' || side === 'h') auto[side] = value === 'auto';
    if (value !== 'auto') wanted = { ...wanted, [side]: value };
    known[side] = value;
    return true;
  }

  SIDES.forEach(takeProp);
  rect.value = wanted;

  /** Shows a new rectangle and tells `v-model` about every side whose whole-pixel value is new to it. */
  function commit(next: Rect) {
    rect.value = next;
    for (const side of SIDES) {
      if (rect.value !== next) return; // a listener has changed the block again
      if ((side === 'w' || side === 'h') && auto[side]) continue;
      if (next[side] === known[side]) continue;
      const value = Math.round(next[side]) + 0;
      if (value === known[side]) continue;
      known[side] = value;
      emit(`update:${side}`, value);
    }
  }

  function bounds(): Bounds {
    const limited = opt('parentLimitation');
    // A parent without a size is hidden or not laid out yet: there is nothing to limit by.
    const w = opt('parentW') || parentSize.w;
    const h = opt('parentH') || parentSize.h;
    return { w: limited && w > 0 ? w : Infinity, h: limited && h > 0 ? h : Infinity };
  }

  function grid(): Grid {
    return opt('snapToGrid') ? { x: opt('gridX'), y: opt('gridY') } : { x: 0, y: 0 };
  }

  /** Shows what was asked for, fitted into the parent. */
  function settle() {
    commit(fitRect(wanted, bounds(), { keepRatio: opt('aspectRatio'), fixedW: auto.w, fixedH: auto.h }));
  }

  /** The limits have changed: apply them now, even in the middle of a gesture. */
  function applyLimits() {
    if (gesture?.started && gesture.last) track(gesture, gesture.last);
    else settle();
  }

  // --- Measuring ------------------------------------------------------------------------------------------------------

  function measureContent() {
    const el = content.value;
    if (!el || (!auto.w && !auto.h)) return;
    const { w, h } = rect.value;
    const size = { w: auto.w ? el.offsetWidth : w, h: auto.h ? el.offsetHeight : h };
    if (size.w === w && size.h === h) return;
    rect.value = { ...rect.value, ...size };
    if (auto.w) wanted = { ...wanted, w: size.w };
    if (auto.h) wanted = { ...wanted, h: size.h };
  }

  function onLayoutChange() {
    const parent = root.value?.parentElement;
    const size = { w: parent?.clientWidth ?? 0, h: parent?.clientHeight ?? 0 };
    const parentChanged = size.w !== parentSize.w || size.h !== parentSize.h;
    parentSize = size;
    measureContent();
    // Resizing also changes the content. That must not repeat the step.
    if (parentChanged || !gesture?.started) applyLimits();
  }

  // --- Props ----------------------------------------------------------------------------------------------------------

  const instance = getCurrentInstance();

  /** With `v-model` the owner has the last word, the same rule as in Vue's own `defineModel()`. */
  function isControlled(side: Side): boolean {
    const props = instance?.vnode.props;
    return !!props && side in props && `onUpdate:${side}` in props;
  }

  function showProps() {
    settle();
    // A side that has just become `auto` can be measured only after the DOM is updated.
    if (auto.w || auto.h) void nextTick(onLayoutChange);
  }

  watch(
    () => SIDES.map(sideProp),
    (now, before) => {
      let taken = false;
      SIDES.forEach((side, i) => {
        if (Object.is(now[i], before[i])) return;
        if (gesture?.started) changedInGesture.add(side);
        // A value equal to the last one we sent is our own event coming back. Taking it would lose the fraction.
        else if (now[i] !== known[side] && takeProp(side)) taken = true;
      });
      if (taken) showProps();
    },
  );

  /** After a gesture: if the owner answered with values of its own (a limit, an undo), they win. */
  function takeOwnersAnswer() {
    if (gesture?.started) return;
    for (const side of SIDES) {
      if ((changedInGesture.has(side) || isControlled(side)) && sideProp(side) !== known[side]) takeProp(side);
    }
    changedInGesture.clear();
    showProps();
  }

  watch(
    () => [opt('parentLimitation'), opt('parentW'), opt('parentH')] as const,
    ([limited], [wasLimited]) => {
      // When the limit is lifted, the block stays where it is seen now.
      if (wasLimited && !limited) wanted = rect.value;
      applyLimits();
    },
  );

  // --- Activity -------------------------------------------------------------------------------------------------------

  function setActive(value: boolean, byUser: boolean) {
    if (isActive.value === value) return;
    isActive.value = value;
    if (value) emit('activated');
    else emit('deactivated');
    if (byUser) emit('update:isActive', value);
  }

  function setActiveByUser(value: boolean) {
    if (!opt('preventActiveBehavior')) setActive(value, true);
  }

  watch(
    () => opt('isActive'),
    (value) => setActive(value, false),
  );

  function onFocus(event: FocusEvent) {
    if (opt('preventActiveBehavior')) return;
    deselectOthers((event.currentTarget as Element).ownerDocument, event);
    setActive(true, true);
  }

  // --- Gestures: one life cycle for pointer and keyboard --------------------------------------------------------------

  function createGesture(init: Pick<Gesture, 'kind' | 'handle' | 'axis' | 'pointer'>): Gesture {
    return { ...init, started: false, start: rect.value, startAuto: { ...auto }, listeners: new AbortController() };
  }

  /** Where the block would be if the gesture had moved by `dx`, `dy` in the parent's coordinates. */
  function preview(g: Gesture, dx: number, dy: number): Rect {
    if (g.kind === 'drag') {
      return moveRect(g.start, dx, dy, { axis: g.axis ?? opt('axis'), grid: grid(), bounds: bounds() });
    }
    return resizeRect(g.start, g.handle!, dx, dy, {
      minW: opt('minw'),
      minH: opt('minh'),
      maxW: opt('maxw'),
      maxH: opt('maxh'),
      grid: grid(),
      bounds: bounds(),
      keepRatio: opt('aspectRatio'),
    });
  }

  function begin(g: Gesture, event: GestureEvent) {
    measureContent();
    g.started = true;
    g.start = rect.value;
    g.startAuto = { ...auto };
    changedInGesture.clear();
    if (g.kind === 'drag') isDragging.value = true;
    else isResizing.value = true;
    if (g.pointer) {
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

  function change(g: Gesture, dx: number, dy: number, event: GestureEvent) {
    const next = preview(g, dx, dy);
    // A side that the user has resized is not `auto` any more. The other one keeps following the content.
    if (next.w !== g.start.w) auto.w = false;
    if (next.h !== g.start.h) auto.h = false;
    if (auto.w) next.w = rect.value.w;
    if (auto.h) next.h = rect.value.h;
    wanted = next;
    commit(next);
    if (gesture !== g) return; // a listener has cancelled the gesture
    if (g.kind === 'drag') emit('dragging', outerRect(), event);
    else emit('resizing', outerRect(), event);
  }

  function release(g: Gesture) {
    gesture = null;
    g.listeners.abort();
    isDragging.value = false;
    isResizing.value = false;
    unlockSelection?.();
    unlockSelection = null;
  }

  function sendStop(g: Gesture, event?: GestureEvent) {
    if (g.kind === 'drag') emit('dragstop', outerRect(), event);
    else emit('resizestop', outerRect(), event);
    void nextTick(takeOwnersAnswer);
  }

  function finish(event: GestureEvent) {
    const g = gesture;
    if (!g) return;
    release(g);
    if (!g.started) return;
    if (g.pointer) swallowNextClick(g.pointer.target.ownerDocument);
    sendStop(g, event);
  }

  function cancelGesture(event?: GestureEvent) {
    const g = gesture;
    if (!g) return;
    release(g);
    if (!g.started) return;
    if (g.pointer) {
      // The button is still down: the click comes after it is released.
      const doc = g.pointer.target.ownerDocument;
      doc.addEventListener('pointerup', () => swallowNextClick(doc), { capture: true, once: true });
    }
    for (const side of ['w', 'h'] as const) {
      // `v-model` has already received a number, so it gets the old size as a number too.
      auto[side] = g.startAuto[side] && !isControlled(side);
      if (auto[side]) known[side] = 'auto';
    }
    changedInGesture.clear();
    wanted = g.start;
    commit(g.start);
    sendStop(g, event);
  }

  // --- Pointer --------------------------------------------------------------------------------------------------------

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

  function press(kind: Gesture['kind'], event: PointerEvent, handle?: Handle) {
    const target = event.currentTarget as Element;
    const id = event.pointerId;
    const g = createGesture({ kind, handle, pointer: { id, pageX: event.pageX, pageY: event.pageY, target } });
    gesture = g;

    const doc = target.ownerDocument;
    const listenerOptions = { capture: true, signal: g.listeners.signal };
    const on = (type: 'pointermove' | 'pointerup' | 'pointercancel', handler: (event: PointerEvent) => void) =>
      doc.addEventListener(type, (ev) => ev.pointerId === id && handler(ev), listenerOptions);
    on('pointermove', (ev) => {
      // No button: it was released where the page could not see it.
      if (ev.pointerType === 'mouse' && ev.buttons === 0) finish(ev);
      else trackPointer(g, ev);
    });
    on('pointerup', (ev) => {
      const seen = g.last ?? g.pointer!;
      if (ev.pageX !== seen.pageX || ev.pageY !== seen.pageY) trackPointer(g, ev);
      finish(ev);
    });
    on('pointercancel', finish);
    doc.addEventListener('keydown', onEscape, listenerOptions);
  }

  function trackPointer(g: Gesture, event: PointerEvent) {
    track(g, { pageX: event.pageX, pageY: event.pageY, event });
  }

  function track(g: Gesture, last: NonNullable<Gesture['last']>) {
    const dx = last.pageX - g.pointer!.pageX;
    const dy = last.pageY - g.pointer!.pageY;
    if (!g.started) {
      const distance = Math.hypot(dx, dy);
      if (distance === 0 || (g.kind === 'drag' && distance < opt('dragThreshold'))) return;
      begin(g, last.event);
      if (gesture !== g) return; // cancelled in the start event
    }
    g.last = last;
    change(g, dx / (opt('parentScaleX') || 1), dy / (opt('parentScaleY') || 1), last.event);
  }

  /** True if another finger is already holding this block. */
  function isBusy(event: PointerEvent): boolean {
    // The same pointer is pressed again: its release was lost, for example in a system menu.
    if (gesture?.pointer?.id === event.pointerId) finish(event);
    return !!gesture;
  }

  function onPointerdown(event: PointerEvent) {
    const path = event.composedPath();
    // With nested blocks only the one closest to the target reacts.
    if (path.find((node) => blockElements.has(node)) !== root.value) return;
    if (event === handlePress || isBusy(event)) return;
    setActiveByUser(true);
    if (event.button !== 0) return;
    emit('clicked', event);
    if (!isActive.value || !opt('isDraggable') || opt('axis') === 'none') return;
    if (isDragArea(path[0] as Element)) press('drag', event);
  }

  function onHandlePointerdown(handle: Handle, event: PointerEvent) {
    if (event.button !== 0) return;
    handlePress = event;
    if (isActive.value && opt('isResizable') && !isBusy(event)) press('resize', event, handle);
  }

  /** Otherwise the browser would start its own drag of an image or a link and take the pointer away. */
  function onNativeDragstart(event: DragEvent) {
    if (gesture) event.preventDefault();
  }

  // --- Keyboard -------------------------------------------------------------------------------------------------------

  function onEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !opt('keyboard') || !gesture?.started) return;
    event.preventDefault();
    cancelGesture(event);
  }

  function canMoveAlong(axis: 'x' | 'y'): boolean {
    return opt('isDraggable') && (opt('axis') === 'both' || opt('axis') === axis);
  }

  function canResizeAlong(axis: 'x' | 'y'): boolean {
    const handles = toValue(options).sticks ?? ALL_HANDLES;
    return opt('isResizable') && handles.some((handle) => (axis === 'x' ? handle[1] : handle[0]) !== 'm');
  }

  function onKeydown(event: KeyboardEvent) {
    const arrow = ARROWS[event.key];
    // Keys pressed in a field or a button inside the block belong to that element.
    if (!arrow || event.target !== event.currentTarget || event.ctrlKey || event.metaKey) return;
    if (!opt('keyboard') || !isActive.value || gesture) return;

    const axis = arrow[0] ? 'x' : 'y';
    const resize = event.altKey;
    if (!(resize ? canResizeAlong(axis) : canMoveAlong(axis))) return;
    event.preventDefault();

    const step = grid()[axis] || (event.shiftKey ? 10 : 1);
    let dx = arrow[0] * step;
    let dy = arrow[1] * step;
    let handle: Handle = axis === 'x' ? 'mr' : 'bm';
    if (resize && opt('aspectRatio')) {
      // The top left corner stays in place; `Infinity` lets the pressed direction lead.
      handle = 'br';
      if (axis === 'x') dy = Infinity;
      else dx = Infinity;
    }

    measureContent();
    const g = createGesture({ kind: resize ? 'resize' : 'drag', handle, axis });
    const next = preview(g, dx, dy);
    if (SIDES.every((side) => next[side] === g.start[side])) return;
    gesture = g;
    begin(g, event);
    if (gesture === g) change(g, dx, dy, event);
    if (gesture === g) finish(event);
  }

  const keyShortcuts = computed(() => {
    if (!opt('keyboard')) return undefined;
    const along = (allowed: (axis: 'x' | 'y') => boolean) => [
      ...(allowed('x') ? ['ArrowLeft', 'ArrowRight'] : []),
      ...(allowed('y') ? ['ArrowUp', 'ArrowDown'] : []),
    ];
    const move = along(canMoveAlong);
    const resize = along(canResizeAlong).map((key) => `Alt+${key}`);
    return [...move, ...move.map((key) => `Shift+${key}`), ...resize].join(' ') || undefined;
  });

  // --- Methods --------------------------------------------------------------------------------------------------------

  const methods: DragResizeMethods = {
    moveTo(x, y) {
      if (gesture?.started) return;
      wanted = { ...rect.value, x, y };
      settle();
    },
    resizeTo(w, h) {
      if (gesture?.started) return;
      auto.w = auto.h = false;
      wanted = { ...rect.value, w: Math.max(0, w), h: Math.max(0, h) };
      settle();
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
    stopWatching = () => {
      unregister();
      observer?.disconnect();
    };
    onLayoutChange();
    if (isActive.value) emit('activated');
  });

  onBeforeUnmount(() => {
    if (gesture) release(gesture);
    stopWatching();
  });

  // --- Bindings -------------------------------------------------------------------------------------------------------

  /** For the outer element: `<div ref="root" v-bind="rootAttrs">`. */
  const rootAttrs = computed(() => {
    const canDrag = opt('isDraggable') && opt('axis') !== 'none' && (isActive.value || !opt('preventActiveBehavior'));
    const style: CSSProperties = { left: `${rect.value.x}px`, top: `${rect.value.y}px`, zIndex: opt('z') };
    if (canDrag) style.touchAction = 'none';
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
      onKeydown,
      onFocus,
      onDragstart: onNativeDragstart,
    };
  });

  /** For the inner element: `<div ref="content" v-bind="contentAttrs">`. */
  const contentAttrs = computed(() => ({
    style: {
      width: auto.w ? 'auto' : `${rect.value.w}px`,
      height: auto.h ? 'auto' : `${rect.value.h}px`,
    },
  }));

  /** For each handle: `<div v-for="handle in handles" v-bind="handleAttrs(handle)">`. Show handles while `isActive`. */
  function handleAttrs(handle: Handle) {
    return {
      'aria-hidden': true,
      style: { touchAction: 'none' } satisfies CSSProperties,
      onPointerdown: (event: PointerEvent) => onHandlePointerdown(handle, event),
    };
  }

  return {
    root,
    content,
    /** Position and size as sent with the events. */
    rect: computed(outerRect),
    isActive: readonly(isActive),
    isDragging: readonly(isDragging),
    isResizing: readonly(isResizing),
    rootAttrs,
    contentAttrs,
    handleAttrs,
    ...methods,
  };
}
