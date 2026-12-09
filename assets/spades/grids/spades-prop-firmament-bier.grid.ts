/**
 * `firmament-bier` (P3-SP-T22b; texture plan row 13: "the funeral bier"): a fallen knight lies in state: a pearl
 * bier (a cream slab with a gilt band, a front of three sunk arches, the middle one carved with a ♠, on a stepped
 * foot) carries a body under a white shroud (head, crossed hands, knees and toes in its folds), a gilt-hilted sword
 * laid along it; a tall bronze candle stand burns at its head and its foot. `idle` 2 (the flames flicker),
 * `idleGlow` the flames. Stands on the cell's floor. 48×24, `back`, a warm glow. Drawn new. `SPADES` + the
 * universal glint.
 */
import { art, ellipse, K, line, OUTLINE, Pix, polygon, propSheet, type Inside } from '../propkit.ts';

const W = 48;
const H = 24;
const base = new Pix(W, H);

// The bier: slab, gilt band, a front of three sunk arches (a ♠ in the middle one), the stepped foot.
for (let x = 5; x <= 42; x++) base.p(x, 13, K('g')).p(x, 14, K(x < 39 ? 'c' : 'b')).p(x, 15, K(x < 39 ? 'f' : 'e'));
for (let y = 16; y <= 20; y++) for (let x = 7; x <= 40; x++) base.p(x, y, K(x >= 38 ? 'a' : x === 7 ? 'g' : 'c'));
for (const ax of [10, 20, 30]) {
  const arch: Inside = (x, y) => x >= ax && x < ax + 8 && y <= 20 && (y >= 18 || ellipse(ax + 4, 18, 4, 2.2)(x, y));
  for (let y = 16; y <= 20; y++) for (let x = ax; x < ax + 8; x++) if (arch(x, y)) base.p(x, y, K(arch(x - 1, y - 1) ? 'a' : 'q'));
}
art(base, 22, 16, `
..g..
.ggg.
ggggg
ggggg
..g..
`);
art(base, 5, 21, `
.gggggggggggggggggggggggggggggggggggg.
.ccccccccccccccccccccccccccccccccbbba.
aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaqqq
`);
// The shroud: head, chest with crossed hands, knees, toes; white on top, lavender in the folds hanging to the slab.
const SHROUD: Inside = (x, y) =>
  y <= 12 &&
  (ellipse(11.5, 10, 3.2, 3.4)(x, y) ||
    polygon([[13, 12.5], [14, 8], [24, 7.2], [29, 8.6], [33, 9.4], [37, 7.4], [39, 8.4], [40, 12.5]])(x, y) ||
    ellipse(19.5, 7.6, 2.6, 1.6)(x, y));
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    if (!SHROUD(x, y)) continue;
    const top = !SHROUD(x, y - 1);
    const second = !top && !SHROUD(x, y - 2);
    p(x, y, top ? 'w' : second ? 'd' : y >= 12 ? 'b' : 'c');
  }
for (const fx of [15, 19, 23, 27, 31, 35]) base.p(fx, 11, K('b')).p(fx, 12, K('a'));
base.p(12, 9, K('b')).p(13, 10, K('b'));
// The sword laid along the body: a gilt cross-hilt on the chest, the blade toward the feet.
line(base, 21, 9, 34, 9, 'b');
line(base, 21, 10, 33, 10, 'a');
art(base, 17, 7, `
.f..
ffff
.e..
.e..
`);
// The candle stands at the head and the foot: a tripod, a bronze shaft, a drip pan, a white candle.
for (const sx of [1, 44]) {
  art(base, sx, 21, `
.n.
nmm
n.m
`);
  for (let y = 9; y < 21; y++) base.p(sx + 1, y, K('n'));
  base.p(sx, 8, K('n')).p(sx + 1, 8, K('n')).p(sx + 2, 8, K('m'));
  for (let y = 4; y < 8; y++) base.p(sx, y, K('w')).p(sx + 1, y, K('c'));
}
function p(x: number, y: number, c: string): void {
  base.p(x, y, K(c));
}

const FLAME = [`
.T
GF
F.
`, `
T.
FG
.F
`];
const frames = [0, 1].map((f) => {
  const q = base.clone();
  art(q, 1, 1, FLAME[f]!);
  art(q, 44, 1, FLAME[1 - f]!);
  return q.outline(OUTLINE);
});

export default propSheet('spades-prop-firmament-bier', W, H, frames);
