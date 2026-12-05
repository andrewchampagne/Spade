/**
 * Suit pips (ARCHITECTURE §13: the demo's `cards/pips.ts` shapes and v1's layouts) as 1-bit pixel masks.
 * The vector shape is rasterised once per size at pixel centres, then mirrored so every pip is exactly
 * symmetric (a lumpy half-pixel pip is the first thing the eye catches at 1×).
 */
import type { Suit } from '../../schema/index.ts';

/** The pips as SVG paths in a 100×100 box centred on (0, 0), y down (the demo's shapes). */
export const PIP_PATH: Readonly<Record<Suit, string>> = {
  H: 'M0 38 C-8 30 -48 6 -48 -17 C-48 -36 -31 -47 -16 -44 C-8 -42 -3 -36 0 -29 C3 -36 8 -42 16 -44 C31 -47 48 -36 48 -17 C48 6 8 30 0 38 Z',
  D: 'M0 -48 C8 -30 22 -14 38 0 C22 14 8 30 0 48 C-8 30 -22 14 -38 0 C-22 -14 -8 -30 0 -48 Z',
  S: 'M0 -48 C9 -32 46 -12 45 11 C44 27 31 35 18 32 C10 30 5 25 3 20 C4 32 9 41 18 48 L-18 48 C-9 41 -4 32 -3 20 C-5 25 -10 30 -18 32 C-31 35 -44 27 -45 11 C-46 -12 -9 -32 0 -48 Z',
  C: 'M0 -46 C11 -46 19 -38 19 -27 C19 -19 15 -13 9 -10 C13 -12 18 -13 22 -12 C33 -11 41 -3 41 8 C41 20 32 28 21 28 C13 28 7 24 4 18 C5 30 10 41 18 48 L-18 48 C-10 41 -5 30 -4 18 C-7 24 -13 28 -21 28 C-32 28 -41 20 -41 8 C-41 -3 -33 -11 -22 -12 C-18 -13 -13 -12 -9 -10 C-15 -13 -19 -19 -19 -27 C-19 -38 -11 -46 0 -46 Z',
};

/** The standard pip layouts (normalised x across, y down; the demo's), as on a real deck. */
export const FACE_PIPS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  2: [[0.5, 0.2], [0.5, 0.8]],
  3: [[0.5, 0.2], [0.5, 0.5], [0.5, 0.8]],
  4: [[0.3, 0.2], [0.7, 0.2], [0.3, 0.8], [0.7, 0.8]],
  5: [[0.3, 0.2], [0.7, 0.2], [0.5, 0.5], [0.3, 0.8], [0.7, 0.8]],
  6: [[0.3, 0.2], [0.7, 0.2], [0.3, 0.5], [0.7, 0.5], [0.3, 0.8], [0.7, 0.8]],
  7: [[0.3, 0.2], [0.7, 0.2], [0.5, 0.35], [0.3, 0.5], [0.7, 0.5], [0.3, 0.8], [0.7, 0.8]],
  8: [[0.3, 0.2], [0.7, 0.2], [0.5, 0.35], [0.3, 0.5], [0.7, 0.5], [0.5, 0.65], [0.3, 0.8], [0.7, 0.8]],
  9: [[0.3, 0.2], [0.7, 0.2], [0.3, 0.4], [0.7, 0.4], [0.5, 0.5], [0.3, 0.6], [0.7, 0.6], [0.3, 0.8], [0.7, 0.8]],
  10: [[0.3, 0.2], [0.7, 0.2], [0.5, 0.3], [0.3, 0.4], [0.7, 0.4], [0.3, 0.6], [0.7, 0.6], [0.5, 0.7], [0.3, 0.8], [0.7, 0.8]],
};

/** A 1-bit mask: rows of booleans, `w` × `h`. */
export interface PipMask {
  readonly w: number;
  readonly h: number;
  readonly on: readonly boolean[];
}

const cache = new Map<string, PipMask>();

/** Point-in-polygon (even–odd) for the flattened pip outline. */
function inside(poly: readonly (readonly [number, number])[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Flattens an absolute M/L/C/Z path into one polygon (the pips are single outlines). */
function flatten(d: string): [number, number][] {
  const out: [number, number][] = [];
  let pen: [number, number] = [0, 0];
  for (const cmd of d.match(/[MLCZ][^MLCZ]*/g) ?? []) {
    const n = cmd.slice(1).trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (cmd[0] === 'M' || cmd[0] === 'L') {
      pen = [n[0]!, n[1]!];
      out.push(pen);
    } else if (cmd[0] === 'C') {
      const [x1, y1, x2, y2, x3, y3] = n as [number, number, number, number, number, number];
      for (let i = 1; i <= 16; i++) {
        const t = i / 16;
        const u = 1 - t;
        out.push([
          u * u * u * pen[0] + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
          u * u * u * pen[1] + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
        ]);
      }
      pen = [x3, y3];
    }
  }
  return out;
}

/**
 * The pip of `suit`, `size` px tall (and as wide as its shape), sampled at pixel centres and mirrored left → right.
 * Widths are odd so the pip has a centre column.
 */
export function pipMask(suit: Suit, size: number): PipMask {
  const key = `${suit}${size}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const poly = flatten(PIP_PATH[suit]);
  const s = size / 96;
  let w = Math.round(96 * s);
  if (w % 2 === 0) w += 1;
  const h = size;
  const on: boolean[] = new Array<boolean>(w * h).fill(false);
  const cx = (w - 1) / 2;
  const half = Math.ceil(w / 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < half; x++) {
      const px = (x - cx) / s;
      const py = (y + 0.5 - h / 2) / s;
      const v = inside(poly, px, py);
      on[y * w + x] = v;
      on[y * w + (w - 1 - x)] = v;
    }
  }
  const m = { w, h, on };
  cache.set(key, m);
  return m;
}
