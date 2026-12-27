# Guide

How to put the first block on a page and what the main settings do. Every prop, event and class: [api.md](api.md).

## Install

```bash
npm i vue-drag-resize@next
```

You need Vue 3.3 or newer, below 4. For Vue 2 there is the frozen version 1.5.5: `npm i vue-drag-resize@vue2`.

<!-- rc -->
3.0 is a release candidate; plain `npm i vue-drag-resize` still installs 1.5.5 for Vue 2.
<!-- /rc -->

The types and the styles are inside the package. There is nothing else to install or import in a usual Vite project. For server rendering read the [Nuxt recipe](recipes/nuxt.md).

## The first block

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

Without `v-model` the block works too: `x`, `y`, `w` and `h` then set where it is, and the user moves it from there.

If you pass `:x` together with `@update:x` (that is what `v-model:x` does), your value wins after every step of a gesture. When you store another number, or do not store the new one, the block takes yours. This is how you can limit or refuse a move.

**A listener of `update:x` next to `:x` means the same, even if it only shows a hint.** If you save the position once, in `dragstop`, do not add it: your `x` stays old during the drag, so the block would stand still. Use `dragging` for the hint: [an example](api.md#v-model-and-one-way-props).

While the user holds the block, the pointer decides where it is. If your code changes `x` or `y` on its own in the middle of a drag, the block goes there and stays until the next movement of the pointer. `w` and `h` are not part of a drag, so they follow your code at once. Escape during a drag returns only `x` and `y` (only one of them with `axis="x"` or `axis="y"`).

## The parent

The block has `position: absolute`. Its parent must have:

- `position: relative` (or another position except `static`);
- a size of its own. An absolutely positioned block does not stretch its parent, so a parent without a height stays empty and has a height of 0.

## Limits

```html
<VueDragResize :parentLimitation="true" :minw="100" :maxw="400" />
```

- `parentLimitation` keeps the block inside the parent. It also applies to the values from your code: a block that is too large is reduced, then moved inside, and `v-model` gets the new numbers.
- The size of the parent is measured and followed. If the parent gets smaller, the block moves inside; if there is room again, it returns. This works during a drag too. A parent without a size (a hidden one, for example) does not limit the block.
- To limit the block by another area, set `parentW` and `parentH`.
- `minw`, `minh`, `maxw` and `maxh` are for the user only. Your code can set any size.

## Grid

```html
<VueDragResize :snapToGrid="true" :gridX="20" :gridY="20" />
```

The grid starts in the top left corner of the parent. When the block is moved, the edge that is closer to a line lands on it; when it is resized, the edge that is pulled does. With `parentLimitation` a block at the edge of the parent can stand between the lines. Arrow keys move the block by one step. `:gridX="0"` or `:gridY="0"` turns the grid off along that axis. Values from your code do not snap.

## Proportions

```html
<VueDragResize :w="320" :h="180" :aspectRatio="true" />
```

The proportions are those that the block has when the user starts to resize it. With a grid one side snaps and the other follows it.

## Size of the content

```html
<VueDragResize w="auto" h="auto">Any text</VueDragResize>
```

The block follows its content until the user resizes it. After that the side that was resized is a number, and the other one still follows the content. Escape during the resize brings `'auto'` back.

With `parentLimitation` such a block is never larger than the parent. Content that does not fit goes on outside it; to scroll it, add `overflow: auto` to `.vdr-content` in your CSS.

## Active block

A block is active after a press on it or after it gets focus from the keyboard. An active block shows its handles. A press outside, or on another block, makes it inactive.

To know which block is selected:

```html
<VueDragResize v-model:isActive="selected" />
```

To decide it yourself, turn the usual behavior off:

```html
<VueDragResize :isActive="selectedId === block.id" :preventActiveBehavior="true" />
```

With `preventActiveBehavior` an inactive block can be neither dragged nor resized.

A press on a button outside also makes the block inactive, before the button gets its `click`. How to make a toolbar for the selected block: [Action button outside the block](recipes/action-button-outside.md).

## What is inside the block

- `input`, `textarea`, `select` and `contenteditable` take focus and text, and never start a drag.
- Buttons and links can be pressed. The block can also be dragged by them; after a real drag the button is not pressed. The browser's own drag of pictures and links is turned off where the block can be dragged.
- On a selected block a handle takes 12 pixels inside the block, and a press there goes to the handle. Place buttons and links further from the corners and from the middles of the sides, or leave out the handles you do not need with `sticks`.
- A drag begins after 3 pixels (`dragThreshold`), so a click stays a click.
- `dragHandle=".title"` allows dragging only by these elements, `dragCancel=".text"` forbids it for these.

## Touch

While a block can be dragged, a finger on it moves the block and does not scroll the page. If the blocks cover most of the screen, use `dragHandle`: then only that element and the handles for resizing stop scrolling. With `axis="x"` or `axis="y"` the page scrolls in the other direction.

## Next

- [Recipes](recipes/) with complete components
- [Accessibility](accessibility.md)
- [Moving from 1.x or 2.x](../MIGRATION.md)
