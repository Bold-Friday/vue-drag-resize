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
