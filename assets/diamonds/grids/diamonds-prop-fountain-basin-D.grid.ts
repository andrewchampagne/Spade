/**
 * ♦ prop `fountain-basin-D` (48×32, actor; docs/BIOME_KIT.md §7, DESIGN_BIBLE §10): the Ace sanctum's fountain, a
 * basin shaped like the ♦ pip. A crimson-stone lozenge with a herald-gold rim (lit where it faces up), its mouth cut
 * flat and brimming with rose-gold water that glows from within; the lozenge's lower point rests on a short pedestal
 * and a stone plinth. `idle` 4 frames (the surface shimmer travels, sparkles blink, the glow breathes), `drained` 1
 * (after the gulp: the pool dark, a damp line left), each with its `*Glow` (the water, the sparkles, the rim's lit
 * edge). Bottom-aligned, centred on the fountain cell. Drawn new. `DIAMONDS` + the universal glint.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const W = 48;
const H = 32;
const CX = 24;
const r = DIAMONDS.ramps;
const palette = ['#000000', r['shadow']![0]!, r['shadow']![1]!, ...r['foliage']!, ...r['heraldGold']!, ...r['roseGold']!, r['torch']![0]!, UNIVERSAL.ramps['glint']![0]!];
/** 1 2 shadow · 3–6 foliage (crimson stone) · 7 8 herald gold · 9 10 11 rose-gold · 12 torch · 13 glint. */
const [O, D1, C0, C1, C2, C3, G0, G1, R0, R1, R2, T, GL] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const EMISSIVE = new Set([R0, R1, R2, T, GL]);

/** The waterline: the lozenge's mouth is cut flat here. */
const MOUTH = 7;
/** The pool's lowest row (the water fills the lozenge's top down to here). */
const POOL = 11;
/** The vessel: a lozenge centred (24, 15), half-width 20, half-height 12, its top cut at the mouth. */
const vessel = (x: number, y: number): boolean => y >= MOUTH && Math.abs(x + 0.5 - CX) / 20 + Math.abs(y + 0.5 - 15) / 12 <= 1;
const stem = (x: number, y: number): boolean => y >= 26 && y <= 28 && Math.abs(x + 0.5 - CX) <= 2 + (y - 26) * 1.5;
const plinth = (x: number, y: number): boolean => y >= 29 && Math.abs(x + 0.5 - CX) <= 12 - (y === 29 ? 1 : 0);
const ring = (x: number, y: number): number => {
  for (let d = 1; d <= 2; d++)
    for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (Math.abs(dx) + Math.abs(dy) <= d && !vessel(x + dx, y + dy)) return d;
  return 3;
};
const SPARKS: readonly [number, number][] = [[18, 8], [29, 9], [23, 10], [33, 8], [14, 9], [26, 8]];

function paint(f: number, full: boolean): Pix {
  const p = new Pix(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (vessel(x, y)) {
        const d = ring(x, y);
        if (d === 1) p.p(x, y, !vessel(x, y - 1) ? G1 : !vessel(x, y + 1) ? C0 : G0);
        else if (y <= POOL && full) {
          // The water: a bright surface line that travels, a glowing body that breathes.
          const wave = (x + f * 3) % 8 < 3;
          p.p(x, y, y === MOUTH + 1 ? (wave ? R1 : R2) : y === POOL ? R0 : (x + y + f) % 7 === 0 ? R2 : R0);
        } else if (y <= POOL) p.p(x, y, y === POOL ? C1 : D1);
        else if (d === 2) p.p(x, y, C1);
        else {
          // The crimson stone, a lozenge carved on its face.
          const lz = Math.abs(x + 0.5 - CX) / 6 + Math.abs(y + 0.5 - 18) / 4;
          p.p(x, y, lz <= 1 && lz > 0.6 ? C3 : lz <= 0.6 ? G0 : y > 20 ? C0 : C2);
        }
      } else if (stem(x, y)) p.p(x, y, Math.abs(x + 0.5 - CX) < 1 ? C2 : C0);
      else if (plinth(x, y)) p.p(x, y, y === 29 ? C1 : D1);
    }
  p.outline(O);
  if (full)
    SPARKS.forEach(([sx, sy], i) => {
      if ((i + f) % 4 === 0) p.p(sx, sy, GL);
    });
  // A torch-warm glint on the rim's shoulders.
  if (full && f % 2 === 0) p.p(CX - 12, 10, T).p(CX + 12, 10, T);
  return p;
}

const idle = [0, 1, 2, 3].map((f) => paint(f, true));
const drained = [paint(0, false)];
const rows = (ps: Pix[]): string[][] => ps.map((q) => q.rows());
const glow = (ps: Pix[]): string[][] => ps.map((q) => q.only(EMISSIVE).rows());

const sheet: GridSheet = {
  id: 'diamonds-prop-fountain-basin-D',
  palette,
  frameW: W,
  frameH: H,
  clips: { idle: rows(idle), idleGlow: glow(idle), drained: rows(drained), drainedGlow: glow(drained) },
};

export default sheet;
