<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize, { type Handle } from 'vue-drag-resize';
import { HANDLE_NAMES } from './blocks';

const NOWHERE = 'nowhere yet, press Tab';
const focus = ref(NOWHERE);

function onFocusin(name: string, event: FocusEvent) {
  const handle = /vdr-stick-(\w\w)/.exec((event.target as Element).className)?.[1] as Handle | undefined;
  focus.value = handle ? `block ${name}, ${HANDLE_NAMES[handle]} handle` : `block ${name}`;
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
