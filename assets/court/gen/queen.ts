/**
 * The Queens' shared rig (`court-queen-*`, the user, 2026-12-10: "make the queen levels a very fast attacking assassin
 * type ... all must be human or humanoid ... very slashy type enemies"). One lithe assassin skeleton drawn with the
 * animation kit (`assets/core/animkit.ts`); each Queen's grid file is a skin that paints its own cloth, hair, head,
 * armour and blades on it (`QueenSkin.paint`), and this file owns the clips, so every Queen moves the same way and fits
 * the brains' contract: 96×72 frames, facing right, the soles on the bottom row, the body's centre on column 48,
 * standing about 52 px tall.
 *
 * The skeleton (body px, origin the pelvis, y down): the torso leans about the pelvis (`lean`, + forward), the head
 * tilts about the neck, two-bone arms reach for hand targets set relative to each shoulder, two-bone legs reach for feet
 * set relative to the frame's ground centre, each hand holds a blade at its own angle. Hair and cloth hang off the
 * skeleton as chains that stream back with `wind`, lift with `flare` and ripple with `phase`.
 * Finishing (`finish`): tidy, the 1-px outline, then the blade smear, the windup glint (`#fff4c8`), and the shadow
 * dissolve (`fade`) with its smoke for vanish, appear and death.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, ik, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

export const QW = 96;
export const QH = 72;
/** The ground line: the soles' bottom pixel row is `GROUND - 1`. */
export const GROUND = 72;
export const CX = 48;
const PELVIS_Y = 44;
const TAU = Math.PI * 2;

export type Pt = readonly [number, number];

export type QPose = {
  /** Whole-body x offset (px), feet included. */
  bx: number;
  /** The pelvis' offset from rest [dx, dy] (dy + = lower: a crouch). */
  hip: readonly number[];
  /** The torso's lean about the pelvis (degrees, + forward). */
  lean: number;
  /** The head's offset (body px) and its tilt about the neck (degrees, + chin down). */
  head: readonly number[];
  tilt: number;
  /** Hand targets [dx, dy] from the near and far shoulders (frame axes, px). */
  nh: readonly number[];
  fh: readonly number[];
  /** Blade angles (degrees: 0 = right, 90 = up). */
  nb: number;
  fb: number;
  /** Feet [dx from the centre column, lift above the ground] (px). */
  nf: readonly number[];
  ff: readonly number[];
  /** Hair and cloth: 0 hanging, 1 streaming straight back. */
  wind: number;
  /** Cloth and hair lifted up and out (the roar, the cast). */
  flare: number;
  /** The ripple's phase (turns). */
  phase: number;
  /** Accent glow 0–1 (eyes, lanterns, edges). */
  glow: number;
  /** The windup glint: on the near or far blade's tip. */
  glint: '' | 'n' | 'f';
  /** A blade smear [from°, to°, squash] swept by the near (`smear`) or far (`fsmear`) blade about its shoulder (squash < 1 flattens it
   * into a horizontal cut seen side-on); [] = none. */
  smear: readonly number[];
  fsmear: readonly number[];
  /** The shadow dissolve: 0 solid → 1 gone. */
  fade: number;
  shut: boolean;
  /** 1: the far hand grips the near blade's hilt (two-handed). */
  two: number;
  /** Hide the near blade (thrown, sheathed). */
  bare: boolean;
};

export const BASE: QPose = {
  bx: 0, hip: [0, 3], lean: 12, head: [0, 0], tilt: 0, nh: [7, 5], fh: [-4, 10], nb: 30, fb: -140, nf: [7, 0], ff: [-8, 0],
  wind: 0.15, flare: 0, phase: 0, glow: 0.4, glint: '', smear: [], fsmear: [], fade: 0, shut: false, two: 0, bare: false,
};

// ---- The skeleton (body px, origin the pelvis).
export const B = {
  hipN: [1.2, 0.4] as Pt,
  hipF: [-1.4, 0] as Pt,
  shN: [2.3, -13] as Pt,
  shF: [-2.0, -13.4] as Pt,
  neck: [0.9, -15.4] as Pt,
  head: [1.5, -19.8] as Pt,
} as const;
const THIGH = 13;
const SHIN = 12.6;
const UPPER = 8.2;
const FORE = 8;

export interface Limb {
  /** Root (shoulder / hip), joint (elbow / knee), end (hand / ankle). */
  a: Pt;
  j: Pt;
  e: Pt;
}
export interface Foot {
  ankle: Pt;
  toe: Pt;
  planted: boolean;
}
export interface Grip {
  /** The hand, the blade's direction (unit) and its perpendicular (the edge side, 90° clockwise). */
  h: Pt;
  d: Pt;
  n: Pt;
  deg: number;
}

/** The posed skeleton plus its transforms. */
export interface Rig {
  p: QPose;
  pelvis: Pt;
  /** Body-local → frame; a body-local shape → a frame shape. */
  toB(x: number, y: number): [number, number];
  inB(s: Sdf): Sdf;
  fromB(x: number, y: number): [number, number];
  /** Head-local (origin the head's centre, facing right) → frame, and shapes. */
  toH(x: number, y: number): [number, number];
  inH(s: Sdf): Sdf;
  fromH(x: number, y: number): [number, number];
  arm: { n: Limb; f: Limb };
  leg: { n: Limb; f: Limb };
  foot: { n: Foot; f: Foot };
  grip: { n: Grip; f: Grip };
  /** A point `d` along a grip's blade, `s` across it (+ toward the edge). */
  along(g: Grip, d: number, s?: number): [number, number];
}

const rot = (x: number, y: number, a: number): [number, number] => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
};

export function rig(p: QPose): Rig {
  const la = rad(p.lean);
  const ta = rad(p.tilt);
  const P: Pt = [CX + p.bx + (p.hip[0] ?? 0), PELVIS_Y + (p.hip[1] ?? 0)];
  const toB = (x: number, y: number): [number, number] => {
    const [u, v] = rot(x, y, la);
    return [P[0] + u, P[1] + v];
  };
  const fromB = (x: number, y: number): [number, number] => rot(x - P[0], y - P[1], -la);
  const inB = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = fromB(x, y);
    return s(u, v);
  };
  const hc: Pt = [B.head[0] + (p.head[0] ?? 0), B.head[1] + (p.head[1] ?? 0)];
  const toH = (x: number, y: number): [number, number] => {
    const [u, v] = rot(hc[0] - B.neck[0] + x, hc[1] - B.neck[1] + y, ta);
    return toB(B.neck[0] + u, B.neck[1] + v);
  };
  const fromH = (x: number, y: number): [number, number] => {
    const [u, v] = fromB(x, y);
    const [a, b] = rot(u - B.neck[0], v - B.neck[1], -ta);
    return [a - (hc[0] - B.neck[0]), b - (hc[1] - B.neck[1])];
  };
  const inH = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = fromH(x, y);
    return s(u, v);
  };

  // Legs: the feet first (a planted foot lies flat, the sole on the bottom row; one far behind the pelvis rises onto its
  // toes; a lifted one points its toes down), then IK with the knee forward.
  const footOf = (f: readonly number[], hipW: Pt): Foot => {
    const fx = CX + p.bx + (f[0] ?? 0);
    const lift = f[1] ?? 0;
    if (lift < 0.6) {
      const behind = hipW[0] - fx > 9;
      return behind ? { ankle: [fx, GROUND - 5.2], toe: [fx + 3.2, GROUND - 1.3], planted: true } : { ankle: [fx, GROUND - 3.4], toe: [fx + 4.4, GROUND - 1.4], planted: true };
    }
    const a = rad(-20 - Math.min(lift, 8) * 6);
    const ay = GROUND - 3.4 - lift;
    return { ankle: [fx, ay], toe: [fx + Math.cos(a) * 4.4, ay - Math.sin(a) * 4.4], planted: false };
  };
  const legOf = (hip: Pt, ft: Foot): Limb => {
    const a = toB(hip[0], hip[1]);
    const k = ik(a[0], a[1], ft.ankle[0], ft.ankle[1], THIGH, SHIN, -1);
    return { a, j: [k.jx, k.jy], e: [k.ex, k.ey] };
  };
  const hn = toB(B.hipN[0], B.hipN[1]);
  const hf = toB(B.hipF[0], B.hipF[1]);
  const fN = footOf(p.nf, hn);
  const fF = footOf(p.ff, hf);
  const lN = legOf(B.hipN, fN);
  const lF = legOf(B.hipF, fF);
  // When IK falls short, the foot follows the reached ankle.
  const fix = (ft: Foot, l: Limb): Foot => {
    const dx = l.e[0] - ft.ankle[0];
    const dy = l.e[1] - ft.ankle[1];
    if (Math.abs(dx) + Math.abs(dy) < 0.3) return ft;
    return { ankle: l.e, toe: [ft.toe[0] + dx, ft.toe[1] + dy], planted: false };
  };

  // Arms and grips.
  const sN = toB(B.shN[0], B.shN[1]);
  const sF = toB(B.shF[0], B.shF[1]);
  const gripAt = (h: Pt, deg: number): Grip => {
    const d: Pt = [Math.cos(rad(deg)), -Math.sin(rad(deg))];
    return { h, d, n: [-d[1], d[0]], deg };
  };
  const kN = ik(sN[0], sN[1], sN[0] + (p.nh[0] ?? 0), sN[1] + (p.nh[1] ?? 0), UPPER, FORE, 1);
  const aN: Limb = { a: sN, j: [kN.jx, kN.jy], e: [kN.ex, kN.ey] };
  const gN = gripAt(aN.e, p.nb);
  let tF: Pt = [sF[0] + (p.fh[0] ?? 0), sF[1] + (p.fh[1] ?? 0)];
  if (p.two > 0) tF = [gN.h[0] - gN.d[0] * 3.2 * p.two + (tF[0] - gN.h[0]) * (1 - p.two), gN.h[1] - gN.d[1] * 3.2 * p.two + (tF[1] - gN.h[1]) * (1 - p.two)];
  const kF = ik(sF[0], sF[1], tF[0], tF[1], UPPER, FORE, 1);
  const aF: Limb = { a: sF, j: [kF.jx, kF.jy], e: [kF.ex, kF.ey] };
  const gF = p.two > 0.5 ? gripAt(aF.e, p.nb) : gripAt(aF.e, p.fb);

  return {
    p, pelvis: P, toB, inB, fromB, toH, inH, fromH,
    arm: { n: aN, f: aF }, leg: { n: lN, f: lF }, foot: { n: fix(fN, lN), f: fix(fF, lF) }, grip: { n: gN, f: gF },
    along: (g, d, s = 0) => [g.h[0] + g.d[0] * d + g.n[0] * s, g.h[1] + g.d[1] * d + g.n[1] * s],
  };
}

// ---- Drawing helpers for skins.

export type Shade = (l: Lit) => number;

/** A leg: thigh, shin, foot (each its own shade); returns nothing (skins add knee cops, greaves). */
export function drawLeg(cv: Canvas, l: Limb, ft: Foot, thigh: Shade, shin: Shade, foot: Shade, o: { contour?: number; rt?: number; rs?: number } = {}): void {
  const rt = o.rt ?? 2.5;
  const rs = o.rs ?? 1.9;
  cv.part(sdf.smooth(1, sdf.capsule(l.a[0], l.a[1], l.j[0], l.j[1], rt, rs + 0.1), sdf.capsule(l.j[0], l.j[1], l.e[0], l.e[1], rs, 1.3)), (q) => (q.y + 0.5 > l.j[1] + 1.5 ? shin(q) : thigh(q)), { depth: 2, contour: o.contour ?? 0 });
  const sole = ft.planted ? sdf.box((ft.ankle[0] + ft.toe[0]) / 2 + 0.6, GROUND - 1.25, Math.max(1.4, (ft.toe[0] - ft.ankle[0]) / 2 + 0.6), 1.2, 0, 0.5) : null;
  const shape = sdf.capsule(ft.ankle[0], ft.ankle[1], ft.toe[0], ft.toe[1], 1.6, 1.1);
  cv.part(sole ? sdf.smooth(0.8, shape, sdf.inter(sole, sdf.circle(ft.toe[0], ft.toe[1], 2.6))) : shape, foot, { depth: 1.4, contour: o.contour ?? 0 });
}

/** An arm: upper, forearm, hand. */
export function drawArm(cv: Canvas, l: Limb, upper: Shade, fore: Shade, hand: Shade, o: { contour?: number; ru?: number; rf?: number; rh?: number } = {}): void {
  const ru = o.ru ?? 1.6;
  const rf = o.rf ?? 1.35;
  cv.part(sdf.capsule(l.a[0], l.a[1], l.j[0], l.j[1], ru, rf + 0.1), upper, { depth: 1.6, contour: o.contour ?? 0 });
  cv.part(sdf.capsule(l.j[0], l.j[1], l.e[0], l.e[1], rf, rf - 0.15), fore, { depth: 1.4, contour: o.contour ?? 0 });
  cv.part(sdf.circle(l.e[0], l.e[1], o.rh ?? 1.6), hand, { depth: 1.2, contour: o.contour ?? 0 });
}

/**
 * A chain hanging from (x, y): `n` segments of `len` px, pointing down and swept back by the pose's wind, lifted by its
 * flare, rippling with its phase. `stiff` 0–1 keeps the first segments hanging longer (cloth) or not (hair). `back` −1
 * streams to the left (behind a right-facing Queen).
 */
export function chain(p: QPose, x: number, y: number, n: number, len: number, o: { stiff?: number; ripple?: number; offset?: number; droop?: number } = {}): Pt[] {
  const pts: Pt[] = [[x, y]];
  const stiff = o.stiff ?? 0.4;
  const rip = o.ripple ?? 1;
  let cx = x;
  let cy = y;
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / n;
    const sweep = p.wind * (1 - stiff + stiff * t) * 82 + p.flare * 34 * t;
    const wave = Math.sin(TAU * p.phase + i * 1.1 + (o.offset ?? 0)) * (3 + 13 * p.wind + 10 * p.flare) * t * rip;
    const a = rad(-90 - sweep - wave + (o.droop ?? 0) * t);
    cx += Math.cos(a) * len;
    cy -= Math.sin(a) * len;
    pts.push([cx, cy]);
  }
  return pts;
}

/** A ribbon between two chains (a cape, a veil): the polygon from the first chain down and the second back up. */
export function ribbon(a: readonly Pt[], b: readonly Pt[], hem: readonly Pt[] = []): Sdf {
  return sdf.poly([...a, ...hem, ...[...b].reverse()] as [number, number][]);
}

/** Tattered hem points between two chain ends: `k` teeth, alternate ones `cut` px back toward the anchors. */
export function tatters(a: Pt, b: Pt, k: number, cut: number, up: Pt = [0, -1], seed = 0): Pt[] {
  const out: Pt[] = [];
  for (let i = 1; i < k; i++) {
    const t = i / k;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    const c = i % 2 ? cut * (0.7 + 0.6 * hash(i + seed, 7)) : -cut * 0.3;
    out.push([x + up[0] * c, y + up[1] * c]);
  }
  return out;
}

/** A cheap hash in [0, 1). */
export const hash = (x: number, y: number): number => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export interface Finish {
  /** Outline colour. */
  O: number;
  /** Smear colours, bright first (the leading edge) then the fading tail. */
  smear: readonly number[];
  glint: number;
  /** A colour around the glint's star (the blade's lightest). */
  glintRim: number;
  /** Smoke colours (dark → lighter) for the dissolve. */
  smoke: readonly number[];
  /** The blade tip distance from the hand for the near and far grips (where the glint sits). */
  tip: readonly [number, number];
  /** Selective outline: the outline colour beside a given colour (default O everywhere). */
  pick?: (neighbour: number) => number;
}

/** A smear: a crescent swept about a shoulder from a0 to a1 at the blade tip's radius, thick at the leading end. */
function smear(cv: Canvas, c: Pt, r: number, a0: number, a1: number, cols: readonly number[], squash = 1): void {
  const span = a1 - a0;
  if (Math.abs(span) < 1) return;
  for (let y = 0; y < QH; y++)
    for (let x = 0; x < QW; x++) {
      if (cv.get(x, y) !== 0) continue;
      const dx = x + 0.5 - c[0];
      const dy = (c[1] - (y + 0.5)) / squash;
      const d = Math.hypot(dx, dy);
      let ang = (Math.atan2(dy, dx) * 180) / Math.PI;
      // Bring the angle into the sweep's range.
      const mid = (a0 + a1) / 2;
      while (ang - mid > 180) ang -= 360;
      while (ang - mid < -180) ang += 360;
      const t = (ang - a0) / span;
      if (t < 0 || t > 1) continue;
      const th = 0.6 + 3.4 * t * t;
      if (d > r + 0.6 || d < r - th) continue;
      const k = t > 0.72 ? 0 : t > 0.4 ? 1 : 2;
      cv.set(x, y, cols[Math.min(k, cols.length - 1)]!);
    }
}

/** Finishing: tidy, outline, smears, the glint, the dissolve. */
export function finish(cv: Canvas, R: Rig, f: Finish): void {
  const p = R.p;
  cv.tidy({ spurs: false });
  cv.outline(f.O, f.pick ? { pick: (nb) => f.pick!(nb) } : {});
  const tipR = (g: Grip, d: number, sh: Pt): number => Math.hypot(g.h[0] + g.d[0] * d - sh[0], g.h[1] + g.d[1] * d - sh[1]);
  if (p.smear.length >= 2) smear(cv, R.arm.n.a, tipR(R.grip.n, f.tip[0], R.arm.n.a), p.smear[0]!, p.smear[1]!, f.smear, p.smear[2] ?? 1);
  if (p.fsmear.length >= 2) smear(cv, R.arm.f.a, tipR(R.grip.f, f.tip[1], R.arm.f.a), p.fsmear[0]!, p.fsmear[1]!, f.smear, p.fsmear[2] ?? 1);
  if (p.glint) {
    const g = p.glint === 'n' ? R.grip.n : R.grip.f;
    const [gx, gy] = R.along(g, (p.glint === 'n' ? f.tip[0] : f.tip[1]) - 1);
    const X = Math.floor(gx);
    const Y = Math.floor(gy);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) {
      const far = Math.abs(dx) + Math.abs(dy) === 2;
      if (far && cv.get(X + dx, Y + dy) !== 0) continue;
      cv.set(X + dx, Y + dy, far ? f.glintRim : f.glint);
    }
  }
  if (p.fade > 0) dissolve(cv, R, p.fade, f.smoke);
}

/** The shadow dissolve: the figure breaks up from the top down into smoke that rises and thins. */
function dissolve(cv: Canvas, R: Rig, fade: number, smoke: readonly number[]): void {
  const src = cv.px.slice();
  let top = QH;
  for (let i = 0; i < src.length; i++) if (src[i]) top = Math.min(top, Math.floor(i / QW));
  const span = Math.max(8, GROUND - top);
  const thr = (x: number, y: number): number => 0.7 * hash(x >> 1, y >> 1) + 0.3 * (1 - (y - top) / span) * 0.9 + 0.05 * hash(x, y);
  for (let y = 0; y < QH; y++)
    for (let x = 0; x < QW; x++) {
      if (!src[y * QW + x]) continue;
      const t = thr(x, y);
      if (t < fade * 1.05) cv.set(x, y, 0);
      else if (t < fade * 1.05 + 0.16) cv.set(x, y, smoke[0]!);
      else if (t < fade * 1.05 + 0.24 && smoke[1]) cv.set(x, y, smoke[1]);
    }
  // Rising puffs above the body.
  if (fade > 0.08 && fade < 0.995) {
    const cx = R.pelvis[0];
    const n = Math.round(4 + fade * 5);
    for (let i = 0; i < n; i++) {
      const life = (fade * 1.3 + hash(i, 3) * 0.6) % 1;
      const px = cx + (hash(i, 1) - 0.5) * 30 + Math.sin(i * 2.3 + fade * 6) * 3;
      const py = GROUND - 8 - (GROUND - top) * (0.3 + 0.5 * hash(i, 2)) - life * 14;
      const r = (1 - life) * (1.4 + hash(i, 4) * 1.8) * Math.min(1, (1 - fade) * 3);
      if (r < 0.5) continue;
      for (let y = Math.floor(py - r); y <= py + r; y++)
        for (let x = Math.floor(px - r); x <= px + r; x++)
          if (Math.hypot(x + 0.5 - px, y + 0.5 - py) < r && cv.get(x, y) === 0) cv.set(x, y, life > 0.55 && smoke[1] ? smoke[1] : smoke[0]!);
    }
  }
}

// ---- Clips (the contract: names, frame counts; key times are frame indices).

/** A stride's foot over one turn: planted and sweeping back, then lifted and swung forward. */
function stride(u0: number, len: number, lift: number): [number, number] {
  const u = ((u0 % 1) + 1) % 1;
  if (u < 0.4) return [len - 2 * len * (u / 0.4), 0];
  const s = (u - 0.4) / 0.6;
  // The back kick rises early (heel to the seat), the knee drives the foot forward high, then it reaches and drops.
  return [-len + 2 * len * ease.inOut(s), Math.sin(Math.pow(s, 0.7) * Math.PI) * lift];
}

const idx = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
type Over = (name: string, i: number, p: QPose) => QPose;

/** Builds every clip's poses (a skin may adjust each pose through `over`). */
export function queenPoses(over?: Over): Record<string, QPose[]> {
  const out: Record<string, QPose[]> = {};
  const put = (name: string, poses: QPose[]): void => {
    out[name] = over ? poses.map((q, i) => over(name, i, q)) : poses;
  };
  const keyed = (keys: readonly Key<QPose>[], n: number, ph = 0, loop = false): QPose[] =>
    sample(BASE, keys, idx(n), loop ? { period: n } : undefined).map((q, i) => ({ ...q, phase: q.phase + (ph * i) / n }));

  // Idle: the low guard; a breath (the pelvis sinks a pixel), the head and blades bob, cloth and hair sway.
  put('idle', idx(8).map((i) => {
    const t = i / 8;
    const b = [0, 0, 0.5, 1, 1, 1, 0.5, 0][i]!;
    return { ...BASE, hip: [0, 3 + b], lean: 12 + b, nh: [7, 5 + b * 0.5], fh: [-4, 10 + b * 0.5], nb: 30 - b * 3, head: [0, b * 0.3], tilt: -b, phase: t, wind: 0.15 + 0.06 * Math.sin(TAU * t) };
  }));
  // The run: a low sprint, the torso pitched forward, long strides, both blades trailing back.
  put('run', idx(8).map((i) => {
    const t = i / 8;
    const nf = stride(t, 15, 12);
    const ff = stride(t + 0.5, 15, 12);
    const bob = Math.abs(Math.cos(TAU * t)) > 0.7 ? 1.5 : 0;
    return { ...BASE, bx: 2, hip: [0, 3 + bob], lean: 40, head: [1, 0.5], tilt: -14, nf, ff, nh: [-6 - nf[0] * 0.15, 8], fh: [-8 - ff[0] * 0.15, 7], nb: -165, fb: -170, wind: 0.95, phase: t * 2 };
  }));
  // The dash's coil: sinks into a deep crouch, blades drawn back, weight on the back foot; the glint at the end.
  put('dashWindup', keyed([
    { at: 0, pose: {} },
    { at: 2, pose: { hip: [-2, 8], lean: 26, nf: [9, 0], ff: [-11, 0], nh: [-3, 8], fh: [-9, 5], nb: -150, fb: -160, tilt: -10, wind: 0.3 }, ease: ease.out },
    { at: 4, pose: { hip: [-4, 12], lean: 36, nf: [10, 0], ff: [-13, 0], nh: [-8, 6], fh: [-10, 3], nb: -172, fb: 172, tilt: -18, head: [1, 1], wind: 0.45 }, ease: ease.inOut },
    { at: 5, pose: { hip: [-4, 13], glint: 'n' } },
  ], 6, 1));
  // The dash: a long horizontal lunge, the torso nearly flat, the near blade thrust forward, the far one trailing.
  put('dash', idx(4).map((i) => {
    const w = [0, 1, 0, 1][i]!;
    return { ...BASE, bx: 4, hip: [0, 11 + w * 0.5], lean: 72, head: [2, 0], tilt: -62, nh: [10, 1], fh: [-10, 1], nb: 2, fb: 178, nf: [17, 0], ff: [-19, 2 + w], wind: 1, phase: i / 4, glow: 0.7 };
  }));
  // The slash: drawn back, then a wide horizontal cut through the front (smear), the follow-through past and down.
  put('slash', keyed([
    { at: 0, pose: { hip: [-1, 6], lean: 6, nh: [-7, -2], nb: 150, fh: [5, 6], fb: 30, nf: [9, 0], ff: [-10, 0], tilt: -6 } },
    { at: 1, pose: { hip: [2, 7], lean: 24, nh: [9, -1], nb: 10, smear: [175, 8, 0.42], fh: [-6, 8], fb: -150, nf: [11, 0], tilt: -8 }, ease: ease.out },
    { at: 2, pose: { hip: [3, 8], lean: 32, nh: [7, 6], nb: -60, smear: [30, -62, 0.7], tilt: 2, wind: 0.5 }, ease: ease.out },
    { at: 3, pose: { hip: [3, 8], lean: 34, nh: [2, 9], nb: -110, smear: [], tilt: 4, wind: 0.4 }, ease: ease.out },
    { at: 5, pose: { hip: [2, 6], lean: 22, nh: [5, 6], nb: -40, tilt: 0, wind: 0.2 }, ease: ease.inOut },
  ], 6, 0.6));
  // The flurry: three cuts, 3 frames each — high (down from above), low (a sweep at the shins), rising.
  put('flurry', keyed([
    { at: 0, pose: { hip: [0, 5], lean: 14, nh: [1, -9], nb: 110, fh: [-6, 8], fb: -150, nf: [10, 0], ff: [-9, 0] } },
    { at: 1, pose: { hip: [2, 7], lean: 28, nh: [9, 4], nb: -40, smear: [110, -40], tilt: 4 }, ease: ease.out },
    { at: 2, pose: { hip: [2, 8], lean: 30, nh: [4, 9], nb: -100, smear: [], fh: [-7, 6], fb: 170 } },
    { at: 3, pose: { hip: [0, 12], lean: 30, nh: [-4, 7], nb: -160, fh: [3, 4], fb: -170, nf: [12, 0], ff: [-12, 0], tilt: 8 } },
    { at: 4, pose: { hip: [3, 13], lean: 36, fh: [10, 11], fb: -10, fsmear: [-178, -8, 0.4], nh: [-6, 8], nb: -170 }, ease: ease.out },
    { at: 5, pose: { hip: [3, 12], lean: 34, fh: [6, 13], fb: -50, fsmear: [] } },
    { at: 6, pose: { hip: [1, 10], lean: 28, nh: [4, 10], nb: -70, fh: [-2, 12], fb: -120, tilt: 0 } },
    { at: 7, pose: { hip: [3, 4], lean: 14, nh: [6, -9], nb: 80, smear: [-70, 80], tilt: -12, nf: [12, 0], ff: [-8, 1] }, ease: ease.out },
    { at: 8, pose: { hip: [2, 3], lean: 8, nh: [1, -12], nb: 120, smear: [], tilt: -14, wind: 0.5 } },
  ], 9, 1));
  // Vanish: a quick crouch, then the body breaks up from the head down into rising smoke.
  put('vanish', keyed([
    { at: 0, pose: { hip: [0, 6], lean: 22, nh: [2, 8], nb: -120, fh: [-5, 8], fb: -150, tilt: 6 } },
    { at: 1, pose: { hip: [0, 10], lean: 28, nh: [-2, 8], nb: -150, tilt: 10, fade: 0.08, wind: 0.4 } },
    { at: 5, pose: { hip: [0, 12], lean: 30, fade: 0.95, flare: 0.6 }, ease: ease.in },
  ], 6, 1));
  // Appear: the smoke gathers into the body already lunging into a cut.
  put('appear', keyed([
    { at: 0, pose: { hip: [2, 10], lean: 40, nh: [-6, 2], nb: 160, fh: [-8, 6], fb: -160, nf: [12, 0], ff: [-13, 0], fade: 0.93, flare: 0.5, wind: 0.6 } },
    { at: 2, pose: { fade: 0.42 }, ease: ease.out },
    { at: 3, pose: { hip: [4, 9], lean: 42, nh: [10, 3], nb: -10, smear: [175, -10, 0.5], fade: 0.1, flare: 0, wind: 0.7 }, ease: ease.out },
    { at: 4, pose: { nh: [8, 8], nb: -60, smear: [], fade: 0 } },
    { at: 5, pose: { hip: [3, 8], lean: 36, nh: [7, 8], nb: -50, wind: 0.4 } },
  ], 6, 1));
  // The leap: crouch, spring (legs straight), knees tucking, blades raised over the head.
  put('leap', keyed([
    { at: 0, pose: { hip: [0, 10], lean: 30, nh: [-2, 8], nb: -140, fh: [-6, 7], fb: -150, nf: [8, 0], ff: [-8, 0], tilt: 6 } },
    { at: 1, pose: { hip: [1, -4], lean: 8, nh: [5, -9], nb: 100, fh: [-3, -11], fb: 120, nf: [3, 9], ff: [-4, 6], wind: 0.6, tilt: -8 }, ease: ease.out },
    { at: 2, pose: { hip: [1, -8], lean: 6, nh: [4, -11], nb: 110, fh: [-3, -11], fb: 130, nf: [7, 19], ff: [-2, 15], tilt: -10 } },
    { at: 3, pose: { hip: [1, -9], lean: 10, nf: [8, 22], ff: [-1, 18], flare: 0.3 } },
  ], 4, 0.6));
  // The dive: pitched down-forward, both blades driven down ahead, legs trailing up behind.
  put('dive', idx(2).map((i) => ({ ...BASE, bx: -4, hip: [0, -12 + i], lean: 142, head: [1, 0], tilt: -30, nh: [6, 11], fh: [5, 10], nb: -68, fb: -60, nf: [-14, 36], ff: [-19, 31], wind: 1, flare: 0.8, phase: i / 2, glow: 0.8 })));
  // The landing: the impact's deep crouch, blades buried low, then rising to the guard's crouch.
  put('land', keyed([
    { at: 0, pose: { hip: [0, 15], lean: 40, tilt: 10, nh: [9, 11], nb: -80, fh: [3, 12], fb: -95, nf: [10, 0], ff: [-10, 0], wind: 0.1, flare: 0.5 } },
    { at: 1, pose: { hip: [0, 13], lean: 36, flare: 0.2 }, ease: ease.out },
    { at: 3, pose: { hip: [0, 8], lean: 26, tilt: 0, nh: [8, 7], nb: -40, fh: [-3, 10], fb: -140, flare: 0, wind: 0.15 }, ease: ease.inOut },
  ], 4, 0.6));
  // The throw: the near hand drawn back by the ear, then snapped forward and open (the blades are projectiles).
  put('throw', keyed([
    { at: 0, pose: { hip: [-2, 4], lean: -4, nh: [-6, -6], nb: 160, fh: [6, 3], fb: 20, tilt: -4 } },
    { at: 1, pose: { hip: [-3, 5], lean: -10, nh: [-8, -4], nb: 170, tilt: -6, glint: 'n' } },
    { at: 2, pose: { hip: [2, 5], lean: 26, nh: [11, -2], nb: -170, fh: [-7, 7], fb: -150, tilt: -4, glint: '', bare: true }, ease: ease.outExpo },
    { at: 3, pose: { hip: [3, 6], lean: 30, nh: [10, 2], tilt: 0 } },
    { at: 5, pose: { hip: [1, 4], lean: 16, nh: [7, 5], nb: 30, fh: [-4, 10], fb: -140, bare: false } },
  ], 6, 0.8));
  // The signature's channel: rises tall, the near blade raised high, the far arm flung out, cloth flaring.
  put('castWindup', keyed([
    { at: 0, pose: { hip: [0, 6], lean: 18, tilt: 6 } },
    { at: 3, pose: { hip: [0, -1], lean: -6, nh: [7, -13], nb: 86, fh: [-9, 2], fb: -170, nf: [5, 0], ff: [-6, 0], tilt: -12, flare: 0.6, glow: 0.7 }, ease: ease.out },
    { at: 6, pose: { hip: [0, -2], lean: -9, nh: [7, -14], nb: 90, fh: [-10, -1], tilt: -16, flare: 1, glow: 1, wind: 0.4 }, ease: ease.inOut },
    { at: 7, pose: { glint: 'n' } },
  ], 8, 1.4));
  put('cast', idx(4).map((i) => ({ ...BASE, hip: [0, -2 + (i % 2) * 0.5], lean: -9, nh: [7, -14], nb: 90, fh: [-10, -1], fb: -170, nf: [5, 0], ff: [-6, 0], tilt: -16, flare: 0.9 + 0.1 * Math.sin((TAU * i) / 4), wind: 0.4, glow: [0.7, 1, 0.85, 1][i]!, phase: i / 4, glint: i % 2 ? 'n' : '' })));
  // The punish window: blades lowered, shoulders heaving, the head hung, the guard open.
  put('recover', idx(6).map((i) => {
    const h = [0, 1, 2, 2, 1, 0][i]!;
    return { ...BASE, hip: [0, 7 + h * 0.5], lean: 30 + h * 3, head: [1, 1], tilt: 14 + h * 2, nh: [3, 13], nb: -95, fh: [1, 13], fb: -100, nf: [6, 0], ff: [-8, 0], wind: 0.05, phase: i / 6, glow: 0.2 };
  }));
  // The roar: gathers in, then flings both arms wide, head thrown back, cloth and hair flaring; spins back to guard.
  put('roar', keyed([
    { at: 0, pose: {} },
    { at: 2, pose: { hip: [0, 9], lean: 34, tilt: 18, nh: [1, 6], nb: -110, fh: [2, 6], fb: -120, wind: 0.1 }, ease: ease.out },
    { at: 4, pose: { hip: [0, 0], lean: -12, tilt: -26, head: [-1, 0], nh: [10, -7], nb: 40, fh: [-11, -6], fb: 150, nf: [8, 0], ff: [-9, 0], flare: 1, wind: 0.5, glow: 1 }, ease: ease.outExpo },
    { at: 7, pose: { hip: [0, 1], lean: -10, tilt: -22, flare: 0.9, wind: 0.55 }, ease: ease.linear },
    { at: 9, pose: { hip: [0, 4], lean: 14, tilt: 0, head: [0, 0], nh: [7, 5], nb: 30, fh: [-4, 10], fb: -140, flare: 0.2, wind: 0.2, glow: 0.6 }, ease: ease.inOut },
  ], 10, 2));
  // Death: struck back, staggers, drops to a knee, then folds forward onto the ground (held).
  put('death', keyed([
    { at: 0, pose: { hip: [-3, 3], lean: -16, tilt: -20, nh: [4, 6], nb: -60, fh: [-8, 2], fb: 170, nf: [6, 0], ff: [-9, 0], wind: 0.4, glow: 0.3 } },
    { at: 1, pose: { hip: [-4, 5], lean: -10, tilt: -10, nf: [4, 2] } },
    { at: 3, pose: { hip: [-2, 14], lean: 18, tilt: 22, nh: [6, 13], nb: -88, fh: [-2, 12], fb: -110, nf: [7, 0], ff: [-12, 0], wind: 0.1, glow: 0.1 }, ease: ease.inOut },
    { at: 5, pose: { hip: [-1, 17], lean: 40, tilt: 26, nh: [9, 15], nb: -10, fh: [2, 14], ff: [-13, 0], shut: true } },
    { at: 7, pose: { hip: [0, 24], lean: 84, tilt: 10, head: [1, 0], nh: [12, 10], nb: 4, fh: [8, 12], fb: -170, nf: [-2, 0], ff: [-16, 0], glow: 0, wind: 0, shut: true }, ease: ease.in },
  ], 8, 0.5));
  return out;
}

/** The pose with its hands, blades and smears traded between the near and far arms (a skin with one blade uses it). */
export function swapArms(p: QPose): QPose {
  return { ...p, nh: p.fh, fh: p.nh, nb: p.fb, fb: p.nb, smear: p.fsmear, fsmear: p.smear, glint: p.glint === 'n' ? 'f' : p.glint === 'f' ? 'n' : '' };
}

/** A skin: its palette and the painter for one pose (paint the body, then call `finish`). */
export interface QueenSkin {
  id: string;
  palette: readonly string[];
  paint(p: QPose): Canvas;
  over?: Over;
}

/** The sheet: every clip of the contract, in order. */
export function queenSheet(skin: QueenSkin): GridSheet {
  const poses = queenPoses(skin.over);
  const clips: Record<string, string[][]> = {};
  for (const [name, list] of Object.entries(poses)) clips[name] = list.map((q) => skin.paint(q).rows());
  return { id: skin.id, palette: skin.palette, frameW: QW, frameH: QH, clips };
}
