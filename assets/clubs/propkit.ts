/**
 * Shared paint kit for the ♣ prop sheets (`assets/clubs/grids/clubs-prop-*.grid.ts`, the `PropDef`s in
 * `src/content/clubs/props.ts`). One sheet per prop, frame = the prop's size, clip `idle` (1 frame, or a loop for
 * background life) and `idleGlow` (the emissive pixels, for an overlay above the darkness). Standing art is
 * bottom-aligned (feet on the last row); hanging art is top-aligned. Deterministic, `CLUBS` + glint only.
 */
import { CLUBS, UNIVERSAL } from '../../src/content/palettes.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import { Pix } from '../core/gridkit.ts';

const r = CLUBS.ramps;
const v = r['void']!;
const st = r['stone']!;
export const PALETTE = ['#000000', v[0]!, v[2]!, st[1]!, st[2]!, st[3]!, ...r['root']!, ...r['moss']!, ...r['biolume']!, ...r['crystal']!, ...r['amber']!, UNIVERSAL.ramps['glint']![0]!];
/** o i void · u v w stone · a b c root · m n p q moss · s t biolume · x y z crystal · d e f g amber · h glint. */
export const K: Readonly<Record<string, number>> = { o: 1, i: 2, u: 3, v: 4, w: 5, a: 6, b: 7, c: 8, m: 9, n: 10, p: 11, q: 12, s: 13, t: 14, x: 15, y: 16, z: 17, d: 18, e: 19, f: 20, g: 21, h: 22 };
/** Biolume, hot amber and the glint glow; crystal sheets add `z`. */
export const EMISSIVE: ReadonlySet<number> = new Set([K['s']!, K['t']!, K['f']!, K['g']!, K['h']!]);

const n = (s: string): number => s.split('\n').filter((l) => l.trim().length).length;
/** Letter art in a `w`×`h` frame, bottom-aligned (or top-aligned when hanging). */
export const art = (w: number, h: number, s: string, top = false): Pix => new Pix(w, h).art(0, top ? 0 : h - n(s), s, K);

/** A glowcap: a pale stem, a teal cap with cyan spots, its gill row lit. Base row `base` (exclusive). */
export function mushroom(p: Pix, cx: number, base: number, stem: number, rad: number, spots: readonly number[] = []): Pix {
  for (let y = base - stem; y < base; y++) p.p(cx - 1, y, K['v']!).p(cx, y, K['w']!);
  p.p(cx - 2, base - 1, K['v']!).p(cx + 1, base - 1, K['v']!);
  const capH = Math.max(2, Math.round(rad * 0.8));
  const under = base - stem - 1;
  for (let dy = 0; dy < capH; dy++) {
    const half = Math.max(1, Math.round(rad * Math.sqrt(1 - (dy / capH) ** 2)));
    for (let x = cx - half; x < cx + half; x++) p.p(x, under - dy, dy === 0 ? K['s']! : dy < capH / 2 ? K['p']! : K['q']!);
  }
  for (const dx of spots) p.p(cx + dx, under - Math.max(1, capH - 2), K['t']!);
  return p;
}

/** A crystal shard: full width for its lower half, tapering to a 1-px tip; dark left face, a lit spine, mid right face. */
export function crystal(p: Pix, cx: number, base: number, h: number, w: number): Pix {
  for (let i = 0; i < h; i++) {
    const half = Math.max(0, Math.round((w / 2) * Math.min(1, (h - i) / (h * 0.55))));
    for (let x = cx - half; x <= cx + half; x++) p.p(x, base - 1 - i, x < cx ? K['x']! : x === cx ? K['z']! : K['y']!);
  }
  return p;
}

const rowsOf = (ps: readonly Pix[]): string[][] => ps.map((p) => p.rows());

/** The sheet for one prop: `idle` (+ `idleGlow` when anything glows). */
export function propSheet(id: string, frames: readonly Pix[], emissive: ReadonlySet<number> = EMISSIVE): GridSheet {
  const glow = frames.map((f) => f.only(emissive));
  const lit = glow.some((g) => g.px.some((c) => c > 0));
  return { id, palette: PALETTE, frameW: frames[0]!.w, frameH: frames[0]!.h, clips: lit ? { idle: rowsOf(frames), idleGlow: rowsOf(glow) } : { idle: rowsOf(frames) } };
}
