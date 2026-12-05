/**
 * ♣ prop `sanctum-crystals` (32×32, back; the Ace sanctum's grotto, P3-CL-T20): a cluster of pale cyan crystals on a
 * stone foot, the sanctum's answer to the violet `crystal-geode`. Teal inner faces, pale-teal outer faces, the spines
 * lit biolume-white and glowing; a glint on the tallest tip.
 */
import { EMISSIVE, K, propSheet } from '../propkit.ts';
import { Pix } from '../../core/gridkit.ts';

/** A cyan shard: full width for its lower half, tapering to a 1-px tip; teal left face, a lit spine, pale right face. */
function shard(p: Pix, cx: number, base: number, h: number, w: number, lean = 0): void {
  for (let i = 0; i < h; i++) {
    const half = Math.max(0, Math.round((w / 2) * Math.min(1, (h - i) / (h * 0.55))));
    const x0 = cx + Math.round((lean * i) / h);
    for (let x = x0 - half; x <= x0 + half; x++) p.p(x, base - 1 - i, x < x0 ? K['n']! : x === x0 ? K['t']! : K['q']!);
  }
}

const p = new Pix(32, 32);
shard(p, 9, 28, 13, 4, -3);
shard(p, 23, 28, 16, 4, 3);
shard(p, 16, 28, 26, 6);
shard(p, 4, 29, 7, 3, -2);
shard(p, 28, 29, 8, 3, 2);
shard(p, 12, 29, 6, 2);
p.p(16, 1, K['h']!);
// The stone foot the cluster grows from: a low mound, lit on top.
for (let x = 1; x < 31; x++) {
  const d = Math.abs(x - 15.5) / 15;
  const top = 31 - Math.round(4 * Math.sqrt(Math.max(0, 1 - d * d)));
  for (let y = top; y < 32; y++) if (!p.get(x, y)) p.p(x, y, y === top ? K['w']! : y === top + 1 ? K['v']! : K['u']!);
}
p.outline(K['o']!);

export default propSheet('clubs-prop-sanctum-crystals', [p], EMISSIVE);
