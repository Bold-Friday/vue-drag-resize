# Changelog

## 3.0.0 (not released yet)

The same component, written again in TypeScript for Vue 3. The names of the props and events are the same as in 1.x and 2.x. The argument of `clicked` is now a `PointerEvent`; `dragHandle` and `dragCancel` are `undefined` by default, not `null`. See [MIGRATION.md](MIGRATION.md) for every difference that you may notice.

Works with Vue 3.3 or newer, below 4. No dependencies except Vue.

### Fixed

- `x`, `y`, `w` and `h` can be changed from code, one by one or all at once. The block no longer imitates a mouse press for that: it does not become active and sends no `clicked`, `dragging` or `resizing` events. (#23, #125, #128, #139, #143, #149, #152, #166, #179, #182, #183, #187)
- No more endless loops of events when the position is saved in `dragstop` or `resizestop`. (#136, #153, #158, #159)
- Fields inside the block take focus and text. Links, buttons and checkboxes work, on touch screens too. Text can be selected with `dragHandle` or `dragCancel`. (#14, #24, #51, #67, #71, #73, #106, #108, #109, #160, #174)
- A click is not a drag: `dragging` and `dragstop` are sent only after the pointer has moved by 3 pixels, and after a real drag the button under the pointer is not clicked. (#45, #83, #84, #185)
- `dragHandle` and `dragCancel` work in Vue 3, with nested elements and with elements added later. (#43, #120)
- The limits follow the size of the parent. `parentLimitation` can be switched at any time, even during a drag, and sends no extra `dragging` or `resizing`. (#2, #18, #68, #91)
- `deactivated` is sent when another block is pressed. The handles are visible only when they work. An inactive block does not hide the handles of an active block inside it. (#31, #50, #77, #81)
- A block that is smaller than `minw` or `minh` does not jump when it is resized. With `aspectRatio` the edge handles are not limited by the parent unless `parentLimitation` is on. The vertical position of the handles follows `parentScaleY`. (#61, #123)
- `w="auto"` and `h="auto"` follow the size of the content, stay inside the parent with `parentLimitation`, and such a block can be resized. (#41, #97, #115, #116, #126)
- Can be imported and rendered on a server without `window`. (#121, #124)
- Works from a `<script>` tag and with `require()`. (#94, #150)

### Added

- `v-model:x`, `v-model:y`, `v-model:w`, `v-model:h`, `v-model:isActive`. For `x`, `y`, `w` and `h` the value of your application wins after every step of a gesture. (#36, #49, #98, #99, #164)
- Keyboard control: arrows move the focused block, arrows on a focused handle resize it, Shift makes the step 10 times longer, one Escape returns everything that was changed from the keyboard since the block got focus. Prop `keyboard`. (#105, #191)
- Labels for screen readers, and a hidden text with the new position and size after a change from the keyboard. Not checked with a real screen reader yet. Props `ariaLabel` and `ariaValueText`.
- Events `dragstart` and `resizestart`. The second argument of every gesture event is the browser event, except in the end event after `cancel()`. (#11, #189)
- Props `maxw`, `maxh` (#169) and `dragThreshold`.
- Methods `moveTo(x, y)`, `resizeTo(w, h)` and `cancel()`.
- One code path for mouse, touch and pen. The handles react to a press in an area of 24 pixels, 44 for fingers. On a small block the areas and large handles are reduced, so that they cover each other less.
- TypeScript types with a description and an example for every prop and event.
- CSS variables `--vdr-handle-size`, `--vdr-handle-bg`, `--vdr-handle-border`, `--vdr-outline` and classes `vdr--active`, `vdr--dragging`, `vdr--resizing`, `vdr-content`, `vdr-handle`, `vdr-handle-tl` and so on. The old classes stay.
- `vue-drag-resize/style.css` for server rendering and for pages with a strict Content Security Policy.
- `useDragResize()`: the same behavior for your own markup. Experimental.

### Thanks

The code of this version is new, but these ideas came from pull requests:

- donaldma (#130, #131): do not prevent the default action on a press
- kybetter (#145): the browser event as an argument
- mxue12138 (#146): exact positions without losses from rounding, now kept inside the component
- hinet (#117, #118, #119): the `auto` size
- huynl-96 (#129): changing the position from code with `dragHandle`
- HenryKovalevsky (#33): the outline must not cover the content
- Niubility-SunLight (#133): the right size of the parent

And thanks to the authors of the features that have been here since earlier versions: SNY7 (#10), mediavrog (#21), JulianSchoenbaechler (#27), tpraxl (#40), lu40 (#46), MEGApixel23 (#47, #72), 52admln (#54), casabian (#55), fyxbl (#70).
