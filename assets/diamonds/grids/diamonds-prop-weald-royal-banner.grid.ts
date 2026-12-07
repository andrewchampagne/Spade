/**
 * `weald-royal-banner` (P3-DI-T12): the king's standard, the landmark of the lists. A gilded pole under a crown finial,
 * a gold-bordered crimson field with the gold crown over the gold ♦, a swallowtail edged in gold. `idle` 4: it sways
 * (the tail 1 px each way). 24×56, `back`.
 */
import { art, KEY, OUTLINE, over, Pix, propSheet, sway } from '../propkit.ts';

const W = 24;
const H = 56;
const pole = new Pix(W, H);
art(pole, 0, 0, `
j.jj.j
jjjjjj
hcjjch
.hhhh.
..jh..
..jh..
`);
pole.r(2, 6, 1, 47, KEY['j']!).r(3, 6, 1, 47, KEY['h']!);
pole.r(3, 7, 20, 1, KEY['h']!).r(3, 6, 20, 1, KEY['j']!).p(23, 6, KEY['j']!).p(23, 7, KEY['h']!);
art(pole, 0, 52, `
.tuuut.
tuvvuut
tuuuuts
stttsss
`);

const cloth = new Pix(W, H);
const FIELD = 'bcdcbcdccbcdcbc';
art(cloth, 5, 8, 'hjjjjjjjjjjjjjjjh');
for (let y = 9; y < 44; y++) art(cloth, 5, y, `h${FIELD}h`);
art(cloth, 5, 44, 'hhhhhhhhhhhhhhhhh');
// The swallowtail: a V notch edged in gold.
for (let r = 0; r < 6; r++) {
  const y = 45 + r;
  for (let c = 0; c < 17; c++) {
    const d = Math.abs(c - 8);
    const edge = c === 0 || c === 16 || d === r + 1;
    if (d <= r || (r === 5 && d > 6)) continue;
    art(cloth, 5 + c, y, edge ? 'h' : FIELD[(c + 14) % 15]!);
  }
}
art(cloth, 10, 13, `
j..j..j
jj.j.jj
jjjjjjj
hchyhch
`);
art(cloth, 10, 20, `
...j...
..jjh..
.jjjhh.
jjjjhhh
.jjhhh.
..jhh..
...h...
`);

const frames = [0, 1, 0, -1].map((dx) => over(pole.clone(), sway(cloth, 10, 50, dx)).outline(OUTLINE));

export default propSheet('diamonds-prop-weald-royal-banner', W, H, frames);
