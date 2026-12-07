/**
 * `weald-fallen-knight` (P3-DI-T12; DESIGN_BIBLE §12.4 "fallen knights"): a knight who sat down against the wall and
 * never rose, his helm off and his bare head bowed (T28: the knights more human), his crimson kite shield with the
 * gold ♦ propped on his knees, his sword planted at his feet with a torn pennon on its cross. The levels lay one by
 * every secret, so it reads as a marker (and 2♦'s landmark by the gate). 32×16, `back`.
 */
import { art, OUTLINE, Pix, propSheet } from '../propkit.ts';

const p = new Pix(32, 16);
// The sword, planted in a little mound, and its pennon.
art(p, 25, 1, `
..j..
..m..
..l..
tuvut
..wu.
..vu.
..vu.
..vt.
..vt.
..ut.
..ut.
..ut.
..ut.
..ut.
.kutk
`);
art(p, 29, 5, `
cb.
dcb
.cb
..b
.b.
`);
// His bare head bowed over the shield (the helm off: T28, "more human"): dark hair, a rose-gold face in shadow, a
// beard; the mail coif pushed back round his neck.
art(p, 6, 1, `
.kkkl.
klllkk
klleek
kleenk
.lenmk
.knnk.
`);
art(p, 5, 6, `
tuvvut
`);
// The body, leaning on the wall behind; the gauntlet at rest by the shield.
art(p, 3, 7, `
.tuvvtsst
tuuvvutut
tuuvuutut
stuuuutut
sbccbbtut
sbcbbbtut
sbbbbsttuu
sbbbbsssstt
sstttttttttts
`);
// The greaves and sabatons beyond the shield.
art(p, 20, 11, `
....t
...tu
...uv
.tuvu
stttt
`);
// The shield on his knees.
art(p, 13, 6, `
tuuuvuuut
ubbbjbbbt
ubbjjhbbt
ubbjjhbbt
ubjjjhhbt
ubbjhhbbt
ubbjhhbbt
.ubbhbbt.
..ubbbt..
...utt...
`);
p.outline(OUTLINE);

export default propSheet('diamonds-prop-weald-fallen-knight', 32, 16, [p]);
