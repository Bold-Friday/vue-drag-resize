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
