/**
 * The Mossback's geode shell (P3-AN-T05; BIBLE §12.7 projectiles): 12×12, a rough slate stone split by a seam of glowing
 * crystal, a glint on its lit shoulder, a 1-px dark outline. Three frames: it tumbles as it flies (the view cycles
 * `fly/0–2` for shots in its `SHOT_ATLAS`). Its own shape among the ♣ shots: the Hulk's shard is a violet splinter, the
 * Monk's orb amber. The atlas key `proj-clubs-mossback-shell` is the view's shot texture key for sprite
 * `clubs-mossback-shell`.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, rad, sdf, type Lit } from '../../core/animkit.ts';

const N = 12;
const r = CLUBS.ramps;
const palette = [
  '#000000', r['void']![1]!, r['stone']![0]!, r['stone']![1]!, r['stone']![2]!, r['stone']![3]!,
  r['crystal']![0]!, r['crystal']![1]!, r['crystal']![2]!, UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const S0 = 2;
const S1 = 3;
const S2 = 4;
const S3 = 5;
const C0 = 6;
const C1 = 7;
const C2 = 8;
const X = 9;

function shell(spin: number): string[] {
  const cv = new Canvas(N, N);
  const cx = N / 2;
  const cy = N / 2;
  // A lumpy stone: a circle with two knuckles.
  const a = rad(spin);
  const lump = sdf.smooth(
    1.2,
    sdf.circle(cx, cy, 4.3),
    sdf.circle(cx + Math.cos(a + 2.2) * 2.4, cy - Math.sin(a + 2.2) * 2.4, 2.6),
    sdf.circle(cx + Math.cos(a - 1.9) * 2.6, cy - Math.sin(a - 1.9) * 2.6, 2.2),
  );
  cv.part(lump, (l: Lit) => (l.rim > 0.6 && l.d > -1.05 ? S3 : l.light > 0.72 ? S2 : l.light > 0.4 ? S1 : S0), { depth: 2.5 });
  // The crystal seam through it, turned with the tumble: dark at its ends, lit and hot at its heart.
  const dx = Math.cos(a);
  const dy = -Math.sin(a);
  const seam = (x: number, y: number): number => Math.abs((x - cx) * -dy + (y - cy) * dx) - 1.1;
  cv.part((x, y) => Math.max(seam(x, y), lump(x, y) + 0.6), (l) => {
    const along = Math.abs((l.x + 0.5 - cx) * dx + (l.y + 0.5 - cy) * dy);
    return along < 1.2 ? C2 : along < 2.6 ? C1 : C0;
  }, { depth: 1 });
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The glint on the lit shoulder.
  cv.set(Math.round(cx + 1.6), Math.round(cy - 2.6), X);
  return cv.rows();
}

const sheet: GridSheet = { id: 'proj-clubs-mossback-shell', palette, frameW: N, frameH: N, clips: { fly: [shell(20), shell(80), shell(140)] } };

export default sheet;
