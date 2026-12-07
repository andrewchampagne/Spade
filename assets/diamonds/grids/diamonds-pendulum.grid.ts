/**
 * ♦ Pendulum Axe (`pendulum`, DESIGN_BIBLE §12.4, docs/BIOME_KIT.md §4): a crescent blade on an iron haft, hung from an
 * iron bracket. 152×80 frames, the pivot at the frame's top centre (column 76, row 2), the blade's centre 4 tiles
 * (64 px) below it. One clip per drawn angle, `swing0` … `swing28` = −70° … +70° in 5° steps (sprites are never rotated
 * at runtime: every angle is painted here); `idle` is the hanging axe (0°). The two end clips carry the glint on the
 * blade's honed edge (§4: "the blade glints at each end of its swing"). Rasterised from the shape below, so every angle
 * is the same axe. Drawn new. `DIAMONDS` + the universal glint.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const W = 152;
const H = 80;
const PX = 76;
const PY = 2;
const r = DIAMONDS.ramps;
const st = r['steel']!;
const palette = ['#000000', r['shadow']![0]!, st[0]!, st[1]!, st[2]!, st[3]!, st[4]!, r['foliage']![2]!, r['roseGold']![1]!, UNIVERSAL.ramps['glint']![0]!];
/** Indices: 1 outline · 2–6 steel dark → light · 7 crimson inlay · 8 rose-gold · 9 glint. */
const OUT = 1;
const [S0, S1, S2, S3, S4] = [2, 3, 4, 5, 6];
const INLAY = 7;
const ROSE = 8;
const GLINT = 9;

/** The axe in its own frame: `u` down the haft from the pivot, `v` across it (px). */
const A = { u: 53, r: 17 }; // the blade's outer disc (its honed edge is this circle's lower arc)
const B = { u: 41, r: 22 }; // the disc cut out of it (the crescent's inner curve)

function shade(u: number, v: number): number {
  const da = Math.hypot(u - A.u, v);
  const db = Math.hypot(u - B.u, v);
  // The crescent blade.
  if (da <= A.r && db > B.r && u > A.u - 1) {
    if (da > A.r - 1.3) return S4; // the honed edge
    if (db < B.r + 1.2) return S1; // the inner curve, in shadow
    if (Math.abs(v) < 1.6 && u > 64 && u < 68) return INLAY; // a crimson lozenge at its heart
    return da > A.r - 3 ? S3 : S2;
  }
  // The socket clasping the blade.
  if (u >= 57 && u <= 64 && Math.abs(v) <= 2.6) return u <= 58 ? S0 : S1;
  // The haft: an iron bar, lit on one side.
  if (u >= 3 && u < 57 && Math.abs(v) <= 1.05) return v < 0 ? S2 : S0;
  // The ring at the pivot.
  const d = Math.hypot(u, v);
  if (d >= 1.4 && d <= 3.1) return S1;
  return 0;
}

function axe(deg: number, glint: boolean): Pix {
  const a = (deg * Math.PI) / 180;
  const [sa, ca] = [Math.sin(a), Math.cos(a)];
  const p = new Pix(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - PX;
      const dy = y + 0.5 - PY;
      const c = shade(dx * sa + dy * ca, dx * ca - dy * sa);
      if (c) p.p(x, y, c);
    }
  // The bracket bolted under the stone (it never swings).
  p.r(PX - 5, 0, 10, 1, S0).r(PX - 4, 1, 8, 1, S1);
  p.outline(OUT);
  if (glint) {
    // A star on the edge at the blade's lowest point (it leads the swing back).
    const gx = Math.round(PX + (A.u + A.r - 2) * sa);
    const gy = Math.round(PY + (A.u + A.r - 2) * ca);
    p.p(gx, gy, GLINT).p(gx - 1, gy, ROSE).p(gx + 1, gy, ROSE).p(gx, gy - 1, ROSE).p(gx, gy + 1, ROSE);
  }
  return p;
}

/** Drawn angles, −70° … +70° in 5° steps. */
export const PENDULUM_ANGLES = Array.from({ length: 29 }, (_, k) => -70 + 5 * k);

const clips: Record<string, string[][]> = { idle: [axe(0, false).rows()] };
PENDULUM_ANGLES.forEach((deg, k) => (clips[`swing${k}`] = [axe(deg, Math.abs(deg) === 70).rows()]));

const sheet: GridSheet = { id: 'diamonds-pendulum', palette, frameW: W, frameH: H, clips };

export default sheet;
