/**
 * Cinderback (P3-HE-T06, ♥ ranged L, 44×16 hurtbox; the user: "mostly beast focused ... they move quick and are
 * large"): a long, low salamander of the Heartwood. A broad flat head with a rounded snout, bulging ember eyes on top
 * and a pale lip, a long supple body on short sprawled legs, a tapering tail, and a row of glowing ember spots down its
 * back (smaller ones along the tail); a pale throat that swells and glows ember when it spits. Deep-teal skin (cool
 * against the warm sunset forest), lit teal along the back, outlined in the deepest violet. 64×28 frames, facing
 * right, the feet on the bottom row, the body's centre on the frame's centre column (32).
 *
 * Each frame is painted from a pose (`CinderPose`) with the animation kit (`assets/core/animkit.ts`): a spine of eight
 * points from the tail tip to the neck, swaying in the gait and bent about the waist for the rear-up (the front half
 * lifts, the back half stays down), the body a smooth chain of tapered capsules along it; two-bone legs to their feet
 * (the far pair a shade darker, behind); the head on the neck, tilting, its jaw dropping; the throat pouch; then the
 * 1-px outline, the spots (flaring ember → gold → glint), the eye, the lip and mouth line and the glint on top.
 * Clips, fitted to the brain's stages (120 Hz; the def's fps): idle 6 (breathing, the spots pulsing, the tail curling),
 * move 8 (the scurry: diagonal pairs, the body swaying; the dart runs it faster), windup 9 (the rear-up: the front
 * lifts, the throat swells, the spots flare; the glint at the mouth on the last frame, from tick 63 of 66), attack 4
 * (the spit: the head snaps forward and down, the jaw wide and glowing), recover 4 (it drops back onto its forelegs),
 * hurt 2, death 6 (it rolls onto its side, the spots going dark). 11 colours: `HEARTS` teal ×3, violet ×2, snow ×2,
 * ember ×2, the sky's gold + the universal glint. Drawn new.
 */
import { HEARTS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, rad, ramp, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 64;
const H = 28;
const G = 28;
const r = HEARTS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('violet', 0), c('teal', 0), c('teal', 1), c('teal', 2), c('snow', 0), c('snow', 1), c('ember', 0), c('ember', 1),
  c('sky', 5), c('violet', 1), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const T0 = 2;
const T1 = 3;
const T2 = 4;
const S0 = 5;
const S1 = 6;
const E0 = 7;
const E1 = 8;
const SK = 9;
const V1 = 10;
const GL = 11;

export type CinderPose = {
  /** Whole-body offset (px). */
  bx: number;
  by: number;
  /** The front half lifted about the waist (degrees, + up); the head's own tilt (degrees, + snout up). */
  rear: number;
  tilt: number;
  /** The gait's sway (phase 0–1) and its height (px); the tail's curl (degrees, + tip up). */
  sway: number;
  amp: number;
  curl: number;
  /** Feet: [dx from rest, lift] (px): near / far fore, near / far hind. */
  nf: readonly number[];
  ff: readonly number[];
  nh: readonly number[];
  fh: readonly number[];
  /** The spots' glow (0 dim … 1 flaring), the throat swollen (0–1), the jaw open (0–1). */
  flare: number;
  swell: number;
  jaw: number;
  /** Rolled over (death, 0–1): the body sinks, the legs lift. */
  roll: number;
  glint: boolean;
  shut: boolean;
};

const BASE: CinderPose = {
  bx: 0, by: 0, rear: 0, tilt: 0, sway: 0, amp: 0, curl: 0, nf: [0, 0], ff: [0, 0], nh: [0, 0], fh: [0, 0],
  flare: 0.35, swell: 0, jaw: 0, roll: 0, glint: false, shut: false,
};

// ---- The body's frame (body px before the pose): the spine from the tail tip to the neck, and its radii.
const SPINE: readonly (readonly [number, number, number])[] = [
  [3.6, 21.4, 0.8], [10.4, 20.8, 2.0], [17.2, 20.0, 3.3], [23.4, 19.4, 4.4], [29.6, 19.2, 4.6], [35.8, 19.2, 4.6], [41.4, 19.0, 4.2], [45.6, 18.8, 3.8],
];
const WAIST = [28.6, 21.2] as const;
/** Leg roots (spine index, along offset) and rest feet x. */
const LEGS = { nf: [5.6, 40.4], ff: [5.2, 37.8], nh: [3.1, 24.6], fh: [2.8, 22.0] } as const;
const FOOT_Y = G - 1.4;

const skin = ramp([O, T0, T1], { cuts: [0.14, 0.42] });
const skinLit = (l: Lit): number => (l.ny < -0.7 && l.d > -1.1 ? T2 : skin(l));
const nearLeg = ramp([O, T0, T1], { cuts: [0.22, 0.55] });
const farLeg = ramp([O, T0], { cuts: [0.5] });

/** The rear-up's bend: points past the waist turn up about it, easing in over 9 px. */
function bend(p: CinderPose, x: number, y: number): [number, number] {
  const k = Math.max(0, Math.min(1, (x - WAIST[0] + 2) / 9));
  const w = k * k * (3 - 2 * k);
  const a = -rad(p.rear) * w;
  const dx = x - WAIST[0];
  const dy = y - WAIST[1];
  return [WAIST[0] + dx * Math.cos(a) - dy * Math.sin(a) + p.bx, WAIST[1] + dx * Math.sin(a) + dy * Math.cos(a) + p.by + p.roll * 2.6];
}

/** A spine point (fractional index) in frame space with its radius and the upward normal. */
function spineAt(p: CinderPose, f: number): { x: number; y: number; r: number; nx: number; ny: number } {
  const i = Math.max(0, Math.min(SPINE.length - 2, Math.floor(f)));
  const t = Math.min(1, f - i);
  const a = SPINE[i]!;
  const b = SPINE[i + 1]!;
  const lerp = (u: number, v: number): number => u + (v - u) * t;
  const sway = (j: number): number => p.amp * Math.sin(Math.PI * 2 * (p.sway + j * 0.16));
  // The tail curls toward its tip.
  const curl = (j: number): number => (j < 3 ? -Math.sin(rad(p.curl)) * (3 - j) * 2.2 : 0);
  const yA = a[1] + sway(i) + curl(i);
  const yB = b[1] + sway(i + 1) + curl(i + 1);
  const [x, y] = bend(p, lerp(a[0], b[0]), lerp(yA, yB));
  const [x2, y2] = bend(p, b[0], yB);
  const [x1, y1] = bend(p, a[0], yA);
  const tx = x2 - x1;
  const ty = y2 - y1;
  const n = Math.hypot(tx, ty) || 1;
  return { x, y, r: lerp(a[2], b[2]), nx: ty / n, ny: -tx / n };
}

function paint(p: CinderPose): string[] {
  const cv = new Canvas(W, H);
  const leg = (k: keyof typeof LEGS, f: readonly number[], shade: (l: Lit) => number, thick: number): void => {
    const [si, restX] = LEGS[k];
    const s = spineAt(p, si);
    const rx = s.x - s.nx * s.r * 0.35;
    const ry = s.y - s.ny * s.r * 0.35;
    const lift = (f[1] ?? 0) + p.roll * 3;
    const fore = k === 'nf' || k === 'ff';
    // A lifted forefoot rises with the front (the rear-up); a planted one stays on the ground row.
    const fx = restX + (f[0] ?? 0) + p.bx + (fore ? (rx - bend(BASE, restX, 20.6)[0]) * 0.6 : 0);
    const fy = Math.min(FOOT_Y - lift, Math.max(ry + 2.4, FOOT_Y - lift));
    const kk = ik(rx, ry, fx, fy, 3.8, 3.6, fore ? 1 : -1);
    cv.part(sdf.smooth(1, sdf.capsule(rx, ry, kk.jx, kk.jy, 2.2 * thick, 1.7 * thick), sdf.capsule(kk.jx, kk.jy, kk.ex, kk.ey, 1.6 * thick, 1.3 * thick)), shade, { depth: 1.8 });
    // The splayed toes, dark-clawed.
    cv.part(sdf.capsule(kk.ex - 1.6, kk.ey + 0.6, kk.ex + 1.8, kk.ey + 0.6, 0.8), ramp([O, V1], { cuts: [0.5] }), { depth: 1 });
  };
  // ---- Behind: the far legs.
  leg('fh', p.fh, farLeg, 0.9);
  leg('ff', p.ff, farLeg, 0.9);
  // ---- The body: a chain of tapered capsules down the spine.
  const segs: Sdf[] = [];
  const N = SPINE.length - 1;
  for (let i = 0; i < N * 2; i++) {
    const a = spineAt(p, i / 2);
    const b = spineAt(p, (i + 1) / 2);
    segs.push(sdf.capsule(a.x, a.y, b.x, b.y, a.r, b.r));
  }
  cv.part(sdf.union(...segs), skinLit, { depth: 4 });
  // ---- The head on the neck: a broad flat wedge, a rounded snout, the eye bump; the jaw drops with `jaw`.
  const neck = spineAt(p, N);
  const ha = -rad(p.rear * 1.0 + p.tilt);
  const hc = Math.cos(ha);
  const hs = Math.sin(ha);
  const hx = neck.x - 45.6;
  const hy = neck.y - 20.2;
  const headTo = (x: number, y: number): [number, number] => {
    const dx = x - 45.6;
    const dy = y - 20.2;
    return [45.6 + hx + dx * hc - dy * hs, 20.2 + hy + dx * hs + dy * hc];
  };
  const inHead = (s: Sdf): Sdf => (x, y) => {
    const dx = x - 45.6 - hx;
    const dy = y - 20.2 - hy;
    return s(45.6 + dx * hc + dy * hs, 20.2 - dx * hs + dy * hc);
  };
  // The throat pouch under the jaw: pale, swelling and glowing as it rears.
  const sw = p.swell;
  cv.part(
    inHead(sdf.ellipse(47.6, 22.6 + sw * 0.8, 3.6 + sw * 1.2, 1.8 + sw * 1.6)),
    (l: Lit) => (sw > 0.55 ? (l.z > 0.7 ? SK : l.z > 0.3 ? E1 : E0) : sw > 0.2 ? (l.z > 0.5 ? E1 : S0) : l.light > 0.5 ? S1 : S0),
    { depth: 2 },
  );
  const jaw = p.jaw;
  const lower = sdf.capsule(46.4, 21.8 + jaw * 0.6, 55.4 - jaw * 0.6, 22.6 + jaw * 3.2, 2.4, 1.4);
  cv.part(inHead(lower), skin, { depth: 1.6, contour: O });
  if (jaw > 0.2) cv.part(inHead(sdf.poly([[48.6, 21.4], [56, 21.2], [55.2, 21.6 + jaw * 2.6], [49, 22.4 + jaw * 0.6]])), (l: Lit) => (l.z > 0.5 ? SK : E1), { depth: 1.2 });
  const skull = sdf.smooth(1.4, sdf.ellipse(50.4, 19.4, 6.4, 3.4), sdf.capsule(44.6, 20.2, 56.4, 20.4, 3.8, 2.0));
  cv.part(inHead(skull), skinLit, { depth: 3, contour: O });
  cv.part(inHead(sdf.circle(51.2, 17.0, 2.0)), skinLit, { depth: 1.4, contour: O });
  // ---- In front: the near legs.
  leg('nh', p.nh, nearLeg, 1);
  leg('nf', p.nf, nearLeg, 1);
  cv.tidy({ spurs: false });
  cv.outline(O);
  // ---- Details: the ember spots down the back (and smaller on the tail), flaring with `flare`.
  const spot = (f: number, big: boolean): void => {
    const s = spineAt(p, f);
    const x = Math.floor(s.x + s.nx * (s.r - 1.6));
    const y = Math.floor(s.y + s.ny * (s.r - 1.6));
    const hot = p.flare > 0.75 ? SK : E1;
    const core = p.flare > 0.95 ? GL : hot;
    const dim = p.flare < 0.15 ? T0 : p.flare < 0.3 ? E0 : null;
    if (dim !== null) {
      cv.set(x, y, dim);
      if (big) cv.set(x + 1, y, dim);
      return;
    }
    if (big) {
      cv.set(x, y, core).set(x + 1, y, hot).set(x, y + 1, E0).set(x + 1, y + 1, E0);
      if (p.flare > 0.6) cv.set(x - 1, y, E0).set(x + 2, y, E0);
    } else cv.set(x, y, p.flare > 0.6 ? E1 : E0);
  };
  for (const f of [3.1, 3.8, 4.5, 5.2, 5.9, 6.6]) spot(f, true);
  for (const f of [1.2, 1.9, 2.5]) spot(f, false);
  // The eye on its bump (ember, or shut), the pale lip line, the nostril, the glint at the mouth.
  const at = (x: number, y: number): [number, number] => {
    const [u, v] = headTo(x, y);
    return [Math.floor(u), Math.floor(v)];
  };
  const eye = at(51.8, 16.8);
  if (p.shut) cv.set(eye[0], eye[1], O).set(eye[0] + 1, eye[1], O);
  else cv.set(eye[0], eye[1], E0).set(eye[0] + 1, eye[1], E1).set(eye[0] + 1, eye[1] - 1, SK);
  for (let x = 47.4; x <= 55.4; x += 1) {
    const [u, v] = at(x, 21.2);
    if ([T0, T1, T2].includes(cv.get(u, v))) cv.set(u, v, x > 53.5 ? O : S0);
  }
  const nose = at(55.6, 19.0);
  if ([T0, T1, T2].includes(cv.get(nose[0], nose[1]))) cv.set(nose[0], nose[1], O);
  if (p.glint) {
    const [X, Y] = at(56.4, 21.0);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : S1);
  }
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];

/** A scurry's foot: on the ground sweeping back over the first half, a lifted swing forward over the second. */
function stride(u0: number, len: number, lift: number): [number, number] {
  const u = ((u0 % 1) + 1) % 1;
  if (u < 0.5) return [len - 2 * len * (u / 0.5), 0];
  const s = (u - 0.5) / 0.5;
  return [-len + 2 * len * ease.inOut(s), Math.sin(s * Math.PI) * lift];
}

// Idle: breathing, the spots pulsing, the tail tip curling, the head bobbing a little.
const idle = frames(6).map((t) => {
  const b = 0.5 - 0.5 * Math.cos(TAU * t);
  return paint({ ...BASE, flare: 0.35 + 0.35 * b, swell: 0.1 * b, curl: 8 * Math.sin(TAU * t), tilt: 2 * b, by: b > 0.6 ? -1 : 0 });
});

// The scurry: diagonal pairs, quick short strides, the body swaying, the tail low and trailing.
const move = frames(8).map((t) =>
  paint({
    ...BASE, sway: t, amp: 0.7, curl: -4, tilt: -2, flare: 0.4,
    nf: stride(t, 3, 2), fh: stride(t + 0.04, 3, 2), ff: stride(t + 0.5, 3, 2), nh: stride(t + 0.54, 3, 2),
  }),
);

// The rear-up (9 frames): the front half lifts off its forelegs, the head tips up, the throat swells and glows, the
// spots flare from ember to gold; the glint at the mouth on the last frame.
const REAR: Key<CinderPose>[] = [
  { at: 0, pose: { rear: 0, flare: 0.4 } },
  { at: 0.35, pose: { rear: 14, tilt: 6, swell: 0.4, flare: 0.65, nf: [1, 1.5], ff: [1, 1.2], curl: 6, jaw: 0 }, ease: ease.out },
  { at: 0.75, pose: { rear: 24, tilt: 10, swell: 0.85, flare: 0.9, nf: [1.6, 3], ff: [1.4, 2.6], curl: 12, jaw: 0.2, nh: [-0.8, 0], fh: [-0.8, 0] }, ease: ease.inOut },
  { at: 1, pose: { rear: 26, tilt: 12, swell: 1, flare: 1, nf: [1.6, 3.2], ff: [1.4, 2.8], curl: 14, jaw: 0.3, nh: [-1, 0], fh: [-1, 0] }, ease: ease.out },
];
const windup = sample(BASE, REAR, frames(9, true)).map((p, i) => paint({ ...p, glint: i === 8 }));

// The spit (4 frames): the head snaps forward and down from the rear-up, the jaw wide and glowing, the throat emptying.
const SPIT: Key<CinderPose>[] = [
  { at: 0, pose: { rear: 18, tilt: -6, jaw: 1, swell: 0.7, flare: 1, nf: [2.4, 2], ff: [2, 1.6], curl: 10, bx: 1 } },
  { at: 0.4, pose: { rear: 8, tilt: -10, jaw: 0.9, swell: 0.3, flare: 0.8, nf: [2.6, 0.6], ff: [2.2, 0.4], bx: 1.4 }, ease: ease.out },
  { at: 1, pose: { rear: 4, tilt: -6, jaw: 0.5, swell: 0.1, flare: 0.6, nf: [2, 0], ff: [1.8, 0], bx: 1, curl: 4 }, ease: ease.inOut },
];
const attack = sample(BASE, SPIT, frames(4, true)).map(paint);

// The settle: it drops back onto its forelegs, the jaw shutting, the spots dimming.
const SETTLE: Key<CinderPose>[] = [
  { at: 0, pose: { rear: 3, tilt: -4, jaw: 0.4, flare: 0.5, nf: [1.6, 0], ff: [1.4, 0], bx: 1 } },
  { at: 1, pose: { ...BASE, flare: 0.3 }, ease: ease.inOut },
];
const recover = sample(BASE, SETTLE, frames(4, true)).map(paint);

// Struck: it flinches flat, eyes shut, the spots flaring; then it braces.
const hurt = [
  paint({ ...BASE, bx: -1, by: 1, rear: -4, tilt: 8, shut: true, flare: 1, curl: 16, nf: [-1, 1] }),
  paint({ ...BASE, bx: -0.5, rear: 2, flare: 0.6, curl: 6 }),
];

// Death: it thrashes up, then rolls onto its side, the legs lifting, the spots going dark.
const DEATH: Key<CinderPose>[] = [
  { at: 0, pose: { rear: 10, tilt: 14, jaw: 0.6, flare: 1, shut: true, curl: 20 } },
  { at: 0.35, pose: { rear: -4, tilt: -6, jaw: 0.3, flare: 0.6, curl: -10, roll: 0.3 }, ease: ease.out },
  { at: 1, pose: { rear: -6, tilt: -10, jaw: 0.2, flare: 0, curl: -16, roll: 1, nf: [2, 0], ff: [-1, 0], nh: [-2, 0], fh: [1, 0] }, ease: ease.inOut },
];
const death = sample(BASE, DEATH, frames(6, true)).map(paint);

const clips: Record<string, Clip> = { idle, move, run: move, windup, attack, recover, hurt, death };

const sheet: GridSheet = { id: 'hearts-cinderback', palette, frameW: W, frameH: H, clips };

export default sheet;
