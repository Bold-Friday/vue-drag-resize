import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig, type Plugin } from 'vite';

const path = (name: string) => fileURLToPath(new URL(name, import.meta.url));

/** The component carries its styles as a string. This plugin also puts them into `dist/style.css`, readable. */
const styleFile: Plugin = {
  name: 'style-file',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'style.css', source: readFileSync(path('src/style.css'), 'utf8') });
    // TypeScript 6 reports `import 'vue-drag-resize/style.css'` as an error if the file has no types.
    this.emitFile({ type: 'asset', fileName: 'style.d.ts', source: 'export {};\n' });
  },
};

/** `vite build` makes the module formats, `vite build --mode global` the file for the <script> tag. */
export default defineConfig(({ mode }) => {
  const forScriptTag = mode === 'global';
  return {
    plugins: [vue(), !forScriptTag && styleFile],
    build: {
      target: 'es2022',
      emptyOutDir: !forScriptTag,
      lib: {
        name: 'VueDragResize',
        entry: path(forScriptTag ? 'src/global.ts' : 'src/index.ts'),
        formats: forScriptTag ? ['iife'] : ['es', 'cjs'],
        fileName: (format) => (format === 'iife' ? 'index.global.js' : format === 'cjs' ? 'index.cjs' : 'index.js'),
      },
      rolldownOptions: {
        external: ['vue'],
        output: { globals: { vue: 'Vue' }, exports: forScriptTag ? 'default' : 'named' },
      },
    },
  };
});
