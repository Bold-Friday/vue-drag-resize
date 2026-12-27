# Nuxt

[Install the package](../guide.md#install) as usual. `app/app.vue` or any page. `<ClientOnly>` is not needed.

<!-- example: nuxt.vue -->
```vue
<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';
import 'vue-drag-resize/style.css';

const x = ref(40);
const y = ref(30);
const w = ref(220);
const h = ref(120);
</script>

<template>
  <div style="position: relative; width: 600px; height: 400px; border: 1px solid #ccc">
    <VueDragResize v-model:x="x" v-model:y="y" v-model:w="w" v-model:h="h" :parentLimitation="true">
      Rendered on the server: {{ x }}, {{ y }}
    </VueDragResize>
  </div>
</template>
```

- The block is in the HTML from the server, with its position and size.
- **Import `vue-drag-resize/style.css`.** In the browser the component adds its styles by itself, but only after the script has started. Without the import the block is not in its place until then.
- `w="auto"` and `h="auto"` get their size in the browser: there is nothing to measure on the server.
- If the position is stored in `localStorage`, read it in `onMounted`, as in [the recipe about saving](controlled-position.md). Otherwise the HTML from the server and the page in the browser differ.

Checked in December 2026 with Nuxt 4.7.1 and Vue 3.5.48: this page was type-checked, built with `nuxt generate` and opened in desktop Chrome. The block is in its place without JavaScript, the page starts without hydration warnings, and the block can be dragged. This check is in `scripts/check-pack.mjs`.
