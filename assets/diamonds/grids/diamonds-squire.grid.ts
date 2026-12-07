/**
 * Squire (DESIGN_BIBLE §13.4, S 14×16; the variant table in progress/P3-DIAMONDS.md; P3-DI-T26 re-animated on the
 * kit; P3-DI-T28, the user: "change the knights so theyre more human"): a young man-at-arms in a steel kettle hat, his
 * face open under the brim (rose-gold skin, an eye, a nose, brown hair at the nape), a mail collar, a heraldic tabard
 * with a lozenge over a belt, steel limbs, a round oak buckler with a steel rim and boss held forward on the near arm.
 * 56×32 frames, facing right, the soles on the bottom row (feet origin), the body's centre on x 18 (the view's
 * `origin.x` 10), so a full spear thrust (35 px) and a drawn-back butt both fit.
 *
 * Each frame is painted from a pose (`SquirePose`) with the animation kit: the legs and arms are two-bone reaches
 * (far ones a shade darker, behind), the tabard, collar, head and hat lean and crouch over the hips, the buckler rides
 * the near hand; the weapon is painted on its own layer and laid in behind the near parts, then the 1-px ink outline;
 * the thrust's smear and the glint go on top. Variants (one sheet, camelCase clips):
 *   - `sword` (base clips): azure tabard, a gold lozenge, an arming sword levelled over the buckler (the jab 23 px).
 *   - `spear` (`…Spear` clips): gold tabard, a crimson lozenge, a spear carried upright with a crimson pennant,
 *     levelled in the windup and thrust 35 px.
 * Clips per variant, fitted to the brain's stages (120 Hz ticks; the def's fps): idle 6 (breath, the point and the
 * pennant swaying), move 8 (a marching gait, the bob on the passing feet), windup 9 sword / 10 spear (a coil back over
 * the planted front foot, the point drawn in, the glint on the last frame), attack 6 (the thrust: a stamp forward,
 * the smear behind the point, the overshoot and the hold), recover 6 (the point drops, guard down: the punish; it
 * rises at the end), block 6 (the buckler takes the hit with a spark, cracks, splits and its halves fall), `bare*`
 * (the same five without the buckler, a gauntlet raised in front), death 6 + `bareDeath` (it staggers, drops to a
 * knee, the weapon falls, it topples face down). `hurt` 3 is gear-free (the framework plays it for every variant).
 * 16 colours: `DIAMONDS` steel ×5, azure ×2, herald gold ×2, bark ×3 (the oak, the hair, the skin's shade), crimson,
 * rose-gold (the skin) + the universal ink and glint.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, ramp, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 56;
const H = 32;
const G = 32;
const r = DIAMONDS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('steel', 0), c('steel', 1), c('steel', 2), c('steel', 3), c('steel', 4),
  c('azure', 0), c('azure', 1), c('heraldGold', 0), c('heraldGold', 1), c('bark', 1), c('bark', 2), c('bark', 3),
  c('foliage', 3), c('roseGold', 0), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const S0 = 2;
const S1 = 3;
const S2 = 4;
const S3 = 5;
const S4 = 6;
const A0 = 7;
const A1 = 8;
const G0 = 9;
const G1 = 10;
const B1 = 11;
const B2 = 12;
const B3 = 13;
const CR = 14;
/** Skin (the Weald's rose-gold; its shade is the warm bark `B3`, its hair `B1`/`B2`). */
const SK = 15;
const GL = 16;

export type SquirePose = {
  /** Whole-body offset (px); the feet stay planted unless `nf`/`ff` move them. */
  bx: number;
  by: number;
  /** The upper body's lean about the hips (degrees, + forward) and the hips' drop (px). */
  lean: number;
  crouch: number;
  /** The helm's offset over the shoulders (px). */
  head: readonly number[];
  /** Near and far foot: [dx from rest, lift] (px). */
  nf: readonly number[];
  ff: readonly number[];
  /** The weapon hand's target (frame px, moved with the body) and the weapon's angle (degrees: 0 forward, 90 up). */
  wh: readonly number[];
  wa: number;
  /** The near (buckler) hand's target (frame px, moved with the body). */
  sh: readonly number[];
  /** The pennant's tail, from its root under the spear head (px). */
  pen: readonly number[];
  /** Px of smear behind the point (the thrust), 0 = none; a glint on the point; a spark on the buckler's face. */
  smear: number;
  glint: boolean;
  spark: boolean;
  /** A dropped weapon lying at [grip x, grip y, angle]; [] = in hand. */
  loose: readonly number[];
  /** The buckler cracked (1) or whole (0); its falling halves [x, y, angle] ×2 once split ([] = none). */
  crack: number;
  halves: readonly number[];
};

export interface Gear {
  readonly weapon: 'sword' | 'spear' | 'none';
  readonly shield: boolean;
}

const BASE: SquirePose = {
  bx: 0, by: 0, lean: 3, crouch: 0, head: [0, 0], nf: [0, 0], ff: [0, 0], wh: [21.6, 19.8], wa: 8, sh: [23.8, 24.2],
  pen: [-4.6, 1.6], smear: 0, glint: false, spark: false, loose: [], crack: 0, halves: [],
};
const SPEAR_BASE: SquirePose = { ...BASE, lean: 1, wh: [16.4, 25.4], wa: 90, pen: [-4, 2.4] };

// ---- The body's frame (frame px before the pose).
const HIP = [18, 26.4] as const;
const HIPS = { near: [18.9, 26.7], far: [17.2, 26.5] } as const;
const FEET = { near: 20.4, far: 15.8 } as const;
const LEG = [3.1, 3.2] as const;
const ARM = [3.0, 3.1] as const;
const SHOULDER = { near: [17.0, 21.0], far: [19.6, 20.6] } as const;
/** The face's centre and the kettle hat's brim (body px). */
const HEAD = { cx: 19.4, cy: 17.6, brim: 15.2 };
/** The sword: grip behind the hand, the blade from the guard. The spear: grip 5 px from the butt, 30 px long. */
const SWORD = { grip: 2.5, blade: 11 };
const SPEAR = { butt: 5, head: 20.5, tip: 25 };

const steelNear = ramp([S1, S2, S3], { rim: S4, cuts: [0.36, 0.7] });
const steelFar = ramp([S0, S1, S2], { cuts: [0.42, 0.78] });
const helmShade = ramp([S1, S2, S3, S4], { rim: S4, cuts: [0.3, 0.56, 0.84] });
const mailShade = ramp([S0, S1, S2], { cuts: [0.4, 0.75] });

function body(p: SquirePose) {
  const a = rad(p.lean);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const ox = HIP[0] + p.bx;
  const oy = HIP[1] + p.crouch + p.by;
  /** Upper-body frame → frame px (leaned about the hips, dropped by the crouch). */
  const to = (x: number, y: number): [number, number] => {
    const dx = x - HIP[0];
    const dy = y - HIP[1];
    return [ox + dx * ca - dy * sa, oy + dx * sa + dy * ca];
  };
  const from = (x: number, y: number): [number, number] => {
    const dx = x - ox;
    const dy = y - oy;
    return [HIP[0] + dx * ca + dy * sa, HIP[1] - dx * sa + dy * ca];
  };
  const inBody = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    return s(u, v);
  };
  return { to, from, inBody };
}

/** A half-disc (the split buckler): the half whose flat side faces `ang` (degrees) is cut away. */
const half = (x: number, y: number, ang: number): Sdf => {
  const nx = Math.cos(rad(ang));
  const ny = Math.sin(rad(ang));
  return sdf.inter(sdf.circle(x, y, 3.2), (px, py) => (px - x) * nx + (py - y) * ny);
};

/** The weapon on its own layer: a sword or a spear from the grip (gx, gy) along `ang`. */
function weapon(kind: 'sword' | 'spear', gx: number, gy: number, ang: number, pen: readonly number[]): { cv: Canvas; tip: [number, number]; ux: number; uy: number } {
  const cv = new Canvas(W, H);
  const ux = Math.cos(rad(ang));
  const uy = -Math.sin(rad(ang));
  const sx = -uy;
  const sy = ux;
  const at = (t: number): [number, number] => [gx + ux * t, gy + uy * t];
  if (kind === 'sword') {
    const pom = at(-SWORD.grip);
    const guard = at(1);
    const t0 = at(2);
    const tip = at(2 + SWORD.blade);
    cv.line(pom[0], pom[1], gx, gy, B1);
    // A two-tone blade: the lit edge on top, the shade under it for most of its length (when it lies near level).
    cv.line(t0[0], t0[1], tip[0], tip[1], S4);
    if (Math.abs(uy) < 0.8) {
      const lo = at(2.5);
      const hi = at(1 + SWORD.blade * 0.82);
      cv.line(lo[0], lo[1] + 1, hi[0], hi[1] + 1, S2);
    }
    cv.line(guard[0] + sx * 1.6, guard[1] + sy * 1.6, guard[0] - sx * 1.6, guard[1] - sy * 1.6, G1);
    cv.set(Math.floor(pom[0] - ux * 0.6), Math.floor(pom[1] - uy * 0.6), G0);
    return { cv, tip, ux, uy };
  }
  const butt = at(-SPEAR.butt);
  const hb = at(SPEAR.head);
  const tip = at(SPEAR.tip);
  cv.line(butt[0], butt[1], hb[0], hb[1], (t) => (t > 0.5 ? B3 : B2));
  // The leaf head.
  const mid = at(SPEAR.head + 1.6);
  cv.part(sdf.poly([[hb[0], hb[1]], [mid[0] + sx * 1.5, mid[1] + sy * 1.5], [tip[0], tip[1]], [mid[0] - sx * 1.5, mid[1] - sy * 1.5]]), (l: Lit) => (l.rim > 0.5 ? S4 : l.light > 0.55 ? S3 : S2), { depth: 1.2 });
  cv.line(hb[0], hb[1], tip[0], tip[1], S4);
  // The pennant: a crimson tongue from under the head, its tail where the pose puts it.
  const r0 = at(SPEAR.head - 0.5);
  const r1 = at(SPEAR.head - 3.6);
  const tx = (r0[0] + r1[0]) / 2 + (pen[0] ?? 0);
  const ty = (r0[1] + r1[1]) / 2 + (pen[1] ?? 0);
  cv.part(sdf.poly([[r0[0], r0[1]], [r1[0], r1[1]], [tx, ty]]), (l: Lit) => (l.light > 0.5 ? CR : B2), { depth: 1 });
  return { cv, tip, ux, uy };
}

function paint(p: SquirePose, gear: Gear, spearPal: boolean): string[] {
  const cv = new Canvas(W, H);
  const { to, from, inBody } = body(p);
  const lift = (x: number, y: number): [number, number] => [x + p.bx, y + p.by + p.crouch];
  const leg = (hip: readonly [number, number], foot: number, f: readonly number[], shade: (l: Lit) => number): void => {
    const [hx, hy] = to(hip[0], hip[1]);
    const ax = foot + (f[0] ?? 0);
    const ay = G - 1.4 - (f[1] ?? 0);
    const k = ik(hx, hy, ax, ay, LEG[0], LEG[1], -1);
    cv.part(sdf.smooth(0.8, sdf.capsule(hx, hy, k.jx, k.jy, 1.5, 1.3), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.3, 1.1)), shade, { depth: 1.5 });
    // The sabaton: a short wedge pointing forward along the ground (tilted with the lift).
    cv.part(sdf.capsule(k.ex - 0.6, k.ey + 0.6, k.ex + 1.9, k.ey + 0.9 - (f[1] ?? 0) * 0.15, 1.0, 0.7), shade, { depth: 1 });
  };
  // ---- Behind: the far leg and the far (weapon) arm.
  leg(HIPS.far, FEET.far, p.ff, steelFar);
  const [fsx, fsy] = to(SHOULDER.far[0], SHOULDER.far[1]);
  const [whx, why] = lift(p.wh[0] ?? 0, p.wh[1] ?? 0);
  const wk = ik(fsx, fsy, whx, why, ARM[0], ARM[1], 1);
  cv.part(sdf.smooth(0.8, sdf.capsule(fsx, fsy, wk.jx, wk.jy, 1.3, 1.1), sdf.capsule(wk.jx, wk.jy, wk.ex, wk.ey, 1.1, 1.0), sdf.circle(wk.ex, wk.ey, 1.2)), steelFar, { depth: 1.4 });
  // ---- In front (ids from here on): the near leg, the tabard, the aventail, the helm, the near arm, the buckler.
  const front0 = cv.part(() => 1, () => 0);
  leg(HIPS.near, FEET.near, p.nf, steelNear);
  const tabard = sdf.smooth(1.2, sdf.box(18.1, 23.0, 3.8, 3.3, 0, 1.6), sdf.poly([[14.6, 25], [21.8, 25], [22.7, 28.4], [13.7, 28.4]]));
  const [cloth0, cloth1] = spearPal ? [G0, G1] : [A0, A1];
  cv.part(inBody(tabard), (l: Lit) => (l.light > 0.5 || (l.rim > 0.7 && l.d > -1.1) ? cloth1 : cloth0), { depth: 3 });
  // The belt and its buckle, the lozenge (♦) on the chest.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = cv.get(x, y);
      if (v !== cloth0 && v !== cloth1) continue;
      const [u, w] = from(x + 0.5, y + 0.5);
      if (w > 25.1 && w < 26.2) cv.set(x, y, u > 19.6 && u < 20.8 ? G1 : B1);
    }
  const [lx, ly] = to(18.2, 27.2);
  const loz = spearPal ? CR : G1;
  for (const [dx, dy] of [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]] as const) {
    const X = Math.floor(lx) + dx;
    const Y = Math.floor(ly) + dy;
    const v = cv.get(X, Y);
    if (v === cloth0 || v === cloth1) cv.set(X, Y, dy < 0 || dx > 0 || (dx === 0 && dy === 0) ? loz : spearPal ? B2 : G0);
  }
  // The collar: mail over the shoulders, under the chin.
  cv.part(inBody(sdf.ellipse(18.1, 21.0, 3.0, 1.1)), mailShade, { depth: 1.5 });
  // The head: a young face (a nose, an eye in the brim's shade), his hair at the nape; over it the kettle hat.
  const hx = p.head[0] ?? 0;
  const hy = p.head[1] ?? 0;
  const fx = HEAD.cx + hx;
  const fy = HEAD.cy + hy;
  const face = sdf.smooth(0.6, sdf.ellipse(fx, fy, 2.4, 2.4), sdf.capsule(fx + 2.0, fy - 0.1, fx + 3.1, fy + 0.3, 0.55, 0.5));
  cv.part(inBody(face), (l: Lit) => {
    const [u, v] = from(l.x + 0.5, l.y + 0.5);
    if (u < fx - 1.5 || (u < fx - 0.6 && v < fy - 0.6)) return v > fy + 1.2 ? B1 : B2;
    return l.light > 0.3 || v < fy + 1 ? SK : B3;
  }, { depth: 1.6 });
  const hat = sdf.union(
    sdf.above(sdf.ellipse(fx - 0.3, HEAD.brim + hy + 0.2, 2.8, 2.3), HEAD.brim + hy + 0.2),
    sdf.capsule(fx - 4.0, HEAD.brim + hy + 0.6, fx + 3.6, HEAD.brim + hy + 0.4, 0.55, 0.55),
  );
  cv.part(inBody(hat), helmShade, { depth: 1.8, contour: S1 });
  // The near pauldron and arm (to the buckler hand).
  const [nsx, nsy] = to(SHOULDER.near[0], SHOULDER.near[1]);
  const [shx, shy] = lift(p.sh[0] ?? 0, p.sh[1] ?? 0);
  const nk = ik(nsx, nsy, shx, shy, ARM[0], ARM[1], 1);
  cv.part(sdf.smooth(0.8, sdf.capsule(nsx, nsy, nk.jx, nk.jy, 1.4, 1.2), sdf.capsule(nk.jx, nk.jy, nk.ex, nk.ey, 1.2, 1.1), sdf.circle(nk.ex, nk.ey, 1.3)), steelNear, { depth: 1.6, contour: S0 });
  cv.part(sdf.circle(nsx + 0.2, nsy - 0.1, 1.9), steelNear, { depth: 1.6, contour: S0 });
  if (gear.shield) {
    const bx = nk.ex + 0.6;
    const by = nk.ey;
    cv.part(sdf.circle(bx, by, 3.3), (l: Lit) => {
      if (l.d > -1.05) return l.rim > 0.5 ? S4 : l.light > 0.5 ? S3 : S2;
      if (Math.hypot(l.x + 0.5 - bx, l.y + 0.5 - by) < 1.1) return l.light > 0.5 ? S4 : S3;
      return l.light > 0.62 ? B3 : l.light > 0.3 ? B2 : B1;
    }, { depth: 2.4, contour: O });
    if (p.crack) {
      cv.line(bx - 0.4, by - 3, bx + 0.3, by - 0.6, O);
      cv.line(bx + 0.3, by - 0.6, bx - 1.2, by + 2.6, O);
    }
  }
  // The split buckler's halves, falling.
  const hv = p.halves;
  for (let i = 0; i + 2 < hv.length; i += 3) {
    const x = hv[i]!;
    const y = hv[i + 1]!;
    // The steel rim on the round edge only; the split face shows the oak.
    cv.part(half(x, y, hv[i + 2]!), (l: Lit) => (Math.hypot(l.x + 0.5 - x, l.y + 0.5 - y) > 2.3 ? (l.light > 0.5 ? S3 : S2) : l.light > 0.45 ? B3 : B2), { depth: 1.6, contour: O });
  }
  // Tidy the body before the weapon goes in: a 1-px shaft on a diagonal has no 4-neighbours and would be erased.
  cv.tidy({ spurs: false });
  // ---- The weapon, laid in behind the near parts (a dropped one lies over everything).
  let wpn: ReturnType<typeof weapon> | null = null;
  const loose = p.loose.length === 3;
  if (gear.weapon !== 'none') {
    wpn = weapon(gear.weapon, loose ? p.loose[0]! : wk.ex, loose ? p.loose[1]! : wk.ey, loose ? p.loose[2]! : p.wa, p.pen);
    for (let i = 0; i < W * H; i++) {
      const v = wpn.cv.px[i]!;
      if (!v || (!loose && cv.own[i]! >= front0)) continue;
      cv.px[i] = v;
      cv.own[i] = -1;
    }
  }
  cv.outline(O);
  // The eye: one dark pixel under the brim, on the face's front.
  {
    const [ex, ey] = to(fx + 1.4, HEAD.brim + hy + 1.7);
    const X = Math.floor(ex);
    const Y = Math.floor(ey);
    if (cv.get(X, Y) === SK || cv.get(X, Y) === B3) cv.set(X, Y, O);
  }
  if (wpn && !loose) {
    const [tx, ty] = wpn.tip;
    // The thrust's smear: the blade's ghost fused to it above and below (over its outline), behind the point,
    // thinning and breaking toward the tail.
    if (p.smear > 0) {
      const n = Math.round(p.smear);
      for (const side of [-1, 1]) {
        const ox = -wpn.uy * side;
        const oy = wpn.ux * side;
        for (let k = 2; k <= n; k++) {
          if (k > n * 0.55 && (k + (side > 0 ? 1 : 0)) % 2) continue;
          if (side > 0 && k > n * 0.8) continue;
          const x = Math.floor(tx - wpn.ux * k + ox);
          const y = Math.floor(ty - wpn.uy * k + oy);
          const v = cv.get(x, y);
          if (v === 0 || v === O) cv.set(x, y, side < 0 ? (k < n * 0.35 ? S4 : S3) : S2);
        }
      }
    }
    if (p.glint) {
      const X = Math.floor(tx + wpn.ux);
      const Y = Math.floor(ty + wpn.uy);
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : S4);
    }
  }
  if (p.spark && gear.shield) {
    const X = Math.floor(nk.ex + 2.4);
    const Y = Math.floor(nk.ey - 1.6);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, -1]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : dx === 2 ? S3 : S4);
  }
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];

function clipsFor(gear: Gear): Record<string, Clip> {
  const sp = gear.weapon === 'spear';
  const draw = (q: SquirePose): string[] => paint(q, gear, sp);
  /** The near hand: the buckler forward at the waist, or a gauntlet raised in front once it is gone. */
  const SH = gear.shield ? [23.8, 24.2] : [22.6, 22.6];
  const base: SquirePose = { ...(sp ? SPEAR_BASE : BASE), sh: SH };
  const wh0 = base.wh[0]!;
  const wh1 = base.wh[1]!;

  const idle = frames(6).map((t) => {
    const s = Math.sin(TAU * t);
    return draw({
      ...base,
      crouch: Math.round(0.5 - 0.5 * Math.cos(TAU * t)),
      wa: base.wa + (sp ? 0 : 3 * s),
      wh: [wh0 + (sp ? 0 : 0.3 * s), wh1],
      pen: [-4 + 0.8 * s, 2.4 + 0.6 * Math.cos(TAU * t)],
    });
  });

  // A marching gait: each foot plants and slides back, then swings forward lifted; the body bobs on the passing feet.
  const STRIDE = sp ? 2.6 : 2.8;
  const foot = (u0: number): [number, number] => {
    const u = ((u0 % 1) + 1) % 1;
    if (u < 0.5) return [STRIDE - 2 * STRIDE * (u / 0.5), 0];
    const s = (u - 0.5) / 0.5;
    return [-STRIDE + 2 * STRIDE * ease.inOut(s), Math.sin(s * Math.PI) * 1.7];
  };
  const move = frames(8).map((t) => {
    const s = Math.sin(TAU * t * 2);
    return draw({
      ...base,
      lean: base.lean + 2,
      by: Math.cos(TAU * t * 2) > 0.3 ? 0 : -1,
      nf: foot(t),
      ff: foot(t + 0.5),
      wh: [wh0 + 0.4 * Math.sin(TAU * t), wh1 + (sp ? 0 : 0.3 * s)],
      wa: base.wa + (sp ? -4 + 3 * Math.sin(TAU * t) : 2 * Math.sin(TAU * t)),
      sh: [SH[0]! - 0.5 * Math.sin(TAU * t), SH[1]!],
      pen: [-5.2 + 0.6 * s, 1.2 + 0.8 * Math.cos(TAU * t * 2)],
    });
  });

  // The windup: a coil back over the planted front foot, the point drawn in level, the glint on the last frame.
  const WINDUP: Key<SquirePose>[] = sp
    ? [
        { at: 0, pose: {} },
        { at: 0.22, pose: { lean: 0, crouch: 0.6, wh: [18, 22.6], wa: 54, pen: [-4.8, 1.6] }, ease: ease.out },
        { at: 0.55, pose: { lean: -5, crouch: 1.2, ff: [-1, 0], wh: [15.4, 20.6], wa: 8, pen: [-4.6, 2.4], sh: [SH[0]! - 1, SH[1]!] }, ease: ease.inOut },
        { at: 0.86, pose: { lean: -7, crouch: 1.6, wh: [13.6, 20.4], wa: 3, pen: [-4.4, 2.8] }, ease: ease.out },
        { at: 1, pose: { lean: -7, crouch: 1.6, wh: [13.4, 20.4], wa: 3, glint: true } },
      ]
    : [
        { at: 0, pose: {} },
        { at: 0.25, pose: { lean: 1, crouch: 0.5, wh: [19.6, 20.4], wa: 12 }, ease: ease.out },
        { at: 0.6, pose: { lean: -5, crouch: 1.2, ff: [-1, 0], wh: [15.6, 19.8], wa: 4, sh: [SH[0]! - 1.2, SH[1]! - 0.4] }, ease: ease.inOut },
        { at: 0.88, pose: { lean: -7, crouch: 1.6, wh: [14.4, 19.6], wa: 2 }, ease: ease.out },
        { at: 1, pose: { lean: -7, crouch: 1.6, wh: [14.2, 19.6], wa: 2, glint: true } },
      ];
  const windup = sample(base, WINDUP, frames(sp ? 10 : 9, true)).map(draw);

  // The thrust: the stamp forward (the front foot steps), the smear behind the point, the overshoot, then the hold.
  const reach = sp ? 28 : 28.4;
  const lunge = { bx: 2, nf: [2.6, 0], ff: [0.4, 0] };
  const SHB = [SH[0]! - 1, SH[1]! - 0.2];
  const attack = [
    draw({ ...base, ...lunge, bx: 1.4, lean: 9, crouch: 1, wh: [reach - 1.6, 20.4], wa: 0, smear: sp ? 17 : 12, sh: SHB, pen: [-6, 0.4] }),
    draw({ ...base, ...lunge, lean: 12, crouch: 1, wh: [reach, 20.5], wa: 0, smear: sp ? 9 : 6, sh: SHB, pen: [-6.2, 0.2] }),
    draw({ ...base, ...lunge, lean: 12, crouch: 1, wh: [reach + 0.4, 20.6], wa: -1, sh: SHB, pen: [-5.8, 0.8] }),
    draw({ ...base, ...lunge, lean: 11, crouch: 1, wh: [reach, 20.8], wa: -2, sh: SHB, pen: [-5.4, 1.4] }),
    draw({ ...base, ...lunge, lean: 10, crouch: 1, wh: [reach - 0.6, 21], wa: -3, sh: SHB, pen: [-5, 1.8] }),
    draw({ ...base, ...lunge, lean: 10, crouch: 1, wh: [reach - 1.2, 21.2], wa: -5, sh: SHB, pen: [-4.8, 2.2] }),
  ];

  // The recovery (the punish): the point drops, guard down, the body hunched; it rises back to guard at the end.
  const RECOVER: Key<SquirePose>[] = [
    { at: 0, pose: { ...lunge, lean: 9, crouch: 1, wh: [reach - 1.6, 21.4], wa: -10, sh: SHB, pen: [-4.6, 2.4] } },
    { at: 0.3, pose: { lean: 8, crouch: 1.4, wh: [reach - 4, 24], wa: sp ? -16 : -34, sh: [SH[0]! - 0.6, SH[1]! + 1.4] }, ease: ease.out },
    { at: 0.62, pose: { bx: 1, nf: [1.4, 0], lean: 7, crouch: 1.2, wh: [reach - 4.6, 24.2], wa: sp ? -14 : -30 } },
    { at: 1, pose: { ...base, bx: 0, nf: [0, 0], ff: [0, 0] }, ease: ease.inOut },
  ];
  const recover = sample(base, RECOVER, frames(6, true)).map(draw);

  // Death: a stagger back, a knee, the weapon falls, it topples face down.
  const lay = sp ? [16, 30.6, 0] : [27, 30.6, 4];
  const DEATH: Key<SquirePose>[] = [
    { at: 0, pose: { lean: -12, crouch: 0.4, head: [-0.5, 0], wh: [17.4, 16.8], wa: 70, sh: [SH[0]! - 3, SH[1]! - 2], ff: [-1.2, 0] } },
    { at: 0.2, pose: { lean: 6, crouch: 2.6, head: [0, 0.3], wh: [22, 24.6], wa: -50, nf: [1.2, 0], ff: [-1.6, 0], sh: [SH[0]!, SH[1]! + 1] }, ease: ease.out },
    { at: 0.4, pose: { lean: 24, crouch: 4, loose: lay, wh: [23.4, 26.6], sh: [SH[0]! + 1.4, Math.min(27, SH[1]! + 2.4)] } },
    { at: 0.6, pose: { lean: 52, crouch: 3.4, nf: [-1.4, 0.6], ff: [-3.2, 0.4], wh: [26, 28.4], sh: [SH[0]! + 3.6, 27.4] }, ease: ease.in },
    { at: 0.8, pose: { lean: 80, crouch: 1.7, nf: [-4.4, 1.4], ff: [-5.6, 1.2], wh: [29, 29.6], sh: [SH[0]! + 5, 28] }, ease: ease.in },
    { at: 1, pose: { lean: 84, crouch: 1.5, wh: [29.4, 29.8] }, ease: ease.out },
  ];
  const death = sample(base, DEATH, frames(6, true)).map(draw);

  const out: Record<string, Clip> = { idle, move, windup, attack, recover, death };
  if (gear.shield) {
    // The block: the hit lands on the buckler with a spark, it cracks, splits, and its halves fall; it steadies bare.
    const bx = SH[0]! + 0.6;
    const by = SH[1]!;
    const BLOCK: Key<SquirePose>[] = [
      { at: 0, pose: { lean: -8, crouch: 1, sh: [SH[0]! - 1.4, SH[1]! - 0.6], spark: true, ff: [-0.6, 0] } },
      { at: 0.2, pose: { lean: -10, crouch: 1.2, crack: 1, spark: false, sh: [SH[0]! - 1.6, SH[1]! - 0.4] } },
      { at: 0.4, pose: { lean: -8, halves: [bx - 0.6, by - 0.6, 10, bx + 2.2, by + 0.8, 190], sh: [21, 22.6] } },
      { at: 0.6, pose: { lean: -6, halves: [bx - 1.6, by + 2.6, -30, bx + 3.2, by + 3.2, 220] } },
      { at: 0.8, pose: { lean: -3, halves: [bx - 2, 29.4, -80, bx + 4.6, 29.6, 260] }, ease: ease.in },
      { at: 1, pose: { lean: 0, halves: [bx - 2.1, 29.8, -90, bx + 5, 29.9, 270], sh: [22.6, 22.6] } },
    ];
    // Drawn without the whole buckler from the split on.
    out['block'] = sample(base, BLOCK, frames(6, true)).map((q, i) => paint(q, i >= 2 ? { ...gear, shield: false } : gear, sp));
  }
  return out;
}

const clips: Record<string, Clip> = {};
const put = (set: Record<string, Clip>, suffix: string, bare: boolean): void => {
  for (const [k, v] of Object.entries(set)) clips[`${bare ? `bare${k[0]!.toUpperCase()}${k.slice(1)}` : k}${suffix}`] = v;
};
put(clipsFor({ weapon: 'sword', shield: true }), '', false);
put(clipsFor({ weapon: 'sword', shield: false }), '', true);
put(clipsFor({ weapon: 'spear', shield: true }), 'Spear', false);
put(clipsFor({ weapon: 'spear', shield: false }), 'Spear', true);
// Hurt (gear-free: the framework plays `hurt` for every variant, mostly under the white flash): knocked back, the arms
// thrown up, settling.
const HURT: Key<SquirePose>[] = [
  { at: 0, pose: { lean: -14, crouch: 0.6, head: [-0.6, -0.2], wh: [17, 18], sh: [19.6, 19.6], ff: [-1.4, 0] } },
  { at: 0.5, pose: { lean: -9, crouch: 1.2, head: [-0.3, 0], wh: [18.4, 20.4], sh: [21, 21.4], ff: [-1, 0] }, ease: ease.out },
  { at: 1, pose: { lean: -3, crouch: 0.6, head: [0, 0], wh: [20, 21.4], sh: [22, 22.6], ff: [-0.4, 0] }, ease: ease.inOut },
];
clips['hurt'] = sample(BASE, HURT, frames(3, true)).map((q) => paint(q, { weapon: 'none', shield: false }, false));

const sheet: GridSheet = { id: 'diamonds-squire', palette, frameW: W, frameH: H, clips };

export default sheet;
