/**
 * Nil's rig (P3-AN-T03; the user, 2026-12-06: "more fluid animations ... smooth attacks specifically ... give a visual
 * upgrade to nil"). His poses, keyed per clip and sampled into every frame of `assets/core/grids/nil.grid.ts` (drawn
 * with the animation kit), and the anchors the view follows: the scarf's knot (the live scarf tails start there), the
 * ember eye (its glow), the blade's tip (the swing's sparks) and the hair's three roots (the live strands start there).
 *
 * Rig units: px from the point between his feet, x forward (he faces right), y up. The frame is 48×60 with the feet
 * on row 52 (`NIL_FRAME.feet`, the origin; the soles' ink outline is row 51): 8 px under the feet leave room for the down
 * swing's blade. Attacks are keyed in ticks
 * of the Edge's 34-tick swing and sampled at `NIL_ATTACK_TICKS`: the strike lands on the first frame (startup 0, as
 * BIBLE §7.2), follows through, holds, then eases home; each side swing ends where the next begins (high cut → low
 * rising cut → overhead cleave), so a chain reads as one motion. Pure data and math.
 */
import { NIL_ATTACK_FRAMES, NIL_CLIPS } from '../../sim/tuning.ts';

export type NilClipName = keyof typeof NIL_CLIPS;

/**
 * The frame: size, the feet row (the sprite's origin is (0.5, feet / h): the floor's top edge) and the ground line of
 * the rig (y = 0, the soles' bottom edge), one px higher so the soles' 1-px ink outline stands on the floor.
 */
export const NIL_FRAME = { w: 48, h: 60, feet: 52, ground: 51 } as const;

/** Attack frames' start ticks in the Edge's 34-tick swing (from `NIL_ATTACK_FRAMES`). */
export const NIL_ATTACK_TICKS: readonly number[] = NIL_ATTACK_FRAMES.map((f) => Math.round(f * 34));

export interface NilPose {
  /** Pelvis (x, height) and the torso's lean (deg, + forward) and length (px). */
  px: number;
  py: number;
  lean: number;
  tl: number;
  /** Head offset from its rest on the neck; the hair's streaming angle (deg: 0 straight back, + up; `hood` is its old name). */
  hx: number;
  hy: number;
  hood: number;
  /** Cloak: front/back hem flare (px out), front/back hem height (px up), hem wave (px) and its phase (turns). */
  cf: number;
  cb: number;
  hf: number;
  hb: number;
  wave: number;
  ph: number;
  /** Feet: front, back (x, height). */
  ff: readonly [number, number];
  fb: readonly [number, number];
  /** Sword hand (x, y), the blade's angle (deg: 0 forward, 90 up), length (0 = sheathed), elbow bend side (±1). */
  hand: readonly [number, number];
  blade: number;
  bl: number;
  eb: number;
  /** The far arm: shown (0/1) and its hand. */
  off: number;
  oh: readonly [number, number];
  /** Ember eye: 0 dim, 1 lit, 2 flaring. */
  eye: number;
  /** The sword arm in front of the body (1) or behind it (0). */
  front: number;
  /** 0–1: how much of him is formed (the drop-in's card dust, the death's shatter). */
  form: number;
  /** A potion vial in the far hand (0/1). */
  vial: number;
}

type P = NilPose;
type Pt = readonly [number, number];

interface K {
  readonly at: number;
  readonly pose: Partial<P>;
  readonly ease?: (t: number) => number;
}

// ---- easing and sampling (the kit's maths, kept here so the view can import the rig without the build tools).

const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
const E = {
  inOut: (t: number): number => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
  out: (t: number): number => 1 - (1 - t) * (1 - t),
  out3: (t: number): number => 1 - (1 - t) ** 3,
  in: (t: number): number => t * t,
  linear: (t: number): number => t,
  /** A soft settle: about 4% past the target and back. */
  back: (t: number): number => {
    const u = t - 1;
    return 1 + 2 * u * u * u + u * u;
  },
};

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

function mix(a: P, b: P, t: number): P {
  const o = { ...a } as Record<string, unknown>;
  for (const k of Object.keys(b) as (keyof P)[]) {
    const x = a[k];
    const y = b[k];
    if (typeof x === 'number' && typeof y === 'number') o[k] = lerp(x, y, t);
    else if (Array.isArray(x) && Array.isArray(y)) o[k] = [lerp(x[0]!, y[0]!, t), lerp(x[1]!, y[1]!, t)];
    else o[k] = t >= 1 ? y : x;
  }
  return o as unknown as P;
}

/** Keys laid over `base` (each changes only what it names), sampled at `times` (looped over `period` if given). */
function keyed(base: P, keys: readonly K[], times: readonly number[], period?: number): P[] {
  const ks = [...keys].sort((a, b) => a.at - b.at);
  const full: P[] = [];
  let run = { ...base };
  for (const k of ks) full.push((run = { ...run, ...k.pose }));
  const n = ks.length;
  return times.map((t0) => {
    const t = period ? ((t0 % period) + period) % period : t0;
    let i = -1;
    for (let j = 0; j < n; j++) if (ks[j]!.at <= t) i = j;
    if (period && (i < 0 || i === n - 1)) {
      const a = i < 0 ? n - 1 : i;
      const span = ks[0]!.at + period - ks[a]!.at;
      const u = span > 0 ? (((t - ks[a]!.at) % period) + period) % period / span : 1;
      return mix(full[a]!, full[0]!, (ks[0]!.ease ?? E.inOut)(clamp01(u)));
    }
    if (i < 0) return { ...full[0]! };
    if (i === n - 1) return { ...full[i]! };
    const a = ks[i]!;
    const b = ks[i + 1]!;
    return mix(full[i]!, full[i + 1]!, (b.ease ?? E.inOut)(clamp01((t - a.at) / (b.at - a.at || 1))));
  });
}

const even = (n: number): number[] => Array.from({ length: n }, (_, i) => i / n);
const span = (n: number): number[] => Array.from({ length: n }, (_, i) => (n > 1 ? i / (n - 1) : 0));

// ---- the guard: his rest pose (a low guard, the notched blade down and forward).

export const NIL_BASE: P = {
  px: 0, py: 9, lean: 5, tl: 10,
  hx: 0, hy: 0, hood: -12,
  cf: 0, cb: 0.5, hf: 4.5, hb: 4, wave: 0.3, ph: 0,
  ff: [3, 0], fb: [-2.5, 0],
  hand: [5.5, 11.5], blade: -58, bl: 14, eb: 1,
  off: 0, oh: [-3, 12],
  eye: 1, front: 1, form: 1, vial: 0,
};
const B = NIL_BASE;

// ---- clips.

/** The run: one cycle per 2 tiles, 10 frames; a forward lean, the blade trailing, the cloak streaming. */
function run(n: number): P[] {
  const stance = 0.42;
  const foot = (phi: number): Pt => {
    const f = ((phi % 1) + 1) % 1;
    if (f < stance) return [4.6 - 9.2 * (f / stance), 0];
    const u = (f - stance) / (1 - stance);
    return [-4.6 + 9.2 * E.inOut(u), 4.6 * Math.sin(Math.PI * u ** 0.8)];
  };
  return even(n).map((phi) => {
    const s = Math.sin(4 * Math.PI * phi);
    const bob = Math.cos(4 * Math.PI * (phi - 0.12));
    const a = foot(phi);
    const b = foot(phi + 0.5);
    // The near leg is whichever is in front this half.
    return {
      ...B,
      px: 1, py: 8.7 + 0.7 * bob, lean: 15, hood: 12 + 4 * s,
      cf: -1, cb: 3.6 + 0.7 * s, hf: 5, hb: 7 + 0.9 * Math.sin(4 * Math.PI * phi + 1.2), wave: 0.9, ph: phi * 2,
      ff: [a[0] + 1, a[1]], fb: [b[0] + 1, b[1]],
      hand: [1.5 + 0.8 * s, 11.5 + 0.5 * bob], blade: 200 + 4 * s, eb: 1,
    };
  });
}

const RISE: K[] = [
  { at: 0, pose: { py: 9.5, lean: 6, ff: [2.5, 1.5], fb: [-2, 2.8], cb: 1.5, hb: 2.2, hf: 2.8, hood: -38, hand: [4.5, 12.5], blade: -112 } },
  { at: 1, pose: { py: 9.6, lean: 5, ff: [2.6, 2.4], fb: [-1.8, 3.6], cb: 1.8, hb: 3.2, hf: 3.4, hood: -24, hand: [4.6, 13], blade: -100 }, ease: E.out },
];

const APEX: K[] = [
  { at: 0, pose: { py: 9.6, lean: 4, ff: [2.6, 3], fb: [-1.6, 4], cb: 2, hb: 4.5, hf: 4.5, hood: -6, hand: [5, 13.5], blade: -80, wave: 0.6 } },
  { at: 0.5, pose: { py: 9.6, lean: 3, ff: [2.8, 3.4], fb: [-1.4, 4.4], cb: 2.6, cf: 1.4, hb: 5.8, hf: 5.6, hood: 6, hand: [5.4, 14], blade: -70, ph: 0.25 } },
  { at: 1, pose: { py: 9.4, lean: 2, ff: [2.4, 2], fb: [-1.8, 3], cb: 2.6, cf: 1.6, hb: 7.2, hf: 6.6, hood: 16, hand: [5.4, 14.4], blade: -68, ph: 0.5 } },
];

const FALL = (n: number): P[] =>
  even(n).map((t) => {
    const s = Math.sin(2 * Math.PI * t);
    return {
      ...B,
      py: 9.2, lean: 2, ff: [2.2, 0.6 + 0.4 * s], fb: [-2, 1.6 - 0.4 * s],
      cb: 2.6 + 0.5 * s, cf: 1.6 - 0.4 * s, hb: 9 + 0.8 * Math.sin(2 * Math.PI * t + 1), hf: 8 + 0.8 * s, wave: 1.2, ph: t,
      hood: 26 + 5 * s, hand: [5.2, 14.2], blade: -66,
    };
  });

const LAND: K[] = [
  { at: 0, pose: { py: 6.4, lean: 13, ff: [4.2, 0], fb: [-4.2, 0], cf: 2.2, cb: 2.6, hf: 1.4, hb: 1.4, wave: 0.5, hood: -26, hand: [6.2, 8.6], blade: -38 } },
  { at: 0.5, pose: { py: 7.9, lean: 8, ff: [3.6, 0], fb: [-3.4, 0], cf: 1, cb: 1.4, hf: 3, hb: 2.8, hood: -18, hand: [5.8, 10.2], blade: -50 } },
  { at: 1, pose: {}, ease: E.back },
];

const AIRJUMP: K[] = [
  { at: 0, pose: { py: 10, lean: 2, ff: [2.2, 4.5], fb: [-1, 5.5], cf: -1, cb: 0, hb: 6, hf: 6, hood: -20, hand: [4.5, 13], blade: -90 } },
  { at: 0.3, pose: { py: 10.4, lean: 0, ff: [3, 2.5], fb: [-2.5, 3.5], cf: 3.4, cb: 4.4, hf: 6.4, hb: 6.8, wave: 1, ph: 0.3, hood: -4, hand: [8, 15.5], blade: 28, off: 1, oh: [-7, 15.5] }, ease: E.out },
  { at: 0.7, pose: { py: 10, lean: 4, ff: [2.4, 1.2], fb: [-2, 2.2], cf: 1, cb: 2, hf: 3.6, hb: 3.4, ph: 0.6, hood: -30, hand: [5.5, 13.5], blade: -60, off: 0 } },
  { at: 1, pose: { py: 9.6, lean: 5, ff: [2.5, 1.6], fb: [-2, 2.8], cb: 1.6, hb: 2.6, hf: 3, hood: -34, hand: [4.6, 12.6], blade: -100 } },
];

/** Frames: 0 the burst, 1–2 the streak, 3 the brake (the sim picks them by the dash's ticks). */
const DASH: P[] = [
  { ...B, py: 8.2, lean: 30, ff: [4.2, 0.6], fb: [-5, 2.2], cf: -1, cb: 6, hf: 4, hb: 7, wave: 0.8, ph: 0, hood: 16, hand: [-0.5, 10.5], blade: 196, eye: 2 },
  { ...B, py: 8.4, lean: 34, ff: [3.6, 2.2], fb: [-6, 3.6], cf: -1.4, cb: 8.4, hf: 5, hb: 8.6, wave: 1, ph: 0.35, hood: 22, hand: [-1.4, 10.2], blade: 192, eye: 2 },
  { ...B, py: 8.4, lean: 34, ff: [3.4, 2.6], fb: [-6.2, 3.8], cf: -1.4, cb: 8.8, hf: 5.4, hb: 9, wave: 1, ph: 0.7, hood: 24, hand: [-1.4, 10], blade: 191, eye: 2 },
  { ...B, py: 7.6, lean: 16, ff: [4.6, 0], fb: [-3.2, 0], cf: 0.6, cb: 4, hf: 3, hb: 5, wave: 0.7, ph: 0.9, hood: 6, hand: [3, 11], blade: 212, eye: 1 },
];

// Attacks, keyed in ticks of a 34-tick swing.
const SWING_END = 34;

const SIDE1: K[] = [
  { at: 0, pose: { lean: 14, py: 9.4, hy: -0.3, ff: [5.6, 0], fb: [-3.2, 0], hand: [8, 17.6], blade: 34, cf: 1.6, cb: 1.2, hf: 5.2, hb: 5.6, hood: -2, eye: 2 } },
  { at: 2, pose: { lean: 20, py: 8.8, ff: [6.2, 0], hand: [10, 13], blade: -32, cb: 2.8, hb: 7, hood: 10, ph: 0.2 }, ease: E.out },
  { at: 4, pose: { lean: 22, py: 8.3, hand: [9.4, 10.4], blade: -66, cb: 3.4, hb: 7.6, ph: 0.4, hood: 14 }, ease: E.out },
  { at: 9, pose: { lean: 18, py: 8.4, hand: [8.4, 10.2], blade: -70, cb: 2.6, hb: 6.4, ph: 0.6, hood: 6, eye: 1 }, ease: E.out },
  { at: SWING_END, pose: { ...pick(B, ['lean', 'py', 'hy', 'ff', 'fb', 'hand', 'blade', 'cf', 'cb', 'hf', 'hb', 'hood', 'ph']) }, ease: E.inOut },
];

const SIDE2: K[] = [
  { at: 0, pose: { lean: 10, py: 8.8, ff: [5, 0], fb: [-3.8, 0], hand: [7.6, 9.6], blade: -32, cb: 2, hb: 5.6, hood: -6, eye: 2 } },
  { at: 2, pose: { lean: 6, py: 9.8, hand: [10, 15.5], blade: 36, cf: 1.4, cb: 2.8, hb: 6.8, hood: 4, ph: 0.2 }, ease: E.out },
  { at: 4, pose: { lean: 0, py: 10.4, hy: 0.4, hand: [9, 19], blade: 62, cb: 3.2, hb: 7.4, ph: 0.4, hood: 10 }, ease: E.out },
  { at: 10, pose: { lean: 2, py: 9.8, hy: 0.2, hand: [8.4, 17.6], blade: 54, cb: 2.4, hb: 6, ph: 0.6, eye: 1 }, ease: E.out },
  { at: SWING_END, pose: { ...pick(B, ['lean', 'py', 'hy', 'ff', 'fb', 'hand', 'blade', 'cf', 'cb', 'hf', 'hb', 'hood', 'ph']) }, ease: E.inOut },
];

const SIDE3: K[] = [
  { at: 0, pose: { lean: 20, py: 8.4, ff: [7, 0], fb: [-5.4, 0], hand: [9.6, 16.4], blade: -6, cf: 2.8, cb: 3.2, hf: 4, hb: 6.4, hood: 6, eye: 2 } },
  { at: 2, pose: { lean: 28, py: 6.8, ff: [7.6, 0], fb: [-6, 0], hand: [10.6, 9.4], blade: -84, cb: 4.6, hb: 8, hf: 3, hood: 16 }, ease: E.out },
  { at: 4, pose: { lean: 30, py: 6.2, hand: [10.6, 8], blade: -94, cb: 5.2, hb: 8.4, ph: 0.4, hood: 18 }, ease: E.out },
  { at: 14, pose: { lean: 26, py: 6.5, hand: [10.2, 8.4], blade: -90, cb: 4, hb: 6.6, ph: 0.6, hood: 8, eye: 1 }, ease: E.out },
  { at: SWING_END, pose: { ...pick(B, ['lean', 'py', 'hy', 'ff', 'fb', 'hand', 'blade', 'cf', 'cb', 'hf', 'hb', 'hood', 'ph']) }, ease: E.inOut },
];

const UP: K[] = [
  { at: 0, pose: { lean: -2, py: 10.6, hy: 0.6, ff: [3.4, 0], fb: [-2.8, 0], hand: [6.2, 25.4], blade: 84, eb: -1, cb: 1.4, hb: 4.6, hood: -34, eye: 2 } },
  { at: 2, pose: { lean: 4, py: 10.2, hand: [8.4, 22.6], blade: 8, hood: -24, cb: 2, hb: 5.4 }, ease: E.out },
  { at: 4, pose: { lean: 8, py: 9.6, hy: 0.2, hand: [9.4, 18.8], blade: -20, hood: -14, eb: 1, cb: 2.4, hb: 5.8, ph: 0.3 }, ease: E.out },
  { at: 12, pose: { lean: 7, py: 9.2, hy: 0, hand: [7.2, 14.6], blade: -40, hood: -10, cb: 1.6, hb: 5, ph: 0.5, eye: 1 }, ease: E.out },
  { at: SWING_END, pose: { ...pick(B, ['lean', 'py', 'hy', 'ff', 'fb', 'hand', 'blade', 'cf', 'cb', 'hf', 'hb', 'hood', 'ph']) }, ease: E.inOut },
];

const DOWN: K[] = [
  { at: 0, pose: { lean: 4, py: 11, ff: [3.4, 4.6], fb: [-1.6, 5.6], hand: [3.6, 7.6], blade: -95, cb: 1.6, cf: 1, hb: 8, hf: 8, wave: 1, hood: 24, eye: 2 } },
  { at: 2, pose: { hand: [1.6, 8.6], blade: -150, cb: 2.2, hb: 8.6, ph: 0.25 }, ease: E.out },
  { at: 4, pose: { hand: [0.6, 9.6], blade: -176, ph: 0.45, hood: 28 }, ease: E.out },
  { at: 12, pose: { py: 10, ff: [3, 3], fb: [-1.8, 4], hand: [3.4, 11.4], blade: -130, hb: 7, hf: 6.6, ph: 0.7, eye: 1 }, ease: E.out },
  { at: SWING_END, pose: { py: 9.4, ff: [2.6, 1.6], fb: [-2, 2.6], hand: [4.8, 12.6], blade: -96, cb: 1.8, cf: 0, hb: 4, hf: 4, hood: 10 }, ease: E.inOut },
];

function pick(p: P, keys: readonly (keyof P)[]): Partial<P> {
  const o: Partial<P> = {};
  for (const k of keys) (o as Record<string, unknown>)[k] = p[k];
  return o;
}

const HURT: P[] = [
  { ...B, lean: -14, py: 9, hx: -1, hy: 0.4, hood: 22, ff: [4, 0], fb: [-3, 0.6], cf: 3, cb: -1, hf: 6, hb: 4, wave: 0.8, hand: [7, 15.4], blade: 42, off: 1, oh: [-5, 15], eye: 0 },
  { ...B, lean: -8, py: 8.6, hx: -0.5, hood: 8, ff: [3.6, 0], fb: [-2.8, 0], cf: 1.6, cb: 0, hf: 5, hb: 4, hand: [6.4, 13], blade: 8, off: 1, oh: [-4, 13], eye: 0.5 },
];

const DEATH = (): P[] => {
  const kneel: Partial<P> = { py: 5, lean: 9, hy: -1, hood: -20, ff: [3.6, 0], fb: [-3, 0], cf: 1.4, cb: 1.6, hf: 1.4, hb: 1.2, hand: [5.2, 6.4], blade: -82, eye: 0 };
  const slump: Partial<P> = { ...kneel, py: 4.6, lean: 15, hy: -1.6, hood: -28, hand: [5.6, 6], eye: 0 };
  return [
    { ...B, ...HURT[0]!, eye: 0 },
    { ...B, py: 7, lean: -6, ff: [3, 0], fb: [-3.6, 0], hood: 10, hand: [6, 10], blade: -30, eye: 0 },
    { ...B, ...kneel },
    { ...B, ...slump },
    { ...B, ...slump, hood: -30 },
    { ...B, ...slump, form: 0.92 },
    { ...B, ...slump, form: 0.7 },
    { ...B, ...slump, form: 0.42 },
    { ...B, ...slump, form: 0.18 },
    { ...B, ...slump, form: 0.04 },
  ];
};

/** 0–2 form from card dust (frozen), 3 falls, 4–5 land. */
const DROPIN = (): P[] => {
  const fall = FALL(4)[0]!;
  const land = keyed(B, LAND, [0, 0.5]);
  return [
    { ...fall, form: 0.14 },
    { ...fall, form: 0.45 },
    { ...fall, form: 0.8 },
    fall,
    land[0]!,
    land[1]!,
  ];
};

const INTERACT: K[] = [
  { at: 0, pose: {} },
  { at: 0.35, pose: { lean: 10, off: 1, oh: [8.4, 15], hood: -6, hand: [4.6, 11], blade: -64 }, ease: E.out },
  { at: 0.7, pose: { lean: 10, off: 1, oh: [8.6, 15.2] } },
  { at: 1, pose: { lean: 6, off: 1, oh: [4, 12.5] } },
];

const DRINK: K[] = [
  { at: 0, pose: { off: 1, vial: 1, oh: [3, 12] } },
  { at: 0.3, pose: { off: 1, vial: 1, oh: [4.6, 21.4], hy: 0.4, lean: -4, hood: 6 }, ease: E.out },
  { at: 0.7, pose: { off: 1, vial: 1, oh: [4.6, 21.6], eye: 2 } },
  { at: 1, pose: { off: 1, vial: 0, oh: [3, 12.5], hy: 0, lean: 4, hood: -10, eye: 1 } },
];

const CAST_Q: K[] = [
  { at: 0, pose: {} },
  { at: 0.5, pose: { hand: [4, 24.4], blade: 88, eb: -1, lean: -2, py: 10, hood: -30, eye: 2 }, ease: E.out },
  { at: 1, pose: { hand: [4, 24.6], blade: 89, eb: -1, lean: -2, py: 10, hood: -28, eye: 2 } },
];

const CAST_E: K[] = [
  { at: 0, pose: { off: 1, oh: [3, 14] } },
  { at: 0.5, pose: { off: 1, oh: [9.6, 18], lean: 8, hood: 0, eye: 2 }, ease: E.out },
  { at: 1, pose: { off: 1, oh: [9.8, 18.2], lean: 8, eye: 2 } },
];

const CAST_R: K[] = [
  { at: 0, pose: { off: 1, oh: [0, 14] } },
  { at: 0.4, pose: { off: 1, oh: [-1, 25], hand: [4, 25], blade: 96, eb: -1, py: 10.5, lean: -3, hood: -32, eye: 2 }, ease: E.out },
  { at: 1, pose: { off: 1, oh: [-1.2, 25.4], hand: [4.2, 25.4], blade: 97, eb: -1, py: 10.6, lean: -3, hood: -30, eye: 2 } },
];

const CROUCH: P[] = [
  { ...B, py: 6.2, tl: 8.2, lean: 26, hy: -1.2, ff: [3.6, 0], fb: [-3.6, 0], cf: 1.6, cb: 2, hf: 2.2, hb: 2, hood: -10, hand: [6.4, 7.6], blade: -30 },
  { ...B, py: 3.8, tl: 6.6, lean: 46, hy: -2.4, ff: [4, 0], fb: [-4, 0], cf: 2.4, cb: 2.8, hf: 1, hb: 1, wave: 0.2, hood: -4, hand: [7, 5], blade: -14 },
];

const WALL: P[] = [
  { ...B, lean: -6, py: 9.4, ff: [2.2, 0.6], fb: [-4.2, 4], off: 1, oh: [-5.6, 16.4], hand: [5, 13], blade: -40, cb: -1.4, cf: 1, hb: 6.4, hf: 5, wave: 0.6, hood: 30 },
  { ...B, lean: -6, py: 9.4, ff: [2.2, 0.8], fb: [-4.2, 4.2], off: 1, oh: [-5.6, 16.6], hand: [5, 13.2], blade: -40, cb: -1.2, cf: 1.2, hb: 7, hf: 5.6, wave: 0.6, ph: 0.5, hood: 34 },
];

/** Ladders and vines: hand over hand, the blade sheathed. */
const CLIMB = (n: number): P[] =>
  even(n).map((t) => {
    const s = Math.sin(2 * Math.PI * t);
    return {
      ...B,
      lean: 0, py: 9.4, bl: 0, eb: -1, off: 1,
      hand: [3.2, 21 + 3 * s], oh: [-0.8, 21 - 3 * s],
      ff: [2, 2 + 2 * Math.max(0, -s)], fb: [-1.6, 2 + 2 * Math.max(0, s)],
      cb: 0.6, cf: 0, hb: 4, hf: 4, hood: -16, wave: 0.4, ph: t,
    };
  });

function idle(n: number): P[] {
  return keyed(B, [
    { at: 0, pose: {} },
    { at: 0.5, pose: { py: 8.6, hy: -0.4, hand: [5.5, 11.1], blade: -60, hood: -16, ph: 0.5, cb: 0.8 } },
  ], even(n), 1);
}

const attack = (keys: readonly K[]): P[] => keyed(B, keys, NIL_ATTACK_TICKS);

/** Every clip's frames, in `NIL_CLIPS` order and counts. */
export function nilPoses(): Record<NilClipName, P[]> {
  const C = NIL_CLIPS;
  const out: Record<NilClipName, P[]> = {
    idle: idle(C.idle.frames),
    run: run(C.run.frames),
    rise: keyed(B, RISE, span(C.rise.frames)),
    apex: keyed(B, APEX, span(C.apex.frames)),
    fall: FALL(C.fall.frames),
    land: keyed(B, LAND, span(C.land.frames)),
    airjump: keyed(B, AIRJUMP, span(C.airjump.frames)),
    dash: DASH,
    side1: attack(SIDE1),
    side2: attack(SIDE2),
    side3: attack(SIDE3),
    up: attack(UP),
    down: attack(DOWN),
    hurt: HURT,
    death: DEATH(),
    dropin: DROPIN(),
    interact: keyed(B, INTERACT, span(C.interact.frames)),
    drink: keyed(B, DRINK, span(C.drink.frames)),
    castQ: keyed(B, CAST_Q, span(C.castQ.frames)),
    castE: keyed(B, CAST_E, span(C.castE.frames)),
    castR: keyed(B, CAST_R, span(C.castR.frames)),
    crouch: CROUCH,
    wall: WALL,
    climb: CLIMB(C.climb.frames),
  };
  for (const [clip, list] of Object.entries(out)) {
    const want = C[clip as NilClipName].frames;
    if (list.length !== want) throw new Error(`nilRig: ${clip} has ${list.length} poses, NIL_CLIPS says ${want}`);
  }
  return out;
}

// ---- joints (rig units) and anchors (frame px).

export interface NilJoints {
  pelvis: Pt;
  neck: Pt;
  head: Pt;
  /** Torso up and forward unit vectors. */
  up: Pt;
  fwd: Pt;
  shoulderF: Pt;
  shoulderB: Pt;
  hipF: Pt;
  hipB: Pt;
  /** The scarf's knot at the back of the neck. */
  knot: Pt;
  /** The blade's tip (null when sheathed). */
  tip: Pt | null;
}

const rad = (d: number): number => (d * Math.PI) / 180;

export function nilJoints(p: P): NilJoints {
  const l = rad(p.lean);
  const up: Pt = [Math.sin(l), Math.cos(l)];
  const fwd: Pt = [Math.cos(l), -Math.sin(l)];
  const pelvis: Pt = [p.px, p.py];
  const neck: Pt = [p.px + up[0] * p.tl, p.py + up[1] * p.tl];
  const head: Pt = [neck[0] + up[0] * 5 + p.hx + 0.4, neck[1] + up[1] * 5 + p.hy];
  const at = (o: Pt, f: number, u: number): Pt => [o[0] + fwd[0] * f + up[0] * u, o[1] + fwd[1] * f + up[1] * u];
  const t = rad(p.blade);
  return {
    pelvis, neck, head, up, fwd,
    shoulderF: at(neck, 2.3, -1.3),
    shoulderB: at(neck, -2.3, -1.3),
    hipF: at(pelvis, 1.2, 0),
    hipB: at(pelvis, -1.2, 0),
    knot: at(neck, -3.1, 0.2),
    tip: p.bl > 0 ? [p.hand[0] + Math.cos(t) * p.bl, p.hand[1] + Math.sin(t) * p.bl] : null,
  };
}

/** Rig → frame px (the pixel containing the point). */
export const nilPx = (pt: Pt): [number, number] => [Math.floor(NIL_FRAME.w / 2 + pt[0]), Math.floor(NIL_FRAME.ground - pt[1])];

/** The head's centre in frame px, snapped to a pixel's centre: the skull, the mask and the hair's roots are drawn on it. */
export const nilHeadPx = (j: NilJoints): Pt => {
  const [x, y] = nilPx(j.head);
  return [x + 0.5, y + 0.5];
};

/** The half-mask's letter art origin (frame px, its top-left corner); the ember eye is the pixel below it. */
export const nilMask = (j: NilJoints): [number, number] => {
  // Fixed to the head's own pixel (the painter snaps the head there), so mask and hair never drift apart.
  const [x, y] = nilPx(j.head);
  return [x + 1, y - 1];
};

/**
 * The hair's back mass: three roots fanned from the nape (the user, 2026-12-08: "change her hair so its more flowing
 * like mikasa from aot"). The frame paints each as a short tapered lock; the view's live strands (`nilHair.ts`) take
 * over at its tip and carry the length, so the join is the root's own end (same direction, same width).
 */
export interface NilHairSpec {
  /** The root's base from the head centre (frame px, y down), its fan angle added to the pose's streaming angle (deg), length, and radii at the base and the tip. */
  readonly bx: number;
  readonly by: number;
  readonly da: number;
  readonly len: number;
  readonly ra: number;
  readonly rb: number;
  /** The live strand: links beyond the tip and each link's length (px), its sway's phase offset (turns). */
  readonly links: number;
  readonly seg: number;
  readonly sway: number;
  /** How much the air takes it (its lightness: the top lock lifts and streams most, the low one hangs). */
  readonly air: number;
  /** How much gravity takes it (the top lock floats, the low one hangs: they fan apart). */
  readonly grav: number;
  /** The live ribbon's look: its wave's reach (px) and length (cycles), the swell of its middle (0–1), and whether a sheen runs down it (hair, not cloth). */
  readonly wave: number;
  readonly cycles: number;
  readonly bulge: number;
  readonly sheen: boolean;
}
/** Nil's head: a hood with a flowing tail (the default), or hair (the Settings row "Hair instead of hood"). */
export type NilLook = 'hood' | 'hair';

/**
 * The tail on his head that flows (the user, 2026-12-08: first "change her hair so its more flowing like mikasa from aot"
 * and "as one entity, and not in multiple strings", then "make the character hooded instead of having hair, but the hood
 * can flow a bit", then "make the hair and hood an adjustable change in the settings").
 * - `hood`: the frame paints a round hood with a swept tail pointing where the pose's `hood` angle says (`bx`, `by` its
 *   base from the head centre, `len` its length, `ra` and `rb` its radii at the base and the tip); the view carries the
 *   tip on as a short live ribbon of the same cloth (`links` of `seg` px), swaying a little with his motion.
 * - `hair`: the frame paints one wide lock off the back of the head under a hand-pixelled crown, fringe and face locks;
 *   the view carries it on as one tapering ribbon of hair with a sheen.
 * (The names are the hair's: the machinery was built for it.)
 */
export const NIL_HAIR_SPECS: Readonly<Record<NilLook, readonly NilHairSpec[]>> = {
  hood: [{ bx: -2.2, by: -1.2, da: 0, len: 6.6, ra: 2.5, rb: 1.5, links: 4, seg: 2.1, sway: 0, air: 1, grav: 0.7, wave: 2.2, cycles: 1.1, bulge: 0.08, sheen: false }],
  hair: [{ bx: -2.3, by: 0.4, da: 0, len: 4.6, ra: 2.9, rb: 2.5, links: 6, seg: 2.3, sway: 0, air: 1.1, grav: 0.75, wave: 5.2, cycles: 1.45, bulge: 0.32, sheen: true }],
};
/** The default look's spec (the hood). */
export const NIL_HAIR: readonly NilHairSpec[] = NIL_HAIR_SPECS.hood;

/** One root in frame px (y down): from `a` (inside the head) to its tip `b`. */
export interface NilHairRoot {
  readonly a: Pt;
  readonly b: Pt;
  readonly ra: number;
  readonly rb: number;
}

/** The roots of a pose for a look: the hood's tail is swept by the pose's `hood` angle (as the hood always was), the hair streams back from it; each sways slowly (the cloak's phase). */
export function nilHairRoots(p: P, look: NilLook = 'hood'): NilHairRoot[] {
  const [hx, hy] = nilHeadPx(nilJoints(p));
  return NIL_HAIR_SPECS[look].map((s) => {
    if (look === 'hood') {
      const a = rad(p.hood + 2 * Math.sin(2 * Math.PI * (p.ph + s.sway)));
      return { a: [hx + s.bx, hy + s.by] as Pt, b: [hx - 1.6 - Math.cos(a) * s.len, hy + s.by + Math.sin(a) * s.len] as Pt, ra: s.ra, rb: s.rb };
    }
    const a = rad(p.hood * 0.3 + s.da * 0.8 + 3.5 * Math.sin(2 * Math.PI * (p.ph + s.sway)));
    const base: Pt = [hx + s.bx, hy + s.by];
    return { a: base, b: [base[0] - Math.cos(a) * s.len, base[1] - Math.sin(a) * s.len] as Pt, ra: s.ra, rb: s.rb };
  });
}

export interface NilAnchors {
  /** Offsets from the sprite's origin (its centre at the feet), px, facing right; y down. */
  readonly knot: Pt;
  /** The head's centre (the view hides the scarf behind the head). */
  readonly head: Pt;
  /** The skull's centre, snapped to its pixel (the view hides the hair's strands behind it). */
  readonly skull: Pt;
  readonly eye: Pt;
  readonly tip: Pt | null;
  /** The hair's roots: each lock's base and its tip (the live strand starts there; same offsets, facing right). */
  readonly hair: readonly (readonly [Pt, Pt])[];
  readonly eyeOn: number;
  /** 1 whole; below 1 while forming from card dust or dissolving (the view hides the scarf and the glow). */
  readonly form: number;
}

const cache: Partial<Record<NilLook, Record<string, NilAnchors[]>>> = {};

/** The anchors of every frame by clip, for a look (computed once each). */
export function nilAnchors(look: NilLook = 'hood'): Readonly<Record<string, readonly NilAnchors[]>> {
  const hit = cache[look];
  if (hit) return hit;
  const poses = nilPoses();
  const o: Record<string, NilAnchors[]> = {};
  for (const [clip, list] of Object.entries(poses))
    o[clip] = list.map((p) => {
      const j = nilJoints(p);
      const off = (pt: Pt): Pt => [pt[0], NIL_FRAME.ground - NIL_FRAME.feet - pt[1]];
      const m = nilMask(j);
      const eye: Pt = [m[0] + 0.5 - NIL_FRAME.w / 2, m[1] + 1.5 - NIL_FRAME.feet];
      const frameOff = (pt: Pt): Pt => [pt[0] - NIL_FRAME.w / 2, pt[1] - NIL_FRAME.feet];
      const hair = nilHairRoots(p, look).map((r) => [frameOff(r.a), frameOff(r.b)] as const);
      const hd = nilHeadPx(j);
      return { knot: off(j.knot), head: off(j.head), skull: frameOff(hd), eye, tip: j.tip ? off(j.tip) : null, hair, eyeOn: p.form < 1 ? 0 : p.eye, form: p.form };
    });
  return (cache[look] = o);
}
