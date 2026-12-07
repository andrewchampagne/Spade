/**
 * `weald-pavilion` (P3-DI-T12): the king's round pavilion by the royal stand (9♦): a peaked roof in azure and herald
 * gold gores under a gold finial and a crimson pennant, a scalloped crimson valance with gold trim, striped crimson
 * and cream walls, the door curtains tied back on the dark inside. 40×32, `back`.
 */
import { KEY, line, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(40, 32);
const K = (c: string): number => KEY[c]!;
const cx = 19.5;
// The roof: gores fanning from the apex (5 rows of curve at the eaves).
for (let y = 5; y < 16; y++) {
  const t = (y - 5) / 10;
  const hw = 2 + t * 17;
  for (let x = 0; x < 40; x++) {
    const dx = x + 0.5 - cx;
    if (Math.abs(dx) > hw) continue;
    const gore = Math.floor((dx / hw) * 4.5 + 9) % 2;
    const shade = dx > hw * 0.15;
    p.p(x, y, K(gore ? (shade ? 'x' : 'y') : shade ? 'h' : 'j'));
  }
}
// The valance: crimson scallops trimmed gold.
for (let x = 1; x < 39; x++) {
  p.p(x, 16, K('j'));
  p.p(x, 17, K(x > cx ? 'b' : 'c'));
  if ((x - 1) % 4 !== 3) p.p(x, 18, K(x > cx ? 'b' : 'c'));
  if ((x - 1) % 4 === 1) p.p(x, 19, K('h'));
}
// The walls: crimson and cream stripes, the far side in shade.
for (let y = 19; y < 32; y++)
  for (let x = 3; x < 37; x++) {
    if (y === 19 && (x - 1) % 4 === 1) continue;
    const stripe = Math.floor((x - 3) / 3) % 2;
    const shade = x > cx + 4;
    p.p(x, y, K(stripe ? (shade ? 'e' : 'f') : shade ? 'b' : 'c'));
  }
// The door and its tied-back curtains.
p.r(16, 22, 8, 10, K('p'));
p.r(17, 21, 6, 1, K('p'));
for (let y = 21; y < 32; y++) {
  const w = y < 26 ? 1 : 2;
  p.r(16 - w, y, w, 1, K('d')).r(24, y, w, 1, K('a'));
}
p.r(14, 26, 3, 1, K('j')).r(23, 26, 3, 1, K('h'));
// The finial and the pennant.
line(p, 19, 1, 19, 5, 'h');
line(p, 20, 1, 20, 5, 'j');
p.r(19, 0, 2, 1, K('j'));
p.r(21, 1, 5, 1, K('d')).r(21, 2, 4, 1, K('c')).r(21, 3, 2, 1, K('c'));
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-pavilion', 40, 32, [p]);
