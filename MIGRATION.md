# Migration to 3.0

In most projects it is enough to change the version. The props and events have the same names. Two things differ in types and default values: the argument of `clicked` is now a `PointerEvent`, and `dragHandle` and `dragCancel` are `undefined` by default, not `null`.

```bash
npm i vue-drag-resize@next
```

| Your Vue | Version of vue-drag-resize | Install |
| --- | --- | --- |
| 3.3 or newer, below 4 | 3.x | `npm i vue-drag-resize@next` |
| 2.x | 1.5.5, frozen | `npm i vue-drag-resize@vue2` |

**Imports from `vue-drag-resize/src` do not work in 3.x:** the package has only the built files. On Vue 3.3 or newer replace any of them with the import of the package:

```diff
-import VueDragResize from 'vue-drag-resize/src';
-import VueDragResize from 'vue-drag-resize/src/components/vue-drag-resize.vue';
-import VueDragResize from 'vue-drag-resize/src/component/vue-drag-resize.vue';
+import VueDragResize from 'vue-drag-resize';
```

A project on Vue 2 stays on `vue-drag-resize@vue2` and keeps its imports.

- [From 1.x (Vue 2)](#from-1x-vue-2)
- [From 2.x (Vue 3)](#from-2x-vue-3)
- [Coming from a fork or from `vue-drag-resize/src`](#coming-from-a-fork-or-from-vue-drag-resizesrc)
- [What behaves differently](#what-behaves-differently)

## From 1.x (Vue 2)

1. Move the project to Vue 3.3 or newer. Version 3 does not work with Vue 2.
2. `Vue.component('vue-drag-resize', VueDragResize)` becomes `app.component('VueDragResize', VueDragResize)`. Both `<VueDragResize>` and `<vue-drag-resize>` work after that.
3. The named export `install` is gone. Register the component as shown above, or import it where you use it.
4. With a `<script>` tag the component no longer registers itself. The global `VueDragResize` is now the component itself, not an object with `default`:

   ```html
   <script src="https://cdn.jsdelivr.net/npm/vue@3"></script>
   <script src="https://cdn.jsdelivr.net/npm/vue-drag-resize@next"></script>
   <script>
     Vue.createApp({ /* ... */ }).component('VueDragResize', VueDragResize).mount('#app');
   </script>
   ```

5. Read the list "What behaves differently" below.

## From 2.x (Vue 3)

1. Update Vue to 3.3 or newer first. On an older Vue npm stops with a conflict of versions, and the component is not checked there.
2. Remove the workarounds: a changing `key`, `setTimeout` or `nextTick` around `x`, `y`, `w`, `h`, `@mousedown.stop` on fields, your own `.d.ts` file, a patched copy of the component.
3. Read the list below.

## Coming from a fork or from `vue-drag-resize/src`

Before 3.0 plain `npm i vue-drag-resize` gave the version for Vue 2, and the version for Vue 3 was only under a tag. So people installed the fork `vue3-drag-resize` or imported the source file of the component. This path is no longer needed. Two lines change.

The fork, `package.json`:

```diff
-    "vue3-drag-resize": "^2.0.5",
+    "vue-drag-resize": "^3.0.0-rc.1",
```

and the import:

```diff
-import VueDragResize from 'vue3-drag-resize';
+import VueDragResize from 'vue-drag-resize';
```

The source file, `package.json`:

```diff
-    "vue-drag-resize": "^1.5.4",
+    "vue-drag-resize": "^3.0.0-rc.1",
```

and the import:

```diff
-import VueDragResize from 'vue-drag-resize/src/components/vue-drag-resize.vue';
+import VueDragResize from 'vue-drag-resize';
```

If you wrote your own `declare module 'vue-drag-resize'`, delete it: it hides the types from the package. Then read the list below.

## What behaves differently

### Changing props from code

- A new `x`, `y`, `w` or `h` is applied exactly as given. It does not make the block active and sends no `clicked`, `activated`, `dragging`, `dragstop`, `resizing` or `resizestop`. If you relied on these events after your own change, do that work where you change the value.
- `minw`, `minh`, `maxw`, `maxh` and the grid limit only the user. Your code may set a smaller size or a position between the grid lines.
- With `parentLimitation` the values from code, including the first ones, are brought inside the parent: a block that is too large is reduced, then moved inside. `update:x` and the other `update:` events tell you the new values.
- When the parent changes its size, a block with `parentLimitation` moves inside the new limits, and returns when there is room again, if nobody has dragged or resized it in between. A cancelled gesture counts too.
- Without `v-model` your `x` keeps its old number after a drag. Writing that same number once more does not return the block, because the prop does not change: use `v-model:x` or `moveTo()`. [More](docs/api.md#when-a-new-value-is-applied)
- Values from your code apply at once, also while the user holds the block. During a drag the pointer decides about `x` and `y`: your new `x` stays only until the next movement, but a new `w` or `h` stays for good, and with `axis="x"` a new `y` does too. During a resize the pointer decides about all four. With `v-model` your value is checked after every step: if you store another number, or keep the old one, the block takes it. So store the value right away in the handler of `update:x`; if you store it later, for example with a debounce, the block jumps back in the meantime. Escape and `cancel()` return the sides that the gesture owns: `x` and `y` after a drag (only one of them with `axis="x"` or `axis="y"`), all four after a resize.
- A handler of `update:x` next to `:x` makes the block controlled, even if it only shows a hint. An editor that writes the position to its store once, in `dragstop`, must not bind it: the store keeps the old `x` during the drag, so the block would stand still. Show the hint in `dragging`:

  ```html
  <!-- The block does not move: `item.x` is the same until the end of the drag. -->
  <VueDragResize :x="item.x" @update:x="hint = $event" @dragstop="save" />

  <!-- Works. -->
  <VueDragResize :x="item.x" @dragging="hint = $event.left" @dragstop="save" />
  ```

- A new limit (`parentLimitation`, the size of the parent) during a gesture applies at once, without one more `dragging` or `resizing`.
- With `v-model:x` (or `:x` together with `@update:x`) your value is the final one. If you do not store the new value, the block returns. Without `@update:x` the block stays where the user has put it, as before.

### Press, click and drag

- A drag starts after the pointer has moved by 3 pixels. A plain click sends only `clicked`, no `dragging` and no `dragstop`. Set `:dragThreshold="0"` to start with the first movement.
- A press on a handle without a movement sends nothing.
- `dragging` is not sent once more right before `dragstop`. The release does not move the block: the result is what is on the screen.
- After `cancel()`, Escape and an arrow key `dragstop` or `resizestop` comes after the answer of your page, usually on the next tick of Vue, with the values that the page has accepted. If the block is removed before that, the event comes earlier and may have a number that you have refused: take the position from your own data.
- After `cancel()` the end event has no browser event. After `pointercancel` the block stays where it is, as before.
- A change of `axis` during a drag works from the next drag.
- After a real drag the browser's `click` on the block is swallowed, so a button inside it does not fire. Clicks on the rest of the page are not touched.
- A press on `input`, `textarea`, `select`, `option` or `contenteditable` does not start a drag. Buttons and links can still be dragged by.
- The component does not call `preventDefault()` or `stopPropagation()` on a press any more. Your own listeners outside the block now see it. To stop it, write `@pointerdown.stop` on the component. `@clicked.stop` is not enough: a press on a handle sends no `clicked`. Listeners in the capture phase see the press in any case.
- A press on an inactive block sends `activated` and `update:isActive` before `clicked`.
- The component listens to pointer events, not to mouse and touch events. `@mousedown.stop` inside the block no longer prevents dragging: use `dragCancel`, or `@pointerdown.stop`. The argument of `clicked` is a `PointerEvent`, so it has no `touches`. Tests that send `mousedown` must send `pointerdown`, `pointermove` and `pointerup`.
- `@dragstart` on the component is now the component's own event. Before, it was the browser's event of the root element.
- On touch screens the body of the block does not scroll the page while the block can be dragged. With `dragHandle` only that element and the handles for resizing block scrolling; with `axis="x"` or `axis="y"` the page scrolls in the other direction.

### Active state

- A press on another block deactivates this one. Before, both stayed active.
- `deactivated` after a press outside comes before the `click` of the pressed button. A toolbar for the selected block keeps the selection in its own data: [Action button outside the block](docs/recipes/action-button-outside.md).
- `deactivated` is not sent when an inactive block appears on the page. `activated` is still sent for a block with `isActive`.
- The handles are visible only while they work. Before, with `isActive="true"` they stayed visible after a press outside but did nothing.
- Focus from the keyboard makes the block active, and arrows move it. One Escape returns everything that was changed from the keyboard since then. `:keyboard="false"` turns this off and takes the block out of the tab order. In 1.x the block could not take focus at all.
- In nested blocks only the closest one reacts.

### Geometry

- With `axis="x"` or `axis="y"` the other coordinate never changes. Before, `snapToGrid` could move it to the grid.
- With `aspectRatio` and `snapToGrid` the leading side snaps to the grid and the other one keeps the ratio.
- With `aspectRatio` and without `parentLimitation` the edge handles are not limited by the parent.
- A block that is already smaller than `minw` or `minh` keeps its size until the user makes it larger.
- `:gridX="0"` or `:gridY="0"` turns the grid off along that axis.
- `w="auto"` and `h="auto"` follow the content until the user resizes that side. In 1.5.4 the size stayed `auto` forever and could not be changed; in 2.x it was measured once.
- With `parentLimitation` an `auto` side is never larger than the parent. Content that does not fit goes on outside the block; to scroll it, add `overflow: auto` to `.vdr-content` in your CSS.
- `update:w` and `update:h` may carry `'auto'`: when Escape or `cancel()` returns a block that had this size. A block that never had it sends only numbers.

### Markup and styles

- All old class names are still there. New elements: a hidden text for screen readers in the active block.
- The styles are added to the start of `<head>`, so your rule with the same specificity wins. For server rendering (Nuxt) and for a strict Content Security Policy import the file yourself:

  ```js
  import 'vue-drag-resize/style.css';
  ```

  To use only your own styles, set `--vdr-css: 1` on `:root`. Any value counts, even `0`.
- The size and position of the handles come from CSS, not from inline styles. Use `stickSize` or `--vdr-handle-size` to change the size. On a small block large handles are reduced to the distance between them, down to 8 pixels, so that they cover each other less.
- The rule for `.content-container` no longer applies to elements of your page with the same class.

### Package

- `dist/index.js` is an ES module. `require('vue-drag-resize')` gets `dist/index.cjs`; the component is in `.default` or `.VueDragResize`.
- The types are included.
- `dragHandle` and `dragCancel` are `undefined` by default. In 2.x it was `null`; both mean "not set".
- Through a template ref only `moveTo()`, `resizeTo()` and `cancel()` are available. Internal fields such as `left` or `width` are not: listen to the events or use `v-model`.
- Vue no longer warns about a wrong number, such as a negative `gridX`. TypeScript reports wrong types.
