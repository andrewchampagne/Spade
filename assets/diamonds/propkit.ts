/**
 * The kit behind the Weald's prop sheets (`grids/diamonds-prop-weald-*.grid.ts`, P3-DI-T12; BIOME_KIT §3, DESIGN_BIBLE
 * §12.4 "campfires, weapon racks, banners, fallen knights" plus the stream's own): the `DIAMONDS` palette with one
 * letter per colour, upper case for the same colour lit (it is drawn again in `idleGlow`, the emissive overlay above
 * the darkness), a line helper, mirroring for the heraldic pieces, and the sheet builder (clip `idle`, + `idleGlow`
 * when anything glows; frame = the prop's size). Deterministic.
 *
 * Letters: o p q shadow · a b c d foliage (maroon to crimson) · k l m n bark · e f g rose-gold (gold, cream, pink) ·
 * s t u v w steel · x y azure · h j herald gold · z torch. Lit: D E F G J Y Z.
 */
import { DIAMONDS } from '../../src/content/palettes.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import { Pix } from '../core/gridkit.ts';

const r = DIAMONDS.ramps;
const ramp = (id: string): readonly string[] => r[id]!;
const LETTERS: readonly (readonly [string, string])[] = [
  ...'opq'.split('').map((l, i) => [l, ramp('shadow')[i]!] as const),
  ...'abcd'.split('').map((l, i) => [l, ramp('foliage')[i]!] as const),
  ...'klmn'.split('').map((l, i) => [l, ramp('bark')[i]!] as const),
  ...'efg'.split('').map((l, i) => [l, ramp('roseGold')[i]!] as const),
  ...'stuvw'.split('').map((l, i) => [l, ramp('steel')[i]!] as const),
  ...'xy'.split('').map((l, i) => [l, ramp('azure')[i]!] as const),
  ...'hj'.split('').map((l, i) => [l, ramp('heraldGold')[i]!] as const),
  ['z', ramp('torch')[0]!],
];
const LIT = 'defgjyz';
const colour = new Map(LETTERS);

/** Index 0 transparent, the 24 colours, then the 7 lit copies (the colour budget counts each colour once). */
export const PALETTE: readonly string[] = ['#000000', ...LETTERS.map(([, c]) => c), ...[...LIT].map((l) => colour.get(l)!)];
export const KEY: Readonly<Record<string, number>> = Object.fromEntries([
  ...LETTERS.map(([l], i) => [l, i + 1] as const),
  ...[...LIT].map((l, i) => [l.toUpperCase(), LETTERS.length + 1 + i] as const),
]);
/** The lit indices: what `idleGlow` keeps. */
export const EMISSIVE: ReadonlySet<number> = new Set([...LIT].map((_, i) => LETTERS.length + 1 + i));
export const OUTLINE = KEY['o']!;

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

/** Cloth in the wind: rows below `top` slide sideways, the lower the further, up to `dx` px at `bottom`. */
export function sway(src: Pix, top: number, bottom: number, dx: number): Pix {
  const o = new Pix(src.w, src.h);
  for (let y = 0; y < src.h; y++) {
    const s = y <= top ? 0 : Math.round((dx * Math.min(y - top, bottom - top)) / (bottom - top));
    for (let x = 0; x < src.w; x++) if (src.get(x, y)) o.p(x + s, y, src.get(x, y));
  }
  return o;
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
