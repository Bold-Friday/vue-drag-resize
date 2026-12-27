# Dashboard widgets on a grid

Widgets that snap to a grid, can be added and removed, and stay on the board.

<!-- example: dashboard.vue -->
```vue
<script setup lang="ts">
import { ref } from 'vue';
import VueDragResize from 'vue-drag-resize';

interface Widget {
  id: number;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const CELL = 20;

const widgets = ref<Widget[]>([
  { id: 1, title: 'Visitors', x: 0, y: 0, w: 300, h: 160 },
  { id: 2, title: 'Orders', x: 320, y: 0, w: 300, h: 160 },
  { id: 3, title: 'Errors', x: 0, y: 180, w: 620, h: 200 },
]);
/** The widget that was pressed last. It stays above the others. */
const topId = ref<number | null>(null);
let nextId = 4;

function add() {
  const id = nextId++;
  widgets.value.push({ id, title: `Widget ${id}`, x: 0, y: 0, w: 200, h: 120 });
}

function remove(id: number) {
  widgets.value = widgets.value.filter((widget) => widget.id !== id);
}
</script>

<template>
  <button type="button" @click="add">Add a widget</button>
  <div class="board">
    <VueDragResize
      v-for="widget in widgets"
      :key="widget.id"
      v-model:x="widget.x"
      v-model:y="widget.y"
      v-model:w="widget.w"
      v-model:h="widget.h"
      :minw="160"
      :minh="80"
      :snapToGrid="true"
      :gridX="CELL"
      :gridY="CELL"
      :parentLimitation="true"
      :z="widget.id === topId ? 1 : 0"
      :ariaLabel="widget.title"
      contentClass="widget"
      @activated="topId = widget.id"
    >
      <div class="inside">
        <strong>{{ widget.title }}</strong>
        <button type="button" @click="remove(widget.id)">Remove</button>
      </div>
    </VueDragResize>
  </div>
</template>

<style scoped>
.board {
  position: relative;
  width: 640px;
  height: 400px;
  /* The same step as `gridX` and `gridY`. A dot is in the middle of its tile, so the tiles are moved by half a step. */
  background: #f6f7f9 radial-gradient(#c5ccd6 1px, transparent 1px) -10px -10px / 20px 20px;
}
.widget {
  background: #fff;
  border-radius: 6px;
  box-shadow: 0 1px 4px rgb(0 0 0 / 20%);
}
.inside {
  display: flex;
  justify-content: space-between;
  padding: 16px;
}
</style>
```

- `:key` is the id of the widget. With an index as the key, removing one widget moves the others.
- The user moves and resizes by steps of the grid. If `gridX` does not fit into the width of the board a whole number of times, a block at the right edge stands at the edge, not on a line. The numbers that you set yourself should already be on the grid, because they are used as they are.
- `z` keeps the widget that was pressed last above the others, also when it is not active any more.
- Widgets may overlap. The library does not push neighbors away and does not arrange them.
- To save the layout, save `widgets` in `@dragstop` and `@resizestop`.
