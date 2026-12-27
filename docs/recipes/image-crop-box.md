# Image crop box

A frame over a picture. The picture is shown 480 pixels wide, and the result is cut from the picture in its full size.

<!-- example: crop.vue -->
```vue
<script setup lang="ts">
import { onMounted, ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

// Put the address of your picture here. A picture from another domain must allow it with CORS headers.
const source =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640"><rect width="960" height="640" fill="#9fc5e8"/>' +
      '<circle cx="700" cy="180" r="90" fill="#ffd966"/><path d="M0 640L320 240L560 520L720 380L960 640Z" fill="#38761d"/></svg>',
  );

const picture = ref<HTMLImageElement | null>(null);
const box = ref({ x: 60, y: 40, w: 240, h: 180 });
const result = ref('');
const loaded = ref(false);

// A page rendered on a server may have loaded the picture before the script has started.
onMounted(() => (loaded.value = picture.value!.naturalWidth > 0));

function crop() {
  const image = picture.value!;
  // The picture is shown at another size, so the box is recalculated to its real pixels.
  const scale = image.naturalWidth / image.clientWidth;
  const { x, y, w, h } = box.value;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas
    .getContext('2d')!
    .drawImage(image, x * scale, y * scale, w * scale, h * scale, 0, 0, canvas.width, canvas.height);
  result.value = canvas.toDataURL('image/png');
}
</script>

<template>
  <div class="stage">
    <img ref="picture" :src="source" crossorigin="anonymous" alt="Picture to crop" @load="loaded = true" />
    <VueDragResize
      v-model:x="box.x"
      v-model:y="box.y"
      v-model:w="box.w"
      v-model:h="box.h"
      :isActive="true"
      :preventActiveBehavior="true"
      :aspectRatio="true"
      :parentLimitation="true"
      contentClass="crop-box"
      ariaLabel="Crop area"
    />
  </div>
  <p>
    <button type="button" :disabled="!loaded" @click="crop">Crop</button>
    {{ box.w }} × {{ box.h }}
  </p>
  <img v-if="result" :src="result" width="240" alt="Cropped picture" />
</template>

<style scoped>
.stage {
  position: relative;
  width: 480px;
  overflow: hidden;
}
.stage img {
  /* No height: it follows the proportions of the picture. */
  display: block;
  width: 100%;
}
.crop-box {
  /* Darkens everything outside the box. */
  box-shadow: 0 0 0 1000px rgb(0 0 0 / 50%);
}
</style>
```

- `isActive` with `preventActiveBehavior` keeps the handles visible all the time.
- For a frame of any proportions remove `aspectRatio`.
- The picture keeps its own proportions, so one scale is right for both axes. If you give it a fixed width and height, count the vertical scale on its own: `naturalHeight / clientHeight`.
- Crop is off until the picture is loaded: before that it has no size.
- A picture from another domain can be shown without permission, but the browser does not let a page read its pixels. The server has to send `Access-Control-Allow-Origin`.
