/**
 * `weald-throne` (P3-DI-T12): a high-backed oak throne, a crimson panel in its back with the gold ♦, gilt finials,
 * a crimson cushion on the seat, carved arms and legs. The hunting lodge's hall (6♦), the royal stand (9♦) and the
 * royal box (10♦). 24×32, `back`.
 */
import { art, KEY, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(24, 32);
const K = (c: string): number => KEY[c]!;
// The back: an oak frame round a crimson panel.
p.r(5, 3, 14, 17, K('m')).r(17, 3, 2, 17, K('l')).r(5, 3, 1, 17, K('n'));
p.r(7, 5, 10, 13, K('c')).r(13, 5, 4, 13, K('b'));
art(p, 9, 7, `
..jj..
.jjjj.
jjhhjh
.jhhh.
..hh..
`);
art(p, 4, 0, `
.j..............j.
jjh....jjh.....jjh
.hm....nmm.....hm.
`);
p.r(5, 2, 14, 1, K('m'));
// The arms, the seat and its cushion.
p.r(2, 15, 3, 6, K('m')).r(19, 15, 3, 6, K('l')).r(2, 15, 3, 1, K('n')).r(19, 15, 3, 1, K('m'));
p.r(3, 18, 18, 2, K('d')).r(13, 18, 8, 2, K('c'));
p.r(3, 20, 18, 3, K('m')).r(3, 20, 18, 1, K('n')).r(15, 21, 6, 2, K('l'));
// The legs and the front rail.
p.r(4, 23, 2, 9, K('m')).r(18, 23, 2, 9, K('l')).r(4, 26, 16, 1, K('l')).r(6, 27, 12, 1, K('k'));
p.p(4, 31, K('j')).p(19, 31, K('h'));
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-throne', 24, 32, [p]);
