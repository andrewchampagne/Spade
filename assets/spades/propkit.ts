/**
 * The kit behind the Firmament's prop sheets (`grids/spades-prop-firmament-*.grid.ts`, P3-SP-T22b; BIOME_KIT §3,
 * DESIGN_BIBLE §12.3, texture plan row 13 in progress/P3-SPADES.md): the `SPADES` palette with one letter per colour,
 * upper case for the same colour lit (drawn again in `idleGlow`, the emissive overlay above the darkness), a line
 * helper, mirroring for the symmetric pieces, a sway for the bells, and the sheet builder (clip `idle`, + `idleGlow`
 * when anything glows; frame = the prop's size). Copied from ♦'s propkit (never imported). Deterministic.
 *
 * Letters: o p q shadow (o the outline) · a b c d w cloud (lavender grey to white) · e f g pearl (old gold, gold,
 * cream) · h i j k ink · u v violet · r s crimson · m n bronze · x y z sky · t the universal glint. Lit: F G T U V S.
 * The ♠ look: pearl stone is cream lit faces (`g`) over lavender-grey shade (`b`, `a`) and violet deep shade (`q`, `p`),
 * gilt trim (`f`, `e`), bronze bells (`n`, `m`); ink only in windows and the ♠ (the foes stay the darkest things).
 */
import { SPADES, UNIVERSAL } from '../../src/content/palettes.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import { Pix } from '../core/gridkit.ts';

const r = SPADES.ramps;
const ramp = (id: string): readonly string[] => r[id]!;
const LETTERS: readonly (readonly [string, string])[] = [
  ...'opq'.split('').map((l, i) => [l, ramp('shadow')[i]!] as const),
  ...'abcdw'.split('').map((l, i) => [l, ramp('cloud')[i]!] as const),
  ...'efg'.split('').map((l, i) => [l, ramp('pearl')[i]!] as const),
  ...'hijk'.split('').map((l, i) => [l, ramp('ink')[i]!] as const),
  ...'uv'.split('').map((l, i) => [l, ramp('violet')[i]!] as const),
  ...'rs'.split('').map((l, i) => [l, ramp('crimson')[i]!] as const),
  ...'mn'.split('').map((l, i) => [l, ramp('bronze')[i]!] as const),
  ...'xyz'.split('').map((l, i) => [l, ramp('sky')[i]!] as const),
  ['t', UNIVERSAL.ramps['glint']![0]!],
];
const LIT = 'fgtuvs';
const colour = new Map(LETTERS);

/** Index 0 transparent, the 25 colours, then the 6 lit copies (the colour budget counts each colour once). */
export const PALETTE: readonly string[] = ['#000000', ...LETTERS.map(([, c]) => c), ...[...LIT].map((l) => colour.get(l)!)];
export const KEY: Readonly<Record<string, number>> = Object.fromEntries([
  ...LETTERS.map(([l], i) => [l, i + 1] as const),
  ...[...LIT].map((l, i) => [l.toUpperCase(), LETTERS.length + 1 + i] as const),
]);
/** The lit indices: what `idleGlow` keeps. */
export const EMISSIVE: ReadonlySet<number> = new Set([...LIT].map((_, i) => LETTERS.length + 1 + i));
export const OUTLINE = KEY['o']!;
/** A letter's palette index. */
export const K = (c: string): number => KEY[c]!;

/** Letter art at (x, y) ('.' leaves a pixel as it is). */
export function art(p: Pix, x: number, y: number, s: string): Pix {
  return p.art(x, y, s, KEY);
}

/** A 1-px line (Bresenham) in letter `c`. */
export function line(p: Pix, x0: number, y0: number, x1: number, y1: number, c: string): Pix {
  const k = KEY[c]!;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (let x = x0, y = y0; ; ) {
    p.p(x, y, k);
    if (x === x1 && y === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) {
      e += dy;
      x += sx;
    }
    if (e2 <= dx) {
      e += dx;
      y += sy;
    }
  }
  return p;
}

/** Mirrors each row of half-drawn art onto its right; `odd` shares the last column (an odd width). */
export function mirror(s: string, odd = false): string {
  return s
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length)
    .map((l) => l + [...(odd ? l.slice(0, -1) : l)].reverse().join(''))
    .join('\n');
}

/** Draws `src`'s opaque pixels over `dst`, shifted by (dx, dy). */
export function over(dst: Pix, src: Pix, dx = 0, dy = 0): Pix {
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) if (src.get(x, y)) dst.p(x + dx, y + dy, src.get(x, y));
  return dst;
}

/** A swing: rows below `top` slide sideways, the lower the further, up to `dx` px at `bottom` (a bell on its chain). */
export function sway(src: Pix, top: number, bottom: number, dx: number): Pix {
  const o = new Pix(src.w, src.h);
  for (let y = 0; y < src.h; y++) {
    const s = y <= top ? 0 : Math.round((dx * Math.min(y - top, bottom - top)) / (bottom - top));
    for (let x = 0; x < src.w; x++) if (src.get(x, y)) o.p(x + s, y, src.get(x, y));
  }
  return o;
}

/** A point test: is (x, y) inside the shape? */
export type Inside = (x: number, y: number) => boolean;

/** A filled polygon (pixel centres, even-odd) as a point test. */
export function polygon(pts: readonly (readonly [number, number])[]): Inside {
  return (x, y) => {
    const px = x + 0.5;
    const py = y + 0.5;
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]!;
      const [xj, yj] = pts[j]!;
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
}

/** An ellipse centred (cx, cy), radii rx × ry, as a point test. */
export function ellipse(cx: number, cy: number, rx: number, ry = rx): Inside {
  return (x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
}

/** Fills every pixel of the frame inside `shape` with letter `c`. */
export function fill(p: Pix, shape: Inside, c: string): Pix {
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (shape(x, y)) p.p(x, y, KEY[c]!);
  return p;
}

/**
 * Fills `shape` as turned stone lit from the left: along each row's run the letters of `tones` from left (lit) to
 * right (shade), evenly; `top` (if given) on pixels with nothing of the shape above them (a lit upper face).
 */
export function turned(p: Pix, shape: Inside, tones: string, top?: string): Pix {
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      if (!shape(x, y)) continue;
      let x0 = x;
      let x1 = x;
      while (shape(x0 - 1, y) && x0 > -64) x0--;
      while (shape(x1 + 1, y) && x1 < p.w + 64) x1++;
      const t = x1 === x0 ? 0 : (x - x0) / (x1 - x0 + 1);
      const c = top && !shape(x, y - 1) ? top : tones[Math.min(tones.length - 1, Math.floor(t * tones.length))]!;
      p.p(x, y, KEY[c]!);
    }
  return p;
}

/** A prop sheet: `idle` (the frames, looping when more than one) and `idleGlow` (their lit pixels) if any glow. */
export function propSheet(id: string, w: number, h: number, frames: readonly Pix[]): GridSheet {
  for (const f of frames) if (f.w !== w || f.h !== h) throw new Error(`${id}: a ${f.w}×${f.h} frame (needs ${w}×${h})`);
  const glow = frames.map((f) => f.only(EMISSIVE));
  const lit = glow.some((g) => g.px.some((c) => c > 0));
  return {
    id,
    palette: PALETTE,
    frameW: w,
    frameH: h,
    clips: { idle: frames.map((f) => f.rows()), ...(lit ? { idleGlow: glow.map((g) => g.rows()) } : {}) },
  };
}

export { Pix };
