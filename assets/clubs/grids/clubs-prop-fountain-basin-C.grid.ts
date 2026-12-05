/**
 * ♣ prop `fountain-basin-C` (48×32, actor; docs/BIOME_KIT.md §7, DESIGN_BIBLE §10): the Ace sanctum's fountain, a
 * basin shaped like the ♣ pip. Three crystal lobes (violet rims lit from above, two shards on the shoulders) hold a
 * pool that glows cyan from its core; the pip's stem is a root-stone pedestal flaring onto a stone plinth.
 * `idle` 4 frames (the surface ripple travels, sparkles blink, the core breathes), `drained` 1 (after the gulp: the
 * pool gone dark, a damp line left), each with its `*Glow` (biolume, crystal spines, glint). 16 colours with the
 * outline. Bottom-aligned, centred on the fountain cell.
 */
import { K, PALETTE } from '../propkit.ts';
import { Pix } from '../../core/gridkit.ts';
import type { GridSheet } from '../../../src/schema/art.ts';

const W = 48;
const H = 32;
const CX = 24;
/** The waterline (row), inside the top lobe. */
const WL = 6;

const inCircle = (x: number, y: number, cx: number, cy: number, r: number): boolean => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r;
/** The three lobes and the joint between them (the vessel). */
const lobes = (x: number, y: number): boolean =>
  inCircle(x, y, CX, 9, 8) || inCircle(x, y, 13.5, 17.5, 8) || inCircle(x, y, 34.5, 17.5, 8) || (x >= 19 && x < 29 && y >= 12 && y < 23);
/** The stem: a pedestal flaring from the lobes' joint down to the plinth. */
const stem = (x: number, y: number): boolean => {
  if (y < 22 || y > 28) return false;
  const hw = 2.5 + 4.5 * ((y - 22) / 6) ** 2;
  return Math.abs(x + 0.5 - CX) <= hw;
};
const plinth = (x: number, y: number): boolean => y >= 29 && Math.abs(x + 0.5 - CX) <= 11;

/** Distance (in px, 4-neighbour rings) from the vessel's edge, capped at 3. */
const ring = (x: number, y: number): number => {
  for (let d = 1; d <= 3; d++)
    for (let dy = -d; dy <= d; dy++)
      for (let dx = -d; dx <= d; dx++) if (Math.abs(dx) + Math.abs(dy) <= d && !lobes(x + dx, y + dy)) return d;
  return 4;
};

/** Sparkles in the water: each blinks on one frame in four. */
const SPARKS: readonly [number, number][] = [[12, 16], [36, 16], [19, 20], [29, 20], [21, 9], [9, 19], [39, 19], [27, 10]];

const paint = (f: number, full: boolean): Pix => {
  const p = new Pix(W, H);
  const core = [2.4, 2.8, 3.2, 2.8][f]!;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (lobes(x, y) && y < 25) {
        const d = ring(x, y);
        if (d === 1) {
          // The crystal rim: lit where it faces up, dark where it faces down, violet between.
          const up = !lobes(x, y - 1);
          const down = !lobes(x, y + 1);
          p.p(x, y, up ? K['z']! : down ? K['x']! : K['y']!);
        } else if (d === 2) p.p(x, y, y < WL + 2 ? K['x']! : K['a']!);
        else if (y < WL) p.p(x, y, K['u']!);
        else if (!full) p.p(x, y, y >= 21 ? K['m']! : y === WL ? K['n']! : K['u']!);
        else {
          // Light under water: a wide, flat glow at the pool's heart, banded paler toward the surface.
          const r = Math.hypot((x + 0.5 - CX) / 1.7, y + 0.5 - 15);
          p.p(x, y, r < core ? K['s']! : r < core + 3 || y < WL + 3 ? K['p']! : y < 19 ? K['n']! : K['m']!);
        }
      } else if (stem(x, y)) {
        const edge = Math.abs(x + 0.5 - CX) > 2.5 + 4.5 * ((y - 22) / 6) ** 2 - 1;
        p.p(x, y, edge ? (x < CX ? K['c']! : K['a']!) : K['b']!);
      } else if (plinth(x, y)) p.p(x, y, y === 29 ? K['w']! : y === 30 ? K['v']! : K['u']!);
    }
  // Roots gripping the plinth.
  p.p(16, 28, K['a']!).p(17, 28, K['b']!).p(31, 28, K['b']!).p(30, 28, K['a']!).p(15, 29, K['a']!).p(32, 29, K['a']!);
  // The surface: a bright line whose ripple (a darker pixel every 4) travels each frame.
  if (full) for (let x = 0; x < W; x++) if (p.get(x, WL) && ring(x, WL) >= 3) p.p(x, WL, (x + f) % 4 === 0 ? K['s']! : K['t']!);
  if (full) for (const [i, [x, y]] of SPARKS.entries()) if ((i + f) % 4 === 0) p.p(x, y, K['t']!);
  // Shards on the shoulders of the side lobes, glint on their tips.
  for (const [sx, dir] of [[7, -1], [40, 1]] as const) {
    // A 3-wide shard (dark inner face, lit spine, violet outer face) leaning out, with a small one at its foot.
    for (let i = 0; i < 7; i++) {
      const y = 11 - i;
      const lean = Math.floor(i / 3) * dir;
      const half = i < 4 ? 1 : 0;
      for (let dx = -half; dx <= half; dx++) p.p(sx + dx + lean, y, dx * dir > 0 ? K['y']! : dx === 0 ? K['z']! : K['x']!);
    }
    p.p(sx + 2 * dir, 4, K['h']!);
    for (let i = 0; i < 3; i++) p.p(sx - 2 * dir, 11 - i, i === 2 ? K['z']! : K['y']!);
  }
  p.outline(K['o']!);
  return p;
};

const GLOW: ReadonlySet<number> = new Set([K['s']!, K['t']!, K['z']!, K['h']!]);
const idle = [0, 1, 2, 3].map((f) => paint(f, true));
const drained = [paint(0, false)];

const sheet: GridSheet = {
  id: 'clubs-prop-fountain-basin-C',
  palette: PALETTE,
  frameW: W,
  frameH: H,
  clips: {
    idle: idle.map((p) => p.rows()),
    idleGlow: idle.map((p) => p.only(GLOW).rows()),
    drained: drained.map((p) => p.rows()),
    drainedGlow: drained.map((p) => p.only(GLOW).rows()),
  },
};

export default sheet;
