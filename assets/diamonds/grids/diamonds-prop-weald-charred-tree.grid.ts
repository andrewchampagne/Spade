/**
 * `weald-charred-tree` (P3-DI-T12): a tree the Wildfire took in the burning ravine (7♦): a black trunk split by
 * cracks still glowing with embers, its broken limbs bare, ash round its roots. `idle` 2 (the embers pulse),
 * `idleGlow` the embers. 32×48, `back`, a dim torch glow.
 */
import { KEY, line, OUTLINE, Pix, propSheet } from '../propkit.ts';

const K = (c: string): number => KEY[c]!;
const base = new Pix(32, 48);
// The trunk, flaring into roots.
for (let y = 12; y < 48; y++) {
  const flare = y > 40 ? (y - 40) * 1.2 : 0;
  const x0 = Math.round(13 - flare - (y < 20 ? (20 - y) * 0.15 : 0));
  const x1 = Math.round(19 + flare);
  for (let x = x0; x <= x1; x++) base.p(x, y, K(x < x0 + 2 ? 'q' : x > x1 - 2 ? 'o' : 'p'));
}
// The limbs.
const LIMBS: readonly (readonly [number, number, number, number])[] = [
  [14, 14, 4, 3], [4, 3, 1, 0], [8, 8, 6, 12], [17, 13, 27, 4], [27, 4, 30, 1], [23, 8, 25, 12], [16, 12, 18, 0], [18, 4, 21, 2],
];
for (const [x0, y0, x1, y1] of LIMBS) {
  line(base, x0, y0, x1, y1, 'p');
  line(base, x0 + 1, y0, x1 + 1, y1, 'q');
}
base.r(6, 46, 20, 2, K('q'));
const CRACKS: readonly (readonly [number, number, number, number])[] = [[15, 20, 16, 27], [16, 27, 15, 31], [17, 34, 18, 40], [14, 38, 15, 43]];
const frames = [0, 1].map((f) => {
  const q = base.clone();
  for (const [x0, y0, x1, y1] of CRACKS) line(q, x0, y0, x1, y1, f ? 'Z' : 'z');
  q.p(16, 24, K('Z')).p(18, 37, K(f ? 'z' : 'Z')).p(10, 46, K('Z')).p(22, 46, K(f ? 'Z' : 'z'));
  return q.outline(OUTLINE);
});

export default propSheet('diamonds-prop-weald-charred-tree', 32, 48, frames);
