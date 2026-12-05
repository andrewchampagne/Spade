/** ♣ prop `crystal-geode` (32×24, actor): a split stone mound bristling with violet shards; their spines glow faintly. */
import { crystal, EMISSIVE, K, propSheet } from '../propkit.ts';
import { Pix } from '../../core/gridkit.ts';

const p = new Pix(32, 24);
crystal(p, 16, 20, 18, 6);
crystal(p, 10, 20, 11, 4);
crystal(p, 22, 20, 13, 5);
crystal(p, 5, 21, 6, 3);
crystal(p, 27, 21, 7, 3);
// The stone shell around the shards' roots: a low mound, lit on top.
for (let x = 2; x < 30; x++) {
  const d = Math.abs(x - 15.5) / 14;
  const top = 23 - Math.round(4 * Math.sqrt(Math.max(0, 1 - d * d)));
  for (let y = top; y < 24; y++) p.p(x, y, y === top ? K['w']! : y === top + 1 ? K['v']! : K['u']!);
}
p.r(9, 19, 14, 1, K['i']!).p(8, 20, K['i']!).p(23, 20, K['i']!);
p.outline(K['o']!);

export default propSheet('clubs-prop-crystal-geode', [p], new Set([...EMISSIVE, K['z']!]));
