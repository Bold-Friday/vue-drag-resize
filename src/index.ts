import component from './VueDragResize.vue';
import type { VueDragResizeComponent } from './types';

/**
 * Draggable and resizable block. Put it into a parent with `position: relative` and a size of its own.
 *
 * @example
 * <VueDragResize v-model:x="x" v-model:y="y" v-model:w="w" v-model:h="h" :parentLimitation="true">Text</VueDragResize>
 */
const VueDragResize = component as unknown as VueDragResizeComponent;

export default VueDragResize;
export { VueDragResize };
export { useDragResize } from './useDragResize';
export type { DragResizeEmit, UseDragResizeOptions, UseDragResizeReturn } from './useDragResize';
export type {
  Axis,
  DragResizeEmits,
  DragResizeMethods,
  DragResizeProps,
  DragResizeRect,
  GestureEvent,
  Handle,
  Size,
  VueDragResizeComponent,
} from './types';
