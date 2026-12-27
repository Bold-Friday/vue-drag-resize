/**
 * Graphics in the studio's "noise" manner: right angles, one colour, everything on one grid.
 * Drawn by code from a fixed seed, so the picture is the same on every visit.
 */

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const bar = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;

/** A disc cut into slices that slid sideways. SVG path for `viewBox="0 0 100 100"`. */
export function slicedDisc(seed = 9): string {
  const size = 100;
  const rnd = random(seed);
  const int = (from: number, to: number) => from + Math.floor(rnd() * (to - from + 1));
  const cells = Array.from({ length: size }, () => new Uint8Array(size));
  const fill = (x: number, y: number, w: number, h: number, value: 0 | 1) => {
    for (let row = Math.max(0, y); row < Math.min(size, y + h); row++) cells[row].fill(value, Math.max(0, x), x + w);
  };

  // Slices: some stay, some slide.
  for (let y = 0; y < size; ) {
    const height = rnd() < 0.5 ? int(1, 3) : int(4, 13);
    const shift = rnd() < 0.42 ? 0 : int(-13, 13);
    for (let row = y; row < Math.min(size, y + height); row++) {
      const half = Math.sqrt(Math.max(0, 37 ** 2 - (row + 0.5 - 45) ** 2));
      if (half > 0) fill(Math.round(50 - half + shift), row, Math.round(half * 2), 1, 1);
    }
    y += height;
  }
  // Blocks of the background over the figure, and of the figure over the background.
  for (let i = 0; i < 16; i++) fill(int(14, 74), int(12, 76), int(3, 16), int(1, 4), 0);
  for (let i = 0; i < 20; i++) fill(int(0, 88), int(4, 86), int(2, 13), int(1, 4), 1);
  // Needles along the bottom edge.
  for (let x = 4; x < 96; x += int(1, 4)) {
    const height = Math.ceil(rnd() ** 3 * 24);
    fill(x, size - height, int(1, 2), height, 1);
  }
  // Dotted lines inside the blocks.
  for (let i = 0; i < 4; i++) {
    const [x, y, n] = [int(20, 62), int(20, 70), int(4, 9)];
    fill(x - 1, y - 1, n * 2 + 1, 3, 1);
    for (let k = 0; k < n; k++) fill(x + k * 2, y, 1, 1, 0);
  }

  let path = '';
  cells.forEach((row, y) => {
    for (let x = 0; x < size; x++) {
      if (!row[x]) continue;
      const from = x;
      while (x < size && row[x]) x++;
      path += bar(from, y, x - from, 1);
    }
  });
  return path;
}

/** The sound line: a thin axis with packs of bars, silence between them. For `viewBox="0 0 1200 80"`. */
export function soundLine(seed = 4): string {
  const rnd = random(seed);
  let path = bar(0, 40, 1200, 1);
  for (const [from, to, loudness] of [
    [150, 230, 0.35],
    [560, 880, 1],
    [1010, 1050, 0.25],
  ]) {
    for (let x = from; x < to; x += 2 + rnd() * 9) {
      const height = Math.ceil(rnd() ** 2 * 39 * loudness) + 1;
      path += bar(Math.round(x), rnd() < 0.5 ? 40 - height : 41, Math.ceil(rnd() * 5), height);
    }
  }
  return path;
}
