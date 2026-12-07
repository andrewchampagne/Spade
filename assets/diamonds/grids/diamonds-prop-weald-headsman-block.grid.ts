/**
 * `weald-headsman-block` (P3-DI-T12): the headsman's block on the dais at the stair's foot (5♦): a scarred oak block
 * with a notch, dark stains down its side, the axe buried in it, a wicker basket beside. 24×16, `back`.
 */
import { art, KEY, line, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(24, 16);
const K = (c: string): number => KEY[c]!;
p.r(3, 8, 13, 8, K('m')).r(3, 8, 13, 1, K('n')).r(12, 9, 4, 7, K('l')).r(3, 15, 13, 1, K('k'));
p.r(8, 8, 3, 1, K('k')).p(9, 9, K('k'));
art(p, 4, 9, `
a.......
ba....a.
.b....b.
.a......
`);
// The axe: haft up and back, the head bitten into the top.
line(p, 13, 8, 19, 1, 'm');
line(p, 14, 8, 20, 1, 'l');
art(p, 10, 4, `
.wv..
wvvu.
vvut.
.ut..
`);
// The basket.
art(p, 17, 10, `
.mnmnm.
mnmnmnm
nmnmnml
mnmnmll
.lllll.
`);
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-headsman-block', 24, 16, [p]);
