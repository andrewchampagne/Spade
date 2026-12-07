/**
 * `weald-lance-rack` (P3-DI-T12): three tourney lances stood upright in an oak rack, steel tips and vamplates, their
 * pennons azure, crimson and herald gold. The bailey (8♦), the lists (9♦, 10♦). 24×32, `back`.
 */
import { KEY, line, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(24, 32);
const K = (c: string): number => KEY[c]!;
const PENNON: readonly (readonly [string, string])[] = [['y', 'x'], ['d', 'b'], ['j', 'h']];
[5, 11, 17].forEach((x, i) => {
  const top = 1 + (i % 2);
  p.r(x, top + 3, 1, 27 - top, K('n')).r(x + 1, top + 3, 1, 27 - top, K('m'));
  p.p(x, top, K('w')).r(x, top + 1, 2, 2, K('v')).p(x + 1, top + 1, K('u'));
  // The vamplate: a steel cone round the grip.
  p.r(x - 1, 21, 4, 1, K('w')).r(x - 2, 22, 6, 1, K('v')).r(x - 2, 23, 6, 1, K('u')).r(x + 2, 22, 2, 2, K('t'));
  const [lit, dark] = PENNON[i]!;
  p.r(x + 2, top + 3, 4, 1, K(lit)).r(x + 2, top + 4, 3, 1, K(lit)).r(x + 2, top + 5, 2, 1, K(dark)).p(x + 2, top + 6, K(dark));
});
// The rack: two trestles and two rails.
line(p, 1, 31, 4, 17, 'm');
line(p, 2, 31, 5, 17, 'l');
line(p, 22, 31, 19, 17, 'l');
line(p, 21, 31, 18, 17, 'k');
p.r(1, 18, 22, 2, K('m')).r(1, 18, 22, 1, K('n'));
p.r(2, 27, 20, 2, K('l')).r(2, 27, 20, 1, K('m'));
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-lance-rack', 24, 32, [p]);
