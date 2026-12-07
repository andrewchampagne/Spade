/**
 * `weald-gibbet` (P3-DI-T12): the gibbet over the blood bog at the stair's foot (5♦): a tall oak post with its arm
 * and brace, a chain down to a hanging iron cage, bones in it. 24×48, `back`.
 */
import { art, KEY, line, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(24, 48);
const K = (c: string): number => KEY[c]!;
p.r(3, 2, 3, 44, K('m')).r(5, 2, 1, 44, K('l')).r(3, 2, 1, 44, K('n'));
p.r(3, 2, 17, 2, K('m')).r(3, 2, 17, 1, K('n'));
line(p, 6, 12, 13, 4, 'l');
line(p, 6, 13, 14, 4, 'm');
p.r(1, 45, 7, 3, K('k')).r(1, 45, 7, 1, K('l'));
// The chain and the cage.
for (let y = 4; y < 13; y++) p.p(17, y, K(y % 2 ? 's' : 'u'));
for (let y = 13; y < 30; y++)
  for (let x = 12; x < 23; x++) {
    if (y === 13 || y === 20 || y === 29) p.p(x, y, K(x > 18 ? 't' : 'u'));
    else if ((x - 12) % 3 === 0) p.p(x, y, K(x > 18 ? 's' : 't'));
  }
p.r(14, 12, 7, 1, K('u')).r(16, 30, 3, 1, K('t'));
art(p, 14, 23, `
.ff..
fpfp.
.ff..
..f.f
.fff.
`);
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-gibbet', 24, 48, [p]);
