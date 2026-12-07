/**
 * `weald-kennel` (P3-DI-T12): the king's hounds' kennel on the kennel hill (6♦): a plank house under a crimson-
 * shingled roof, an arched door on the dark, a chain out of it to a stake, a water bowl. 32×24, `back`.
 */
import { KEY, line, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(32, 24);
const K = (c: string): number => KEY[c]!;
// The plank walls.
for (let x = 4; x < 26; x++) p.r(x, 11, 1, 13, K(x % 3 === 0 ? 'k' : x > 18 ? 'l' : 'm'));
// The roof.
for (let y = 3; y < 12; y++) {
  const hw = (y - 3) * 1.45 + 1;
  for (let x = 0; x < 32; x++) {
    const dx = x + 0.5 - 15;
    if (Math.abs(dx) > hw) continue;
    p.p(x, y, K((y - 3) % 3 === 2 ? 'a' : dx > 0 ? 'b' : 'c'));
  }
}
line(p, 15, 3, 2, 11, 'd');
line(p, 16, 3, 29, 11, 'a');
// The door.
p.r(11, 15, 7, 9, K('p')).r(12, 14, 5, 1, K('p')).r(10, 15, 1, 9, K('n')).r(18, 15, 1, 9, K('k'));
p.r(11, 13, 7, 1, K('n'));
// The chain to its stake, the bowl.
line(p, 16, 22, 27, 21, 's');
for (let x = 17; x < 27; x += 2) p.p(x, 21, K('u'));
p.r(27, 18, 1, 6, K('m')).p(27, 17, K('n'));
p.r(21, 22, 5, 1, K('u')).r(22, 23, 3, 1, K('t')).r(22, 22, 3, 1, K('x'));
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-kennel', 32, 24, [p]);
