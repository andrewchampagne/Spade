/**
 * The Scythe Acolyte's thrown scythe (`acolyte-scythe`, P3-SP-T05): the acolyte's own crescent scythe (`scythe` in
 * `spades-acolyte.grid.ts`: an ink haft with pearl ferrules, the moon-white hooked blade with its pearl edge-glow),
 * spinning about its middle. 28×28 frames, the middle on the frame's centre. `idle` 8: the spin, an eighth of a turn
 * a frame, each frame re-drawn at its angle (never rotated pixels), clockwise (forward, facing right), with a short
 * arc of pearl light dithering out behind the blade's tip. Drawn new.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, rad } from '../../core/animkit.ts';
import { C3, keepAt, O, P2, palette, scythe, scytheGeo, scytheGlow, WH } from './spades-acolyte.grid.ts';

const S = 28;
const M = S / 2;

/** One spin frame at `ang` degrees (the haft's heading from the grip). */
function paint(ang: number): string[] {
  const cv = new Canvas(S, S);
  // The grip set so the whole scythe turns about its middle.
  const g0 = scytheGeo(0, 0, ang);
  const mid = [g0.d[0] * 4.2 + g0.n[0] * 2.6, g0.d[1] * 4.2 + g0.n[1] * 2.6] as const;
  const g = scythe(cv, M - mid[0], M - mid[1], ang);
  cv.tidy({ spurs: false });
  cv.outline(O);
  scytheGlow(cv, g);
  // The arc of light behind the blade's tip (it spins clockwise: the trail lies at the smaller angles).
  const tip = g.arc[g.arc.length - 1]!;
  const rr = Math.hypot(tip[0] - M, tip[1] - M);
  const a0 = Math.atan2(tip[1] - M, tip[0] - M);
  const n = 16;
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    const a = a0 - rad(75) * t;
    const x = Math.round(M + Math.cos(a) * rr - 0.5);
    const y = Math.round(M + Math.sin(a) * rr - 0.5);
    if (cv.get(x, y) !== 0 || (t > 0.3 && !keepAt(x, y, (t - 0.3) / 0.7))) continue;
    cv.set(x, y, t < 0.25 ? WH : t < 0.55 ? P2 : C3);
  }
  return cv.rows();
}

const sheet: GridSheet = {
  id: 'spades-scythe',
  palette,
  frameW: S,
  frameH: S,
  clips: { idle: Array.from({ length: 8 }, (_, i) => paint(-90 + i * 45)) },
};

export default sheet;
