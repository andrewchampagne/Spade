/**
 * The Void Horror, the ink colossus of the Ink Shore (VOID stream): chamber 3's boss (a King's format: a heavy colossus
 * with an armoured front, the Tentacle Slam, the Ink Sweep and his decree, the Gaze; `src/content/void/horror.ts`,
 * `HORROR_ANIMS`). Code-painted by `assets/void/gen/horror.ts`; this file lists each clip's poses.
 *
 * 192×128 frames, facing right, the ink pool on the bottom row, the body's centre on column 96 (the anchor
 * bottom-centre); his mass stands about 100 px tall, the hood's tentacles to about 110. 15 colours: the void ramp ×6
 * (the ink), eye teal ×2, bone ×3, void-fire ×2, the glint, white.
 *
 * Smooth motion: each move is keyed (`sample`, eased in and out) between poses of the rig. One point is fixed by the
 * brain: the eye's centre at (+6, −84) from the anchor (`EYE`, frame px (102, 44)), where the view fires the Gaze's
 * beam and draws the eye's glow; it is locked there through the gaze clip and the last 3 frames of gazeWindup, and
 * stays within about 4 px of it in every other clip but death.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { ease, sample, type Key } from '../../core/animkit.ts';
import { BASE, encode, H, HORROR_PALETTE, paintPose, W, type HPose } from '../gen/horror.ts';

const TAU = Math.PI * 2;
const idx = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** Keyed poses sampled at the frame indices, the drips and the hood running `ph` turns over the clip. */
function keyed(keys: readonly Key<HPose>[], n: number, ph = 0, loop = false): HPose[] {
  return sample(BASE, keys, idx(n), loop ? { period: n } : undefined).map((q, i) => ({ ...q, phase: q.phase + (ph * i) / n }));
}

const clips: Record<string, HPose[]> = {};

// ---- idle: a towering, breathing mass behind its crossed guard; the hood stirs, the half-lidded eye scans, ink drips.
clips['idle'] = idx(10).map((i) => {
  const t = i / 10;
  const b = 0.5 - 0.5 * Math.cos(TAU * t);
  const s = Math.sin(TAU * t);
  return { ...BASE, by: b * 2, ey: Math.round(b), hump: 1 + 0.05 * b, phase: t, look: Math.round(2 * Math.sin(TAU * t + 0.6)), tn: [-118 + 2 * s, 0, 60, 9], tf: [-58 - 2 * s, 0, 60, -9] };
});

// ---- walk: a slow, heavy shuffle: the mass heaves forward twice a cycle on the tendrils of its base, the guard up.
clips['walk'] = idx(8).map((i) => {
  const t = i / 8;
  const h = 0.5 - 0.5 * Math.cos(TAU * 2 * t);
  const s = Math.sin(TAU * t);
  return { ...BASE, step: t + 0.25, by: 3 * h - 1, ey: Math.round(h * 2) - 1, ex: Math.round(s), hump: 1 - 0.04 * h, phase: t, tn: [-118 + 4 * s, 0, 60, 9], tf: [-58 - 4 * s, 0, 60, -9] };
});

// ---- slamWindup: the near tentacle uncrosses and rears high overhead, coiled; the body leans back; held cocked.
clips['slamWindup'] = keyed([
  { at: 0, pose: {} },
  { at: 2, pose: { tn: [-50, 1.2, 62, 5], ex: -1, by: 1, tf: [-66, 0, 60, -8] }, ease: ease.out },
  { at: 4, pose: { tn: [46, 1.3, 84, 4], ex: -2, ey: -1, by: -1, hump: 1.05, crown: 1.2, lid: 0.7 }, ease: ease.inOut },
  { at: 6, pose: { tn: [60, 1.4, 96, 4.5], ex: -3, ey: -2, by: -2, hump: 1.08, crown: 1.3, lid: 0.8, glint: 'n' }, ease: ease.out },
  { at: 7, pose: { tn: [61, 1.4, 97, 4.6] } },
], 8, 1);

// ---- slam: it whips forward and down, crashes on the floor ahead (the splash, frames 1–2) and lies along the floor.
clips['slam'] = keyed([
  { at: 0, pose: { tn: [40, -1.2, 92, -1.5], ex: 1, ey: 0, by: 0, hump: 1.02, crown: 1.3, lid: 0.9, smear: [112, 38, 1, 76] } },
  { at: 1, pose: { tn: [-50, 0.1, 96, 0], ex: 3, ey: 2, by: 2, hump: 0.98, crown: 1.5, smear: [58, -34, 1, 78], splash: 0.3 }, ease: ease.outExpo },
  { at: 2, pose: { tn: [-56, 0.2, 94, 0.6], ex: 3, ey: 2, smear: [], splash: 0.85 }, ease: ease.out },
  { at: 3, pose: { tn: [-57, 0.3, 92, 1], splash: 0, crown: 1.2, lid: 0.7 } },
  { at: 5, pose: { tn: [-58, 0.4, 90, 2], ex: 2, ey: 1, by: 1, crown: 1, lid: 0.6 }, ease: ease.inOut },
], 6, 0.6);

// ---- cleaveWindup: a tentacle drawn far back along the floor behind him, low; the body twists away; held, glinting.
clips['cleaveWindup'] = keyed([
  { at: 0, pose: {} },
  { at: 2, pose: { tn: [-150, 0, 70, 2], ex: -1, bx: -1, by: 1, tf: [-72, 0, 58, -8] }, ease: ease.out },
  { at: 5, pose: { tn: [-162, -0.4, 98, -1.5], ex: -3, ey: 1, bx: -3, by: 3, hump: 0.94, crown: 1.15, lid: 0.7, tf: [-80, 0, 56, -9] }, ease: ease.inOut },
  { at: 6, pose: { glint: 'n' } },
  { at: 7, pose: { tn: [-163, -0.4, 100, -1.5] } },
], 8, 1);

// ---- cleave: swept forward low and fast through the front (a wide smear on frames 1–2), then the follow-through.
clips['cleave'] = keyed([
  { at: 0, pose: { tn: [-96, 1, 100, 0.5], ex: -1, ey: 1, bx: -1, by: 2, hump: 0.96, crown: 1.2, lid: 0.8, tf: [-80, 0, 56, -9], smear: [-178, -100, 0.42, 80, 22] } },
  { at: 1, pose: { tn: [-30, 0.15, 104, 0.3], ex: 2, ey: 1, bx: 2, smear: [-182, -24, 0.42, 84, 22], crown: 1.5 }, ease: ease.outExpo },
  { at: 2, pose: { tn: [-12, 0.5, 100, 1.5], ex: 3, ey: 1, bx: 3, smear: [-120, 6, 0.42, 86, 22] }, ease: ease.out },
  { at: 3, pose: { tn: [16, 1.8, 90, 4], smear: [], ex: 3, crown: 1.3 }, ease: ease.out },
  { at: 4, pose: { tn: [4, 2.2, 82, 5.5], ex: 2, lid: 0.7 } },
  { at: 5, pose: { tn: [-34, 1.4, 72, 6], ex: 1, ey: 1, by: 1, bx: 1, crown: 1, lid: 0.6 }, ease: ease.inOut },
], 6, 0.6);

// ---- gazeWindup (his decree): he gathers, then rears up; the tentacles part from his face; the eye opens wide and
// brightens to a white-hot core. Locked on EYE from frame 7.
clips['gazeWindup'] = keyed([
  { at: 0, pose: {} },
  { at: 2, pose: { ey: 2, by: 2, crown: 0.85, lid: 0.35, tn: [-110, 0, 58, 9], tf: [-64, 0, 58, -9] }, ease: ease.out },
  { at: 5, pose: { ey: -1, by: -2, hump: 1.08, open: 0.7, crown: 1.3, lid: 0.85, glow: 1.4, tn: [-66, -0.4, 66, -2], tf: [-118, 0.4, 66, 2.5] }, ease: ease.inOut },
  { at: 7, pose: { ex: 0, ey: 0, look: 0, by: -3, hump: 1.1, open: 1, crown: 1.45, lid: 1, glow: 1.8, tn: [-60, -0.4, 70, -1.5], tf: [-122, 0.3, 70, 1.5] }, ease: ease.out },
  { at: 8, pose: { glow: 1.95, glint: 'eye' } },
  { at: 9, pose: { glow: 2, glint: '' } },
], 10, 1);

// ---- gaze (loop): the eye fully open and pulsing, white core in a teal ring; the body braced on its spread tentacles.
clips['gaze'] = idx(6).map((i) => {
  const t = i / 6;
  const s = Math.sin(TAU * t);
  return { ...BASE, ex: 0, ey: 0, look: 0, by: -3, hump: 1.1, open: 1, crown: 1.45 + 0.1 * s, lid: 1, glow: 1.85 + 0.15 * s, phase: t, tn: [-60 + s, -0.4, 70, -1.5], tf: [-122 - s, 0.3, 70, 1.5] };
});

// ---- recover: the punish window: the guard drops, both tentacles sag to the floor away from his front, the mass
// slumps, the hood sags, the eye droops half-shut and dim, the back drips hard.
clips['recover'] = keyed([
  { at: 0, pose: { tn: [-60, 0.2, 76, 1], tf: [-112, 0, 68, -1], lid: 0.6, crown: 1 } },
  { at: 2, pose: { tn: [-74, 0.5, 80, 2.5], tf: [-118, -0.3, 74, -2.5], ex: 1, ey: 3, by: 4, hump: 0.86, crown: 0.45, lid: 0.3, glow: 0.55, drip: 1 }, ease: ease.in },
  { at: 3, pose: { tn: [-76, 0.6, 80, 3], tf: [-120, -0.4, 74, -3], ey: 4, by: 6, hump: 0.8, crown: 0.3, lid: 0.22, glow: 0.45 }, ease: ease.out },
  { at: 5, pose: { by: 5, ey: 4, hump: 0.83, crown: 0.35, lid: 0.25 }, ease: ease.inOut },
], 6, 0.8);

// ---- roar (phase 2): he gathers, then rears back: every tentacle flares out, the eye blazes, ink spatters.
clips['roar'] = keyed([
  { at: 0, pose: {} },
  { at: 2, pose: { ey: 3, by: 3, hump: 0.9, crown: 0.4, lid: 0.3, tn: [-104, 0.8, 54, 9], tf: [-70, -0.8, 54, -9] }, ease: ease.out },
  { at: 4, pose: { ex: -2, ey: -3, by: -4, hump: 1.15, crown: 2, lid: 1, glow: 2, open: 0.6, tn: [36, -0.6, 80, -2], tf: [142, 0.6, 76, 2], spatter: 0.3 }, ease: ease.outExpo },
  { at: 6, pose: { tn: [30, -0.5, 80, -2.4], tf: [148, 0.5, 76, 2.4], spatter: 0.65 } },
  { at: 8, pose: { tn: [34, -0.6, 80, -2], tf: [144, 0.6, 76, 2], spatter: 1, crown: 1.8, glow: 1.8 } },
  { at: 9, pose: { ex: 0, ey: 0, by: 0, hump: 1, crown: 1.2, lid: 0.7, glow: 1.3, open: 0, tn: [-104, 0.3, 62, 7], tf: [-66, 0, 60, -8], spatter: 0 }, ease: ease.inOut },
], 10, 2);

// ---- death: the eye flares and cracks and goes dark; the tentacles fall; the mass melts into a spreading pool. The
// last frame is a low puddle with the dim husk of the eye.
clips['death'] = keyed([
  { at: 0, pose: { glow: 2, lid: 1, crack: 1, ey: -2, crown: 1.6, tn: [-20, 1, 66, 4], tf: [-150, -1, 64, -4] } },
  { at: 1, pose: { crack: 2, glow: 1.1, ey: -1 } },
  { at: 2, pose: { glow: 0.3, lid: 0.8, crown: 0.6, tn: [-62, 0.5, 70, 3], tf: [-118, -0.4, 68, -3], melt: 0.06, by: 3, ey: 2 }, ease: ease.in },
  { at: 3, pose: { glow: 0, melt: 0.2, crown: 0.3, hump: 0.85, drip: 1 } },
  { at: 6, pose: { melt: 0.72, pool: 1.4 }, ease: ease.linear },
  { at: 8, pose: { melt: 0.93, pool: 1.6 }, ease: ease.out },
  { at: 9, pose: { melt: 1, pool: 1.65 } },
], 10, 0.6);

/** The poses behind each clip (for measuring the eye). */
export const HORROR_POSES: Readonly<Record<string, readonly HPose[]>> = clips;

const sheet: GridSheet = {
  id: 'void-horror',
  palette: HORROR_PALETTE,
  frameW: W,
  frameH: H,
  clips: Object.fromEntries(Object.entries(clips).map(([k, poses]) => [k, poses.map((p) => encode(paintPose(p)))])),
};

export default sheet;
