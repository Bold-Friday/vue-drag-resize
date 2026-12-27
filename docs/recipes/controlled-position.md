# Position from code, undo and saving

The position and size live in your data. Buttons change them, Undo returns the previous state, and the last state is saved.

<!-- example: controlled.vue -->
```vue
<script setup lang="ts">
import { onMounted, ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const KEY = 'my-block';
const START = { x: 40, y: 40, w: 200, h: 120 };

const box = ref({ ...START });
const history = ref<(typeof START)[]>([]);
let before = START;

// In `onMounted`, because there is no `localStorage` on a server.
onMounted(() => {
  const saved = localStorage.getItem(KEY);
  if (saved) box.value = JSON.parse(saved);
});

function start() {
  before = { ...box.value };
}

/** Runs once after a gesture of the user or a change from a button. */
function stop() {
  // A drag that was cancelled has changed nothing.
  if (JSON.stringify(before) !== JSON.stringify(box.value)) history.value.push(before);
  localStorage.setItem(KEY, JSON.stringify(box.value));
}

function reset() {
  start();
  box.value = { ...START };
  stop();
}

function undo() {
  const last = history.value.pop();
  if (!last) return;
  box.value = last;
  localStorage.setItem(KEY, JSON.stringify(last));
}
</script>

<template>
  <p>
    <button type="button" @click="reset">Reset</button>
    <button type="button" :disabled="!history.length" @click="undo">Undo</button>
  </p>
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <VueDragResize
      v-model:x="box.x"
      v-model:y="box.y"
      v-model:w="box.w"
      v-model:h="box.h"
      @dragstart="start"
      @resizestart="start"
      @dragstop="stop"
      @resizestop="stop"
    >
      {{ box.x }}, {{ box.y }}, {{ box.w }} × {{ box.h }}
    </VueDragResize>
  </div>
</template>
```

- All four values can be changed at once, as `reset()` does. The block moves there without `dragging` or `resizing` events.
- `dragstop` and `resizestop` come once after a gesture, when `v-model` already has the new numbers. This is the place to save.
- Every press of an arrow key that changes the block is a gesture too, so it gets into the history. So does Escape after the arrows: it returns everything done from the keyboard in one step, and Undo after it brings that back.
- While the user holds the block, the pointer decides. If your code changes `x` or `y` during a drag, the block goes there only until the next movement of the pointer. To move it for good, wait for `dragstop`.
- A new `w` or `h` during a drag is applied at once and stays, also after Escape: a cancel returns only what the gesture has changed. During a resize the pointer decides about all four.
- To save only once, in `dragstop`, without `v-model`, do not add `@update:x`: see [v-model and one-way props](../api.md#v-model-and-one-way-props).
- To limit the position, store your own number in the listener of `update:x`: with `v-model` the value of the application wins after every step.
