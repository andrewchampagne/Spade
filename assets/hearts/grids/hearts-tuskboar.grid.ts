/**
 * Tuskboar (P3-HE-T04, ♥ crawler L, 44×28 hurtbox; the user: "mostly beast focused ... they move quick and are
 * large"): a hulking boar of the Heartwood. A massive shoulder hump, short strong legs, a big low wedge of a head with
 * long curved snow tusks and small ember eyes, a crest of ember bristles along the spine (gold at the tips), a stub of a
 * tail. Deep-teal hide (cool against the warm sunset forest), outlined in the deepest violet. 80×40 frames, facing
 * right, the hooves on the bottom row, the body's centre on the frame's centre column (40).
 *
 * Each frame is painted from a pose (`BoarPose`) with the animation kit (`assets/core/animkit.ts`): the barrel, hump
 * and rump in body space (pitching and crouching about the pivot), the head tilting about the neck, two-bone legs to
 * their hooves (the far pair a shade darker, behind), the crest of bristles along the back line; then the 1-px outline,
 * the eye, the nostrils and the glint on top.
 * Clips, fitted to the brain's stages (120 Hz; the def's fps): idle 6 (snorting, rooting), move 8 (the trot), windup 9
 * (two scrapes of a forehoof, the head going down, the crest rising; the tusk glint on the last frame, from tick 63 of
 * 66), attack 6 (the charge's gallop, looped), recover 6 (the skid on braced forelegs, then turning), dazed 4 (looped:
 * the head lolling, eyes shut), hurt 2, death 6 (it topples onto its side). 11 colours: `HEARTS` teal ×3, violet ×2,
 * snow ×2, ember ×2, the sky's gold + the universal glint. Drawn new.
 */
import { HEARTS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, polar, rad, ramp, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 80;
const H = 40;
const G = 40;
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

export type BoarPose = {
  /** Whole-body offset (px); the tilt about the pivot (degrees, + front down); the body's drop (px). */
  bx: number;
  by: number;
  pitch: number;
  crouch: number;
  /** The head's offset (body px) and its tilt about the neck (degrees, + snout down). */
  head: readonly number[];
  tilt: number;
  /** The crest raised (0–1). */
  bristle: number;
  /** Hooves: [dx from rest, lift] (px): near / far fore, near / far hind. */
  nf: readonly number[];
  ff: readonly number[];
  nh: readonly number[];
  fh: readonly number[];
  /** The stub tail's angle (polar degrees). */
  tail: number;
  glint: boolean;
  /** Eyes shut (dazed, dead). */
  shut: boolean;
};

const BASE: BoarPose = {
  bx: 0, by: 0, pitch: 0, crouch: 0, head: [0, 0], tilt: 0, bristle: 0.2, nf: [0, 0], ff: [0, 0], nh: [0, 0], fh: [0, 0],
  tail: 210, glint: false, shut: false,
};

// ---- The body's frame (body px before the pose).
const PIV = [38, 26] as const;
const FORE = { near: [49.6, 28.6], far: [46.4, 28.0] } as const;
const HIND = { near: [24.6, 26.4], far: [21.8, 26.0] } as const;
const HOOF = { nf: 50.4, ff: 46.6, nh: 24.4, fh: 20.8 } as const;
const FORE_LEG = [5.4, 5.0] as const;
const HIND_LEG = [5.8, 5.2] as const;
/** The neck (the head's pivot) and the tail's root. */
const NECK = [52.4, 21.6] as const;
const TAIL = [15.6, 20.6] as const;

const hide = ramp([O, T0, T1], { cuts: [0.14, 0.42] });
const hideLit = (l: Lit): number => (l.ny < -0.7 && l.d > -1.1 ? T2 : hide(l));
const nearLeg = ramp([O, T0, T1], { cuts: [0.2, 0.5] });
const farLeg = ramp([O, T0], { cuts: [0.5] });

function frameOf(p: BoarPose) {
  const a = rad(p.pitch);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const ox = PIV[0] + p.bx;
  const oy = PIV[1] + p.crouch + p.by;
  const to = (x: number, y: number): [number, number] => {
    const dx = x - PIV[0];
    const dy = y - PIV[1];
    return [ox + dx * ca - dy * sa, oy + dx * sa + dy * ca];
  };
  const from = (x: number, y: number): [number, number] => {
    const dx = x - ox;
    const dy = y - oy;
    return [PIV[0] + dx * ca + dy * sa, PIV[1] - dx * sa + dy * ca];
  };
  const inBody = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    return s(u, v);
  };
  const hx = p.head[0] ?? 0;
  const hy = p.head[1] ?? 0;
  const ta = rad(p.tilt);
  const ct = Math.cos(ta);
  const st = Math.sin(ta);
  const headTo = (x: number, y: number): [number, number] => {
    const dx = x - NECK[0];
    const dy = y - NECK[1];
    return to(NECK[0] + hx + dx * ct - dy * st, NECK[1] + hy + dx * st + dy * ct);
  };
  const inHead = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    const dx = u - NECK[0] - hx;
    const dy = v - NECK[1] - hy;
    return s(NECK[0] + dx * ct + dy * st, NECK[1] - dx * st + dy * ct);
  };
  return { to, inBody, inHead, headTo };
}

/** The body's top line (body px): the hump over the shoulders, the back sloping to the rump. */
function backY(x: number): number {
  const hump = Math.abs(x - 45.6) < 9.4 ? 19.6 - 8.6 * Math.sqrt(1 - ((x - 45.6) / 9.4) ** 2) : 99;
  const barrel = Math.abs(x - 35) < 15.6 ? 24.4 - 8.6 * Math.sqrt(1 - ((x - 35) / 15.6) ** 2) : 99;
  return Math.min(hump, barrel);
}

function paint(p: BoarPose): string[] {
  const cv = new Canvas(W, H);
  const { to, inBody, inHead, headTo } = frameOf(p);
  const leg = (root: readonly [number, number], hoof: number, f: readonly number[], bones: readonly [number, number], bend: 1 | -1, shade: (l: Lit) => number, thick: number): void => {
    const [rx, ry] = to(root[0], root[1]);
    const lift = f[1] ?? 0;
    const hxp = hoof + (f[0] ?? 0) + p.bx;
    const hyp = G - 2.6 - lift;
    const k = ik(rx, ry, hxp, hyp, bones[0], bones[1], bend);
    cv.part(sdf.smooth(1.2, sdf.capsule(rx, ry, k.jx, k.jy, 3.6 * thick, 2.4 * thick), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 2.2 * thick, 1.7 * thick)), shade, { depth: 2.4 });
    // The hoof: a dark wedge, its sole on the ground row when planted.
    cv.part(sdf.box(k.ex + 0.4, k.ey + 1.4 - lift * 0.1, 1.9, 1.3, -lift * 0.06, 0.4), ramp([O, V1], { cuts: [0.45] }), { depth: 1 });
  };
  // ---- Behind: the far legs, the stub tail, the far ear.
  leg(HIND.far, HOOF.fh, p.fh, HIND_LEG, -1, farLeg, 0.9);
  leg(FORE.far, HOOF.ff, p.ff, FORE_LEG, 1, farLeg, 0.9);
  {
    const [tx, ty] = to(TAIL[0], TAIL[1]);
    const ang = p.tail - p.pitch;
    const [mx, my] = polar(tx, ty, ang, 2.6);
    const [ex, ey] = polar(mx, my, ang - 30, 2.2);
    cv.part(sdf.smooth(0.8, sdf.capsule(tx, ty, mx, my, 1.2, 0.9), sdf.capsule(mx, my, ex, ey, 0.9, 1.2)), ramp([O, T0], { cuts: [0.5] }), { depth: 1 });
  }
  cv.part(inHead(sdf.poly([[50.2, 16.6], [52.6, 15.8], [49.0, 13.0]])), farLeg, { depth: 1.2 });
  // ---- The body: rump, barrel and the great hump over the shoulders.
  const body = sdf.smooth(
    3,
    sdf.ellipse(22.8, 23.2, 8.2, 7.2, 0.1),
    sdf.ellipse(35, 24.6, 15.6, 8.4),
    sdf.ellipse(45.6, 20.2, 9.4, 9.0, -0.2),
    sdf.capsule(48, 24, NECK[0] + 1.6, NECK[1] + 1.2, 7.4, 6.4),
  );
  cv.part(inBody(body), hideLit, { depth: 4.4 });
  // ---- In front: the near legs.
  leg(HIND.near, HOOF.nh, p.nh, HIND_LEG, -1, nearLeg, 1);
  leg(FORE.near, HOOF.nf, p.nf, FORE_LEG, 1, nearLeg, 1);
  // ---- The head: a big low wedge to the snout disc; the near ear; the tusks.
  const headShape = sdf.smooth(1.4, sdf.capsule(NECK[0] + 1.0, NECK[1] + 0.6, 64.0, 28.0, 6.4, 2.7), sdf.ellipse(56.4, 24.4, 4.4, 4.0, 0.6));
  cv.part(inHead(headShape), hideLit, { depth: 3.4 });
  cv.part(inHead(sdf.ellipse(65.0, 28.6, 1.9, 3.0, -0.45)), ramp([T1, T2], { cuts: [0.4] }), { depth: 1.4, contour: O });
  cv.part(inHead(sdf.poly([[52.8, 17.6], [56.4, 17.0], [51.4, 12.4]])), ramp([T0, T1, T2], { cuts: [0.3, 0.7] }), { depth: 1.4, contour: O });
  const tusk = (dx: number, s: (l: Lit) => number): [number, number] => {
    const a = headTo(59.6 + dx, 30.6);
    const b = headTo(64.6 + dx, 31.0);
    const t = headTo(67.2 + dx, 24.6);
    cv.part(sdf.smooth(0.8, sdf.capsule(a[0], a[1], b[0], b[1], 1.6, 1.35), sdf.capsule(b[0], b[1], t[0], t[1], 1.35, 0.5)), s, { depth: 1.4, contour: O });
    return t;
  };
  tusk(-2.2, ramp([O, S0], { cuts: [0.5] }));
  const tip = tusk(0, ramp([S0, S1], { cuts: [0.5] }));
  // ---- The crest: ember bristles along the back line, gold at their tips, raised with `bristle`.
  const spikes: Sdf[] = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const x = 33 + (i / (n - 1)) * 20.4;
    const y = backY(x);
    const hgt = (2.6 + p.bristle * 2.2) * (0.7 + 0.3 * Math.sin((i / (n - 1)) * Math.PI));
    spikes.push(sdf.poly([[x - 1.5, y + 1.6], [x + 1.5, y + 1.4], [x - 1.0 - p.bristle * 0.2, y - hgt]]));
  }
  cv.part(inBody(sdf.union(...spikes)), (l: Lit) => (l.rim > 0.55 && l.d > -1.1 ? SK : l.light > 0.45 ? E1 : E0), { depth: 1.6, contour: O });
  cv.tidy({ spurs: false });
  cv.outline(O);
  // ---- Details: the eye (ember, or shut), the nostrils, the mouth line, the glint on the tusk.
  const at = (x: number, y: number): [number, number] => {
    const [u, v] = headTo(x, y);
    return [Math.floor(u), Math.floor(v)];
  };
  const eye = at(57.8, 23.0);
  if (p.shut) {
    cv.set(eye[0], eye[1], O);
    cv.set(eye[0] - 1, eye[1], O);
  } else {
    cv.set(eye[0], eye[1], E1);
    cv.set(eye[0] - 1, eye[1], E0);
    cv.set(eye[0], eye[1] - 1, O);
  }
  for (const [x, y] of [[65.6, 28.2], [65.4, 30.0]] as const) {
    const pt = at(x, y);
    if ([T0, T1, T2].includes(cv.get(pt[0], pt[1]))) cv.set(pt[0], pt[1], O);
  }
  if (p.glint) {
    const X = Math.floor(tip[0]);
    const Y = Math.floor(tip[1]);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : S1);
  }
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];

/** A trot's hoof: on the ground sweeping back over the first half, a lifted swing forward over the second. */
function trotFoot(u0: number, stride: number, lift: number): [number, number] {
  const u = ((u0 % 1) + 1) % 1;
  if (u < 0.5) return [stride - 2 * stride * (u / 0.5), 0];
  const s = (u - 0.5) / 0.5;
  return [-stride + 2 * stride * ease.inOut(s), Math.sin(s * Math.PI) * lift];
}

// Idle: breathing, snorting, the snout dipping to root at the ground and coming back up.
const idle = frames(6).map((t) => {
  const b = 0.5 - 0.5 * Math.cos(TAU * t);
  return paint({ ...BASE, by: b > 0.6 ? -1 : 0, head: [0.4 * b, 1.6 * b], tilt: 8 * b, bristle: 0.2 + 0.15 * b, tail: 210 + 14 * Math.sin(TAU * t * 2) });
});

// The trot: diagonal pairs, short quick strides, the body rolling a little, the head steady.
const move = frames(8).map((t) => {
  const s2 = Math.cos(TAU * t * 2);
  return paint({
    ...BASE, by: s2 > 0.3 ? -1 : 0, head: [0.4, 0.6], tilt: 3, tail: 200 + 10 * Math.sin(TAU * t),
    nf: trotFoot(t, 3.6, 2.6), fh: trotFoot(t + 0.02, 3.6, 2.4), ff: trotFoot(t + 0.5, 3.6, 2.6), nh: trotFoot(t + 0.52, 3.6, 2.4),
  });
});

// The windup (9 frames): the near forehoof scrapes twice (lift, drag back), the head going down, the crest rising, the
// hind legs bracing; the tusk glint on the last frame.
const W0 = { ...BASE, bristle: 0.3 };
const windup = [
  paint({ ...W0 }),
  paint({ ...W0, nf: [2.2, 3.2], head: [0.4, 1.2], tilt: 5, bristle: 0.45, crouch: 0.6, pitch: 1 }),
  paint({ ...W0, nf: [-3.4, 0], head: [0.6, 1.8], tilt: 8, bristle: 0.55, crouch: 1, pitch: 2, nh: [-0.6, 0] }),
  paint({ ...W0, nf: [2.4, 3.4], head: [0.8, 2.4], tilt: 10, bristle: 0.7, crouch: 1.2, pitch: 2.6, nh: [-1, 0] }),
  paint({ ...W0, nf: [-3.6, 0], head: [1, 2.6], tilt: 9, bristle: 0.8, crouch: 1.6, pitch: 3, nh: [-1.4, 0], fh: [-1, 0] }),
  paint({ ...W0, nf: [0.6, 0], head: [1.2, 2.8], tilt: 10, bristle: 0.9, crouch: 2, pitch: 3.6, nh: [-2, 0], fh: [-1.6, 0] }),
  paint({ ...W0, nf: [0.8, 0], ff: [0.4, 0], head: [1.4, 3.0], tilt: 11, bristle: 1, crouch: 2.4, pitch: 4, nh: [-2.4, 0], fh: [-2, 0] }),
  paint({ ...W0, nf: [0.8, 0], ff: [0.4, 0], head: [1.6, 3.2], tilt: 12, bristle: 1, crouch: 2.6, pitch: 4.2, nh: [-2.6, 0], fh: [-2.2, 0] }),
  paint({ ...W0, nf: [0.8, 0], ff: [0.4, 0], head: [1.6, 3.2], tilt: 12, bristle: 1, crouch: 2.6, pitch: 4.2, nh: [-2.6, 0], fh: [-2.2, 0], glint: true }),
];

// The charge (6 frames, looped): a low, driving gallop, the head down with the tusks leading, the crest up.
const CHARGE: Key<BoarPose>[] = [
  { at: 0, pose: { by: -1, pitch: 2, nf: [5, 2.6], ff: [6, 3.4], nh: [-5, 2], fh: [-4, 1.4], head: [1.6, 2.6], tilt: 10, bristle: 1, tail: 180 } },
  { at: 1 / 3, pose: { by: 0, pitch: 5, nf: [0.6, 0], ff: [2, 0.6], nh: [0, 3.6], fh: [1.4, 2.8], head: [1.6, 3], tilt: 12 } },
  { at: 2 / 3, pose: { by: -1, pitch: -1, nf: [-3.6, 3], ff: [-2.4, 2.4], nh: [3.4, 0], fh: [4.4, 0.6], head: [1.4, 2.4], tilt: 9 } },
];
const attack = sample(BASE, CHARGE, frames(6), { period: 1 }).map(paint);

// The skid: braced on its forelegs, the rump down, the head thrown up, sliding out of the charge; then it settles.
const RECOVER: Key<BoarPose>[] = [
  { at: 0, pose: { pitch: -5, crouch: 1.6, nf: [5.4, 0], ff: [6.4, 0], nh: [1.4, 0], fh: [2.4, 0], head: [-0.6, -0.6], tilt: -6, bristle: 0.9, tail: 230 } },
  { at: 0.35, pose: { pitch: -3, crouch: 1.4, nf: [4, 0], ff: [4.8, 0], nh: [0.6, 0], fh: [1.4, 0], head: [-0.2, 0], tilt: -2, bristle: 0.7 }, ease: ease.out },
  { at: 0.7, pose: { pitch: 0, crouch: 0.4, nf: [1, 0], ff: [1.4, 0], nh: [0, 0], fh: [0.4, 0], head: [0.2, 0.8], tilt: 4, bristle: 0.5 }, ease: ease.inOut },
  { at: 1, pose: { ...BASE, bristle: 0.4 }, ease: ease.inOut },
];
const recover = sample(BASE, RECOVER, frames(6, true)).map(paint);

// Dazed (4 frames, looped): the legs splayed, the head lolling low side to side, eyes shut, the crest flat.
const dazed = frames(4).map((t) => {
  const s = Math.sin(TAU * t);
  return paint({ ...BASE, shut: true, crouch: 1.6, pitch: 2, bristle: 0, nf: [2.4, 0], ff: [-1, 0], nh: [-2, 0], fh: [1, 0], head: [0.6 * s, 3 + 0.8 * Math.cos(TAU * t)], tilt: 10 + 7 * s, by: s > 0.5 ? 1 : 0, tail: 240 });
});

// Struck: rocked back, the head up; then it braces.
const hurt = [
  paint({ ...BASE, bx: -1, pitch: -4, head: [-0.8, -1], tilt: -8, bristle: 0.9, nf: [1.6, 1.6], shut: true }),
  paint({ ...BASE, bx: -0.5, pitch: 1, crouch: 1, head: [0, 1], tilt: 4, bristle: 0.6 }),
];

// Death: it rears from the blow, the legs give, and it topples onto its side, the head down, eyes shut.
const DEATH: Key<BoarPose>[] = [
  { at: 0, pose: { pitch: -6, head: [-1, -1.4], tilt: -10, bristle: 1, shut: true } },
  { at: 0.3, pose: { crouch: 2.6, pitch: 3, nf: [1.6, 0], ff: [-1.4, 0], nh: [-1.6, 0], fh: [1.4, 0], head: [0.6, 3], tilt: 12, bristle: 0.6 }, ease: ease.out },
  { at: 0.6, pose: { crouch: 4.6, pitch: 2, nf: [3.6, 1.4], ff: [1.6, 1.6], nh: [-3.6, 1.4], fh: [-1.4, 1.4], head: [1, 5], tilt: 20, bristle: 0.3 }, ease: ease.in },
  { at: 1, pose: { crouch: 6.2, pitch: 0, nf: [6, 2], ff: [4, 1.2], nh: [-6, 2], fh: [-4, 1.2], head: [1.4, 6.4], tilt: 24, bristle: 0, tail: 190 }, ease: ease.out },
];
const death = sample(BASE, DEATH, frames(6, true)).map(paint);

const clips: Record<string, Clip> = { idle, move, windup, attack, recover, dazed, hurt, death };

const sheet: GridSheet = { id: 'hearts-tuskboar', palette, frameW: W, frameH: H, clips };

export default sheet;
