<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, useTemplateRef, watch } from 'vue';
import VueDragResize, { type DragResizeRect, type Handle } from 'vue-drag-resize';
import { version, repository } from '../../package.json';
import logo from './bold-friday.svg?raw';
import { createBlocks, DEFAULTS, HANDLE_NAMES, type Block, type BlockId, type Settings } from './blocks';
import CopyButton from './CopyButton.vue';
import EditableText from './EditableText.vue';
import KeyboardExample from './KeyboardExample.vue';
import Minimal from './Minimal.vue';
import minimalCode from './Minimal.vue?raw';
import { slicedDisc, soundLine } from './noise';
import NumberField from './NumberField.vue';
import { snippet } from './snippet';

const INSTALL = 'npm i vue-drag-resize@next';
const NPM = 'https://www.npmjs.com/package/vue-drag-resize';
const GITHUB = repository.url.replace(/^git\+|\.git$/g, '');
const HEADLINE = 'QUIET\nTUESDAY';

// --- Theme -------------------------------------------------------------------------------------------------------------

const theme = ref(document.documentElement.dataset.theme);
watch(theme, (value) => (document.documentElement.dataset.theme = value));

const systemTheme = matchMedia('(prefers-color-scheme: dark)');
function followSystem() {
  if (!savedTheme()) theme.value = systemTheme.matches ? 'dark' : 'light';
}
systemTheme.addEventListener('change', followSystem);
onBeforeUnmount(() => systemTheme.removeEventListener('change', followSystem));

function savedTheme() {
  try {
    return localStorage.getItem('theme');
  } catch {
    return null; // storage is closed by the browser settings
  }
}

function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('theme', theme.value);
  } catch {
    // The choice lasts until the page is closed.
  }
}

// --- Stage -------------------------------------------------------------------------------------------------------------

const sheetEl = useTemplateRef<HTMLElement>('sheetEl');
/** Size of the sheet in its own pixels, before the scale. */
const sheet = reactive({ w: 0, h: 0 });
const scale = ref(100);
const blocks = ref<Block[]>([]);
const selectedId = ref<BlockId>('date');
const selected = computed(() => blocks.value.find((block) => block.id === selectedId.value));
const headline = ref(HEADLINE);
const guests = ref(12);

function measureSheet() {
  sheet.w = sheetEl.value!.clientWidth;
  sheet.h = sheetEl.value!.clientHeight;
}

function resetAll() {
  scale.value = 100;
  headline.value = HEADLINE;
  guests.value = 12;
  history.value = [];
  void nextTick(() => {
    measureSheet();
    blocks.value = createBlocks(sheet.w, sheet.h);
  });
}

let observer: ResizeObserver;
onMounted(() => {
  resetAll();
  observer = new ResizeObserver(measureSheet);
  observer.observe(sheetEl.value!);
});
onBeforeUnmount(() => observer.disconnect());
// A phone was turned: the old layout does not fit the new sheet. Everything else that the user has done stays.
watch(
  () => sheet.w < 560,
  () => {
    if (!blocks.value.length) return;
    for (const fresh of createBlocks(sheet.w, sheet.h)) {
      Object.assign(blocks.value.find(({ id }) => id === fresh.id)!, placeOf(fresh));
    }
    // Undo must not take a block out of the new sheet.
    for (const { before } of history.value) {
      before.x = Math.min(before.x, sheet.w - 40);
      before.y = Math.min(before.y, sheet.h - 40);
    }
  },
);

/** Props of a block, except those bound with `v-model`. */
function propsOf({ id, label, x, y, w, h, ...props }: Block) {
  return props;
}

const gridLines = computed(() => {
  const block = selected.value;
  if (!block?.snapToGrid) return undefined;
  const line = 'var(--grid) 1px, transparent 1px';
  const images = [];
  if (block.gridX > 1) images.push([`linear-gradient(to right, ${line})`, `${block.gridX}px 100%`]);
  if (block.gridY > 1) images.push([`linear-gradient(to bottom, ${line})`, `100% ${block.gridY}px`]);
  return {
    backgroundImage: images.map(([image]) => image).join(', '),
    backgroundSize: images.map(([, size]) => size).join(', '),
  };
});

// --- Undo: the state before every gesture --------------------------------------------------------------------------------

type Place = Pick<Settings, 'x' | 'y' | 'w' | 'h'>;
const history = ref<{ id: BlockId; before: Place }[]>([]);

const placeOf = ({ x, y, w, h }: Place): Place => ({ x, y, w, h });

function remember(block: Block, before = placeOf(block)) {
  history.value.push({ id: block.id, before });
}

/** `dragstart` and `resizestart` carry the place of the block before the gesture. */
function onGestureStart(type: string, block: Block, rect: DragResizeRect) {
  remember(block, { x: rect.left, y: rect.top, w: rect.width, h: rect.height });
  record(type, block, rect);
}

function onGestureStop(type: string, block: Block, rect: DragResizeRect) {
  record(type, block, rect);
  // A gesture cancelled with Escape has changed nothing, so there is nothing to undo.
  const last = history.value.at(-1);
  if (!last || last.id !== block.id) return;
  const { x, y, w, h } = last.before;
  if (x === rect.left && y === rect.top && w === rect.width && h === rect.height) history.value.pop();
}

function undo() {
  const last = history.value.pop();
  if (!last) return;
  Object.assign(blocks.value.find((block) => block.id === last.id)!, last.before);
  selectedId.value = last.id;
}

// --- Panel -------------------------------------------------------------------------------------------------------------

const SWITCHES = ['isDraggable', 'isResizable', 'parentLimitation', 'snapToGrid', 'aspectRatio'] as const;
const PLACE = ['x', 'y', 'w', 'h'] as const;
const LIMITS = ['minw', 'minh', 'maxw', 'maxh'] as const;
const AXES = ['both', 'x', 'y', 'none'] as const;
/** In the order of the 3 by 3 frame. */
const FRAME: (Handle | null)[] = ['tl', 'tm', 'tr', 'ml', null, 'mr', 'bl', 'bm', 'br'];

/** One press on a step button: a grid cell when the block snaps to the grid, one pixel otherwise. */
function stepPlace(block: Block, side: (typeof PLACE)[number], direction: 1 | -1) {
  const horizontal = side === 'x' || side === 'w';
  const grid = block.snapToGrid ? (horizontal ? block.gridX : block.gridY) : 0;
  let value = block[side] + direction * (grid || 1);
  if (grid) {
    // Width and height snap by the right and the bottom edge, the same way as with the mouse.
    const start = side === 'w' ? block.x : side === 'h' ? block.y : 0;
    value = Math.round((start + value) / grid) * grid - start;
  }
  if (side === 'w') value = Math.min(Math.max(value, block.minw), block.maxw ?? Infinity);
  if (side === 'h') value = Math.min(Math.max(value, block.minh), block.maxh ?? Infinity);
  if (value === block[side]) return;
  remember(block);
  block[side] = value;
}

/** A maximum is never less than its minimum. */
function rangeOf(block: Block, name: (typeof LIMITS)[number]): { min: number; max?: number } {
  if (name === 'minw') return { min: 1, max: block.maxw };
  if (name === 'minh') return { min: 1, max: block.maxh };
  return { min: name === 'maxw' ? block.minw : block.minh };
}

function stepLimit(block: Block, name: (typeof LIMITS)[number], direction: 1 | -1) {
  const now = block[name] ?? (name === 'maxw' ? block.w : block.h);
  const { min, max = Infinity } = rangeOf(block, name);
  block[name] = Math.min(Math.max(now + direction * 10, min), max);
}

function toggleStick(block: Block, handle: Handle) {
  // Keeps the order of the library, so that the full set equals the default.
  block.sticks = DEFAULTS.sticks.filter((name) => (name === handle) !== block.sticks.includes(name));
}

function resetBlock(block: Block) {
  const fresh = createBlocks(sheet.w, sheet.h).find(({ id }) => id === block.id)!;
  history.value = history.value.filter(({ id }) => id !== block.id);
  Object.assign(block, fresh);
}

const code = computed(() => selected.value && snippet(selected.value, sheet, scale.value / 100, headline.value, guests.value));

// --- Event log ---------------------------------------------------------------------------------------------------------

interface Entry {
  key: number;
  type: string;
  label: string;
  rect?: DragResizeRect;
  count: number;
}
const LOG_SIZE = 10;
const log = shallowRef<Entry[]>([]);
let lastKey = 0;

/** Repeats of the same event stay on one line with a counter. Otherwise one drag would push out everything else. */
function record(type: string, block: Block, rect?: DragResizeRect) {
  const [last, ...rest] = log.value;
  if (last?.type === type && last.label === block.label) {
    log.value = [{ ...last, rect, count: last.count + 1 }, ...rest];
  } else {
    log.value = [{ key: ++lastKey, type, label: block.label, rect, count: 1 }, ...log.value].slice(0, LOG_SIZE);
  }
}

// --- Below the first screen ----------------------------------------------------------------------------------------------

const KEYS = [
  ['Tab', 'Next block. In an active block: its fields and links, then its handles'],
  ['Arrows', 'On a block: move it by 1 pixel or one grid cell'],
  ['Arrows on a handle', 'Resize by that handle'],
  ['Shift + arrows', 'The same, 10 times faster'],
  ['Escape', 'Undo everything done from the keyboard since the block got focus'],
];
const NEWS = [
  ['TypeScript', 'Props, events and methods are typed. The types are in the package.'],
  ['Vue 3', 'Rewritten with the Composition API. Works with Vue 3.3+.'],
  ['v-model', 'x, y, w, h and isActive work both ways. Set them from code at any time.'],
  ['Fields inside', 'Inputs, buttons, links and editable text work inside a block.'],
  ['Keyboard', 'Arrows move and resize. Nothing needs a mouse.'],
  ['Touch', 'Mouse, finger and pen share one code path. Handles have a larger touch area.'],
  ['Server', 'Imports and renders without a browser. In Nuxt also import vue-drag-resize/style.css.'],
  ['Size', 'Under 10 KB gzipped, styles included. No dependencies.'],
];

const recipes = Object.entries(
  import.meta.glob<string>(['../../docs/recipes/*.md', '!**/README.md'], { query: '?raw', import: 'default', eager: true }),
).map(([path, text]) => ({
  title: /^#\s+(.+)$/m.exec(text)?.[1] ?? path.split('/').at(-1)!,
  href: `${GITHUB}/blob/HEAD/${path.replace('../../', '')}`,
}));

const disc = slicedDisc();
const line = soundLine();
</script>

<template>
  <header class="top">
    <h1>vue-drag-resize</h1>
    <span class="mono">{{ version }}</span>
    <p class="fine">A drag and resize component for Vue 3.3+.</p>
    <div class="install">
      <code>{{ INSTALL }}</code>
      <CopyButton :text="INSTALL" what="the install command" />
    </div>
    <nav aria-label="Project">
      <a :href="GITHUB">GitHub</a>
      <a :href="NPM">npm</a>
    </nav>
    <button type="button" class="theme" @click="toggleTheme">{{ theme === 'dark' ? 'Light' : 'Dark' }} theme</button>
  </header>

  <main>
    <div class="workspace">
      <section class="stage" aria-label="Poster editor">
        <div class="toolbar">
          <p>Drag a block or pull a handle to resize it. You can also use the arrow keys.</p>
          <button type="button" :disabled="!history.length" @click="undo">Undo</button>
          <button type="button" @click="resetAll">Reset all</button>
        </div>

        <div class="viewport" :class="{ 'viewport--scroll': scale > 100 }" :style="{ '--scale': scale / 100 }">
          <div class="holder">
            <div ref="sheetEl" class="sheet" :style="gridLines">
              <!--
                The panel must keep the selection when it is pressed. So the selected block ignores presses outside,
                and gives way only when another block is activated.
              -->
              <VueDragResize
                v-for="block in blocks"
                :key="block.id"
                v-model:x="block.x"
                v-model:y="block.y"
                v-model:w="block.w"
                v-model:h="block.h"
                v-bind="propsOf(block)"
                :isActive="block.id === selectedId"
                :preventActiveBehavior="block.id === selectedId"
                :parentScaleX="scale / 100"
                :parentScaleY="scale / 100"
                :stickSize="12"
                :z="block.id === 'graphic' ? 1 : 2"
                :aria-label="block.label"
                :contentClass="`block block--${block.id}`"
                @focusin="selectedId = block.id"
                @activated="((selectedId = block.id), record('activated', block))"
                @deactivated="record('deactivated', block)"
                @clicked="record('clicked', block)"
                @dragstart="(rect) => onGestureStart('dragstart', block, rect)"
                @dragging="(rect) => record('dragging', block, rect)"
                @dragstop="(rect) => onGestureStop('dragstop', block, rect)"
                @resizestart="(rect) => onGestureStart('resizestart', block, rect)"
                @resizing="(rect) => record('resizing', block, rect)"
                @resizestop="(rect) => onGestureStop('resizestop', block, rect)"
              >
                <div v-if="block.id === 'headline'" class="headline">
                  <EditableText v-model="headline" aria-label="Headline text" />
                </div>

                <div v-else-if="block.id === 'date'" class="date">
                  <p>Tue 9 March 2027<br />21:00, Hangar 14</p>
                </div>

                <svg v-else-if="block.id === 'graphic'" class="graphic" viewBox="0 0 100 100" aria-hidden="true">
                  <path :d="disc" />
                </svg>

                <div v-else class="guests">
                  <div class="bar">
                    <b>Guest list</b>
                    <button type="button" @click="guests++">Add one</button>
                    <a href="#code">Code</a>
                  </div>
                  <p>{{ guests }} names on the door. This one moves only by its bar.</p>
                </div>
              </VueDragResize>
            </div>
          </div>
        </div>
        <p v-if="selected" class="place mono">
          {{ selected.label }} · x {{ selected.x }} y {{ selected.y }} w {{ selected.w }} h {{ selected.h }}
        </p>
        <p class="fine">
          Select a block to change its <a href="#settings">settings</a> or view its <a href="#code">code</a>. Edit the
          headline by selecting its text. Drag it by the empty space. The event is made up.
        </p>
      </section>

      <section v-if="selected" id="settings" class="panel" aria-labelledby="panel-title">
        <div class="panel__head">
          <h2 id="panel-title">Settings for {{ selected.label }}</h2>
          <button type="button" @click="resetBlock(selected)">Reset block</button>
        </div>

        <fieldset :key="selected.id">
          <legend>Position and size (px)</legend>
          <div class="numbers">
            <NumberField
              v-for="side in PLACE"
              :key="side"
              v-model="selected[side] as number | undefined"
              :label="side"
              :min="side === 'w' ? selected.minw : side === 'h' ? selected.minh : undefined"
              :max="side === 'w' ? selected.maxw : side === 'h' ? selected.maxh : undefined"
              @before="remember(selected)"
              @step="(direction) => stepPlace(selected!, side, direction)"
            />
          </div>
        </fieldset>

        <fieldset>
          <legend>Behavior</legend>
          <label v-for="name in SWITCHES" :key="name" class="check">
            <input v-model="selected[name]" type="checkbox" />
            <code>{{ name }}</code>
          </label>
          <div class="numbers">
            <NumberField
              v-for="name in ['gridX', 'gridY'] as const"
              :key="name"
              v-model="selected[name] as number | undefined"
              :label="name"
              :min="0"
              @step="(direction) => (selected![name] = Math.max(0, selected![name] + direction * 5))"
            />
          </div>
        </fieldset>

        <div class="panel__pair">
          <fieldset>
            <legend><code>axis</code></legend>
            <label v-for="axis in AXES" :key="axis" class="check">
              <input v-model="selected.axis" type="radio" name="axis" :value="axis" />
              <code>{{ axis }}</code>
            </label>
          </fieldset>
          <fieldset>
            <legend>Resize handles</legend>
            <div class="sticks">
              <template v-for="(handle, i) in FRAME" :key="i">
                <input
                  v-if="handle"
                  type="checkbox"
                  :checked="selected.sticks.includes(handle)"
                  :aria-label="HANDLE_NAMES[handle]"
                  :title="HANDLE_NAMES[handle]"
                  @change="toggleStick(selected, handle)"
                />
                <span v-else></span>
              </template>
            </div>
          </fieldset>
        </div>

        <fieldset>
          <legend>Size limits</legend>
          <div class="numbers">
            <NumberField
              v-for="name in LIMITS"
              :key="name"
              v-model="selected[name]"
              :label="name"
              v-bind="rangeOf(selected, name)"
              :optional="name.startsWith('max')"
              @step="(direction) => stepLimit(selected!, name, direction)"
            />
          </div>
        </fieldset>

        <fieldset>
          <legend>Sheet scale</legend>
          <label class="range">
            <span class="sr">Sheet scale, percent</span>
            <input v-model.number="scale" type="range" min="50" max="200" step="10" />
            <output class="mono">{{ scale }}%</output>
          </label>
        </fieldset>
      </section>

      <section class="simple" aria-labelledby="simple-title">
        <h2 id="simple-title">Minimal example</h2>
        <div class="simple__pair">
          <div class="frame"><Minimal /></div>
          <div class="code">
            <CopyButton :text="minimalCode" what="the simplest example" />
            <pre tabindex="0" aria-label="The simplest example"><code>{{ minimalCode.trim() }}</code></pre>
          </div>
        </div>
        <p class="fine">Eight lines. The parent element needs <code>position: relative</code> and a size.</p>
      </section>
    </div>

    <div class="below">
      <section id="code" aria-labelledby="code-title">
        <h2 id="code-title">Code: {{ selected?.label }}</h2>
        <div class="code">
          <CopyButton v-if="code" :text="code" what="the code of the selected block" />
          <pre tabindex="0" aria-label="Code of the selected block"><code>{{ code }}</code></pre>
        </div>
      </section>

      <section class="log" aria-labelledby="log-title">
        <div class="panel__head">
          <h2 id="log-title">Events</h2>
          <button type="button" @click="log = []">Clear<span class="sr"> the event log</span></button>
        </div>
        <table class="mono">
          <thead>
            <tr>
              <th scope="col">event</th>
              <th scope="col" class="log__block">block</th>
              <th scope="col">left</th>
              <th scope="col">top</th>
              <th scope="col">width</th>
              <th scope="col">height</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="entry in log" :key="entry.key">
              <td>
                {{ entry.type }}{{ entry.count > 1 ? ` ×${entry.count}` : '' }}
                <span class="log__name">{{ entry.label }}</span>
              </td>
              <td class="log__block">{{ entry.label }}</td>
              <td>{{ entry.rect?.left }}</td>
              <td>{{ entry.rect?.top }}</td>
              <td>{{ entry.rect?.width }}</td>
              <td>{{ entry.rect?.height }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="!log.length" class="fine">Move or resize a block to see its events.</p>
      </section>
    </div>

    <section class="text" aria-labelledby="keyboard-title">
      <h2 id="keyboard-title">Keyboard</h2>
      <table class="keys">
        <tbody>
          <tr v-for="[key, action] in KEYS" :key="key">
            <th scope="row">
              <kbd>{{ key }}</kbd>
            </th>
            <td>{{ action }}</td>
          </tr>
        </tbody>
      </table>
      <KeyboardExample />
    </section>

    <section class="text" aria-labelledby="news-title">
      <h2 id="news-title">What’s new in 3.0</h2>
      <dl class="news">
        <div v-for="[name, what] in NEWS" :key="name">
          <dt>{{ name }}</dt>
          <dd>{{ what }}</dd>
        </div>
      </dl>
    </section>

    <section class="text" aria-labelledby="migration-title">
      <h2 id="migration-title">Coming from 1.x or 2.x</h2>
      <ul>
        <li>Props and events keep their names. Once the project is on Vue 3, the move is mostly a new version number.</li>
        <li>Dragging starts after 3 pixels, so a click inside a block stays a click.</li>
        <li>Changing <code>x</code>, <code>y</code>, <code>w</code> or <code>h</code> from code no longer fires drag events.</li>
        <li><a :href="`${GITHUB}/blob/HEAD/MIGRATION.md`">Every difference is in MIGRATION.md</a></li>
      </ul>
    </section>

    <section v-if="recipes.length" class="text" aria-labelledby="recipes-title">
      <h2 id="recipes-title">Recipes</h2>
      <ul>
        <li v-for="recipe in recipes" :key="recipe.href">
          <a :href="recipe.href">{{ recipe.title }}</a>
        </li>
      </ul>
    </section>
  </main>

  <footer class="foot">
    <svg class="foot__line" viewBox="0 0 1200 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path :d="line" />
    </svg>
    <a class="foot__logo" href="https://boldfriday.com" aria-label="Bold Friday" v-html="logo"></a>
    <div>
      <p>Maintained by <a href="https://boldfriday.com">Bold Friday</a></p>
      <p>MIT license</p>
    </div>
    <nav aria-label="Links">
      <a :href="GITHUB">GitHub</a>
      <a :href="NPM">npm</a>
      <a :href="`${GITHUB}/issues`">Issues</a>
    </nav>
  </footer>
</template>
