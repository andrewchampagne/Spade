/**
 * `weald-armour-stand` (P3-DI-T12): a harness on its stand: a great helm with a crimson plume, pauldrons and a
 * breastplate over an azure tabard with the gold ♦, on a crossed oak post. The bailey (8♦), the lists (10♦).
 * 16×32, `back`.
 */
import { art, KEY, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(16, 32);
const K = (c: string): number => KEY[c]!;
p.r(7, 9, 2, 21, K('m')).r(8, 9, 1, 21, K('l'));
p.r(2, 29, 12, 1, K('m')).r(3, 30, 10, 2, K('l'));
art(p, 4, 0, `
..dc....
.dcb....
.cb.....
.tuvvut.
tuvwwvut
tuvvvvut
tooooootu
tuuvvutt.
tuvuvutt.
.tuuuut..
`);
// Pauldrons and the breastplate.
art(p, 1, 10, `
.tuvvvvvvvvut.
tuvwuvvvvuvwut
tuvuuvwwvuuvut
.tu.uvwwvu.ut.
....uvvvvu....
....uuvvuu....
....tuuuut....
`);
// The tabard and its ♦.
p.r(4, 17, 8, 8, K('y')).r(9, 17, 3, 8, K('x'));
art(p, 6, 18, `
.jj.
jjjj
hjjh
.hh.
`);
art(p, 4, 25, `
y.y..x.x
`);
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-armour-stand', 16, 32, [p]);
