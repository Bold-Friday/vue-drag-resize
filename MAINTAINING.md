# Maintaining

For the people who release the library and keep the repository. How to run the project and send a change: [CONTRIBUTING.md](CONTRIBUTING.md).

- [Before a release](#before-a-release)
- [Settings of the repository](#settings-of-the-repository)
- [Day of the release candidate](#day-of-the-release-candidate)
- [Switch day](#switch-day)
- [Address of the demo](#address-of-the-demo)
- [Picture in the README](#picture-in-the-readme)
- [Check of the packed library](#check-of-the-packed-library)
- [What the tests do not prove](#what-the-tests-do-not-prove)
- [Known limits](#known-limits)
- [Decisions](#decisions)
- [Tools](#tools)

## Before a release

In this order, one at a time:

```bash
npm ci
npm run typecheck
npm test
npm run lint:pkg
npm run test:browser
npm run demo:build && node demo/check.mjs
node scripts/check-browser.mjs firefox
npm run check:pack
```

`npm test` builds the package first. `test:browser` runs the gestures in the Chrome that is installed on the computer, `check-browser.mjs` in the installed Firefox. `check:pack` installs the packed library into three new projects and needs about 1 GB on the disk while it runs.

After any change in the documentation or in `examples/` run `npm run docs:llms`: it puts the examples into the pages and builds `llms-full.txt`. If you forget, `npm test` fails.

A release has two steps. A tag `v*` starts `release.yml`: it runs everything from `ci.yml` on the commit of the tag, builds the archive and puts it into the npm queue. A maintainer then approves it with 2FA on npmjs.com, tab "Staged Packages".

- The dist-tag comes only from `publishConfig.tag` in the `package.json` inside the archive. It is always `next`, for stable versions too, and `release.yml` accepts nothing else. `latest` is moved by hand.
- The job that may put versions into the queue does not install the dependencies and does not run the code of the project. It takes the archive from the job before it and compares the sha256, which is printed in the log.
- `npm stage publish` gets the path to the archive. By the documentation it works as `npm publish`, which takes one. That `publishConfig` is then read from the archive is only in the source of npm 11.21.3 (`lib/commands/publish.js`). `release.yml` installs exactly this version. Read that file again before you change the number.
- **npm may print "with tag latest" in the log of the workflow.** By the source of npm 11.21.3 it prints the default and sends the tag from `publishConfig`. Look at the tag in "Staged Packages" before you approve.
- The last step of `release.yml` reads `latest` before anybody has approved the version, and fails if it is not `EXPECTED_LATEST`. It says nothing about the tags after the approval.

Before the approval compare the entry in "Staged Packages" with the log of the job `package`. If anything is different, reject it:

- the package is `vue-drag-resize`, the version is the one of the tag, the dist-tag is `next`;
- the hash of the commit in the log is the one that you have checked: `git rev-parse "v3.0.0-rc.1^{commit}"`;
- the sha256 of the archive: `npm stage download <stage-id>`, then `shasum -a 256` for the file that it has saved. The id is in the log of the job `stage`.

After the approval:

```bash
npm view vue-drag-resize dist-tags --json
```

`next` must be the version that you have approved, and `latest` must still be `1.5.5` (after the switch day, the last stable version).

```bash
npm view vue-drag-resize@next readmeFilename
```

It must print `README.md`. A second `README.*` in the root of the repository gets into the archive, and npm may show it instead: that is why the Chinese page is in `docs/`.

If the job `stage` fails, look into "Staged Packages" before you run it again: the version may be in the queue already.

## Settings of the repository

Parts of `.github` do not work without them. GitHub Pages is not needed: the demo is on [another site](#address-of-the-demo).

- **Discussions**: on. `ISSUE_TEMPLATE/config.yml` and `CONTRIBUTING.md` lead there.
- **Private vulnerability reporting**: on. `SECURITY.md` leads there.
- The labels `bug` and `enhancement` must exist: the issue forms set them.
- `demo-check.yml` runs on a schedule only from the default branch. It fails until the demo is on the site.

On npmjs.com the trusted publisher of the package is this repository, `release.yml` and the environment `npm-release`. The only action it needs is `npm stage publish`. The job `stage` uses the same environment, so create it in Settings, Environments, before the first release and allow only the tags `v*` there. GitHub makes a missing environment by itself, but without any rules.

## Day of the release candidate

`SWITCH_DATE` is the date before which plain `npm i vue-drag-resize` does not move to 3.x. It is in `README.md` and `docs/README.zh-CN.md`, and from there in the generated `llms-full.txt` and `demo/public/llms-full.txt`. On macOS:

```bash
SWITCH=$(date -v+15d +%F)
perl -pi -e "s/SWITCH_DATE/$SWITCH/g" README.md docs/README.zh-CN.md
npm run docs:llms
git grep -n SWITCH_DATE -- ':!MAINTAINING.md'
```

The last command must print nothing.

Do it before the tag: the README on npm is the one from the package.

The README on GitHub, the demo and the answers in issues change only after the release is approved and a clean install of `vue-drag-resize@next` gives the new version.

## Switch day

The day when `latest` moves to 3.x. The install command with `@next` is in `README.md`, `docs/README.zh-CN.md`, `MIGRATION.md`, `docs/guide.md`, `llms.txt`, `examples/script-tag.html`, `context7.json`, `demo/src/App.vue`, `demo/index.html` and in the generated `llms-full.txt` and `demo/public/llms*.txt`. The notes about the release candidate stand between `<!-- rc -->` and `<!-- /rc -->`.

The most visible of these commands is the one under "Install" at the top of `README.md` and `docs/README.zh-CN.md`. It becomes `npm i vue-drag-resize` on this day and not earlier: before, without `@next`, a project on Vue 3 gets 1.5.5.

The order: prepare 3.0.0 in a separate branch, release it from there under `next`, check a clean install of `vue-drag-resize@3.0.0`, move `latest`, and only then merge the branch into `main` and update the demo. Until `latest` moves, plain `npm i vue-drag-resize` gives 1.x, so `main` must keep the old command.

This removes the notes and `@next`, and puts `@3` into the address on jsDelivr:

```bash
git grep -lE 'vue-drag-resize@next|<!-- rc -->|\^3\.0\.0-rc\.[0-9]+' -- ':!MAINTAINING.md' | xargs perl -0pi -e '
  s#<!-- rc -->.*?<!-- /rc -->\n\n?##gs;
  s#npm/vue-drag-resize\@next#npm/vue-drag-resize\@3#g;
  s#vue-drag-resize\@next#vue-drag-resize#g;
  s#npm/v/vue-drag-resize/next#npm/v/vue-drag-resize#g;
  s#\^3\.0\.0-rc\.[0-9]+#^3.0.0#g'
npm run docs:llms
git grep -n '@next' -- ':!MAINTAINING.md'
```

The last command must print nothing.

By hand:

- before the release: in `CHANGELOG.md` write the date instead of "(not released yet)";
- after `latest` has moved: in `.github/workflows/release.yml` change `EXPECTED_LATEST` from `1.5.5` to `3.0.0`.

## Address of the demo

The demo is at https://boldfriday.com/vue-drag-resize/. It is a folder with static files in the repository of the studio's site, `apps/site/public/vue-drag-resize`. Nothing in this repository publishes it, and no secret for it is kept on GitHub.

Update it after a release and on switch day, when the install command on the page changes. `SITE` is the folder with a clean new branch of the site:

```bash
SITE=~/path/to/boldfriday.com
export DEMO_BASE=/vue-drag-resize/
npm ci
npm run demo:build && node demo/check.mjs &&
  rm -rf "$SITE/apps/site/public/vue-drag-resize" &&
  cp -R demo/dist "$SITE/apps/site/public/vue-drag-resize"
unset DEMO_BASE
```

Then commit the folder in the repository of the site and deploy the site as usual.

`DEMO_BASE` is needed there: the site also answers at the address without the last slash, and relative paths would lead to the wrong folder. Without `DEMO_BASE` the paths are relative and the demo works from any folder that is opened with the slash.

`demo-check.yml` looks for `data-vdr-demo="ok"` in the HTML. It is there even when the script of the page is broken: that is what `node demo/check.mjs` is for.

The address is in `README.md`, `docs/README.zh-CN.md`, `llms.txt`, `package.json` (`homepage`), `.github/workflows/demo-check.yml` and in the generated `llms-full.txt` and `demo/public/llms*.txt`. To change it:

```bash
git grep -l 'https://boldfriday.com/vue-drag-resize/' -- ':!MAINTAINING.md' |
  xargs perl -pi -e 's#https://boldfriday\.com/vue-drag-resize/#https://NEW-ADDRESS/#g'
npm run docs:llms
```

## Picture in the README

`docs/images/demo.gif` is a recording of the demo: the card "Guest list" is dragged by its button and resized. Both README files take it from `raw.githubusercontent.com`, branch `main`, because npm does not have the file: `docs/` is not in the archive. So the file must be in `main` on GitHub before a version with this README is released.

Do not move or delete it: a README that is already on npm cannot be changed. A new recording goes to the same path, up to 2 MB.

## Check of the packed library

`npm run check:pack` installs the archive into three new projects: Vite, Vite with exactly the oldest Vue from `peerDependencies`, and Nuxt. It checks the types (a wrong prop must be an error), builds all three and opens them in Chrome. For Nuxt it also checks the HTML from the server and the page without JavaScript. Then it takes the styles out of the archive and repeats: now the check has to fail.

It uses `nuxt generate`. A running server after `nuxt build` is not checked. `node scripts/check-pack.mjs vite` checks only one of the three, the others are `oldest-vue` and `nuxt`.

The versions of Vite and Nuxt there are not fixed on purpose: the package has to install into the projects that people create today.

## What the tests do not prove

`npm test` runs in happy-dom, which has no layout. `tests/setup.ts` replaces the size of the parent and of the content, `ResizeObserver` (a test calls it) and `setPointerCapture` (only recorded).

`tests/sequences.test.ts` plays random sequences of actions and checks the rules that must always hold. `tests/sequences2.test.ts` compares simple sequences with numbers that are counted without the library. When you change the gestures or the values, raise `ROUNDS` for one run. About one failure in 500 rounds comes from happy-dom, which ignores a position like `7e-15px`.

`npm run test:browser` and `node demo/check.mjs` run in desktop Chrome. Touch there is emulated.

`node scripts/check-browser.mjs firefox` builds the playground and checks it in the installed Firefox, without a window and with a temporary profile. It needs no packages except those of the project. The input comes from the automation of the browser (WebDriver BiDi), not from the system. Checked on 27 December 2026 in Firefox 162 on macOS:

- dragging by text, a button, a link and a picture; the exact distance; pointer capture; resizing by two handles;
- text is not selected during a drag, and is selected in a field and outside of `dragHandle`; `user-select` of the page comes back;
- the click after a drag does not reach the page, also when the button is released outside the block. It is a `PointerEvent` with `detail` 1 and `pointerId` 0, and its target is the block, not the button inside it;
- Tab, arrows, Shift with arrows, arrows on a handle, Escape after the arrows and in the middle of a drag;
- a drag and a tap with touch from the automation. It says nothing about scrolling and long presses.

`node scripts/check-browser.mjs safari` is made for the same checks, except touch, but **has never got further than opening Safari**: a person must first turn on "Allow remote automation" in Safari, Settings, Developer. Until then it stops with "You must enable 'Allow remote automation'". `safari-preview` does the same in Safari Technology Preview, if no other program is controlling it at that moment. A window opens for the time of the check. The first run may need changes in the script itself.

Nobody has checked yet, and only a person can:

- Safari on an iPhone and Chrome on Android: scrolling, a long press, the area of 44 pixels, a tap on a checkbox and a link inside a block;
- Safari on a computer: pointer capture, the click after a drag, text selection;
- Firefox on Windows, Linux and Android, and Firefox with a real mouse;
- screen readers: VoiceOver, NVDA. NVDA may keep the arrow keys for itself in its reading mode;
- a pen;
- a site with a strict Content Security Policy;
- the file from jsDelivr. The same file from the disk is checked.

When you have checked something, change this list and [docs/accessibility.md](docs/accessibility.md).

## Known limits

- The labels of the handles and the description of the block for screen readers are only in English. There is no prop for a translation.
- On a block smaller than 16 pixels (in the coordinates of the parent) the handles overlap: they do not get smaller than 8 pixels, so that the handles of a block without a size do not disappear.
- With a `v-model` that stores the number later (a debounce) the block jumps back to the old value after every step of a gesture: on the next tick the value of the owner wins. [MIGRATION.md](MIGRATION.md) says to store the value in the handler.
- If an application binds `update:x`, never stores the number, and its `x` is outside the parent, the corrected number is sent again after each gesture that has moved the block along `x`. There is no loop of events, and there is a test.
- The click after a drag is recognized by `detail` greater than zero and by `pointerId` when the click has one. Chrome and Firefox send it so. Safari is not checked: if its `detail` is 0, the click after a drag passes.
- If the block is removed before the owner has answered to an arrow key, Escape or `cancel()`, the end event is sent during the removal and may have a number that the owner has refused. A removed block does not get the answer. The same can happen if code starts a gesture of the pointer in the same tick as the key: the end of the step is sent at once, before the new start.
- With an `auto` side the end event of a release has the last size that was measured. If the text has wrapped in the same frame as the release, `ResizeObserver` has not reported the new size yet. The end events of the keyboard and of `cancel()` measure it again.
- While the finger or the button of a cancelled gesture is still down, a second press on the same block is not taken.
- A corner handle takes 12 pixels inside the block. If a selection of text ends there, Chrome drops it. A padding inside the block helps.
- A touch waits up to 400 ms for its click before the handles of the block that it has selected react. If a finger slides over a checkbox of an unselected block and takes a handle sooner than that, the press goes to the body: the block moves, its size does not change. Not checked on a phone yet.
- `useDragResize()` is not in the file for the `<script>` tag: the global `VueDragResize` is only the component.

## Decisions

Compatibility:

- The names of props, events and old CSS classes do not change. New names are added next to them.
- The branches `master` (1.x) and `vue3` (2.x) are frozen, but stay: some projects install from them.
- `peerDependencies` has the oldest Vue on which all tests pass. `ci.yml` checks it, and `check:pack` checks the types and the build of an application with it.

Values and `v-model`:

- For every side the component remembers the last number that the owner has: received from it or sent to it. A new value is compared with that number and applied at once if it is different: whoever wrote last is right, and nothing is put off until the end of a gesture. So 10 → 20 → 10 brings the block back to 10, and a 10 that comes back while the exact value is 10.4 changes nothing. If the application itself sets 10.4 and then 10, that is a change. Without `v-model` the same number written once more is not: the prop has not changed.
- If both `x` and `update:x` are bound, the owner has the last word after every step: when it has not stored the new number, the block takes the number of the owner, within the limits. Vue's `defineModel()` works in the same way. This is only for `x`, `y`, `w` and `h`: a refused `update:isActive` changes nothing.
- A gesture owns the sides that it changes: `x` and `y` in a drag (one of them with `axis`), all four in a resize. Every movement counts them again from the start of the gesture, so a value from code for such a side lives until the next movement. The other sides are not touched, not sent, and not returned by a cancel. The axis of a drag is chosen at its first movement.
- A number that the owner has refused is not sent again until that side changes, or the block did not need that number for a while. When the refusal makes the limits move another side, that side is sent.
- `minw`, `minh`, `maxw`, `maxh` and the grid limit the user, not the code. `moveTo()` and `resizeTo()` behave as a change of props and do nothing during a gesture.
- A block that was moved because the parent got smaller returns when there is room again. Without it a window that opens with an animation from zero height would flatten its blocks. A cancelled gesture forgets that place: the block stays where it was seen before the gesture. Its end event has told this number, and an application may have saved it, so a later return would show another place than the saved one.
- An `auto` block that was moved because its content got larger does not return when the content gets smaller, only when the limits change. The content may depend on the position, for example a text that shows `x`: 100 is one digit longer than 99, does not fit, and the block would go back and forth for ever.
- New props and `moveTo()` may come in one update with a new text. So with `parentLimitation` an `auto` block is measured after the update, and only then is its place remembered and `update:x` and `update:y` sent, both together. That is later than for a block with a size in pixels, and there is no promise how many ticks later: the owner may answer with another number, and then the content is measured again. Without limits the size does not change the place, and the numbers are sent at once.
- A plain prop that brings back the number we have sent is not a change, but the content is measured after it: the text may show this number.

Gestures:

- A press on a nested block does not change the active state of the outer one.
- `activated` is sent for a block that appears active, `deactivated` is not sent for one that appears inactive.
- A resize starts with the first movement. `dragThreshold` is only for dragging.
- Every arrow key that changes the block is a complete gesture; without a change there are no events. One Escape returns everything done from the keyboard during one visit of the focus, each side to its value before its first change. It sends the same three events, those for resizing if a handle was used, so that an application that saves in `dragstop` learns about the return.
- `pointercancel` ends the gesture where it is. So does a release: it calculates nothing, even if it comes from another point than the last movement.
- The end event of an arrow key, of Escape and of `cancel()` waits until the owner has answered, usually one tick. These change the block and end the gesture at once, and the owner may refuse the new numbers. If the answer makes the limits move another side, the event waits for the second answer too. After a release there is nothing to wait for: the owner has answered the last movement already. A block that is being removed does not wait, and there is no order between the end events of different blocks.
- For an `auto` side this end event measures the content not more than twice: the first time may move the block, and the second one shows what the content has become there. If the second one moves it too, the event has the size from before that move. The limit is on purpose: a text that shows its own place could put off the event for ever. [docs/api.md](docs/api.md) tells about it.
- A key that comes before the end event of the previous one is handled on the next tick, so that its step starts from what the owner has accepted. A person cannot press so fast, only code can. If by then a gesture of the pointer has started, something was cancelled, the focus has moved, `moveTo()` or `resizeTo()` was called, or a plain prop (without `v-model`) has got a new number, the key is dropped. The numbers of the last end event, saved in a plain prop, are not new.
- Everything in `useDragResize.ts` that waits for the next tick goes through `later()`, which checks that the block is still there and that the reason to wait has not gone. Do not call `nextTick()` directly.
- Any listener may cancel the gesture or remove the block. In `useDragResize.ts` whatever still changes the block or sends an event after an `emit` checks this first, with `gesture` or `isRemoved`. An event may still reach an element that was removed a moment ago, so every entry from the page checks `isGone()`.
- `touch-action` is not set on the body of an inactive block with `preventActiveBehavior`: it cannot be dragged.
- The press areas of the handles grow outwards on touch screens. Otherwise a small block could not be grabbed.

Size and package:

- `w="auto"` is `max-content`, limited by the parent. Plain `auto` would squeeze the block near the right edge.
- When only the width of an `auto` block is resized, the height stays `auto`.
- `dist/style.css` is not minified: bundlers do it.

## Tools

- TypeScript stays on 6 until `vue-tsc` works with 7. `dependabot.yml` skips the major version for this reason.
- `overrides` in `package.json` lifts `glob` and `minimatch`, which come with `js-beautify` from `@vue/test-utils`: the versions that it asks for have warnings, and Dependabot cannot update them. Remove it when `npm audit` is clean without it.
- `.gitattributes` keeps the ends of lines the same on Windows: the tests compare the generated files with the text on the disk.
- The actions in the workflows are fixed by the hash of the commit, with the version in a comment. Dependabot updates both. It does not see the version of npm in `release.yml`: that one is changed by hand.
- The type of the component is written by hand (`VueDragResizeComponent` in `src/types.ts`). The generated `DefineComponent` does not fit Vue 3.3 and 3.4, and the component silently becomes `any` there.
- `attw` reports any CSS in `exports`, so `style.css` is excluded in `lint:pkg`. `style.d.ts` lies next to it for TypeScript.
- `publint` suggests `engines.node`. It is left out on purpose: the library runs in browsers.
