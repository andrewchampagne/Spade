/**
 * The ♦ nest pod (DESIGN_BIBLE §6.2, BIOME_KIT §6; the `nest` skin slot; 9♦ The Tourney Causeway): a war hawk's
 * nest of thorn twigs, crimson roses caught in it, holding a great speckled egg with the rose-gold ♦ glowing
 * through its shell. 16×16 frames, the framework nest's size (origin bottom-centre, the nest on the bottom row).
 * Clips: `idle` 3 (the ♦ breathes: dim, lit, full), `wobble` 2 (the 0.6 s before a hatch: the egg rocks, gold
 * cracks), `hatch` 2 (the shell splits and light spills, then the top bursts), `broken` 1 (the empty nest and two
 * shell halves), and `idleGlow` / `wobbleGlow` / `hatchGlow` (the lit pixels only). `DIAMONDS` (propkit letters).
 * The view does not read the `nest` slot yet (CLUBS Request #2): this sheet waits for Phase 4.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { art, EMISSIVE, OUTLINE, PALETTE, Pix } from '../propkit.ts';

const NEST = `
.k.lk.m.kl.mk.
kmlkmnlkmlnkml
.lkmlkmlklmkl.
..kllkmmklkk..
`;
const ROSES = `
d.............
cb..........dc
`;
const EGG = `
...ffff...
..fffffe..
.ffgfffee.
.ffffffee.
.fffffeee.
.ffefffee.
..ffffee..
`;

function frame(dx: number, mark: string, crack: string): Pix {
  const p = new Pix(16, 16);
  art(p, 3 + dx, 3, EGG);
  art(p, 5 + dx, 4, mark);
  if (crack) art(p, 4 + dx, 4, crack);
  art(p, 1, 11, NEST);
  art(p, 1, 10, ROSES);
  return p.outline(OUTLINE);
}

const MARK_DIM = `
..h..
.hjh.
hjjjh
.hjh.
..h..
`;
const MARK_LIT = `
..j..
.jJj.
jJJJj
.jJj.
..j..
`;
const MARK_FULL = `
..J..
.JGJ.
JGGGJ
.JGJ.
..J..
`;
const CRACKS = `
..J.....
...J..J.
..J..J..
`;
const idle = [frame(0, MARK_DIM, ''), frame(0, MARK_LIT, ''), frame(0, MARK_FULL, '')];
const wobble = [frame(-1, MARK_FULL, CRACKS), frame(1, MARK_FULL, CRACKS)];

const split = new Pix(16, 16);
art(split, 3, 2, `
.J..JJ..J.
..ffJJff..
.ffJGGJfe.
.ffJGGJee.
.fffJJeee.
.ffefffee.
..ffffee..
`);
art(split, 1, 11, NEST);
art(split, 1, 10, ROSES);
split.outline(OUTLINE);
const burst = new Pix(16, 16);
art(burst, 1, 1, `
.f....J....e..
....J...J.....
..J..GGG..J...
.f..JGGGJ...f.
....JJGJJ.....
.....ffee.....
....fffeee....
`);
art(burst, 1, 11, NEST);
art(burst, 1, 10, ROSES);
burst.outline(OUTLINE);
const broken = new Pix(16, 16);
art(broken, 3, 7, `
.ff.....ee
fffe...eef
.ffe..eee.
`);
art(broken, 1, 11, NEST);
art(broken, 1, 10, ROSES);
broken.outline(OUTLINE);
const hatch = [split, burst];

const sheet: GridSheet = {
  id: 'diamonds-nest',
  palette: PALETTE,
  frameW: 16,
  frameH: 16,
  clips: {
    idle: idle.map((f) => f.rows()),
    wobble: wobble.map((f) => f.rows()),
    hatch: hatch.map((f) => f.rows()),
    broken: [broken.rows()],
    idleGlow: idle.map((f) => f.only(EMISSIVE).rows()),
    wobbleGlow: wobble.map((f) => f.only(EMISSIVE).rows()),
    hatchGlow: hatch.map((f) => f.only(EMISSIVE).rows()),
  },
};

export default sheet;
