import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

const path = (name: string) => fileURLToPath(new URL(name, import.meta.url));

/** The examples import the library by its public name, the same way as in the documentation. */
export const alias = {
  'vue-drag-resize/style.css': path('src/style.css'),
  'vue-drag-resize': path('src/index.ts'),
};

export default defineConfig({
  plugins: [vue()],
  resolve: { alias },
  test: {
    include: ['tests/*.test.ts'],
    environment: 'happy-dom',
    setupFiles: ['tests/setup.ts'],
    css: true,
  },
});
