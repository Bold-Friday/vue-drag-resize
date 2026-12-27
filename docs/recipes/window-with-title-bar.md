# Window with a title bar

A floating window: only the title bar moves it, and the text field inside works as usual.

<!-- example: window.vue -->
```vue
<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const open = ref(true);
const note = ref('');
const box = ref({ x: 40, y: 30, w: 280, h: 180 });
</script>

<template>
  <div class="desktop">
    <button v-if="!open" type="button" @click="open = true">Open the note</button>
    <VueDragResize
      v-else
      v-model:x="box.x"
      v-model:y="box.y"
      v-model:w="box.w"
      v-model:h="box.h"
      :minw="200"
      :minh="120"
      :parentLimitation="true"
      dragHandle=".title-bar"
      contentClass="window"
      ariaLabel="Note"
    >
      <div class="title-bar">
        <span>Note</span>
        <button type="button" aria-label="Close" @click="open = false">×</button>
      </div>
      <textarea v-model="note" aria-label="Text of the note" placeholder="Click here and type"></textarea>
    </VueDragResize>
  </div>
</template>

<style scoped>
.desktop {
  position: relative;
  width: 600px;
  height: 400px;
  background: #e8ecf1;
}
.window {
  background: #fff;
  box-shadow: 0 4px 16px rgb(0 0 0 / 20%);
}
/* The element with the size of the block belongs to the component, so a scoped style needs `:deep()`. */
.window :deep(.vdr-content) {
  display: flex;
  flex-direction: column;
}
.title-bar {
  display: flex;
  justify-content: space-between;
  padding: 8px 16px;
  background: #22303c;
  color: #fff;
  cursor: move;
}
textarea {
  flex: 1;
  margin: 16px;
  resize: none;
}
</style>
```

- `dragHandle` is a CSS selector inside the block. Elements inside the title bar drag the window too, so the Close button can be both pressed and dragged by.
- On touch screens only the title bar stops scrolling.
- For a window as high as its content set the height in the data, not one more `h` on the tag:

  ```ts
  const box = ref<{ x: number; y: number; w: number; h: number | 'auto' }>({ x: 40, y: 30, w: 280, h: 'auto' });
  ```

  A `textarea` does not grow while you type in it; ordinary text and an element with `contenteditable` do. With `parentLimitation` the window does not get higher than the parent; add `overflow: auto` to `.vdr-content` to scroll what does not fit.
- The position is kept in `box`, so the window opens where it was closed.
- Selecting text with the mouse right up to the corner of an active block can end on a handle, and Chrome then drops the selection. The margin around the field prevents that.
