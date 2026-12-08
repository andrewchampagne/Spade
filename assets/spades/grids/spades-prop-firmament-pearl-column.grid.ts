/**
 * `firmament-pearl-column` (P3-SP-T22b; texture plan row 13): a whole pearl column of the sky temples, a slab abacus
 * over a cushion capital and a gilt necking ring, a fluted shaft (cream lit left, lavender flutes, violet shade
 * right) with a few chips and a hairline crack, a gilt ring on a torus and a stepped plinth. Stands on the cell's
 * floor; a colonnade when several stand in a row (the Ace sanctum's temple, 5♠'s belfry stair). 16×64, `back`,
 * still. Drawn new. `SPADES` only.
 */
import { art, K, OUTLINE, Pix, propSheet } from '../propkit.ts';

const W = 16;
const H = 64;
const p = new Pix(W, H);
// The capital: abacus, cushion, gilt necking.
art(p, 0, 1, `
.gggggggggggggg.
.dcccccccccbbaa.
..gggggggggcba..
...cggggggcba...
....ffffffee....
`);
// The fluted shaft: lit edge, a cream face, two lavender flutes, violet shade.
const SHAFT = 'ggbgcabq';
for (let y = 6; y < 57; y++) [...SHAFT].forEach((c, i) => p.p(4 + i, y, K(c)));
// A pearl sheen high on the lit face, chips on both edges, a hairline crack down the flute.
p.p(5, 7, K('w')).p(5, 8, K('d')).p(5, 9, K('d'));
p.p(4, 22, 0).p(4, 23, 0).p(11, 31, 0).p(11, 32, 0).p(11, 33, 0).p(4, 44, 0);
p.p(7, 26, K('a')).p(8, 27, K('a')).p(8, 28, K('q')).p(7, 29, K('a')).p(7, 30, K('a'));
// The base: gilt ring, torus, plinth.
art(p, 0, 57, `
....ffffffee....
...gggggggggba..
..cccccccccbbaa.
.gggggggggggggg.
.ccccccccccbbaa.
.bbbbbbbbbbaaaq.
.aaaaaaaaaaqqqp.
`);
p.outline(OUTLINE);

export default propSheet('spades-prop-firmament-pearl-column', W, H, [p]);
