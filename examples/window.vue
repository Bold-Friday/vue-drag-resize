<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const open = ref(true);
const note = ref('');
const box = ref({ x: 40, y: 30, w: 280, h: 180 });
</script>

<template>
  <div class="desktop">
    <button v-if="!open" type="button" @click="open = true">Open the note</button>
    <VueDragResize
      v-else
      v-model:x="box.x"
      v-model:y="box.y"
      v-model:w="box.w"
      v-model:h="box.h"
      :minw="200"
      :minh="120"
      :parentLimitation="true"
      dragHandle=".title-bar"
      contentClass="window"
      ariaLabel="Note"
    >
      <div class="title-bar">
        <span>Note</span>
        <button type="button" aria-label="Close" @click="open = false">×</button>
      </div>
      <textarea v-model="note" aria-label="Text of the note" placeholder="Click here and type"></textarea>
    </VueDragResize>
  </div>
</template>

<style scoped>
.desktop {
  position: relative;
  width: 600px;
  height: 400px;
  background: #e8ecf1;
}
.window {
  background: #fff;
  box-shadow: 0 4px 16px rgb(0 0 0 / 20%);
}
/* The element with the size of the block belongs to the component, so a scoped style needs `:deep()`. */
.window :deep(.vdr-content) {
  display: flex;
  flex-direction: column;
}
.title-bar {
  display: flex;
  justify-content: space-between;
  padding: 8px 16px;
  background: #22303c;
  color: #fff;
  cursor: move;
}
textarea {
  flex: 1;
  margin: 16px;
  resize: none;
}
</style>
