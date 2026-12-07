/**
 * `weald-herald-stand` (P3-DI-T12): a herald's post: a crossbar hung with a tabard quartered azure and crimson under
 * the gold ♦, dagged at the hem, and the herald's trumpet on its cord. The bailey's court (8♦), the lists (9♦,
 * 10♦). 16×32, `back`.
 */
import { art, KEY, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(16, 32);
const K = (c: string): number => KEY[c]!;
p.r(7, 2, 2, 28, K('m')).r(8, 2, 1, 28, K('l'));
p.r(2, 3, 12, 1, K('n')).r(2, 4, 12, 1, K('m'));
p.p(1, 3, K('j')).p(14, 3, K('j')).r(7, 1, 2, 1, K('j'));
// The tabard, quartered, the ♦ over the cross.
p.r(3, 5, 5, 6, K('y')).r(8, 5, 5, 6, K('c')).r(3, 11, 5, 6, K('d')).r(8, 11, 5, 6, K('x'));
art(p, 6, 8, `
.jj.
jjjj
hjjh
.hh.
`);
art(p, 3, 17, `
y.d.d
`);
art(p, 8, 17, `
.x.x.
`);
// The trumpet on its cord, hung on the post.
art(p, 2, 19, `
....m.....
...m......
jjjjjjhhj.
.......hjj
.......jh.
`);
// The foot.
p.r(4, 29, 8, 1, K('m')).r(3, 30, 10, 2, K('l')).r(3, 30, 10, 1, K('m'));
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-herald-stand', 16, 32, [p]);
