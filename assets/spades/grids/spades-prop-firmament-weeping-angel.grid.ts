/**
 * `firmament-weeping-angel` (P3-SP-T22b; texture plan row 13: "a weeping angel plinth"): a pearl angel on a plinth,
 * its head bowed into its hands, the sleeves of its robe falling from its raised arms, its wings folded high behind
 * it (tips over its head, the lit wing cream, the far one lavender), the robe pooling on a corniced plinth carved
 * with a ♠. A mourner of the Firmament's graves, never a foe (the foes are ink). Stands on the cell's floor.
 * 24×48, `back`, still. Drawn new. `SPADES` only.
 */
import { art, ellipse, K, line, OUTLINE, Pix, polygon, propSheet, turned, type Inside } from '../propkit.ts';

const W = 24;
const H = 48;
const p = new Pix(W, H);

/** Pixels just outside `shape` that something already covers take letter `c` (an inner contour). */
function contour(shape: Inside, c: string): void {
  const hits: [number, number][] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (!shape(x, y) && p.get(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => shape(x + dx!, y + dy!))) hits.push([x, y]);
  for (const [x, y] of hits) p.p(x, y, K(c));
}

// The wings, folded high behind: the near one lit cream at its leading edge, the far one in lavender shade.
const LW = polygon([[9, 16], [5, 2], [4, 4], [2, 12], [2, 22], [4, 30], [6, 33], [8, 24]]);
const RW = polygon([[15, 16], [19, 2], [20, 4], [22, 12], [22, 22], [20, 30], [18, 33], [16, 24]]);
turned(p, LW, 'gccb', 'g');
turned(p, RW, 'cbba', 'c');
for (const [y0, y1] of [[9, 12], [14, 17], [19, 22], [24, 27]] as const) {
  line(p, 3, y0, 6, y1, 'b');
  line(p, W - 4, y0, W - 7, y1, 'a');
}
// The robe from the shoulders to the plinth, its folds falling straight.
const ROBE = polygon([[8, 15], [16, 15], [17, 25], [19, 37], [5, 37], [7, 25]]);
contour(ROBE, 'q');
turned(p, ROBE, 'gccbba', 'g');
line(p, 9, 26, 8, 36, 'g');
line(p, 12, 22, 12, 36, 'b');
line(p, 15, 25, 16, 36, 'a');
// The sleeves falling from the raised forearms.
const LS = polygon([[7, 15], [11, 17], [10, 27], [6, 25]]);
const RS = polygon([[17, 15], [13, 17], [14, 27], [18, 25]]);
contour(LS, 'a');
contour(RS, 'q');
turned(p, LS, 'gcb');
turned(p, RS, 'cba');
line(p, 8, 19, 8, 24, 'b');
line(p, 16, 19, 16, 24, 'q');
// The bowed head under its veil, the hands over its face.
const HEAD = ellipse(12, 12.5, 2.6, 2.8);
contour(HEAD, 'a');
turned(p, HEAD, 'cbba', 'c');
art(p, 9, 13, `
.dw..
dwwdc
.ddc.
`);
// The plinth: a cornice, a die carved with a sunk ♠, a base.
art(p, 0, 37, `
..gggggggggggggggggggg..
..dcccccccccccccccbbba..
...ggggggggggggggggba...
...cccccccccccccccbba...
...cccccccccccccccbba...
...cccccccccccccccbba...
...cccccccccccccccbba...
...bbbbbbbbbbbbbbbbaa...
.gggggggggggggggggggggg.
.ccccccccccccccccccbbaa.
.aaaaaaaaaaaaaaaaaaaqqq.
`);
art(p, 9, 39, `
..a..
.aaa.
aaaaa
aaaaa
..a..
.aaa.
`);
p.outline(OUTLINE);

export default propSheet('spades-prop-firmament-weeping-angel', W, H, [p]);
