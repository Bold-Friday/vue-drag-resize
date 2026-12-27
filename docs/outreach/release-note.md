Draft. Not sent.

Send it after `latest` has moved to 3.x: the install command below is written for that day.

# vue-drag-resize 3.0

vue-drag-resize is a Vue component for blocks that the user drags and resizes. Version 3.0 is for Vue 3.3 and newer. The last releases before it were in 2021.

What was wrong and is fixed:

- Changing `x`, `y`, `w` and `h` from code works, one by one and all at once. Saving the position in `dragstop` no longer leads to an endless loop.
- Inputs, buttons and links inside the block work, on touch screens too.
- `dragHandle` and `dragCancel` work in Vue 3.
- A click is not taken for a drag.
- The limits follow the size of the parent.
- The package can be imported on a server.

What is new: `v-model` for the position and size, control from the keyboard, announcements for screen readers, `maxw` and `maxh`, the events `dragstart` and `resizestart`, TypeScript types.

What is the same: the names of the props, events and CSS classes. In most projects the move is a new version number:

```bash
npm i vue-drag-resize
```

What behaves differently is in the migration guide: https://github.com/Bold-Friday/vue-drag-resize/blob/main/MIGRATION.md

Projects on Vue 2 stay on 1.5.4: `npm i vue-drag-resize@vue2`.

The labels of the handles for screen readers are only in English so far. There is no rotation.

Thanks to everybody who wrote issues and pull requests during these years. The authors of the ideas that went into 3.0 are named in the changelog.

Demo: https://bold-friday.github.io/vue-drag-resize/
Code: https://github.com/Bold-Friday/vue-drag-resize
