# Action button outside the block

A toolbar with a Delete button that works with the selected block.

A press anywhere outside the block makes it inactive. The block does this on `pointerdown`, before the button gets its `click`. So if you clear your selection in `@deactivated`, the button finds nothing selected. Keep the selection in your own data instead:

<!-- example: toolbar.vue -->
```vue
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
```

- `activated` comes after a press on the block and after Tab. `selectedId` then stays until another block is selected or the empty part of the board is pressed.
- After a press on the button the block hides its handles, because it is not active any more. The class `selected` still shows what the button is about.
- `@pointerdown.stop` on the button does not help: the block sees the press before the button does.
- From the keyboard the way to the button can go through other blocks, and each of them becomes selected. That is why the Delete and Backspace keys work on the block itself. With `.self` they do not touch the text in a field inside the block.
- To keep the handles visible too, control the activity yourself: [`preventActiveBehavior`](../api.md#preventactivebehavior).
