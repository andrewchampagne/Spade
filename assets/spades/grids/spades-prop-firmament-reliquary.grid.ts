/**
 * `firmament-reliquary` (P3-SP-T22b; texture plan row 13: "a reliquary"): a gilt shrine on a pearl pedestal, a little
 * gothic house (a pointed arch, crockets on its shoulders, a cross on its peak) whose ink window keeps a relic: the
 * violet ♠, breathing light. The standing kin of the 6♠ Pip-Bearer's reliquary (`spades-bearer`). `idle` 4 (the ♠
 * breathes: lit, a glint at its heart, lit, half-lit), `idleGlow` the ♠ and the glint. Stands on the cell's floor.
 * 24×32, `back`, a violet glow. Drawn new. `SPADES` + the universal glint.
 */
import { art, K, OUTLINE, Pix, polygon, propSheet, turned } from '../propkit.ts';

const W = 24;
const H = 32;
const base = new Pix(W, H);
// The cross on the peak.
art(base, 10, 1, `
.fe.
ffee
.fe.
`);
// The house: a gilt frame under a pointed arch (lit left), the crockets on its shoulders.
const HOUSE = polygon([[6, 10], [12, 4], [18, 10], [18, 20], [6, 20]]);
turned(base, HOUSE, 'gffffe', 'g');
art(base, 4, 9, `
f..............e
gf............ee
`);
// The window: an inner pointed arch of ink, a rim of its own darker gold.
const WINDOW = polygon([[8, 11], [12, 7], [16, 11], [16, 19], [8, 19]]);
turned(base, WINDOW, 'hhhhi');
for (let x = 8; x < 16; x++) base.p(x, 19, K('e'));
// The sill and the pedestal: a cream slab, a turned shaft, a stepped foot.
art(base, 4, 20, `
gggggggggggggggg
dccccccccccccbba
`);
turned(base, (x, y) => x >= 9 && x <= 14 && y >= 22 && y <= 27, 'ggcbba');
for (let x = 9; x <= 14; x++) base.p(x, 24, K(x < 13 ? 'f' : 'e'));
art(base, 5, 28, `
..gggggggggg..
.dcccccccccbba
gggggggggggggg
aaaaaaaaaaaqqq
`);

/** The ♠ in the window: lit, glinting, lit, half-lit (the half-lit frame keeps its outline in the dim violet). */
const PIP = `
..V..
.VVV.
VVVVV
VVVVV
..U..
.UUU.
`;
const DIM = `
..U..
.UVU.
UVVVU
UUUUU
..U..
.UUU.
`;
const frames = [PIP, PIP, PIP, DIM].map((pip, f) => {
  const p = base.clone();
  art(p, 10, 11, pip);
  if (f === 1) p.p(12, 13, K('T'));
  return p.outline(OUTLINE);
});

export default propSheet('spades-prop-firmament-reliquary', W, H, frames);
