<script setup lang="ts">
import { onMounted } from 'vue';
import { ensureStyles } from './styles';
import type { DragResizeEmits, DragResizeMethods, DragResizeProps } from './types';
import { ALL_HANDLES, DEFAULTS, useDragResize, type DragResizeEmit } from './useDragResize';

defineOptions({ name: 'VueDragResize' });

const props = withDefaults(defineProps<DragResizeProps>(), {
  ...DEFAULTS,
  stickSize: 8,
  sticks: () => [...ALL_HANDLES],
  contentClass: '',
});

const emit = defineEmits<DragResizeEmits>();

defineSlots<{
  /** Content of the block. */
  default?(): unknown;
}>();

// Before `useDragResize()`: it measures the page when mounted, and the styles must already be there.
onMounted(() => ensureStyles(document));

const {
  root,
  content,
  isActive,
  isDragging,
  isResizing,
  rootAttrs,
  contentAttrs,
  handleAttrs,
  announcement,
  moveTo,
  resizeTo,
  cancel,
} = useDragResize(props, emit as DragResizeEmit);

defineExpose<DragResizeMethods>({ moveTo, resizeTo, cancel });

/** Only what differs from the defaults, so that the CSS variables of the page keep working. */
function handleStyle() {
  return {
    '--vdr-handle-size': props.stickSize === 8 ? undefined : `${props.stickSize}px`,
    '--vdr-scale-x': props.parentScaleX === 1 ? undefined : props.parentScaleX,
    '--vdr-scale-y': props.parentScaleY === 1 ? undefined : props.parentScaleY,
  };
}
</script>

<template>
  <div
    ref="root"
    v-bind="rootAttrs"
    class="vdr"
    :class="[
      isActive ? 'active vdr--active' : 'inactive',
      { 'vdr--dragging': isDragging, 'vdr--resizing': isResizing },
      contentClass,
    ]"
  >
    <div ref="content" v-bind="contentAttrs" class="content-container vdr-content">
      <slot></slot>
    </div>
    <div
      v-for="stick in sticks"
      :key="stick"
      v-bind="handleAttrs(stick)"
      class="vdr-stick vdr-handle"
      :class="[`vdr-stick-${stick} vdr-handle-${stick}`, { 'not-resizable': !isResizable }]"
      :style="handleStyle()"
    ></div>
    <span v-if="isActive && keyboard" class="vdr-live" aria-live="polite">{{ announcement }}</span>
  </div>
</template>
