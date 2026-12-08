/**
 * `firmament-broken-column` (P3-SP-T22b; texture plan row 13): the pearl column snapped: its fluted stump on the gilt
 * torus and plinth, the break a jagged cream face, and a fallen drum lying on its side at its foot (the flutes run
 * along it, its cut end a cream disc). Stands on the cell's floor, the stump at the left. 24×32, `back`, still.
 * Drawn new. `SPADES` only.
 */
import { art, K, OUTLINE, Pix, propSheet } from '../propkit.ts';

const W = 24;
const H = 32;
const p = new Pix(W, H);
// The stump: the fluted shaft from row 6, its top snapped in a jagged line (the break's upper face lit cream).
const SHAFT = 'ggbgcabq';
const TOP = [9, 7, 6, 8, 10, 9, 11, 12];
[...SHAFT].forEach((c, i) => {
  for (let y = TOP[i]!; y < 25; y++) p.p(4 + i, y, K(y === TOP[i] ? 'd' : c));
});
p.p(5, 10, K('w')).p(9, 12, K('g'));
p.p(7, 15, K('a')).p(8, 16, K('a')).p(8, 17, K('q')).p(11, 19, 0);
// The base: gilt ring, torus, plinth.
art(p, 0, 25, `
....ffffffee....
...gggggggggba..
..cccccccccbbaa.
.gggggggggggggg.
.ccccccccccbbaa.
.bbbbbbbbbbaaaq.
.aaaaaaaaaaqqqp.
`);
// The fallen drum at its foot: the flutes run along it (lit on top), its broken end a cream disc facing us.
art(p, 13, 25, `
.ddggggggg.
dgdcccccccb
dcgbbbbbbba
dcgccccccca
gcdaaaaaaaq
gdcaqqqqqqq
.gcqqqqqqq.
`);
p.outline(OUTLINE);

export default propSheet('spades-prop-firmament-broken-column', W, H, [p]);
