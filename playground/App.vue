<script setup lang="ts">
/** Page for manual checks and for the tests in a real browser (`npm run test:browser`). */
import { reactive, ref } from 'vue';
import Headless from '../examples/headless.vue';
import VueDragResize, { type DragResizeRect, type Size } from '../src';

const model = reactive({ x: 20, y: 20, w: 200, h: 100, isActive: false });
const nested = reactive({ x: 20, y: 20 });
const limited = ref(true);
const parentWidth = ref(360);
const clicks = reactive({ button: 0, link: 0, corner: 0 });
const text = ref('');
const log = ref<string[]>([]);
const shownX = ref(99);
const shownUpdates = ref<number[]>([]);
const list = ref([1, 2, 3]);
const LONG = 'A long text at the start';
const edge = reactive<{ x: number; y: number; w: Size; text: string }>({ x: 0, y: 0, w: 'auto', text: LONG });
const edgeUpdates = ref<string[]>([]);

function note(name: string, rect?: DragResizeRect) {
  log.value = [`${name} ${rect ? Object.values(rect).join(' ') : ''}`, ...log.value].slice(0, 12);
}
function setAll() {
  Object.assign(model, { x: 60, y: 50, w: 150, h: 80 });
}
</script>

<template>
  <main>
    <section>
      <h2>v-model, every event</h2>
      <div class="area" data-test="basic">
        <VueDragResize
          v-model:x="model.x"
          v-model:y="model.y"
          v-model:w="model.w"
          v-model:h="model.h"
          v-model:isActive="model.isActive"
          aria-label="Basic block"
          @clicked="note('clicked')"
          @activated="note('activated')"
          @deactivated="note('deactivated')"
          @dragstart="note('dragstart', $event)"
          @dragging="note('dragging', $event)"
          @dragstop="note('dragstop', $event)"
          @resizestart="note('resizestart', $event)"
          @resizing="note('resizing', $event)"
          @resizestop="note('resizestop', $event)"
        >
          Some text to drag by
        </VueDragResize>
      </div>
      <button data-test="set-all" @click="setAll">Set x, y, w, h</button>
      <output data-test="model">{{ model.x }} {{ model.y }} {{ model.w }} {{ model.h }}</output>
      <pre data-test="log">{{ log.join('\n') }}</pre>
    </section>

    <section>
      <h2>Field, button, link, picture</h2>
      <div class="area" data-test="content">
        <VueDragResize :x="20" :y="10" :w="260" :h="170">
          <input v-model="text" data-test="input" placeholder="type here" />
          <button data-test="button" @click="clicks.button++">Button {{ clicks.button }}</button>
          <p><a href="#link" data-test="link" @click="clicks.link++">Link {{ clicks.link }}</a> <input data-test="checkbox" type="checkbox" /></p>
          <img
            data-test="picture"
            width="40"
            height="40"
            alt="square"
            src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='teal'/%3E%3C/svg%3E"
          />
        </VueDragResize>
      </div>
    </section>

    <section>
      <h2>Inside the parent, grid 20 × 20</h2>
      <div class="area" data-test="limited" :style="{ width: `${parentWidth}px` }">
        <VueDragResize :x="40" :y="40" :w="100" :h="80" :parentLimitation="limited" :snapToGrid="true" :gridX="20" :gridY="20">
          20 × 20
        </VueDragResize>
      </div>
      <label><input v-model="limited" type="checkbox" /> parentLimitation</label>
      <label>Width <input v-model.number="parentWidth" type="range" min="120" max="360" /></label>
    </section>

    <section>
      <h2>aspectRatio, maxw, only along x</h2>
      <div class="area">
        <VueDragResize :x="20" :y="60" :w="120" :h="60" :aspectRatio="true" :maxw="240" axis="x">2 : 1</VueDragResize>
      </div>
    </section>

    <section>
      <h2>dragHandle and dragCancel</h2>
      <div class="area" data-test="handle">
        <VueDragResize :x="20" :y="20" :w="200" :h="120" dragHandle=".bar" dragCancel=".close">
          <div class="bar">Drag here <span class="close">not here</span></div>
          <p>This text can be selected.</p>
        </VueDragResize>
      </div>
    </section>

    <section>
      <h2>auto size</h2>
      <div class="area" data-test="auto">
        <VueDragResize :x="150" :y="20" w="auto" h="auto" :minw="20" :minh="10" @resizestop="note('resizestop', $event)">Size of the content</VueDragResize>
      </div>
    </section>

    <section>
      <h2>auto width, the text shows x</h2>
      <!-- No room for three digits at 100. Moved back to two digits, it must not jump forward again. -->
      <div class="area" data-test="shows-x" style="width: 130px">
        <VueDragResize
          v-model:x="shownX"
          :y="20"
          w="auto"
          :h="30"
          :parentLimitation="true"
          @update:x="shownUpdates.push($event)"
          @dragstop="note('dragstop', $event)"
        >
          <span style="font: 20px monospace">{{ shownX }}</span>
        </VueDragResize>
      </div>
      <output data-test="shown-updates">{{ shownUpdates.join(' ') }}</output>
    </section>

    <section>
      <h2>auto height in a low parent</h2>
      <div class="area" data-test="low" style="height: 60px">
        <VueDragResize :w="120" h="auto" :parentLimitation="true">
          The parent is too low for this text, so the block is as high as the parent and the text goes on below it.
        </VueDragResize>
      </div>
    </section>

    <section>
      <h2>Nested, small 50 × 50</h2>
      <div class="area" data-test="nested">
        <VueDragResize v-bind="nested" :w="220" :h="150" class="outer">
          <VueDragResize :x="60" :y="50" :w="50" :h="50" class="inner">50</VueDragResize>
        </VueDragResize>
      </div>
    </section>

    <section>
      <h2>Scaled parent (2 × 0.5)</h2>
      <div class="area">
        <div class="scaled">
          <VueDragResize :x="10" :y="40" :w="80" :h="120" :parentScaleX="2" :parentScaleY="0.5">scale</VueDragResize>
        </div>
      </div>
    </section>

    <section>
      <h2>List</h2>
      <div class="area">
        <VueDragResize v-for="id in list" :key="id" :x="id * 90 - 70" :y="20" :w="70" :h="70">
          {{ id }} <button @click="list = list.filter((other) => other !== id)">×</button>
        </VueDragResize>
      </div>
    </section>

    <section>
      <h2>Button, link and checkbox under the handles</h2>
      <div class="area" data-test="corners">
        <VueDragResize :x="50" :y="40" :w="200" :h="120">
          <button data-test="corner-button" class="corner" style="left: 0; top: 0" @click="clicks.corner++">{{ clicks.corner }}</button>
          <a href="#corner" data-test="corner-link" class="corner" style="right: 0; top: 0">L</a>
          <input data-test="corner-checkbox" type="checkbox" class="corner" style="left: 0; bottom: 0" />
        </VueDragResize>
      </div>
    </section>

    <section>
      <h2>auto size, a new text and a new place together</h2>
      <div class="area" data-test="edge">
        <VueDragResize
          v-model:x="edge.x"
          v-model:y="edge.y"
          :w="edge.w"
          h="auto"
          :parentLimitation="true"
          @update:x="edgeUpdates.push(`x ${$event}`)"
          @update:y="edgeUpdates.push(`y ${$event}`)"
        >
          <span style="white-space: pre">{{ edge.text }}</span>
        </VueDragResize>
      </div>
      <button data-test="edge-right" @click="Object.assign(edge, { x: 300, text: 'Short' })">Short, to the right</button>
      <button data-test="edge-bottom" @click="Object.assign(edge, { y: 170, text: 'Short' })">Short, to the bottom</button>
      <button data-test="edge-tall" @click="Object.assign(edge, { x: 0, y: 0, text: 'Four\nlines\nof\ntext' })">Four lines</button>
      <button data-test="edge-number" @click="Object.assign(edge, { x: 300, w: 50, text: 'Short' })">Width 50</button>
      <button data-test="edge-auto" @click="edge.w = 'auto'">Width auto</button>
      <output data-test="edge-model">{{ edge.x }} {{ edge.y }} {{ edgeUpdates.join(', ') }}</output>
    </section>

    <section>
      <h2>useDragResize() with its own markup</h2>
      <div class="area" data-test="headless"><Headless>picture</Headless></div>
    </section>
  </main>
</template>

<style>
main {
  display: grid;
  grid-template-columns: repeat(auto-fill, 380px);
  gap: 16px;
  font: 14px system-ui;
}
h2 {
  font-size: 14px;
}
.area {
  position: relative;
  width: 360px;
  height: 200px;
  background: #f4f4f4;
}
.area .content-container {
  background: #dfe7f5;
}
.inner > .content-container {
  background: #f5dfdf;
}
.bar {
  background: #b9cbe8;
}
.corner {
  position: absolute;
  width: 12px;
  height: 12px;
  margin: 0;
  padding: 0;
  border: 0;
  font-size: 10px;
  line-height: 12px;
}
.scaled {
  position: absolute;
  width: 180px;
  height: 400px;
  transform: scale(2, 0.5);
  transform-origin: 0 0;
}
pre {
  height: 200px;
  overflow: auto;
}
</style>
