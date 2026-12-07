/**
 * `weald-banner` (P3-DI-T12; DESIGN_BIBLE §12.4 "banners"; BIOME_KIT §3 background life): a war banner on an ash pole
 * stood in a cairn, a gold spear-finial, an azure chief over a gold band, the crimson field with the gold ♦, a
 * swallowtail. `idle` 4: the field sways in the wind (the tail 1 px each way). 16×40, `back`.
 */
import { art, KEY, OUTLINE, over, Pix, propSheet, sway } from '../propkit.ts';

const W = 16;
const H = 40;
const pole = new Pix(W, H);
art(pole, 1, 0, `
.jj.
.jj.
hjjh
.hh.
`);
pole.r(2, 4, 1, 34, KEY['n']!).r(3, 4, 1, 34, KEY['m']!);
pole.r(3, 5, 12, 1, KEY['m']!).p(15, 5, KEY['j']!);
art(pole, 0, 36, `
.tuut.
tuvuut
stuutts
`);

const cloth = new Pix(W, H);
art(cloth, 5, 6, `
xyyyyyyyx
xyxyyyxyx
hjjjjjjjh
`);
for (let y = 9; y < 28; y++) art(cloth, 5, y, 'bcdbcdcba');
art(cloth, 5, 28, `
bcdb.dcba
.cdb.dcb.
.cd...cb.
..b...b..
`);
art(cloth, 7, 12, `
..j..
.jjh.
.jjh.
jjjhh
.jhh.
.jhh.
..h..
`);

const frames = [0, 1, 0, -1].map((dx) => over(pole.clone(), sway(cloth, 8, 31, dx)).outline(OUTLINE));

export default propSheet('diamonds-prop-weald-banner', W, H, frames);
