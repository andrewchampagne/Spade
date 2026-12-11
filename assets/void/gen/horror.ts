/**
 * The Void Horror, the ink colossus of the Ink Shore (VOID stream): chamber 3's boss, built in a King's format (a heavy
 * colossus, an armoured front, slams that send shockwaves, a sweep and a decree: his Gaze; `src/content/void/horror.ts`,
 * `HORROR_ANIMS`). A code-painted sheet (no source PNG), after the Cultist's (`cultist.ts`): one `paintPose` draws a
 * pose from parameters with the animation kit (signed-distance parts shaded by one light, internal contours, the 1-px
 * outline), and the clips are lists of poses (`grids/void-horror.grid.ts`). Deterministic: no randomness but `hash`.
 *
 * The look: a hunched, towering mass of ink pooling on the floor, a hood of ink with a crown of short tentacles, one
 * great teal eye under a bone brow. Two heavy front tentacles armoured in bone plates guard his front (crossed over
 * it at rest: hits from the front ring off); his chest carries bone ribs. His back is soft: an overhanging hump of
 * glossy ink that drips onto the floor (where Nil should strike). Readability on the shore's violet-teal sky: the body is
 * near-black ink with an ink outline, carried by violet edge light on every top-facing edge, the bone plates and the eye.
 *
 * The rig is built around the eye: the eye's centre is `EYE` plus the pose's (ex, ey), the head, the hump and the
 * shoulders hang off it, and the trunk and the skirt off the base (column 96 + bx, the floor). The two front tentacles
 * and the crown are chains that curl as they run (a heading, a curl at the root and at the tip, a length) and lie along
 * the floor where they meet it. Death melts everything toward the floor (a warp of every shape). 192×128 frames, facing
 * right, the ink pool on the bottom row (y 127), the anchor bottom-centre (96, 128).
 */
import { UNIVERSAL, VOID } from '../../../src/content/palettes.ts';
import { Canvas, linePoints, rad, sdf, type Lit, type Sdf } from '../../core/animkit.ts';

const V = VOID.ramps;
const tone = (k: string, i: number): string => V[k]![i]!;

/** Index 0 transparent; 1–6 the void ramp (1 the ink), 7–8 eye teal, 9–11 bone, 12–13 void-fire, 14 the glint, 15 white. */
export const HORROR_PALETTE: readonly string[] = [
  '#000000',
  ...V['void']!,
  tone('eyeTeal', 0), tone('eyeTeal', 1),
  ...V['bone']!,
  tone('voidFire', 1), tone('voidFire', 2),
  UNIVERSAL.ramps['glint']![0]!,
  UNIVERSAL.ramps['flash']![0]!,
];

export const W = 192;
export const H = 128;
/** The floor line: the pool's bottom pixel row is `GROUND - 1`. */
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
const T0 = 7;
const T1 = 8;
const B0 = 9;
const B1 = 10;
const B2 = 11;
const F1 = 12;
const F2 = 13;
const GL = 14;
const WH = 15;

/** The ink's colours: what the edge light catches. */
const INKS = new Set([INK, V1, V2, V3]);

export type Pt = readonly [number, number];

export type HPose = {
  /** The base's x offset (px): the trunk and the skirt sway with it. */
  bx: number;
  /** The trunk's sag (px, + lower: a slump; − taller: rearing). */
  by: number;
  /** The hump's height (1 rest, < 1 slumped, > 1 reared). */
  hump: number;
  /** The eye's offset from `EYE` (px); the head, the hump and the shoulders follow it. */
  ex: number;
  ey: number;
  /** The eyelid: 0 shut, 0.5 half-lidded, 1 wide open. */
  lid: number;
  /** The eye's light: 0 dark, 0.5 dim, 1 lit, 2 white-hot. */
  glow: number;
  /** The pupil's offset (px, + forward): the eye scanning. */
  look: number;
  /** The near and far front tentacles: [heading° (0 forward, 90 up), curl at the root °/px, length px, curl at the tip °/px]. */
  tn: readonly number[];
  tf: readonly number[];
  /** The hood's tentacles: 0 sagging, 1 resting, 2 flared. */
  crown: number;
  /** The hood's front tentacles lifted off the face (0–1: the Gaze). */
  open: number;
  /** The base's feet (short tendrils on the floor): their stride phase (turns), 0 = planted at rest. */
  step: number;
  /** Ripple phase (turns): the crown stirring, the drips running. */
  phase: number;
  /** A smear swept by the near tentacle's tip about its shoulder: [from°, to°, squash, radius, centre's drop px]; [] = none. */
  smear: readonly number[];
  /** The slam's ink splash where the near tip strikes the floor: 0 none, 0–1 its spread. */
  splash: number;
  /** The roar's ink spatter flung out (0–1). */
  spatter: number;
  /** The windup glint: on the near tentacle ('n'), the far one ('f') or the eye ('eye'). */
  glint: string;
  /** Death: everything melting into the pool (0 standing → 1 a puddle). */
  melt: number;
  /** Death: the eye cracking (0 whole, 1 cracked, 2 split). */
  crack: number;
  /** The pool's spread (1 rest). */
  pool: number;
  /** How hard the back drips (0–1+). */
  drip: number;
};

export const BASE: HPose = {
  bx: 0, by: 0, hump: 1, ex: 0, ey: 0, lid: 0.5, glow: 1, look: 0,
  tn: [-118, 0, 60, 9], tf: [-58, 0, 60, -9],
  crown: 1, open: 0, step: 0, phase: 0, smear: [], splash: 0, spatter: 0, glint: '', melt: 0, crack: 0, pool: 1, drip: 0.5,
};

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
const frac = (t: number): number => t - Math.floor(t);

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

// ---- Chains (tentacles, crown, drips) -------------------------------------------------------------------------------

export interface Strand {
  /** Centre points (frame px), their radii and headings (screen radians). */
  pts: Pt[];
  rs: number[];
  ang: number[];
  len: number;
}

/**
 * A strand from (x, y): heading `deg` (0 forward, 90 up), curling `k` °/px at the root and `kt` at the tip (+ turns
 * counter-clockwise), `len` px long, tapering from radius r0 to r1. It lies along the floor where it meets it.
 */
function strand(x: number, y: number, deg: number, k: number, len: number, kt: number, r0: number, r1: number, step = 2.5): Strand {
  const pts: Pt[] = [];
  const rs: number[] = [];
  const ang: number[] = [];
  let th = deg;
  let px = x;
  let py = y;
  const n = Math.max(2, Math.ceil(len / step));
  const ds = len / n;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const r = lerp(r0, r1, Math.pow(s, 0.8));
    pts.push([px, py]);
    rs.push(r);
    ang.push(Math.atan2(-Math.sin(rad(th)), Math.cos(rad(th))));
    th += lerp(k, kt, s) * ds;
    let dx = Math.cos(rad(th)) * ds;
    let dy = -Math.sin(rad(th)) * ds;
    const floor = GROUND - 0.4 - lerp(r0, r1, Math.pow(Math.min(1, s + 1 / n), 0.8));
    if (py + dy > floor) {
      // Meets the floor: it runs along it the way it was going.
      const sx = Math.abs(dx) > 0.05 ? Math.sign(dx) : 1;
      dx = sx * ds;
      dy = Math.max(0, floor - py);
      th = sx > 0 ? 0 : 180;
    }
    px += dx;
    py += dy;
  }
  return { pts, rs, ang, len };
}

function strandSdf(st: Strand): Sdf {
  const caps: Sdf[] = [];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 1; i < st.pts.length; i++) {
    const a = st.pts[i - 1]!;
    const b = st.pts[i]!;
    caps.push(sdf.capsule(a[0], a[1], b[0], b[1], st.rs[i - 1]!, st.rs[i]!));
  }
  st.pts.forEach((p, i) => {
    const r = st.rs[i]! + 2;
    x0 = Math.min(x0, p[0] - r);
    y0 = Math.min(y0, p[1] - r);
    x1 = Math.max(x1, p[0] + r);
    y1 = Math.max(y1, p[1] + r);
  });
  return bounded(sdf.union(...caps), x0, y0, x1, y1);
}

/** A point along a strand at arc fraction u (0 root → 1 tip), and its heading and radius there. */
function along(st: Strand, u: number): { p: Pt; a: number; r: number } {
  const f = clamp01(u) * (st.pts.length - 1);
  const i = Math.min(st.pts.length - 2, Math.floor(f));
  const t = f - i;
  const a = st.pts[i]!;
  const b = st.pts[i + 1]!;
  return { p: [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], a: st.ang[i]!, r: lerp(st.rs[i]!, st.rs[i + 1]!, t) };
}

// ---- The rig ----------------------------------------------------------------------------------------------------------

export interface Rig {
  p: HPose;
  /** The eye's centre (continuous px: the centre pixel + 0.5). */
  e: Pt;
  /** The base point on the floor. */
  b: Pt;
  head: Pt;
  shN: Pt;
  shF: Pt;
  near: Strand;
  far: Strand;
  /** Every shape goes through this (death's melt). */
  warp(s: Sdf): Sdf;
  /** A point through the same melt (for pixel work). */
  fwd(x: number, y: number): [number, number];
}

/** The eye's centre pixel for a pose (frame px). */
export function eyeAt(p: HPose): [number, number] {
  return [Math.round(EYE[0] + p.ex), Math.round(EYE[1] + p.ey)];
}

export function rig(p: HPose): Rig {
  const e: Pt = [EYE[0] + 0.5 + p.ex, EYE[1] + 0.5 + p.ey];
  const b: Pt = [CX + p.bx, GROUND];
  const m = clamp01(p.melt);
  const q = 1 - 0.9 * m;
  const w = 1 + 0.3 * m;
  const warp = (s: Sdf): Sdf => (m <= 0 ? s : (x, y) => s(b[0] + (x - b[0]) / w, GROUND - (GROUND - y) / q) * q);
  const fwd = (x: number, y: number): [number, number] => [b[0] + (x - b[0]) * w, GROUND - (GROUND - y) * q];
  const shN: Pt = [e[0] + 14, e[1] + 22];
  const shF: Pt = [e[0] - 9, e[1] + 19];
  const [na, nk, nl, nt] = p.tn as [number, number, number, number];
  const [fa, fk, fl, ft] = p.tf as [number, number, number, number];
  return {
    p,
    e,
    b,
    head: [e[0] - 4, e[1] - 3],
    shN,
    shF,
    near: strand(shN[0], shN[1], na, nk, nl, nt, 9.5, 2.4),
    far: strand(shF[0], shF[1], fa, fk, fl, ft, 8.5, 2.2),
    warp,
    fwd,
  };
}

// ---- Shading --------------------------------------------------------------------------------------------------------

/** The ink: black in the folds, the deep violets on the planes that face the light. */
const inkSh = (l: Lit): number => (l.light > 0.8 ? V3 : l.light > 0.5 ? V2 : l.light > 0.2 ? V1 : INK);
const inkFar = (l: Lit): number => (l.light > 0.62 ? V2 : l.light > 0.3 ? V1 : INK);
const boneSh = (l: Lit): number => (l.light > 0.7 ? B2 : l.light > 0.34 ? B1 : B0);
const boneFar = (l: Lit): number => (l.light > 0.62 ? B1 : B0);

// ---- Parts ----------------------------------------------------------------------------------------------------------

/** The mass: a hood, a hunched hump and broad shoulders over a narrower trunk, a base spreading into the pool. */
function bodySdf(R: Rig): Sdf {
  const { p, e, b, head } = R;
  const hump = Math.max(0.4, p.hump);
  return bounded(
    sdf.smooth(
      8,
      sdf.ellipse(head[0], head[1], 16, 14),
      sdf.ellipse(e[0] - 27, e[1] + 13 - 9 * (hump - 1), 25, 19 * hump, -0.2),
      sdf.ellipse(e[0] - 10, e[1] + 25 + p.by * 0.3, 30, 15),
      sdf.ellipse(lerp(e[0] - 12, b[0] - 4, 0.6), 96 + p.by * 0.5, 25, 21),
      sdf.ellipse(b[0] - 2, 116, 33, 9),
      sdf.above(sdf.ellipse(b[0], GROUND - 2.5, 50 * p.pool, 4.5), GROUND - 0.01),
    ),
    0, 0, W, GROUND,
  );
}

/** The chest's bone ribs: curved plates across his front, behind the guard. */
function ribs(cv: Canvas, R: Rig): void {
  const { e, warp } = R;
  for (let i = 0; i < 3; i++) {
    const cx = e[0] - 4 + i * 1.2;
    const cy = e[1] + 30 + i * 8;
    const ring = sdf.sub(sdf.ellipse(cx, cy, 19 - i * 2, 8), sdf.ellipse(cx - 3, cy - 2.8, 18 - i * 2, 7.4));
    const plate = sdf.inter(ring, sdf.box(cx + 13, cy, 8, 12));
    cv.part(warp(bounded(plate, cx - 4, cy - 14, cx + 26, cy + 14)), boneFar, { depth: 2, contour: INK, onPaint: true });
  }
}

/** One front tentacle: an ink limb clad in bone bands down three quarters of it, a pauldron at the root, a soft hooked tip. */
function tentacle(cv: Canvas, R: Rig, st: Strand, nearSide: boolean): void {
  cv.part(R.warp(strandSdf(st)), nearSide ? inkSh : inkFar, { depth: 3.5, contour: INK });
  const plates: { p: Pt; a: number; r: number; big: boolean }[] = [];
  for (let s = 9; s < st.len * 0.72; s += 5.6) plates.push({ ...along(st, s / st.len), big: false });
  plates.push({ ...along(st, 2 / st.len), big: true });
  for (const pl of plates.reverse()) {
    const sh = pl.big ? sdf.ellipse(pl.p[0], pl.p[1] - 1, 7, pl.r * 1.12, pl.a) : sdf.ellipse(pl.p[0], pl.p[1], 3.2, pl.r * 0.92, pl.a);
    const r = pl.r + 9;
    cv.part(R.warp(bounded(sh, pl.p[0] - r, pl.p[1] - r, pl.p[0] + r, pl.p[1] + r)), nearSide ? boneSh : boneFar, { depth: pl.big ? 3 : 2, contour: INK });
  }
}

/**
 * The hood: short tentacles round the top of the head, the back ones sweeping back and drooping over the hump, the
 * front ones arching over the eye. `crown` < 1 sags them, > 1 flares them out straight; `open` lifts the front ones
 * off the face (the Gaze).
 */
function crown(cv: Canvas, R: Rig, front: boolean): void {
  const { p, head } = R;
  const n = 7;
  const fl = clamp01(p.crown - 1);
  const tuck = clamp01(1 - p.crown);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    if (front !== t > 0.6) continue;
    const phi = lerp(172, 38, t);
    const root: Pt = [head[0] + Math.cos(rad(phi)) * 13, head[1] - Math.sin(rad(phi)) * 11];
    const stir = 6 * Math.sin(TAU * (p.phase + i * 0.19));
    const lift = p.open * t;
    const deg = lerp(150, 72, t) + stir + fl * lerp(10, -28, t) + lift * 34 - tuck * lerp(30, 12, t);
    const len = (lerp(30, 17, t) + 4 * hash(i, 7)) * (1 + 0.2 * fl - 0.15 * tuck);
    const k = -lerp(2.6, 6.2, t) * (1 - 0.8 * fl) * (1 - 0.9 * lift) + 2.5 * lift;
    const st = strand(root[0], root[1], deg, k, len, k * 1.6, lerp(5.2, 3.8, t), 0.9, 2);
    cv.part(R.warp(strandSdf(st)), inkSh, { depth: 2.2, contour: INK });
  }
}

/** The base's tendrils splayed across the pool; they shuffle in the walk. */
function feet(cv: Canvas, R: Rig): void {
  const { p, b } = R;
  const roots = [-30, -18, -6, 12, 26];
  roots.forEach((dx, i) => {
    const u = frac(p.step + (i % 2) * 0.5);
    const moving = p.step !== 0;
    const swing = moving ? Math.sin(TAU * u) : 0;
    const lift = moving ? Math.max(0, Math.sin(TAU * u)) * 2.5 : 0;
    const out = dx > 0 ? 1 : -1;
    const deg = out > 0 ? -55 + swing * 16 : -125 - swing * 16;
    const len = 16 + Math.abs(dx) * 0.35 + 4 * hash(i, 4);
    const st = strand(b[0] + dx, 112 - lift, deg, out * 1.5, len, out * 7, 6, 1.3, 2);
    cv.part(R.warp(strandSdf(st)), inkSh, { depth: 2.4, contour: INK });
  });
}

/** The back's fringe: ragged ink hanging from the hump's underside, a drop falling from some in turn. */
function drips(cv: Canvas, R: Rig): void {
  const { p, e } = R;
  if (p.melt >= 0.95) return;
  const seats = [[-50, 22, 0, 14], [-44, 27, 0.37, 19], [-37, 30, 0.71, 11], [-55, 15, 0.55, 9], [-30, 33, 0.2, 7]] as const;
  seats.forEach(([dx, dy, o, l0], i) => {
    const u = frac(p.phase + o);
    const [x, y] = R.fwd(e[0] + dx, e[1] + dy + 9 * (1 - p.hump));
    const grow = Math.min(1, u / 0.62);
    const len = (l0 + (i < 3 ? 6 * grow : 0)) * (0.7 + 0.45 * p.drip) * (1 - 0.6 * p.melt);
    const sway = 4 * Math.sin(TAU * (p.phase + i * 0.3));
    const st = strand(x, y - 3, -92 + sway, 0.6, len, -1.5, 3.2, 0.9, 1.5);
    cv.part(strandSdf(st), inkSh, { depth: 1.5 });
    const tip = st.pts[st.pts.length - 1]!;
    if (i < 3) cv.part(sdf.circle(tip[0], tip[1] + 0.6, 1.6), inkSh, { depth: 1.5 });
    if (i < 3 && u > 0.62 && p.drip > 0.2) {
      const fall = (u - 0.62) / 0.38;
      const fy = lerp(tip[1] + 3, GROUND - 2, fall * fall);
      if (fy < GROUND - 4) cv.fill(sdf.capsule(tip[0], fy - 1.5, tip[0], fy + 0.5, 0.9, 1.2), V1);
    }
  });
}

/** The hood's face: a hollow of ink about the eye, a bone brow over it, the lids, the eye. */
function face(cv: Canvas, R: Rig): void {
  const { p, e, warp } = R;
  const [ex, ey] = e;
  // The hollow.
  cv.part(warp(bounded(sdf.ellipse(ex, ey + 0.5, 12.5, 9.5), ex - 15, ey - 13, ex + 15, ey + 13)), (l) => (l.z < 0.3 && l.ny < -0.3 ? V2 : INK), { depth: 2, contour: INK });
  // The brow: a crescent of bone over the hollow (a skull's ridge).
  const brow = sdf.inter(sdf.sub(sdf.ellipse(ex, ey + 3, 15, 13), sdf.ellipse(ex + 0.5, ey + 4.5, 14, 12.5)), sdf.box(ex + 1, ey - 8, 15, 4.5));
  cv.part(warp(bounded(brow, ex - 18, ey - 16, ex + 18, ey)), boneSh, { depth: 1.6, contour: INK });

  const open = clamp01(p.lid);
  if (p.melt > 0.55) return;
  const rx = 9.5;
  const ry = 5.5 + 2 * clamp01((open - 0.5) * 2);
  const almond = (x: number, y: number): number => {
    const dx = (x - ex) / rx;
    const dy = (y - ey) / (ry * (1 - 0.45 * dx * dx));
    return (Math.hypot(dx, dy) - 1) * ry;
  };
  // The upper lid comes down to `lidY`; the lower lid rises a little as it closes.
  const lidY = ey - ry + (1 - open) * ry * 1.9;
  const lowY = ey + ry - (1 - open) * ry * 0.35;
  const g = p.glow;
  const hot = clamp01(g - 1);
  const lit = clamp01(g);
  const ix = ex + p.look;
  const shade = (l: Lit): number => {
    const { x, y } = l;
    const cx = x + 0.5;
    const cy = y + 0.5;
    if (cy < lidY || cy > lowY) return 0;
    const d = Math.hypot(cx - ix, cy - ey);
    const core = 1.2 + 2.2 * hot;
    if (g <= 0.12) return l.d > -1.2 ? T0 : INK;
    if (hot > 0) {
      if (d < core) return WH;
      if (d < core + 1.3) return hot > 0.5 ? B2 : T1;
      if (d < 6.2) return T1;
      return l.d > -1.1 ? T0 : T1;
    }
    if (l.d > -1.1) return T0;
    if (d < 4.8) {
      // The pupil: a slit of ink with a catch-light.
      if (Math.abs(cx - ix) < 1.2 && Math.abs(cy - ey) < 3.2 + 0.6 * (1 - lit)) return INK;
      return lit > 0.7 ? T1 : T0;
    }
    return lit > 0.7 ? T1 : T0;
  };
  cv.part(warp(bounded(almond, ex - 12, ey - 10, ex + 12, ey + 10)), shade, { depth: 2 });
  // The lids: an ink fold with a violet lash catching the light.
  if (open < 0.98) {
    for (let x = Math.floor(ex - rx); x <= Math.ceil(ex + rx); x++) {
      const yy = Math.floor(lidY);
      if (almond(x + 0.5, yy + 0.5) < 0.6 && cv.get(x, yy) !== 0) cv.set(x, yy, open < 0.08 ? V3 : V4);
    }
  }
  if (lit > 0.7 && hot < 0.3 && open > 0.25) cv.set(Math.floor(ix) + 1, Math.floor(ey) - 2, WH);
}

/** The eye cracking (death): a fork of ink across it, glowing white at first. */
function cracks(cv: Canvas, R: Rig): void {
  const { p, e } = R;
  if (p.crack <= 0) return;
  const c = p.glow > 0.6 ? WH : V2;
  const [x, y] = R.fwd(e[0], e[1]);
  const lines: readonly (readonly [number, number, number, number])[] = [[-1, -6, 1, -1], [1, -1, -2, 3], [-2, 3, 0, 7], [1, -1, 6, 1], ...(p.crack >= 2 ? ([[6, 1, 9, -2], [-2, 3, -7, 4], [1, -1, 3, -6]] as const) : [])];
  for (const [a, b, cc, d] of lines) cv.line(x + a - 0.5, y + b - 0.5, x + cc - 0.5, y + d - 0.5, c);
}

/** Bone ribs and plates are hard; ink catches violet light on its top edges, and a dimmer violet down its sides. */
function edgeLight(cv: Canvas): void {
  const src = cv.px.slice();
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= W || y >= H ? 0 : src[y * W + x]!);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!INKS.has(at(x, y))) continue;
      const u = at(x, y - 1) === 0;
      const r = at(x + 1, y) === 0;
      const l = at(x - 1, y) === 0;
      if (u && r) cv.px[y * W + x] = V5;
      else if (u) cv.px[y * W + x] = V4;
      else if (r && y < GROUND - 2) cv.px[y * W + x] = V3;
      else if (l && y < GROUND - 2 && at(x - 1, y - 1) === 0) cv.px[y * W + x] = V3;
    }
}

/** The back's gloss: soft violet sheen streaks on the wet hump (where the ink is soft). */
function gloss(cv: Canvas, R: Rig): void {
  const { e, p } = R;
  if (p.melt > 0.5) return;
  const marks = [[-34, 2, -30, 0], [-40, 8, -37, 6], [-24, -4, -20, -6]] as const;
  for (const [a, b, c, d] of marks) {
    const [x0, y0] = R.fwd(e[0] + a, e[1] + b + 10 * (1 - p.hump));
    const [x1, y1] = R.fwd(e[0] + c, e[1] + d + 10 * (1 - p.hump));
    linePoints(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)).forEach(([x, y]) => {
      if (INKS.has(cv.get(x, y)) && cv.get(x, y - 2) !== 0) cv.set(x, y, V4);
    });
  }
}

// ---- Effects --------------------------------------------------------------------------------------------------------

/** A smear: a crescent swept about (cx, cy) from a0 to a1 at radius r, thick at its leading end, kept above the floor. */
function smear(cv: Canvas, c: Pt, r: number, a0: number, a1: number, squash = 1): void {
  const span = a1 - a0;
  if (Math.abs(span) < 1) return;
  const cols = [B2, F2, F1, V4];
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

/** The windup glint: a small star in the glint colour with a violet-white rim. */
function glintAt(cv: Canvas, gx: number, gy: number): void {
  const X = Math.floor(gx);
  const Y = Math.floor(gy);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [3, 0], [-3, 0], [0, 3], [0, -3]] as const) {
    const far = Math.abs(dx) + Math.abs(dy) >= 2;
    if (Math.abs(dx) + Math.abs(dy) === 3 && cv.get(X + dx, Y + dy) !== 0) continue;
    cv.set(X + dx, Y + dy, far ? (Math.abs(dx) + Math.abs(dy) === 3 ? F2 : GL) : GL);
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
    const dx = Math.cos(a) * v * t;
    const dy = -Math.sin(a) * v * t * 1.25 + 26 * t * t;
    drop(cv, x + dx, GROUND - 3 + dy, i % 3 !== 0);
  }
  if (k < 0.7) {
    // The sheet: spikes of ink rising from the impact.
    const hgt = 16 * (1 - k * 0.6);
    for (let i = -3; i <= 3; i++) {
      const sx = x + i * 4.2;
      const h = hgt * (1 - Math.abs(i) * 0.18) * (0.7 + 0.3 * hash(i + 9, 1));
      cv.part(sdf.capsule(sx, GROUND - 2, sx + i * 2.2, GROUND - 2 - h, 2.2, 0.8), inkSh, { depth: 1.5 });
    }
  }
}

/** The roar's spatter: droplets flung out all round from the mass. */
function spatter(cv: Canvas, R: Rig, k: number): void {
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = rad((i / n) * 200 - 10 + hash(i, 5) * 10);
    const r = (34 + 40 * hash(i, 11)) * (0.5 + 0.7 * k);
    drop(cv, R.e[0] - 6 + Math.cos(a) * r * 1.2, R.e[1] + 12 - Math.sin(a) * r * 0.8 + 18 * k * k, hash(i, 2) > 0.5);
  }
}

/** The husk of the eye in the puddle (death's held frame): a dim cracked orb. */
function husk(cv: Canvas, R: Rig): void {
  const x = R.e[0] + 2;
  const y = GROUND - 5.5;
  cv.part(sdf.ellipse(x, y, 5.5, 3.6), (l) => (l.light > 0.6 ? B0 : l.light > 0.3 ? T0 : V2), { depth: 2, contour: INK });
  cv.line(x - 2, y - 3, x, y, INK).line(x, y, x + 3, y + 1, INK);
}

// ---- The pose ---------------------------------------------------------------------------------------------------------

/** Death's held frame: a low, lumpy pool of ink, two fallen bone plates and the dim husk of the eye. */
function puddle(cv: Canvas, R: Rig): Canvas {
  const { b, p } = R;
  const rx = 50 * p.pool;
  const lumps = [[-0.62, 2.6, 9], [-0.3, 3.6, 12], [0.12, 4.4, 14], [0.46, 3, 10], [0.74, 2.2, 7]] as const;
  const shape = sdf.smooth(4, sdf.ellipse(b[0], GROUND - 1, rx, 3.2), ...lumps.map(([u, h, w]) => sdf.ellipse(b[0] + u * rx, GROUND - 1, w, h + 1.6)));
  cv.part(bounded(sdf.above(shape, GROUND - 0.01), 0, GROUND - 14, W, GROUND), inkSh, { depth: 3 });
  cv.part(sdf.ellipse(b[0] - 0.42 * rx, GROUND - 3.5, 4.2, 1.8, -0.2), boneFar, { depth: 1.5, contour: INK });
  cv.part(sdf.ellipse(b[0] + 0.58 * rx, GROUND - 3, 3.6, 1.6, 0.25), boneFar, { depth: 1.5, contour: INK });
  cv.tidy({ spurs: false });
  edgeLight(cv);
  cv.outline(INK);
  husk(cv, R);
  return cv;
}

/** Paints one pose. */
export function paintPose(p: HPose): Canvas {
  const cv = new Canvas(W, H);
  const R = rig(p);
  const { warp } = R;
  if (p.melt >= 0.95) return puddle(cv, R);

  // ---- The crown behind the hood, the feet, the mass, the back's drips.
  crown(cv, R, false);
  drips(cv, R);
  feet(cv, R);
  cv.part(warp(bodySdf(R)), inkSh, { depth: 9 });
  ribs(cv, R);
  face(cv, R);
  crown(cv, R, true);

  // ---- The guard: the far tentacle, then the near one over it.
  tentacle(cv, R, R.far, false);
  tentacle(cv, R, R.near, true);

  cv.tidy({ spurs: false });
  gloss(cv, R);
  edgeLight(cv);
  cracks(cv, R);
  if (p.spatter > 0) spatter(cv, R, p.spatter);
  if (p.splash > 0) {
    const tip = R.near.pts[R.near.pts.length - 1]!;
    splash(cv, Math.min(W - 10, tip[0]), p.splash);
  }
  cv.outline(INK);

  // ---- Effects over the outline.
  if (p.smear.length >= 2) {
    const tip = R.near.pts[R.near.pts.length - 1]!;
    const r = p.smear[3] ?? Math.hypot(tip[0] - R.shN[0], tip[1] - R.shN[1]);
    smear(cv, [R.shN[0], R.shN[1] + (p.smear[4] ?? 0)], r, p.smear[0]!, p.smear[1]!, p.smear[2] ?? 1);
  }
  if (p.glint === 'n' || p.glint === 'f') {
    const g = along(p.glint === 'n' ? R.near : R.far, 0.66);
    glintAt(cv, g.p[0] + Math.cos(g.a + Math.PI / 2) * -g.r * 0.7, g.p[1] + Math.sin(g.a + Math.PI / 2) * -g.r * 0.7);
  } else if (p.glint === 'eye') glintAt(cv, R.e[0] + 9, R.e[1] - 6);
  return cv;
}

/** One frame as base-36 rows. */
export function encode(c: Canvas): string[] {
  return c.rows();
}
