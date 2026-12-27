import { DEFAULTS, type Block } from './blocks';

const escape = (text: string) =>
  text.replace(/[&<>{}]/g, (char) => `&#${char.charCodeAt(0)};`);

/** One prop as it is written in a template. */
function attribute(name: string, value: unknown): string {
  if (typeof value === 'string') return `${name}="${value}"`;
  if (Array.isArray(value)) return `:${name}="[${value.map((item) => `'${item}'`).join(', ')}]"`;
  return `:${name}="${value}"`;
}

/** A complete `.vue` file for the block: only the props that differ from the defaults. */
export function snippet(block: Block, sheet: { w: number; h: number }, scale: number, headline: string): string {
  const props = (Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[])
    .filter((name) => block[name] !== undefined && String(block[name]) !== String(DEFAULTS[name]))
    .map((name) => attribute(name, block[name]));
  if (scale !== 1) props.push(attribute('parentScaleX', scale), attribute('parentScaleY', scale));

  const content = {
    headline: [`<h1 contenteditable="plaintext-only">${escape(headline).replace(/\n/g, '<br />')}</h1>`],
    date: ['Tue 9 March 2027<br />21:00, Hangar 14'],
    graphic: [
      '<svg viewBox="0 0 100 100" width="100%" height="100%">',
      '  <circle cx="50" cy="50" r="50" fill="#F43201" />',
      '</svg>',
    ],
    guests: [
      '<div class="bar">',
      '  Guest list',
      '  <button type="button" @click="guests++">Add one</button>',
      '  <a href="#code">Code</a>',
      '</div>',
      '<p>{{ guests }} names on the door.</p>',
    ],
  }[block.id];

  const canvas = [
    '  position: relative;',
    `  width: ${sheet.w}px;`,
    `  height: ${sheet.h}px;`,
    '  border: 1px solid;',
    ...(scale === 1 ? [] : [`  transform: scale(${scale});`, '  transform-origin: 0 0;']),
  ];

  return [
    '<script setup>',
    "import { ref } from 'vue'",
    "import VueDragResize from 'vue-drag-resize'",
    '',
    ...(['x', 'y', 'w', 'h'] as const).map((name) => `const ${name} = ref(${block[name]})`),
    ...(block.id === 'guests' ? ['const guests = ref(12)'] : []),
    '</script>',
    '',
    '<template>',
    '  <div class="canvas">',
    '    <VueDragResize',
    ...['x', 'y', 'w', 'h'].map((name) => `      v-model:${name}="${name}"`),
    ...props.map((prop) => `      ${prop}`),
    '    >',
    ...content.map((line) => `      ${line}`),
    '    </VueDragResize>',
    '  </div>',
    '</template>',
    '',
    '<style scoped>',
    '.canvas {',
    ...canvas,
    '}',
    ...(block.id === 'guests' ? ['', '.bar {', '  cursor: move;', '}'] : []),
    '</style>',
  ].join('\n');
}
