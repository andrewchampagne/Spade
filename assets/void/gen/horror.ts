/**
 * The Void Horror, the thing that stands too still at the edge of the Ink Shore (VOID stream): chamber 3's boss, built
 * in a King's format (a heavy brute, an armoured front, a slam that sends shockwaves, a low sweep and a decree: his
 * Gaze; `src/content/void/horror.ts`, `HORROR_ANIMS`). A code-painted sheet (no source PNG), after the Cultist's
 * (`cultist.ts`): one `paintPose` draws a pose from parameters with the animation kit (signed-distance parts shaded by
 * one light, internal contours, the 1-px outline), and the clips are lists of poses (`grids/void-horror.grid.ts`).
 * Deterministic: no randomness but `hash`.
 *
 * The look (the user, 2026-12-12: "more detailed and more traditional humanoid horror ... mostly blackish purple, with
 * simple colors"): a tall, gaunt, hunched man-shape of ink. An elongated, cracked skull of a head thrust forward on a
 * thin neck, its face a sunken, featureless hollow with one narrow vertical slit of violet light: the eye, half-lidded.
 * In the Gaze the face splits open on one great white-violet eye. A thin torso with its ribs showing, a ridge of
 * vertebrae along the hunched spine, spindly, slightly digitigrade legs, and arms far too long: sinewy, a bony spur at
 * each elbow, a ridge of bone down each forearm, ending in hooked claws. Lank strands of hair hang from the skull,
 * tatters of a shroud from the shoulders and the waist; ink drips from the claws and the hems into a pool at his feet.
 * At rest his forearms are raised before his chest like a mantis's (the guard: hits from the front ring off).
 *
 * Colours: the void ramp (the body: mostly its first four), void-fire for the eye's glow and the smears, the glint and
 * white for the eye's core and the windup glints, bone's darkest tone on the claw tips and teeth. The light is above
 * and in front; violet rim light on the edges that face it, a selective ink outline elsewhere.
 *
 * The rig is built around the eye: `EYE` plus the pose's (ex, ey) is the eye's centre, the head turns about it (tilt),
 * and the shoulders hang off it; the pelvis stands on the legs (column 96 + bx). 192×128 frames, facing right, the
 * feet and the ink pool on the bottom row (y 127), the anchor bottom-centre (96, 128).
 */
import { UNIVERSAL, VOID } from '../../../src/content/palettes.ts';
import { Canvas, ik, linePoints, rad, sdf, type Lit, type Sdf } from '../../core/animkit.ts';

const V = VOID.ramps;

/** Index 0 transparent; 1–6 the void ramp (1 the ink), 7–9 void-fire, 10 the glint, 11 white, 12 bone's darkest. */
export const HORROR_PALETTE: readonly string[] = ['#000000', ...V['void']!, ...V['voidFire']!, UNIVERSAL.ramps['glint']![0]!, UNIVERSAL.ramps['flash']![0]!, V['bone']![0]!];

export const W = 192;
export const H = 128;
/** The floor line: the feet's bottom pixel row is `GROUND - 1`. */
export const GROUND = 128;
export const CX = 96;
/** The eye's centre pixel at rest (frame px): +6, −84 from the anchor; the Gaze's beam leaves from here. */
export const EYE = [102, 44] as const;
const TAU = Math.PI * 2;

const INK = 1;
const V1 = 2;
const V2 = 3;
const V3 = 4;
const V4 = 5;
const V5 = 6;
const F0 = 7;
const F1 = 8;
const F2 = 9;
const GL = 10;
const WH = 11;
const BN = 12;

/** The body's colours: what the edge light catches. */
const BODY = new Set([INK, V1, V2, V3]);

/** The parts painted so far that catch the edge light (their ids), and those that may flare hottest; reset per pose. */
let RIM = new Set<number>();
let HOT = new Set<number>();
const lit = (id: number, hot = false): number => {
  RIM.add(id);
  if (hot) HOT.add(id);
  return id;
};

export type Pt = readonly [number, number];

export type HPose = {
  /** The pelvis's sway (px). */
  bx: number;
  /** The pelvis from rest [dx, dy] (+ dy: crouched). */
  hip: readonly number[];
  /** The shoulders from where the head puts them [dx, dy]. */
  sh: readonly number[];
  /** The back's hunch (1 rest, < 1 straighter, > 1 bowed). */
  hunch: number;
  /** The eye from `EYE` (px); the head and the shoulders follow it. */
  ex: number;
  ey: number;
  /** The head's turn about the eye (degrees; + nods the chin down, − throws the head back). */
  tilt: number;
  /** The eye: 0 shut, 0.4 the resting slit, 1 the face split wide open on it. */
  lid: number;
  /** The eye's light: 0 dark, 1 lit, 2 white-hot. */
  glow: number;
  /** The maw splitting the lower face (0 shut, 1 gaping: the roar). */
  jaw: number;
  /**
   * The near and far arms: [the upper arm's heading, the forearm's, the hand's (screen degrees: 0 forward, 90 up,
   * −90 down), the fingers' curl (−1..1, + hooks them clockwise), their spread (0–1)]. Nothing goes through the floor.
   */
  an: readonly number[];
  af: readonly number[];
  /** The near arm's stretch in a strike (1 rest). */
  reach: number;
  /** The near and far feet: [the ball's x from column 96, lift px]. */
  fn: readonly number[];
  ff: readonly number[];
  /** Sway phase (turns): the hair and the tatters stirring, the drips running. */
  phase: number;
  /** The hair and tatters flung up and back (0 hanging, 1 flared). */
  flare: number;
  /** The hair and tatters swept back (+) or forward (−). */
  wind: number;
  /** A smear swept by the near claws about the near shoulder: [from°, to°, squash, radius, the centre's drop px]; [] = none. */
  smear: readonly number[];
  /** The slam's ink splash where the near claws strike the floor: 0 none, 0–1 its spread. */
  splash: number;
  /** The roar's ink spatter flung out (0–1). */
  spatter: number;
  /** The windup glint: on the near claws ('n'), the far ones ('f') or the eye ('eye'). */
  glint: string;
  /** Death: everything melting into the pool (0 standing → 1 a puddle). */
  melt: number;
  /** Death: the skull cracking open (0 its old cracks, 1 cracked through, 2 split). */
  crack: number;
  /** The pool's spread (1 rest). */
  pool: number;
  /** How hard the ink drips (0–1+). */
  drip: number;
};

export const BASE: HPose = {
  bx: 0, hip: [0, 0], sh: [0, 0], hunch: 1, ex: 0, ey: 0, tilt: 0, lid: 0.4, glow: 1, jaw: 0,
  an: [-76, 72, -52, 0.45, 0.25], af: [-62, 80, -40, 0.5, 0.2], reach: 1,
  fn: [7, 0], ff: [-9, 0],
  phase: 0, flare: 0, wind: 0, smear: [], splash: 0, spatter: 0, glint: '', melt: 0, crack: 0, pool: 1, drip: 0.5,
};

// ---- The skeleton (frame px at rest).
const PELVIS: Pt = [92, 85];
const SHN: Pt = [96, 63];
const SHF: Pt = [86, 60];
const UPPER = 29;
const FORE = 31;
const PALM = 7;
const FINGER = [6.5, 5.5, 4.5] as const;
const THIGH = 19;
const SHIN = 17;
const META = 11;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
const frac = (t: number): number => t - Math.floor(t);
const mixPt = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const add = (a: Pt, dx: number, dy: number): Pt => [a[0] + dx, a[1] + dy];
/** A unit vector at a screen heading (° 0 forward, 90 up). */
const dirv = (deg: number): Pt => [Math.cos(rad(deg)), -Math.sin(rad(deg))];
const rot = (x: number, y: number, a: number): [number, number] => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
};

/** A cheap hash in [0, 1). */
export const hash = (x: number, y: number): number => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** A shape culled to a box (the canvas evaluates every pixel; this keeps it cheap). */
function bounded(s: Sdf, x0: number, y0: number, x1: number, y1: number): Sdf {
  return (x, y) => (x < x0 || x > x1 || y < y0 || y > y1 ? 4 : s(x, y));
}

/** A polyline of tapered capsules (a limb, a strand), culled to its box. */
function chainSdf(pts: readonly Pt[], rs: readonly number[]): Sdf {
  const caps: Sdf[] = [];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    caps.push(sdf.capsule(a[0], a[1], b[0], b[1], rs[i - 1]!, rs[i]!));
  }
  pts.forEach((p, i) => {
    const r = rs[i]! + 2;
    x0 = Math.min(x0, p[0] - r);
    y0 = Math.min(y0, p[1] - r);
    x1 = Math.max(x1, p[0] + r);
    y1 = Math.max(y1, p[1] + r);
  });
  return bounded(caps.length === 1 ? caps[0]! : sdf.union(...caps), x0, y0, x1, y1);
}

/** Radii tapering from r0 to r1 along n + 1 points. */
const taper = (n: number, r0: number, r1: number, k = 1): number[] => Array.from({ length: n + 1 }, (_, i) => lerp(r0, r1, Math.pow(i / n, k)));

/**
 * A hanging strand (hair, a tatter): from `root` heading `deg0`, bending toward straight down along its length (swept
 * back by the wind, flung up and back by the flare), swaying with the phase. Never below the floor.
 */
function hang(p: HPose, root: Pt, deg0: number, len: number, n: number, seed: number, amp = 1): Pt[] {
  const pts: Pt[] = [root];
  let [x, y] = root;
  const ds = len / n;
  const target = -90 - 38 * p.wind - 115 * p.flare;
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / n;
    const g = 1 - (1 - t) ** 2;
    const wave = Math.sin(TAU * (p.phase + seed * 0.37) + i * 0.8) * (6 + 12 * p.flare) * t * amp;
    const ang = lerp(deg0, target, g) + wave;
    x += Math.cos(rad(ang)) * ds;
    y -= Math.sin(rad(ang)) * ds;
    if (y > GROUND - 1.5) y = GROUND - 1.5;
    pts.push([x, y]);
  }
  return pts;
}

/** A Catmull-Rom curve through the points, `k` samples per span. */
function spline(ps: readonly Pt[], k: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < ps.length - 1; i++) {
    const p0 = ps[Math.max(0, i - 1)]!;
    const p1 = ps[i]!;
    const p2 = ps[i + 1]!;
    const p3 = ps[Math.min(ps.length - 1, i + 2)]!;
    for (let j = 0; j < k; j++) {
      const t = j / k;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(ps[ps.length - 1]!);
  return out;
}

// ---- The rig ----------------------------------------------------------------------------------------------------------

export interface Arm {
  s: Pt;
  el: Pt;
  w: Pt;
  /** The knuckles. */
  kn: Pt;
  fingers: Pt[][];
  thumb: Pt[];
  /** The forearm's outer side (unit): where its ridge of bone runs. */
  out: Pt;
}

export interface Leg {
  hip: Pt;
  knee: Pt;
  hock: Pt;
  ball: Pt;
  toes: Pt[][];
}

export interface Rig {
  p: HPose;
  /** The eye's centre (continuous px: the centre pixel + 0.5). */
  e: Pt;
  /** Head space (u forward, v down, origin the eye) → frame px, and a shape in head space → frame space. */
  toH(u: number, v: number): Pt;
  inH(s: Sdf): Sdf;
  pelvis: Pt;
  shN: Pt;
  shF: Pt;
  /** The spine's back line: skull base → neck → hump → lower back → sacrum, and its thickness. */
  back: Pt[];
  backR: number[];
  /** The rib cage: centre and turn. */
  rc: Pt;
  rcRot: number;
  arm: { n: Arm; f: Arm };
  leg: { n: Leg; f: Leg };
  /** Every shape goes through this (death's melt). */
  warp(s: Sdf): Sdf;
  /** A point through the same melt (for pixel work). */
  fwd(x: number, y: number): [number, number];
}

/** The eye's centre pixel for a pose (frame px). */
export function eyeAt(p: HPose): [number, number] {
  return [Math.round(EYE[0] + p.ex), Math.round(EYE[1] + p.ey)];
}

/** Keeps a point of radius r above the floor. */
const floor = (q: Pt, r: number): Pt => [q[0], Math.min(q[1], GROUND - r)];

function armOf(s: Pt, a: readonly number[], stretch: number): Arm {
  const ua = dirv(a[0] ?? -90);
  const fa = dirv(a[1] ?? 90);
  const el = floor([s[0] + ua[0] * UPPER * stretch, s[1] + ua[1] * UPPER * stretch], 2.6);
  const w = floor([el[0] + fa[0] * FORE * stretch, el[1] + fa[1] * FORE * stretch], 1.8);
  const hd = a[2] ?? 0;
  const curl = a[3] ?? 0;
  const spread = a[4] ?? 0;
  const d = dirv(hd);
  const n: Pt = [-d[1], d[0]];
  const kn = floor([w[0] + d[0] * PALM * stretch, w[1] + d[1] * PALM * stretch], 2.2);
  const fingers = [-1, 0, 1].map((i) => {
    let x = kn[0] + n[0] * i * 1.6;
    let y = kn[1] + n[1] * i * 1.6;
    const pts: Pt[] = [[x, y]];
    let ang = hd - i * (9 + 20 * spread);
    const fl = [0.9, 1, 0.86][i + 1]! * stretch;
    FINGER.forEach((L, j) => {
      ang -= curl * [20, 30, 44][j]!;
      const v = dirv(ang);
      x += v[0] * L * fl;
      y = Math.min(y + v[1] * L * fl, GROUND - 1);
      pts.push([x, y]);
    });
    return pts;
  });
  // The thumb: from the palm's root on the upper side, short and hooked.
  const tb: Pt = [lerp(w[0], kn[0], 0.35) - n[0] * 1.8, lerp(w[1], kn[1], 0.35) - n[1] * 1.8];
  let ta = hd + 38 + 20 * spread;
  const thumb: Pt[] = [tb];
  let tp = tb;
  [4.2, 3.6].forEach((L, j) => {
    ta -= curl * [26, 48][j]!;
    const v = dirv(ta);
    tp = [tp[0] + v[0] * L, tp[1] + v[1] * L];
    thumb.push(tp);
  });
  const fx = w[0] - el[0];
  const fy = w[1] - el[1];
  const fl = Math.hypot(fx, fy) || 1;
  let out: Pt = [-fy / fl, fx / fl];
  if ((s[0] - el[0]) * out[0] + (s[1] - el[1]) * out[1] > 0) out = [-out[0], -out[1]];
  return { s, el, w, kn, fingers, thumb, out };
}

function legOf(hip: Pt, f: readonly number[]): Leg {
  const lift = f[1] ?? 0;
  const ball: Pt = [CX + (f[0] ?? 0), GROUND - 1.6 - lift];
  const ma = rad(16 + Math.min(lift, 10) * 2.5);
  const want: Pt = [ball[0] - Math.sin(ma) * META, ball[1] - Math.cos(ma) * META];
  const k = ik(hip[0], hip[1], want[0], want[1], THIGH, SHIN, -1);
  const hock: Pt = [k.ex, k.ey];
  const b: Pt = [ball[0] + hock[0] - want[0], ball[1] + hock[1] - want[1]];
  const planted = lift < 0.6 && b[1] > GROUND - 2.5;
  const toes: Pt[][] = planted
    ? [
        [b, [b[0] + 3.5, GROUND - 1.3], [b[0] + 7.5, GROUND - 1.2]],
        [b, [b[0] + 3, GROUND - 1.6], [b[0] + 5.5, GROUND - 1.1]],
        [b, [b[0] - 3.2, GROUND - 1.3]],
      ]
    : [
        [b, add(b, 2.6, 2.4), add(b, 3.4, 5.6)],
        [b, add(b, 1.4, 2.8), add(b, 1.2, 5.4)],
        [b, add(b, -2.6, 1.6)],
      ];
  return { hip, knee: [k.jx, k.jy], hock, ball: b, toes };
}

export function rig(p: HPose): Rig {
  const e: Pt = [EYE[0] + 0.5 + p.ex, EYE[1] + 0.5 + p.ey];
  const ta = rad(p.tilt);
  const toH = (u: number, v: number): Pt => {
    const [x, y] = rot(u, v, ta);
    return [e[0] + x, e[1] + y];
  };
  const inH = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = rot(x - e[0], y - e[1], -ta);
    return s(u, v);
  };
  const pelvis: Pt = [PELVIS[0] + p.bx + (p.hip[0] ?? 0), PELVIS[1] + (p.hip[1] ?? 0)];
  const sdx = p.ex * 0.8 + (p.sh[0] ?? 0);
  const sdy = p.ey * 0.8 + (p.sh[1] ?? 0);
  const shN = add(SHN, sdx, sdy);
  const shF = add(SHF, sdx, sdy);

  // The back line: from the skull's base back along the neck to the top of the hump, over it, down to the sacrum.
  const K = toH(-9, 7.5);
  const C7 = add(mixPt(shN, shF, 0.5), -7, -5);
  const Lb = add(pelvis, -6, -8);
  const Sc = add(pelvis, -3, 0);
  const vx = Lb[0] - C7[0];
  const vy = Lb[1] - C7[1];
  const vl = Math.hypot(vx, vy) || 1;
  const nb: Pt = vy / vl > 0 ? [-vy / vl, vx / vl] : [vy / vl, -vx / vl];
  const A = add(mixPt(C7, Lb, 0.34), nb[0] * 8 * p.hunch, nb[1] * 8 * p.hunch);
  const back = spline([K, C7, A, Lb, Sc], 5);
  const rk = [2.4, 4.2, 5, 3.8, 4.2];
  const backR = back.map((_, i) => {
    const f = i / 5;
    const j = Math.min(3, Math.floor(f));
    return lerp(rk[j]!, rk[j + 1]!, f - j);
  });
  const mid = mixPt(shN, shF, 0.5);
  const rcRot = Math.atan2(mid[0] - pelvis[0], pelvis[1] - mid[1]) * 0.6;
  const rc = add(mid, 0.5, 9.5);

  const stretch = p.reach;
  const arm = { n: armOf(shN, p.an, stretch), f: armOf(shF, p.af, 1) };
  const leg = { n: legOf(add(pelvis, 2.5, 1.5), p.fn), f: legOf(add(pelvis, -2.5, -0.5), p.ff) };

  const b0 = CX + p.bx;
  const m = clamp01(p.melt);
  const q = 1 - 0.9 * m;
  const wd = 1 + 0.3 * m;
  const warp = (s: Sdf): Sdf => (m <= 0 ? s : (x, y) => s(b0 + (x - b0) / wd, GROUND - (GROUND - y) / q) * q);
  const fwd = (x: number, y: number): [number, number] => [b0 + (x - b0) * wd, GROUND - (GROUND - y) * q];
  return { p, e, toH, inH, pelvis, shN, shF, back, backR, rc, rcRot, arm, leg, warp, fwd };
}

// ---- Shading --------------------------------------------------------------------------------------------------------

/** The body: ink in the folds, the deep violets on the planes that face the light. */
const bodySh = (l: Lit): number => (l.light > 0.82 ? V3 : l.light > 0.52 ? V2 : l.light > 0.2 ? V1 : INK);
/** Far limbs: a step darker. */
const farSh = (l: Lit): number => (l.light > 0.7 ? V2 : l.light > 0.34 ? V1 : INK);
/** The skull: a step brighter than the body (the focal point), its lit edge catching violet. */
const skullSh = (l: Lit): number => (l.rim > 0.62 && l.d > -1.1 ? V4 : l.light > 0.74 ? V3 : l.light > 0.4 ? V2 : l.light > 0.14 ? V1 : INK);
/** Near limbs: their edge toward the light catches a dim rim. */
const limbSh = (l: Lit): number => (l.rim > 0.7 && l.d > -1.05 ? V3 : bodySh(l));
/** The near forearm and its ridge (the armoured front): a step brighter, its edge toward the light violet. */
const guardSh = (l: Lit): number => (l.rim > 0.66 && l.d > -1.1 ? V4 : l.light > 0.72 ? V3 : l.light > 0.36 ? V2 : l.light > 0.12 ? V1 : INK);
/** Strands of hair and tatters: flat ink, a dim violet where they face the light. */
const strandSh = (l: Lit): number => (l.light > 0.62 ? V1 : INK);

// ---- Parts ----------------------------------------------------------------------------------------------------------

/** The torso: the neck, the hunched back, the rib cage, the sunken waist, the pelvis, the shoulders. */
function torsoSdf(R: Rig): Sdf {
  const { back, backR, rc, rcRot, pelvis, shN, shF } = R;
  const parts: Sdf[] = [chainSdf(back, backR)];
  parts.push(sdf.ellipse(rc[0], rc[1], 8.2, 11, rcRot));
  parts.push(sdf.capsule(rc[0] - 1.5, rc[1] + 8, pelvis[0] - 0.5, pelvis[1] - 2, 4.2, 4.6));
  parts.push(sdf.ellipse(pelvis[0], pelvis[1], 6.6, 4.6, -0.15));
  parts.push(sdf.circle(shN[0], shN[1], 3.9));
  parts.push(sdf.circle(shF[0], shF[1], 3.4));
  // The throat: a cord from under the skull to the collarbone.
  const K = R.toH(-4, 9);
  parts.push(sdf.capsule(K[0], K[1], shN[0] - 1, shN[1] - 2, 1.8, 2.6));
  const x0 = Math.min(...back.map((b) => b[0])) - 8;
  return bounded(sdf.smooth(3, ...parts), x0, Math.min(K[1], back[1]![1]) - 8, Math.max(rc[0] + 12, shN[0] + 6), pelvis[1] + 7);
}

function torso(cv: Canvas, R: Rig): void {
  lit(cv.part(R.warp(torsoSdf(R)), bodySh, { depth: 5 }));
  if (R.p.melt > 0.6) return;
  ribs(cv, R);
  // The vertebrae: a ridge of nubs along the back line, the one at the base of the neck the biggest.
  const { back, backR } = R;
  for (let i = 2; i < back.length - 3; i += 2) {
    const a = back[i - 1]!;
    const b = back[i + 1]!;
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const tl = Math.hypot(tx, ty) || 1;
    let nx = ty / tl;
    let ny = -tx / tl;
    if (nx > 0.2 || (Math.abs(nx) <= 0.2 && ny > 0)) {
      nx = -nx;
      ny = -ny;
    }
    const c = back[i]!;
    const r = backR[i]!;
    const big = i === 6 ? 0.5 : 0;
    const s = sdf.circle(c[0] + nx * (r + 0.3), c[1] + ny * (r + 0.3), 1.8 + big);
    lit(cv.part(R.warp(bounded(s, c[0] - 9, c[1] - 9, c[0] + 9, c[1] + 9)), bodySh, { depth: 1.4, contour: INK }));
  }
  // The hip bone's crest.
  const hb = add(R.pelvis, 4.6, -2.6);
  cv.part(R.warp(bounded(sdf.ellipse(hb[0], hb[1], 2.6, 1.8, -0.5), hb[0] - 5, hb[1] - 5, hb[0] + 5, hb[1] + 5)), bodySh, { depth: 1.2, contour: INK });
  // The shoulder blade on the hump: a bony plate.
  const sb = add(mixPt(R.back[5]!, R.back[10]!, 0.5), 3.5, 1);
  cv.part(R.warp(bounded(sdf.ellipse(sb[0], sb[1], 5.2, 3.4, 0.9), sb[0] - 8, sb[1] - 8, sb[0] + 8, sb[1] + 8)), bodySh, { depth: 2, contour: INK, onPaint: true });
}

/** The ribs: curved bars across the cage (lit tops in the violets, ink between), fading toward the spine. */
function ribs(cv: Canvas, R: Rig): void {
  const { rc, rcRot } = R;
  const c = Math.cos(rcRot);
  const s = Math.sin(rcRot);
  for (let y = Math.floor(rc[1] - 12); y <= rc[1] + 12; y++)
    for (let x = Math.floor(rc[0] - 10); x <= rc[0] + 10; x++) {
      const [wx, wy] = R.fwd(x + 0.5, y + 0.5);
      const X = Math.floor(wx);
      const Y = Math.floor(wy);
      if (!BODY.has(cv.get(X, Y))) continue;
      const dx = x + 0.5 - rc[0];
      const dy = y + 0.5 - rc[1];
      const u = (dx * c + dy * s) / 8.2;
      const v = (-dx * s + dy * c) / 11;
      if (u * u + v * v > 0.8 || u < -0.45 || v < -0.72 || v > 0.62) continue;
      // Each rib runs forward and down from the spine, bowing as it wraps the cage.
      const lv = -dx * s + dy * c - 0.42 * (dx * c + dy * s) - 0.05 * (dx * c + dy * s + 8) ** 2 * 0.25;
      const k = frac((lv + 40) / 3.6);
      const front = u > 0.35;
      if (k < 0.28) cv.set(X, Y, INK);
      else if (k < 0.56) cv.set(X, Y, front && u * u + v * v < 0.62 ? V4 : V3);
      else if (k < 0.8) cv.set(X, Y, V2);
    }
}

/** The legs: thigh, a knobbed knee, shin, the raised hock with its spur, the long foot, hooked toes. */
function leg(cv: Canvas, R: Rig, L: Leg, near: boolean): void {
  const sh = near ? limbSh : farSh;
  const { hip, knee, hock, ball } = L;
  const s = sdf.smooth(
    1.2,
    sdf.capsule(hip[0], hip[1], knee[0], knee[1], 3.6, 2.4),
    sdf.circle(knee[0], knee[1], 2.6),
    sdf.capsule(knee[0], knee[1], hock[0], hock[1], 2.2, 1.5),
    sdf.circle(hock[0], hock[1], 1.9),
    sdf.capsule(hock[0], hock[1], ball[0], ball[1], 1.6, 1.3),
  );
  const x0 = Math.min(hip[0], knee[0], hock[0], ball[0]) - 5;
  const x1 = Math.max(hip[0], knee[0], hock[0], ball[0]) + 5;
  const id = cv.part(R.warp(bounded(s, x0, hip[1] - 5, x1, GROUND)), sh, { depth: 2.2, contour: INK });
  if (near) lit(id);
  // The hock's spur, pointing back.
  const sp = add(hock, -3.6, -1.8);
  cv.part(R.warp(bounded(sdf.capsule(hock[0], hock[1], sp[0], sp[1], 1.3, 0.4), hock[0] - 6, hock[1] - 6, hock[0] + 3, hock[1] + 3)), sh, { depth: 1, contour: INK });
  for (const t of L.toes) cv.part(R.warp(chainSdf(t, taper(t.length - 1, 1.2, 0.55))), sh, { depth: 1, contour: INK });
}

/** An arm's upper half (shoulder to elbow, with the elbow's spur). */
function upperArm(cv: Canvas, R: Rig, A: Arm, near: boolean): void {
  const sh = near ? limbSh : farSh;
  const { s, el } = A;
  const ux = el[0] - s[0];
  const uy = el[1] - s[1];
  const ul = Math.hypot(ux, uy) || 1;
  const sp = add(el, (ux / ul) * 4.8 + A.out[0] * -0.6, (uy / ul) * 4.8 + A.out[1] * -0.6);
  const shape = sdf.smooth(1, sdf.capsule(s[0], s[1], el[0], el[1], 2.9, 2.1), sdf.circle(el[0], el[1], 2.6), sdf.capsule(el[0], el[1], sp[0], sp[1], 1.7, 0.4));
  const id = cv.part(R.warp(bounded(shape, Math.min(s[0], sp[0]) - 5, Math.min(s[1], sp[1]) - 5, Math.max(s[0], sp[0]) + 5, Math.max(s[1], sp[1]) + 5)), sh, { depth: 2, contour: INK });
  if (near) lit(id);
}

/** An arm's lower half: the sinewy forearm with its ridge of bone, the long hand, the hooked claws. */
function foreArm(cv: Canvas, R: Rig, A: Arm, near: boolean): void {
  const sh = near ? limbSh : farSh;
  const { el, w, kn, out } = A;
  const m1 = mixPt(el, w, 0.3);
  const fore = sdf.smooth(1.5, sdf.capsule(el[0], el[1], m1[0], m1[1], 2.4, 2.9), sdf.capsule(m1[0], m1[1], w[0], w[1], 2.9, 1.8), sdf.capsule(w[0], w[1], kn[0], kn[1], 2.1, 2.3));
  const id = cv.part(R.warp(bounded(fore, Math.min(el[0], kn[0]) - 6, Math.min(el[1], kn[1]) - 6, Math.max(el[0], kn[0]) + 6, Math.max(el[1], kn[1]) + 6)), near ? guardSh : sh, { depth: 2.2, contour: INK });
  if (near) lit(id, true);
  // The ridge of bone down the forearm's outer edge: three spurs (the armoured front).
  for (const t of [0.22, 0.46, 0.7]) {
    const c = mixPt(el, w, t);
    const r = t < 0.3 ? 2.6 : lerp(2.9, 1.8, (t - 0.3) / 0.7);
    const b = add(c, out[0] * (r + 0.2), out[1] * (r + 0.2));
    const tip = add(b, out[0] * 1.6 + (w[0] - el[0]) * 0.05, out[1] * 1.6 + (w[1] - el[1]) * 0.05);
    const sid = cv.part(R.warp(bounded(sdf.capsule(b[0], b[1], tip[0], tip[1], 1.3, 0.45), b[0] - 5, b[1] - 5, b[0] + 5, b[1] + 5)), near ? guardSh : farSh, { depth: 1, contour: INK });
    if (near) lit(sid, true);
  }
  // The sinew: a lit cord down the forearm's lit side.
  if (near && R.p.melt < 0.3) {
    const fx = w[0] - el[0];
    const fy = w[1] - el[1];
    const fl = Math.hypot(fx, fy) || 1;
    let nx = -fy / fl;
    let ny = fx / fl;
    if (nx * 0.5 + ny * -0.72 < 0) {
      nx = -nx;
      ny = -ny;
    }
    const a = add(mixPt(el, w, 0.18), nx * 1.1, ny * 1.1);
    const b = add(mixPt(el, w, 0.8), nx * 0.6, ny * 0.6);
    linePoints(Math.floor(a[0]), Math.floor(a[1]), Math.floor(b[0]), Math.floor(b[1])).forEach(([x, y]) => {
      if (cv.get(x, y) === V1 || cv.get(x, y) === V2) cv.set(x, y, V3);
    });
  }
  // Knuckles, fingers, thumb.
  const all = [...A.fingers, A.thumb];
  all.forEach((f, i) => {
    const thumb = i === 3;
    cv.part(R.warp(chainSdf(f, thumb ? [1.3, 1, 0.5] : [1.45, 1.2, 0.95, 0.5])), sh, { depth: 1.1, contour: INK });
  });
}

/** The claw tips: bone's darkest tone, a pixel or two at each finger's end. */
function clawTips(cv: Canvas, R: Rig, A: Arm): void {
  if (R.p.melt > 0.3) return;
  for (const f of A.fingers) {
    const a = f[f.length - 2]!;
    const b = f[f.length - 1]!;
    const [x1, y1] = R.fwd(b[0], b[1]);
    const [x0, y0] = R.fwd(lerp(a[0], b[0], 0.6), lerp(a[1], b[1], 0.6));
    for (const [x, y] of linePoints(Math.floor(x0), Math.floor(y0), Math.floor(x1), Math.floor(y1))) if (cv.get(x, y) !== 0) cv.set(x, y, BN);
  }
}

// ---- The head -------------------------------------------------------------------------------------------------------

/** The skull in head space (u forward, v down, origin the eye): a long cranium leaning back, the brow, a long jaw. */
const SKULL: Sdf = sdf.smooth(
  2.4,
  sdf.ellipse(-9, -10, 7.4, 15, -0.78),
  sdf.ellipse(-6, -2, 7.6, 7),
  sdf.capsule(1.6, -4, 3, 11.5, 5.4, 2.2),
  sdf.ellipse(3, -5.6, 5.6, 2.8, 0.22),
);

/** The cracks in the skull (head space), drawn ink with a lit lip. */
const CRACKS: readonly (readonly Pt[])[] = [
  [[-13, -21], [-10, -16.5], [-12.5, -12.5], [-8.5, -8.5], [-10, -4]],
  [[-19, -13], [-15.5, -11.5], [-16, -7.5]],
  [[-5.5, -15.5], [-3.5, -12], [-5, -9]],
  [[-8.5, -8.5], [-4, -7.6]],
];
const SPLIT: readonly (readonly Pt[])[] = [
  [[-10, -4], [-7, 0.5], [-9.5, 4]],
  [[-12.5, -12.5], [-17.5, -16], [-20, -18.5]],
  [[-3.5, -12], [0.5, -10.5]],
];

function head(cv: Canvas, R: Rig): void {
  const { p, inH, toH, e } = R;
  const box = (s: Sdf, r: number): Sdf => bounded(s, e[0] - r, e[1] - r, e[0] + r, e[1] + r);
  lit(cv.part(R.warp(box(inH(SKULL), 30)), skullSh, { depth: 4, contour: INK }), true);
  if (p.melt > 0.7) return;
  const g = clamp01((p.lid - 0.4) / 0.6);
  // The sunken face: a hollow down the front of the skull, ink under the brow, a dim lit rim along the cheek.
  const hollow = sdf.ellipse(3.6 + 0.6 * g, 1.6, 3 + 2.6 * g, 7.2 + 2 * g, 0.1);
  cv.part(R.warp(box(inH(hollow), 16)), (l) => (l.ny < -0.4 && l.d > -1.8 ? INK : l.nx > 0.5 && l.d > -1.1 ? V2 : V1), { depth: 2.4, onPaint: true });
  // The seam down the face, where it splits.
  if (p.melt < 0.3) {
    const a = toH(1.2, 5);
    const b = toH(2, 11);
    cv.line(a[0] - 0.5, a[1] - 0.5, b[0] - 0.5, b[1] - 0.5, INK);
  }
  // The maw (the roar): the lower face split open, a few teeth on its edges.
  if (p.jaw > 0.05) {
    const j = p.jaw;
    const maw = sdf.ellipse(2.6, 7.2, 1.2 + 2.4 * j, 2 + 4.2 * j, 0.1);
    cv.part(R.warp(box(inH(maw), 16)), (l) => (l.d > -1 && l.nx > 0.3 ? V3 : INK), { depth: 1.5, onPaint: true });
    for (const [u, v] of [[1.4, 3.6], [3.8, 4.4], [1.2, 9], [3.6, 9.6]] as const) {
      const t = toH(u + (u < 2.5 ? -1 : 1) * 0.8 * j, v + (v < 6 ? -1 : 1) * 1.6 * j);
      if (cv.get(Math.floor(t[0]), Math.floor(t[1])) !== 0) cv.set(Math.floor(t[0]), Math.floor(t[1]), BN);
    }
  }
  // The cracks: ink with a lit lip on the side toward the light.
  const cracks = [...CRACKS, ...(p.crack >= 1 ? SPLIT.slice(0, 2) : []), ...(p.crack >= 2 ? SPLIT.slice(2) : [])];
  for (const c of cracks)
    for (let i = 1; i < c.length; i++) {
      const a = R.fwd(...toH(c[i - 1]![0], c[i - 1]![1]));
      const b = R.fwd(...toH(c[i]![0], c[i]![1]));
      linePoints(Math.floor(a[0]), Math.floor(a[1]), Math.floor(b[0]), Math.floor(b[1])).forEach(([x, y]) => {
        if (cv.get(x, y) === 0) return;
        cv.set(x, y, p.crack >= 1 && p.glow > 0.8 ? F1 : INK);
        if (cv.get(x + 1, y) !== 0 && cv.get(x + 1, y) !== INK && cv.get(x + 1, y - 1) !== 0) cv.set(x + 1, y, V3);
      });
    }
  eye(cv, R);
}

/** The eye: a narrow slit of violet light at rest; with the face split open, one great white-violet eye. */
function eye(cv: Canvas, R: Rig): void {
  const { p, e } = R;
  if (p.melt > 0.5 || p.lid <= 0.02) return;
  const g = clamp01((p.lid - 0.4) / 0.6);
  const a = 0.62 + 4.6 * g * g * (3 - 2 * g);
  const b = 1.6 + 5 * Math.min(p.lid, 0.4) / 0.4 * 0.5 + 6.2 * g;
  const glow = p.glow;
  const hot = clamp01(glow - 1);
  const ta = rad(p.tilt);
  for (let y = Math.floor(e[1] - 12); y <= e[1] + 12; y++)
    for (let x = Math.floor(e[0] - 10); x <= e[0] + 10; x++) {
      const [u, v] = rot(x + 0.5 - e[0], y + 0.5 - e[1], -ta);
      if (Math.abs(v) >= b) continue;
      const half = a * (1 - (v / b) ** 2);
      if (u >= Math.max(0.5, half) || u <= -Math.max(g < 0.25 ? 1.5 : 0.5, half)) continue;
      const r = Math.hypot(u / Math.max(a, 0.6), v / b);
      let c: number;
      if (glow < 0.15) c = Math.abs(u) > half - 0.8 ? F0 : V3;
      else if (g < 0.25) {
        // The slit: a hot centre, the light thinning at its ends.
        const rv = Math.abs(v) / b;
        c = u < -0.5 ? (rv < 0.55 && glow > 0.6 ? F1 : F0) : rv < 0.34 && glow > 0.7 ? F2 : rv < 0.75 ? F1 : F0;
        if (hot > 0.3 && rv < 0.5 && u > -0.5) c = rv < 0.25 ? WH : F2;
      } else {
        const core = 0.26 + 0.14 * hot;
        c = r < core && glow > 0.6 ? WH : r < core + 0.24 && glow > 0.4 ? F2 : r < 0.84 ? F1 : F0;
        if (Math.abs(u) > half - 1.1 && r > 0.5) c = F0;
      }
      cv.set(x, y, c);
    }
  // The torn lips of the split, lit violet on the side toward the light.
  if (g > 0.3) {
    for (let y = Math.floor(e[1] - b - 1); y <= e[1] + b + 1; y++)
      for (let x = Math.floor(e[0] - a - 2); x <= e[0] + a + 2; x++) {
        const v0 = cv.get(x, y);
        if (!BODY.has(v0)) continue;
        const nbEye = [cv.get(x - 1, y), cv.get(x, y + 1), cv.get(x, y - 1)].some((c) => c === F0 || c === F1);
        if (nbEye && x + 0.5 < e[0] + 0.5) cv.set(x, y, V4);
      }
  }
}

// ---- Hair and tatters -----------------------------------------------------------------------------------------------

/** Lank strands of hair from the back and crown of the skull. `front`: the two that fall over the shoulder. */
function hair(cv: Canvas, R: Rig, front: boolean): void {
  const { p, toH } = R;
  if (p.melt > 0.7) return;
  const roots: readonly (readonly [number, number, number, number, boolean])[] = [
    // [u, v, length, heading°, front]
    [-17, -11, 26, -115, false],
    [-15, -5, 34, -100, false],
    [-12, 0, 24, -92, true],
    [-8.5, 3, 30, -88, true],
  ];
  roots.forEach(([u, v, len, deg, f], i) => {
    if (f !== front) return;
    const root = toH(u, v);
    const pts = hang(p, root, deg - p.tilt, len * (1 - 0.6 * p.melt), 9, i + 1, 1);
    cv.part(R.warp(chainSdf(pts, taper(pts.length - 1, 1.5, 0.45, 0.8))), strandSh, { depth: 1.2, contour: INK });
  });
}

/** Tatters of a shroud hanging from the shoulders behind him; their tips drip. Returns their tips. */
function shroud(cv: Canvas, R: Rig): Pt[] {
  const { p, back } = R;
  const tips: Pt[] = [];
  const seats: readonly (readonly [number, number, number, number, number])[] = [
    // [back index, dx, length, heading°, width]
    [13, -1, 30, -112, 3],
    [17, -1, 24, -100, 2.6],
  ];
  seats.forEach(([bi, dx, len, deg, wd], i) => {
    const b = back[bi]!;
    const pts = hang({ ...p, flare: p.flare * 0.6 }, add(b, dx, 0), deg, len * (1 - 0.5 * p.melt), 8, i + 7, 0.8);
    cv.part(R.warp(chainSdf(pts, taper(pts.length - 1, wd, 0.6, 1.3))), strandSh, { depth: 1.6, contour: INK });
    tips.push(pts[pts.length - 1]!);
  });
  return tips;
}

/** The rag at his waist: strips hanging over the thighs; their tips drip. Returns their tips. */
function rag(cv: Canvas, R: Rig): Pt[] {
  const { p, pelvis } = R;
  const tips: Pt[] = [];
  const seats: readonly (readonly [number, number, number, number, number])[] = [
    [-5.5, -1, 15, -100, 3.4],
    [-1, 1.5, 21, -92, 3.6],
    [4, 1, 14, -80, 3],
  ];
  seats.forEach(([dx, dy, len, deg, wd], i) => {
    const pts = hang({ ...p, flare: p.flare * 0.25, wind: p.wind * 0.5 }, add(pelvis, dx, dy), deg, len * (1 - 0.6 * p.melt), 6, i + 3, 0.6);
    cv.part(R.warp(chainSdf(pts, taper(pts.length - 1, wd, 0.6, 1.2))), strandSh, { depth: 1.6, contour: INK });
    tips.push(pts[pts.length - 1]!);
  });
  // The waist's wrap over the roots.
  const s = sdf.ellipse(pelvis[0], pelvis[1] - 0.5, 7.4, 3.2, -0.12);
  cv.part(R.warp(bounded(s, pelvis[0] - 10, pelvis[1] - 6, pelvis[0] + 10, pelvis[1] + 5)), strandSh, { depth: 1.6, contour: INK });
  return tips;
}

/** The pool of ink at his feet. */
function pool(cv: Canvas, R: Rig): void {
  const { p } = R;
  const cx = CX + p.bx - 3;
  const rx = 30 * p.pool;
  const s = sdf.above(sdf.ellipse(cx, GROUND - 0.5, rx, 2.7), GROUND - 0.01);
  cv.part(bounded(s, cx - rx - 3, GROUND - 6, cx + rx + 3, GROUND), (l) => (l.ny < -0.5 && l.d > -1 ? V2 : INK), { depth: 2 });
}

/** Ink dripping: a bead swelling at each tip, then falling to the floor. */
function drips(cv: Canvas, R: Rig, tips: readonly Pt[]): void {
  const { p } = R;
  if (p.melt > 0.5 || p.drip <= 0.05) return;
  tips.forEach((t, i) => {
    const [tx, ty] = R.fwd(t[0], t[1]);
    if (ty > GROUND - 6) return;
    const u = frac(p.phase * (1 + (i % 2)) + hash(i, 13));
    const X = Math.floor(tx);
    const Y = Math.floor(ty);
    if (u < 0.6) {
      if (u > 0.25 && cv.get(X, Y + 1) === 0) cv.set(X, Y + 1, V1);
      if (u > 0.45 && cv.get(X, Y + 2) === 0) cv.set(X, Y + 2, V2);
      return;
    }
    if (p.drip < 0.3) return;
    const f = (u - 0.6) / 0.4;
    const fy = lerp(ty + 3, GROUND - 2, f * f);
    if (fy < GROUND - 4) {
      const FY = Math.floor(fy);
      if (cv.get(X, FY) === 0) cv.set(X, FY, V1);
      if (cv.get(X, FY + 1) === 0) cv.set(X, FY + 1, V4);
    }
  });
}

// ---- Light ----------------------------------------------------------------------------------------------------------

/**
 * The violet edge light on the parts that catch it (`RIM`): top edges, the top-right corners of the hottest parts'
 * lit planes, and a dimmer violet down their front edges. Hair, tatters and the far limbs stay ink.
 */
function edgeLight(cv: Canvas): void {
  const src = cv.px.slice();
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= W || y >= H ? 0 : src[y * W + x]!);
  for (let y = 0; y < GROUND - 3; y++)
    for (let x = 0; x < W; x++) {
      const v = at(x, y);
      const own = cv.own[y * W + x]!;
      if (!BODY.has(v) || !RIM.has(own)) continue;
      const u = at(x, y - 1) === 0;
      const r = at(x + 1, y) === 0;
      if (u && r && HOT.has(own) && (v === V3 || v === V2)) cv.px[y * W + x] = V5;
      else if (u) cv.px[y * W + x] = V4;
      else if (r) cv.px[y * W + x] = v === V3 || v === V2 ? V4 : V3;
    }
}

/** The outline: ink on transparent pixels next to paint, dropped where the rim light carries the edge. */
function inkOutline(cv: Canvas): void {
  cv.outline(INK, { pick: (nb, x, y) => (nb === V5 || (nb === V4 && cv.get(x, y + 1) === nb) ? 0 : INK) });
}

// ---- Effects --------------------------------------------------------------------------------------------------------

/** A smear: a crescent swept about (cx, cy) from a0 to a1 at radius r, thick at its leading end, kept above the floor. */
function smear(cv: Canvas, c: Pt, r: number, a0: number, a1: number, squash = 1): void {
  const span = a1 - a0;
  if (Math.abs(span) < 1) return;
  const cols = [F2, F1, V5, V4];
  for (let y = 0; y < GROUND - 1; y++)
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
      const th = 1 + 9 * t * t;
      if (d > r + 0.6 || d < r - th) continue;
      const depth = (r - d) / th;
      cv.set(x, y, cols[t > 0.8 ? (depth < 0.45 ? 0 : 1) : t > 0.5 ? 1 + (depth > 0.6 ? 1 : 0) : t > 0.22 ? 2 : 3]!);
    }
}

/** The windup glint: a small star in the glint colour, tipped violet-white. */
function glintAt(cv: Canvas, gx: number, gy: number): void {
  const X = Math.floor(gx);
  const Y = Math.floor(gy);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [3, 0], [-3, 0], [0, 3], [0, -3]] as const) {
    const k = Math.abs(dx) + Math.abs(dy);
    if (k === 3 && cv.get(X + dx, Y + dy) !== 0) continue;
    cv.set(X + dx, Y + dy, k === 3 ? F2 : k === 2 ? GL : WH);
  }
}

/** An ink droplet: dark, with a violet highlight so it reads on any sky. */
function drop(cv: Canvas, x: number, y: number, big: boolean): void {
  const X = Math.round(x);
  const Y = Math.round(y);
  if (X < 1 || X >= W - 2 || Y < 1 || Y >= GROUND - 2) return;
  cv.set(X, Y, V1).set(X + 1, Y, V5);
  if (big) cv.set(X, Y + 1, V1).set(X + 1, Y + 1, V2);
}

/** The slam's splash at (x, the floor): a crown of ink sheets, then droplets arcing out. */
function splash(cv: Canvas, x: number, k: number): void {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = rad(lerp(18, 162, i / (n - 1)) + (hash(i, 3) - 0.5) * 14);
    const v = 14 + 26 * hash(i, 9);
    const t = k * 1.1;
    drop(cv, x + Math.cos(a) * v * t, GROUND - 3 - Math.sin(a) * v * t * 1.25 + 26 * t * t, i % 3 !== 0);
  }
  if (k < 0.7) {
    const hgt = 15 * (1 - k * 0.6);
    for (let i = -3; i <= 3; i++) {
      const sx = x + i * 3.4;
      const h = hgt * (1 - Math.abs(i) * 0.18) * (0.7 + 0.3 * hash(i + 9, 1));
      cv.part(sdf.capsule(sx, GROUND - 2, sx + i * 1.4, GROUND - 2 - h, 2.2, 0.8), bodySh, { depth: 1.5 });
    }
  }
}

/** The roar's spatter: droplets flung out all round. */
function spatter(cv: Canvas, R: Rig, k: number): void {
  for (let i = 0; i < 22; i++) {
    const a = rad((i / 22) * 200 - 10 + hash(i, 5) * 10);
    const r = (36 + 40 * hash(i, 11)) * (0.5 + 0.7 * k);
    drop(cv, R.e[0] - 8 + Math.cos(a) * r * 1.2, R.e[1] + 16 - Math.sin(a) * r * 0.8 + 18 * k * k, hash(i, 2) > 0.5);
  }
}

// ---- The pose ---------------------------------------------------------------------------------------------------------

/** Death's held frame: a low, lumpy pool of ink, the cracked dome of the skull sinking in it, one claw. */
function puddle(cv: Canvas, R: Rig): Canvas {
  const { p } = R;
  const b0 = CX + p.bx;
  const rx = 44 * p.pool;
  const lumps = [[-0.62, 2.4, 9], [-0.3, 3.4, 12], [0.1, 4.2, 14], [0.46, 2.8, 10], [0.74, 2, 7]] as const;
  const shape = sdf.smooth(4, sdf.ellipse(b0, GROUND - 1, rx, 3), ...lumps.map(([u, h, w]) => sdf.ellipse(b0 + u * rx, GROUND - 1, w, h + 1.5)));
  lit(cv.part(bounded(sdf.above(shape, GROUND - 0.01), 0, GROUND - 14, W, GROUND), bodySh, { depth: 3 }));
  // The skull's dome, sinking, its cracks dark.
  const sx = b0 + 4;
  const sy = GROUND - 1;
  const dome = sdf.above(sdf.ellipse(sx, sy, 11, 8.5, -0.35), GROUND - 2.5);
  lit(cv.part(bounded(dome, sx - 12, sy - 10, sx + 12, sy + 2), skullSh, { depth: 3, contour: INK }), true);
  cv.line(sx - 4, sy - 8, sx - 1, sy - 5, INK).line(sx - 1, sy - 5, sx - 3, sy - 2, INK).line(sx + 3, sy - 8, sx + 5, sy - 5, INK);
  cv.line(sx + 7, sy - 5, sx + 7, sy - 2, F0);
  // A claw reaching from the ink.
  const cx = b0 + 30;
  cv.part(chainSdf([[cx, GROUND - 1.5], [cx + 2, GROUND - 6], [cx + 5.5, GROUND - 8], [cx + 8, GROUND - 6.5]], [1.5, 1.2, 0.9, 0.5]), bodySh, { depth: 1, contour: INK });
  cv.tidy({ spurs: false });
  edgeLight(cv);
  inkOutline(cv);
  cv.set(Math.floor(cx + 8), Math.floor(GROUND - 6.5), BN);
  return cv;
}

/** Paints one pose. */
export function paintPose(p: HPose): Canvas {
  const cv = new Canvas(W, H);
  const R = rig(p);
  RIM = new Set();
  HOT = new Set();
  if (p.melt >= 0.95) return puddle(cv, R);

  pool(cv, R);
  // ---- Behind: the hair down his back, the shroud's tatters, the far leg and the far upper arm.
  hair(cv, R, false);
  const tips = shroud(cv, R);
  leg(cv, R, R.leg.f, false);
  upperArm(cv, R, R.arm.f, false);
  // ---- The body, the near leg, the rag over both thighs, the head.
  leg(cv, R, R.leg.n, true);
  torso(cv, R);
  tips.push(...rag(cv, R));
  head(cv, R);
  hair(cv, R, true);
  // ---- The guard: the far forearm, then the near arm over it.
  foreArm(cv, R, R.arm.f, false);
  upperArm(cv, R, R.arm.n, true);
  foreArm(cv, R, R.arm.n, true);

  cv.tidy({ spurs: false });
  edgeLight(cv);
  // The eye again over the edge light (its glow is never relit).
  if (p.lid > 0.02) eye(cv, R);
  clawTips(cv, R, R.arm.n);
  clawTips(cv, R, R.arm.f);
  if (p.spatter > 0) spatter(cv, R, p.spatter);
  if (p.splash > 0) {
    const f = R.arm.n.fingers[1]!;
    const tip = f[f.length - 1]!;
    splash(cv, Math.min(W - 16, tip[0]), p.splash);
  }
  inkOutline(cv);
  drips(cv, R, [...tips, ...R.arm.n.fingers.map((f) => f[f.length - 1]!), R.arm.f.fingers[1]![R.arm.f.fingers[1]!.length - 1]!]);

  // ---- Effects over the outline.
  if (p.smear.length >= 2) {
    const f = R.arm.n.fingers[1]!;
    const tip = f[f.length - 1]!;
    const r = p.smear[3] ?? Math.hypot(tip[0] - R.shN[0], tip[1] - R.shN[1]);
    smear(cv, [R.shN[0], R.shN[1] + (p.smear[4] ?? 0)], r, p.smear[0]!, p.smear[1]!, p.smear[2] ?? 1);
  }
  if (p.glint === 'n' || p.glint === 'f') {
    const A = p.glint === 'n' ? R.arm.n : R.arm.f;
    const f = A.fingers[1]!;
    const g = f[f.length - 2]!;
    glintAt(cv, g[0], g[1]);
  } else if (p.glint === 'eye') glintAt(cv, R.e[0] + 7, R.e[1] - 8);
  return cv;
}

/** One frame as base-36 rows. */
export function encode(c: Canvas): string[] {
  return c.rows();
}
