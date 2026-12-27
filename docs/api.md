# API

`<VueDragResize>` from `vue-drag-resize` 3.x: [props](#props), [events](#events), [methods](#methods), [slot](#slot), [CSS classes](#css-classes), [CSS variables](#css-variables), [`useDragResize()`](#usedragresize), [types](#types).

```ts
import VueDragResize from 'vue-drag-resize'; // or: import { VueDragResize } from 'vue-drag-resize'
```

In a `.vue` file a prop can be written as `parentLimitation` or as `parent-limitation`. In an HTML file only the second form works.

## Props

All props are optional and react to changes at any time, also [during a gesture](#changes-from-code-during-a-gesture).

### Position and size

#### `x`

`number`, default `0`. Distance from the left edge of the parent in pixels. Supports `v-model:x`: [how it differs from `:x`](#v-model-and-one-way-props).

```html
<VueDragResize v-model:x="left" />
```

#### `y`

`number`, default `0`. Distance from the top edge of the parent in pixels. Supports `v-model:y`: [how it differs from `:y`](#v-model-and-one-way-props).

```html
<VueDragResize v-model:y="top" />
```

#### `w`

`number | 'auto'`, default `200`. Width in pixels. `'auto'` takes the width of the content and follows it until the user changes the width. The height is separate. With `parentLimitation` it is never larger than the parent. Supports `v-model:w`.

```html
<VueDragResize v-model:w="width" />
<VueDragResize w="auto">Any text</VueDragResize>
```

#### `h`

`number | 'auto'`, default `200`. Height in pixels. `'auto'` takes the height of the content and follows it until the user changes the height. The width is separate. With `parentLimitation` it is never larger than the parent. Supports `v-model:h`.

```html
<VueDragResize :w="300" h="auto">Any text</VueDragResize>
```

With `parentLimitation` a block with `'auto'` moves inside the parent when its content grows. It stays there when the content gets shorter again. It returns when the size of the parent changes, or goes where your code puts it with a new `x` or `y`.

Content that does not fit into the parent goes on outside the block. To scroll it instead:

```css
.my-block :deep(.vdr-content) {
  overflow: auto;
}
```

#### `minw`

`number`, default `50`. Smallest width the user can set. Your code can set less. A block that is already smaller keeps its width until the user makes it wider.

```html
<VueDragResize :minw="100" />
```

#### `minh`

`number`, default `50`. Smallest height the user can set. The rules are the same as for `minw`.

```html
<VueDragResize :minh="100" />
```

#### `maxw`

`number`, default `Infinity`. Largest width the user can set.

```html
<VueDragResize :maxw="600" />
```

#### `maxh`

`number`, default `Infinity`. Largest height the user can set.

```html
<VueDragResize :maxh="400" />
```

#### `z`

`number | 'auto'`, default `'auto'`. CSS `z-index` of the block.

```html
<VueDragResize :z="10" />
```

### What the user can do

#### `isDraggable`

`boolean`, default `true`. Whether the user can move the block.

```html
<VueDragResize :isDraggable="false" />
```

#### `isResizable`

`boolean`, default `true`. Whether the user can resize the block. With `false` the handles stay in the HTML with the class `not-resizable`, and the styles of the component hide them (`display: none`). The same is true for an inactive block.

```html
<VueDragResize :isResizable="false" />
```

#### `axis`

`'x' | 'y' | 'both' | 'none'`, default `'both'`. Directions in which the block can be dragged. Does not affect resizing.

```html
<VueDragResize axis="x" />
```

#### `aspectRatio`

`boolean`, default `false`. Keeps the ratio of width to height while the user resizes the block.

```html
<VueDragResize :w="320" :h="180" :aspectRatio="true" />
```

#### `sticks`

`Handle[]`, default `['tl', 'tm', 'tr', 'mr', 'br', 'bm', 'bl', 'ml']`. Which handles to show. The first letter is top, middle or bottom, the second one is left, middle or right.

```html
<VueDragResize :sticks="['ml', 'mr']" />
```

#### `stickSize`

`number`, default `8`. Visible size of the handles in pixels. The area that reacts to a press is larger: see [accessibility.md](accessibility.md#size-of-the-press-area). On a small block large handles are reduced to the distance between their centers, but not below 8 pixels, so that they cover each other less. On a block smaller than 16 pixels they still overlap. While the prop has its default value, the CSS variable `--vdr-handle-size` works too.

```html
<VueDragResize :stickSize="12" />
```

#### `dragHandle`

`string`, default `undefined`. CSS selector. A drag starts only from matching elements inside the block and from what is in them. The handles for resizing are not affected.

```html
<VueDragResize dragHandle=".title"><p class="title">Drag here</p></VueDragResize>
```

#### `dragCancel`

`string`, default `undefined`. CSS selector. A drag never starts from matching elements inside the block. Text in them can be selected.

```html
<VueDragResize dragCancel=".text"><p class="text">Select me</p></VueDragResize>
```

#### `dragThreshold`

`number`, default `3`. How far the pointer must move, in screen pixels, before a press becomes a drag. With `0` a drag starts with the first movement; a press without a movement is never a drag. Resizing starts with the first movement.

```html
<VueDragResize :dragThreshold="8" />
```

### Limits and grid

#### `parentLimitation`

`boolean`, default `false`. Keeps the block inside the parent, both for the user and for the values from your code. While the parent has no width or no height (it is hidden, for example), there is no limit along that side.

```html
<VueDragResize :parentLimitation="true" />
```

#### `parentW`

`number`, default `0`. Width of the area for `parentLimitation`. `0` means: measure the parent and follow its size.

```html
<VueDragResize :parentLimitation="true" :parentW="800" />
```

#### `parentH`

`number`, default `0`. Height of the area for `parentLimitation`. `0` means: measure the parent and follow its size.

```html
<VueDragResize :parentLimitation="true" :parentH="600" />
```

#### `snapToGrid`

`boolean`, default `false`. The user moves and resizes the block in steps of `gridX` and `gridY`. When the block is moved, the edge that is closer to a line of the grid lands on it. `parentLimitation` is applied after that, so at the edge of the parent the block can stand between the lines. Values from your code do not snap.

```html
<VueDragResize :snapToGrid="true" :gridX="20" :gridY="20" />
```

#### `gridX`

`number`, default `50`. Horizontal step in pixels. `0` turns the grid off along this axis.

```html
<VueDragResize :snapToGrid="true" :gridX="20" />
```

#### `gridY`

`number`, default `50`. Vertical step in pixels. `0` turns the grid off along this axis.

```html
<VueDragResize :snapToGrid="true" :gridY="20" />
```

#### `parentScaleX`

`number`, default `1`. Horizontal scale of the parent, the same number as in its CSS `transform: scale()`.

```html
<VueDragResize :parentScaleX="0.5" :parentScaleY="0.5" />
```

#### `parentScaleY`

`number`, default `1`. Vertical scale of the parent, the same number as in its CSS `transform: scale()`.

```html
<VueDragResize :parentScaleX="0.5" :parentScaleY="0.5" />
```

### Active state

#### `isActive`

`boolean`, default `false`. An active block shows its handles and can be changed. The user changes the state by a press on the block or outside it, and by focus from the keyboard. Supports `v-model:isActive`.

```html
<VueDragResize v-model:isActive="active" />
```

#### `preventActiveBehavior`

`boolean`, default `false`. The user does not change the active state, only `isActive` does. An inactive block can then be neither dragged nor resized. If you set `isActive` in `clicked`, that press only selects the block; the next one can drag it. Focus from the keyboard does not make the block active either: set `isActive` in `@focusin`.

```html
<VueDragResize :isActive="selectedId === item.id" :preventActiveBehavior="true" />
```

### Keyboard and screen readers

#### `keyboard`

`boolean`, default `true`. Control from the keyboard. With `false` the block cannot be focused. The keys are listed in [accessibility.md](accessibility.md#keyboard).

```html
<VueDragResize :keyboard="false" />
```

#### `ariaLabel`

`string`, default `undefined`. Name of the block for screen readers. Can be written as `aria-label`.

```html
<VueDragResize aria-label="Company logo" />
```

#### `ariaValueText`

`(rect: DragResizeRect) => string`. By default the text is "x 120, y 40, width 200, height 100". Text of the announcement for screen readers. It is updated after a change from the keyboard.

```html
<VueDragResize :ariaValueText="(rect) => `${rect.width} by ${rect.height} pixels`" />
```

### Look

#### `contentClass`

`string`, default `''`. Extra class for the root element of the block. A usual `class` works too.

```html
<VueDragResize contentClass="card" />
```

### `v-model` and one-way props

`x`, `y`, `w` and `h` can be bound in two ways:

- **One-way, `:x="x"`.** The prop says where the block is, and the user moves it from there. Your `x` does not change. Save the result once, in `dragstop`.
- **`v-model:x="x"`**, the same as `:x` together with `@update:x`. Your value then wins after every step: if you have stored another number than the one from `update:x`, or have not stored it at all, the block takes yours. This is how you can limit or refuse a move.

**A listener of `update:x` next to `:x` always means the second way, even if it only shows a hint.** If it does not store the number, the block stands still. Show the hint in `dragging` instead:

```html
<!-- The block does not move: `item.x` is the same until the end of the drag. -->
<VueDragResize :x="item.x" @update:x="hint = $event" @dragstop="save" />

<!-- Works. -->
<VueDragResize :x="item.x" @dragging="hint = $event.left" @dragstop="save" />
```

This rule is for `x`, `y`, `w` and `h`. `isActive` is different: if you do not store `update:isActive`, the block stays as the user has left it. To decide about it yourself, use [`preventActiveBehavior`](#preventactivebehavior).

### When a new value is applied

The block looks at a prop when the prop changes. For every side it remembers the last number that it and your page have exchanged: the one it got from the prop or the one it sent in `update:x`. If the prop has changed to another number, it is applied at once. If it has changed to that same number, nothing happens.

- **A rounded number that comes back is not a command.** In a scaled parent the block can stand at 10.4. It sends 10, `v-model` returns 10, and the block stays at 10.4.
- **10, then 20, then 10** are two commands. The block goes to 20 and back to 10.
- **Writing the number that the prop already has is not a command.** With `:x="10"` and without `v-model` the user has moved the block to 50. Your `x` is still 10. When you write 10 once more, the prop does not change, so Vue tells the block nothing. Use `v-model:x`, or call [`moveTo(10, y)`](#methods) while the user does not hold the block.

After that the limits are applied. If `parentLimitation` changes your number, `update:x` tells you the corrected one.

### Changes from code during a gesture

Nothing is put off until the end of the gesture:

- While the user holds the block, the pointer decides about the sides that the gesture changes: `x` and `y` in a drag, all four in a resize. A value from your code for such a side is shown at once and stays until the next movement of the pointer.
- The other sides follow your code at once and keep your value: `w` and `h` in a drag, and with `axis="x"` also `y`.
- With `v-model` your value wins after every step, as described above.
- A release of the pointer changes nothing: the result is what is on the screen.
- A cancel returns only the sides that the gesture changes: `x` and `y` after a drag (only one of them with `axis="x"` or `axis="y"`), all four after a resize. A new `w` that your code has set during a drag stays.
- A side that is `'auto'` follows its content during a gesture too, until the user changes that side.
- New limits (`parentLimitation`, `parentW`, `parentH`, the size of the parent) apply at once.
- The `axis` of a drag is chosen at its first movement, the one that passes `dragThreshold`. A later change of `axis` is for the next drag.
- `isResizable`, `sticks` and `isActive` are checked at the first movement of a handle. If the handle is not allowed any more, the resize does not start.

## Events

`rect` is a [`DragResizeRect`](#types): `{ left, top, width, height }` in whole pixels of the parent. `event` is the browser event behind the change: a `PointerEvent` or a `KeyboardEvent`. It is missing in the end event when the gesture was stopped by the method `cancel()`.

When the user presses an inactive block, the order is `activated`, `update:isActive`, `clicked`, and then, if the pointer moves, `dragstart`, `dragging` (many times), `dragstop`.

A change of props from your code sends no events except `update:x`, `update:y`, `update:w` and `update:h`, and these only when `parentLimitation` has corrected your values. If the limits change during a gesture, the block is corrected at once and only the `update:` events are sent, without one more `dragging` or `resizing`. A new `isActive` sends `activated` or `deactivated`.

`dragstop` and `resizestop` come at once after a release of the pointer. If the browser takes the pointer away (`pointercancel`), the gesture ends where the block is: nothing is returned.

After an arrow key, Escape and `cancel()` they come a little later, when your application has answered to `update:x` and the others, so that `rect` has the numbers that it has accepted. For one block the end of a gesture always comes before the start of the next one. Between two blocks there is no such order: if an arrow key moves block A and the pointer is released on block B in the same tick, the end of B can come first. In a list, bind the listener with the key of the item: `@dragstop="(rect) => save(item.id, rect)"`.

#### `clicked`

`(event: PointerEvent)`. The main mouse button or a finger is pressed on the block, before any drag. It comes after `activated` and `update:isActive`. A press on a handle does not send it.

To hide the press from the elements around the block, use the browser's event: `@pointerdown.stop`. It works for the handles too. `@clicked.stop` does not: there is no `clicked` for a handle. Listeners in the capture phase see the press in any case.

```html
<VueDragResize @clicked="(event) => console.log(event.pointerType)" />
```

#### `activated`

No arguments. The block became active. Also sent when a block with `isActive` appears on the page.

```html
<VueDragResize @activated="selectedId = item.id" />
```

#### `deactivated`

No arguments. The block is no longer active. After a press outside this event comes before the `click` of the pressed button. So do not clear the selection here if a button outside has to work with the selected block: see [the recipe](recipes/action-button-outside.md).

```html
<VueDragResize @deactivated="isTextEdited = false" />
```

#### `dragstart`

`(rect, event)`. The user has started to move the block. `rect` is the position before the move.

```html
<VueDragResize @dragstart="(rect) => (before = rect)" />
```

#### `dragging`

`(rect, event)`. The block is being moved.

```html
<VueDragResize @dragging="({ left, top }) => console.log(left, top)" />
```

#### `dragstop`

`(rect, event)`. The move is over or was cancelled. `rect` is where the block is now: after a cancel `left` and `top` are from before the move.

If the block is removed before your application has answered to an arrow key, Escape or `cancel()`, `dragstop` is sent during the removal and may have a number that you have refused. The same can happen if your code starts a gesture of the pointer before that answer, as a test can do. So save the number that your application has accepted, from your own data, not the one from the event. A block that is removed while the pointer still drags it sends no `dragstop`. The same is true for `resizestop`.

```html
<VueDragResize @dragstop="(rect) => save(rect)" />
```

#### `resizestart`

`(rect, event)`. The user has started to resize the block. `rect` is the size before that.

```html
<VueDragResize @resizestart="(rect) => (before = rect)" />
```

#### `resizing`

`(rect, event)`. The block is being resized. With the left and top handles the position changes too.

```html
<VueDragResize @resizing="({ width, height }) => console.log(width, height)" />
```

#### `resizestop`

`(rect, event)`. The resize is over or was cancelled.

If a side is `'auto'` and the text has wrapped in the same frame as the release, `rect` still has the old size of that side. When you need the exact one, read it from the page after the update: `await nextTick()`, and then `offsetHeight` of the block.

After an arrow key, Escape and `cancel()` the content is measured again before the end event, but not more than twice. If the size depends on the position, for example the text shows `x`, and `parentLimitation` has moved the block twice, `rect` of `resizestop` or `dragstop` can have the size from before the second move. The position is right. When you need the size too, read it from the page in the same way.

```html
<VueDragResize @resizestop="(rect) => save(rect)" />
```

#### `update:x`, `update:y`

`(value: number)`. New values for `v-model`, in whole pixels. Only for the sides that have changed. A listener next to `:x` makes the block controlled: see [`v-model` and one-way props](#v-model-and-one-way-props).

```html
<VueDragResize v-model:x="x" v-model:y="y" />
```

#### `update:w`, `update:h`

`(value: number | 'auto')`. New values for `v-model`, in whole pixels. `'auto'` comes only when Escape or `cancel()` returns a block that had this size, so a block that never had `'auto'` always sends numbers.

```html
<VueDragResize v-model:w="w" v-model:h="h" />
```

With numbers only, `v-model:w` works with `ref(200)` as it is. With `'auto'` write the type:

```ts
const w = ref<number | 'auto'>('auto');
```

In TypeScript a listener of your own has to accept both types. If the block never had `'auto'`, turn the value into a number. Do not do this with `'auto'`: `Number('auto')` is `NaN`.

```html
<!-- const w = ref(200) -->
<VueDragResize :w="w" @update:w="(value) => (w = Number(value))" />

<!-- const w = ref<number | 'auto'>('auto') -->
<VueDragResize :w="w" @update:w="(value) => (w = value)" />
```

#### `update:isActive`

`(value: boolean)`. The user made the block active or inactive.

```html
<VueDragResize v-model:isActive="active" />
```

## Methods

Available through a template ref. In most cases `v-model` is enough.

```html
<VueDragResize ref="block" />
<button type="button" @click="block?.moveTo(100, 40)">Move</button>
```

```ts
const block = ref<InstanceType<typeof VueDragResize> | null>(null);
```

The ref is empty until the block is on the page. So call the methods in a listener or in `onMounted`, not right in `<script setup>`.

`moveTo()` and `resizeTo()` do nothing during a gesture, not even `resizeTo()` during a drag. A prop is a fact about your data, so the block must take it at any moment. A method is a single command, and the user who holds the block is more important. To change the size during a drag, change `w` and `h`.

#### `moveTo(x, y)`

Moves the block. Respects `parentLimitation`. Sends `update:x` and `update:y` if they have changed, no gesture events.

If `w` or `h` is `'auto'` and `parentLimitation` is on, both numbers are sent only after the page is updated and the content is measured. Until then your data has both old numbers. Do not count on a fixed number of ticks: use the `update:` events. A block that is removed before that sends nothing. So if you return the block and close it in the same listener, write `x` and `y` into your own data instead of calling `moveTo()`.

#### `resizeTo(w, h)`

Resizes the block. Respects `parentLimitation`, but not `minw`, `minh`, `maxw`, `maxh`. Sends `update:w` and `update:h` if they have changed, no gesture events. If the larger block does not fit where it is, it is moved inside the parent, and `update:x` or `update:y` is sent too.

#### `cancel()`

Stops the current gesture and returns what it has changed: the position after a drag, the position and the size after a resize. A size that was `'auto'` is `'auto'` again. Sends `dragstop` or `resizestop` after your application has answered to the returned values, usually on the next tick.

The block returns to where it was seen when the gesture began. If a smaller parent had moved or reduced it before that, the sides that the gesture has changed keep these values after `cancel()` or Escape, also when the parent has room again. The other sides return to the values from your application.

## Slot

The default slot is the content of the block. The slot has no props.

```html
<VueDragResize><img src="/photo.jpg" alt="" width="100%" /></VueDragResize>
```

Browsers have a drag of their own for pictures and links. The block turns it off wherever the block itself can be dragged, so `draggable="false"` is not needed. In the places where a drag of the block does not start (`dragCancel`, outside `dragHandle`, a block with `:isDraggable="false"`), pictures and links behave as usual.

## CSS classes

| Class | Element |
| --- | --- |
| `vdr` | The block |
| `active`, `vdr--active` | The active block |
| `inactive` | The inactive block |
| `vdr--dragging` | The block while it is dragged |
| `vdr--resizing` | The block while it is resized |
| `content-container`, `vdr-content` | The element with the size of the block; the slot is inside it |
| `vdr-stick`, `vdr-handle` | A handle |
| `vdr-stick-tl`, `vdr-handle-tl` | The top left handle; the same for `tm`, `tr`, `mr`, `br`, `bm`, `bl`, `ml` |
| `not-resizable` | A handle of a block with `:isResizable="false"`. It is in the HTML, but hidden |
| `vdr-live` | The hidden text for screen readers in an active block |

The names in pairs are the old one and the new one. Both stay.

In a `<style scoped>` the root of the block and your content are styled as usual. For the elements that belong to the component use `:deep()`:

```css
.my-block :deep(.vdr-handle) {
  border-radius: 50%;
}
```

## CSS variables

These variables are public:

| Variable | Default | What it sets |
| --- | --- | --- |
| `--vdr-handle-size` | `8px` | Visible size of the handles. Reduced on a small block, like `stickSize` |
| `--vdr-handle-bg` | `#fff` | Background of the handles |
| `--vdr-handle-border` | `1px solid #6c6c6c` | Border of the handles |
| `--vdr-outline` | `1px dashed #d6d6d6` | Outline of the active block |
| `--vdr-css` | | Set it to `1` on `:root`, and the component does not add its styles. Everything is then up to you, including `position: absolute` and hiding the handles of an inactive block. Any value counts, even `0` |

```css
.editor {
  --vdr-outline: 1px solid #1a73e8;
}
```

The styles are added to the start of `<head>` when the first block appears, so your rule with the same specificity wins. If `vue-drag-resize/style.css` is imported, nothing is added. Import it for server rendering and for pages whose Content Security Policy forbids inline `<style>`. Such a policy was not tested on a real site.

## `useDragResize()`

**Experimental.** The names of the options are the same as the props and are stable. What the function returns may change in 3.1.

The behavior without the component's markup and styles, for a block with your own elements. Not available in the file for the `<script>` tag.

```ts
const block = useDragResize(options, emit);
```

- `options`: an object, a reactive object, a ref or a getter with the same names as the props, except `stickSize` and `contentClass`.
- `emit(event, ...args)`: called with the names and arguments of the events above. To keep your values in sync, store the values from `update:x`, `update:y`, `update:w` and `update:h`.

| Returned | Type | What it is |
| --- | --- | --- |
| `root` | `Ref<HTMLElement \| null>` | Template ref of the outer element |
| `rootAttrs` | `ComputedRef<HTMLAttributes>` | `v-bind` for the outer element, which must be absolutely positioned |
| `content` | `Ref<HTMLElement \| null>` | Template ref of the element with the size |
| `contentAttrs` | `ComputedRef<HTMLAttributes>` | `v-bind` for it |
| `handleAttrs(handle)` | `HTMLAttributes` | `v-bind` for a handle. Show the handles while `isActive` is true |
| `rect` | `ComputedRef<DragResizeRect>` | Position and size |
| `isActive`, `isDragging`, `isResizing` | `Readonly<Ref<boolean>>` | State |
| `announcement` | `Readonly<Ref<string>>` | Text for an element with `aria-live="polite"` |
| `moveTo`, `resizeTo`, `cancel` | functions | The [methods](#methods) |

A complete block with its own markup. Like the component, it needs a parent with `position: relative`:

<!-- example: headless.vue -->
```vue
<script setup lang="ts">
/**
 * A block with its own markup on `useDragResize()`: a picture frame with one handle and a caption with its size.
 *
 * What the engine needs from the markup:
 * - the outer element is absolutely positioned and gets `ref="root"` and `rootAttrs`;
 * - the element with the size gets `ref="content"` and `contentAttrs`;
 * - every handle gets `handleAttrs(handle)` and is shown only while the block is active;
 * - nothing else may make the outer element larger: the handle is placed by its edges, so the caption is taken out of the flow.
 */
import { reactive } from 'vue';
import { useDragResize, type Handle } from 'vue-drag-resize';

const handles: Handle[] = ['br'];
const frame = reactive({ x: 20, y: 20, w: 160, h: 90, minw: 80, minh: 45, aspectRatio: true, sticks: handles, ariaLabel: 'Frame' });

const { root, content, rect, isActive, isDragging, rootAttrs, contentAttrs, handleAttrs, announcement } = useDragResize(
  frame,
  (event, ...args) => {
    // Keep the values that belong to this component in sync, the same way as `v-model:x` does.
    if (event === 'update:x') frame.x = args[0] as number;
    if (event === 'update:y') frame.y = args[0] as number;
    if (event === 'update:w') frame.w = args[0] as number;
    if (event === 'update:h') frame.h = args[0] as number;
  },
);
</script>

<template>
  <figure ref="root" v-bind="rootAttrs" class="frame" :class="{ lifted: isDragging }">
    <div ref="content" v-bind="contentAttrs" class="picture"><slot></slot></div>
    <figcaption>{{ rect.width }} × {{ rect.height }}</figcaption>
    <template v-if="isActive">
      <i v-for="handle in handles" :key="handle" v-bind="handleAttrs(handle)" class="corner"></i>
    </template>
    <span class="hidden" aria-live="polite">{{ announcement }}</span>
  </figure>
</template>

<style scoped>
.frame {
  position: absolute;
  margin: 0;
}
.lifted {
  opacity: 0.8;
}
.picture {
  background: #dfe7f5;
}
.corner {
  position: absolute;
  right: -12px;
  bottom: -12px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #1a73e8;
  cursor: nwse-resize;
}
.hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
figcaption {
  position: absolute;
  top: 100%;
  left: 0;
  white-space: nowrap;
}
</style>
```

## Types

```ts
import type { Axis, DragResizeEmits, DragResizeMethods, DragResizeProps, DragResizeRect, GestureEvent, Handle, Size } from 'vue-drag-resize';
import type { DragResizeEmit, UseDragResizeOptions, UseDragResizeReturn, VueDragResizeComponent } from 'vue-drag-resize';
```

| Type | What it is |
| --- | --- |
| `DragResizeRect` | `{ left: number; top: number; width: number; height: number }` |
| `Handle` | `'tl' \| 'tm' \| 'tr' \| 'mr' \| 'br' \| 'bm' \| 'bl' \| 'ml'` |
| `Axis` | `'x' \| 'y' \| 'both' \| 'none'` |
| `Size` | `number \| 'auto'` |
| `GestureEvent` | `PointerEvent \| KeyboardEvent` |
| `DragResizeProps`, `DragResizeEmits`, `DragResizeMethods` | Props, events and methods of the component |
| `VueDragResizeComponent` | The component itself |
| `UseDragResizeOptions`, `DragResizeEmit`, `UseDragResizeReturn` | Arguments and result of `useDragResize()` |
