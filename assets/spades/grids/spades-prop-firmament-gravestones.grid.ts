/**
 * `firmament-gravestones` (P3-SP-T22b; texture plan row 13): three graves in a cloud drift: a round-topped headstone
 * worn grey (its lines of lettering, a crack), a tall pearl stele crowned with the ♠, and a leaning cross; cloud
 * tufts (white crowns, lavender undersides) swallow their feet. 6♠'s drifting graves, the yards of 2♠ and 10♠.
 * Stands on the cell's floor. 32×24, `back`, still. Drawn new. `SPADES` only.
 */
import { ellipse, fill, K, line, OUTLINE, Pix, polygon, propSheet, turned, type Inside } from '../propkit.ts';

const W = 32;
const H = 24;
const p = new Pix(W, H);

// The headstone: round-topped, worn grey, two lines of lettering and a crack.
const STONE: Inside = (x, y) => (x >= 2 && x <= 9 && y >= 12 && y <= 21) || ellipse(6, 12.5, 4, 4)(x, y);
turned(p, STONE, 'cbbbaa', 'd');
line(p, 4, 14, 7, 14, 'a');
line(p, 4, 16, 6, 16, 'a');
line(p, 8, 9, 7, 12, 'q');
p.p(7, 13, K('q'));
// The ♠ stele: a pearl shaft crowned with the pip (its lobes cleft round the stem).
const PIP_ROWS = [
  '.....##.....',
  '....####....',
  '...######...',
  '..########..',
  '.##########.',
  '############',
  '############',
  '############',
  '.####..####.',
  '..##.##.##..',
  '.....##.....',
];
const PIP: Inside = (x, y) => PIP_ROWS[y - 1]?.[x - 10] === '#';
const SHAFT: Inside = (x, y) => x >= 14 && x <= 17 && y >= 12 && y <= 21;
const FOOT: Inside = (x, y) => x >= 12 && x <= 19 && y >= 18 && y <= 21;
turned(p, (x, y) => SHAFT(x, y) || FOOT(x, y), 'ggcba', 'g');
turned(p, PIP, 'ggggcbba', 'g');
p.p(14, 4, K('w')).p(13, 5, K('w')).p(12, 6, K('d'));
line(p, 15, 12, 16, 12, 'e');
line(p, 15, 14, 16, 14, 'e');
// The leaning cross.
const POST = polygon([[24.5, 22], [27.5, 22], [28.5, 5], [26.5, 5]]);
const ARM = polygon([[22.5, 9], [31, 9.6], [31, 11.6], [22.5, 11]]);
turned(p, (x, y) => POST(x, y) || ARM(x, y), 'cbba', 'c');
// The cloud drift over their feet: white crowns, lavender undersides.
const PUFFS: readonly [number, number, number, number][] = [[2, 21.6, 3.4, 3], [8, 22.4, 3.6, 2.8], [13, 21.4, 3.6, 3.2], [19, 22.2, 3.4, 2.8], [24, 21.2, 3.8, 3.2], [30, 22, 3.4, 3]];
const CLOUD: Inside = (x, y) => y <= 23 && (y === 23 || PUFFS.some(([cx, cy, rx, ry]) => ellipse(cx, cy, rx, ry)(x, y)));
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    if (!CLOUD(x, y)) continue;
    const depth = [1, 2, 3].findIndex((d) => !CLOUD(x, y - d));
    p.p(x, y, K(depth === 0 ? 'w' : depth === 1 ? 'd' : y >= 23 ? 'b' : 'c'));
  }
fill(p, (x, y) => y === 23 && CLOUD(x, y) && x % 5 === 2, 'a');
p.outline(OUTLINE);

export default propSheet('spades-prop-firmament-gravestones', W, H, [p]);
