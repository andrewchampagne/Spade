/**
 * The Void Horror, the gaunt thing of the Ink Shore (VOID stream): chamber 3's boss (a King's format: a heavy brute
 * with an armoured front, the Claw Slam, the Ink Sweep and his decree, the Gaze; `src/content/void/horror.ts`,
 * `HORROR_ANIMS`). Code-painted by `assets/void/gen/horror.ts`; this file lists each clip's poses.
 *
 * 192×128 frames, facing right, his feet and the ink pool on the bottom row, the body's centre on column 96 (the anchor
 * bottom-centre); he stands about 105 px tall, his head's crown at y 22. 13 colours: the void ramp ×6 (the body),
 * void-fire ×3 (the eye, the smears), the glint, white, bone's darkest (claw tips, teeth).
 *
 * At rest his long forearms stand raised before his chest, claws drooping (the guard: hits from the front ring off).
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

/** Keyed poses sampled at the frame indices, the hair and the drips running `ph` turns over the clip. */
function keyed(keys: readonly Key<HPose>[], n: number, ph = 0, loop = false): HPose[] {
  return sample(BASE, keys, idx(n), loop ? { period: n } : undefined).map((q, i) => ({ ...q, phase: q.phase + (ph * i) / n }));
}

/** The guard's arms (BASE): [upper°, fore°, hand°, curl, spread]. */
const GN = BASE.an;
const GF = BASE.af;
const arm = (g: readonly number[], d: readonly number[]): number[] => g.map((v, i) => v + (d[i] ?? 0));

const clips: Record<string, HPose[]> = {};

// ---- idle: he stands too still behind his raised forearms; the chest heaves once, the claws twitch, the hair stirs,
// the slit of the eye pulses, ink drips from the claws and the hems.
clips['idle'] = idx(10).map((i) => {
  const t = i / 10;
  const b = 0.5 - 0.5 * Math.cos(TAU * t);
  const s = Math.sin(TAU * t);
  return {
    ...BASE, phase: t, sh: [0, Math.round(b * 1.6)], hip: [0, Math.round(b)], ey: Math.round(b), hunch: 1 + 0.04 * b,
    an: arm(GN, [1.5 * s, -1.5 * s, 4 * s, 0.08 * Math.sin(TAU * t + 1)]), af: arm(GF, [-1.5 * s, 1.5 * s, -3 * s, 0.08 * Math.sin(TAU * t + 2.5)]),
    glow: 0.92 + 0.12 * b,
  };
});

// ---- walk: a slow, stalking walk on the toes of his long feet, the guard held; he bobs twice a cycle.
clips['walk'] = idx(8).map((i) => {
  const t = i / 8;
  const h = 0.5 - 0.5 * Math.cos(TAU * 2 * t);
  const foot = (u: number): number[] => {
    // Stance over the first half (planted, sliding back), swing over the second (lifted, carried forward).
    const v = ((u % 1) + 1) % 1;
    if (v < 0.5) return [lerp(12, -8, v / 0.5), 0];
    const w = (v - 0.5) / 0.5;
    return [lerp(-8, 12, 0.5 - 0.5 * Math.cos(Math.PI * w)), 6 * Math.sin(Math.PI * w)];
  };
  const s = Math.sin(TAU * t);
  return {
    ...BASE, phase: t, fn: foot(t), ff: foot(t + 0.5), hip: [Math.round(s), Math.round(2 * h) - 1], sh: [0, Math.round(1.5 * h) - 1], ey: Math.round(h) - 1,
    tilt: 2 * h, wind: 0.12, an: arm(GN, [2 * s, -2 * s, 5 * s]), af: arm(GF, [-2 * s, 2 * s, -4 * s]),
  };
});

// ---- slamWindup: the near arm uncoils and rears high over his head, claws splayed back; he leans back; held cocked.
clips['slamWindup'] = keyed([
  { at: 0, pose: {} },
  { at: 2, pose: { an: [-10, 70, 60, 0.3, 0.4], sh: [-1, 0], ex: -1, tilt: -3 }, ease: ease.out },
  { at: 3, pose: { an: [30, 126, 148, 0.2, 0.6] }, ease: ease.inOut },
  { at: 4, pose: { an: [58, 146, 162, 0.15, 0.8], sh: [-2, -1], ex: -2, ey: -1, tilt: -6, hunch: 0.92, af: arm(GF, [-6, 6, 0]), wind: 0.2 }, ease: ease.inOut },
  { at: 6, pose: { an: [74, 160, 176, 0.1, 1], sh: [-3, -2], ex: -3, ey: -2, tilt: -8, hunch: 0.88, glint: 'n', lid: 0.5, glow: 1.2 }, ease: ease.out },
  { at: 7, pose: { an: [75, 161, 178, 0.1, 1], glint: '' } },
], 8, 1);

// ---- slam: the arm whips over and down, the claws crash on the floor ahead (the splash, frames 1–2), stretched in the
// strike, then the arm lies along the floor while he hangs over it.
clips['slam'] = keyed([
  { at: 0, pose: { an: [44, 36, 20, -0.1, 1], reach: 1.06, sh: [1, 0], ex: 0, ey: 0, tilt: 0, hunch: 1, lid: 0.55, glow: 1.3, smear: [150, 40, 0.72, 74, 0], wind: 0.4 } },
  { at: 1, pose: { an: [-49, -49, -8, -0.25, 1], reach: 1.2, sh: [5, 5], hip: [2, 2], ex: 3, ey: 2, tilt: 8, hunch: 1.12, smear: [60, -48, 0.9, 72, 0], splash: 0.3, wind: -0.3 }, ease: ease.outExpo },
  { at: 2, pose: { an: [-55, -44, -6, -0.2, 1], reach: 1.12, smear: [], splash: 0.85 }, ease: ease.out },
  { at: 3, pose: { an: [-66, -42, -10, -0.1, 0.9], reach: 1.03, splash: 0, sh: [5, 6], wind: 0 } },
  { at: 5, pose: { an: [-70, -45, -12, 0, 0.8], reach: 1, sh: [4, 5], hip: [2, 2], ex: 2, ey: 2, tilt: 6, lid: 0.45, glow: 1 }, ease: ease.inOut },
], 6, 0.6);

// ---- cleaveWindup: the near arm drawn far back and low behind him, the body twisting away and crouching; held, glinting.
clips['cleaveWindup'] = keyed([
  { at: 0, pose: {} },
  { at: 2, pose: { an: [-100, -130, -140, 0.3, 0.4], sh: [-1, 2], hip: [-1, 1], ex: -1, ey: 1, tilt: 2 }, ease: ease.out },
  { at: 5, pose: { an: [-128, -160, -168, 0.15, 0.9], sh: [-3, 5], hip: [-2, 3], ex: -3, ey: 2, tilt: 4, hunch: 1.1, af: arm(GF, [-4, 4, 0]), wind: -0.2 }, ease: ease.inOut },
  { at: 6, pose: { glint: 'n', lid: 0.5, glow: 1.2 } },
  { at: 7, pose: { an: [-129, -161, -170, 0.15, 0.9], glint: '' } },
], 8, 1);

// ---- cleave: swept forward low and fast along the floor through his front (a wide smear on frames 1–2), then the
// follow-through rises and he gathers back.
clips['cleave'] = keyed([
  { at: 0, pose: { an: [-110, -150, -150, 0.1, 0.9], sh: [-2, 5], hip: [-2, 3], ex: -2, ey: 2, tilt: 4, hunch: 1.1, lid: 0.55, glow: 1.3, smear: [-178, -110, 0.42, 80, 22] } },
  { at: 1, pose: { an: [-62, -22, -14, -0.2, 1], reach: 1.12, sh: [3, 5], hip: [1, 3], ex: 2, ey: 2, smear: [-182, -24, 0.42, 84, 22], wind: 0.3 }, ease: ease.outExpo },
  { at: 2, pose: { an: [-48, -12, -4, -0.1, 1], reach: 1.1, sh: [4, 4], ex: 3, ey: 2, smear: [-120, 6, 0.42, 86, 22] }, ease: ease.out },
  { at: 3, pose: { an: [-8, 28, 40, 0.2, 0.8], reach: 1, smear: [], sh: [3, 2], ex: 2, ey: 1, wind: 0.1 }, ease: ease.out },
  { at: 4, pose: { an: [-30, 50, 20, 0.35, 0.5], sh: [1, 1], ex: 1, ey: 0, lid: 0.45 } },
  { at: 5, pose: { an: arm(GN, [6, -10, 10]), sh: [0, 0], hip: [0, 0], ex: 0, ey: 0, tilt: 0, hunch: 1, glow: 1, wind: 0 }, ease: ease.inOut },
], 6, 0.6);

// ---- gazeWindup (his decree): he gathers, then rears; the guard parts; the face splits down its seam and the eye
// opens wide, brightening to a white-hot core. Locked on EYE from frame 7.
const GAZE: Partial<HPose> = {
  ex: 0, ey: 0, tilt: -4, sh: [-1, -3], hip: [0, -1], hunch: 0.82, lid: 1, glow: 1.85, flare: 0.35,
  an: [-38, -22, -40, -0.35, 1], af: [-125, -150, -158, -0.35, 1],
};
clips['gazeWindup'] = keyed([
  { at: 0, pose: {} },
  { at: 2, pose: { sh: [0, 3], hip: [0, 2], ey: 2, tilt: 8, hunch: 1.12, lid: 0.22, glow: 0.7, an: arm(GN, [-3, 4, -6, 0.2]), af: arm(GF, [-3, 4, -6, 0.2]) }, ease: ease.out },
  { at: 5, pose: { ...GAZE, ey: -1, lid: 0.72, glow: 1.4, flare: 0.25, an: [-46, -30, -48, -0.2, 0.8], af: [-118, -140, -150, -0.2, 0.8] }, ease: ease.inOut },
  { at: 7, pose: { ...GAZE, glow: 1.8 }, ease: ease.out },
  { at: 8, pose: { glow: 1.95, glint: 'eye' } },
  { at: 9, pose: { glow: 2, glint: '' } },
], 10, 1);

// ---- gaze (loop): the face split open on the great eye, pulsing white-hot; the arms flung wide and low, braced.
clips['gaze'] = idx(6).map((i) => {
  const t = i / 6;
  const s = Math.sin(TAU * t);
  return { ...BASE, ...GAZE, phase: t, glow: 1.85 + 0.15 * s, flare: 0.35 + 0.08 * s, an: arm(GAZE.an!, [s, -s, 0, 0.05 * s]), af: arm(GAZE.af!, [-s, s, 0, 0.05 * s]) } as HPose;
});

// ---- recover: the punish window: the guard drops, the arms hang to the floor and the claws drag; he slumps forward,
// the head lolls, the eye dims to a sliver, the ink runs.
clips['recover'] = keyed([
  { at: 0, pose: { an: [-60, -56, -48, 0.2, 0.6], af: [-96, -90, -76, 0.2, 0.5], sh: [3, 3], hip: [1, 1], ex: 1, ey: 1, tilt: 4, hunch: 1.08, lid: 0.45, glow: 1 } },
  { at: 2, pose: { an: [-62, -78, -62, 0.35, 0.6], af: [-76, -86, -70, 0.3, 0.5], sh: [3, 6], hip: [1, 3], ex: 2, ey: 2.5, tilt: 12, hunch: 1.25, lid: 0.18, glow: 0.55, drip: 1 }, ease: ease.in },
  { at: 3, pose: { an: [-63, -80, -66, 0.3, 0.6], af: [-77, -88, -72, 0.25, 0.5], sh: [3, 7], hip: [1, 4], ey: 3, tilt: 15, hunch: 1.3, lid: 0.13, glow: 0.45 }, ease: ease.out },
  { at: 5, pose: { sh: [3, 6], hip: [1, 3], ey: 3, tilt: 13, hunch: 1.27, lid: 0.15 }, ease: ease.inOut },
], 6, 0.8);

// ---- roar (phase 2): he gathers, then rears back with his arms flung wide, the maw splits open under the blazing eye,
// the hair flares, ink spatters.
clips['roar'] = keyed([
  { at: 0, pose: {} },
  { at: 2, pose: { sh: [0, 4], hip: [0, 3], ey: 3, tilt: 10, hunch: 1.15, lid: 0.2, glow: 0.7, an: arm(GN, [-4, 6, -8, 0.3]), af: arm(GF, [-4, 6, -8, 0.3]) }, ease: ease.out },
  { at: 4, pose: { sh: [-3, -3], hip: [-1, -1], ex: -2, ey: -3, tilt: -14, hunch: 0.72, jaw: 1, lid: 0.7, glow: 1.7, flare: 1, an: [18, 32, 40, -0.4, 1], af: [150, 162, 168, -0.4, 1], spatter: 0.3 }, ease: ease.outExpo },
  { at: 6, pose: { an: [14, 28, 34, -0.45, 1], af: [154, 166, 172, -0.45, 1], spatter: 0.65 } },
  { at: 8, pose: { an: [17, 31, 38, -0.4, 1], af: [151, 163, 169, -0.4, 1], spatter: 1, jaw: 0.85, glow: 1.5 } },
  { at: 9, pose: { sh: [0, 0], hip: [0, 0], ex: 0, ey: 0, tilt: 0, hunch: 1, jaw: 0, lid: 0.45, glow: 1.1, flare: 0.2, an: arm(GN, [4, -4, 0]), af: arm(GF, [4, -4, 0]), spatter: 0 }, ease: ease.inOut },
], 10, 2);

// ---- death: the eye flares white and the skull cracks through; his knees buckle, he folds, and melts into a spreading
// pool. The last frame is a low puddle with the cracked dome of his skull sinking in it.
clips['death'] = keyed([
  { at: 0, pose: { glow: 2, lid: 0.9, crack: 1, ey: -2, tilt: -14, hunch: 0.8, sh: [-2, -3], an: [-15, 20, 30, -0.5, 1], af: [-150, -165, -170, -0.5, 1], flare: 0.6 } },
  { at: 1, pose: { crack: 2, glow: 1.2, lid: 0.7, tilt: -16 } },
  { at: 2, pose: { glow: 0.3, lid: 0.4, hip: [2, 12], sh: [2, 13], ey: 12, tilt: 22, hunch: 1.25, an: [-70, -80, -85, 0.2, 0.5], af: [-105, -100, -95, 0.2, 0.5], flare: 0, melt: 0.05, drip: 1 }, ease: ease.in },
  { at: 3, pose: { glow: 0, lid: 0.2, hip: [3, 20], sh: [3, 22], ey: 22, tilt: 34, melt: 0.2 } },
  { at: 6, pose: { melt: 0.72, pool: 1.4 }, ease: ease.linear },
  { at: 8, pose: { melt: 0.93, pool: 1.6 }, ease: ease.out },
  { at: 9, pose: { melt: 1, pool: 1.65 } },
], 10, 0.6);

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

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
