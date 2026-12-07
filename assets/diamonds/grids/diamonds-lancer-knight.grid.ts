/**
 * Lancer Knight (DESIGN_BIBLE §13.4, L 56×52; the variant table in progress/P3-DIAMONDS.md; P3-DI-T28 redrawn as a man
 * on his horse and re-animated on the kit, the user: "change the knights so theyre more human"): a knight on an iron-
 * grey destrier, the horse under a long caparison with a gold hem, a steel chanfron on its face, a dark mane and tail;
 * the rider in plate under a tabard, his bascinet's visor raised so his face shows (rose-gold skin, an eye, a nose),
 * a plume from the crown, his lance upright at rest and couched for the charge. 96×76 frames, facing right, the hooves
 * on the bottom row, the body's centre on the frame's centre column; the couched lance's point reaches 46 px forward,
 * 26 px over the hooves (the brain's `LANCER.lance`).
 *
 * Each frame is painted from a pose (`LkPose`) with the animation kit (`assets/core/animkit.ts`), as the Squire and the
 * Shieldbearer are: the horse's four legs on two-bone IK (knees forward, hocks back; the far pair a shade darker),
 * its body, neck and head turning about the hindquarters, the withers and the poll; the caparison over all, its hem
 * fluttering at speed; the rider seated on the saddle (or thrown from it), leaning about his hips, his near leg in the
 * stirrup, the far hand on the reins; the lance on its own layer (the grip slides along the shaft; `pin` holds its
 * point still in a wall or a charge) under the near arm; then the 1-px ink outline, the eyes and the glint.
 * Variants (one sheet, camelCase clips):
 *   - `lancer` (base clips): an azure caparison and tabard, gold lozenges, a white plume, a dark beard; an azure pennon
 *     on the lance (it hangs at rest and streams in the charge).
 *   - `jouster` (`…Jouster` clips): crimson-and-gold barding (three gold lozenges, a gold hem and crest band), a crimson
 *     tabard, a gold plume, clean-shaven; a tourney lance painted in crimson and gold bands.
 * Clips per variant, fitted to the brain's stages (120 Hz ticks; the def's fps): idle 6 (breath, a tail swish), move 8
 * (a four-beat walk), windup 9 (the horse tosses its head and paws, the lance lifts, swings down and couches with a
 * settle: the glint on the last frame, from tick 88 of 96), attack 6 (the gallop, the lance couched and level), stuck 4
 * (the point in a wall: the horse braced, straining back, the rider hauling), wheel 6 (the horse rears and comes down
 * facing back, the lance couched again: the glint from tick 50 of 54), recover 6 (the halt: haunches under, a skid,
 * the head flung up, the lance lifted; within the 60 ticks), death 6 (the lancer's horse buckles to its knees and he
 * slumps over its neck; the jouster's rears and he is thrown off the back). `hurt` 2 is the lancer's (the framework
 * plays `hurt` for every variant; a brute is never staggered).
 * 16 colours: `DIAMONDS` steel ×4, azure ×2, herald gold ×2, crimson ×2, bark ×3 (mane, saddle, lance, beard, the
 * skin's shade), rose-gold (the skin) + the universal ink and glint.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, ramp, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 96;
const H = 76;
const G = 76;
const r = DIAMONDS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('steel', 1), c('steel', 2), c('steel', 3), c('steel', 4),
  c('azure', 0), c('azure', 1), c('heraldGold', 0), c('heraldGold', 1), c('foliage', 1), c('foliage', 2),
  c('bark', 1), c('bark', 2), c('bark', 3), c('roseGold', 0), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const S1 = 2;
const S2 = 3;
const S3 = 4;
const S4 = 5;
const A0 = 6;
const A1 = 7;
const G0 = 8;
const G1 = 9;
const CD = 10;
const CR = 11;
const B1 = 12;
const B2 = 13;
const B3 = 14;
const SK = 15;
const GL = 16;

export type LkVariant = 'lancer' | 'jouster';

export type LkPose = {
  /** The horse: offset (px), pitch about the hindquarters (degrees, + nose up), the neck about the withers (+ up), the head about the poll (+ tucked). */
  hx: number;
  hy: number;
  pitch: number;
  neck: number;
  nod: number;
  /** Hooves [dx from rest, lift] (frame px): fore near / far, hind near / far. */
  fn: readonly number[];
  ff: readonly number[];
  hn: readonly number[];
  hf: readonly number[];
  /** The tail lifted and streaming (0–1); cloth, plume and pennon blown back (0–1); the flutter's phase. */
  tail: number;
  flow: number;
  wave: number;
  /** The rider: lean about his hips (degrees, + forward), offset off the saddle (px), thrown free of the horse. */
  lean: number;
  seat: readonly number[];
  free: boolean;
  head: readonly number[];
  /** The lance hand's target, the lance's angle (0 forward, 90 up) and grip (px from the butt); `pin` [x, y] holds its point. */
  lh: readonly number[];
  la: number;
  lg: number;
  pin: readonly number[];
  /** The rein hand's target; the near foot's (the stirrup), turned `legs` degrees about the hips. */
  rh: readonly number[];
  foot: readonly number[];
  legs: number;
  glint: boolean;
  /** A dropped lance [butt x, butt y, angle] (frame px); [] = held. */
  loose: readonly number[];
};

const BASE: LkPose = {
  hx: 0, hy: 0, pitch: 0, neck: 0, nod: 0, fn: [0, 0], ff: [0, 0], hn: [0, 0], hf: [0, 0], tail: 0, flow: 0, wave: 0,
  lean: 2, seat: [0, 0], free: false, head: [0, 0], lh: [51.5, 41.5], la: 84, lg: 18, pin: [], rh: [52.6, 42.4],
  foot: [48.6, 57.2], legs: 0, glint: false, loose: [],
};

// ---- The frame (px, the rest pose).
/** The horse turns about this point (its hindquarters), its neck about the withers, its head about the poll. */
const PIV = [36, 56] as const;
const NECK0 = [60, 49] as const;
const POLL = [69, 34] as const;
const QUARTERS = [33.5, 52.5, 8.6, 8.2] as const;
const BARREL = [46, 54.5, 14, 6.8] as const;
const CHEST = [58.5, 52.5, 7.2, 7.8] as const;
/** Leg roots and rest hooves (x); the bones (forearm or gaskin, cannon); the fetlock's rest height. */
const ROOT = { fn: [60.5, 56], ff: [57, 55.5], hn: [35.5, 56], hf: [32, 55.5] } as const;
const HOOF = { fn: 62, ff: 58, hn: 36.5, hf: 31.5 } as const;
const BONES = [9, 8.4] as const;
const FETLOCK = G - 3.6;
/** The rider: hips on the saddle, shoulders, the near hip, the face's centre; arm and leg bones. */
const HIPR = [45, 45.2] as const;
const SHOULDER = { near: [46.8, 35.6], far: [44.6, 35.4] } as const;
const RHIP = [45.8, 45.6] as const;
const FACE = { cx: 47.6, cy: 30.8 };
const ARM = [5.6, 5.4] as const;
const RLEG = [6.4, 6.6] as const;
/** The lance: 58 px, the head its last 7; the couched point (the brain's 46 ahead, 26 up). */
const LANCE = { len: 58, head: 7 };
const POINT = [94.5, G - 26] as const;
/** The bit (the reins' end) on the head. */
const BIT = [75, 41.4] as const;

const coat = ramp([S1, S2, S3], { cuts: [0.32, 0.68] });
const coatFar = ramp([S1, S2], { cuts: [0.72] });
const steelNear = ramp([S2, S3], { rim: S4, cuts: [0.5] });
const steelFar = ramp([S1, S2], { cuts: [0.72] });
const helmShade = ramp([S1, S2, S3, S4], { rim: S4, cuts: [0.3, 0.56, 0.84] });

/** A frame transform: turned `deg` (clockwise +) about (px, py), then moved (dx, dy). */
interface Xf {
  to(x: number, y: number): [number, number];
  from(x: number, y: number): [number, number];
  in(s: Sdf): Sdf;
}
function xf(px: number, py: number, deg: number, dx = 0, dy = 0): Xf {
  const ca = Math.cos(rad(deg));
  const sa = Math.sin(rad(deg));
  const to = (x: number, y: number): [number, number] => {
    const u = x - px;
    const v = y - py;
    return [px + u * ca - v * sa + dx, py + u * sa + v * ca + dy];
  };
  const from = (x: number, y: number): [number, number] => {
    const u = x - px - dx;
    const v = y - py - dy;
    return [px + u * ca + v * sa, py - u * sa + v * ca];
  };
  return { to, from, in: (s) => (x, y) => s(...from(x, y)) };
}
/** `inner` carried by `outer`. */
function then(outer: Xf, inner: Xf): Xf {
  const to = (x: number, y: number): [number, number] => outer.to(...inner.to(x, y));
  const from = (x: number, y: number): [number, number] => inner.from(...outer.from(x, y));
  return { to, from, in: (s) => (x, y) => s(...from(x, y)) };
}

/** The lance on its own layer, the hand `lg` px from the butt along `ang` (`grip`: the vamplate over the hand). */
function lanceLayer(hx: number, hy: number, ang: number, lg: number, jo: boolean, p: LkPose, grip: boolean): { cv: Canvas; tip: [number, number] } {
  const cv = new Canvas(W, H);
  const ux = Math.cos(rad(ang));
  const uy = -Math.sin(rad(ang));
  const sx = -uy;
  const sy = ux;
  const at = (t: number): [number, number] => [hx + ux * (t - lg), hy + uy * (t - lg)];
  const butt = at(0);
  const hb = at(LANCE.len - LANCE.head);
  const tip = at(LANCE.len);
  cv.part(sdf.capsule(butt[0], butt[1], hb[0], hb[1], 1.05, 0.8), (l: Lit) => {
    if (jo) {
      const t = (l.x + 0.5 - butt[0]) * ux + (l.y + 0.5 - butt[1]) * uy;
      const s = (l.x + 0.5 - butt[0]) * sx + (l.y + 0.5 - butt[1]) * sy;
      return Math.floor((t + s * 2) / 3.2) % 2 === 0 ? (l.light > 0.5 ? CR : CD) : l.light > 0.5 ? G1 : G0;
    }
    return l.light > 0.5 ? B3 : B2;
  }, { depth: 1 });
  const mid = at(LANCE.len - LANCE.head + 2.4);
  cv.part(sdf.poly([[hb[0], hb[1]], [mid[0] + sx * 1.6, mid[1] + sy * 1.6], [tip[0], tip[1]], [mid[0] - sx * 1.6, mid[1] - sy * 1.6]]), (l: Lit) => (l.rim > 0.5 ? S4 : l.light > 0.55 ? S3 : S2), { depth: 1.2 });
  cv.line(hb[0], hb[1], tip[0], tip[1], S4);
  if (grip) {
    // The vamplate: a steel cone over the hand, opening toward it.
    const a = at(lg + 0.4);
    const b = at(lg + 4.2);
    cv.part(sdf.capsule(a[0], a[1], b[0], b[1], 2.7, 0.9), (l: Lit) => (l.rim > 0.6 ? S4 : l.light > 0.5 ? S3 : S2), { depth: 1.4 });
  }
  if (!jo) {
    // The pennon: a swallowtail behind the head, hanging at rest, streaming at speed.
    const th = rad(112 + 66 * p.flow + 7 * Math.sin(p.wave));
    const dx = Math.cos(th);
    const dy = Math.sin(th);
    const L = 8.5 + 1.5 * p.flow;
    const a = at(LANCE.len - 9.2);
    const b = at(LANCE.len - 12.6);
    const w = Math.sin(p.wave * 1.7 + 1) * 1.1;
    const tA: [number, number] = [a[0] + dx * L - dy * w, a[1] + dy * L + dx * w];
    const tB: [number, number] = [b[0] + dx * (L - 1) - dy * w * 0.6, b[1] + dy * (L - 1) + dx * w * 0.6];
    const n: [number, number] = [(a[0] + b[0]) / 2 + dx * L * 0.55, (a[1] + b[1]) / 2 + dy * L * 0.55];
    cv.part(sdf.poly([a, tA, n, tB, b]), (l: Lit) => (l.light > 0.5 ? A1 : A0), { depth: 1.2 });
  }
  return { cv, tip };
}

function paint(p: LkPose, v: LkVariant): string[] {
  const cv = new Canvas(W, H);
  const jo = v === 'jouster';
  const Hx = xf(PIV[0], PIV[1], -p.pitch, p.hx, p.hy);
  const Nx = then(Hx, xf(NECK0[0], NECK0[1], -p.neck));
  const Hd = then(Nx, xf(POLL[0], POLL[1], p.nod));
  const seat = xf(0, 0, 0, p.seat[0] ?? 0, p.seat[1] ?? 0);
  const R0 = p.free ? seat : then(Hx, seat);
  const R = then(R0, xf(HIPR[0], HIPR[1], p.lean));

  const hoof = (k: keyof typeof ROOT, fore: boolean, shade: (l: Lit) => number, contour?: number): void => {
    const f = p[k];
    const [rx, ry] = Hx.to(ROOT[k][0], ROOT[k][1]);
    const lift = f[1] ?? 0;
    const j = ik(rx, ry, HOOF[k] + (f[0] ?? 0), FETLOCK - lift, BONES[0], BONES[1], fore ? -1 : 1);
    cv.part(sdf.smooth(1, sdf.capsule(rx, ry, j.jx, j.jy, fore ? 2.6 : 3.1, 1.7), sdf.capsule(j.jx, j.jy, j.ex, j.ey, 1.5, 1.3), sdf.circle(j.ex, j.ey, 1.65)), shade, { depth: 2, ...(contour ? { contour } : {}) });
    const fold = Math.min(1, lift / 5);
    const a = rad(fore ? 80 + 70 * fold : 80 + 40 * fold);
    cv.part(sdf.box(j.ex + Math.cos(a) * 2.2, j.ey + Math.sin(a) * 2.2, 1.8, 1.25, a - Math.PI / 2, 0.4), (l: Lit) => (l.light > 0.62 ? B2 : B1), { depth: 1 });
  };
  // ---- Behind: the far legs, the tail.
  hoof('hf', false, coatFar);
  hoof('ff', true, coatFar);
  {
    const sw = Math.sin(p.wave) * (1 - p.tail);
    const m: [number, number] = [23 - 3.4 * p.tail + sw * 0.8, 58 - 6.5 * p.tail];
    const e: [number, number] = [24 - 9.5 * p.tail + sw * 1.6, 64.5 - 9 * p.tail];
    cv.part(Hx.in(sdf.smooth(1, sdf.capsule(26.4, 47.6, m[0], m[1], 2.2, 2.0), sdf.capsule(m[0], m[1], e[0], e[1], 2.0, 1.0))), (l: Lit) => (l.light > 0.6 ? B2 : B1), { depth: 1.6 });
  }
  // ---- The horse: body, neck and head as one, the mane, the chanfron.
  const torso = sdf.smooth(2.2, sdf.ellipse(...QUARTERS), sdf.ellipse(...BARREL), sdf.ellipse(...CHEST));
  const headShape = sdf.smooth(1.2, sdf.capsule(69.5, 35, 76.2, 42.4, 3.3, 2.2), sdf.circle(70.4, 37.6, 3.2));
  const ears = sdf.poly([[67.2, 33.4], [68.1, 29.4], [69.9, 32.8]]);
  cv.part(sdf.smooth(1.6, Hx.in(torso), Nx.in(sdf.capsule(59.5, 49, 68, 35.5, 5.6, 3.6)), Hd.in(sdf.union(headShape, ears))), coat, { depth: 3 });
  cv.part(sdf.union(Nx.in(sdf.capsule(56.2, 47.4, 65.4, 33.2, 1.8, 1.4)), Hd.in(sdf.circle(68.8, 32.6, 1.3))), (l: Lit) => (l.light > 0.58 ? B2 : B1), { depth: 1.4 });
  cv.part(Hd.in(sdf.inter(headShape, sdf.capsule(70.4, 33.4, 75.8, 39.8, 2.0, 1.4))), (l: Lit) => (l.rim > 0.5 ? S4 : l.light > 0.5 ? S3 : S2), { depth: 1.2, contour: S1 });
  cv.part(Hd.in(sdf.circle(70.6, 33.2, 0.95)), () => G1);
  // ---- The near legs, then the caparison over them.
  hoof('hn', false, coat, O);
  hoof('fn', true, coat, O);
  const hemAt = (u: number): number => 62.6 + 0.75 * Math.abs(Math.sin(u * 0.8)) - p.flow * Math.max(0, 44 - u) * 0.17 + p.flow * 0.8 * Math.sin(u * 0.45 + p.wave);
  const skirt = sdf.poly([[25.6, 51], [66.2, 50.5], [67.6 + p.flow * 0.6, 64], [24.4 - p.flow * 2.4, 64]]);
  const clothShape = sdf.smooth(1.2, sdf.grow(torso, 0.9), skirt);
  const [c0, c1] = jo ? [CD, CR] : [A0, A1];
  cv.part(Hx.in((x, y) => Math.max(clothShape(x, y), y - hemAt(x))), (l: Lit) => {
    const [u, w] = Hx.from(l.x + 0.5, l.y + 0.5);
    const hem = hemAt(u);
    if (w > hem - 1.7) return l.light > 0.3 && w < hem - 0.7 ? G1 : G0;
    const loz = jo ? [[34.5, 56.6, 2.1, 2.7], [45.5, 56.6, 2.1, 2.7], [56.5, 56.2, 2.1, 2.7]] : [[45, 56.2, 3.2, 4.0]];
    for (const [cx, cy, rx, ry] of loz) {
      const q = Math.abs(u - cx!) / rx! + Math.abs(w - cy!) / ry!;
      if (q < 1) return u - cx! - (w - cy!) * 0.4 > -0.2 ? G1 : G0;
    }
    if (jo && l.d > -1.6 && w < 52) return l.light > 0.4 ? G1 : G0;
    if (l.rim > 0.6 && l.d > -1.1) return c1;
    if (w < 52.4) return c1;
    // Folds in the skirt: a lit ridge every few px, wandering a little as the cloth moves.
    return w > 55 && Math.abs(((u + 0.6 * Math.sin(w * 0.5 + p.wave)) % 6.5 + 6.5) % 6.5 - 3.2) < 0.55 ? c1 : c0;
  }, { depth: 2.6, contour: O });
  // ---- The rider: the far arm (to the reins), the saddle, the near leg, the tabard, the aventail, the face, the helm.
  const arm = (sh: readonly [number, number], hand: readonly number[]): ReturnType<typeof ik> & { sx: number; sy: number } => {
    const [sx, sy] = R.to(sh[0], sh[1]);
    const [hx, hy] = R0.to(hand[0] ?? 0, hand[1] ?? 0);
    return { ...ik(sx, sy, hx, hy, ARM[0], ARM[1], 1), sx, sy };
  };
  const paintArm = (k: ReturnType<typeof arm>, shade: (l: Lit) => number, contour?: number): void => {
    cv.part(sdf.smooth(0.9, sdf.capsule(k.sx, k.sy, k.jx, k.jy, 1.9, 1.6), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.6, 1.4), sdf.circle(k.ex, k.ey, 1.6)), shade, { depth: 1.8, ...(contour ? { contour } : {}) });
  };
  const fk = arm(SHOULDER.far, p.rh);
  paintArm(fk, steelFar);
  cv.part(Hx.in(sdf.union(sdf.capsule(40.8, 46.6, 40.0, 42.8, 1.5, 1.1), sdf.capsule(50.0, 46.6, 50.9, 44.2, 1.3, 1.0))), (l: Lit) => (l.light > 0.55 ? B3 : B2), { depth: 1.2, contour: O });
  {
    const [hx, hy] = R.to(RHIP[0], RHIP[1]);
    const [fx0, fy0] = R0.to(p.foot[0] ?? 0, p.foot[1] ?? 0);
    const [fx, fy] = xf(hx, hy, p.legs).to(fx0, fy0);
    const k = ik(hx, hy, fx, fy, RLEG[0], RLEG[1], -1);
    cv.part(sdf.smooth(1, sdf.capsule(hx, hy, k.jx, k.jy, 2.2, 1.8), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.7, 1.3)), steelNear, { depth: 2, contour: O });
    cv.part(sdf.capsule(k.ex - 0.6, k.ey + 0.4, k.ex + 2.5, k.ey + 0.9, 1.25, 0.8), steelNear, { depth: 1.2 });
    if (!p.free) cv.line(k.ex - 1, k.ey + 2, k.ex + 2, k.ey + 2, S3);
  }
  const [t0, t1] = jo ? [CD, CR] : [A0, A1];
  // The tabard: chest, waist and its skirt over the thigh.
  const tabard = sdf.smooth(1.2, sdf.box(45.4, 39.6, 3.8, 4.6, 0, 1.6), sdf.box(45.3, 43.8, 3.4, 1.8, 0, 1), sdf.poly([[42.2, 43.4], [48.6, 43.4], [50.2, 48.2], [42.6, 47.6]]));
  cv.part(R.in(tabard), (l: Lit) => {
    const [u, w] = R.from(l.x + 0.5, l.y + 0.5);
    if (w > 42.9 && w < 44.2) return u > 46.6 && u < 48 ? G1 : B1;
    const q = Math.abs(u - 44.6) / 2.0 + Math.abs(w - 39.4) / 2.6;
    if (q < 1) return u > 44.5 ? G1 : G0;
    return l.light > 0.5 || (l.rim > 0.7 && l.d > -1.1) ? t1 : t0;
  }, { depth: 3, contour: O });
  const hx = p.head[0] ?? 0;
  const hy = p.head[1] ?? 0;
  const fx = FACE.cx + hx;
  const fy = FACE.cy + hy;
  const avent = sdf.poly([[42.6 + hx, 29.7 + hy], [45.8 + hx, 31.3 + hy], [46.4 + hx * 0.5, 34.1 + hy * 0.5], [48.6, 34.7], [48.8, 36.3], [46, 37.3], [41.8, 37.1], [41.6, 32.9]]);
  cv.part(R.in(avent), (l: Lit) => (Math.floor(R.from(l.x + 0.5, l.y + 0.5)[1]) % 2 === 0 ? (l.light > 0.7 ? S3 : S2) : S1), { depth: 1.6, contour: S1 });
  cv.part(R.in(sdf.smooth(0.6, sdf.ellipse(fx, fy, 2.6, 2.9), sdf.capsule(fx + 2.2, fy - 0.3, fx + 3.2, fy + 0.3, 0.6, 0.5))), (l: Lit) => {
    const [u, w] = R.from(l.x + 0.5, l.y + 0.5);
    if (!jo && w > fy + 1.2 && u < fx + 2.6) return l.light > 0.45 ? B2 : B1;
    return l.light > 0.3 || w < fy ? SK : B3;
  }, { depth: 1.8 });
  // The bascinet: crown, brow, cheek guard; the visor raised on its pivots, its snout pointing up and forward.
  const helmSolid = sdf.smooth(0.8, sdf.ellipse(fx - 1.4, fy - 2.4, 4.0, 3.4), sdf.capsule(fx - 3.6, fy - 1.8, fx - 4.4, fy + 0.8, 1.6, 1.3));
  const opening = sdf.union(sdf.box(fx + 5.4, fy + 1.6, 6.6, 3.0), sdf.box(fx + 2.4, fy + 5.0, 4.0, 4.0));
  cv.part(R.in(sdf.sub(helmSolid, opening)), helmShade, { depth: 2.4, contour: S1 });
  cv.part(R.in(sdf.poly([[fx - 1.6, fy - 4.4], [fx + 2.0, fy - 5.2], [fx + 5.4, fy - 8.0], [fx + 3.8, fy - 4.2], [fx + 1.4, fy - 2.8]])), helmShade, { depth: 1.4, contour: S1 });
  // The plume: from the crown, curling back (blown flat at speed).
  {
    const f = p.flow;
    const s = Math.sin(p.wave) * 0.6;
    const a: [number, number] = [fx - 1.8, fy - 5.6];
    const b: [number, number] = [fx - 5.2, fy - 8.2 + f * 2.2 + s];
    const d: [number, number] = [fx - 9.4 - f * 1.6, fy - 7.4 + f * 3.6 + s];
    const e: [number, number] = [fx - 11.4 - f * 2.6, fy - 4.6 + f * 2.8 + s * 1.4];
    const plume = sdf.smooth(1, sdf.capsule(a[0], a[1], b[0], b[1], 1.6, 2.0), sdf.capsule(b[0], b[1], d[0], d[1], 2.0, 1.5), sdf.capsule(d[0], d[1], e[0], e[1], 1.5, 0.7));
    cv.part(R.in(plume), jo ? ramp([G0, G1], { cuts: [0.45] }) : ramp([S3, S4], { cuts: [0.45] }), { depth: 1.6, contour: jo ? G0 : S2 });
  }
  // The near arm's reach, for the lance's grip (painted after the lance, over it).
  const nk = arm(SHOULDER.near, p.lh);
  cv.tidy({ spurs: false });
  // ---- The reins, the lance (a dropped one lies over everything), the near arm and its pauldron over the lance.
  if (!p.free) {
    const [bx, by] = Hd.to(BIT[0], BIT[1]);
    cv.line(fk.ex + 0.5, fk.ey, bx, by, B1);
  }
  const loose = p.loose.length === 3;
  let tip: [number, number] | null = null;
  {
    let ang = p.la;
    let lg = p.lg;
    if (!loose && p.pin.length === 2) {
      const dx = p.pin[0]! - nk.ex;
      const dy = p.pin[1]! - nk.ey;
      ang = (Math.atan2(-dy, dx) * 180) / Math.PI;
      lg = LANCE.len - Math.hypot(dx, dy);
    }
    const lay = loose ? lanceLayer(p.loose[0]!, p.loose[1]!, p.loose[2]!, 0, jo, p, false) : lanceLayer(nk.ex, nk.ey, ang, lg, jo, p, true);
    for (let i = 0; i < W * H; i++) {
      const v2 = lay.cv.px[i]!;
      if (!v2) continue;
      cv.px[i] = v2;
      cv.own[i] = -1;
    }
    if (!loose) tip = lay.tip;
  }
  if (!loose) {
    paintArm(nk, steelNear, S1);
    const [psx, psy] = R.to(SHOULDER.near[0], SHOULDER.near[1]);
    cv.part(sdf.circle(psx + 0.3, psy - 0.2, 2.5), steelNear, { depth: 2, contour: S1 });
  } else paintArm(nk, steelNear, S1);
  cv.outline(O);
  // The eyes: the rider's under his brow, the horse's under the chanfron's edge.
  {
    const [ex, ey] = R.to(fx + 1.3, fy - 0.5);
    if ([SK, B3, B2].includes(cv.get(Math.floor(ex), Math.floor(ey)))) cv.set(Math.floor(ex), Math.floor(ey), O);
    const [qx, qy] = Hd.to(71.4, 36.4);
    if ([S1, S2, S3].includes(cv.get(Math.floor(qx), Math.floor(qy)))) cv.set(Math.floor(qx), Math.floor(qy), O);
  }
  if (p.glint && tip) {
    const X = Math.min(W - 2, Math.floor(tip[0]));
    const Y = Math.floor(tip[1]);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [-2, 0], [0, -2], [0, 2]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : S4);
  }
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];

/** A hoof's travel through a gait cycle: on the ground (sliding back) for `duty` of it, then lifted and swung forward. */
function gait(u0: number, stride: number, lift: number, duty: number): [number, number] {
  const u = ((u0 % 1) + 1) % 1;
  if (u < duty) return [stride - 2 * stride * (u / duty), 0];
  const s = (u - duty) / (1 - duty);
  return [-stride + 2 * stride * ease.inOut(s), Math.sin(s * Math.PI) * lift];
}

const COUCH = { lh: [52.5, 43.5], pin: [...POINT], lean: 9, la: -8.8, lg: 15.5 } as const;

function clipsFor(v: LkVariant): Record<string, Clip> {
  const draw = (q: LkPose): string[] => paint(q, v);

  // Idle: the horse breathes and swishes its tail, its head bobbing; the rider sits easy; the pennon stirs.
  const idle = frames(6).map((t) => {
    const s = Math.sin(TAU * t);
    const b = 0.5 - 0.5 * Math.cos(TAU * t);
    return draw({ ...BASE, neck: 2 * s, nod: -1.5 * s, hy: b > 0.6 ? 0.5 : 0, seat: [0, b > 0.6 ? 0.5 : 0], wave: TAU * t, la: 84 + 1.2 * s, tail: 0.1 });
  });

  // Move: a four-beat walk (hind, fore, hind, fore), the head nodding with each fore step.
  const move = frames(8).map((t) => {
    const n = Math.sin(TAU * t * 2);
    return draw({
      ...BASE,
      hn: gait(t, 3.6, 2.6, 0.62),
      fn: gait(t + 0.75, 3.6, 3.4, 0.62),
      hf: gait(t + 0.5, 3.6, 2.6, 0.62),
      ff: gait(t + 0.25, 3.6, 3.4, 0.62),
      hy: n > 0.3 ? 0 : 0.5,
      neck: 3 * n,
      nod: -2 * n,
      seat: [0, n > 0.3 ? 0 : 0.5],
      lean: 3,
      la: 84 - 1.5 * Math.sin(TAU * t),
      wave: TAU * t * 2,
      flow: 0.15,
      tail: 0.15,
    });
  });

  // The windup (9 frames over 96 ticks): the head tossed up, a paw, the lance lifted then swung down and couched with
  // a settle; the glint on the last frame.
  const WINDUP: Key<LkPose>[] = [
    { at: 0, pose: {} },
    { at: 0.18, pose: { neck: 12, nod: -8, hx: -1, pitch: 3, fn: [2, 5], lean: -3, la: 94, lg: 20, lh: [50.4, 39.6], wave: 1 }, ease: ease.out },
    { at: 0.4, pose: { neck: 4, nod: -2, hx: -1.5, pitch: 2, fn: [3, 0], lean: 3, la: 60, lg: 18, lh: [52, 41], wave: 2.5 }, ease: ease.inOut },
    { at: 0.62, pose: { neck: -4, nod: 4, hx: -2, pitch: 1, hn: [2, 0], hf: [2, 0], lean: 8, la: 18, lg: 16, lh: [52.4, 42.6], flow: 0.4, wave: 4 }, ease: ease.in },
    { at: 0.82, pose: { neck: -6, nod: 6, hx: -2.5, pitch: 0, lean: 11, la: -13, lg: 15.5, lh: [52.6, 43.8], flow: 0.7, wave: 5.2, tail: 0.3 }, ease: ease.out },
    { at: 1, pose: { neck: -5, nod: 5, hx: -2.5, lean: 10, la: -8.8, lg: 15.5, lh: [52.5, 43.5], flow: 0.7, wave: 6.2, glint: true }, ease: ease.inOut },
  ];
  const windup = sample(BASE, WINDUP, frames(9, true)).map(draw);

  // The charge: a gallop (6 frames a stride), the lance couched and level, cloth, plume and pennon streaming.
  const attack = frames(6).map((t) => {
    const s = Math.sin(TAU * t);
    return draw({
      ...BASE,
      ...COUCH,
      hf: gait(t, 8, 5, 0.38),
      hn: gait(t - 0.1, 8, 5, 0.38),
      ff: gait(t - 0.42, 8.5, 6.5, 0.38),
      fn: gait(t - 0.52, 8.5, 6.5, 0.38),
      pitch: 3 * Math.cos(TAU * t),
      hy: -1 * s - 0.5,
      hx: 1,
      neck: -6 + 3 * s,
      nod: 6,
      seat: [0, 0.6 * Math.cos(TAU * t)],
      pin: [POINT[0], POINT[1] + 0.6 * s],
      flow: 1,
      wave: TAU * t * 2,
      tail: 1,
    });
  });

  // Stuck: the point in the wall; the horse braced and straining back, its head tossing; the rider hauling.
  const stuck = frames(4).map((t) => {
    const s = Math.sin(TAU * t);
    return draw({
      ...BASE,
      ...COUCH,
      fn: [4.5, 0], ff: [3, 0], hn: [-3, 0], hf: [-2.4, 0],
      hx: -1.5 + 0.8 * s,
      pitch: 2 + s,
      neck: 8 + 5 * s,
      nod: -6 - 3 * s,
      lean: -9 + 4 * s,
      lh: [51.4 + 0.6 * s, 43.4],
      wave: TAU * t,
      flow: 0.2,
      tail: 0.4,
    });
  });

  // The halt (the punish, 6 frames within 60 ticks): haunches under in a skid, the head flung up, the rider thrown
  // back, the lance lifted; then standing, the lance half-raised.
  const RECOVER: Key<LkPose>[] = [
    { at: 0, pose: { ...COUCH, pitch: -2, fn: [6, 1], ff: [4.5, 2], hn: [3, 0], hf: [1, 0], neck: -4, nod: 5, flow: 1, tail: 1, wave: 1 } },
    { at: 0.25, pose: { pitch: 7, hx: 1, fn: [7, 0], ff: [5.5, 0], hn: [6, 0], hf: [5, 0], neck: 14, nod: -10, lean: -12, pin: [], lh: [51.4, 41.6], la: 30, lg: 15, flow: 0.5, tail: 0.6, wave: 2.4 }, ease: ease.out },
    { at: 0.55, pose: { pitch: 2, hx: 0.5, fn: [3, 0], ff: [2, 0], hn: [2, 0], hf: [2, 0], neck: 6, nod: -4, lean: -4, la: 58, lg: 17, flow: 0.2, tail: 0.3, wave: 3.6 }, ease: ease.inOut },
    { at: 1, pose: { pitch: 0, hx: 0, fn: [0, 0], ff: [0, 0], hn: [0, 0], hf: [0, 0], neck: 2, nod: 0, lean: 1, la: 72, lg: 18, lh: [51.5, 41.5], flow: 0, tail: 0.1, wave: 5 }, ease: ease.inOut },
  ];
  const recover = sample(BASE, RECOVER, frames(6, true)).map(draw);

  // The wheel (6 frames over 54 ticks, facing back now): the horse rears, the rider leaning into it and the lance up,
  // then down onto its forefeet and the lance couched again; the glint on the last frame.
  const WHEEL: Key<LkPose>[] = [
    { at: 0, pose: { pitch: 9, fn: [3, 6], ff: [1, 4], hn: [3, 0], hf: [2, 0], neck: 8, nod: -4, lean: 4, la: 48, lg: 16, lh: [51.8, 41.6], flow: 0.5, tail: 0.5, wave: 0.5 } },
    { at: 0.32, pose: { pitch: 24, fn: [3, 17], ff: [1, 15], hn: [4, 0], hf: [3, 0], neck: 4, nod: 2, lean: 14, la: 72, lg: 18, lh: [51.2, 40.6], flow: 0.3, tail: 0.3, wave: 2 }, ease: ease.out },
    { at: 0.62, pose: { pitch: 4, fn: [3, 2], ff: [1, 3], hn: [2, 0], hf: [1, 0], neck: -2, nod: 4, lean: 8, la: 22, lg: 16, lh: [52.2, 42.6], flow: 0.5, tail: 0.5, wave: 3.4 }, ease: ease.in },
    { at: 0.84, pose: { pitch: -1, fn: [0, 0], ff: [0, 0], hn: [0, 0], hf: [0, 0], hx: -1.5, neck: -6, nod: 6, lean: 11, la: -12.5, lg: 15.5, lh: [52.6, 43.8], flow: 0.6, wave: 4.4 }, ease: ease.out },
    { at: 1, pose: { pitch: 0, hx: -1.5, neck: -5, nod: 5, lean: 10, la: -8.8, lg: 15.5, lh: [52.5, 43.5], flow: 0.6, wave: 5.4, glint: true }, ease: ease.inOut },
  ];
  const wheel = sample(BASE, WHEEL, frames(6, true)).map(draw);

  // Death (6 frames within 40 ticks).
  const DEATH: Key<LkPose>[] =
    v === 'lancer'
      ? [
          // The horse buckles to its knees, then sinks; he slumps over its neck; the lance falls.
          { at: 0, pose: { pitch: 6, neck: 12, nod: -8, lean: -14, head: [-0.4, 0], la: 72, lh: [50.4, 40.2], tail: 0.4, wave: 1 } },
          { at: 0.2, pose: { pitch: -9, hy: 3, fn: [1, 7], ff: [-1, 6], neck: -6, nod: 6, lean: 18, head: [0.4, 0.4], loose: [58, 30, 66], rh: [54, 45], lh: [54, 46], tail: 0.2, wave: 2 }, ease: ease.out },
          { at: 0.45, pose: { pitch: -13, hy: 7, fn: [-1, 4], ff: [-3, 3], neck: -14, nod: 10, lean: 38, seat: [1.5, 1], loose: [56, 54, 30], rh: [57, 48], lh: [57, 49] }, ease: ease.in },
          { at: 0.72, pose: { pitch: -6, hy: 11, hn: [5, 5], hf: [4, 4], fn: [-2, 3], ff: [-4, 2], neck: -22, nod: 12, lean: 56, seat: [3, 2.5], loose: [50, 74, 3], rh: [59, 53], lh: [60, 54] }, ease: ease.in },
          { at: 1, pose: { pitch: -3, hy: 13, hn: [6, 4], hf: [5, 3], neck: -26, nod: 14, lean: 64, seat: [3.5, 3.5], loose: [50, 74.4, 1], rh: [60, 56], lh: [61, 57] }, ease: ease.out },
        ]
      : [
          // The horse rears in pain and he is thrown off its back; it comes down and collapses.
          { at: 0, pose: { pitch: 8, neck: 12, nod: -8, free: true, lean: -16, seat: [0, -1], la: 74, lh: [50.4, 39.6], rh: [53, 41], tail: 0.4, wave: 1 } },
          { at: 0.2, pose: { pitch: 22, fn: [4, 14], ff: [2, 12], hn: [3, 0], hf: [2, 0], neck: 6, nod: -2, lean: -42, seat: [-6, -5], loose: [36, 24, 112], lh: [44, 30], rh: [40, 33], foot: [52, 54], tail: 0.3, wave: 2 }, ease: ease.out },
          { at: 0.45, pose: { pitch: 10, fn: [3, 5], ff: [1, 4], neck: 0, nod: 2, lean: -72, seat: [-15, 4], loose: [18, 52, 150], lh: [28, 40], rh: [26, 44], foot: [40, 52], legs: -30, tail: 0.2, wave: 3 }, ease: ease.in },
          { at: 0.72, pose: { pitch: -4, hy: 6, fn: [1, 5], ff: [-1, 4], hn: [3, 3], hf: [2, 2], neck: -12, nod: 8, lean: -88, seat: [-20, 21], loose: [8, 73, 178], lh: [16, 66], rh: [14, 68], foot: [36, 64], legs: -60 }, ease: ease.in },
          { at: 1, pose: { pitch: -2, hy: 12, fn: [0, 4], ff: [-2, 3], hn: [5, 4], hf: [4, 3], neck: -24, nod: 13, lean: -92, seat: [-21, 24], loose: [8, 74, 179], lh: [17, 69], rh: [15, 70], foot: [35, 64], legs: -66 }, ease: ease.out },
        ];
  const death = sample(BASE, DEATH, frames(6, true)).map(draw);

  return { idle, move, windup, attack, stuck, wheel, recover, death };
}

const clips: Record<string, Clip> = {};
for (const [k, v] of Object.entries(clipsFor('lancer'))) clips[k] = v;
for (const [k, v] of Object.entries(clipsFor('jouster'))) clips[`${k}Jouster`] = v;
// Hurt (the framework plays `hurt` for every variant; a brute's stagger is 0, so it shows only if that changes): the
// horse flinches, its head tossed, the rider jolted back.
const HURT: Key<LkPose>[] = [
  { at: 0, pose: { hx: -1, neck: 10, nod: -6, lean: -8, head: [-0.4, 0], la: 88, lh: [50.6, 40.4] } },
  { at: 1, pose: { hx: -0.5, neck: 5, nod: -3, lean: -3, la: 86 }, ease: ease.out },
];
clips['hurt'] = sample(BASE, HURT, frames(2, true)).map((q) => paint(q, 'lancer'));

const sheet: GridSheet = { id: 'diamonds-lancer-knight', palette, frameW: W, frameH: H, clips };

export default sheet;
