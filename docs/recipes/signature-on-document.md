# Signature on a document

The user puts a signature on a page, and you get its place in the units of the PDF.

<!-- example: signature.vue -->
```vue
<script setup lang="ts">
import { computed, ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

/** A4 in PDF points. The page is shown at another size, so the result is recalculated. */
const PAGE = { width: 595, height: 842 };
const VIEW = { width: 420, height: 594 };

const box = ref({ x: 230, y: 480, w: 150, h: 50 });

/** Where to put the signature in the PDF. PDF counts from the bottom left corner of the page. */
const placement = computed(() => {
  // Two scales: a page rounded to whole pixels has slightly different proportions.
  const scaleX = PAGE.width / VIEW.width;
  const scaleY = PAGE.height / VIEW.height;
  const { x, y, w, h } = box.value;
  return {
    x: Math.round(x * scaleX),
    y: Math.round(PAGE.height - (y + h) * scaleY),
    width: Math.round(w * scaleX),
    height: Math.round(h * scaleY),
  };
});
</script>

<template>
  <div class="page" :style="{ width: `${VIEW.width}px`, height: `${VIEW.height}px` }">
    <p>Put a picture of the page here.</p>
    <VueDragResize
      v-model:x="box.x"
      v-model:y="box.y"
      v-model:w="box.w"
      v-model:h="box.h"
      :isActive="true"
      :aspectRatio="true"
      :minw="90"
      :minh="30"
      :parentLimitation="true"
      :sticks="['tl', 'tr', 'bl', 'br']"
      ariaLabel="Signature"
    >
      <svg viewBox="0 0 150 50" width="100%" height="100%" aria-hidden="true">
        <path d="M8 36C30 4 38 6 32 28S52 12 62 24s14 8 24-6 6 24 22 10 16-4 34-8" fill="none" stroke="#1c3f94" stroke-width="2" />
      </svg>
    </VueDragResize>
  </div>
  <pre>{{ placement }}</pre>
</template>

<style scoped>
.page {
  position: relative;
  background: #fff;
  box-shadow: 0 1px 6px rgb(0 0 0 / 30%);
}
.page p {
  margin: 0;
  padding: 40px;
}
</style>
```

- The block works in pixels of the page on the screen. `placement` turns them into PDF points, counted from the bottom left corner, as PDF does. A signature at the bottom edge of the page gets `y: 0`.
- `sticks` leaves only the corner handles, and `aspectRatio` keeps the signature from being stretched.
- The library does not change the PDF. Send `placement` and the number of the page to the code that does.
