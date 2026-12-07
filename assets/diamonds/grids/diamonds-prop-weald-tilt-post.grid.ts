/**
 * `weald-tilt-post` (P3-DI-T12): the middle post of the tilt barrier in 9♦, under its rail: an oak post painted in
 * the lists' crimson and cream bands, an iron cap where the rail sits, a stone footing. 16×48 (the three cells from
 * the rail down to the causeway), `back`.
 */
import { art, KEY, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(16, 48);
for (let y = 2; y < 45; y++)
  for (let x = 5; x < 11; x++) {
    const band = Math.floor((y + x) / 4) % 2 === 0;
    const c = x === 5 ? (band ? 'd' : 'f') : x === 10 ? (band ? 'b' : 'e') : band ? 'c' : 'f';
    p.p(x, y, KEY[c]!);
  }
art(p, 4, 0, `
tuuvvut.
.tuuts..
`);
art(p, 3, 44, `
..tuuvut..
.tuvvuuts.
tuuuuuttss
stttttsss.
`);
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-tilt-post', 16, 48, [p]);
