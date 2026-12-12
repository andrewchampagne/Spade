/**
 * The Void Cultist, the Thousand-Masked (VOID stream): chamber 2's boss, a fast, slashy masked assassin who blinks
 * through candle smoke and throws fans of daggers. A code-painted sheet (no source PNG), after the Void Bishop's
 * (`bishop.ts`): one `paintPose` draws a pose from parameters with the animation kit (signed-distance parts shaded by
 * one light, internal contours, the 1-px outline), and the clips are lists of poses (`grids/void-cultist.grid.ts`).
 * Deterministic: no randomness but `hash`.
 *
 * The look: a lithe figure in a hooded, near-black robe cast in crimson (a long coat slit at the front, its tails
 * streaming), blood-red trim (the sash, the cuffs, the hem); a porcelain mask under the hood with blood-red eye slits
 * and a painted tear; a mantle of small white masks over the shoulders; two curved bone daggers with violet edges,
 * held reversed. Readability on the Void's skies (violet and blood nebulae alike): the body is near-black with an ink
 * outline and bone edge light; the white masks and the porcelain face carry the read; crimson stays for details.
 *
 * The skeleton (body px, origin the pelvis, y down): the torso leans about the pelvis (`lean`, + forward) and the
 * pelvis slides back so the figure stays centred on column 48; the head tilts about the neck; two-bone arms reach for
 * hand targets set from each shoulder; two-bone legs reach for feet set from the frame's ground centre; each hand holds
 * a dagger at its own angle. Cloth hangs off the skeleton as chains that stream back with `wind`, lift with `flare`
 * and ripple with `phase`. 96×72 frames, facing right, the soles on the bottom row (y 71), the anchor bottom-centre.
 */
import { UNIVERSAL, VOID } from '../../../src/content/palettes.ts';
import { Canvas, ik, linePoints, rad, sdf, type Lit, type Sdf } from '../../core/animkit.ts';

const V = VOID.ramps;
const tone = (k: string, i: number): string => V[k]![i]!;

/** Index 0 transparent; 1 the ink, 2 near-black, 3–4 blood, 5–7 bone, 8–10 void-fire, 11 smoke violet, 12 the glint. */
export const CULTIST_PALETTE: readonly string[] = [
  '#000000',
  tone('void', 0), tone('void', 1),
  tone('blood', 0), tone('blood', 1),
  tone('bone', 0), tone('bone', 1), tone('bone', 2),
  tone('voidFire', 0), tone('voidFire', 1), tone('voidFire', 2),
  tone('void', 3),
  UNIVERSAL.ramps['glint']![0]!,
];

export const W = 96;
export const H = 72;
/** The ground line: the soles' bottom pixel row is `GROUND - 1`. */
export const GROUND = 72;
export const CX = 48;
const PELVIS_Y = 44;
const TAU = Math.PI * 2;

const O = 1;
const N1 = 2;
const R0 = 3;
const R1 = 4;
const B0 = 5;
const B1 = 6;
const B2 = 7;
const F0 = 8;
const F1 = 9;
const F2 = 10;
const S0 = 11;
const GL = 12;

/** The robe's colours: what the edge light catches. */
const CLOTH = new Set([O, N1, R0]);

export type Pt = readonly [number, number];

export type CPose = {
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
  /** Dagger angles (degrees: 0 = right, 90 = up). */
  nb: number;
  fb: number;
  /** Feet [dx from the centre column, lift above the ground] (px). */
  nf: readonly number[];
  ff: readonly number[];
  /** Cloth: 0 hanging, 1 streaming straight back (negative: blown forward, a back-hop). */
  wind: number;
  /** The mantle and the cloth flared up and out (the roar). */
  flare: number;
  /** The ripple's phase (turns): cloth, and the masks of the mantle stirring. */
  phase: number;
  /** The eye slits: 0 dark, ~0.4 dim, 1 lit, ≥ 1.5 flaring. */
  eyes: number;
  /** The mantle's masks bleeding from the eyes (0–1). */
  bleed: number;
  /** The windup glint: on the near or far dagger's tip ('n', 'f'), or on the fan ('fan'). */
  glint: string;
  /** A dagger smear [from°, to°, squash] swept about the near (`smear`) or far (`fsmear`) shoulder; [] = none. */
  smear: readonly number[];
  fsmear: readonly number[];
  /** Melting into candle smoke from the hem up: 0 solid → 1 gone (a few wisps). */
  fade: number;
  /** Death: the robe collapsing into smoke from the hood down: 0 → 1 gone. */
  collapse: number;
  /** Hide the near dagger (the fan is drawn in its place, or it is thrown); `bareF` the far one (dropped in death). */
  bare: boolean;
  bareF: boolean;
  /** The fan of daggers in the near hand: 0 none, else how far it is spread (0–1). */
  fan: number;
  /** The fan's aim (degrees, 0 = forward). */
  aim: number;
  /** Sparks where the fan left the hand (0–1). */
  burst: number;
  /** The dash's speed lines (0–1). */
  streak: number;
  /** Death: the porcelain mask cracking (0 none, 1 cracked, 2 split). */
  crack: number;
  /** Death: the mask falling from the face (0 on the face, 0–1 falling, 1 lying on the ground). */
  fall: number;
  /** Death: the mantle's masks scattering to the ground (0–1). */
  scatter: number;
};

export const BASE: CPose = {
  bx: 0, hip: [0, 5], lean: 18, head: [0, 0], tilt: -4, nh: [7, 3], fh: [-3, 9], nb: -100, fb: -150, nf: [9, 0], ff: [-9, 0],
  wind: 0.12, flare: 0, phase: 0, eyes: 1, bleed: 0, glint: '', smear: [], fsmear: [], fade: 0, collapse: 0, bare: false, bareF: false,
  fan: 0, aim: 12, burst: 0, streak: 0, crack: 0, fall: 0, scatter: 0,
};

// ---- The skeleton (body px, origin the pelvis).
const BONES = {
  hipN: [1.2, 0.4] as Pt,
  hipF: [-1.4, 0] as Pt,
  shN: [2.4, -13] as Pt,
  shF: [-2.0, -13.4] as Pt,
  neck: [0.9, -15.4] as Pt,
  head: [1.5, -19.6] as Pt,
} as const;
const THIGH = 12.6;
const SHIN = 12.2;
const UPPER = 8.2;
const FORE = 8;
/** The dagger: hilt to tip (px from the hand). */
const LEN = 11;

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
}

export interface Rig {
  p: CPose;
  pelvis: Pt;
  toB(x: number, y: number): [number, number];
  inB(s: Sdf): Sdf;
  toH(x: number, y: number): [number, number];
  inH(s: Sdf): Sdf;
  arm: { n: Limb; f: Limb };
  leg: { n: Limb; f: Limb };
  foot: { n: Foot; f: Foot };
  grip: { n: Grip; f: Grip };
  along(g: Grip, d: number, s?: number): [number, number];
}

const rot = (x: number, y: number, a: number): [number, number] => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

/** A cheap hash in [0, 1). */
export const hash = (x: number, y: number): number => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Poses the skeleton. */
export function rig(p: CPose): Rig {
  const la = rad(p.lean);
  const ta = rad(p.tilt);
  // The pelvis slides back by half the head's lean, so the body's mass stays on the centre column.
  const lean = rot(BONES.head[0], BONES.head[1], la)[0] - BONES.head[0];
  const P: Pt = [CX + p.bx + (p.hip[0] ?? 0) - lean / 2, PELVIS_Y + (p.hip[1] ?? 0)];
  const toB = (x: number, y: number): [number, number] => {
    const [u, v] = rot(x, y, la);
    return [P[0] + u, P[1] + v];
  };
  const fromB = (x: number, y: number): [number, number] => rot(x - P[0], y - P[1], -la);
  const inB = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = fromB(x, y);
    return s(u, v);
  };
  const hc: Pt = [BONES.head[0] + (p.head[0] ?? 0), BONES.head[1] + (p.head[1] ?? 0)];
  const toH = (x: number, y: number): [number, number] => {
    const [u, v] = rot(hc[0] - BONES.neck[0] + x, hc[1] - BONES.neck[1] + y, ta);
    return toB(BONES.neck[0] + u, BONES.neck[1] + v);
  };
  const fromH = (x: number, y: number): [number, number] => {
    const [u, v] = fromB(x, y);
    const [a, b] = rot(u - BONES.neck[0], v - BONES.neck[1], -ta);
    return [a - (hc[0] - BONES.neck[0]), b - (hc[1] - BONES.neck[1])];
  };
  const inH = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = fromH(x, y);
    return s(u, v);
  };

  // Legs: a planted foot lies flat on the bottom row (one far behind the pelvis rises onto its toes); a lifted one
  // points its toes down; then IK with the knee forward.
  const footOf = (f: readonly number[], hipW: Pt): Foot => {
    const fx = CX + p.bx + (f[0] ?? 0);
    const lift = f[1] ?? 0;
    if (lift < 0.6) {
      const behind = hipW[0] - fx > 9;
      return behind ? { ankle: [fx, GROUND - 5], toe: [fx + 3.2, GROUND - 1.3], planted: true } : { ankle: [fx, GROUND - 3.3], toe: [fx + 4.2, GROUND - 1.4], planted: true };
    }
    const a = rad(-20 - Math.min(lift, 8) * 6);
    const ay = GROUND - 3.3 - lift;
    return { ankle: [fx, ay], toe: [fx + Math.cos(a) * 4.2, ay - Math.sin(a) * 4.2], planted: false };
  };
  const legOf = (hip: Pt, ft: Foot): Limb => {
    const a = toB(hip[0], hip[1]);
    const k = ik(a[0], a[1], ft.ankle[0], ft.ankle[1], THIGH, SHIN, -1);
    return { a, j: [k.jx, k.jy], e: [k.ex, k.ey] };
  };
  const fN = footOf(p.nf, toB(BONES.hipN[0], BONES.hipN[1]));
  const fF = footOf(p.ff, toB(BONES.hipF[0], BONES.hipF[1]));
  const lN = legOf(BONES.hipN, fN);
  const lF = legOf(BONES.hipF, fF);
  const fix = (ft: Foot, l: Limb): Foot => {
    const dx = l.e[0] - ft.ankle[0];
    const dy = l.e[1] - ft.ankle[1];
    if (Math.abs(dx) + Math.abs(dy) < 0.3) return ft;
    return { ankle: l.e, toe: [ft.toe[0] + dx, ft.toe[1] + dy], planted: false };
  };

  const gripAt = (h: Pt, deg: number): Grip => {
    const d: Pt = [Math.cos(rad(deg)), -Math.sin(rad(deg))];
    return { h, d, n: [-d[1], d[0]] };
  };
  const armOf = (sh: Pt, t: readonly number[]): Limb => {
    const s = toB(sh[0], sh[1]);
    const k = ik(s[0], s[1], s[0] + (t[0] ?? 0), s[1] + (t[1] ?? 0), UPPER, FORE, 1);
    return { a: s, j: [k.jx, k.jy], e: [k.ex, k.ey] };
  };
  const aN = armOf(BONES.shN, p.nh);
  const aF = armOf(BONES.shF, p.fh);
  return {
    p, pelvis: P, toB, inB, toH, inH,
    arm: { n: aN, f: aF }, leg: { n: lN, f: lF }, foot: { n: fix(fN, lN), f: fix(fF, lF) },
    grip: { n: gripAt(aN.e, p.nb), f: gripAt(aF.e, p.fb) },
    along: (g, d, s = 0) => [g.h[0] + g.d[0] * d + g.n[0] * s, g.h[1] + g.d[1] * d + g.n[1] * s],
  };
}

/** The near shoulder of a pose (frame px): the grid aims hands at frame points through it. */
export function shoulderN(p: CPose): Pt {
  return rig(p).arm.n.a;
}

// ---- Shades.

/** Near-black cloth: the ink in the folds, near-black, a crimson cast on the planes that face the light. */
const cloth = (l: Lit): number => (l.light > 0.8 ? R0 : l.light > 0.32 ? N1 : O);
const clothFar = (l: Lit): number => (l.light > 0.62 ? N1 : O);
const handSh = (l: Lit): number => (l.light > 0.5 ? B1 : B0);
const maskSh = (l: Lit): number => (l.light > 0.42 ? B2 : l.light > 0.16 ? B1 : B0);

// ---- Chains and cloth.

/** A chain hanging from (x, y): `n` segments of `len` px, swept back by the wind, lifted by the flare, rippling. */
function chain(p: CPose, x: number, y: number, n: number, len: number, o: { stiff?: number; ripple?: number; offset?: number; droop?: number } = {}): Pt[] {
  const pts: Pt[] = [[x, y]];
  const stiff = o.stiff ?? 0.4;
  const rip = o.ripple ?? 1;
  let cx = x;
  let cy = y;
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / n;
    const sweep = p.wind * (1 - stiff + stiff * t) * 82 + p.flare * 34 * t;
    const wave = Math.sin(TAU * p.phase + i * 1.1 + (o.offset ?? 0)) * (3 + 13 * Math.abs(p.wind) + 10 * p.flare) * t * rip;
    const a = rad(-90 - sweep - wave + (o.droop ?? 0) * t);
    cx += Math.cos(a) * len;
    cy -= Math.sin(a) * len;
    pts.push([cx, cy]);
  }
  return pts;
}

function drawLeg(cv: Canvas, l: Limb, ft: Foot, shade: (l: Lit) => number): void {
  cv.part(sdf.smooth(1, sdf.capsule(l.a[0], l.a[1], l.j[0], l.j[1], 2.4, 1.9), sdf.capsule(l.j[0], l.j[1], l.e[0], l.e[1], 1.8, 1.3)), shade, { depth: 2, contour: O });
  const sole = ft.planted ? sdf.box((ft.ankle[0] + ft.toe[0]) / 2 + 0.6, GROUND - 1.25, Math.max(1.4, (ft.toe[0] - ft.ankle[0]) / 2 + 0.6), 1.2, 0, 0.5) : null;
  const shape = sdf.capsule(ft.ankle[0], ft.ankle[1], ft.toe[0], ft.toe[1], 1.5, 1.0);
  cv.part(sole ? sdf.smooth(0.8, shape, sdf.inter(sole, sdf.circle(ft.toe[0], ft.toe[1], 2.6))) : shape, shade, { depth: 1.4, contour: O });
}

/** A sleeved arm: the sleeve flares toward a crimson cuff; a pale bony hand. */
function drawArm(cv: Canvas, l: Limb, shade: (l: Lit) => number, hand: (l: Lit) => number, cuff: number): void {
  cv.part(sdf.smooth(0.8, sdf.capsule(l.a[0], l.a[1], l.j[0], l.j[1], 1.9, 1.6), sdf.capsule(l.j[0], l.j[1], l.e[0], l.e[1], 1.5, 2.0)), shade, { depth: 1.6, contour: O });
  const c: Pt = [lerp(l.j[0], l.e[0], 0.8), lerp(l.j[1], l.e[1], 0.8)];
  const dx = l.e[0] - l.j[0];
  const dy = l.e[1] - l.j[1];
  const dl = Math.hypot(dx, dy) || 1;
  const px = -dy / dl;
  const py = dx / dl;
  cv.part(sdf.capsule(c[0] - px * 1.9, c[1] - py * 1.9, c[0] + px * 1.9, c[1] + py * 1.9, 0.55), () => cuff, { depth: 1, onPaint: true });
  cv.part(sdf.circle(l.e[0], l.e[1], 1.45), hand, { depth: 1.2, contour: O });
}
/** The gripping hand again, over the dagger's hilt. */
function fist(cv: Canvas, l: Limb, hand: (l: Lit) => number): void {
  cv.part(sdf.circle(l.e[0], l.e[1], 1.45), hand, { depth: 1.2, contour: O });
}

/** A curved bone dagger: a wrapped hilt, a crimson guard, a broad bone blade curving to its point, its edge violet. */
function dagger(cv: Canvas, g: Grip): void {
  const at = (d: number, s = 0): [number, number] => [g.h[0] + g.d[0] * d + g.n[0] * s, g.h[1] + g.d[1] * d + g.n[1] * s];
  const [h0x, h0y] = at(-2.4);
  const [h1x, h1y] = at(0.6);
  cv.part(sdf.capsule(h0x, h0y, h1x, h1y, 0.8), () => B0, { depth: 1 });
  const bend = (t: number): number => -2.6 * t * t;
  const spine: [number, number][] = [];
  const edge: [number, number][] = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const d = 1.4 + (LEN - 1.4) * t;
    const w = 3.5 * (1 - 0.66 * t) * (t < 0.15 ? 0.8 + t * 1.3 : 1);
    spine.push(at(d, bend(t) - w * 0.45));
    edge.push(at(d, bend(t) + w * 0.55));
  }
  const tip = at(LEN + 1.4, bend(1) - 1);
  cv.part(sdf.poly([...spine, tip, ...edge.reverse()]), (l: Lit) => {
    const px = l.x + 0.5 - g.h[0];
    const py = l.y + 0.5 - g.h[1];
    const d = px * g.d[0] + py * g.d[1];
    const s = px * g.n[0] + py * g.n[1] - bend(clamp01((d - 1.4) / (LEN - 1.4)));
    // The violet edge: the blade's outermost pixels on the cutting side, short of the point.
    if (s > 0.55 && l.d > -0.75 && d > 2.6 && d < LEN - 0.8) return F1;
    return l.light > 0.5 || d > LEN - 2 ? B2 : B1;
  }, { depth: 1.2, contour: O });
  const [gx, gy] = at(1.1);
  cv.part(sdf.ellipse(gx, gy, 0.8, 2.0, Math.atan2(g.d[1], g.d[0])), () => R1, { depth: 1 });
}

/** The fan of throwing daggers: thin bone blades radiating from the hand, violet tips. */
function fanOf(R: Rig): { from: Pt; tips: Pt[]; mid: Pt } {
  const p = R.p;
  const h = R.arm.n.e;
  const n = 5;
  const spread = rad(60) * clamp01(p.fan);
  const tips: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = rad(p.aim) + (i / (n - 1) - 0.5) * spread;
    tips.push([h[0] + Math.cos(a) * 10, h[1] - Math.sin(a) * 10]);
  }
  return { from: h, tips, mid: tips[2]! };
}
function drawFan(cv: Canvas, R: Rig): void {
  const { from, tips } = fanOf(R);
  for (const t of tips) {
    const pts = linePoints(Math.round(from[0]), Math.round(from[1]), Math.round(t[0]), Math.round(t[1]));
    pts.forEach(([x, y], i) => {
      const k = i / Math.max(1, pts.length - 1);
      if (k < 0.2) return;
      cv.set(x, y, k > 0.86 ? F1 : k < 0.36 ? B0 : B2);
    });
  }
  const [hx, hy] = from;
  cv.part(sdf.circle(hx, hy, 1.45), handSh, { depth: 1.2 });
}

// ---- The mantle of masks.

/** A small white mask (4×4): `d e` bone, `1` its eye band, `q` where the eyes bleed; each is ringed in ink. */
const MINI = ['.ee.', 'd11e', 'dqqe', '.de.'];
/** The masks' seats on the mantle (body px), back ones first; the front ones from `FRONT`. */
const SEATS: readonly Pt[] = [[-6.2, -11.6], [-3.6, -15.0], [-2.4, -9.8], [1.6, -9.0], [5.4, -11.6]];
const FRONT = 2;

function miniMask(cv: Canvas, x: number, y: number, left: boolean, bleed: number, lying = false): void {
  let rows = left ? MINI.map((r) => [...r].reverse().join('')) : MINI;
  if (lying) rows = [0, 1, 2, 3].map((c) => [3, 2, 1, 0].map((r) => rows[r]![c]!).join(''));
  const at = (i: number, j: number): boolean => rows[j]?.[i] !== undefined && rows[j]![i] !== '.';
  // The ink ring first, so overlapping masks separate like scales.
  rows.forEach((row, j) =>
    [...row].forEach((_ch, i) => {
      if (at(i, j)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (!at(i + dx, j + dy)) cv.set(x + i + dx, y + j + dy, O);
    }),
  );
  rows.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch === '.') return;
      const v = ch === 'e' ? B2 : ch === 'd' ? B1 : ch === '1' ? (bleed > 0.3 ? R1 : O) : bleed > 0.6 ? R0 : B2;
      cv.set(x + i, y + j, v);
    }),
  );
}

/** Where each mask of the mantle sits in a pose (frame px, the stamp's top-left), stirring and flaring. */
function seatsOf(R: Rig): Pt[] {
  const p = R.p;
  const [nx, ny] = R.toB(BONES.neck[0], BONES.neck[1]);
  return SEATS.map((s, i) => {
    const [x, y] = R.toB(s[0], s[1]);
    const dx = x - nx;
    const dy = y - ny;
    const dl = Math.hypot(dx, dy) || 1;
    const out = p.flare * 3.6;
    const stir = Math.sin(TAU * p.phase + i * 1.9) * (0.55 + p.flare * 0.6);
    return [Math.round(x + (dx / dl) * out - 2), Math.round(y + (dy / dl) * out - p.flare * 1.4 + stir - 2)] as Pt;
  });
}

// ---- The head.

/** The porcelain mask's face (head px): the hood's brim hides its brow. */
const FACE: Sdf = sdf.below(sdf.smooth(0.8, sdf.ellipse(1.6, 0.7, 2.8, 3.6), sdf.circle(3.4, 0.4, 1.2)), -2.4);

function drawHead(cv: Canvas, R: Rig): void {
  const p = R.p;
  const { inH } = R;
  // The hood: a cowl around the head, its point trailing back with the wind, its drape down the nape.
  const tipX = -7.4 - Math.max(0, p.wind) * 2.6 - p.flare * 1.5;
  const tipY = -2.6 + (1 - Math.min(1, Math.abs(p.wind))) * 1.8 - p.flare * 2;
  const hood = sdf.smooth(1.2, sdf.ellipse(-0.6, -0.9, 4.7, 4.9), sdf.poly([[-2.4, -4.8], [tipX, tipY], [-3.6, 0.6]]), sdf.capsule(-2.2, 1.5, -3.0, 6.4, 3.0, 3.2));
  cv.part(inH(hood), cloth, { depth: 2.4, contour: O });
  // The hollow of the hood around the mask.
  cv.part(inH(sdf.below(sdf.ellipse(1.1, 0.9, 3.5, 4.1), -2.8)), () => O, { depth: 1 });
  if (p.fall > 0) return;
  cv.part(inH(FACE), maskSh, { depth: 1.8 });
}

const onMask = (cv: Canvas) => (x: number, y: number): boolean => [B0, B1, B2].includes(cv.get(x, y));

/** The face's details on the porcelain: the slits, the tear, the cracks. */
function faceMarks(cv: Canvas, R: Rig): void {
  const p = R.p;
  const [ex, ey] = R.toH(2.4, -0.6);
  const X = Math.floor(ex);
  const Y = Math.floor(ey);
  if (p.fall > 0) {
    // The mask is gone: only the hollow, two faint embers where the eyes were.
    if (p.eyes > 0.2) for (const x of [X, X - 3]) cv.set(x, Y, R0);
    return;
  }
  const lit = p.eyes <= 0.05 ? O : p.eyes < 0.6 ? R0 : R1;
  const mask = onMask(cv);
  // The slits sit level on one row (the near one 2 px, the far one 1 px), whatever the head's tilt.
  for (const [x, y, c] of [[X, Y, lit], [X + 1, Y, lit], [X - 3, Y, p.eyes < 0.6 ? O : R0]] as const) if (mask(x, y)) cv.set(x, y, c);
  if (p.eyes >= 1.5 && cv.get(X + 2, Y) !== 0) cv.set(X + 2, Y, R1);
  // The painted tear under the near eye; bleeding, it runs.
  for (const [x, y, c] of [[X, Y + 2, R1], [X, Y + 3, p.bleed > 0.5 ? R1 : R0], [X, Y + 4, p.bleed > 0.5 ? R0 : 0]] as const) if (c && mask(x, y)) cv.set(x, y, c);
  // The crack: a jagged line down the porcelain; split, it forks.
  const crack = (pts: readonly (readonly [number, number])[]): void => pts.forEach(([dx, dy]) => mask(X + dx, Y + dy) && cv.set(X + dx, Y + dy, O));
  if (p.crack >= 1) crack([[-1, -2], [-1, -1], [-2, 0], [-1, 1], [-2, 2], [-2, 3]]);
  if (p.crack >= 2) crack([[-3, 3], [-1, 4], [0, -2], [1, -3]]);
}

// ---- Finishing.

/**
 * Bone edge light on the robe's silhouette: bone where it faces up (the light is above, to the right), a dimmer bone
 * down its near and far sides, so the near-black body separates from any sky.
 */
function edgeLight(cv: Canvas): void {
  const src = cv.px.slice();
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= W || y >= H ? 0 : src[y * W + x]!);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!CLOTH.has(at(x, y))) continue;
      const r = at(x + 1, y) === 0;
      const u = at(x, y - 1) === 0;
      const l = at(x - 1, y) === 0;
      if (u && (r || at(x + 1, y - 1) === 0 || !l)) cv.px[y * W + x] = B1;
      else if (r || (l && y < GROUND - 1)) cv.px[y * W + x] = B0;
    }
}

/** A smear: a crescent swept about a shoulder from a0 to a1 at the blade tip's radius, thick at the leading end. */
function smear(cv: Canvas, c: Pt, r: number, a0: number, a1: number, squash = 1): void {
  const span = a1 - a0;
  if (Math.abs(span) < 1) return;
  const cols = [B2, F1, F0];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (cv.get(x, y) !== 0) continue;
      const dx = x + 0.5 - c[0];
      const dy = (c[1] - (y + 0.5)) / squash;
      const d = Math.hypot(dx, dy);
      let ang = (Math.atan2(dy, dx) * 180) / Math.PI;
      const mid = (a0 + a1) / 2;
      while (ang - mid > 180) ang -= 360;
      while (ang - mid < -180) ang += 360;
      const t = (ang - a0) / span;
      if (t < 0 || t > 1) continue;
      const th = 0.6 + 3.6 * t * t;
      if (d > r + 0.6 || d < r - th) continue;
      cv.set(x, y, cols[t > 0.72 ? 0 : t > 0.4 ? 1 : 2]!);
    }
}

/** The windup glint: a small star in the glint colour with a violet-white rim. */
function glintAt(cv: Canvas, gx: number, gy: number): void {
  const X = Math.floor(gx);
  const Y = Math.floor(gy);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) {
    const far = Math.abs(dx) + Math.abs(dy) === 2;
    if (far && cv.get(X + dx, Y + dy) !== 0) continue;
    cv.set(X + dx, Y + dy, far ? F2 : GL);
  }
}

/** The dash: speed lines trailing behind the body (bone near her, violet farther back). */
function streaks(cv: Canvas, R: Rig): void {
  const p = R.p;
  const y0 = Math.round(R.pelvis[1]) - 12;
  for (let i = 0; i < 6; i++) {
    const y = y0 + i * 3 + (i > 2 ? 1 : 0);
    let back = -1;
    for (let x = 0; x < W; x++)
      if (cv.get(x, y) !== 0) {
        back = x;
        break;
      }
    if (back < 0) continue;
    const L = Math.round((8 + 16 * hash(i, Math.round(p.phase * 4))) * p.streak);
    const gap = 1 + Math.round(hash(i, 9) * 3);
    for (let k = 0; k < L; k++) {
      const x = back - gap - k;
      if (x < 2) break;
      if (cv.get(x, y) !== 0) continue;
      cv.set(x, y, k < L * 0.35 ? B1 : k < L * 0.7 ? F0 : S0);
    }
  }
}

/** Sparks where the fan left the hand: three short rays flung forward. */
function burstAt(cv: Canvas, h: Pt, k: number): void {
  const [x, y] = [Math.round(h[0]), Math.round(h[1])];
  const L = Math.round(2 + k * 3);
  for (const [dx, dy, n] of [[1, 0, L + 1], [1, -1, L], [1, 1, L - 1]] as const)
    for (let i = 3; i <= 2 + n; i++) if (cv.get(x + dx * i, y + dy * i) === 0) cv.set(x + dx * i, y + dy * i, i <= 3 ? F2 : F1);
}

/** A soft puff of smoke (only on empty pixels). */
function puff(cv: Canvas, px: number, py: number, r: number, c: number): void {
  for (let y = Math.floor(py - r); y <= py + r; y++)
    for (let x = Math.floor(px - r); x <= px + r; x++) if (Math.hypot(x + 0.5 - px, y + 0.5 - py) < r && cv.get(x, y) === 0) cv.set(x, y, c);
}

/** The last breath of smoke: a few thin wisps and a mask fleck where she was (the vanish's held frame). */
function wisps(cv: Canvas, top: number): void {
  for (const [x, y, c] of [[44, top + 6, S0], [45, top + 5, S0], [52, top + 2, S0], [53, top + 1, S0], [49, top + 12, S0], [50, top + 9, B1]] as const) cv.set(x, y, c);
}

/**
 * Melting into candle smoke. `up`: from the hem up (the vanish; the appear is its reverse); else from the hood down
 * (death). The melting edge turns to smoke, puffs rise off it and thin; gone, a few wisps remain.
 */
function melt(cv: Canvas, fade: number, up: boolean, seed: number): void {
  const src = cv.px.slice();
  let top = H;
  for (let i = 0; i < src.length; i++) if (src[i]) top = Math.min(top, Math.floor(i / W));
  if (top >= H) return;
  const span = Math.max(10, GROUND - top);
  const key = (x: number, y: number): number => {
    const h = up ? (GROUND - 1 - y) / span : (y - top) / span;
    return 0.88 * clamp01(h) + 0.12 * hash(x >> 1, (y >> 1) + seed);
  };
  const f = fade * 1.04 - 0.02;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!src[y * W + x]) continue;
      const k = key(x, y);
      if (k < f) cv.set(x, y, 0);
      else if (k < f + 0.05) cv.set(x, y, B0);
      else if (k < f + 0.08) cv.set(x, y, S0);
    }
  if (fade >= 0.995) {
    if (up) wisps(cv, top);
    return;
  }
  // Smoke rising off the melting edge.
  const lineY = up ? GROUND - 1 - ((f - 0.06) / 0.88) * span : top + ((f - 0.06) / 0.88) * span;
  const n = Math.round(3 + 6 * Math.sin(Math.PI * Math.min(1, fade)));
  for (let i = 0; i < n; i++) {
    const life = (fade * 1.4 + hash(i, 3 + seed) * 0.7) % 1;
    const px = CX + (hash(i, 1 + seed) - 0.5) * 22 + Math.sin(i * 2.3 + fade * 7) * 2.5;
    const py = Math.min(GROUND - 3, lineY) - 2 - life * 12 - hash(i, 2) * 6;
    const r = (1 - life) * (1.3 + hash(i, 4) * 1.6) * Math.min(1, (1 - fade) * 3 + 0.25);
    if (r < 0.55) continue;
    puff(cv, px, py, r, life > 0.55 ? S0 : B0);
  }
}

// ---- Death's leavings.

/** The porcelain mask, falling (5×6) and fallen (7×5): `c d e` bone, `r` a dead slit, `t` the tear, `1` the crack. */
const DROPPING = ['.dee.', 'deeee', 'r1err', 'de1et', '.dd1.', '..d..'];
const FALLEN = ['..deee.', '.der1er', 'ddee1et', '.cdd1d.', '..cc...'];
function stampKey(cv: Canvas, x: number, y: number, rows: readonly string[], key: Readonly<Record<string, number>>): void {
  rows.forEach((row, j) => [...row].forEach((ch, i) => ch !== '.' && cv.set(Math.round(x) + i, Math.round(y) + j, key[ch]!)));
}

/** Small things (the fallen mask, the scattered masks) get their own ink outline. */
function inked(cv: Canvas, paint: (c: Canvas) => void): void {
  const t = new Canvas(W, H);
  paint(t);
  t.outline(O);
  cv.over(t);
}

function leavings(cv: Canvas, R: Rig, seats: readonly Pt[]): void {
  const p = R.p;
  if (p.fall > 0) {
    // It tips off the face and drops in front of her, the slits still lit as it goes.
    const t = clamp01(p.fall);
    const key = { c: B0, d: B1, e: B2, r: t < 1 ? R1 : R0, t: t < 1 ? R1 : R0, '1': O };
    const [sx, sy] = R.toH(0, -2.4);
    const x = lerp(sx, 60, Math.sqrt(t));
    const y = lerp(sy, GROUND - 6, t * t);
    inked(cv, (c) => (t < 1 ? stampKey(c, x, y, DROPPING, key) : stampKey(c, 57, GROUND - 5, FALLEN, key)));
  }
  if (p.scatter > 0) {
    const lands = [-16, -8, 12, 20, -1];
    seats.forEach((s, i) => {
      const t = clamp01(p.scatter * (1.15 - 0.08 * (i % 3)));
      // One crumbles to smoke on the way; the rest come to rest on the ground.
      if (i === 1 && t > 0.7) return;
      const ly = GROUND - 4;
      const x = Math.round(lerp(s[0], CX + lands[i]!, t));
      const y = Math.round(lerp(s[1], ly, t) - 4 * 7 * t * (1 - t));
      inked(cv, (c) => miniMask(c, x, Math.min(ly, y), i % 2 === 1, 0, t >= 1 && i % 2 === 0));
    });
  }
}

// ---- The pose.

/** Paints one pose. */
export function paintPose(p: CPose): Canvas {
  const cv = new Canvas(W, H);
  const R = rig(p);
  const { toB, inB } = R;
  const seats = seatsOf(R);
  const masksOn = p.scatter <= 0;

  // ---- The far leg, the far arm and its dagger (behind).
  drawLeg(cv, R.leg.f, R.foot.f, clothFar);
  drawArm(cv, R.arm.f, clothFar, () => B0, R0);
  if (!p.bareF) {
    dagger(cv, R.grip.f);
    fist(cv, R.arm.f, () => B0);
  }

  // ---- The coat: from the waist, its front edge down to the near knee (the slit), the tails flowing behind.
  {
    const wf = toB(3.0, -4.4);
    const wb = toB(-3.6, -4.2);
    const kn = R.leg.n.j;
    // Flared (the roar, the hop), the cloth billows up and shortens.
    const k = 1 - 0.22 * p.flare;
    const back = chain(p, ...toB(-4.2, -0.8), 5, 4.6 * k, { stiff: 0.55, droop: -10, offset: 0.4 });
    const mid = chain(p, ...toB(-1.2, 0.2), 4, 4.8 * k, { stiff: 0.6, droop: -4, offset: 1.3 });
    const end = back[back.length - 1]!;
    const mEnd = mid[mid.length - 1]!;
    const slit: Pt = [kn[0] + 1.6, kn[1] + 2.0];
    const lowY = Math.min(GROUND - 3, Math.max(slit[1], end[1]) + 3);
    const hem: Pt[] = [[slit[0] - 1.4, slit[1] + (lowY - slit[1]) * 0.6], [mEnd[0], Math.min(GROUND - 3, mEnd[1] + 1)], [(mEnd[0] + end[0]) / 2, Math.min(GROUND - 3, (mEnd[1] + end[1]) / 2 - 1.5)], [end[0] + 1, end[1]]];
    const shape = sdf.above(sdf.poly([wf, slit, ...hem, ...[...back].reverse(), wb] as [number, number][]), GROUND - 2.5);
    const id = cv.part(shape, cloth, { depth: 2.6, contour: O });
    // The crimson hem: the coat's bottom edge.
    const own = cv.own.slice();
    for (let y = 1; y < H - 1; y++)
      for (let x = 0; x < W; x++) if (own[y * W + x] === id && own[(y + 1) * W + x] !== id && cv.get(x, y + 1) === 0) cv.set(x, y, x > slit[0] - 6 ? R1 : R0);
  }
  drawLeg(cv, R.leg.n, R.foot.n, cloth);

  // ---- The torso, the crimson sash and its streaming end.
  cv.part(inB(sdf.smooth(1.4, sdf.ellipse(0.5, -10.2, 3.5, 4.2), sdf.ellipse(0.2, -5.6, 2.7, 2.4), sdf.ellipse(-0.2, -1.6, 3.8, 2.3))), cloth, { depth: 2.6, contour: O });
  cv.part(inB(sdf.box(0.1, -4.6, 3.2, 0.8, 0, 0.3)), (l: Lit) => (l.light > 0.45 ? R1 : R0), { depth: 1 });
  {
    const tail = chain({ ...p, flare: p.flare * 0.3 }, ...toB(-3.2, -4.4), 3, 3.2, { stiff: 0.2, droop: -30, offset: 2.1 });
    cv.part(sdf.union(...tail.slice(1).map((q, i) => sdf.capsule(tail[i]![0], tail[i]![1], q[0], q[1], 0.75, 0.6))), () => R0, { depth: 1, contour: O });
  }

  // ---- The mantle (its base, the masks behind the head), the head, the masks in front.
  cv.part(inB(sdf.smooth(1, sdf.ellipse(0.2, -12.2, 5.4, 3.1), sdf.ellipse(-2.4, -14.4, 3, 2.4))), cloth, { depth: 2, contour: O });
  if (masksOn) seats.slice(0, FRONT).forEach((s, i) => miniMask(cv, s[0], s[1], i % 2 === 0, p.bleed));
  drawHead(cv, R);
  if (masksOn) seats.slice(FRONT).forEach((s, i) => miniMask(cv, s[0], s[1], i % 2 === 1, p.bleed));

  // ---- The near arm, its dagger or the fan.
  drawArm(cv, R.arm.n, cloth, handSh, R1);
  if (!p.bare) {
    dagger(cv, R.grip.n);
    fist(cv, R.arm.n, handSh);
  }

  cv.tidy({ spurs: false });
  faceMarks(cv, R);
  if (p.fan > 0) drawFan(cv, R);
  edgeLight(cv);
  cv.outline(O);

  // ---- Effects.
  const tipR = (g: Grip, sh: Pt): number => Math.hypot(g.h[0] + g.d[0] * LEN - sh[0], g.h[1] + g.d[1] * LEN - sh[1]);
  if (p.smear.length >= 2) smear(cv, R.arm.n.a, tipR(R.grip.n, R.arm.n.a), p.smear[0]!, p.smear[1]!, p.smear[2] ?? 1);
  if (p.fsmear.length >= 2) smear(cv, R.arm.f.a, tipR(R.grip.f, R.arm.f.a), p.fsmear[0]!, p.fsmear[1]!, p.fsmear[2] ?? 1);
  if (p.streak > 0) streaks(cv, R);
  if (p.burst > 0) burstAt(cv, R.arm.n.e, p.burst);
  if (p.glint === 'n' || p.glint === 'f') {
    const g = p.glint === 'n' ? R.grip.n : R.grip.f;
    const [gx, gy] = R.along(g, LEN - 1, -0.8);
    glintAt(cv, gx, gy);
  } else if (p.glint === 'fan' && p.fan > 0) glintAt(cv, ...fanOf(R).mid);
  if (p.fade > 0) melt(cv, p.fade, true, 0);
  if (p.collapse > 0) melt(cv, p.collapse, false, 5);
  leavings(cv, R, seats);
  return cv;
}

/** One frame as base-36 rows. */
export function encode(c: Canvas): string[] {
  return c.rows();
}
