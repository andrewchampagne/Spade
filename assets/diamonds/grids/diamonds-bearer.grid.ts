/**
 * The ♦ Pip-Bearer's seal (DESIGN_BIBLE §6.2, BIOME_KIT §6; the `bearer` skin slot; 6♦ The King's Chase): the pip
 * seal as a fleeing Squire carries it, a gilt reliquary on a crimson baldric across his back, the rose-gold ♦ seal
 * shining behind its little window. Readable at a glance while he runs: a gold box with a bright ♦, on a crimson
 * strap. 12×16 frames (the framework seal's size), the strap on the bottom rows (it overlaps the carrier's back: the
 * view draws the seal at the actor's top + 4 px, origin bottom-centre).
 * Clips: `carry` 4 (the ♦ breathes: lit, a glint at its heart, lit, half-lit), `cower` 2 (it dims and flares while
 * the carrier shivers), + `carryGlow` / `cowerGlow`. `DIAMONDS` (propkit letters) + the ink outline.
 * The view does not read the `bearer` slot yet (CLUBS Request #2): this sheet waits for Phase 4.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { art, EMISSIVE, OUTLINE, PALETTE, Pix } from '../propkit.ts';

const BOX = `
....jj....
...jhhj...
jjjjjjjjjj
jhpppppphj
jhpppppphh
jhpppppphh
jhpppppphh
jhpppppphh
hhhhhhhhhh
.hh....hh.
`;
const STRAP = `
cc......dc
.cd....cd.
..cddcc...
`;

function frame(mark: string, dy = 0): Pix {
  const p = new Pix(12, 16);
  art(p, 1, 1 + dy, BOX);
  art(p, 4, 4 + dy, mark);
  art(p, 1, 13, STRAP);
  return p.outline(OUTLINE);
}

const LIT = `
..G..
.GgG.
GgggG
.GgG.
..G..
`;
const GLINT = `
..G..
.GFG.
GFFFG
.GFG.
..G..
`;
const HALF = `
..g..
.gfg.
gfffg
.gfg.
..g..
`;
const DIM = `
..f..
.fef.
feeef
.fef.
..f..
`;
const carry = [frame(LIT), frame(GLINT), frame(LIT), frame(HALF)];
const cower = [frame(DIM, 1), frame(GLINT, 0)];

const sheet: GridSheet = {
  id: 'diamonds-bearer',
  palette: PALETTE,
  frameW: 12,
  frameH: 16,
  clips: {
    carry: carry.map((f) => f.rows()),
    cower: cower.map((f) => f.rows()),
    carryGlow: carry.map((f) => f.only(EMISSIVE).rows()),
    cowerGlow: cower.map((f) => f.only(EMISSIVE).rows()),
  },
};

export default sheet;
