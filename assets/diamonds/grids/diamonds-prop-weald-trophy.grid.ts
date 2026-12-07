/**
 * `weald-trophy` (P3-DI-T12): a hunting trophy on a carved post: a great stag's antlers and skull on a crimson
 * escutcheon trimmed in gold. The hunting lodge's hall (6♦), the royal box (10♦). 24×24, `back`.
 */
import { art, KEY, line, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(24, 24);
const K = (c: string): number => KEY[c]!;
p.r(11, 15, 2, 7, K('m')).r(12, 15, 1, 7, K('l'));
p.r(8, 21, 8, 1, K('m')).r(7, 22, 10, 2, K('l')).r(7, 22, 10, 1, K('m'));
// The escutcheon.
art(p, 6, 8, `
hjjjjjjjjjjh
hcccccccbbbh
hcccccccbbbh
hcccccccbbbh
.hcccccbbbh.
..hccccbbh..
...hhccbh...
.....hh.....
`);
// The skull and the antlers.
art(p, 10, 8, `
.ff.
ffff
fpfp
.ff.
.ee.
`);
line(p, 10, 8, 6, 4, 'f');
line(p, 6, 4, 3, 0, 'f');
line(p, 6, 4, 4, 6, 'e');
line(p, 5, 3, 1, 3, 'e');
line(p, 8, 6, 8, 2, 'f');
line(p, 13, 8, 17, 4, 'f');
line(p, 17, 4, 20, 0, 'e');
line(p, 17, 4, 19, 6, 'e');
line(p, 18, 3, 22, 3, 'f');
line(p, 15, 6, 15, 2, 'e');
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-trophy', 24, 24, [p]);
