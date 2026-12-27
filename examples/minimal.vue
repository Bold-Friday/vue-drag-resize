<script setup>
import VueDragResize from 'vue-drag-resize';
</script>

<template>
  <div style="position: relative;
              height: 180px">
    <VueDragResize isActive :w="160" :h="80">
      Drag me
    </VueDragResize>
  </div>
</template>
