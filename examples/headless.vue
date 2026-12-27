<script setup lang="ts">
/**
 * A block with its own markup on `useDragResize()`: a picture frame with one handle and a caption with its size.
 *
 * What the engine needs from the markup:
 * - the outer element is absolutely positioned and gets `ref="root"` and `rootAttrs`;
 * - the element with the size gets `ref="content"` and `contentAttrs`;
 * - every handle gets `handleAttrs(handle)` and is shown only while the block is active;
 * - nothing else may make the outer element larger: the handle is placed by its edges, so the caption is taken out of the flow.
 */
import { reactive } from 'vue';
import { useDragResize, type Handle } from 'vue-drag-resize';

const handles: Handle[] = ['br'];
const frame = reactive({ x: 20, y: 20, w: 160, h: 90, minw: 80, minh: 45, aspectRatio: true, sticks: handles, ariaLabel: 'Frame' });

const { root, content, rect, isActive, isDragging, rootAttrs, contentAttrs, handleAttrs, announcement } = useDragResize(
  frame,
  (event, ...args) => {
    // Keep the values that belong to this component in sync, the same way as `v-model:x` does.
    if (event === 'update:x') frame.x = args[0] as number;
    if (event === 'update:y') frame.y = args[0] as number;
    if (event === 'update:w') frame.w = args[0] as number;
    if (event === 'update:h') frame.h = args[0] as number;
  },
);
</script>

<template>
  <figure ref="root" v-bind="rootAttrs" class="frame" :class="{ lifted: isDragging }">
    <div ref="content" v-bind="contentAttrs" class="picture"><slot></slot></div>
    <figcaption>{{ rect.width }} × {{ rect.height }}</figcaption>
    <template v-if="isActive">
      <i v-for="handle in handles" :key="handle" v-bind="handleAttrs(handle)" class="corner"></i>
    </template>
    <span class="hidden" aria-live="polite">{{ announcement }}</span>
  </figure>
</template>

<style scoped>
.frame {
  position: absolute;
  margin: 0;
}
.lifted {
  opacity: 0.8;
}
.picture {
  background: #dfe7f5;
}
.corner {
  position: absolute;
  right: -12px;
  bottom: -12px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #1a73e8;
  cursor: nwse-resize;
}
.hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
figcaption {
  position: absolute;
  top: 100%;
  left: 0;
  white-space: nowrap;
}
</style>
