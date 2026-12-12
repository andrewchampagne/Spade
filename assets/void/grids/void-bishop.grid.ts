/**
 * The Void Bishop, Prelate of the Hollow Choir (VOID stream): chamber 1's presider (a Jack-style trial: he floats high,
 * warded, casting Pillars of Judgment between the waves; when the last wave dies his ward breaks, he sinks, and one
 * strike ends him). Code-painted by `assets/void/gen/bishop.ts`; this file lists each clip's poses.
 *
 * 96×112 frames, facing right, the anchor at the bottom centre (48, 112); his hem floats ~7 px above the bottom row,
 * smoke trailing to it. 15 colours: the void ramp, gold, void-fire, bone, the glint.
 *
 * Smooth motion: each move is tweened between key poses (`mix`), easing in and out; the arms are a two-joint rig whose
 * key poses are aimed at hand targets (`reach`, two-bone IK), so a tween swings them in arcs. The figure moves by whole
 * pixels (bob, lean, head); the arms, the crozier, the censer's chain and the smoke move freely.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { ik } from '../../core/animkit.ts';
import { BISHOP_PALETTE, encode, H, paintPose, W, type Arm, type Pose } from '../gen/bishop.ts';

type P2 = readonly [number, number];
const PI = Math.PI;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => t * t * (3 - 2 * t);

/** The shoulders (at rest) and the arms' bone lengths (as the painter rigs them). */
const SH_N: P2 = [57.5, 48];
const SH_F: P2 = [38.5, 48];

/** An arm aimed at a hand target (px, at rest): the near arm's elbow bends down and out, the far arm's down and in. */
function reach(sh: P2, hand: P2, bend: 1 | -1): Arm {
  const j = ik(sh[0], sh[1], hand[0], hand[1], 12, 12, bend);
  const sa = Math.atan2(j.jy - sh[1], j.jx - sh[0]);
  const fa = Math.atan2(j.ey - j.jy, j.ex - j.jx);
  let ea = fa - sa;
  while (ea > PI) ea -= 2 * PI;
  while (ea < -PI) ea += 2 * PI;
  return { sa, ea };
}
const nearAt = (x: number, y: number): Arm => reach(SH_N, [x, y], 1);
const farAt = (x: number, y: number): Arm => reach(SH_F, [x, y], -1);

const mixArm = (a: Arm, b: Arm, t: number): Arm => ({ sa: lerp(a.sa, b.sa, t), ea: lerp(a.ea, b.ea, t) });

/** A pose between a and b: the figure to whole pixels, the limbs, staff, chain and smoke free; flags switch halfway. */
function mix(a: Pose, b: Pose, t: number): Pose {
  const ha = a.head ?? [0, 0];
  const hb = b.head ?? [0, 0];
  return {
    ...(t < 0.5 ? a : b),
    bob: Math.round(lerp(a.bob, b.bob, t)),
    lean: Math.round(lerp(a.lean, b.lean, t)),
    head: [Math.round(lerp(ha[0], hb[0], t)), Math.round(lerp(ha[1], hb[1], t))],
    hunch: lerp(a.hunch ?? 0, b.hunch ?? 0, t),
    near: mixArm(a.near, b.near, t),
    far: mixArm(a.far, b.far, t),
    staff: lerp(a.staff, b.staff, t),
    swing: lerp(a.swing, b.swing, t),
    phase: lerp(a.phase, b.phase, t),
    eyes: lerp(a.eyes, b.eyes, t),
    lift: lerp(a.lift ?? 0, b.lift ?? 0, t),
    light: lerp(a.light ?? 0, b.light ?? 0, t),
    flare: lerp(a.flare ?? 0, b.flare ?? 0, t),
    censer: lerp(a.censer ?? 1, b.censer ?? 1, t),
  };
}

// ── idle: 12 frames, floating (a 2-px bob), the censer swinging like a pendulum, the hem rippling, the eyes pulsing ──
const IDLE_N = 12;
const REST_NEAR: P2 = [72, 57];
const REST_FAR: P2 = [27, 68.5];
function idle(f: number): Pose {
  const th = (2 * PI * f) / IDLE_N;
  const swing = -0.08 + 0.42 * Math.sin(th);
  return {
    bob: -Math.round(1 - Math.cos(th)),
    lean: 0,
    near: nearAt(REST_NEAR[0], REST_NEAR[1] + Math.sin(th - 0.6) * 0.8),
    far: farAt(REST_FAR[0] - Math.sin(th) * 1.2, REST_FAR[1] + Math.cos(th) * 0.4),
    staff: 0.03 * Math.sin(th - 0.4),
    swing,
    phase: f,
    eyes: 1.05 + 0.4 * Math.sin(th),
  };
}
const REST = idle(0);

// ── begin: the trial begins: a breath in, both arms rise, the crozier aloft, the eyes flare, the vestments lift ──
const ANTIC: Pose = { ...REST, bob: 1, near: nearAt(71, 60), far: farAt(28.5, 71), staff: -0.06, swing: 0.15, eyes: 0.5, phase: 1 };
const RAISED: Pose = { bob: -2, lean: -1, head: [0, -1], near: nearAt(74, 38), far: farAt(20, 44), staff: 0.06, swing: -0.45, phase: 4, eyes: 1.9, lift: 1 };
const begin: Pose[] = [
  mix(REST, ANTIC, 0.6),
  ANTIC,
  ...[0.2, 0.45, 0.7, 0.9, 1].map((k, i) => ({ ...mix(ANTIC, RAISED, smooth(k)), lift: smooth(k) * 0.7, eyes: lerp(0.5, 1.7, k), phase: 2 + i * 0.6 })),
  { ...RAISED, swing: 0.3, eyes: 2, lift: 0.9, phase: 5.5 },
  { ...RAISED, swing: -0.15, eyes: 2, lift: 1, phase: 6.2 },
  { ...RAISED, swing: 0.05, eyes: 1.9, lift: 1, phase: 7 },
];

// ── cast: Pillars of Judgment windup: the crozier lifts high and forward, the spade crook gathers light; the glint ──
const GATHER: Pose = { ...REST, bob: 1, near: nearAt(71, 61), staff: -0.18, swing: 0.2, eyes: 0.9, phase: 1 };
const HIGH: Pose = { bob: -1, lean: -1, near: nearAt(62.5, 33), far: farAt(29, 56), staff: 0.52, swing: -0.2, phase: 4, eyes: 1.5, light: 0.3 };
const cast: Pose[] = [
  mix(REST, GATHER, 0.6),
  GATHER,
  ...[0.3, 0.6, 0.85, 1].map((k, i) => ({ ...mix(GATHER, HIGH, smooth(k)), light: k * 0.3, phase: 2 + i * 0.7 })),
  { ...HIGH, light: 0.5, eyes: 1.6, swing: 0.1, phase: 5.2, glint: true },
  { ...HIGH, light: 0.7, eyes: 1.7, swing: 0.15, phase: 6, staff: 0.54, glint: true },
  { ...HIGH, light: 0.9, eyes: 1.8, swing: 0, phase: 6.8, glint: true },
  { ...HIGH, light: 1, eyes: 1.9, swing: -0.1, phase: 7.6, staff: 0.53, glint: true },
];

// ── smite: the crozier brought down hard, a flare at the crook, the follow-through and a settle ──
const IMPACT: Pose = { bob: 0, lean: 2, near: nearAt(65, 60), far: farAt(29, 62), staff: 2.3, swing: -0.35, phase: 8.5, eyes: 1.8, light: 0, flare: 1 };
const smite: Pose[] = [
  { ...mix(HIGH, IMPACT, 0.45), near: nearAt(61, 42), staff: 1.0, lean: 1, light: 0.6, flare: 0, eyes: 1.9, phase: 8, smear: 0.52 },
  { ...IMPACT, smear: 1.0 },
  { ...IMPACT, staff: 2.44, near: nearAt(64.5, 62), lean: 2, flare: 0.8, swing: -0.45, phase: 9 },
  { ...IMPACT, staff: 2.36, near: nearAt(64.5, 61), lean: 1, flare: 0.5, swing: -0.3, phase: 9.5, eyes: 1.5 },
  { ...IMPACT, staff: 2.3, lean: 1, flare: 0.25, swing: -0.1, phase: 10, eyes: 1.3 },
  { ...IMPACT, staff: 2.24, near: nearAt(64, 59), lean: 1, flare: 0, swing: 0.05, phase: 10.5, eyes: 1.2 },
];

// ── fallen: the ward broken: kneeling in the air, crozier slack, a shard gone from the mask, eyes guttering ──
const FLICKER = [0.3, 0.35, 0.12, 0.4, 0.3, 0, 0.35, 0.42, 0.18, 0.35, 0.3, 0.06];
function fallen(f: number): Pose {
  const th = (2 * PI * f) / IDLE_N;
  return {
    bob: 4 + (Math.cos(th) < -0.2 ? 1 : 0),
    lean: 0,
    hunch: 1,
    head: [2, 3],
    bow: 1,
    near: nearAt(66 + Math.sin(th) * 0.4, 75),
    far: farAt(25, 74 + Math.cos(th) * 0.5),
    staff: 0.72 + Math.sin(th - 0.5) * 0.03,
    swing: 0.1 * Math.sin(th),
    phase: f * 0.5,
    eyes: FLICKER[f]!,
    censer: f % 4 === 1 ? 0.1 : 0.3,
    shard: true,
  };
}

// ── death: the mask splits, the body unravels into smoke and a few small gold-edged cards; the last frame near empty ──
const DOWN = fallen(0);
const death: Pose[] = [0, 1, 2, 3, 4, 5, 6, 7].map((f) => ({
  ...DOWN,
  eyes: [2, 1.6, 0.8, 0.4, 0.2, 0, 0, 0][f]!,
  split: 0.6 + f,
  unravel: [0, 0.12, 0.28, 0.44, 0.6, 0.76, 0.92, 1][f]!,
  cards: [0, 0.14, 0.3, 0.46, 0.62, 0.78, 0.92, 1][f]!,
  censer: 0,
  phase: f * 0.7,
}));

const clips: Record<string, Pose[]> = {
  idle: Array.from({ length: IDLE_N }, (_, f) => idle(f)),
  begin,
  cast,
  smite,
  fallen: Array.from({ length: IDLE_N }, (_, f) => fallen(f)),
  death,
};

/** The poses behind each clip (for measuring the crook and the eyes). */
export const BISHOP_POSES: Readonly<Record<string, readonly Pose[]>> = clips;

const sheet: GridSheet = {
  id: 'void-bishop',
  palette: BISHOP_PALETTE,
  frameW: W,
  frameH: H,
  clips: Object.fromEntries(Object.entries(clips).map(([k, poses]) => [k, poses.map((p) => encode(paintPose(p)))])),
};

export default sheet;
