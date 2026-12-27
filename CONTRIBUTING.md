# Contributing

Bug reports, ideas and pull requests are welcome. Questions go to [Discussions](https://github.com/Bold-Friday/vue-drag-resize/discussions).

## Run the project

You need Node 22.22.2 or newer in the 22 line, 24.15.0 or newer in the 24 line, or 26 and later. The tools in `package-lock.json` do not support older ones.

```bash
npm ci
npm run dev         # a page for manual checks, playground/
npm run demo:dev    # the live demo, demo/
```

## Checks

```bash
npm run typecheck
npm test            # builds the package, then runs the tests
npm run lint:pkg    # checks package.json and the built files
```

Two more, slower:

```bash
npm run test:browser  # the playground in the Chrome that is installed on your computer
npm run check:pack    # installs the packed library into new Vite and Nuxt projects; takes about 1 GB on the disk while it runs
```

## Pull requests

- **A pull request with a change in behavior needs a test.** Without the change the test must fail.
- A test for an issue starts with its number and says what must happen: `'#139 x, y, w and h can be changed at the same time'`. Such tests are in `tests/issues.test.ts`.
- Write tests as a user would act: press, move, release, press a key. The helpers are in `tests/helpers.ts`.
- Names of props, events and CSS classes do not change. People have used them for years.
- One pull request, one change.

## Code

- `src/geometry.ts`: pure functions. Limits, grid and proportions are here.
- `src/useDragResize.ts`: state, pointer and keyboard.
- `src/VueDragResize.vue`: markup.
- `src/types.ts`: props, events and methods with their descriptions.

## Documentation

The code in the documentation comes from `examples/`. Change the file there, then run:

```bash
npm run docs:llms
```

It puts the examples into the pages and builds `llms-full.txt`. The tests fail if you forget it. A new prop or event has to be described in `README.md` and in `docs/api.md`.
