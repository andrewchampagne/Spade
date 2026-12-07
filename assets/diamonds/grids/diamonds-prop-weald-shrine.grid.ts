/**
 * `weald-shrine` (P3-DI-T12): the hermit's wayside shrine on the ravine's lip (7♦): a pointed stone niche on a
 * plinth, inside it a little rose-gold ♦ and a candle, crimson roses left at its foot. `idle` 2 (the candle
 * flickers), `idleGlow` the flame and the ♦'s gleam. 16×24, `back`, a warm glow.
 */
import { art, KEY, OUTLINE, Pix, propSheet } from '../propkit.ts';

const K = (c: string): number => KEY[c]!;
const base = new Pix(16, 24);
art(base, 2, 0, `
.....vv.....
....vwwu....
...vwvvut...
..vwvuuuut..
.vwvu..uuut.
.vwu....uut.
.vu......ut.
.vu......ut.
.vu......ut.
.vu......ut.
.vu......ut.
.vu......ut.
.vu......ut.
.vuuuuuuuut.
uvvvvvvvvvut
tuuuuuuuuuts
`);
base.r(4, 5, 6, 8, K('p')).r(5, 4, 4, 1, K('p'));
// The plinth and the roses.
base.r(3, 16, 10, 6, K('u')).r(3, 16, 10, 1, K('v')).r(10, 17, 3, 5, K('t'));
base.r(2, 22, 12, 2, K('t')).r(2, 22, 12, 1, K('u'));
art(base, 2, 20, `
dc.......bc.
cbd.....cdb.
`);
// The ♦ idol.
art(base, 5, 7, `
.G.
GgF
.f.
`);
const FLAME = [
  `
.Z
ZF
.f
.f
`,
  `
Z.
ZF
.f
.f
`,
];
const frames = FLAME.map((f) => art(base.clone(), 8, 9, f).outline(OUTLINE));

export default propSheet('diamonds-prop-weald-shrine', 16, 24, frames);
