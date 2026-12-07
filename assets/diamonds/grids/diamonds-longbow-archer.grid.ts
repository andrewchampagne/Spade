/**
 * Longbow Archer (DESIGN_BIBLE §13.4, M 20×30; the variant table in progress/P3-DIAMONDS.md; P3-DI-T26 re-animated on
 * the kit): a forest archer in a short cape over a leather jerkin, a quiver of crimson-fletched arrows on the back.
 * 48×36 frames, facing right, the soles on the bottom row (feet origin), the body's centre on x 20 (the view's
 * `origin.x` 4), so a full draw (the arrowhead 19 px ahead) and a fall either way both fit.
 *
 * Each frame is painted from a pose (`ArcherPose`) with the animation kit: the legs and arms are two-bone reaches (the
 * far ones a shade darker, behind; the draw arm's bones change length as it folds to the jaw), the cape, jerkin and
 * head lean and crouch over the hips; the bow rides the far hand (its limbs bend with the draw), the arrows and the
 * crossbow lie over the body and under the near hand; then the 1-px ink outline; the string, the flame and the glint
 * go on top. Variants (one sheet, camelCase clips):
 *   - `longbow` (base clips): a maroon hood and cape, a tall yew longbow; draws three arrows fanned on the string.
 *   - `crossbow` (`…Crossbow` clips): a steel kettle helm over a mail coif, a riveted brigandine, a crossbow shouldered
 *     to aim; it reloads with a cranequin, the crank turning.
 *   - `fire` (`…Fire` clips): an ember-red hood and cape with a torch-orange hem, a fire pot at the belt; it carries
 *     its burning arrow like a torch, lights the next one at the pot.
 * Clips per variant, fitted to the brain's stages (120 Hz ticks; the def's fps): idle 6 (breath, the cape and the
 * flame stirring), move 8 (a light walk, the cape trailing) and retreat 8 (the same, stepping back), windup 9 longbow
 * (72 ticks) / 10 crossbow and fire (90): the draw or the aim, the glint on the last frame; attack 6 (the loose: the
 * string snaps past straight and back, the draw hand flies past the ear, the bow arm kicks; the crossbow's prod springs
 * and the stock jumps), recover 6 (the bow lowers), duck 10 (crouched behind cover: the quiver checked, the crossbow
 * cranked and loaded, the fire arrow lit; it rises into the idle pose), death 6 (per variant: it buckles and falls on
 * its face, the bow dropped; the crossbowman goes over backwards; the fire archer's arrow burns on in the grass).
 * `hurt` 3 is gear-free (the framework plays it for every variant, under the white flash).
 * 16 colours: `DIAMONDS` foliage ×4, bark ×4, steel ×4, rose-gold skin, the torch + the universal ink and glint.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, linePoints, ramp, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 48;
const H = 36;
const G = 36;
const r = DIAMONDS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('foliage', 0), c('foliage', 1), c('foliage', 2), c('foliage', 3),
  c('bark', 0), c('bark', 1), c('bark', 2), c('bark', 3), c('roseGold', 0), c('steel', 1), c('steel', 2), c('steel', 3),
  c('steel', 4), c('torch', 0), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const F0 = 2;
const F1 = 3;
const F2 = 4;
const F3 = 5;
const K0 = 6;
const K1 = 7;
const K2 = 8;
const K3 = 9;
const SK = 10;
const S1 = 11;
const S2 = 12;
const S3 = 13;
const S4 = 14;
const T = 15;
const GL = 16;

type Kind = 'longbow' | 'crossbow' | 'fire';

export type ArcherPose = {
  /** Whole-body offset (px); the feet stay planted unless `nf`/`ff` move them. */
  bx: number;
  by: number;
  /** The upper body's lean about the hips (degrees, + forward) and the hips' drop (px). */
  lean: number;
  crouch: number;
  /** The head's offset over the shoulders (px, in the body's frame). */
  head: readonly number[];
  /** Near and far foot: [dx from rest, lift] (px). */
  nf: readonly number[];
  ff: readonly number[];
  /** The cape's hem offset (px, in the body's frame). */
  cape: readonly number[];
  /** The far (bow) hand's target and the near (draw) hand's (frame px, moved with the body). */
  bh: readonly number[];
  dh: readonly number[];
  /** The draw arm's bone lengths (it folds to the jaw at full draw) and its elbow side (±1; switch it at full reach). */
  nl: readonly number[];
  nb: number;
  /** Longbow: the bow's axis (degrees, 90 upright). Crossbow: the stock (0 level, forward). */
  wa: number;
  /** Longbow: 0 braced → 1 full draw (< 0 the limbs spring past). Crossbow: 0 slack → 1 spanned. */
  bend: number;
  /** Longbow: the string on the near hand. */
  nock: boolean;
  /** Arrows on the string (longbow, fire) or a bolt in the groove (crossbow, 1). */
  arrows: number;
  /** Arrows held in the near hand at this angle (degrees; [] = none), fanned `fan` degrees apart. */
  held: readonly number[];
  fan: number;
  /** The string's overshoot past straight after the loose (px, + forward). */
  snap: number;
  glint: boolean;
  /** The fire arrow's flame: 0 none, 1 catching, 2 burning, 3 flared (the glint). */
  flame: number;
  /** The crossbow's grip (the trigger hand; frame px, moved with the body). */
  xg: readonly number[];
  /** The cranequin on the butt, its handle at this angle (degrees; [] = none). */
  crank: readonly number[];
  /** A dropped weapon [x, y, angle] and a dropped (burning) arrow [x, y, angle] on the ground ([] = none). */
  loose: readonly number[];
  lay: readonly number[];
};

const BASE: ArcherPose = {
  bx: 0, by: 0, lean: 2, crouch: 0, head: [0, 0], nf: [0, 0], ff: [0, 0], cape: [0, 0],
  bh: [26.8, 22.4], dh: [21.4, 24.4], nl: [4.6, 4.4], nb: 1, wa: 80, bend: 0, nock: false, arrows: 0, held: [], fan: 0,
  snap: 0, glint: false, flame: 0, xg: [22.6, 22.8], crank: [], loose: [], lay: [],
};

// ---- The body's frame (frame px before the pose).
const HIP = [20, 25] as const;
const HIPS = { near: [20.9, 25.3], far: [19.2, 25.0] } as const;
const FEET = { near: 22.2, far: 17.8 } as const;
const LEG = [5.4, 5.5] as const;
const ARM = [4.6, 4.4] as const;
const SHOULDER = { near: [19.3, 16.7], far: [21.4, 16.3] } as const;
const HEAD = { cx: 20.8, cy: 11.4 };
/** The arrow's length (nock to point) and the longbow's half-length. */
const ARROW = 16;
const BOW = 13;

interface Look {
  readonly hood: readonly [number, number, number];
  readonly cape: readonly [number, number];
  readonly trim: number;
  readonly torso: readonly [number, number, number];
  readonly sleeve: readonly [number, number, number];
  readonly hand: number;
}
const LOOK: Record<Kind, Look> = {
  longbow: { hood: [F0, F1, F2], cape: [F0, F1], trim: F1, torso: [K1, K2, K3], sleeve: [K1, K2, K3], hand: SK },
  crossbow: { hood: [S1, S2, S3], cape: [F0, F1], trim: F1, torso: [S1, S2, S3], sleeve: [K0, K1, K2], hand: K2 },
  fire: { hood: [F2, F3, T], cape: [F1, F2], trim: T, torso: [K1, K2, K3], sleeve: [K1, K2, K3], hand: SK },
};

function body(p: ArcherPose) {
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

/** The longbow's shape from its grip: points along the limbs (t −1 bottom tip … 1 top tip), curved back by the draw. */
function bowGeom(gx: number, gy: number, wa: number, bend: number) {
  const ax = Math.cos(rad(wa));
  const ay = -Math.sin(rad(wa));
  const nx = -ay;
  const ny = ax;
  const L = BOW * (1 - 0.07 * Math.max(0, bend));
  const bulge = 2.1 + 2.9 * bend;
  const pt = (t: number): [number, number] => [gx + ax * L * t - nx * bulge * t * t, gy + ay * L * t - ny * bulge * t * t];
  return { nx, ny, pt, top: pt(1), bot: pt(-1) };
}

/** The crossbow from its grip along the stock (`s` px forward, `h` px up). */
function xbowGeom(gx: number, gy: number, wa: number, bend: number) {
  const ux = Math.cos(rad(wa));
  const uy = -Math.sin(rad(wa));
  const nx = uy;
  const ny = -ux;
  const at = (s: number, h = 0): [number, number] => [gx + ux * s + nx * h, gy + uy * s + ny * h];
  const back = 0.6 + 1.5 * bend;
  return { ux, uy, at, tips: [at(11 - back, 5.2), at(11 - back, -5.2)] as const, nut: at(10.4 - 6.4 * Math.max(0, bend)) };
}

/** Where the crossbow's hands go when it is held by the stock (the trigger and the fore-end). */
const aimHands = (g: readonly number[], wa: number): { dh: number[]; bh: number[]; xg: number[] } => {
  const ux = Math.cos(rad(wa));
  const uy = -Math.sin(rad(wa));
  return { xg: [g[0]!, g[1]!], dh: [g[0]! - uy * 0.6, g[1]! + ux * 0.6], bh: [g[0]! + ux * 7.2 - uy * 1.1, g[1]! + uy * 7.2 + ux * 1.1] };
};

function paint(p: ArcherPose, kind: Kind, fi: number, gearFree = false): string[] {
  const cv = new Canvas(W, H);
  const look = LOOK[gearFree ? 'longbow' : kind];
  const xbow = kind === 'crossbow' && !gearFree;
  const { to, from, inBody } = body(p);
  const lift = (x: number, y: number): [number, number] => [x + p.bx, y + p.by + p.crouch];
  const hx = p.head[0] ?? 0;
  const hy = p.head[1] ?? 0;
  const pts: [number, number, number][] = [];
  const after: (() => void)[] = [];
  /** A 1-px line painted after `tidy` (thin parts survive it), skipping pixels the parts from `skip` on own. */
  const seg = (x0: number, y0: number, x1: number, y1: number, col: number | ((t: number) => number), skip = Infinity): void => {
    const q = linePoints(Math.round(x0 - 0.5), Math.round(y0 - 0.5), Math.round(x1 - 0.5), Math.round(y1 - 0.5));
    q.forEach(([x, y], i) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      if (cv.own[y * W + x]! >= skip) return;
      cv.set(x, y, typeof col === 'number' ? col : col(q.length > 1 ? i / (q.length - 1) : 0));
    });
  };
  const dot = (x: number, y: number, col: number, skip = Infinity): void => {
    const X = Math.floor(x);
    const Y = Math.floor(y);
    if (X < 0 || Y < 0 || X >= W || Y >= H || cv.own[Y * W + X]! >= skip) return;
    cv.set(X, Y, col);
  };
  const steelNear = ramp([S1, S2, S3], { rim: S4, cuts: [0.36, 0.7] });
  const shade3 = (t: readonly [number, number, number], rim = true) => ramp([t[0], t[1], t[2]], { rim: rim ? t[2] : undefined, cuts: [0.38, 0.74] });
  const legNear = ramp([K0, K1, K2], { cuts: [0.4, 0.78] });
  const legFar = ramp([K0, K1], { cuts: [0.55] });
  const leg = (hip: readonly [number, number], foot: number, f: readonly number[], shade: (l: Lit) => number, boot: number): void => {
    const [hx0, hy0] = to(hip[0], hip[1]);
    const ax = foot + (f[0] ?? 0);
    const ay = G - 1.5 - (f[1] ?? 0);
    const k = ik(hx0, hy0, ax, ay, LEG[0], LEG[1], -1);
    cv.part(sdf.smooth(0.8, sdf.capsule(hx0, hy0, k.jx, k.jy, 1.7, 1.4), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.4, 1.2)), shade, { depth: 1.6 });
    cv.part(sdf.capsule(k.ex - 0.8, k.ey + 0.5, k.ex + 2.0, k.ey + 0.9 - (f[1] ?? 0) * 0.15, 1.1, 0.8), (l: Lit) => (l.light > 0.6 ? boot + 1 : boot), { depth: 1 });
  };
  const arm = (sh: readonly [number, number], hand: readonly number[], len: readonly number[], bend: 1 | -1, near: boolean, withHand: boolean): { ex: number; ey: number } => {
    const [sx, sy] = to(sh[0], sh[1]);
    const [tx, ty] = lift(hand[0] ?? 0, hand[1] ?? 0);
    const k = ik(sx, sy, tx, ty, len[0] ?? ARM[0], len[1] ?? ARM[1], bend);
    const sl = look.sleeve;
    cv.part(sdf.smooth(0.8, sdf.capsule(sx, sy, k.jx, k.jy, 1.4, 1.2), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.2, 1.0)), near ? shade3(sl) : ramp([sl[0], sl[1]], { cuts: [0.55] }), { depth: 1.4, contour: near ? sl[0] : 0 });
    if (withHand) cv.part(sdf.circle(k.ex, k.ey, 1.2), (l: Lit) => (l.light > 0.5 || !near ? look.hand : look.hand === SK ? K3 : K1), { depth: 1 });
    return { ex: k.ex, ey: k.ey };
  };

  // ---- Behind: the cape, the quiver, the far leg, the far arm.
  const cdx = p.cape[0] ?? 0;
  const cdy = p.cape[1] ?? 0;
  if (!xbow) {
    const cape = sdf.smooth(1.2, sdf.poly([[21.2, 15.4], [17.2, 15.6], [14.6 + cdx, 27.2 + cdy], [17.4 + cdx * 0.7, 28.0 + cdy * 0.8], [20.4 + cdx * 0.3, 27.4 + cdy * 0.5], [21.4, 21]]), sdf.circle(19.6, 16.4, 2.2));
    const [c0, c1] = look.cape;
    cv.part(inBody(cape), (l: Lit) => (l.light > 0.55 ? c1 : c0), { depth: 2 });
    // The hem's trim: the cape's lowest pixel row in each column.
    for (let x = 0; x < W; x++)
      for (let y = H - 1; y >= 0; y--) {
        const v = cv.get(x, y);
        if (v === c0 || v === c1) {
          cv.set(x, y, look.trim);
          break;
        }
      }
    // The quiver across the back, its crimson fletchings over the shoulder.
    const [q0x, q0y] = to(17.0, 14.2);
    const [q1x, q1y] = to(18.8, 23.2);
    cv.part(sdf.capsule(q0x, q0y, q1x, q1y, 1.5, 1.2), (l: Lit) => (l.light > 0.62 ? K3 : l.light > 0.3 ? K2 : K1), { depth: 1.2, contour: K0 });
    cv.part(sdf.capsule(q0x - 0.2, q0y + 0.6, q0x + 0.8, q0y + 0.2, 1.4), () => K0, { depth: 1 });
    for (const [u, v] of [[15.9, 12.6], [16.9, 12.0], [17.9, 12.5]] as const) {
      const [x, y] = to(u, v);
      pts.push([x, y, F3]);
    }
  } else {
    // The crossbowman's bolt case on the far hip.
    const [b0x, b0y] = to(17.6, 22.0);
    cv.part(sdf.box(b0x, b0y + 1.4, 1.3, 2.4, rad(-p.lean), 0.5), (l: Lit) => (l.light > 0.55 ? K2 : K1), { depth: 1 });
    pts.push([b0x - 0.4, b0y - 1.6, K3], [b0x + 0.6, b0y - 1.4, K3]);
  }
  leg(HIPS.far, FEET.far, p.ff, legFar, K0);
  const farArm = arm(SHOULDER.far, p.bh, ARM, 1, false, false);
  // ---- The longbow, in the far hand (in front of the far arm, behind the body).
  let bow: ReturnType<typeof bowGeom> | null = null;
  const inHand = p.loose.length !== 3 && !gearFree;
  if (!xbow && inHand) {
    bow = bowGeom(farArm.ex, farArm.ey, p.wa, p.bend);
    const limbs: Sdf[] = [];
    for (let i = 0; i < 10; i++) {
      const t0 = -1 + i / 5;
      const t1 = t0 + 0.2;
      const [x0, y0] = bow.pt(t0);
      const [x1, y1] = bow.pt(t1);
      limbs.push(sdf.capsule(x0, y0, x1, y1, 1.25 - 0.6 * Math.abs(t0), 1.25 - 0.6 * Math.abs(t1)));
    }
    cv.part(sdf.union(...limbs), ramp([K2, K3], { rim: K3, cuts: [0.4] }), { depth: 1 });
    const [g0x, g0y] = bow.pt(-0.14);
    const [g1x, g1y] = bow.pt(0.14);
    cv.part(sdf.capsule(g0x, g0y, g1x, g1y, 1.2), () => K0, { depth: 1 });
  }
  if (!gearFree) cv.part(sdf.circle(farArm.ex, farArm.ey, 1.15), () => (look.hand === SK ? K3 : K1), { depth: 1 });
  // ---- In front: the near leg, the jerkin, the head.
  leg(HIPS.near, FEET.near, p.nf, legNear, K0);
  const torso = sdf.smooth(1.4, sdf.box(20.3, 20.4, 3.4, 4.5, 0, 1.8), sdf.poly([[16.8, 23.6], [23.6, 23.6], [24.4, 27.6], [16.2, 27.6]]));
  const [t0, t1, t2] = look.torso;
  cv.part(inBody(torso), (l: Lit) => (l.rim > 0.7 && l.d > -1.1 ? t2 : l.light > 0.62 ? t2 : l.light > 0.3 ? t1 : t0), { depth: 3 });
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = cv.get(x, y);
      if (v !== t0 && v !== t1 && v !== t2) continue;
      const [u, w] = from(x + 0.5, y + 0.5);
      if (w > 23.4 && w < 24.6) cv.set(x, y, u > 21.6 && u < 22.8 ? S3 : K0);
      else if (xbow && w < 23 && Math.abs(((u - 18.4) % 2.2) - 0) < 0.55 && Math.abs(((w - 17.6) % 2.6) - 0) < 0.55) cv.set(x, y, S3);
    }
  if (kind === 'fire' && !gearFree) {
    // The fire pot at the belt: a little iron cup, an ember glowing in it.
    const [px, py] = to(23.4, 25.6);
    cv.part(sdf.box(px, py, 1.4, 1.3, rad(-p.lean * 0.3), 0.4), (l: Lit) => (l.light > 0.5 ? S2 : S1), { depth: 1 });
    after.push(() => dot(px, py - 1.3, T));
  }
  // The head: the hood (a cowl with its point trailing down the back) or the kettle helm over a mail coif.
  const HX = HEAD.cx + hx;
  const HY = HEAD.cy + hy;
  let faceId = -1;
  if (!xbow) {
    const hood = sdf.smooth(1.2, sdf.ellipse(HX, HY, 3.7, 4.0), sdf.capsule(HX - 2.2, HY - 1.6, HX - 5.0, HY + 2.6, 1.9, 0.7), sdf.ellipse(HX - 0.4, HY + 3.6, 3.6, 1.4));
    cv.part(inBody(hood), shade3(look.hood), { depth: 2.6, contour: look.hood[0] });
    faceId = cv.part(inBody(sdf.ellipse(HX + 2.1, HY + 0.8, 1.6, 2.1)), (l: Lit) => (l.y + 0.5 < to(HX + 2.1, HY - 0.6)[1] ? F0 : SK), { depth: 1, onPaint: true });
  } else {
    cv.part(inBody(sdf.ellipse(HX - 0.2, HY + 2.4, 2.9, 2.6)), ramp([S1, S2], { cuts: [0.55] }), { depth: 1.5 });
    faceId = cv.part(inBody(sdf.ellipse(HX + 1.8, HY + 2.2, 1.6, 1.6)), (l: Lit) => (l.light > 0.4 ? SK : K3), { depth: 1 });
    const helm = sdf.union(sdf.ellipse(HX, HY - 0.6, 3.3, 2.9), sdf.ellipse(HX + 0.2, HY + 0.9, 5.6, 1.0));
    cv.part(inBody(helm), ramp([S1, S2, S3, S4], { rim: S4, cuts: [0.3, 0.56, 0.84] }), { depth: 2, contour: S1 });
  }


  // ---- The arrows (over the body, under the near hand) and the crossbow.
  type Shaft = { x: number; y: number; ux: number; uy: number; len: number; from: number; fire: boolean };
  const shafts: Shaft[] = [];
  const fan = (x: number, y: number, ang: number, n: number, from: number): void => {
    for (let k = 0; k < n; k++) {
      const a = rad(ang + (k - (n - 1) / 2) * p.fan);
      shafts.push({ x, y, ux: Math.cos(a), uy: -Math.sin(a), len: ARROW, from, fire: kind === 'fire' });
    }
  };
  let nock: [number, number] | null = null;
  if (bow) {
    const midx = (bow.top[0] + bow.bot[0]) / 2 + bow.nx * p.snap;
    const midy = (bow.top[1] + bow.bot[1]) / 2 + bow.ny * p.snap;
    const [dhx, dhy] = lift(p.dh[0] ?? 0, p.dh[1] ?? 0);
    nock = p.nock ? [dhx, dhy] : [midx, midy];
    if (p.arrows > 0) {
      const [gx, gy] = bow.pt(0.06);
      const ang = (Math.atan2(-(gy - nock[1]), gx - nock[0]) * 180) / Math.PI;
      fan(nock[0], nock[1], ang, p.arrows, 0);
    }
  }
  let xb: ReturnType<typeof xbowGeom> | null = null;
  if (xbow && inHand) {
    const [gx, gy] = lift(p.xg[0] ?? 0, p.xg[1] ?? 0);
    xb = xbowGeom(gx, gy, p.wa, p.bend);
    const [b0x, b0y] = xb.at(-5.2, 0.4);
    const [b1x, b1y] = xb.at(1.8);
    const [b2x, b2y] = xb.at(12.2);
    cv.part(sdf.union(sdf.capsule(b0x, b0y, b1x, b1y, 1.6, 1.1), sdf.capsule(b1x, b1y, b2x, b2y, 1.0, 0.85)), ramp([K1, K2, K3], { rim: K3, cuts: [0.3, 0.64] }), { depth: 1, contour: K0 });
    const [pcx, pcy] = xb.at(11);
    const [ta, tb] = xb.tips;
    cv.part(sdf.union(sdf.capsule(pcx, pcy, ta[0], ta[1], 1.0, 0.6), sdf.capsule(pcx, pcy, tb[0], tb[1], 1.0, 0.6)), steelNear, { depth: 1 });
    if (p.crank.length === 1) {
      const [ax0, ay0] = xb.at(-4.6);
      cv.part(sdf.circle(ax0, ay0, 1.6), steelNear, { depth: 1, contour: S1 });
      const ca = rad(p.crank[0]!);
      const kx = ax0 + Math.cos(ca) * 3;
      const ky = ay0 - Math.sin(ca) * 3;
      after.push(() => {
        seg(ax0, ay0, kx, ky, S3);
        dot(kx, ky, S4);
      });
      const [rx, ry] = xb.at(-3);
      const nut = xb.nut;
      after.push(() => seg(rx, ry, nut[0], nut[1], S2));
    }
    if (p.arrows > 0) {
      const [nx0, ny0] = xb.nut;
      const [tx, ty] = xb.at(14.2);
      shafts.push({ x: nx0, y: ny0, ux: xb.ux, uy: xb.uy, len: Math.hypot(tx - nx0, ty - ny0), from: 0.4, fire: false });
    }
  }
  if (p.held.length === 1 && !gearFree) {
    const [dhx, dhy] = lift(p.dh[0] ?? 0, p.dh[1] ?? 0);
    const a = rad(p.held[0]!);
    const back = kind === 'fire' && p.fan === 0 ? 9 : 6;
    fan(dhx - Math.cos(a) * back, dhy + Math.sin(a) * back, p.held[0]!, kind === 'fire' ? 1 : Math.max(1, Math.round(p.fan > 0 ? 3 : 1)), 0);
  }
  // The near (draw) arm, over the arrows and the stock.
  const nearArm0 = cv.part(() => 1, () => 0);
  arm(SHOULDER.near, p.dh, p.nl, p.nb >= 0 ? 1 : -1, true, true);
  cv.part(sdf.circle(...to(SHOULDER.near[0] + 0.1, SHOULDER.near[1] - 0.1), 1.8), shade3(look.sleeve), { depth: 1.6, contour: look.sleeve[0] });
  // ---- A dropped weapon and a dropped arrow lie over everything.
  if (p.loose.length === 3 && !gearFree) {
    const [lx, ly, la] = p.loose as [number, number, number];
    if (xbow) {
      const g = xbowGeom(lx, ly, la, 0);
      const [b0x, b0y] = g.at(-5.2, 0.4);
      const [b2x, b2y] = g.at(12.2);
      cv.part(sdf.capsule(b0x, b0y, b2x, b2y, 1.3, 0.85), ramp([K1, K2, K3], { cuts: [0.3, 0.64] }), { depth: 1, contour: K0 });
      // Lying flat, its prod points at the viewer: a short steel stub, the string a pale tick.
      const [pcx, pcy] = g.at(10.6);
      const ta = g.at(9.8, 1.6);
      const tb = g.at(9.8, -1.6);
      cv.part(sdf.union(sdf.capsule(pcx, pcy, ta[0], ta[1], 1.1, 0.8), sdf.capsule(pcx, pcy, tb[0], tb[1], 1.1, 0.8)), steelNear, { depth: 1 });
    } else {
      const g = bowGeom(lx, ly, la, 0);
      const limbs: Sdf[] = [];
      for (let i = 0; i < 10; i++) {
        const q0 = g.pt(-1 + i / 5);
        const q1 = g.pt(-1 + (i + 1) / 5);
        limbs.push(sdf.capsule(q0[0], q0[1], q1[0], q1[1], 0.95, 0.95));
      }
      cv.part(sdf.union(...limbs), ramp([K1, K2, K3], { cuts: [0.3, 0.62] }), { depth: 1 });
      after.push(() => seg(g.top[0], g.top[1], g.bot[0], g.bot[1], S3));
    }
  }
  if (p.lay.length === 3) {
    const [lx, ly, la] = p.lay as [number, number, number];
    shafts.push({ x: lx, y: ly, ux: Math.cos(rad(la)), uy: -Math.sin(rad(la)), len: ARROW, from: 0, fire: kind === 'fire' });
  }

  cv.tidy({ spurs: false });
  // ---- Thin parts (after tidy): the quiver's fletchings, the trigger lever.
  for (const [x, y, col] of pts) dot(x, y, col, nearArm0);
  if (xb) {
    // The bolt's vanes on the nut side; the trigger lever under the stock.
    const [lx0, ly0] = xb.at(0.4, -1.4);
    const [lx1, ly1] = xb.at(-1.4, -2.6);
    seg(lx0, ly0, lx1, ly1, K1, nearArm0);
  }
  cv.outline(O);
  // The arrows: 1-px shafts with no ink (a fan of them reads as arrows, not a plank), steel heads, crimson fletching.
  const heads: [number, number, boolean][] = [];
  for (const s of shafts) {
    const px = -s.uy;
    const py = s.ux;
    const at = (t: number): [number, number] => [s.x + s.ux * t, s.y + s.uy * t];
    const [a0, a1] = at(s.from + 0.6);
    const [b0, b1] = at(s.len - 2);
    seg(a0, a1, b0, b1, K3, nearArm0);
    const [f0, f1] = at(s.from + 1.2);
    dot(f0 + px * 0.9, f1 + py * 0.9, F3, nearArm0);
    dot(f0 - px * 0.9, f1 - py * 0.9, F3, nearArm0);
    const [h0, h1] = at(s.len - 1);
    const [e0, e1] = at(s.len);
    if (s.fire) {
      dot(h0, h1, K0, nearArm0);
      dot(e0, e1, K0, nearArm0);
      dot(h0 + px * 0.8, h1 + py * 0.8, K0, nearArm0);
    } else {
      dot(h0, h1, S3, nearArm0);
      dot(e0, e1, S4, nearArm0);
      const [k0, k1] = at(s.len - 1.6);
      dot(k0 + px * 1.0, k1 + py * 1.0, S2, nearArm0);
      dot(k0 - px * 1.0, k1 - py * 1.0, S2, nearArm0);
    }
    heads.push([e0 + s.ux * 0.8, e1 + s.uy * 0.8, s.fire]);
  }
  // ---- On top: the string, the face, the flames, the glint.
  if (bow && nock) {
    const sc = p.nock || Math.abs(p.snap) > 0.3 ? S3 : S2;
    seg(bow.top[0], bow.top[1], nock[0], nock[1], sc, nearArm0);
    seg(nock[0], nock[1], bow.bot[0], bow.bot[1], sc, nearArm0);
  }
  if (xb) {
    const [ta, tb] = xb.tips;
    seg(ta[0], ta[1], xb.nut[0], xb.nut[1], S3, nearArm0);
    seg(xb.nut[0], xb.nut[1], tb[0], tb[1], S3, nearArm0);
  }
  for (const f of after) f();
  // The eye: one dark pixel in the face, toward the front.
  if (faceId >= 0) {
    // The frontmost skin pixel at eye level; the eye sits one in from it.
    let eye: [number, number, number] | null = null;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (cv.own[y * W + x] !== faceId || cv.get(x, y) !== SK) continue;
        const [u, v] = from(x + 0.5, y + 0.5);
        const s = u - Math.abs(v - (HY + (xbow ? 1.8 : 0.5))) * 1.6;
        if (!eye || s > eye[0]) eye = [s, x, y];
      }
    if (eye && cv.own[eye[2] * W + eye[1] - 1] === faceId) cv.set(eye[1] - 1, eye[2], O);
  }
  const flame = (x: number, y: number, size: number): void => {
    const X = Math.floor(x);
    const Y = Math.floor(y);
    const ph = fi % 3;
    const art =
      size >= 3
        ? [[0, -4, F3], [ph - 1, -5, F3], [-1, -3, T], [0, -3, T], [1, -3, F3], [-1, -2, T], [0, -2, GL], [1, -2, T], [-1, -1, T], [0, -1, GL], [1, -1, T], [0, 0, GL], [2, -2, F3], [-2, -1, F3]]
        : size >= 2
          ? [[ph - 1, -4, F3], [0, -3, T], [-1, -2, F3], [0, -2, T], [1, -2, ph === 1 ? F3 : T], [-1, -1, T], [0, -1, GL], [1, -1, T], [0, 0, GL]]
          : [[0, -2, ph === 0 ? F3 : T], [0, -1, T], [0, 0, GL], [ph === 2 ? 1 : -1, -1, F3]];
    for (const [dx, dy, col] of art as [number, number, number][]) cv.set(X + dx, Y + dy, col);
  };
  for (const [x, y, fire] of heads) {
    if (fire && p.flame > 0) flame(x, y, p.flame);
    if (p.glint && !fire) {
      const X = Math.floor(x);
      const Y = Math.floor(y);
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : S4);
    }
  }
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];

function clipsFor(kind: Kind): Record<string, Clip> {
  const xb = kind === 'crossbow';
  const fire = kind === 'fire';
  let fi = 0;
  const draw = (q: ArcherPose): string[] => paint(q, kind, fi++);
  /** The idle gear: the bow low in the far hand (the fire archer's burning arrow held up in the near one); the
   * crossbow spanned and loaded, held low across the body. */
  const xIdle = aimHands([22.4, 22.8], -24);
  const base: ArcherPose = xb
    ? { ...BASE, ...xIdle, wa: -24, bend: 1, arrows: 1 }
    : fire
      ? { ...BASE, dh: [24.4, 20.6], held: [36], flame: 2 }
      : { ...BASE };

  const idle = frames(6).map((t) => {
    const s = Math.sin(TAU * t);
    const breath = Math.round(0.5 - 0.5 * Math.cos(TAU * t));
    return draw({ ...base, crouch: breath, cape: [-0.4 + 0.5 * s, 0], wa: base.wa + (xb ? 0 : 1.5 * s), held: fire ? [36 + 3 * s] : base.held });
  });

  // A light walk: each foot plants and slides back, then swings forward lifted; the body bobs on the passing feet.
  const STRIDE = 3.2;
  const foot = (u0: number): [number, number] => {
    const u = ((u0 % 1) + 1) % 1;
    if (u < 0.5) return [STRIDE - 2 * STRIDE * (u / 0.5), 0];
    const s = (u - 0.5) / 0.5;
    return [-STRIDE + 2 * STRIDE * ease.inOut(s), Math.sin(s * Math.PI) * 2];
  };
  const walk = frames(8).map((t) => {
    const s = Math.sin(TAU * t);
    const hands: Partial<ArcherPose> = xb ? aimHands([22.4 + 0.3 * s, 22.8], -24 + 2 * s) : {};
    return {
      ...base,
      ...hands,
      lean: base.lean + 3,
      by: Math.cos(TAU * t * 2) > 0.3 ? 0 : -1,
      nf: foot(t),
      ff: foot(t + 0.5),
      cape: [-1.6 + 0.6 * Math.sin(TAU * t * 2), -0.4],
      bh: xb ? hands.bh! : [base.bh[0]! + 0.5 * s, base.bh[1]!],
      dh: xb ? hands.dh! : [base.dh[0]! - 0.6 * s, base.dh[1]!],
      wa: xb ? -24 + 2 * s : base.wa - 2 * s,
      held: fire ? [36 + 2 * s] : base.held,
    } satisfies ArcherPose;
  });
  const move = walk.map(draw);
  // Stepping back (backing off from Nil while it faces him): the walk run backwards, the cape lifting forward less.
  const retreat = [...walk].reverse().map((q) => draw({ ...q, lean: base.lean - 1, cape: [-0.6, -0.2] }));

  // The draw (longbow 9 frames / 72 ticks; fire 10 / 90) or the aim (crossbow 10 / 90); the glint on the last frame.
  const FULL = { dh: [22.6, 14.3], bend: 1, lean: -3, crouch: 0.8, nl: [3.6, 7.2], head: [0.3, 0.3], bh: [30.6, 15.8], wa: 88, cape: [-0.8, 0] };
  const WINDUP: Key<ArcherPose>[] = xb
    ? [
        { at: 0, pose: {} },
        { at: 0.24, pose: { ...aimHands([23.4, 18.4], -8), wa: -8, lean: 1, crouch: 0.4 }, ease: ease.out },
        { at: 0.46, pose: { ...aimHands([24.4, 15.6], 2), wa: 2, lean: -2, crouch: 0.8, head: [0.2, 0.5], ff: [-1.4, 0] }, ease: ease.inOut },
        { at: 0.62, pose: { ...aimHands([24.2, 15.4], 0), wa: 0, lean: -3, crouch: 1 }, ease: ease.out },
        { at: 0.9, pose: { ...aimHands([24.3, 15.4], 0), wa: 0, lean: -3, crouch: 1 } },
        { at: 1, pose: { glint: true } },
      ]
    : fire
      ? [
          { at: 0, pose: {} },
          { at: 0.2, pose: { dh: [25.6, 16.6], held: [4], bh: [28.6, 17.2], wa: 88, lean: 0, crouch: 0.5, ff: [-1.2, 0] }, ease: ease.out },
          { at: 0.34, pose: { dh: [27.8, 16.4], held: [], nock: true, arrows: 1, bh: [30.0, 16.3], wa: 90, nb: -1, nl: [4.5, 4.5] }, ease: ease.inOut },
          { at: 0.84, pose: { ...FULL }, ease: ease.inOut },
          { at: 0.93, pose: { dh: [22.2, 14.3], bend: 1.04 } },
          { at: 1, pose: { flame: 3 } },
        ]
      : [
          { at: 0, pose: {} },
          { at: 0.14, pose: { crouch: 0.6, lean: 0, dh: [17.8, 13.6], bh: [27.0, 19.8], wa: 84 }, ease: ease.out },
          { at: 0.3, pose: { dh: [24.6, 15.8], held: [8], fan: 9, bh: [29.4, 16.8], wa: 90, lean: -1, ff: [-1.2, 0] }, ease: ease.inOut },
          { at: 0.42, pose: { dh: [27.8, 16.4], held: [], nock: true, arrows: 3, bh: [30.0, 16.3], nb: -1, nl: [4.5, 4.5] }, ease: ease.inOut },
          { at: 0.82, pose: { ...FULL }, ease: ease.inOut },
          { at: 0.92, pose: { dh: [22.2, 14.3], bend: 1.04 } },
          { at: 1, pose: { glint: true } },
        ];
  const windup = sample(base, WINDUP, frames(xb || fire ? 10 : 9, true)).map(draw);
  const drawn: ArcherPose = sample(base, WINDUP, [1])[0]!;

  // The loose: the string snaps past straight and back; the draw hand flies back past the ear, the bow arm kicks on;
  // the crossbow's prod springs forward and the stock jumps.
  const attack = xb
    ? [
        { b: -0.4, w: 7, l: -5, x: -0.8, h: [-0.3, 0.2] },
        { b: 0.22, w: 6, l: -5, x: -0.6, h: [-0.2, 0.3] },
        { b: -0.1, w: 4, l: -4, x: -0.3, h: [0, 0.4] },
        { b: 0.04, w: 2.5, l: -3.5, x: 0, h: [0.1, 0.5] },
        { b: 0, w: 1.5, l: -3, x: 0, h: [0.2, 0.5] },
        { b: 0, w: 1, l: -3, x: 0, h: [0.2, 0.5] },
      ].map((k) => draw({ ...drawn, ...aimHands([24.3 + k.x, 15.4 - k.w * 0.12], k.w), wa: k.w, bend: k.b, arrows: 0, glint: false, lean: k.l, head: k.h }))
    : [
        { s: 1.6, d: [19.0, 12.6], b: [31.4, 16.2], w: 84, l: -4, c: [-2.2, -0.6] },
        { s: -0.9, d: [17.8, 12.4], b: [31.2, 16.8], w: 82, l: -4, c: [-2.0, -0.4] },
        { s: 0.5, d: [17.4, 12.6], b: [30.8, 17.2], w: 81, l: -3.5, c: [-1.4, -0.2] },
        { s: -0.2, d: [17.4, 13.0], b: [30.6, 17.4], w: 81, l: -3, c: [-1.0, 0] },
        { s: 0, d: [17.6, 13.6], b: [30.4, 17.6], w: 82, l: -3, c: [-0.8, 0] },
        { s: 0, d: [17.8, 14.2], b: [30.2, 17.8], w: 82, l: -3, c: [-0.6, 0] },
      ].map((k) => draw({ ...drawn, nock: false, arrows: 0, bend: 0, snap: k.s, dh: k.d, bh: k.b, wa: k.w, lean: k.l, cape: k.c, glint: false, flame: 0, nl: [4.0, 5.6], nb: -1 }));

  // The recovery: the bow lowers (the crossbow comes down across the body, slack and empty).
  const after: ArcherPose = xb
    ? { ...drawn, ...aimHands([24.3, 15.3], 1), wa: 1, bend: 0, arrows: 0, glint: false, lean: -3 }
    : { ...drawn, nock: false, arrows: 0, bend: 0, dh: [17.8, 14.2], bh: [30.2, 17.8], wa: 82, glint: false, flame: 0, nl: [4.0, 5.6], nb: -1 };
  const RECOVER: Key<ArcherPose>[] = xb
    ? [
        { at: 0, pose: after },
        { at: 0.45, pose: { ...aimHands([23.6, 18.6], -12), wa: -12, lean: 0, crouch: 0.6, head: [0, 0.2] }, ease: ease.inOut },
        { at: 1, pose: { ...base, arrows: 0, bend: 0 }, ease: ease.inOut },
      ]
    : [
        { at: 0, pose: after },
        { at: 0.3, pose: { dh: [19.0, 19.0], nl: [4.4, 4.8], bh: [29.0, 19.0], wa: 80, lean: -1, crouch: 0.6, nb: 1 }, ease: ease.inOut },
        { at: 1, pose: { ...base, held: [], flame: 0, ff: [0, 0], nl: ARM.slice(), nb: 1, head: [0, 0], cape: [0, 0] }, ease: ease.inOut },
      ];
  const recover = sample(base, RECOVER, frames(6, true)).map(draw);
  const rest: ArcherPose = sample(base, RECOVER, [1])[0]!;

  // The duck: crouched behind cover (the quiver checked; the crossbow cranked and loaded; the fire arrow lit at the
  // pot), then it rises into the idle pose.
  const LOW = { crouch: 5.4, lean: 14, head: [0.4, 0.6], nf: [1.4, 0], ff: [-2.2, 0], cape: [-0.4, -1.2] };
  let duck: string[][];
  if (xb) {
    const plant = (crank: number, bend: number, extra: Partial<ArcherPose> = {}): ArcherPose => {
      const g = [25.0, 21.8];
      const wa = -70;
      const ux = Math.cos(rad(wa));
      const uy = -Math.sin(rad(wa));
      const ax = g[0]! - ux * 4.6;
      const ay = g[1]! - uy * 4.6;
      const ca = rad(crank);
      return {
        ...rest, ...LOW, xg: g, wa, bend, arrows: 0, crank: [crank], bh: [g[0]! + ux * 4, g[1]! + uy * 4 - 0.6],
        dh: [ax + Math.cos(ca) * 3, ay - Math.sin(ca) * 3 - 0], nl: ARM.slice(), nb: 1, ...extra,
      };
    };
    duck = [
      draw({ ...rest, ...aimHands([23.8, 24.4], -40), wa: -40, crouch: 2.4, lean: 6, head: [0.2, 0.3], bend: 0, arrows: 0 }),
      draw({ ...plant(90, 0), crank: [] }),
      draw(plant(90, 0.05)),
      draw(plant(0, 0.2)),
      draw(plant(-90, 0.4)),
      draw(plant(-180, 0.6)),
      draw(plant(-270, 0.8)),
      draw(plant(-360, 1)),
      draw({ ...plant(0, 1), crank: [], arrows: 1, dh: [25.6, 22.6] }),
      draw({ ...base, crouch: 1.4, lean: 5, ...aimHands([22.8, 23.2], -28), wa: -28 }),
    ];
  } else {
    const KEYS: Key<ArcherPose>[] = [
      { at: 0, pose: rest },
      { at: 0.14, pose: { ...LOW, bh: [26.4, 25.6], wa: 80, dh: [21.6, 27.4] }, ease: ease.out },
      { at: 0.3, pose: { dh: [16.4, 18.8], nl: [4.6, 4.6], head: [0, 0.8] }, ease: ease.inOut },
      ...(fire
        ? [
            { at: 0.44, pose: { dh: [21.8, 22.4], held: [-60] }, ease: ease.inOut },
            { at: 0.56, pose: { dh: [22.2, 23.0], held: [-70], flame: 1 }, ease: ease.out },
            { at: 0.7, pose: { dh: [23.6, 21.6], held: [30], flame: 2, head: [0.6, -0.2], lean: 10 }, ease: ease.inOut },
          ]
        : [
            { at: 0.46, pose: { dh: [17.4, 17.0], head: [-0.3, 0.6] }, ease: ease.inOut },
            { at: 0.6, pose: { dh: [16.8, 18.8] }, ease: ease.inOut },
            { at: 0.72, pose: { dh: [21.0, 25.8], head: [0.8, -0.4], lean: 9 }, ease: ease.inOut },
          ]),
      { at: 1, pose: { ...base, nl: ARM.slice() }, ease: ease.inOut },
    ];
    duck = sample(base, KEYS, frames(10, true)).map(draw);
  }

  // Death (per variant): it reels, buckles and falls on its face, the bow dropped before it; the crossbowman goes
  // over backwards, the crossbow flung; the fire archer's arrow lies burning in the grass.
  const back = xb;
  const DEATH: Key<ArcherPose>[] = [
    { at: 0, pose: { ...base, lean: back ? -12 : -14, crouch: 0.6, head: [-0.6, -0.2], bh: back ? aimHands([24, 15], 30).bh : [27.4, 13.6], dh: back ? [24, 15] : [16.4, 19.6], xg: [24, 15], wa: back ? 30 : 100, held: [], flame: 0, ff: [-1.4, 0], nl: ARM.slice(), nb: 1 } },
    { at: 0.2, pose: { lean: back ? -22 : 8, crouch: 3, head: [0, 0.4], bh: back ? [27, 17] : [26.4, 22.4], dh: back ? [25, 16] : [21, 23], xg: [25, 16], wa: back ? 50 : 60, nf: [1.2, 0], ff: [-1.6, 0] }, ease: ease.out },
    { at: 0.4, pose: { lean: back ? -40 : 26, crouch: 5, loose: back ? [32.6, 34.6, 8] : [27.6, 34.4, 6], lay: fire ? [30.4, 33.0, 4] : [], flame: fire ? 2 : 0, bh: back ? [26, 18] : [27, 26], dh: back ? [22, 17] : [24, 27] }, ease: ease.inOut },
    { at: 0.6, pose: { lean: back ? -62 : 52, crouch: 6.2, nf: back ? [2.4, 0.4] : [-1.4, 0.6], ff: back ? [1.2, 0.4] : [-3.2, 0.4], bh: back ? [22, 22] : [30, 30], dh: back ? [16, 22] : [29, 31] }, ease: ease.in },
    { at: 0.8, pose: { lean: back ? -82 : 78, crouch: 6.8, nf: back ? [4.2, 1.4] : [-4.4, 1.4], ff: back ? [3.2, 1.2] : [-5.6, 1.2], bh: back ? [16, 30] : [33, 33], dh: back ? [12, 31] : [32, 33.6] }, ease: ease.in },
    { at: 1, pose: { lean: back ? -86 : 84, crouch: 6.9, flame: fire ? 1 : 0 }, ease: ease.out },
  ];
  const death = sample(base, DEATH, frames(6, true)).map(draw);

  return { idle, move, retreat, windup, attack, recover, duck, death };
}

const clips: Record<string, Clip> = {};
for (const kind of ['longbow', 'crossbow', 'fire'] as const) {
  const suffix = kind === 'longbow' ? '' : `${kind[0]!.toUpperCase()}${kind.slice(1)}`;
  for (const [k, v] of Object.entries(clipsFor(kind))) clips[`${k}${suffix}`] = v;
}
// Hurt (gear-free: the framework plays `hurt` for every variant, under the white flash): knocked back, the arms thrown
// up, settling.
const HURT: Key<ArcherPose>[] = [
  { at: 0, pose: { lean: -14, crouch: 0.6, head: [-0.6, -0.3], bh: [24.6, 15.4], dh: [16.6, 17.6], ff: [-1.4, 0], cape: [1.2, -0.8] } },
  { at: 0.5, pose: { lean: -9, crouch: 1.2, head: [-0.3, 0], bh: [25.0, 18.4], dh: [17.6, 20.4], ff: [-1, 0], cape: [0.6, -0.4] }, ease: ease.out },
  { at: 1, pose: { lean: -3, crouch: 0.6, head: [0, 0], bh: [25.2, 21.4], dh: [20.4, 23.4], ff: [-0.4, 0], cape: [0, 0] }, ease: ease.inOut },
];
clips['hurt'] = sample(BASE, HURT, frames(3, true)).map((q, i) => paint(q, 'longbow', i, true));

const sheet: GridSheet = { id: 'diamonds-longbow-archer', palette, frameW: W, frameH: H, clips };

export default sheet;
