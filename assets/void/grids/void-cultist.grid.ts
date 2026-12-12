/**
 * The Void Cultist, the Thousand-Masked (VOID stream): chamber 2's boss (a Queen's format: a fast, slashy assassin who
 * blinks through candle smoke and throws fans of daggers; `src/content/void/cultist.ts`, `CULTIST_ANIMS`).
 * Code-painted by `assets/void/gen/cultist.ts`; this file lists each clip's poses.
 *
 * 96×72 frames, facing right, the soles on the bottom row, the body's centre on column 48 (the anchor bottom-centre);
 * she stands about 50 px tall. 12 colours: the void ink and near-black, blood ×2, bone ×3, void-fire ×3, a smoke
 * violet, the glint.
 *
 * Smooth motion: each move is keyed (`sample`, eased in and out) between poses of the skeleton; the arms and legs are
 * two-bone IK chains aimed at hand and foot targets, so a tween swings them in arcs. Two hand positions are fixed by the
 * brain: the fan is held, and leaves the hand, about 8 px forward and 38 px up from the anchor (`FAN_HAND`).
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { ease, sample, type Key } from '../../core/animkit.ts';
import { BASE, CULTIST_PALETTE, CX, encode, GROUND, H, paintPose, shoulderN, W, type CPose } from '../gen/cultist.ts';

const TAU = Math.PI * 2;
const idx = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** Where the fan is held and thrown from (frame px): +8 px forward, −38 px up from the anchor (`CULTIST.fan.hand`). */
export const FAN_HAND = [CX + 8, GROUND - 38] as const;

/** The near-hand target that puts the hand on a frame point, for a pose's body. */
function handAt(p: Partial<CPose>, x: number, y: number): number[] {
  const s = shoulderN({ ...BASE, ...p });
  return [x - s[0], y - s[1]];
}

/** Keyed poses sampled at the frame indices, the cloth's ripple running `ph` turns over the clip. */
function keyed(keys: readonly Key<CPose>[], n: number, ph = 0, loop = false): CPose[] {
  return sample(BASE, keys, idx(n), loop ? { period: n } : undefined).map((q, i) => ({ ...q, phase: q.phase + (ph * i) / n }));
}

/** A stride's foot over one turn: planted and sweeping back, then lifted and swung forward. */
function stride(u0: number, len: number, lift: number): [number, number] {
  const u = ((u0 % 1) + 1) % 1;
  if (u < 0.4) return [len - 2 * len * (u / 0.4), 0];
  const s = (u - 0.4) / 0.6;
  return [-len + 2 * len * ease.inOut(s), Math.sin(Math.pow(s, 0.7) * Math.PI) * lift];
}

const clips: Record<string, CPose[]> = {};

// ---- idle: the low, coiled guard, daggers reversed; a slow breath (the pelvis sinks), the mantle's masks stirring.
clips['idle'] = idx(8).map((i) => {
  const t = i / 8;
  const b = [0, 0, 0.5, 1, 1, 1, 0.5, 0][i]!;
  return { ...BASE, hip: [0, 5 + b], lean: 18 + b, nh: [8, 3 + b * 0.6], fh: [-3, 9 + b * 0.5], nb: -66 - b * 4, fb: -150 + b * 3, tilt: -4 - b, phase: t, wind: 0.12 + 0.06 * Math.sin(TAU * t), eyes: 1 + 0.2 * Math.sin(TAU * t) };
});

// ---- run: a low sprint, the torso pitched forward, long strides, both blades trailing back, the robe streaming.
clips['run'] = idx(8).map((i) => {
  const t = i / 8;
  const nf = stride(t, 15, 11);
  const ff = stride(t + 0.5, 15, 11);
  const bob = Math.abs(Math.cos(TAU * t)) > 0.7 ? 1.5 : 0;
  return { ...BASE, bx: 1, hip: [0, 5 + bob], lean: 40, head: [1, 0.5], tilt: -16, nf, ff, nh: [-5 - nf[0] * 0.15, 8], fh: [-7 - ff[0] * 0.15, 7], nb: -160, fb: -168, wind: 0.95, phase: t * 2 };
});

// ---- dashWindup: sinks into a deep crouch, weight back, the near blade drawn back; the glint: "about to lunge".
clips['dashWindup'] = keyed([
  { at: 0, pose: {} },
  { at: 2, pose: { hip: [-2, 9], lean: 26, nf: [10, 0], ff: [-11, 0], nh: [-3, 6], fh: [5, 5], nb: -170, fb: -40, tilt: -12, wind: 0.3 }, ease: ease.out },
  { at: 4, pose: { hip: [-4, 12], lean: 32, nf: [11, 0], ff: [-13, 0], nh: [-9, 4], fh: [6, 4], nb: 172, fb: -30, tilt: -22, head: [1, 1], wind: 0.45, glint: 'n' }, ease: ease.inOut },
  { at: 5, pose: { hip: [-4, 13] } },
], 6, 1);

// ---- dash: a horizontal streak, the body nearly flat, both blades forward, speed lines trailing.
clips['dash'] = idx(4).map((i) => {
  const w = [0, 1, 0, 1][i]!;
  return { ...BASE, hip: [0, 12 + w * 0.5], lean: 74, head: [2, 0], tilt: -64, nh: [10, 0], fh: [9, 3], nb: 4, fb: -8, nf: [15, 0], ff: [-19, 2 + w], wind: 1, phase: i / 4, streak: 1, eyes: 1.4 };
});

// ---- slash: drawn back (0–1), the cut (2: a wide forward arc), the follow-through (3–5).
clips['slash'] = keyed([
  { at: 0, pose: { hip: [-1, 7], lean: 10, nh: [-6, -4], nb: 150, fh: [5, 6], fb: -40, nf: [9, 0], ff: [-10, 0], tilt: -8 } },
  { at: 1, pose: { hip: [-2, 7], lean: 4, nh: [-8, -6], nb: 160, tilt: -10 }, ease: ease.out },
  { at: 2, pose: { hip: [3, 8], lean: 30, nh: [10, 2], nb: -20, smear: [158, -20, 0.6], fh: [-6, 8], fb: -150, nf: [11, 0], tilt: -6, wind: 0.5 }, ease: ease.outExpo },
  { at: 3, pose: { hip: [3, 9], lean: 34, nh: [6, 8], nb: -80, smear: [10, -80, 0.85], tilt: 2, wind: 0.4 }, ease: ease.out },
  { at: 4, pose: { hip: [3, 9], lean: 32, nh: [4, 9], nb: -110, smear: [], tilt: 2 }, ease: ease.out },
  { at: 5, pose: { hip: [2, 7], lean: 24, nh: [6, 6], nb: -80, tilt: -2, wind: 0.2 }, ease: ease.inOut },
], 6, 0.6);

// ---- flurry: three quick cuts, three frames each: high (down from above), low (a sweep at the shins), mid.
clips['flurry'] = keyed([
  { at: 0, pose: { hip: [0, 5], lean: 14, nh: [1, -9], nb: 110, fh: [-6, 8], fb: -150, nf: [10, 0], ff: [-9, 0] } },
  { at: 1, pose: { hip: [2, 7], lean: 28, nh: [9, 4], nb: -40, smear: [110, -40], tilt: 4 }, ease: ease.out },
  { at: 2, pose: { hip: [2, 8], lean: 30, nh: [4, 9], nb: -100, smear: [], fh: [-7, 6], fb: 170 } },
  { at: 3, pose: { hip: [0, 12], lean: 30, nh: [-4, 7], nb: -160, fh: [3, 4], fb: -170, nf: [12, 0], ff: [-12, 0], tilt: 8 } },
  { at: 4, pose: { hip: [3, 13], lean: 36, fh: [10, 11], fb: -10, fsmear: [-178, -8, 0.4], nh: [-6, 8], nb: -170 }, ease: ease.out },
  { at: 5, pose: { hip: [3, 12], lean: 34, fh: [6, 13], fb: -50, fsmear: [] } },
  { at: 6, pose: { hip: [1, 8], lean: 20, nh: [-5, 1], nb: 172, fh: [-2, 10], fb: -130, tilt: -2 } },
  { at: 7, pose: { hip: [3, 8], lean: 30, nh: [11, 0], nb: 2, smear: [172, 2, 0.34], tilt: -6, nf: [12, 0], ff: [-10, 0] }, ease: ease.out },
  { at: 8, pose: { hip: [3, 8], lean: 30, nh: [8, 4], nb: -50, smear: [], tilt: -4, wind: 0.4 } },
], 9, 1);

// ---- vanish: a quick crouch, then she melts into candle smoke from the hem up; the last frame is a few wisps.
clips['vanish'] = keyed([
  { at: 0, pose: { hip: [0, 7], lean: 22, nh: [2, 7], nb: -120, fh: [-5, 8], fb: -150, tilt: 4 } },
  { at: 1, pose: { hip: [0, 9], lean: 26, nh: [-1, 8], nb: -150, tilt: 6, fade: 0.16, wind: 0.3, flare: 0.2 } },
  { at: 4, pose: { hip: [0, 10], lean: 28, fade: 0.74, flare: 0.5 }, ease: ease.linear },
  { at: 5, pose: { fade: 1 } },
], 6, 1);

// ---- appear: the reverse: first a few wisps, then she re-forms from the hood down, crouched and slash-ready.
clips['appear'] = keyed([
  { at: 0, pose: { hip: [-1, 9], lean: 14, nh: [-6, -3], nb: 150, fh: [5, 6], fb: -40, nf: [10, 0], ff: [-11, 0], tilt: -10, fade: 1, flare: 0.5, wind: 0.3 } },
  { at: 1, pose: { fade: 0.8 } },
  { at: 4, pose: { fade: 0.06, flare: 0.1 }, ease: ease.out },
  { at: 5, pose: { hip: [-1, 8], lean: 12, nh: [-6, -4], fade: 0, flare: 0, wind: 0.2 } },
], 6, 1);

// ---- leap: a back-hop: the spring, knees tucking, blades held forward on guard, the cloth blown forward.
clips['leap'] = keyed([
  { at: 0, pose: { hip: [0, 10], lean: 24, nh: [4, 6], nb: -120, fh: [-4, 6], fb: -150, nf: [8, 0], ff: [-8, 0], tilt: 2 } },
  { at: 1, pose: { hip: [-1, 3], lean: 8, nh: [8, -1], nb: -50, fh: [5, 2], fb: -40, nf: [6, 7], ff: [-3, 9], wind: -0.4, tilt: -6, flare: 0.5 }, ease: ease.out },
  { at: 2, pose: { hip: [-1, 3], lean: 6, nf: [7, 9], ff: [-1, 10], tilt: -8, wind: -0.5, flare: 0.6 } },
  { at: 3, pose: { hip: [0, 4], lean: 12, nf: [9, 5], ff: [-6, 6], flare: 0.4, wind: -0.2 } },
], 4, 0.6);

// ---- castWindup: the near hand draws a fan of daggers from the mantle and spreads it at the chest (the tell).
const HOLD: Partial<CPose> = { hip: [-2, 5], lean: -4, tilt: -10 };
clips['castWindup'] = keyed([
  { at: 0, pose: { hip: [0, 6], lean: 16 } },
  { at: 1, pose: { hip: [0, 6], lean: 14, nh: [-4, -1], nb: 120, bare: true, tilt: -2 }, ease: ease.out },
  { at: 2, pose: { nh: [-3, -2], fan: 0.08, flare: 0.25 } },
  { at: 4, pose: { ...HOLD, nh: handAt(HOLD, FAN_HAND[0], FAN_HAND[1]), fan: 0.75, fh: [-6, 7], fb: -160, flare: 0.15 }, ease: ease.out },
  { at: 5, pose: { fan: 1, eyes: 1.3, flare: 0 } },
  { at: 6, pose: { glint: 'fan', eyes: 1.6 } },
  { at: 7, pose: { eyes: 1.6 } },
], 8, 1);

// ---- throw: the fan cocked back low behind her, flung forward; at frame 2 it leaves the hand at FAN_HAND; follow-through.
const RELEASE: Partial<CPose> = { hip: [-1, 3], lean: 4, tilt: -8 };
clips['throw'] = keyed([
  { at: 0, pose: { hip: [-2, 5], lean: -4, nh: [-10, 3], fan: 1, aim: 196, bare: true, fh: [6, 5], fb: -30, tilt: -8 } },
  { at: 1, pose: { hip: [-1, 4], lean: 0, nh: [6, -3], fan: 0.9, aim: 18, smear: [-160, 12, 0.6], tilt: -8 }, ease: ease.in },
  { at: 2, pose: { ...RELEASE, nh: handAt(RELEASE, FAN_HAND[0], FAN_HAND[1]), fan: 0, burst: 1, smear: [], fh: [-7, 7], fb: -150 }, ease: ease.outExpo },
  { at: 3, pose: { hip: [2, 6], lean: 22, nh: [10, 4], burst: 0, tilt: -4 } },
  { at: 5, pose: { hip: [1, 6], lean: 20, nh: [7, 4], nb: -100, fh: [-3, 9], fb: -150, tilt: -4, bare: false }, ease: ease.inOut },
], 6, 0.8);

// ---- recover: the punish window: off balance, blades low, head hung, shoulders heaving, the slits dim.
clips['recover'] = idx(6).map((i) => {
  const h = [0, 1, 2, 2, 1, 0][i]!;
  return { ...BASE, bx: -1, hip: [0, 8 + h * 0.5], lean: 32 + h * 3, head: [1, 1], tilt: 16 + h * 2, nh: [3, 13], nb: -95, fh: [1, 13], fb: -100, nf: [7, 0], ff: [-10, 1], wind: 0.05, phase: i / 6, eyes: 0.45 };
});

// ---- roar: she gathers, then rears back, arms flung wide, the mantle flaring out, every mask's eyes bleeding.
clips['roar'] = keyed([
  { at: 0, pose: {} },
  { at: 2, pose: { hip: [0, 9], lean: 32, tilt: 18, nh: [1, 6], nb: -110, fh: [2, 6], fb: -120, wind: 0.1, eyes: 0.6 }, ease: ease.out },
  { at: 4, pose: { hip: [0, 1], lean: -12, tilt: -24, head: [-1, 0], nh: [9, -6], nb: 40, fh: [-10, -5], fb: 150, nf: [8, 0], ff: [-9, 0], flare: 1, wind: 0.5, eyes: 2, bleed: 1 }, ease: ease.outExpo },
  { at: 7, pose: { hip: [0, 2], lean: -10, tilt: -20, flare: 0.85, wind: 0.55 }, ease: ease.linear },
  { at: 9, pose: { hip: [0, 5], lean: 14, tilt: -2, head: [0, 0], nh: [7, 3], nb: -100, fh: [-3, 9], fb: -150, flare: 0.25, wind: 0.2, eyes: 1.2 }, ease: ease.inOut },
], 10, 2);

// ---- death: the mask cracks and falls; she sinks; the robe collapses into smoke and the mantle's masks scatter;
// the last frame keeps a few masks on the ground.
clips['death'] = keyed([
  { at: 0, pose: { hip: [-3, 4], lean: -14, tilt: -20, nh: [4, 6], nb: -60, fh: [-8, 2], fb: 170, nf: [6, 0], ff: [-9, 0], wind: 0.4, eyes: 1.8, crack: 1 } },
  { at: 1, pose: { hip: [-4, 6], lean: -8, tilt: -10, nf: [4, 2], crack: 2, eyes: 0.6 } },
  { at: 2, pose: { hip: [-2, 13], lean: 16, tilt: 20, nh: [6, 12], nb: -88, fh: [-2, 12], fb: -110, nf: [7, 0], ff: [-12, 0], wind: 0.1, eyes: 0.3, fall: 0.4, bare: true, bareF: true }, ease: ease.inOut },
  { at: 3, pose: { hip: [-1, 16], lean: 34, tilt: 26, fall: 0.8, collapse: 0.12, scatter: 0.12 } },
  { at: 4, pose: { fall: 1, collapse: 0.42, scatter: 0.4, eyes: 0 } },
  { at: 6, pose: { hip: [0, 20], lean: 50, collapse: 0.9, scatter: 0.92 }, ease: ease.linear },
  { at: 7, pose: { collapse: 1, scatter: 1 } },
], 8, 0.5);

/** The poses behind each clip (for measuring the hands and the face). */
export const CULTIST_POSES: Readonly<Record<string, readonly CPose[]>> = clips;

const sheet: GridSheet = {
  id: 'void-cultist',
  palette: CULTIST_PALETTE,
  frameW: W,
  frameH: H,
  clips: Object.fromEntries(Object.entries(clips).map(([k, poses]) => [k, poses.map((p) => encode(paintPose(p)))])),
};

export default sheet;
