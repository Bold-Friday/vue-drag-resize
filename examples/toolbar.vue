<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const notes = ref([
  { id: 1, text: 'First note', x: 40, y: 40 },
  { id: 2, text: 'Second note', x: 240, y: 120 },
]);
/** Not cleared in `deactivated`: a press on the button sends that event before the button gets its `click`. */
const selectedId = ref<number | null>(null);

function remove() {
  notes.value = notes.value.filter((note) => note.id !== selectedId.value);
  selectedId.value = null;
}
</script>

<template>
  <button type="button" :disabled="selectedId === null" @click="remove">Delete the selected note</button>
  <!-- `.self`: only a press on the empty part of the board clears the selection. -->
  <div class="board" @pointerdown.self="selectedId = null">
    <VueDragResize
      v-for="note in notes"
      :key="note.id"
      v-model:x="note.x"
      v-model:y="note.y"
      :w="160"
      :h="80"
      :class="{ selected: note.id === selectedId }"
      :ariaLabel="note.text"
      @activated="selectedId = note.id"
      @keydown.delete.self="remove"
    >
      {{ note.text }}
    </VueDragResize>
  </div>
</template>

<style scoped>
.board {
  position: relative;
  width: 600px;
  height: 400px;
  background: #f6f7f9;
}
.selected {
  box-shadow: 0 0 0 2px #1a73e8;
}
</style>
