English | [简体中文](docs/README.zh-CN.md)

# vue-drag-resize

Drag and resize any block in Vue 3. Mouse, touch and keyboard.

<p><img src="https://raw.githubusercontent.com/Bold-Friday/vue-drag-resize/main/docs/images/demo.gif" width="626" alt="Screen recording of the demo: a guest list card on a poster. A press on the button Add one turns 12 names into 13. Then the card is dragged by the same button, still with 13 names, and made larger by its corner."></p>

Press **Add one**: 13 guests. Drag the card by the same button: still 13.

**[Try the live demo](https://boldfriday.com/vue-drag-resize/)** · [Guide](docs/guide.md) · [API](docs/api.md) · [Recipes](#recipes)

## Install

```bash
npm i vue-drag-resize@next
```

Still on Vue 2? `npm i vue-drag-resize@vue2` · [All versions](#versions)

<!-- example: minimal.vue -->
```vue
<script setup>
import VueDragResize from 'vue-drag-resize';
</script>

<template>
  <div style="position: relative;
              height: 180px">
    <VueDragResize isActive :w="160" :h="80">
      Drag me
    </VueDragResize>
  </div>
</template>
```

Built and maintained by [Bold Friday](https://boldfriday.com/en/), an independent design studio. We design brand identities and build websites and web apps.

## Versions

[![npm version](https://img.shields.io/npm/v/vue-drag-resize)](https://www.npmjs.com/package/vue-drag-resize)
[![downloads](https://img.shields.io/npm/dw/vue-drag-resize)](https://www.npmjs.com/package/vue-drag-resize)
[![license](https://img.shields.io/npm/l/vue-drag-resize)](LICENSE)
[![CI](https://github.com/Bold-Friday/vue-drag-resize/actions/workflows/ci.yml/badge.svg)](https://github.com/Bold-Friday/vue-drag-resize/actions/workflows/ci.yml)

| Your project | Version | Install |
| --- | --- | --- |
| Vue 3.3 or newer, below 4 | 3.x | `npm i vue-drag-resize@next` |
| Vue 2 | 1.5.5, frozen | `npm i vue-drag-resize@vue2` |
| Already on 2.x | 3.x, the same prop and event names | Vue 3.3 or newer first, then `npm i vue-drag-resize@next`, then read [MIGRATION.md](MIGRATION.md) |

<!-- rc -->
3.0 is a release candidate; plain `npm i vue-drag-resize` still installs 1.5.5 for Vue 2.

> **Warning:** plain `npm i vue-drag-resize` will install 3.x no earlier than 2027-01-11, at least 14 days after the release candidate. Projects on Vue 2 should write `vue-drag-resize@vue2` or `^1.5.4`.
<!-- /rc -->

Install 3.x from npm. Installing it straight from Git is not supported: the repository does not contain the built files.

## With `v-model`

Keeps the position and the size of the block in your own data:

<!-- example: basic.vue -->
```vue
<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const x = ref(40);
const y = ref(40);
const w = ref(220);
const h = ref(120);
</script>

<template>
  <!-- The parent needs a size of its own and `position: relative`. -->
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <VueDragResize v-model:x="x" v-model:y="y" v-model:w="w" v-model:h="h" :isActive="true" :parentLimitation="true">
      Drag me: {{ x }}, {{ y }}, {{ w }} × {{ h }}
    </VueDragResize>
  </div>
</template>
```

The types are in the package, and the styles are added to the page by themselves. There are no dependencies except Vue. To register the component for the whole app: `app.component('VueDragResize', VueDragResize)`.

Coming from `vue3-drag-resize` or from an import of `vue-drag-resize/src/...`? [Two lines to change](MIGRATION.md#coming-from-a-fork-or-from-vue-drag-resizesrc).

## What the component needs

- **A parent with a size and `position: relative`.** The block is positioned inside it.
- **A unique `:key` in `v-for`**: the id of the item, not its index. With an index, removing one block can move the others.

## Props

All props are optional and can be changed at any time. Details and examples: [docs/api.md](docs/api.md#props).

| Prop | Type | Default | What it does |
| --- | --- | --- | --- |
| `x` | `number` | `0` | Distance from the left edge of the parent, pixels. `v-model:x` |
| `y` | `number` | `0` | Distance from the top edge of the parent, pixels. `v-model:y` |
| `w` | `number \| 'auto'` | `200` | Width in pixels, or the width of the content. `v-model:w` |
| `h` | `number \| 'auto'` | `200` | Height in pixels, or the height of the content. `v-model:h` |
| `minw` | `number` | `50` | Smallest width for the user |
| `minh` | `number` | `50` | Smallest height for the user |
| `maxw` | `number` | `Infinity` | Largest width for the user |
| `maxh` | `number` | `Infinity` | Largest height for the user |
| `isActive` | `boolean` | `false` | The block shows its handles and can be changed. `v-model:isActive` |
| `preventActiveBehavior` | `boolean` | `false` | Clicks and focus do not change the active state, only `isActive` does |
| `isDraggable` | `boolean` | `true` | The user can move the block |
| `isResizable` | `boolean` | `true` | The user can resize the block. `false` hides the handles |
| `axis` | `'x' \| 'y' \| 'both' \| 'none'` | `'both'` | Directions of dragging |
| `parentLimitation` | `boolean` | `false` | Keeps the block inside the parent |
| `parentW` | `number` | `0` | Width of the limits. `0`: measure the parent and follow it |
| `parentH` | `number` | `0` | Height of the limits. `0`: measure the parent and follow it |
| `parentScaleX` | `number` | `1` | Horizontal `transform: scale()` of the parent |
| `parentScaleY` | `number` | `1` | Vertical `transform: scale()` of the parent |
| `snapToGrid` | `boolean` | `false` | Moves and resizes in steps |
| `gridX` | `number` | `50` | Horizontal step. `:gridX="0"` turns the grid off along this axis |
| `gridY` | `number` | `50` | Vertical step. `:gridY="0"` turns the grid off along this axis |
| `aspectRatio` | `boolean` | `false` | Keeps the proportions while the user resizes |
| `sticks` | `Handle[]` | all eight | Which handles to show: `'tl'`, `'tm'`, `'tr'`, `'mr'`, `'br'`, `'bm'`, `'bl'`, `'ml'` |
| `stickSize` | `number` | `8` | Visible size of the handles, pixels. Large ones are reduced on a small block |
| `dragHandle` | `string` | `undefined` | CSS selector. Only these elements drag the block |
| `dragCancel` | `string` | `undefined` | CSS selector. These elements never drag the block |
| `dragThreshold` | `number` | `3` | How far the pointer moves before a press becomes a drag, pixels |
| `keyboard` | `boolean` | `true` | Control from the keyboard |
| `ariaLabel` | `string` | `undefined` | Name of the block for screen readers |
| `ariaValueText` | `(rect) => string` | position and size | Text for screen readers after a change from the keyboard |
| `z` | `number \| 'auto'` | `'auto'` | `z-index` |
| `contentClass` | `string` | `''` | Extra class for the root element |

The default slot is the content of the block.

## Events

`rect` is `{ left, top, width, height }` in whole pixels. `event` is the browser event behind the change. After the method `cancel()` the end event has none.

| Event | Arguments | When |
| --- | --- | --- |
| `clicked` | `event` | The main button or a finger is pressed on the block, not on a handle. For an inactive block it comes after `activated` |
| `activated` | | The block became active. On a press it comes before `clicked` |
| `deactivated` | | The block is no longer active. After a press outside it comes before the `click` of a button there |
| `dragstart` | `rect, event` | The first movement of a drag; `rect` is the position before it |
| `dragging` | `rect, event` | The block is being moved |
| `dragstop` | `rect, event` | The move is over, cancelled, or the browser has taken the pointer away. After `pointercancel` the block stays where it is |
| `resizestart` | `rect, event` | A resize begins; `rect` is the size before it |
| `resizing` | `rect, event` | The block is being resized |
| `resizestop` | `rect, event` | The same for a resize |
| `update:x` | `number` | For `v-model:x`. A listener next to `:x` makes the block controlled: [what this means](docs/api.md#v-model-and-one-way-props) |
| `update:y` | `number` | For `v-model:y`. The same |
| `update:w` | `number \| 'auto'` | For `v-model:w`. `'auto'` only when a block that had this size returns to it |
| `update:h` | `number \| 'auto'` | For `v-model:h`. The same |
| `update:isActive` | `boolean` | For `v-model:isActive` |

A change of props from your code sends no gesture events. While the user holds the block, the pointer decides where it is: [what happens to changes from code during a gesture](docs/api.md#changes-from-code-during-a-gesture).

## Methods

Through a template ref: `moveTo(x, y)`, `resizeTo(w, h)` and `cancel()`, which stops the current gesture and returns what it has changed. `moveTo()` and `resizeTo()` do nothing while the user holds the block. In most cases `v-model` is enough. [More](docs/api.md#methods)

## Keyboard

| Key | Action |
| --- | --- |
| Tab | To the block, then to the fields, buttons and links inside it, then to its handles |
| Arrows on the block | Move by 1 pixel or by one grid step |
| Arrows on a handle | Resize by that handle. Enter and Space do nothing on it |
| Shift + arrows | The same, 10 times further |
| Escape | During a drag or a resize with the pointer: cancel it. Otherwise: return everything that was changed from the keyboard since the block got focus, all steps at once |

What screen readers get and what is not checked: [docs/accessibility.md](docs/accessibility.md).

## Styles

```css
.editor {
  --vdr-handle-size: 12px;
  --vdr-handle-bg: #fff;
  --vdr-handle-border: 2px solid #1a73e8;
  --vdr-outline: 1px solid #1a73e8;
}
```

The component adds its styles to the start of `<head>`, so your rule with the same specificity wins. The classes are listed in [docs/api.md](docs/api.md#css-classes).

## Nuxt and other server rendering

The component is rendered on the server without `<ClientOnly>`. Import the styles yourself, so that they are in the page before the script runs:

```ts
import 'vue-drag-resize/style.css';
```

Full page: [docs/recipes/nuxt.md](docs/recipes/nuxt.md). The same import is for pages whose Content Security Policy forbids inline `<style>`.

## Without a build step

`VueDragResize` is the component itself. In HTML files write the props with dashes: `:parent-limitation`.

<!-- example: script-tag.html -->
```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>vue-drag-resize without a build step</title>
    <script src="https://cdn.jsdelivr.net/npm/vue@3"></script>
    <script src="https://cdn.jsdelivr.net/npm/vue-drag-resize@next"></script>
  </head>
  <body>
    <div id="app">
      <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
        <vue-drag-resize v-model:x="x" v-model:y="y" :w="200" :h="100" :parent-limitation="true">
          {{ x }}, {{ y }}
        </vue-drag-resize>
      </div>
    </div>
    <script>
      Vue.createApp({ data: () => ({ x: 40, y: 40 }) })
        .component('VueDragResize', VueDragResize)
        .mount('#app');
    </script>
  </body>
</html>
```

## Your own markup: `useDragResize()`

The same behavior without the component's markup and styles. It takes the same names as the props. **Experimental**: what it returns may change in 3.1. See [docs/api.md](docs/api.md#usedragresize) and a complete example in [examples/headless.vue](examples/headless.vue).

## Questions

### How do I move or resize the block from code?

Change your own values. All four can be changed at once.

<!-- example: from-code.vue -->
```vue
<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const box = ref({ x: 20, y: 20, w: 200, h: 100 });

function reset() {
  box.value = { x: 0, y: 0, w: 200, h: 100 };
}
</script>

<template>
  <button type="button" @click="reset">Reset</button>
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <VueDragResize v-model:x="box.x" v-model:y="box.y" v-model:w="box.w" v-model:h="box.h">
      {{ box }}
    </VueDragResize>
  </div>
</template>
```

Undo and saving: [docs/recipes/controlled-position.md](docs/recipes/controlled-position.md).

### How do I put an input inside?

Just put it there. A press on `input`, `textarea`, `select` or `contenteditable` never starts a drag. Buttons and links can be pressed, and the block can be dragged by them. For text that must be selectable use `dragCancel`.

<!-- example: field-inside.vue -->
```vue
<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const name = ref('');
</script>

<template>
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <VueDragResize :x="20" :y="20" :w="260" :h="120" dragCancel=".text">
      <div style="padding: 16px">
        <input v-model="name" aria-label="Name" placeholder="Click and type" />
        <button type="button" @click="name = ''">Clear</button>
        <p class="text">This text can be selected. Drag the block by its empty part.</p>
      </div>
    </VueDragResize>
  </div>
</template>
```

### How do I drag only by the title?

```html
<VueDragResize dragHandle=".title-bar"><div class="title-bar">Title</div></VueDragResize>
```

Full example: [docs/recipes/window-with-title-bar.md](docs/recipes/window-with-title-bar.md).

### I removed a block from `v-for`, and the others moved. Why?

The key was the index. Use an id:

<!-- example: list.vue -->
```vue
<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const blocks = ref([
  { id: 1, x: 0, y: 0 },
  { id: 2, x: 140, y: 0 },
  { id: 3, x: 280, y: 0 },
]);

function remove(id: number) {
  blocks.value = blocks.value.filter((block) => block.id !== id);
}
</script>

<template>
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <!-- The key is the id of the block, not its index in the list. -->
    <VueDragResize v-for="block in blocks" :key="block.id" v-model:x="block.x" v-model:y="block.y" :w="120" :h="80">
      Block {{ block.id }} <button type="button" @click="remove(block.id)">Remove</button>
    </VueDragResize>
  </div>
</template>
```

### The parent is scaled, and the block runs away from the pointer

Pass the same scale to the block:

```html
<VueDragResize :parentScaleX="0.5" :parentScaleY="0.5" />
```

Full example: [docs/recipes/zoomable-canvas.md](docs/recipes/zoomable-canvas.md).

### How do I snap to a grid?

```html
<VueDragResize :snapToGrid="true" :gridX="20" :gridY="20" />
```

The grid is for the user. Values from your code are used as they are.

## Recipes

- [Window with a title bar](docs/recipes/window-with-title-bar.md)
- [Dashboard widgets on a grid](docs/recipes/dashboard-widgets-on-grid.md)
- [Image crop box](docs/recipes/image-crop-box.md)
- [Signature on a document](docs/recipes/signature-on-document.md)
- [Zoomable canvas](docs/recipes/zoomable-canvas.md)
- [Position from code, undo and saving](docs/recipes/controlled-position.md)
- [Action button outside the block](docs/recipes/action-button-outside.md)
- [Nuxt](docs/recipes/nuxt.md)

The code of every example is in [examples/](examples) and is run by the tests.

## Moving from 1.x or 2.x

The props and events keep their names. Two things differ in types and default values: the argument of `clicked` is a `PointerEvent`, and `dragHandle` and `dragCancel` are `undefined` by default, not `null`. [MIGRATION.md](MIGRATION.md) lists what behaves differently, [CHANGELOG.md](CHANGELOG.md) lists what was fixed and added.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Security problems: [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
