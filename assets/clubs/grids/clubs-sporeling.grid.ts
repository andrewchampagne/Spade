/**
 * Sporeling (♣ crawler, S 14×13; P3-AN-T08, the user: "add in one other basic enemy but with nice visual details"): a
 * squat walking toadstool. A violet crystal cap freckled with cyan glow-spots, warm amber gills glowing under its rim,
 * a stubby teal stem with two cyan eyes peering out of the gills' shadow, two root feet. 28×24 frames, facing right;
 * the feet stand on the bottom rows (the outline on the last), the body centred on the frame.
 *
 * Painted per pose (`SporePose`) on the animation kit: the cap an ellipsoid-lit dome (a specular glint on its crown),
 * the gills a lit band with dark slits, the stem lit with the cap's shadow across its top, a dark outline; then the
 * spots and eyes. Clips (the def's fps fit its brain's ticks): idle 6 (it breathes, the spots ripple, it blinks), move
 * 8 (a waddle: two steps per loop, the cap swaying), windup 8 (60 ticks: it rears, then squashes down deep, the cap
 * spreading, the gills and spots blazing, the glint), attack 5 (the hop: a stretched launch, feet tucked, the cap
 * flared like a parachute at the apex, reaching down), recover 6 (60 ticks: a landing splat, a rebound, the spent cap
 * drooping, slowly righting), hurt 2, death 6 (a frame of flare and swell, then the cap bursts into spores, the stem crumples).
 * 16 colours: `CLUBS` void, crystal ×3, biolume ×2, amber ×3, moss ×4, root ×2 + the glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 28;
const H = 24;
const TAU = Math.PI * 2;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 1), c('crystal', 0), c('crystal', 1), c('crystal', 2), c('biolume', 0), c('biolume', 1),
  c('amber', 1), c('amber', 2), c('amber', 3), c('moss', 0), c('moss', 1), c('moss', 2), c('moss', 3), c('root', 1),
  c('root', 2), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const C0 = 2;
const C1 = 3;
const C2 = 4;
const B0 = 5;
const B1 = 6;
const A1 = 7;
const A2 = 8;
const A3 = 9;
const M0 = 10;
const M1 = 11;
const M2 = 12;
const M3 = 13;
const R1 = 14;
const R2 = 15;
const X = 16;

export type SporePose = {
  /** Whole-body offset (px). */
  bx: number;
  by: number;
  /** Squash (+ flat and wide, − tall and thin) about the feet; lean (px at the cap's crown, + forward). */
  sq: number;
  lean: number;
  /** The cap: + spread wide and flat (a parachute), − tucked tall. */
  cap: number;
  /** Feet: near dx, near lift, far dx, far lift (px). */
  feet: readonly number[];
  /** The spots' glow (0 dark, 1 lit, 1.2+ blazing) and a ripple across them (amplitude, phase 0–1). */
  glow: number;
  ripA: number;
  rip: number;
  /** The gills' glow (0.3 dim, 1 lit, 1.3 blazing). */
  gill: number;
  /** Flash toward light (hurt, death). */
  pale: number;
  /** Eyes: 3 flaring, 2 lit, 1 dim, 0 shut. */
  eye: number;
  glint: boolean;
  /** Death: the cap burst (0 whole; 1–4 the spores flying out and fading, 5 gone) and the stem's crumple (0–1). */
  burst: number;
  drop: number;
};

const BASE: SporePose = {
  bx: 0, by: 0, sq: 0, lean: 0, cap: 0, feet: [0, 0, 0, 0], glow: 0.7, ripA: 0, rip: 0, gill: 0.8, pale: 0, eye: 2,
  glint: false, burst: 0, drop: 0,
};

// ---- The body (frame px before the pose). The ground: the feet's lowest row is 22, the outline takes row 23.
const G = 22.6;
const CX = 14;
const CAP = { cx: 14, cy: 12.4, rx: 8.6, ry: 7.2, cut: 12.7 };
const GILL = { cx: 14, cy: 12.9, rx: 8, ry: 2.1 };
const STEM = { cx: 13.6, cy: 18, rx: 4.3, ry: 4.5 };
/** Feet at rest (near, far): centre x, y. */
const FEET = [[16.4, 21.6], [10.8, 21.5]] as const;
/** The eyes on the stem's front, in the gills' shadow. */
const EYES = [[14.8, 16.1], [16.7, 15.9]] as const;
/** Spots on the cap: dx, dy from its centre (at rest), radius. */
const SPOTS = [[-4.7, -2.8, 1.25], [0.3, -5.3, 1.25], [4.8, -3.1, 1.15], [-1.9, -1.3, 0.7], [2.4, -1.5, 0.7], [-6.9, -0.7, 0.6]] as const;

/** The kit's light (x right, y down, z to the viewer). */
const LV = ((): readonly [number, number, number] => {
  const v = [0.5, -0.72, 0.48];
  const n = Math.hypot(v[0]!, v[1]!, v[2]!);
  return [v[0]! / n, v[1]! / n, v[2]! / n];
})();

function body(p: SporePose) {
  const sy = (1 - 0.3 * p.sq) * (1 - 0.7 * p.drop);
  const sx = (1 + 0.3 * p.sq) * (1 + 0.3 * p.drop);
  const shear = (yb: number): number => (p.lean * (G - yb)) / (G - 5);
  const to = (x: number, y: number): [number, number] => [CX + (x - CX) * sx + shear(y) + p.bx, G - (G - y) * sy + p.by];
  const from = (x: number, y: number): [number, number] => {
    const yb = G - (G - (y - p.by)) / sy;
    return [CX + (x - p.bx - shear(yb) - CX) / sx, yb];
  };
  const inBody = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    return s(u, v);
  };
  return { to, from, inBody };
}

/** The cap and gills for a pose's spread (body frame). */
const capOf = (k: number) => ({
  cx: CAP.cx, cy: CAP.cy + 0.9 * k, rx: CAP.rx * (1 + 0.2 * k), ry: CAP.ry * (1 - 0.28 * k), cut: CAP.cut + 0.5 * k,
});

function paint(p: SporePose): string[] {
  const cv = new Canvas(W, H);
  const { to, from, inBody } = body(p);
  const lift = p.pale * 0.8;
  // Feet: the far one behind the stem (dark), the near one over it.
  const foot = (i: number): Sdf => {
    const f = FEET[i]!;
    const dx = p.feet[i * 2] ?? 0;
    const up = p.feet[i * 2 + 1] ?? 0;
    return sdf.ellipse(f[0] + dx, f[1] - up, 2.1, 1.2);
  };
  cv.part(inBody(foot(1)), (l) => (l.light > 0.7 ? R2 : R1), { depth: 1.2 });
  // The stem: lit teal, the cap's shadow across its top (where the eyes peer out).
  const stemTop = STEM.cy - STEM.ry;
  cv.part(inBody(sdf.ellipse(STEM.cx, STEM.cy, STEM.rx, STEM.ry)), (l: Lit) => {
    const [, v] = from(l.x + 0.5, l.y + 0.5);
    if (p.burst === 0 && v < stemTop + 2.6) return M0;
    if (l.rim > 0.62 && l.d > -1.1) return lift > 0.5 ? M3 : M2;
    return l.light + lift > 0.95 ? M3 : l.light + lift > 0.55 ? M2 : M1;
  }, { depth: 2.5, contour: O });
  cv.part(inBody(foot(0)), (l) => (l.rim > 0.6 && l.d > -1.1 ? R2 : l.light > 0.55 ? R2 : R1), { depth: 1.2, contour: O });
  if (p.burst === 0) {
    const C = capOf(p.cap);
    // The gills: the band under the rim, glowing; its top in the cap's shadow, slits fanning from the stem.
    const g = p.gill + lift * 0.5;
    const base = g > 1.15 ? A3 : g > 0.55 ? A2 : A1;
    const slit = g > 1.15 ? A2 : g > 0.55 ? A1 : R2;
    const band = sdf.below(sdf.ellipse(GILL.cx, GILL.cy + 0.9 * p.cap, GILL.rx * (1 + 0.2 * p.cap), GILL.ry), C.cut - 0.4);
    cv.part(inBody(band), (l: Lit) => {
      const [u, v] = from(l.x + 0.5, l.y + 0.5);
      if (v < GILL.cy + 0.9 * p.cap - 0.2) return slit;
      return Math.floor(u + 0.5) % 2 === 0 ? slit : base;
    }, { depth: 1 });
    // The cap: an ellipsoid dome, lit top-front, a glint of specular on its crown, the pale rim catching light.
    const dome = sdf.above(sdf.ellipse(C.cx, C.cy, C.rx, C.ry), C.cut);
    cv.part(inBody(dome), (l: Lit) => {
      const [u, v] = from(l.x + 0.5, l.y + 0.5);
      const nx = (u - C.cx) / C.rx;
      const ny = (v - C.cy) / C.ry;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const m = Math.hypot(nx, ny, nz) || 1;
      const lit = Math.max(0, (nx * LV[0] + ny * LV[1] + nz * LV[2]) / m) + lift;
      if (l.rim > 0.65 && l.d > -1.1) return lit > 1.05 ? X : C2;
      return lit > 1.14 ? X : lit > 0.9 ? C2 : lit > 0.5 ? C1 : C0;
    }, { depth: 3, contour: C0 });
    // The spots: cyan, glowing with the pose (a ripple runs across them).
    SPOTS.forEach((s, i) => {
      const gi = p.glow + p.ripA * Math.sin(TAU * (p.rip - i * 0.17)) + lift * 0.5;
      const [sx, sy] = to(C.cx + s[0] * (C.rx / CAP.rx), C.cy + s[1] * (C.ry / CAP.ry));
      const rr = s[2];
      for (let y = Math.floor(sy - rr - 1); y <= sy + rr + 1; y++)
        for (let x = Math.floor(sx - rr - 1); x <= sx + rr + 1; x++) {
          const d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy);
          if (d > rr + 0.15) continue;
          const was = cv.get(x, y);
          if (was !== C0 && was !== C1 && was !== C2 && was !== X) continue;
          const core = d <= rr * 0.55 || rr < 1;
          // Blazing, only a big spot's heart turns white (a field of white pixels reads as noise); spent, they stay dim.
          const hot = gi > 1.05 && rr >= 1 && d <= 0.6;
          const col = core ? (hot ? X : gi > 0.55 ? B1 : gi > 0.18 ? B0 : C0) : gi > 0.55 ? B0 : gi > 0.3 ? C2 : -1;
          if (col >= 0) cv.set(x, y, col);
        }
    });
  } else {
    // Burst: a ragged collar of torn gill and cap where the cap was.
    for (let x = 0; x < W; x++)
      for (let y = 0; y < H; y++) {
        const v = cv.get(x, y);
        if (v === 0 || v === O) continue;
        if (cv.get(x, y - 1) === 0) cv.set(x, y, x % 2 ? A1 : C0);
        break;
      }
  }
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The eyes, peering out of the gills' shadow.
  if (p.burst === 0 && p.eye > 0)
    EYES.forEach((e, i) => {
      if (p.eye === 1 && i === 1) return;
      const [ex, ey] = to(e[0], e[1]);
      const X0 = Math.floor(ex);
      const Y0 = Math.floor(ey);
      if (cv.get(X0, Y0) === M0 || cv.get(X0, Y0) === M1) cv.set(X0, Y0, p.eye === 3 && i === 0 ? X : p.eye >= 2 ? B1 : B0);
    });
  // The windup's glint on the cap's crown.
  if (p.glint) {
    const [gx, gy] = to(CAP.cx + 3, CAP.cy - CAP.ry + 1.2);
    const X0 = Math.floor(gx);
    const Y0 = Math.floor(gy);
    cv.set(X0, Y0, X).set(X0, Y0 - 1, X).set(X0 + 1, Y0, X).set(X0 - 1, Y0, X).set(X0, Y0 + 1, X);
  }
  // Spores flying out of the burst cap (and violet scraps of it), fading frame by frame.
  if (p.burst > 0) {
    const b = p.burst;
    const n = [0, 10, 8, 6, 3, 0][b] ?? 0;
    const R = 4 + b * 2.6;
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n + b * 0.4;
      const x = Math.floor(CX + Math.cos(a) * R);
      const y = Math.floor(11 - b * 0.8 + Math.sin(a) * R * 0.8);
      if (cv.get(x, y) !== 0) continue;
      cv.set(x, y, b === 1 ? (i % 3 === 0 ? X : B1) : b === 2 ? (i % 2 ? B1 : B0) : B0);
    }
    if (b <= 3)
      [0.5, 1.9, 3.3, 4.6].forEach((a, i) => {
        const x = Math.floor(CX + Math.cos(a) * (R * 0.8 + 1));
        const y = Math.floor(10 + Math.sin(a) * R * 0.6 + b * b * 0.8);
        const col = b === 3 ? C0 : i % 2 ? C1 : C2;
        if (cv.get(x, y) === 0) cv.set(x, y, col);
        if (cv.get(x + 1, y) === 0) cv.set(x + 1, y, b === 3 ? C0 : C1);
      });
  }
  return cv.rows();
}

// ---- Clips.
const idle = frames(6).map((t) => {
  const s = Math.sin(TAU * t);
  return paint({ ...BASE, sq: 0.08 * s, cap: 0.05 * s, glow: 0.62, ripA: 0.32, rip: t, gill: 0.78 + 0.14 * Math.sin(TAU * t + 1), eye: t >= 4 / 6 && t < 5 / 6 ? 1 : 2 });
});

/** A foot through the waddle (`u` 0–1): planted for the first half (sweeping back), swung forward and lifted after. */
const STRIDE = 3.7;
const step = (u: number): [number, number] => {
  const w = ((u % 1) + 1) % 1;
  if (w < 0.5) return [STRIDE - (w / 0.5) * 2 * STRIDE, 0];
  const v = (w - 0.5) / 0.5;
  return [-STRIDE + v * 2 * STRIDE, Math.round(Math.sin(v * Math.PI) * 1.6)];
};
const move = frames(8).map((t) => {
  const n = step(t);
  const f = step(t + 0.5);
  const half = (t * 2) % 1;
  return paint({
    ...BASE,
    by: half >= 0.25 && half < 0.75 ? -1 : 0,
    lean: 0.7 + 0.6 * Math.sin(TAU * t),
    sq: half < 0.25 || half >= 0.75 ? 0.08 : -0.04,
    cap: 0.06 * Math.cos(TAU * t * 2),
    feet: [n[0], n[1], f[0], f[1]],
    glow: 0.65, ripA: 0.3, rip: t * 2, gill: 0.85,
  });
});

/** Windup (60 ticks): it rears and draws in, then squashes down deep, the cap spreading, gills and spots blazing. */
const WINDUP_KEYS: Key<SporePose>[] = [
  { at: 0, pose: {} },
  { at: 0.25, pose: { sq: -0.2, lean: -1.3, cap: -0.16, gill: 0.95, glow: 0.85, eye: 2 }, ease: ease.out },
  { at: 0.7, pose: { sq: 0.44, lean: -0.4, cap: 0.26, gill: 1.25, glow: 1.12, eye: 3, feet: [0.6, 0, -0.6, 0] }, ease: ease.inOut },
  { at: 1, pose: { sq: 0.5, lean: -0.2, cap: 0.3, gill: 1.4, glow: 1.3, eye: 3, feet: [0.7, 0, -0.7, 0], glint: true }, ease: ease.out },
];
const windup = sample(BASE, WINDUP_KEYS, frames(8, true)).map(paint);

/** The hop (in the air): a stretched launch, feet tucked, the cap flared at the apex, reaching down to land. */
const HOP = { gill: 1.05, glow: 1, eye: 3 } as const;
const attack = [
  paint({ ...BASE, ...HOP, sq: -0.5, lean: 1.6, cap: -0.25, feet: [-1.5, 0, -2.6, 1] }),
  paint({ ...BASE, ...HOP, sq: -0.25, lean: 1, cap: -0.1, feet: [0.5, 2, -0.5, 2.5] }),
  paint({ ...BASE, ...HOP, sq: 0.08, lean: 0.4, cap: 0.5, feet: [1, 1.5, 0, 1.5] }),
  paint({ ...BASE, ...HOP, sq: -0.12, lean: 0.8, cap: 0.22, feet: [1.8, 0, 0.6, 0], eye: 2 }),
  paint({ ...BASE, ...HOP, sq: -0.14, lean: 0.8, cap: 0.16, feet: [1.9, 0, 0.7, 0], eye: 2 }),
];

/** The recovery (60 ticks): the landing splat, a rebound, the spent cap drooping, slowly righting. */
const RECOVER_KEYS: Key<SporePose>[] = [
  { at: 0, pose: { sq: 0.62, cap: 0.42, lean: 0.4, gill: 0.5, glow: 0.35, eye: 1, feet: [1.5, 0, -1.5, 0] } },
  { at: 0.2, pose: { sq: -0.16, cap: -0.05, lean: -0.3, gill: 0.42, glow: 0.3, eye: 1 }, ease: ease.out },
  { at: 0.45, pose: { sq: 0.22, cap: -0.14, lean: 0.7, gill: 0.32, glow: 0.2, eye: 1 } },
  { at: 0.75, pose: { sq: 0.12, cap: -0.1, lean: -0.5, gill: 0.36, glow: 0.25, eye: 1 } },
  { at: 1, pose: { sq: 0, cap: 0, lean: 0, gill: 0.65, glow: 0.5, eye: 2 }, ease: ease.inOut },
];
const recover = sample(BASE, RECOVER_KEYS, frames(6, true)).map(paint);

const hurt = [
  paint({ ...BASE, bx: -0.5, lean: -2.2, sq: -0.12, pale: 0.7, glow: 1.2, gill: 1, eye: 1 }),
  paint({ ...BASE, lean: -0.8, sq: 0.05, pale: 0.25, glow: 0.8, eye: 2 }),
];

/** Death: one frame of flare and swell, then the cap bursts (on frame 1, with the effect's burst) and the stem crumples. */
const death = [
  paint({ ...BASE, sq: 0.3, cap: 0.55, pale: 1.2, glow: 1.6, gill: 1.4, eye: 3 }),
  paint({ ...BASE, burst: 1, drop: 0.15, pale: 0.6 }),
  paint({ ...BASE, burst: 2, drop: 0.4, pale: 0.2 }),
  paint({ ...BASE, burst: 3, drop: 0.65 }),
  paint({ ...BASE, burst: 4, drop: 0.85 }),
  paint({ ...BASE, burst: 5, drop: 1 }),
];

const sheet: GridSheet = {
  id: 'clubs-sporeling',
  palette,
  frameW: W,
  frameH: H,
  clips: { idle, move, windup, attack, recover, hurt, death },
};

export default sheet;
