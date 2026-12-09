/**
 * ♠ prop `fountain-basin-S` (48×32, actor; docs/BIOME_KIT.md §7, DESIGN_BIBLE §10; texture plan row 14): the Ace
 * sanctum's fountain, a basin shaped like the ♠ pip in pearl stone: the whole pip, its point rising behind an oval
 * pool sunk in its breast (a gilt lip round it), its two lobes swelling below, a gilt rim (cream where it faces up)
 * round it all; it sits in a stepped pearl dais with a gilt band (which also hides the framework's fountain
 * placeholder behind the basin). The pool is BAZAAR's ♠
 * light-water (pale sky, white crests: `SANCTUM_INK.S.water`). `idle` 4 (the crests travel, sparkles blink, a glint
 * walks the gilt edges) while full, `drained` 1 after the gulp (the pool dark grey-violet, a damp line left), each
 * with its `*Glow` (the water, the crests, the glints). Bottom-aligned, centred on the fountain cell. Drawn new.
 * `SPADES` + the universal glint.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const W = 48;
const H = 32;
const CX = 24;
const r = SPADES.ramps;
const palette = ['#000000', ...r['shadow']!, ...r['cloud']!, ...r['pearl']!, ...r['sky']!, UNIVERSAL.ramps['glint']![0]!, r['cloud']![4]!];
/** 1–3 shadow · 4–8 cloud (pearl stone) · 9–11 pearl (gilt) · 12–14 sky (water) · 15 glint · 16 the lit crest. */
const [O, P1, P2, A, B, C, D, , E, F, G, X, Y, Z, T, CREST] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const EMISSIVE = new Set([X, Y, Z, T, CREST]);

const lobe = (x: number, y: number, cx: number): boolean => (x + 0.5 - cx) ** 2 + (y + 0.5 - 16.5) ** 2 <= 8 ** 2;
/** The pip, whole: its point rising behind the pool to row 1, two lobes swelling below, cleft round the stem. */
const vessel = (x: number, y: number): boolean => {
  if (y < 1 || y > 24) return false;
  const point = y <= 16 && Math.abs(x + 0.5 - CX) <= ((y - 0.5) / 15.5) * 16;
  return point || lobe(x, y, 16.4) || lobe(x, y, 31.6);
};
/** The pool: an oval sunk in the pip's breast, a gilt lip round it. */
const pool = (x: number, y: number): boolean => ((x + 0.5 - CX) / 9.6) ** 2 + ((y + 0.5 - 13.5) / 2.9) ** 2 <= 1;
const lip = (x: number, y: number): boolean => !pool(x, y) && ((x + 0.5 - CX) / 10.8) ** 2 + ((y + 0.5 - 13.5) / 3.9) ** 2 <= 1;
/** The stepped pearl dais the pip sits in (it hides the framework's fountain placeholder under the basin). */
const upper = (x: number, y: number): boolean => y >= 25 && y <= 27 && Math.abs(x + 0.5 - CX) <= 15.5;
const lower = (x: number, y: number): boolean => y >= 28 && Math.abs(x + 0.5 - CX) <= 17.5;
/** The trough's shaded back behind the pip's lobes and stem. */
const recess = (x: number, y: number): boolean => y >= 21 && y <= 24 && Math.abs(x + 0.5 - CX) <= 14.5;
const stem = (x: number, y: number): boolean => y >= 21 && y <= 24 && Math.abs(x + 0.5 - CX) <= 2 + (y - 21) * 0.5;
const ring = (x: number, y: number): number => {
  for (let d = 1; d <= 2; d++)
    for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (Math.abs(dx) + Math.abs(dy) <= d && !vessel(x + dx, y + dy)) return d;
  return 3;
};
const SPARKS: readonly [number, number][] = [[18, 12], [29, 13], [23, 14], [32, 12], [16, 14], [26, 12]];

function paint(f: number, full: boolean): Pix {
  const p = new Pix(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5 - CX + 18) / 36;
      if (upper(x, y)) p.p(x, y, y === 25 ? (u < 0.85 ? D : B) : y === 26 ? (x < CX ? F : E) : u < 0.25 ? D : u < 0.75 ? C : u < 0.9 ? B : A);
      else if (lower(x, y)) p.p(x, y, y === 28 ? (u < 0.88 ? D : B) : y >= 30 ? A : u < 0.25 ? C : u < 0.8 ? B : A);
      else if (vessel(x, y)) {
        const d = ring(x, y);
        if (d === 1) p.p(x, y, !vessel(x, y - 1) ? G : !vessel(x, y + 1) ? E : x < CX ? F : E);
        else if (pool(x, y) && full) {
          // The light-water: white crests travelling across it, pale sky beneath, the near edge deeper.
          const crest = (x + f * 3) % 8 < 3;
          const far = !pool(x, y - 1);
          const near = !pool(x, y + 1);
          p.p(x, y, far ? Z : near ? X : y === 13 && crest ? CREST : (x + y + f) % 7 === 0 ? Z : Y);
        } else if (pool(x, y)) p.p(x, y, !pool(x, y + 1) ? P2 : P1);
        else if (lip(x, y)) p.p(x, y, y < 13.5 ? (x < CX ? G : F) : x < CX ? F : E);
        else {
          // Pearl stone, lit from the left: white, pale, lavender, its lobes' undersides in shade.
          let x0 = x;
          let x1 = x;
          while (vessel(x0 - 1, y)) x0--;
          while (vessel(x1 + 1, y)) x1++;
          const t = (x - x0) / (x1 - x0 + 1);
          const under = !vessel(x, y + 2);
          p.p(x, y, under ? A : t < 0.2 ? D : t < 0.62 ? C : t < 0.86 ? B : A);
        }
      } else if (stem(x, y)) p.p(x, y, x + 0.5 - CX < -0.5 ? C : x + 0.5 - CX < 1.5 ? B : A);
      else if (recess(x, y)) p.p(x, y, y === 24 || Math.abs(x + 0.5 - CX) > 13 ? P1 : P2);
    }
  p.outline(O);
  if (full)
    SPARKS.forEach(([sx, sy], i) => {
      if ((i + f) % 4 === 0) p.p(sx, sy, T);
    });
  // The glint walking the gilt edges: up the point's flanks and over the lobes.
  if (full) p.p([18, 29, 10, 37][f]!, [6, 6, 11, 11][f]!, T);
  return p;
}

const idle = [0, 1, 2, 3].map((f) => paint(f, true));
const drained = [paint(0, false)];
const rows = (ps: Pix[]): string[][] => ps.map((q) => q.rows());
const glow = (ps: Pix[]): string[][] => ps.map((q) => q.only(EMISSIVE).rows());

const sheet: GridSheet = {
  id: 'spades-prop-fountain-basin-S',
  palette,
  frameW: W,
  frameH: H,
  clips: { idle: rows(idle), idleGlow: glow(idle), drained: rows(drained), drainedGlow: glow(drained) },
};

export default sheet;
