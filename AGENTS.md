# For coding agents

A Vue 3 component for blocks that can be dragged and resized. No dependencies except Vue.

- `npm ci`, then `npm run typecheck`, `npm test` (builds first), `npm run lint:pkg`, `npm run test:browser` (needs Chrome).
- Code: `src/geometry.ts` (limits, grid), `src/useDragResize.ts` (state, pointer, keyboard), `src/VueDragResize.vue`, `src/types.ts`.
- Before you change gestures, values or `v-model`, read "Decisions" and "Known limits" in [MAINTAINING.md](MAINTAINING.md).

Rules:

- A change in behavior needs a test that fails without it. happy-dom has no layout: check presses and sizes in `tests/browser/`.
- `it.fails` in `tests/review6.test.ts` marks a known mistake. When you have fixed it, change it to `it`.
- Names of props, events and CSS classes do not change. Do not add old paths such as `./src` to `exports`.
- The code in the documentation comes from `examples/`. After a change there or in any `.md` run `npm run docs:llms`.
- Do not edit `llms-full.txt` and `demo/public/llms*.txt` by hand.
- Keep one `README*` in the root: npm may show another one.
- Do not publish, tag or move dist-tags. People do it, see [MAINTAINING.md](MAINTAINING.md).
