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
  // A gesture that was cancelled with Escape has changed nothing.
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
