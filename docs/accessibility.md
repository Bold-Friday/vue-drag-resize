# Accessibility

What the library does, what is checked, and what your application has to add.

## Keyboard

| Key | Where | Action |
| --- | --- | --- |
| Tab | | To the block. The focused block becomes active. The next Tab goes to the fields, buttons and links inside it, and then to its handles |
| Arrows | block | Move by 1 pixel, or by one step of the grid |
| Arrows | handle | Resize by that handle. The top and bottom handles react to Up and Down, the side ones to Left and Right, the corner ones to all four. Other arrows, Enter and Space do nothing |
| Shift + arrows | block, handle | 10 times further |
| Escape | during a drag or a resize with the pointer | Cancel it, and nothing else. Works wherever the focus is |
| Escape | block, handle | Return everything that was changed from the keyboard since the block got focus, all steps at once |

- Keys work only while the block itself or its handle has focus. Arrows in a field inside the block belong to the field.
- `isDraggable`, `isResizable`, `axis`, `parentLimitation`, the grid and `aspectRatio` apply to the keyboard too.
- **Escape is not a step back.** Ten arrows on the block and a resize by a handle are one visit, and one Escape returns the position and the size from before them. It returns only the sides that the arrows have changed, each to its value before the first change. A visit ends when the focus leaves the block; a drag or a resize with the pointer starts the count again. For steps back make an Undo of your own: [an example](recipes/controlled-position.md).
- A key press that changes the block sends the same events as a gesture of the pointer: `dragstart`, `dragging`, `dragstop`, or the three for resizing. At the edge of the parent, where nothing changes, there are no events. Escape sends one set of them; if a handle was used during the visit, it is the set for resizing.
- `:keyboard="false"` turns all of this off, also Escape during a drag, and takes the block out of the Tab order.
- With `preventActiveBehavior` focus does not make the block active, and arrows do nothing until your code sets `isActive`.

## Screen readers

- The block has `role="group"`, the description "draggable resizable item" and the name from `ariaLabel`. Give every block a name.
- The handles of an active block have `role="button"` and a label such as "Resize from bottom right". The handles of an inactive block are hidden from screen readers.
- **A handle has the role of a button, but it cannot be pressed: Enter and Space do nothing.** Only the arrows work on it. If your users need to enter a size, add a field or buttons, as [below](#what-your-application-has-to-add).
- The keys of the block (arrows, Shift with arrows, Escape) are listed in its `aria-keyshortcuts`.
- 300 ms after the last change from the keyboard the block puts the new position and size into a hidden element with `aria-live="polite"`: "x 120, y 40, width 200, height 100". Screen readers are expected to read such text, but this was not checked with a real one. Your own text:

```html
<VueDragResize aria-label="Logo" :ariaValueText="({ width, height }) => `${width} by ${height} pixels`" />
```

**The labels of the handles and the description of the block are only in English. There is no prop to translate them yet.**

## Size of the press area

A handle is drawn as 8 pixels (`stickSize`), but it reacts to a press in an area of 24 × 24 CSS pixels, and 44 × 44 where the main pointer is a finger. In a small block the area is reduced to the distance between neighboring handles, so that they do not overlap. Large handles are reduced in the same way, but not below 8 pixels. On a block smaller than 16 pixels the handles do overlap.

## What is checked

By tests in a simulated browser: every key in the table, the limits, the grid, the events, the roles and labels, and the text for screen readers.

By tests in desktop Chrome: Tab, arrows on the block and on a handle, Escape, the text for screen readers, the press areas of a 50 × 50 block, dragging with an emulated finger.

By a script in desktop Firefox 162 on macOS: Tab to the block and to its first handle, arrows and Shift + arrows on the block and on a handle, Escape, the announcement text, dragging with a mouse and with touch sent by the script.

**Not checked yet:** real screen readers (VoiceOver, NVDA), a real phone, a pen, Safari. Some screen readers use the arrow keys themselves until the user turns this mode off. If something does not work for you, [tell us](https://github.com/Bold-Friday/vue-drag-resize/issues).

## What your application has to add

Some people can press but cannot drag, and cannot use a keyboard either. For them the same result must be possible with single presses. The library has no such buttons, because only your application knows where to put them. With `v-model` they are a few lines:

<!-- example: buttons.vue -->
```vue
<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

/** The smallest size, the same as the default `minw` and `minh`. */
const MIN = 50;
const step = ref(20);
const box = ref({ x: 40, y: 40, w: 200, h: 120 });
</script>

<template>
  <div role="group" aria-label="Position and size of the card">
    <button type="button" @click="step = step === 20 ? 1 : 20">Step: {{ step }}</button>
    <button type="button" @click="box.x -= step">Left</button>
    <button type="button" @click="box.x += step">Right</button>
    <button type="button" @click="box.y -= step">Up</button>
    <button type="button" @click="box.y += step">Down</button>
    <button type="button" @click="box.w += step">Wider</button>
    <button type="button" :disabled="box.w <= MIN" @click="box.w = Math.max(MIN, box.w - step)">Narrower</button>
    <button type="button" @click="box.h += step">Taller</button>
    <button type="button" :disabled="box.h <= MIN" @click="box.h = Math.max(MIN, box.h - step)">Shorter</button>
  </div>
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <VueDragResize
      v-model:x="box.x"
      v-model:y="box.y"
      v-model:w="box.w"
      v-model:h="box.h"
      :parentLimitation="true"
      ariaLabel="Card"
    >
      {{ box.x }}, {{ box.y }}, {{ box.w }} × {{ box.h }}
    </VueDragResize>
  </div>
</template>
```

The first button changes the step, so any number can be reached by single presses. Fields for exact numbers work the same way: bind them to the same values.

`parentLimitation` also applies to these changes, so the buttons cannot push the block out. `minw` and `minh` do not: they are for gestures, so the buttons above check the smallest size themselves.
