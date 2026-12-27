import type { Axis, Handle } from 'vue-drag-resize';

export type BlockId = 'headline' | 'date' | 'graphic' | 'guests';

/** Everything the panel can change. The names are the names of the props. */
export interface Settings {
  x: number;
  y: number;
  w: number;
  h: number;
  isDraggable: boolean;
  isResizable: boolean;
  parentLimitation: boolean;
  snapToGrid: boolean;
  aspectRatio: boolean;
  gridX: number;
  gridY: number;
  axis: Axis;
  sticks: Handle[];
  minw: number;
  minh: number;
  maxw?: number;
  maxh?: number;
  dragHandle?: string;
}

export interface Block extends Settings {
  id: BlockId;
  label: string;
}

/** What people read instead of the short names of the handles. */
export const HANDLE_NAMES: Record<Handle, string> = {
  tl: 'top left',
  tm: 'top',
  tr: 'top right',
  mr: 'right',
  br: 'bottom right',
  bm: 'bottom',
  bl: 'bottom left',
  ml: 'left',
};

/** Default values of the library: a prop equal to its default does not get into the code. */
export const DEFAULTS = {
  isDraggable: true,
  isResizable: true,
  parentLimitation: false,
  snapToGrid: false,
  aspectRatio: false,
  gridX: 50,
  gridY: 50,
  axis: 'both',
  sticks: ['tl', 'tm', 'tr', 'mr', 'br', 'bm', 'bl', 'ml'] as Handle[],
  minw: 50,
  minh: 50,
  maxw: undefined,
  maxh: undefined,
  dragHandle: undefined,
} as const;

const STEP = 20;
const down = (value: number) => Math.floor(value / STEP) * STEP;

/** Places the blocks on a sheet of the given size. All the numbers are on the 20-pixel grid. */
export function createBlocks(width: number, height: number): Block[] {
  const block = (id: BlockId, label: string, own: Partial<Settings> & Pick<Settings, 'x' | 'y' | 'w' | 'h'>): Block => ({
    ...DEFAULTS,
    sticks: [...DEFAULTS.sticks],
    ...own,
    id,
    label,
  });
  const narrow = width < 560;
  const edge = narrow || height < 600 ? 20 : 40;
  const headline = { h: narrow ? 120 : down(height * 0.36), w: narrow ? down(width) - edge : down(width * 0.66) };
  const dateY = edge + headline.h + 20;
  const disc = down(narrow ? 160 : Math.min(width * 0.46, height * 0.6));
  const guests = { w: narrow ? 260 : 300, h: narrow ? 100 : 120 };
  const guestsY = down(height - edge - guests.h);
  return [
    block('headline', 'Headline', { x: edge, y: edge, ...headline, minw: 160, minh: 80 }),
    block('date', 'Date', {
      x: edge,
      y: dateY,
      w: narrow ? 240 : 320,
      h: narrow ? 80 : down(height * 0.16),
      snapToGrid: true,
      gridX: STEP,
      gridY: STEP,
      parentLimitation: true,
      minw: 160,
      minh: 60,
    }),
    block('graphic', 'Graphic', {
      x: down(width - edge - disc),
      y: narrow ? guestsY - disc : down(height - edge - disc),
      w: disc,
      h: disc,
      aspectRatio: true,
    }),
    block('guests', 'Guest list', { x: edge, y: guestsY, ...guests, dragHandle: '.bar', minw: 240, minh: 80 }),
  ];
}
