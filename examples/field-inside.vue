<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const name = ref('');
</script>

<template>
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <VueDragResize :x="20" :y="20" :w="260" :h="120" dragCancel=".text">
      <div style="padding: 16px">
        <input v-model="name" aria-label="Name" placeholder="Click and type" />
        <button type="button" @click="name = ''">Clear</button>
        <p class="text">This text can be selected. Drag the block by its empty part.</p>
      </div>
    </VueDragResize>
  </div>
</template>
