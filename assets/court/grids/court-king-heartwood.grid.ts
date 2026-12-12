/**
 * The Heartwood King (K♥) sheet, drawn with the animation kit (`assets/core/animkit.ts`). The user, 2026-12-11: "rework
 * him. completely change his model. make him a ghastly circular being, kindof like the heart of the wild, and his
 * attacks are mystical but similar to what his attacks currently are."
 *
 * The heart of the wild: a floating orb, a cage of woven briar (dark heartwood rimmed in teal ghost-light, thorns
 * swept back along its edge), hollow inside. Through the cage's open front a great heart beats, rose and coral, its
 * glow staining the hollow; two thin eyes burn above it. A crown of gold leaves and two antlers waking into teal light
 * rise from its top; a broken halo turns behind it; ghostly roots hang beneath and fray into light where they trail;
 * gold leaves circle it. It faces right: the cage opens forward, its thorns and roots sweep back.
 *
 * His moves, as the brain fights them (`src/content/court/bosses/heartwood.ts`), drawn as magic:
 * - **The slam:** a great arm of roots grows from the cage, rises high with a fist of knotted wood (a heart of ember in
 *   its knot), and smashes it into the earth 3 tiles ahead; it stays rooted through the recovery.
 * - **The sweep:** thorn whips coil back over him, then lash through an arc in front, high to low (4.6 tiles of reach).
 * - **The call of the Wild Hunt:** he rises, the cage parts, the heart swells and blazes.
 *
 * Each frame is painted from a pose (`OPose`): the orb (per pixel: the cage's strands are great circles of a sphere,
 * turned by `spin`; the open front shows the heart), the antlers and crown turned by `rot` about the orb's centre, the
 * roots swaying with `ph` and dragged back by `trail`, the arm and the whips. Then the 1-px outline; behind it the halo,
 * the far leaves and the motes; then the eyes, the glint, the near leaves. Phase 2 (`*2`, the roar's second half), the
 * wild burns: the antlers' growth and the roots' tips kindle ember, the heart blazes gold, the eyes and halo take fire,
 * an ember rim on its top edges. Clips fit `kingAnims(DECREE_ANIMS)` (frames ÷ fps ≈ the stage's ticks; the glint on
 * the last windup frames). 160×128 frames; 15 colours: `HEARTS` violet ×2, plum, rose, coral, teal ×4, blush, wood ×2,
 * ember ×2 + the glint.
 */
import { HEARTS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 160;
const H = 128;
const r = HEARTS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('violet', 0), c('violet', 1), c('sky', 1), c('sky', 2), c('sky', 3), c('teal', 0), c('teal', 1), c('teal', 2), c('teal', 3),
  c('snow', 0), c('wood', 0), c('wood', 1), c('ember', 0), c('ember', 1), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const V1 = 2;
const P1 = 3;
const RD = 4;
const RM = 5;
const T0 = 6;
const T1 = 7;
const T2 = 8;
const T3 = 9;
const BN = 10;
const W0 = 11;
const W1 = 12;
const E0 = 13;
const E1 = 14;
const GL = 15;
const TAU = Math.PI * 2;

/** The orb's centre at rest (frame px; the hitbox's centre column is 80) and its radius. */
const CX = 80;
const CY = 62;
const R = 28;

export type OPose = {
  /** The orb's offset (px, + down); its squash (+ flattened on impact, − stretched). */
  bx: number;
  by: number;
  sq: number;
  /** The crown's turn about the orb's centre (degrees, + forward); the cage's turn about its upright axis (degrees). */
  rot: number;
  spin: number;
  /** The heart: its beat (0–1, it swells), its glow (0–1); the cage's open front (0–1 wider); the eyes (0 shut – 1). */
  beat: number;
  glow: number;
  open: number;
  eyes: number;
  /** The roots: dragged back (px at their tips); pooled on the floor (0–1, spent). */
  trail: number;
  droop: number;
  /** The root arm: [fist x, fist y, bend x, bend y] (frame px, the fist stays where it is put); [] = none. */
  arm: readonly number[];
  /** The thorn whips: [angle° (0 = forward, 90 = up), curl (radians at the tip; + lags a downward lash), length 0–1]. */
  lash: readonly number[];
  glint: string;
  fade: number;
  shut: boolean;
  ph: number;
};

const BASE: OPose = { bx: 0, by: 0, sq: 0, rot: -6, spin: 0, beat: 0, glow: 0.4, open: 0, eyes: 1, trail: 0, droop: 0, arm: [], lash: [], glint: '', fade: 0, shut: false, ph: 0 };

type Pt = readonly [number, number];
type Seg = readonly [Pt, Pt];

/** The antlers (px from the orb's centre, before `rot`): a beam and its tines; the far one is drawn behind the orb. */
const ANTLER: { near: { beam: readonly Pt[]; tines: readonly Seg[] }; far: { beam: readonly Pt[]; tines: readonly Seg[] } } = {
  near: { beam: [[7, -23], [15, -32], [21, -42], [22, -53]], tines: [[[15, -32], [27, -34]], [[20, -40], [31, -45]], [[22, -48], [30, -56]]] },
  far: { beam: [[-8, -23], [-16, -32], [-23, -41], [-25, -52]], tines: [[[-16, -32], [-28, -33]], [[-22, -39], [-33, -43]], [[-24, -47], [-33, -54]]] },
};
/** The cage's strands: great circles (normals) and their half-widths (on the unit sphere). */
const STRANDS: readonly { n: readonly [number, number, number]; w: number }[] = [
  { n: [1, 0.25, 0.3], w: 0.13 },
  { n: [0.15, 1, 0.35], w: 0.12 },
  { n: [0.75, -0.65, 0.45], w: 0.11 },
  { n: [-0.7, -0.6, 0.5], w: 0.11 },
  { n: [0.9, 0.55, -0.6], w: 0.06 },
].map((s) => {
  const l = Math.hypot(...s.n);
  return { n: [s.n[0]! / l, s.n[1]! / l, s.n[2]! / l] as const, w: s.w };
});
/** The roots beneath: the angle (degrees) where each leaves the orb, its length and its thickness. */
const ROOTS: readonly (readonly [number, number, number])[] = [
  [-158, 15, 1.7], [-136, 24, 2.1], [-114, 31, 2.4], [-92, 36, 2.7], [-70, 33, 2.4], [-47, 25, 2.1], [-24, 15, 1.7],
];

const LV = ((): readonly [number, number, number] => {
  const v = [0.5, -0.72, 0.48];
  const n = Math.hypot(v[0]!, v[1]!, v[2]!);
  return [v[0]! / n, v[1]! / n, v[2]! / n];
})();
const hash = (x: number, y: number): number => {
  let h = Math.imul(x * 374761393 + y * 668265263, 1274126177);
  h ^= h >>> 13;
  h = Math.imul(h, 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** A shape tested only inside its box (the kit scans the whole canvas per part). */
const box = (s: Sdf, x0: number, y0: number, x1: number, y1: number): Sdf => (x, y) => (x < x0 || x > x1 || y < y0 || y > y1 ? 99 : s(x, y));
const cap = (ax: number, ay: number, bx: number, by: number, ra: number, rb = ra): Sdf => {
  const m = Math.max(ra, rb) + 2;
  return box(sdf.capsule(ax, ay, bx, by, ra, rb), Math.min(ax, bx) - m, Math.min(ay, by) - m, Math.max(ax, bx) + m, Math.max(ay, by) + m);
};
const bez = (a: Pt, k: Pt, b: Pt, t: number): [number, number] => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * k[0] + t * t * b[0], u * u * a[1] + 2 * u * t * k[1] + t * t * b[1]];
};

// Shading (the kit's light: above and in front).
const wood = (l: Lit): number => (l.rim > 0.6 && l.d > -1.1 ? T2 : l.light > 0.55 ? W1 : l.light > 0.25 ? W0 : V1);
const woodFar = (l: Lit): number => (l.rim > 0.7 && l.d > -1.1 ? T1 : l.light > 0.5 ? W0 : V1);
const grow = (p2: boolean, far: boolean) => (l: Lit): number => {
  const rim = l.rim > 0.55 && l.d > -1.1;
  if (p2) return rim ? E1 : l.light > 0.45 ? E0 : far ? RD : RM;
  if (far) return rim ? T2 : l.light > 0.5 ? T1 : T0;
  return rim ? T3 : l.light > 0.45 ? T2 : T1;
};
const ghost = (l: Lit): number => (l.rim > 0.65 && l.d > -1.1 ? T1 : l.light > 0.6 ? V1 : O);
const gold = (l: Lit): number => (l.rim > 0.6 && l.d > -1 ? GL : l.light > 0.4 ? E1 : E0);

function paint(p: OPose, p2: boolean): string[] {
  const cv = new Canvas(W, H);
  const cx = CX + p.bx;
  const cy = CY + p.by;
  const rx = R * (1 + 0.5 * p.sq);
  const ry = R * (1 - p.sq);
  const hot = p2 || p.glow > 0.85;
  const cr = Math.cos(rad(p.rot));
  const sr = Math.sin(rad(p.rot));
  /** A point of the crown (px from the orb's centre) turned by `rot`, squashed with the orb. */
  const crown = (x: number, y: number): [number, number] => {
    const yy = y * (ry / R);
    return [cx + x * cr - yy * sr, cy + x * sr + yy * cr];
  };
  const set = (x: number, y: number, k: number): void => void cv.set(Math.round(x), Math.round(y), k);
  const behind = (x: number, y: number, k: number): void => {
    const X = Math.round(x);
    const Y = Math.round(y);
    if (cv.get(X, Y) === 0) cv.set(X, Y, k);
  };

  // ---- The far antler, behind the orb.
  const antler = (a: { beam: readonly Pt[]; tines: readonly Seg[] }, far: boolean): Pt[] => {
    const tips: Pt[] = [];
    const n = a.beam.length - 1;
    const segs: Sdf[] = [];
    for (let i = 0; i < n; i++) {
      const [x0, y0] = crown(...a.beam[i]!);
      const [x1, y1] = crown(...a.beam[i + 1]!);
      const ra = 2.8 - i * 0.55;
      segs.push(cap(x0, y0, x1, y1, ra, ra - 0.5));
    }
    tips.push(crown(...a.beam[n]!));
    for (const [s0, s1] of a.tines) {
      const [x0, y0] = crown(...s0);
      const [x1, y1] = crown(...s1);
      segs.push(cap(x0, y0, x1, y1, 1.7, 0.9));
      tips.push([x1, y1]);
    }
    cv.part(sdf.union(...segs), grow(p2, far), { depth: 2.5 });
    // Heartwood at the base, waking into light above it.
    cv.part(segs[0]!, far ? woodFar : wood, { depth: 2.5, onPaint: true });
    return tips;
  };
  const farTips = antler(ANTLER.far, true);

  // ---- The roots beneath (behind the orb): they hang, sway, trail back, fray into light; spent, they pool.
  ROOTS.forEach(([deg, L, th], k) => {
    const a = rad(deg);
    const ox = Math.cos(a);
    const oy = -Math.sin(a);
    const sx = cx + ox * rx * 0.86;
    const sy = cy + oy * ry * 0.86;
    const N = 11;
    const pts: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      let x = sx + ox * 7 * s + (Math.sin(p.ph + k * 1.7 + s * 2.8) * 3.4 + Math.sin(2 * p.ph + k + s * 6) * 0.8) * s - p.trail * s ** 1.4;
      let y = sy + L * (1 - 0.35 * p.droop) * s + oy * 3 * s;
      if (y > 125) {
        x += (y - 125) * (ox < 0 ? -1 : 1) * 1.2;
        y = 125;
      }
      pts.push([x, y]);
    }
    const seg = (i: number): Sdf => cap(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], th * (1 - 0.72 * (i / N)), th * (1 - 0.72 * ((i + 1) / N)));
    cv.part(sdf.union(...Array.from({ length: N }, (_, i) => seg(i))), ghost, { depth: 2.5 });
    // Fraying into light toward the tip.
    for (let i = 7; i < N; i++) {
      const tip = i >= 10 ? (p2 ? E1 : T2) : i >= 9 ? (p2 ? E0 : T1) : p2 ? RD : T0;
      cv.part(seg(i), () => tip, { depth: 1, onPaint: true });
    }
  });

  // ---- The orb: a cage of briar strands (great circles), hollow; the heart beats through its open front.
  const hs = 8.6 * (1 + 0.16 * p.beat);
  const hx = cx + 9;
  const hy = cy + 4;
  const heartS = sdf.smooth(1.5, sdf.circle(hx - 0.48 * hs, hy - 0.22 * hs, 0.56 * hs), sdf.circle(hx + 0.48 * hs, hy - 0.22 * hs, 0.56 * hs), sdf.poly([[hx - 1.0 * hs, hy - 0.08 * hs], [hx + 1.0 * hs, hy - 0.08 * hs], [hx, hy + 0.98 * hs]]));
  const cs = Math.cos(rad(p.spin));
  const sn = Math.sin(rad(p.spin));
  const strand = (X: number, Y: number, Z: number): number => {
    const x = X * cs + Z * sn;
    const z = -X * sn + Z * cs;
    let best = -1;
    for (const s of STRANDS) {
      const d = Math.abs(x * s.n[0] + Y * s.n[1] + z * s.n[2]) / s.w;
      if (d < 1 && (best < 0 || d < best)) best = d;
    }
    return best;
  };
  const OD = [0.4, -0.12, 0.909] as const;
  const openCos = Math.cos(rad(33 + 18 * p.open));
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const u = (x + 0.5 - cx) / rx;
      const v = (y + 0.5 - cy) / ry;
      const q = u * u + v * v;
      if (q >= 1) continue;
      const w = Math.sqrt(1 - q);
      const open = u * OD[0] + v * OD[1] + w * OD[2] > openCos;
      const sf = open ? -1 : strand(u, v, w);
      let k: number;
      if (sf >= 0) {
        // A strand: round (darker at its edges), lit from above-front; ghost-light on the silhouette's lit side.
        const lam = u * LV[0] + v * LV[1] + w * LV[2] - 0.25 * sf * sf;
        const limb = w < 0.3 && u * LV[0] + v * LV[1] > 0.2;
        k = sf > 0.8 ? O : limb ? (p2 && v < -0.2 ? E0 : T2) : lam > 0.55 ? W1 : lam > -0.1 ? W0 : V1;
      } else {
        const dh = heartS(x + 0.5, y + 0.5);
        if (dh < 0) {
          // The heart: rose, coral toward its core, a blush light on its upper lobe; it blazes when it swells.
          const kx = (x + 0.5 - hx) / hs;
          const ky = (y + 0.5 - (hy + 0.1 * hs)) / hs;
          const kd = Math.hypot(kx, ky);
          const lobe = Math.hypot(x + 0.5 - (hx - 0.55 * hs), y + 0.5 - (hy - 0.42 * hs)) < 0.22 * hs;
          if (dh > -1.1) k = p2 ? RM : P1;
          else if (kd < 0.22 && p.glow > 0.55) k = p2 || hot ? GL : BN;
          else if (lobe) k = p2 ? E1 : BN;
          else if (kd < 0.5) k = p2 ? E1 : RM;
          else k = p2 ? E0 : RD;
        } else if (dh < 1.4 && p.glow > 0.2) k = p2 ? RD : P1;
        else {
          // The hollow: a violet dark, warmed by the heart near it, ghost-lit along the silhouette.
          const lam = u * LV[0] + v * LV[1] + w * LV[2];
          const edge = w < 0.28 && u * LV[0] + v * LV[1] > 0.3;
          k = dh < 3.5 && p.glow > 0.3 ? P1 : edge ? (p2 ? RD : T1) : lam > 0.55 ? V1 : O;
        }
      }
      cv.set(x, y, k);
    }
  // Thorns where the strands meet the silhouette, swept back.
  for (const s of STRANDS) {
    const nx = cs * s.n[0] - sn * s.n[2];
    const ny = s.n[1];
    const nl = Math.hypot(nx, ny) || 1;
    for (const sg of [1, -1]) {
      const u = (-ny / nl) * sg;
      const v = (nx / nl) * sg;
      let dx = u - 0.38;
      let dy = v - 0.05;
      const dl = Math.hypot(dx, dy) || 1;
      dx /= dl;
      dy /= dl;
      const bx0 = cx + u * (rx - 1.5);
      const by0 = cy + v * (ry - 1.5);
      const tx = bx0 + dx * 6;
      const ty = by0 + dy * 6;
      const px = -dy * 1.8;
      const py = dx * 1.8;
      const tri = sdf.poly([[bx0 + px, by0 + py], [bx0 - px, by0 - py], [tx, ty]]);
      cv.part(box(tri, Math.min(bx0, tx) - 4, Math.min(by0, ty) - 4, Math.max(bx0, tx) + 4, Math.max(by0, ty) + 4), wood, { depth: 1.5 });
    }
  }

  // ---- The crown of gold leaves and the near antler.
  for (const [deg, l] of [[118, 5], [104, 7], [90, 8], [76, 7], [62, 5]] as const) {
    const a = rad(deg);
    const [b0x, b0y] = crown(Math.cos(a) * (R - 2.5), -Math.sin(a) * (R - 2.5));
    const [t0x, t0y] = crown(Math.cos(a) * (R + l), -Math.sin(a) * (R + l));
    const ux = t0x - b0x;
    const uy = t0y - b0y;
    const ul = Math.hypot(ux, uy) || 1;
    const qx = (-uy / ul) * 2;
    const qy = (ux / ul) * 2;
    const leaf = sdf.poly([[b0x + qx, b0y + qy], [b0x + ux * 0.45 + qx * 1.1, b0y + uy * 0.45 + qy * 1.1], [t0x, t0y], [b0x + ux * 0.45 - qx * 1.1, b0y + uy * 0.45 - qy * 1.1], [b0x - qx, b0y - qy]]);
    cv.part(box(leaf, Math.min(b0x, t0x) - 4, Math.min(b0y, t0y) - 4, Math.max(b0x, t0x) + 4, Math.max(b0y, t0y) + 4), gold, { depth: 1.5 });
  }
  const nearTips = antler(ANTLER.near, false);

  // ---- The root arm and its fist of knotted wood.
  let fist: Pt | null = null;
  if (p.arm.length === 4) {
    const F: Pt = [p.arm[0]!, p.arm[1]!];
    const K: Pt = [p.arm[2]!, p.arm[3]!];
    // It grows from the cage's lower front, clear of the heart.
    const S: Pt = [cx + Math.cos(rad(-32)) * rx * 0.8, cy - Math.sin(rad(-32)) * ry * 0.8];
    const N = 14;
    const pts = Array.from({ length: N + 1 }, (_, i) => bez(S, K, F, i / N));
    cv.part(sdf.union(...Array.from({ length: N }, (_, i) => cap(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], 6.4 - 2.2 * (i / N), 6.4 - 2.2 * ((i + 1) / N)))), wood, { depth: 4 });
    // A vein of the heart's fire along the arm.
    if (p.glow > 0.5)
      for (let i = 6; i < 52; i++) {
        const [x, y] = bez(S, K, F, i / 60);
        if (cv.get(Math.round(x), Math.round(y)) !== 0) set(x, y, p2 ? E1 : E0);
      }
    // The fist: three knots, and root-fingers splayed along its blow.
    const [px0, py0] = pts[N - 2]!;
    let dx = F[0] - px0;
    let dy = F[1] - py0;
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl;
    dy /= dl;
    for (const sp of [-0.6, 0, 0.6]) {
      const ca = Math.cos(sp);
      const sa = Math.sin(sp);
      const fx = dx * ca - dy * sa;
      const fy = dx * sa + dy * ca;
      cv.part(cap(F[0] + fx * 5, F[1] + fy * 5, F[0] + fx * 12, F[1] + fy * 12, 2.6, 1.1), wood, { depth: 1.5 });
    }
    const knot = sdf.smooth(2.5, sdf.circle(F[0] - 3.5, F[1] - 2.5, 6.5), sdf.circle(F[0] + 3.5, F[1] - 3, 6), sdf.circle(F[0] + 1, F[1] + 3, 6.3));
    cv.part(box(knot, F[0] - 12, F[1] - 12, F[0] + 12, F[1] + 12), wood, { depth: 4 });
    fist = F;
  }

  // ---- The thorn whips.
  let lashTip: Pt | null = null;
  if (p.lash.length === 3) {
    const [deg, curl, len] = p.lash as [number, number, number];
    for (const [da, lk, ck] of [[-16, 0.74, 1.25], [0, 1, 1]] as const) {
      const a0 = rad(deg + da);
      const S: Pt = [cx + Math.cos(a0) * rx * 0.9, cy - Math.sin(a0) * ry * 0.9];
      const L = 47 * len * lk;
      const N = 16;
      const pts: [number, number][] = [];
      let x = S[0];
      let y = S[1];
      for (let i = 0; i <= N; i++) {
        const s = i / N;
        if (i > 0) {
          const a = a0 + curl * ck * s * s;
          x += (Math.cos(a) * L) / N;
          y -= (Math.sin(a) * L) / N;
        }
        pts.push([x, y]);
      }
      const seg = (i: number): Sdf => cap(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], 3 - 1.9 * (i / N), 3 - 1.9 * ((i + 1) / N));
      cv.part(sdf.union(...Array.from({ length: N }, (_, i) => seg(i))), wood, { depth: 2 });
      for (let i = 11; i < N; i++) cv.part(seg(i), () => (i >= 14 ? (p2 ? E1 : T3) : p2 ? E0 : T2), { depth: 1, onPaint: true });
      // Thorns along it, alternating sides, pale.
      for (const [i, sd] of [[4, 1], [6, -1], [8, 1], [10, -1], [12, 1]] as const) {
        const [x0, y0] = pts[i]!;
        const [x1, y1] = pts[i + 1]!;
        const tl = Math.hypot(x1 - x0, y1 - y0) || 1;
        const nx = (-(y1 - y0) / tl) * sd;
        const ny = ((x1 - x0) / tl) * sd;
        const r0 = 2.6 - 1.7 * (i / N);
        set(x0 + nx * (r0 + 0.6), y0 + ny * (r0 + 0.6), W0);
        set(x0 + nx * (r0 + 1.6) - (x1 - x0) / tl, y0 + ny * (r0 + 1.6) - (y1 - y0) / tl, BN);
      }
      if (da === 0) lashTip = pts[N]!;
    }
  }

  // ---- The outline, then what lies behind: the halo, the far leaves, the motes.
  cv.tidy({ spurs: false });
  cv.outline(O);
  // A broken halo turning behind it, its nodes brighter.
  const halo = R + 10;
  for (let i = 0; i < 200; i++) {
    const a = (i / 200) * TAU;
    const seg = (i + Math.round(p.ph * 6)) % 25;
    if (seg > 17) continue;
    behind(cx + Math.cos(a) * halo, cy - 2 + Math.sin(a) * (halo - 1), seg < 3 ? (p2 ? E1 : T2) : p2 ? E0 : T1);
  }
  const leaves: [number, number, number, boolean][] = [];
  for (let k = 0; k < 3; k++) {
    const a = p.ph + (k * TAU) / 3;
    const ex = Math.cos(a) * (R + 14);
    const ey = Math.sin(a) * 7 - 6;
    leaves.push([cx + ex * 0.98 - ey * 0.17, cy + ex * 0.17 + ey * 0.98, k, Math.sin(a) > 0]);
  }
  const leaf = (x: number, y: number, k: number, front: boolean): void => {
    const pix: [number, number, number][] = [[0, 0, p2 ? E1 : k === 1 ? RM : E1], [1, 0, p2 ? E0 : k === 1 ? RD : E0], [1, -1, p2 ? E1 : k === 1 ? RM : E1], [2, -1, p2 ? E0 : k === 1 ? RD : E0], [-1, 1, O]];
    for (const [dx, dy, col] of pix) (front ? set : behind)(x + dx, y + dy, col);
  };
  for (const [x, y, k, front] of leaves) if (!front) leaf(x, y, k, false);
  for (let k = 0; k < 6; k++) {
    const t = (p.ph / TAU + hash(k, 3)) % 1;
    behind(cx + (hash(k, 7) - 0.5) * 76 + Math.sin(p.ph + k) * 2, cy + 40 - t * 92, p2 ? (k % 2 ? E1 : E0) : k % 2 ? T3 : T2);
  }

  // ---- The eyes above the heart: thin, slanted, burning.
  if (!p.shut && p.eyes > 0.1) {
    const ey = Math.round(cy - 13 + p.sq * 6);
    const lx = Math.round(cx + 1);
    const rxx = Math.round(cx + 15);
    const lit = p2 ? E0 : T2;
    const core = p2 ? GL : T3;
    if (p.eyes > 0.6) {
      // Slits slanted down toward each other: a glare.
      for (const [dx, dy, k] of [[-1, -1, 0], [0, -1, 0], [0, 0, 1], [1, 0, 1], [2, 0, 1], [2, 1, 0], [3, 1, 0]] as const) set(lx + dx, ey + dy, k ? core : lit);
      for (const [dx, dy, k] of [[-1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [2, 0, 1], [2, -1, 0], [3, -1, 0]] as const) set(rxx + dx, ey + dy, k ? core : lit);
    } else {
      for (const dx of [0, 1, 2]) {
        set(lx + dx, ey + 1, p2 ? E0 : T2);
        set(rxx + dx, ey + 1, p2 ? E0 : T2);
      }
    }
  }
  // A heart of ember in the fist's knot.
  if (fist && p.glow > 0.5) {
    const F = fist;
    const art = ['.#.#.', '#####', '.###.', '..#..'];
    art.forEach((row, j) => [...row].forEach((ch, i) => ch === '#' && set(F[0] - 2 + i, F[1] - 2 + j, j === 1 && i === 1 ? (p2 ? GL : E1) : p2 ? E1 : E0)));
  }
  // Blossoms and lit tips on the antlers.
  for (const [x, y] of [...farTips, ...nearTips]) set(x, y, p2 ? E1 : T3);
  for (const [x, y] of [nearTips[2]!, farTips[1]!]) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (cv.get(Math.round(x + dx), Math.round(y + dy)) !== 0) set(x + dx, y + dy, p2 ? E0 : RM);
    set(x, y, p2 ? GL : E1);
  }
  for (const [x, y, k, front] of leaves) if (front) leaf(x, y, k, true);

  // ---- The glint (the windup's last frames).
  const g: Pt | null = p.glint === 'fist' ? fist : p.glint === 'lash' ? lashTip : p.glint === 'heart' ? [hx, hy] : null;
  if (g) {
    const gx = Math.round(g[0]);
    const gy = Math.round(g[1]);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) set(gx + dx, gy + dy, GL);
  }

  // ---- Phase 2: an ember rim along its top edges.
  if (p2) {
    const src = cv.px.slice();
    for (let y = 1; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = src[y * W + x]!;
        if (v === O && src[(y - 1) * W + x] === 0 && y < cy + 4) cv.set(x, y, E0);
      }
  }
  // ---- The death: it comes apart into light.
  if (p.fade > 0)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const h = hash(x, y);
        if (h < p.fade) cv.set(x, y, 0);
        else if (h < p.fade + 0.05 && cv.get(x, y) !== 0) cv.set(x, y, p2 ? E1 : T3);
      }
  return cv.rows();
}

// ---- Clips (frames at the def's fps; key times are frame indices). Looping clips run `ph` once round per loop.
type Clip = string[][];
const idx = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const clip = (keys: readonly Key<OPose>[], n: number, p2: boolean, loop?: boolean): Clip =>
  sample(BASE, keys, idx(n), loop ? { period: n } : undefined).map((q, i) => paint({ ...q, ph: loop ? (TAU * i) / n : i * 0.7 }, p2));
/** The float: the orb sinks and rises 3 px over a loop; the heart's beat (a double beat, then rest). */
const BOB = [0, 1, 2, 3, 3, 2, 1, 0];
const LUB = [1, 0.3, 0.75, 0.1, 0, 0, 0, 0];

// The slam: the arm sprouts, rises with its fist high over him, arcs over and smashes the earth 3 tiles ahead (48 px:
// the fist's knuckles on the floor), rooted through the recovery.
const SPROUT: Partial<OPose> = { arm: [106, 64, 100, 62] };
const RAISED: Partial<OPose> = { arm: [114, 14, 124, 46], bx: -3, by: -3, rot: -12, spin: -6, glow: 0.8, trail: 3 };
const OVER: Partial<OPose> = { arm: [144, 56, 138, 20], bx: 0, by: -2, rot: -2, spin: 4, glow: 1, trail: 2 };
const IMPACT: Partial<OPose> = { arm: [128, 117, 136, 64], bx: 3, by: 3, sq: 0.08, rot: 8, spin: 8, glow: 1, trail: 0 };
// The sweep: the whips coil back over him, then lash forward, high to low.
const REAR: Partial<OPose> = { lash: [150, -0.7, 1], bx: -3, rot: -14, spin: -8, trail: 2 };
const LASH = (deg: number, curl: number): Partial<OPose> => ({ lash: [deg, curl, 1], bx: deg < 60 ? 2 : 0, rot: deg < 60 ? 4 : -6, spin: deg < 60 ? 6 : -2, trail: 3 });
// The call of the Wild Hunt: risen, the cage parted, the heart swollen and blazing.
const CALL: Partial<OPose> = { by: -6, sq: -0.04, open: 1, beat: 1, glow: 1, rot: -10, eyes: 1, trail: 1 };

function build(p2: boolean): Record<string, Clip> {
  const out: Record<string, Clip> = {};
  const glow0 = p2 ? 0.7 : 0.4;
  // Idle: it floats (a slow bob), the heart beating twice and resting, the cage turning a little, the roots swaying.
  out['idle'] = idx(8).map((i) => {
    const ph = (TAU * i) / 8;
    return paint({ ...BASE, by: BOB[i]!, beat: LUB[i]!, glow: glow0 + 0.3 * LUB[i]!, spin: 4 * Math.sin(ph), rot: -6 + 2 * Math.sin(ph), ph }, p2);
  });
  // The glide: the crown swept back, the roots streaming behind.
  out['move'] = idx(8).map((i) => {
    const ph = (TAU * i) / 8;
    return paint({ ...BASE, bx: 2, by: BOB[i]!, beat: LUB[i]! * 0.6, glow: glow0, rot: -14 + Math.sin(ph), spin: 6 * Math.sin(ph), trail: 8 + 2 * Math.sin(ph), ph }, p2);
  });
  // The slam's windup (12 @ 17 ≈ 84): the arm sprouts, rises, strains (a tremble), the glint on the fist last.
  out['slamWindup'] = clip([
    { at: 0, pose: { ...SPROUT, glow: glow0 } },
    { at: 3, pose: { arm: [110, 40, 112, 60], by: -1, rot: -8, glow: 0.6 }, ease: ease.out },
    { at: 7, pose: { ...RAISED }, ease: ease.inOut },
    { at: 9, pose: { bx: -2 } },
    { at: 10, pose: { bx: -4, glint: 'fist' } },
    { at: 11, pose: { bx: -3, glint: 'fist' } },
  ], 12, p2);
  // The slam (6 @ 20 = 36): over (frame 0), the impact (frame 1: the fist lands at tick 8), held, settling.
  out['slam'] = clip([
    { at: 0, pose: { ...RAISED, ...OVER } },
    { at: 1, pose: { ...IMPACT, beat: 1 }, ease: ease.outExpo },
    { at: 2, pose: { sq: 0.04, by: 2, beat: 0.4 } },
    { at: 5, pose: { sq: 0, by: 2, glow: 0.6, beat: 0 } },
  ], 6, p2);
  // The Double Slam (11 @ 20 = 66): the blow, the arm torn free and raised again (the turn at 18) with a glint, the
  // second blow (from 36, landing at 44 = frame 7), held.
  out['reslam'] = clip([
    { at: 0, pose: { ...RAISED, ...OVER } },
    { at: 1, pose: { ...IMPACT, beat: 1 }, ease: ease.outExpo },
    { at: 2, pose: { sq: 0.04, by: 2 } },
    { at: 4, pose: { ...RAISED, sq: 0, glint: '' }, ease: ease.out },
    { at: 5, pose: { glint: 'fist' } },
    { at: 6, pose: { ...OVER, glint: '' }, ease: ease.in },
    { at: 7, pose: { ...IMPACT, beat: 1 }, ease: ease.outExpo },
    { at: 8, pose: { sq: 0.04, by: 2, beat: 0.4 } },
    { at: 10, pose: { sq: 0, by: 2, glow: 0.6, beat: 0 } },
  ], 11, p2);
  // The recovery (8 @ 5, looped): the fist rooted in the earth; the orb heaves at it (its guard is down).
  out['recover'] = clip([
    { at: 0, pose: { ...IMPACT, sq: 0, glow: glow0, beat: 0.6 } },
    { at: 2, pose: { arm: [128, 117, 132, 60], bx: 1, by: 1, rot: 4, sq: 0.03, beat: 0 } },
    { at: 4, pose: { arm: [128, 117, 128, 56], bx: -1, by: 0, rot: 0, sq: -0.03, beat: 0.6 } },
    { at: 6, pose: { arm: [128, 117, 132, 60], bx: 1, by: 2, rot: 6, sq: 0.02, beat: 0 } },
  ], 8, p2, true);
  // The sweep's windup (12 @ 18 ≈ 78): the whips grow and coil back over him, braced; the glint on the main whip last.
  out['cleaveWindup'] = clip([
    { at: 0, pose: { lash: [30, 0.4, 0.25], glow: glow0 } },
    { at: 5, pose: { ...REAR }, ease: ease.out },
    { at: 9, pose: { lash: [158, -0.8, 1], bx: -4, rot: -16 } },
    { at: 10, pose: { bx: -2, glint: 'lash' } },
    { at: 11, pose: { bx: -3, glint: 'lash' } },
  ], 12, p2);
  // The Thorn Lash (8 @ 36 ≈ 26): the whips through the arc in front (the hit from tick 8 to 20 = frames 2.4–6).
  out['cleave'] = clip([
    { at: 0, pose: { ...REAR } },
    { at: 1, pose: LASH(100, 0.9), ease: ease.in },
    { at: 2, pose: LASH(52, 0.9) },
    { at: 3, pose: LASH(22, 0.8) },
    { at: 4, pose: LASH(-8, 0.7) },
    { at: 5, pose: LASH(-36, 0.5) },
    { at: 6, pose: LASH(-50, 0.2), ease: ease.out },
    { at: 7, pose: LASH(-46, 0.05) },
  ], 8, p2);
  // The Backhand (15 @ 30 = 60): the lash, the whips torn back up with the turn (16) and a glint, the second lash
  // from 32 (frame 8).
  out['recleave'] = clip([
    { at: 0, pose: { ...REAR } },
    { at: 1, pose: LASH(100, 0.9), ease: ease.in },
    { at: 2, pose: LASH(50, 0.9) },
    { at: 3, pose: LASH(10, 0.8) },
    { at: 4, pose: LASH(-30, 0.6) },
    { at: 5, pose: LASH(-48, 0.2) },
    { at: 6, pose: { ...LASH(60, -0.8) }, ease: ease.out },
    { at: 7, pose: { ...REAR, glint: 'lash' }, ease: ease.out },
    { at: 8, pose: { ...REAR, glint: '' } },
    { at: 9, pose: LASH(100, 0.9), ease: ease.in },
    { at: 10, pose: LASH(50, 0.9) },
    { at: 11, pose: LASH(10, 0.8) },
    { at: 12, pose: LASH(-30, 0.6) },
    { at: 13, pose: LASH(-50, 0.2) },
    { at: 14, pose: LASH(-46, 0.05) },
  ], 15, p2);
  // After the sweep (8 @ 8, looped): the whips drawn in, the orb low and breathing, the eyes narrowed.
  out['rest'] = idx(8).map((i) => {
    const ph = (TAU * i) / 8;
    return paint({ ...BASE, by: 2 + Math.round(Math.sin(ph)), beat: LUB[i]! * 0.5, glow: glow0, eyes: 0.5, rot: -2 + 2 * Math.sin(ph), spin: 3 * Math.sin(ph), trail: 1, ph }, p2);
  });
  // The call's windup (12 @ 15 = 96): it rises, the cage parting, the heart swelling; the glint on the heart last.
  out['decreeWindup'] = clip([
    { at: 0, pose: { glow: glow0 } },
    { at: 2, pose: { by: 2, sq: 0.05, beat: 0.4, open: 0.2 }, ease: ease.out },
    { at: 7, pose: { ...CALL }, ease: ease.inOut },
    { at: 9, pose: { bx: 1 } },
    { at: 10, pose: { bx: -1, glint: 'heart' } },
    { at: 11, pose: { bx: 0, glint: 'heart' } },
  ], 12, p2);
  // The call (6 @ 10, looped): it holds the silent call, trembling, the heart pounding.
  out['decree'] = idx(6).map((i) => paint({ ...BASE, ...CALL, bx: [0, 1, 0, -1, 0, 1][i]!, beat: i % 2 ? 0.55 : 1, spin: 3 * Math.sin((TAU * i) / 6), ph: (TAU * i) / 6 }, p2));
  // Spent (8 @ 6, looped): sunk to the floor, the roots pooled, the heart faint, the eyes half shut (guard open).
  out['spent'] = idx(8).map((i) => {
    const b = [0, 1, 1, 2, 2, 1, 1, 0][i]!;
    return paint({ ...BASE, by: 10 + b, sq: 0.05, droop: 1, glow: glow0 * 0.4, beat: i === 0 ? 0.5 : 0, eyes: 0.4, rot: 12, spin: 2 * b, ph: (TAU * i) / 8 }, p2);
  });
  return out;
}

const one = build(false);
const two = build(true);
const clips: Record<string, Clip> = {};
for (const [k, v] of Object.entries(one)) {
  clips[k] = v;
  clips[`${k}2`] = two[k]!;
}
// The roar (10 @ 14 ≈ 85): the wild wakes. It sinks, then rears up, the cage bursting open (phase 2 from frame 5).
const ROAR: Key<OPose>[] = [
  { at: 0, pose: { by: 3, sq: 0.06, glow: 0.6 } },
  { at: 3, pose: { by: -6, sq: -0.06, open: 1, beat: 1, glow: 1, rot: -16, spin: -10, trail: 2 }, ease: ease.out },
  { at: 5, pose: { bx: 1 } },
  { at: 6, pose: { bx: -1 } },
  { at: 7, pose: { bx: 1 } },
  { at: 9, pose: { bx: 0, by: -3, sq: 0, open: 0.5, beat: 0.5, rot: -8 } },
];
clips['roar'] = sample(BASE, ROAR, idx(10)).map((q, i) => paint({ ...q, ph: i * 0.7 }, i >= 5));
// The death (6 @ 36): the heart flares, the orb sinks and comes apart into light.
const DEATH: Key<OPose>[] = [
  { at: 0, pose: { open: 1, beat: 1, glow: 1 } },
  { at: 2, pose: { by: 6, sq: 0.08, rot: 10, droop: 0.6, fade: 0.15 } },
  { at: 5, pose: { by: 14, sq: 0.1, rot: 18, droop: 1, glow: 0, shut: true, fade: 0.8 } },
];
clips['death'] = sample(BASE, DEATH, idx(6)).map((q, i) => paint({ ...q, ph: i * 0.7 }, true));

const sheet: GridSheet = { id: 'court-king-heartwood', palette, frameW: W, frameH: H, clips };

export default sheet;
