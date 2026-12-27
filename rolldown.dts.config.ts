import { dts } from 'rolldown-plugin-dts';
import { defineConfig } from 'rolldown';

/** Types: one file for `import` and the same text for `require`. */
export default defineConfig(
  (['index.d.ts', 'index.d.cts'] as const).map((file) => ({
    input: { index: 'src/index.ts' },
    external: ['vue'],
    plugins: [dts({ dtsOnly: true, tsc: { vue: true } })],
    output: { dir: 'dist', entryFileNames: file, format: 'es' as const },
  })),
);
