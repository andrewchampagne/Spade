/**
 * `firmament-fallen-bell` (P3-SP-T22b; the stream's own prop beside texture plan row 13): a great bronze bell fallen
 * from a broken belfry, sitting on its lip half sunk in a cloud drift, a crack down its flank, a gold gleam on its
 * shoulder, its broken crown loop; the clapper lies where it fell beside it. Stands on the cell's floor. 32×24,
 * `back`, still. Drawn new. `SPADES` only.
 */
import { ellipse, fill, K, line, OUTLINE, Pix, propSheet, turned, type Inside } from '../propkit.ts';

const W = 32;
const H = 24;
const CX = 14;
const p = new Pix(W, H);

/** Half-widths per row from the crown (row 3) to the lip: a dome, a waist, the flare. */
const HW = [3, 5, 6, 6.5, 6.5, 6.5, 6.6, 6.8, 7.1, 7.5, 8, 8.6, 9.3, 10.1, 11, 11.6, 11.8, 11.8, 11.8, 11.8, 11.8];
const BELL: Inside = (x, y) => {
  const k = y - 3;
  return k >= 0 && k < HW.length && Math.abs(x + 0.5 - CX) <= HW[k]!;
};
// The crown loop, snapped on one side.
fill(p, (x, y) => y <= 2 && ((x === CX - 2 && y >= 1) || (y === 0 && x >= CX - 2 && x <= CX)), 'm');
p.p(CX + 1, 2, K('m')).p(CX + 1, 1, K('n'));
turned(p, BELL, 'nnfnnmmmmm', 'n');
fill(p, ellipse(CX - 4, 6.5, 1.6, 1.1), 'g');
// The rings: one under the shoulder, the sound-bow above the lip.
for (const y of [7, 17]) for (let x = 0; x < W; x++) if (BELL(x, y)) p.p(x, y, K(x < CX - 2 ? 'f' : 'm'));
// The crack down its flank.
line(p, 17, 8, 18, 11, 'p');
line(p, 18, 11, 17, 14, 'p');
line(p, 17, 14, 19, 18, 'p');
// The clapper where it fell: a bronze ball on a short shank.
fill(p, ellipse(28.5, 19.5, 2.2, 2), 'm');
p.p(27, 18, K('n')).p(28, 18, K('n')).p(25, 20, K('m')).p(26, 20, K('m'));
// The cloud drift over its lip: white crowns, lavender undersides.
const PUFFS: readonly [number, number, number, number][] = [[2, 21.4, 3.4, 3], [8, 22.2, 3.8, 3], [14, 21.6, 3.6, 3], [20, 22.4, 3.6, 2.8], [26, 21.6, 3.8, 3], [31, 22.2, 3, 2.8]];
const CLOUD: Inside = (x, y) => y <= 23 && (y === 23 || PUFFS.some(([cx, cy, rx, ry]) => ellipse(cx, cy, rx, ry)(x, y)));
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    if (!CLOUD(x, y)) continue;
    const depth = [1, 2, 3].findIndex((d) => !CLOUD(x, y - d));
    p.p(x, y, K(depth === 0 ? 'w' : depth === 1 ? 'd' : y >= 23 ? 'b' : 'c'));
  }
fill(p, (x, y) => y === 23 && CLOUD(x, y) && x % 5 === 1, 'a');
p.outline(OUTLINE);

export default propSheet('spades-prop-firmament-fallen-bell', W, H, [p]);
