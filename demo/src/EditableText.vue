<script setup lang="ts">
import { onMounted, useTemplateRef, watch } from 'vue';

/** Text that is edited in place. The browser owns the DOM while the user types, Vue only sets a new value from outside. */
const text = defineModel<string>({ required: true });
const el = useTemplateRef<HTMLElement>('el');

function show() {
  if (el.value && el.value.innerText !== text.value) el.value.innerText = text.value;
}
onMounted(show);
watch(text, show);
</script>

<template>
  <div
    ref="el"
    contenteditable="plaintext-only"
    role="textbox"
    aria-multiline="true"
    spellcheck="false"
    @input="text = el!.innerText"
  ></div>
</template>
