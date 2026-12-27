<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

const HANDLES: Record<string, string> = {
  tl: 'top left',
  tm: 'top',
  tr: 'top right',
  mr: 'right',
  br: 'bottom right',
  bm: 'bottom',
  bl: 'bottom left',
  ml: 'left',
};
const NOWHERE = 'nowhere yet, press Tab';
const focus = ref(NOWHERE);

function onFocusin(name: string, event: FocusEvent) {
  const handle = /vdr-stick-(\w\w)/.exec((event.target as Element).className)?.[1];
  focus.value = handle ? `block ${name}, ${HANDLES[handle]} handle` : `block ${name}`;
}
</script>

<template>
  <div class="keys-example">
    <div class="frame keys-frame" @focusout="focus = NOWHERE">
      <VueDragResize
        v-for="(name, i) in ['A', 'B']"
        :key="name"
        :x="24 + i * 150"
        :y="24 + i * 60"
        :w="110"
        :h="80"
        :parentLimitation="true"
        :stickSize="12"
        :aria-label="`Block ${name}`"
        class="key-block"
        @focusin="onFocusin(name, $event)"
      >
        {{ name }}
      </VueDragResize>
    </div>
    <p class="mono">Focus: {{ focus }}</p>
  </div>
</template>
