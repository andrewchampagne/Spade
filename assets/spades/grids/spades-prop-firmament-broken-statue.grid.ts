/**
 * `firmament-broken-statue` (P3-SP-T22b; texture plan row 13: "broken statues"): a pearl saint beheaded by the
 * storm: the robed figure still stands on its corniced plinth, arms folded, one wing folded behind it and the other
 * snapped to a stub, its neck a jagged cream break; the head lies face up on the ground beside the plinth, and the
 * broken wing leans against it. Stands on the cell's floor, the plinth at the left. 32×32, `back`, still. Drawn new.
 * `SPADES` only.
 */
import { art, ellipse, K, line, OUTLINE, Pix, polygon, propSheet, turned } from '../propkit.ts';

const W = 32;
const H = 32;
const p = new Pix(W, H);

// The folded wing behind the figure, lit cream along its leading edge.
const WING = polygon([[7, 10], [3.5, 2], [1, 5], [1, 14], [3, 21], [5, 17]]);
turned(p, WING, 'gccb', 'g');
line(p, 2, 9, 4, 12, 'b');
line(p, 2, 14, 4, 17, 'b');
// The snapped stub of the other wing, its break cream.
const STUB = polygon([[12, 8], [16, 4.5], [17.5, 6.5], [14, 11]]);
turned(p, STUB, 'cbba');
p.p(16, 5, K('d')).p(17, 6, K('d'));
// The robe: shoulders, a girded waist, a hem flaring onto the plinth; arms folded across the chest.
const ROBE = polygon([[5, 7], [14, 7], [12.5, 14], [15, 22], [3, 22], [5.5, 14]]);
turned(p, ROBE, 'gcccbba', 'g');
line(p, 6, 10, 12, 11, 'b');
line(p, 6, 11, 12, 12, 'a');
line(p, 6, 14, 12, 14, 'f');
line(p, 6, 16, 5, 21, 'g');
line(p, 9, 15, 9, 21, 'b');
line(p, 12, 16, 13, 21, 'a');
// The neck: a jagged break.
art(p, 8, 4, `
.d.
dcd
cbb
`);
// The plinth.
art(p, 0, 22, `
.gggggggggggggggg.
.dcccccccccccbbba.
..gggggggggggbba..
..cccccccccccbba..
..cccccccccccbba..
..cccccccccccbba..
..bbbbbbbbbbbbaa..
gggggggggggggggggg
cccccccccccccbbbaa
aaaaaaaaaaaaaaqqqp
`);
// The head on the ground, face up: curls on its crown, closed eyes, the nose, the neck's break at its chin.
const HEAD = ellipse(23.5, 28, 3.6, 3.5);
turned(p, HEAD, 'gccbba', 'g');
art(p, 20, 25, `
.cbc.
cb...
`);
p.p(23, 28, K('a')).p(25, 28, K('a')).p(24, 29, K('b'));
p.p(26, 31, K('d')).p(27, 30, K('d'));
// The broken wing leaning against it.
const SHARD = polygon([[27, 32], [28, 23], [31.5, 25.5], [31.5, 32]]);
turned(p, SHARD, 'gcbb', 'g');
line(p, 28, 27, 31, 29, 'a');
line(p, 28, 30, 31, 31, 'a');
p.outline(OUTLINE);

export default propSheet('spades-prop-firmament-broken-statue', W, H, [p]);
