/**
 * `firmament-mourning-candles` (P3-SP-T22b; texture plan row 13: "mourning candles"; BIBLE §12.3): a tenebrae hearse,
 * the mourners' candle stand: a bronze triangle on a knopped post and a tripod foot, seven white wax candles along its
 * slopes; five still burn with pearl flames, two are snuffed and trail a thread of smoke. `idle` 2 (the flames
 * flicker, the smoke curls), `idleGlow` the flames. Bigger and barer than the `lantern` skin's candle cluster
 * (`spades-props`), so they never read as the light source. Stands on the cell's floor. 24×32, `back`, a warm glow.
 * Drawn new. `SPADES` + the universal glint.
 */
import { art, K, line, OUTLINE, Pix, propSheet } from '../propkit.ts';

const W = 24;
const H = 32;
const base = new Pix(W, H);
// The tripod foot and the knopped post.
art(base, 6, 28, `
....nnmm....
..nnm..mmm..
.nm......mm.
nm........mm
`);
for (let y = 18; y < 28; y++) base.p(11, y, K('n')).p(12, y, K('m'));
for (const y of [21, 25]) base.p(10, y, K('n')).p(11, y, K('f')).p(12, y, K('m')).p(13, y, K('m'));
// The triangle: lit left slope, darker right, a crossbar along its foot.
line(base, 2, 18, 11, 9, 'n');
line(base, 2, 19, 11, 10, 'm');
line(base, 12, 9, 21, 18, 'm');
line(base, 12, 10, 21, 19, 'm');
line(base, 2, 18, 21, 18, 'n');
line(base, 3, 19, 20, 19, 'm');
/** The candles: their feet on the bars (x, the row the wax stands on), and whether each still burns. */
const CANDLES: readonly [number, number, boolean][] = [
  [2, 17, false], [5, 14, true], [8, 11, true], [11, 8, true], [14, 11, true], [17, 14, false], [20, 17, true],
];
for (const [x, y] of CANDLES) for (let k = 0; k < 4; k++) base.p(x, y - k, K('w')).p(x + 1, y - k, K('c'));
for (const [x, y] of CANDLES) base.p(x + 1, y - 3, K('b'));

const FLAME = [
  [`
.T
GF
F.
`, `
T.
FG
.F
`],
];
const SMOKE = [`
.b
b.
.c
`, `
b.
.c
c.
`];

const frames = [0, 1].map((f) => {
  const p = base.clone();
  for (const [x, y, lit] of CANDLES) if (lit) art(p, x, y - 6, FLAME[0]![(f + x) % 2]!);
  p.outline(OUTLINE);
  // The smoke over the snuffed wicks, drawn after the outline (a thread of haze, not an object).
  for (const [x, y, lit] of CANDLES) if (!lit) art(p, x, y - 6, SMOKE[(f + x) % 2]!);
  return p;
});

export default propSheet('spades-prop-firmament-mourning-candles', W, H, frames);
