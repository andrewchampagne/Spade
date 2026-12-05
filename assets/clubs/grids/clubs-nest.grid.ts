/**
 * The ♣ nest pod (DESIGN_BIBLE §6.2, BIOME_KIT §6; the `nest` skin slot; 9♣ The Nest): a Glowmite egg sac, a dark
 * membrane bound in root cord on a splayed root foot, a violet crystal cap, and the cyan heart of the brood glowing
 * through it. 16×16 frames, the framework nest's size (origin bottom-centre, the foot on the bottom row).
 * Clips: `idle` 3 (the heart breathes: dim, lit, full), `wobble` 2 (the 0.6 s before a hatch: squashed with cyan
 * cracks, then leaning with the cracks wide), `hatch` 2 (the cap splits and light spills, then the top bursts in
 * shards), `broken` 1 (the empty cup and two crystal shards), and `idleGlow` / `wobbleGlow` / `hatchGlow` (the
 * biolume pixels only, for an additive glow above the darkness). 12 colours: `CLUBS` void, moss, root, crystal,
 * biolume. The view does not read the `nest` slot yet (Request #2): this sheet waits for Phase 4.
 */
import { CLUBS } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 0), c('void', 2), c('void', 3), c('moss', 0), c('moss', 1), c('root', 1), c('root', 2),
  c('crystal', 0), c('crystal', 1), c('crystal', 2), c('biolume', 0), c('biolume', 1),
];
/** o outline · d m membrane (dark, mid) · t T moss halo · r R root (shade, lit) · v c C crystal · b w heart (lit, hot). */
const K: Record<string, number> = { o: 1, d: 2, m: 3, t: 4, T: 5, r: 6, R: 7, v: 8, c: 9, C: 10, b: 11, w: 12 };
const GLOW = new Set([11, 12]);

/** The sac: crystal cap, membrane (lit from the upper left), the root foot splayed on the floor. */
const SHELL = `
.......oo.......
......ocCo......
.....ovcCvo.....
....odmvvmdo....
...odmmmmmmdo...
...odmmmmmmddo..
..odmmmmmmmmdo..
..odmmmmmmmmdo..
..odmmmmmmmmdo..
..odmmmmmmmmdo..
..oddmmmmmmddo..
...oddmmmmddo...
...ooddddddoo...
..oRroooooorRo..
.oRro......orRo.
oRro........orRo`;

/** Root cord wrapped round the sac (drawn over the heart): one strand across, one down the right side. */
const ROOTS = `
................
................
................
................
................
..........R.....
.........Rr.....
..R.....Rr......
..rRR..Rr.......
....rRRr........
......r.........
......R.........
......r.........
................
................
................`;

/** The heart through the membrane (an overlay at (5, 5)): dim, lit, full. */
const HEART = {
  dim: `
.tttt.
tTTTTt
tTbbTt
tTbbTt
tTTTTt
.tttt.`,
  lit: `
.tTTt.
tTbbTt
Tbwwbt
TbwwbT
tTbbTt
.tTTt.`,
  full: `
tTbbTt
Tbwwbt
bwwwwb
bwwwwb
Tbwwbt
tTbbTt`,
};

/** Cracks of light through the membrane (before and during the hatch). */
const CRACKS = `
................
................
................
.....b....b.....
....b......b....
...b........b...
................
................
................
................
................
................
................
................
................
................`;

const pod = (heart: string, cracks = false): Pix => {
  const p = new Pix(16, 16).art(0, 0, SHELL, K).art(5, 5, heart, K).art(0, 0, ROOTS, K);
  return cracks ? p.art(0, 0, CRACKS, K) : p;
};

/** Squashed: the sac a row lower and a pixel wider each side above the foot (the framework's wobble). */
const squash = (src: Pix): Pix => {
  const o = new Pix(16, 16);
  for (let y = 0; y < 13; y++)
    for (let x = 0; x < 16; x++) {
      const v = src.get(x, y);
      if (!v) continue;
      const dx = x < 8 ? -1 : 1;
      const ny = y + 1;
      if (y >= 4 && y <= 11) o.p(x + dx, ny, v);
      o.p(x, ny, v);
    }
  for (let y = 13; y < 16; y++) for (let x = 0; x < 16; x++) if (src.get(x, y)) o.p(x, y, src.get(x, y));
  return o;
};

/** Leaning: the top half shifted a pixel right (the brood shoving inside). */
const lean = (src: Pix): Pix => {
  const o = src.clone();
  for (let y = 0; y < 8; y++)
    for (let x = 15; x >= 0; x--) {
      o.p(x, y, x > 0 ? src.get(x - 1, y) : 0);
    }
  return o;
};

/** Hatch 1: the cap split in two, light welling up through the gap. */
const HATCH1 = `
.....oCo.oco....
....ovcowovo....
....odmwwbmdo...
...odmbwwbmmdo..
...odmmbbmmmdo..
..odmmmbbmmmdo..`;
/** Hatch 2: the top burst open; shards in the air, the cup brimming with light. */
const HATCH2 = `
...C..........c.
.v.......v......
.......c....C...
................
..ob.........bo.
..odb.wwww..bdo.
..odmbwwwwbmmdo.`;

const hatch1 = (): Pix => pod(HEART.full, true).art(0, 0, HATCH1, K);
const hatch2 = (): Pix => {
  const p = pod(HEART.full, true);
  p.r(0, 0, 16, 7, 0);
  return p.art(0, 0, HATCH2, K);
};

/** Broken: the empty cup with a jagged rim, a faint halo inside, two crystal shards on the floor. */
const BROKEN = `
................
................
................
................
................
................
................
...o..o...o.....
..odo.do.odo.o..
..odmtdmtmdmdo..
..odmttttttmdo..
..oddmtttttddo..
...oddmmmmddo...
..oRrooooooorRo.
.oRro.cv...orRo.
oRro..vC....orRo`;

const idle = [pod(HEART.dim), pod(HEART.lit), pod(HEART.full)];
const wobble = [squash(pod(HEART.full, true)), lean(pod(HEART.full, true))];
const hatch = [hatch1(), hatch2()];
const broken = [new Pix(16, 16).art(0, 0, BROKEN, K)];
const rows = (ps: Pix[]): string[][] => ps.map((p) => p.rows());
const glow = (ps: Pix[]): string[][] => ps.map((p) => p.only(GLOW).rows());

const sheet: GridSheet = {
  id: 'clubs-nest',
  palette,
  frameW: 16,
  frameH: 16,
  clips: {
    idle: rows(idle),
    wobble: rows(wobble),
    hatch: rows(hatch),
    broken: rows(broken),
    idleGlow: glow(idle),
    wobbleGlow: glow(wobble),
    hatchGlow: glow(hatch),
  },
};

export default sheet;
