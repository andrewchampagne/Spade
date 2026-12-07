/**
 * `weald-tent` (P3-DI-T12): a camp's ridge tent seen end-on, crimson and cream canvas in panels, its door flaps tied
 * back on the dark inside, a pole through the ridge with an azure pennant, guy ropes to pegs. The camps of 5♦, 6♦,
 * 8♦, 9♦, 10♦. 32×24, `back`.
 */
import { KEY, line, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(32, 24);
const K = (c: string): number => KEY[c]!;
const cx = 15.5;
for (let y = 4; y < 23; y++) {
  const hw = (y - 4) * 0.66 + 1;
  for (let x = 0; x < 32; x++) {
    const dx = x + 0.5 - cx;
    if (Math.abs(dx) > hw) continue;
    const panel = Math.floor((x + 2) / 4) % 2;
    const shade = dx > 0;
    p.p(x, y, K(panel ? (shade ? 'b' : 'c') : shade ? 'e' : 'f'));
  }
}
// The seams catch the light along the ridge's two slopes.
line(p, 15, 4, 3, 22, 'd');
line(p, 16, 4, 28, 22, 'a');
// The door, flaps tied back.
for (let y = 11; y < 23; y++) {
  const hw = (y - 11) * 0.36 + 0.5;
  for (let x = 0; x < 32; x++) {
    const dx = Math.abs(x + 0.5 - cx);
    if (dx <= hw) p.p(x, y, K('p'));
    else if (dx <= hw + 1.2) p.p(x, y, K(x < cx ? 'd' : 'b'));
  }
}
p.r(14, 13, 4, 1, K('m'));
// The pole and its pennant; the guy ropes and pegs.
line(p, 15, 0, 15, 4, 'm');
line(p, 16, 0, 16, 3, 'l');
p.r(17, 0, 4, 1, K('y')).r(17, 1, 3, 1, K('x')).p(17, 2, K('x'));
line(p, 4, 15, 0, 22, 'l');
line(p, 27, 15, 31, 22, 'l');
p.r(0, 22, 1, 2, K('m')).r(31, 22, 1, 2, K('m'));
p.r(2, 23, 28, 1, K('k'));
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-tent', 32, 24, [p]);
