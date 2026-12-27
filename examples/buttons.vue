<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const STEP = 20;
const box = ref({ x: 40, y: 40, w: 200, h: 120 });
</script>

<template>
  <div role="group" aria-label="Position and size of the card">
    <button type="button" @click="box.x -= STEP">Left</button>
    <button type="button" @click="box.x += STEP">Right</button>
    <button type="button" @click="box.y -= STEP">Up</button>
    <button type="button" @click="box.y += STEP">Down</button>
    <button type="button" @click="box.w += STEP">Wider</button>
    <button type="button" :disabled="box.w <= 60" @click="box.w -= STEP">Narrower</button>
    <button type="button" @click="box.h += STEP">Taller</button>
    <button type="button" :disabled="box.h <= 60" @click="box.h -= STEP">Shorter</button>
  </div>
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <VueDragResize
      v-model:x="box.x"
      v-model:y="box.y"
      v-model:w="box.w"
      v-model:h="box.h"
      :parentLimitation="true"
      ariaLabel="Card"
    >
      {{ box.x }}, {{ box.y }}, {{ box.w }} × {{ box.h }}
    </VueDragResize>
  </div>
</template>
