<script setup lang="ts">
/** A labelled number with step buttons, so that a value can be set by single presses, without dragging. */
const props = withDefaults(defineProps<{ label: string; min?: number; max?: number; optional?: boolean }>(), {
  min: -Infinity,
  max: Infinity,
});
const value = defineModel<number | undefined>({ required: true });
const emit = defineEmits<{
  /** Just before the user changes the value for the first time since the field got the focus. */
  before: [];
  step: [direction: 1 | -1];
}>();

let changed = false;

function onInput(event: Event) {
  const { value: text, valueAsNumber: number } = event.target as HTMLInputElement;
  if (text === '' ? !props.optional : !(number >= props.min && number <= props.max)) return;
  if (!changed) emit('before');
  changed = true;
  value.value = text === '' ? undefined : Math.round(number);
}

/** Leaves the last valid value in the field. */
function onBlur(event: Event) {
  changed = false;
  (event.target as HTMLInputElement).value = String(value.value ?? '');
}
</script>

<template>
  <div class="number">
    <label>
      <span>{{ label }}</span>
      <input
        type="number"
        inputmode="numeric"
        :value="value ?? ''"
        :placeholder="optional ? 'none' : undefined"
        :min="min === -Infinity ? undefined : min"
        :max="max === Infinity ? undefined : max"
        @input="onInput"
        @blur="onBlur"
      />
    </label>
    <button type="button" :aria-label="`Decrease ${label}`" @click="emit('step', -1)">−</button>
    <button type="button" :aria-label="`Increase ${label}`" @click="emit('step', 1)">+</button>
  </div>
</template>
