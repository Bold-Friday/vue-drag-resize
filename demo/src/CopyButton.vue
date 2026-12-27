<script setup lang="ts">
import { ref } from 'vue';

const props = defineProps<{ text: string; what: string }>();
const state = ref('Copy');
let timer = 0;

async function copy() {
  try {
    await navigator.clipboard.writeText(props.text);
    state.value = 'Copied';
  } catch {
    // The clipboard is closed on plain http and in some embedded pages. The text can still be selected by hand.
    state.value = 'Select it';
  }
  clearTimeout(timer);
  timer = window.setTimeout(() => (state.value = 'Copy'), 2000);
}
</script>

<template>
  <button type="button" class="copy" @click="copy">
    <span aria-live="polite">{{ state }}</span><span class="sr">{{ ' ' + what }}</span>
  </button>
</template>
