<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

/** The smallest size, the same as the default `minw` and `minh`. */
const MIN = 50;
const step = ref(20);
const box = ref({ x: 40, y: 40, w: 200, h: 120 });
</script>

<template>
  <div role="group" aria-label="Position and size of the card">
    <button type="button" @click="step = step === 20 ? 1 : 20">Step: {{ step }}</button>
    <button type="button" @click="box.x -= step">Left</button>
    <button type="button" @click="box.x += step">Right</button>
    <button type="button" @click="box.y -= step">Up</button>
    <button type="button" @click="box.y += step">Down</button>
    <button type="button" @click="box.w += step">Wider</button>
    <button type="button" :disabled="box.w <= MIN" @click="box.w = Math.max(MIN, box.w - step)">Narrower</button>
    <button type="button" @click="box.h += step">Taller</button>
    <button type="button" :disabled="box.h <= MIN" @click="box.h = Math.max(MIN, box.h - step)">Shorter</button>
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
