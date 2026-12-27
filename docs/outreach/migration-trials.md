Draft. Not sent.

# Migration trials

Two open projects to build with 3.x before `latest` moves. They run on GitHub's machines: Actions, "Migration trial", "Run workflow". Nothing is sent to these projects.

What the workflow proves: the project installs and builds. It does not open the page. Data was read from GitHub on 2026-12-27, the projects were not downloaded.

## From 2.x, Vue 3

[AMYyassine/FusAIn](https://github.com/AMYyassine/FusAIn): an image editor on Vue 3.4 and Vite. `vue-drag-resize` is `^2.0.3`, used in `src/views/CanvasView.vue`. Lock file of npm, 6 MB, last commit on 2026-11-18, MIT.

| Field | Value |
| --- | --- |
| repository | `https://github.com/AMYyassine/FusAIn` |
| commit | `281d29c1346e24e171c1987406201f70a561063a` |
| directory | `.` |
| build | `npm run build` |

## From 1.x, Vue 3

[LacunaHub/LacunaBot](https://github.com/LacunaHub/LacunaBot): the site of a bot, Vue 3.5 and Quasar. `vue-drag-resize` is `^1.5.4`, imported in `src/components/ImageEditor.vue` as `vue-drag-resize/src/components/vue-drag-resize.vue`. The workflow changes this import, as the migration guide says. Lock file of pnpm in the root, 6 MB, last commit on 2026-08-22, AGPL-3.0.

| Field | Value |
| --- | --- |
| repository | `https://github.com/LacunaHub/LacunaBot` |
| commit | `34253c2f7c6d73c80bcd2516df49020c65104522` |
| directory | `apps/web` |
| build | `pnpm run build` |

A project on Vue 2 cannot be a trial: 3.x needs Vue 3.
