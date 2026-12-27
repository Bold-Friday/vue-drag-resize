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
