# Zoomable canvas

A canvas with `transform: scale()`. The blocks follow the pointer at any zoom.

<!-- example: zoom.vue -->
```vue
<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const zoom = ref(1);
const blocks = ref([
  { id: 1, x: 40, y: 40, w: 160, h: 100 },
  { id: 2, x: 260, y: 160, w: 200, h: 120 },
]);
</script>

<template>
  <label>
    Zoom {{ Math.round(zoom * 100) }}%
    <input v-model.number="zoom" type="range" min="0.5" max="2" step="0.1" />
  </label>
  <div class="viewport">
    <div class="canvas" :style="{ transform: `scale(${zoom})` }">
      <VueDragResize
        v-for="block in blocks"
        :key="block.id"
        v-model:x="block.x"
        v-model:y="block.y"
        v-model:w="block.w"
        v-model:h="block.h"
        :parentScaleX="zoom"
        :parentScaleY="zoom"
        :parentLimitation="true"
        contentClass="block"
      >
        {{ block.x }}, {{ block.y }}
      </VueDragResize>
    </div>
  </div>
</template>

<style scoped>
.viewport {
  width: 600px;
  height: 400px;
  overflow: auto;
  border: 1px solid #ccc;
}
.canvas {
  position: relative;
  width: 600px;
  height: 400px;
  transform-origin: 0 0;
}
.block {
  background: #dfe7f5;
}
</style>
```

- `parentScaleX` and `parentScaleY` are the same numbers as in `transform: scale()`.
- `x`, `y`, `w` and `h` do not depend on the zoom: they are in the canvas's own pixels.
- The handles keep their size on the screen.
- Several scales one inside another are multiplied: pass the product.
- A rotated parent is not supported.
