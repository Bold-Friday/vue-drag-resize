<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';
import 'vue-drag-resize/style.css';

const x = ref(40);
const y = ref(30);
const w = ref(220);
const h = ref(120);
</script>

<template>
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <VueDragResize v-model:x="x" v-model:y="y" v-model:w="w" v-model:h="h" :parentLimitation="true">
      Rendered on the server: {{ x }}, {{ y }}
    </VueDragResize>
  </div>
</template>
