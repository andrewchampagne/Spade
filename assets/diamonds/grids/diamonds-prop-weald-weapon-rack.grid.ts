/**
 * `weald-weapon-rack` (P3-DI-T12; DESIGN_BIBLE §12.4 "weapon racks"): an oak rack, a spear, two swords and a bearded
 * axe stood in its trough against the top rail, an azure buckler with a gold ♦ boss leant against its foot. 32×24,
 * `back`.
 */
import { art, KEY, line, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(32, 24);
// Posts and the top rail (behind the weapons).
for (const x of [1, 29]) p.r(x, 3, 1, 19, KEY['m']!).r(x + 1, 3, 1, 19, KEY['l']!).r(x, 2, 2, 1, KEY['n']!);
p.r(1, 5, 30, 1, KEY['n']!).r(1, 6, 30, 1, KEY['l']!);
// The spear.
art(p, 5, 0, `
.w.
vwu
vwu
.v.
.h.
`);
line(p, 6, 5, 6, 18, 'm');
// Two swords, hilts up.
for (const x of [9, 21]) {
  art(p, x, 1, `
..j..
..l..
..m..
tuvut
..wu.
`);
  for (let y = 6; y < 18; y++) art(p, x + 2, y, y < 11 ? 'vu' : y < 15 ? 'vt' : 'ut');
}
// The bearded axe.
line(p, 16, 1, 16, 18, 'm');
art(p, 15, 1, `
.nuv
.mtvw
tmtuvw
tmtuvw
.muvw
.muv
`);
// The trough (in front) and the feet.
p.r(0, 17, 32, 1, KEY['n']!).r(0, 18, 32, 2, KEY['m']!).r(0, 20, 32, 1, KEY['l']!);
for (let x = 2; x < 30; x += 5) p.p(x, 19, KEY['l']!);
art(p, 0, 21, `
klmk........................kmlk
kllmk......................kmllk
`);
// The buckler.
art(p, 21, 14, `
..hjjjh..
.hxxyxxh.
hxxyyyxxh
hxyyjyyxh
hxyjjjyxh
hxyyjyyxh
hxxyyyxxh
.hxxxxxh.
..hhhhh..
`);
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-weapon-rack', 32, 24, [p]);
