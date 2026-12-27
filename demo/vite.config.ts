import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

const path = (name: string) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  root: path('.'),
  // Where the site will live, for example `DEMO_BASE=/vue-drag-resize/`. The default works from any folder.
  base: process.env.DEMO_BASE || './',
  cacheDir: path('.vite'),
  plugins: [vue()],
  resolve: {
    // The page imports the library by its public name, so the code on the page is the code that runs.
    alias: { 'vue-drag-resize': path('../src/index.ts') },
    dedupe: ['vue'],
  },
  server: { host: '127.0.0.1', port: 5199, fs: { allow: [path('..')] } },
  build: { outDir: path('dist'), emptyOutDir: true },
});
