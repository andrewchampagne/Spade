/**
 * `firmament-belfry` (P3-SP-T22b; texture plan row 13: "bells in belfry frames"): a pearl-stone belfry standing in the
 * cloud, two piers under a gilt-banded lintel and a slate gable with a gilt cross; from the lintel a big bronze bell
 * hangs on a short bronze chain (no ropes anywhere: the user), a gold gleam down its lit flank, its clapper below the
 * lip. `idle` 4: the bell swings a pixel each way on its chain, the clapper trailing (background life). Stands on the
 * cell's floor. 32×48, `back`. Drawn new. `SPADES` only.
 */
import { art, ellipse, fill, K, OUTLINE, over, Pix, polygon, propSheet, sway, turned } from '../propkit.ts';

const W = 32;
const H = 48;
const CX = 16;

/** The still frame: piers, lintel, gable, cross and base. */
const frame = new Pix(W, H);
// The gilt cross on the gable.
art(frame, 13, 1, `
..f..
fffff
..f..
..e..
`);
// The slate gable: lit left slope, darker right, a cream eave along its foot.
fill(frame, polygon([[CX - 1, 5], [CX + 1, 5], [W - 1, 11], [1, 11]]), 'q');
fill(frame, polygon([[CX, 5], [CX + 1, 5], [W - 1, 11], [CX, 11]]), 'p');
for (let x = 2; x < W - 2; x++) frame.p(x, 10, K(x < CX ? 'g' : 'c'));
// The lintel: a cream top, a lavender face, a gilt string course.
art(frame, 1, 11, `
gggggggggggggggggggggggggggggg
dcccccccccccccccccccccccccbbba
ffffffffffffffffffffffffffeeee
`);
// The piers, lit left, each with a lancet slit in deep shade.
for (const px of [3, 25]) {
  for (let y = 14; y < 42; y++) [...'ggba'].forEach((c, i) => frame.p(px + i, y, K(c)));
  for (let y = 18; y < 26; y++) frame.p(px + 1, y, K('q'));
  frame.p(px + 1, 17, K('p'));
}
// The spandrels: the opening's head is a pointed arch.
fill(frame, (x, y) => y >= 14 && y <= 19 && x >= 7 && x <= 24 && Math.abs(x + 0.5 - CX) > 9 * Math.sqrt((y - 13) / 6), 'b');
// The stepped base.
art(frame, 0, 42, `
.gggggggggggggggggggggggggggggg.
.ccccccccccccccccccccccccccbbaa.
.bbbbbbbbbbbbbbbbbbbbbbbbbbaaaq.
gggggggggggggggggggggggggggggggg
cccccccccccccccccccccccccccbbbaa
aaaaaaaaaaaaaaaaaaaaaaaaaaaqqqqp
`);

/** The bell on its chain (drawn on its own so it can swing). */
const bell = new Pix(W, H);
for (let y = 14; y < 18; y++) bell.p(CX - 1, y, K(y % 2 ? 'm' : 'n')).p(CX, y, K(y % 2 ? 'n' : 'm'));
// Crown, waist and a flared lip (half-widths per row, from row 18), lit left with a gold gleam.
const HW = [3, 4, 5, 5, 5, 5, 5, 6, 6, 6, 7, 8];
const body = (x: number, y: number): boolean => {
  const k = y - 18;
  return k >= 0 && k < HW.length && Math.abs(x + 0.5 - CX) <= HW[k]!;
};
turned(bell, body, 'nnfnmmmm', 'n');
fill(bell, ellipse(CX - 2.5, 19.5, 1.2, 0.8), 'g');
// The lip: a bright band, the mouth's shadow under it, the clapper hanging below.
for (let x = CX - 8; x < CX + 8; x++) bell.p(x, 28, K(x < CX ? 'n' : 'm'));
for (let x = CX - 8; x < CX + 8; x++) bell.p(x, 29, K(x < CX - 5 || x > CX + 4 ? 'm' : 'p'));
bell.p(CX - 1, 30, K('m')).p(CX, 30, K('m')).p(CX - 1, 31, K('n')).p(CX, 31, K('m'));

const SWING = [0, 1, 0, -1];
const frames = SWING.map((dx) => over(frame.clone(), sway(bell, 17, 31, dx)).outline(OUTLINE));

export default propSheet('spades-prop-firmament-belfry', W, H, frames);
