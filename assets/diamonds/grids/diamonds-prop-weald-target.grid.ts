/**
 * `weald-target` (P3-DI-T12): an archery butt on its easel, a straw rim, the cream, azure and crimson rings round a
 * gold heart, two arrows stuck in it. 24×24, `back`.
 */
import { art, KEY, line, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(24, 24);
line(p, 12, 10, 12, 23, 'k');
line(p, 6, 9, 2, 23, 'm');
line(p, 7, 9, 3, 23, 'l');
line(p, 17, 9, 21, 23, 'm');
line(p, 16, 9, 20, 23, 'l');
for (let y = 0; y < 18; y++)
  for (let x = 3; x < 21; x++) {
    const dx = x - 11.5;
    const dy = y - 8.5;
    const d = Math.hypot(dx, dy);
    const lit = dx + dy < 0;
    const c = d < 1.6 ? 'j' : d < 3.4 ? (lit ? 'd' : 'c') : d < 5.2 ? (lit ? 'y' : 'x') : d < 7 ? (lit ? 'f' : 'e') : d < 8 ? 'h' : '';
    if (c) p.p(x, y, KEY[c]!);
  }
// Two arrows in the face, fletched crimson and cream.
line(p, 8, 6, 5, 3, 'm');
art(p, 3, 1, `
fc.
cf.
`);
line(p, 15, 11, 19, 8, 'm');
art(p, 19, 6, `
.cf
fc.
`);
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-target', 24, 24, [p]);
