import type { AllowedComponentProps, ComponentCustomProps, ComponentPublicInstance, VNodeProps } from 'vue';

/**
 * A resize handle. First letter: `t` top, `m` middle, `b` bottom. Second letter: `l` left, `m` middle, `r` right.
 *
 * @example 'br' // bottom right corner
 */
export type Handle = 'tl' | 'tm' | 'tr' | 'mr' | 'br' | 'bm' | 'bl' | 'ml';

/** Directions in which the block may be dragged. */
export type Axis = 'x' | 'y' | 'both' | 'none';

/** Width or height: pixels, or `'auto'` to take the size of the content. */
export type Size = number | 'auto';

/**
 * Position and size sent with the events. Whole pixels, in the parent's coordinates.
 *
 * @example { left: 120, top: 40, width: 200, height: 100 }
 */
export interface DragResizeRect {
  /** Distance from the left edge of the parent. */
  left: number;
  /** Distance from the top edge of the parent. */
  top: number;
  width: number;
  height: number;
}

/** Props of `<VueDragResize>`. `useDragResize()` takes the same names as options. */
export interface DragResizeProps {
  /**
   * Whether the block is active: shows its handles and reacts to dragging. Use `v-model:isActive` to keep it in sync.
   * @default false
   * @example :isActive="true"
   */
  isActive?: boolean;
  /**
   * Turns off activation by click and focus, and deactivation by a press outside. Only `isActive` decides.
   * @default false
   * @example :isActive="selectedId === item.id" :preventActiveBehavior="true"
   */
  preventActiveBehavior?: boolean;
  /**
   * Whether the user can move the block.
   * @default true
   * @example :isDraggable="false"
   */
  isDraggable?: boolean;
  /**
   * Whether the user can resize the block.
   * @default true
   * @example :isResizable="false"
   */
  isResizable?: boolean;
  /**
   * Keeps the width to height ratio while the user resizes the block.
   * @default false
   * @example :aspectRatio="true"
   */
  aspectRatio?: boolean;
  /**
   * Keeps the block inside its parent, both for the user and for values set from code.
   * @default false
   * @example :parentLimitation="true"
   */
  parentLimitation?: boolean;
  /**
   * Moves and resizes the block in steps of `gridX` and `gridY`.
   * @default false
   * @example :snapToGrid="true" :gridX="20" :gridY="20"
   */
  snapToGrid?: boolean;
  /**
   * Horizontal grid step in pixels. Works together with `snapToGrid`.
   * @default 50
   * @example :gridX="20"
   */
  gridX?: number;
  /**
   * Vertical grid step in pixels. Works together with `snapToGrid`.
   * @default 50
   * @example :gridY="20"
   */
  gridY?: number;
  /**
   * Width of the area for `parentLimitation`. `0` means "measure the parent element and follow its size".
   * @default 0
   * @example :parentW="800"
   */
  parentW?: number;
  /**
   * Height of the area for `parentLimitation`. `0` means "measure the parent element and follow its size".
   * @default 0
   * @example :parentH="600"
   */
  parentH?: number;
  /**
   * Horizontal scale of the parent, the same number as in its CSS `transform: scale()`.
   * @default 1
   * @example :parentScaleX="0.5"
   */
  parentScaleX?: number;
  /**
   * Vertical scale of the parent, the same number as in its CSS `transform: scale()`.
   * @default 1
   * @example :parentScaleY="0.5"
   */
  parentScaleY?: number;
  /**
   * Width in pixels, or `'auto'` to take the width of the content. Can be changed at any time; supports `v-model:w`.
   * @default 200
   * @example v-model:w="width"
   */
  w?: Size;
  /**
   * Height in pixels, or `'auto'` to take the height of the content. Can be changed at any time; supports `v-model:h`.
   * @default 200
   * @example :h="'auto'"
   */
  h?: Size;
  /**
   * Smallest width the user can resize to.
   * @default 50
   * @example :minw="100"
   */
  minw?: number;
  /**
   * Smallest height the user can resize to.
   * @default 50
   * @example :minh="100"
   */
  minh?: number;
  /**
   * Largest width the user can resize to.
   * @default Infinity
   * @example :maxw="600"
   */
  maxw?: number;
  /**
   * Largest height the user can resize to.
   * @default Infinity
   * @example :maxh="400"
   */
  maxh?: number;
  /**
   * Distance from the left edge of the parent in pixels. Can be changed at any time; supports `v-model:x`.
   * @default 0
   * @example v-model:x="left"
   */
  x?: number;
  /**
   * Distance from the top edge of the parent in pixels. Can be changed at any time; supports `v-model:y`.
   * @default 0
   * @example v-model:y="top"
   */
  y?: number;
  /**
   * CSS `z-index` of the block.
   * @default 'auto'
   * @example :z="10"
   */
  z?: number | 'auto';
  /**
   * Visible size of the handles in pixels. The area that reacts to a press is 24 pixels, 44 for fingers; in a small block it is
   * reduced to the distance between neighboring handles. Large handles are reduced there too, but not below 8 pixels.
   * With the default value the size can also be set by the CSS variable `--vdr-handle-size`.
   * @default 8
   * @example :stickSize="12"
   */
  stickSize?: number;
  /**
   * Which handles to show.
   * @default ['tl', 'tm', 'tr', 'mr', 'br', 'bm', 'bl', 'ml']
   * @example :sticks="['ml', 'mr']"
   */
  sticks?: Handle[];
  /**
   * Directions in which the block can be dragged. Does not affect resizing.
   * @default 'both'
   * @example axis="x"
   */
  axis?: Axis;
  /**
   * CSS selector inside the block. Dragging starts only from matching elements and their children.
   * @default undefined
   * @example dragHandle=".title-bar"
   */
  dragHandle?: string;
  /**
   * CSS selector inside the block. Dragging never starts from matching elements and their children.
   * @default undefined
   * @example dragCancel=".text"
   */
  dragCancel?: string;
  /**
   * Extra CSS class for the root element.
   * @default ''
   * @example contentClass="card"
   */
  contentClass?: string;
  /**
   * How far the pointer must move, in screen pixels, before a press becomes a drag.
   * @default 3
   * @example :dragThreshold="8"
   */
  dragThreshold?: number;
  /**
   * Keyboard control. Arrows on the focused block move it, arrows on a focused handle resize it by that handle. The step is
   * 1 pixel or one grid cell, with Shift 10 times more. Escape undoes everything that the keyboard has done since
   * the focus came to the block, not only the last step. After a gesture of the pointer or after Escape it starts over.
   * @default true
   * @example :keyboard="false"
   */
  keyboard?: boolean;
  /**
   * Name of the block for screen readers.
   * @default undefined
   * @example aria-label="Company logo"
   */
  ariaLabel?: string;
  /**
   * Text of the announcement for screen readers. It is updated after the block was changed from the keyboard.
   * @default (rect) => `x ${rect.left}, y ${rect.top}, width ${rect.width}, height ${rect.height}`
   * @example :ariaValueText="(rect) => `${rect.width} by ${rect.height} pixels`"
   */
  ariaValueText?: (rect: DragResizeRect) => string;
}

/** Browser event behind a gesture. Missing when the gesture was ended from code by `cancel()`. */
export type GestureEvent = PointerEvent | KeyboardEvent;

/** Events of `<VueDragResize>` with their arguments. */
export interface DragResizeEmits {
  /**
   * The main button was pressed on the block, before any dragging. The argument is the browser event.
   * @example @clicked="(event) => select(item.id)"
   */
  clicked: [event: PointerEvent];
  /**
   * The block became active.
   * @example @activated="selectedId = item.id"
   */
  activated: [];
  /**
   * The block is no longer active.
   * @example @deactivated="isTextEdited = false"
   */
  deactivated: [];
  /**
   * The user started to move the block. Carries the position before the move.
   * @example @dragstart="(rect) => (before = rect)"
   */
  dragstart: [rect: DragResizeRect, event?: GestureEvent];
  /**
   * The block is being moved.
   * @example @dragging="({ left, top }) => console.log(left, top)"
   */
  dragging: [rect: DragResizeRect, event?: GestureEvent];
  /**
   * The user finished moving the block, or the move was cancelled.
   * @example @dragstop="(rect) => save(rect)"
   */
  dragstop: [rect: DragResizeRect, event?: GestureEvent];
  /**
   * The user started to resize the block. Carries the size before the change.
   * @example @resizestart="(rect) => (before = rect)"
   */
  resizestart: [rect: DragResizeRect, event?: GestureEvent];
  /**
   * The block is being resized.
   * @example @resizing="({ width, height }) => console.log(width, height)"
   */
  resizing: [rect: DragResizeRect, event?: GestureEvent];
  /**
   * The user finished resizing the block, or the resize was cancelled.
   * @example @resizestop="(rect) => save(rect)"
   */
  resizestop: [rect: DragResizeRect, event?: GestureEvent];
  /**
   * New `x` for `v-model:x`. Whole pixels.
   * @example v-model:x="left"
   */
  'update:x': [value: number];
  /**
   * New `y` for `v-model:y`. Whole pixels.
   * @example v-model:y="top"
   */
  'update:y': [value: number];
  /**
   * New `w` for `v-model:w`. Whole pixels, or `'auto'` when Escape returns a block that had `w="auto"`.
   * @example v-model:w="width"
   */
  'update:w': [value: Size];
  /**
   * New `h` for `v-model:h`. Whole pixels, or `'auto'` when Escape returns a block that had `h="auto"`.
   * @example v-model:h="height"
   */
  'update:h': [value: Size];
  /**
   * New state for `v-model:isActive`.
   * @example v-model:isActive="active"
   */
  'update:isActive': [value: boolean];
}

/** Methods of the component instance, available through a template ref. */
export interface DragResizeMethods {
  /**
   * Moves the block. Respects `parentLimitation`. Sends only `update:x` and `update:y`. Does nothing during a gesture.
   * @example block.value.moveTo(100, 40)
   */
  moveTo(x: number, y: number): void;
  /**
   * Resizes the block. Respects `parentLimitation`. Sends only `update:*` events. Does nothing during a gesture.
   * @example block.value.resizeTo(300, 200)
   */
  resizeTo(w: number, h: number): void;
  /**
   * Stops the current gesture and puts the block back where it was. Sends `dragstop` or `resizestop` on the next tick.
   * @example block.value.cancel()
   */
  cancel(): void;
}

/** The events as listeners: `onDragging`, `onUpdate:x` and so on. */
type Listeners = {
  [K in keyof DragResizeEmits as `on${Capitalize<K>}`]?: (...args: DragResizeEmits[K]) => void;
};

/**
 * Type of the component. Written by hand, because the generated one fits only the minor version of Vue it was built with.
 */
export interface VueDragResizeComponent {
  new (...args: any[]): ComponentPublicInstance<
    DragResizeProps & Listeners,
    DragResizeMethods,
    {},
    {},
    {},
    {},
    VNodeProps & AllowedComponentProps & ComponentCustomProps
  > & {
    $slots: {
      /** Content of the block. */
      default?(): unknown;
    };
  };
}
