/**
 * The court KING rig (BOSSES stream, COURT-KINGS): one articulated, pose-driven painter for the three Kings, so each
 * sheet only supplies a `KingSkin` (palette, head and crown, cloak, weapon, torso detail) and the shared clip poses
 * drive them all. Build time only; pure TS on the animation kit (`assets/core/animkit.ts`). Deterministic.
 *
 * Frames are 160×128, FEET on the bottom row, facing RIGHT, the body centred on x 80. The hitbox (72×96) sits inside:
 * cloaks, crowns, weapons and auras extend past it. A pose is a handful of numbers (lean, crouch, stride, the weapon's
 * grip and angle, the cloak's drift, accent glow); clips are keyed poses sampled into frames (`sample`).
 */
import { Canvas, ease, ik, rad, ramp, sample, sdf, type Ease, type Key, type Lit, type Sdf } from '../../core/animkit.ts';
import { h } from '../../core/gridkit.ts';

export const FW = 160;
export const FH = 128;
export const CX = 80;

type P2 = readonly [number, number];

/** One pose. Positions are frame px (the rest pose is laid out around x 80, feet y 127); `by` > 0 sinks the body. */
export type KPose = {
  bx: number;
  by: number;
  /** The upper body's lean (px at the head, + forward) and crouch (px the hips sink; legs fold). */
  lean: number;
  crouch: number;
  /** Walk phase −1…1 (0 = standing): the legs scissor, the rear foot lifts. */
  stride: number;
  /** The head's extra offset (a bow, a roar's toss). */
  head: P2;
  /** The weapon: the near hand's grip (frame px), its angle (degrees: 90 up, 0 forward, −90 down, 180 back) and how far
   * up the shaft the far hand holds (px; 0 = both hands together). `hold` 0 = a one-hand carry (far hand loose). */
  gx: number;
  gy: number;
  wa: number;
  g2: number;
  /** The cloak's drift (px at the hem, + trailing back) and its flutter phase (radians). */
  cloak: number;
  flutter: number;
  /** Accent glow 0 (out) … 1 (resting) … 2 (flaring); the weapon-head's glow likewise. */
  glow: number;
  wglow: number;
  /** Where the #fff4c8 glint sits (the windup's last frame). */
  glint: 'none' | 'weapon' | 'crown' | 'heart';
  /** The death's crumble 0 → 1. */
  drop: number;
  /** Open jaw / chest (a roar, a beam) 0…1. */
  open: number;
  /** Phase 2's damaged look (the skin decides what breaks). */
  dmg: 0 | 1;
  /** Skin extras: free numbers a skin may read (a charge lean, a second weapon angle). */
  x1: number;
  x2: number;
};

export const BASE: KPose = {
  bx: 0, by: 0, lean: 0, crouch: 0, stride: 0, head: [0, 0], gx: 98, gy: 78, wa: 90, g2: 18, cloak: 0, flutter: 0,
  glow: 1, wglow: 1, glint: 'none', drop: 0, open: 0, dmg: 0, x1: 0, x2: 0,
};

/** The skin's colour indices and shading ramps (dark → light), all palette indices. */
export interface KingSkin {
  /** Palette (index 0 transparent), ≤ 16 colours used. */
  readonly palette: readonly string[];
  /** Outline, the rim light, the glint. */
  readonly O: number;
  readonly rim: number;
  readonly glint: number;
  /** The armour (plates) and the under-cloth, dark → light. */
  readonly armor: readonly number[];
  readonly cloth: readonly number[];
  /** Body proportions. */
  readonly dims: { chestRx: number; chestRy: number; waist: number; pauldron: P2; legW: number; headR: number; headDx: number; headDy: number; shoulderDx: number };
  /** Cloak behind the body (drawn first). */
  paintBack(cv: Canvas, J: Joints, p: KPose): void;
  /** Detail over the torso plates (a cavity, a crest, rivets). */
  paintTorso(cv: Canvas, J: Joints, p: KPose): void;
  /** The weapon, between the far arm and the near arm. */
  paintWeapon(cv: Canvas, J: Joints, p: KPose): void;
  /** The head, helm and crown. */
  paintHead(cv: Canvas, J: Joints, p: KPose): void;
  /** One pauldron (centre cx, cy). */
  paintPauldron(cv: Canvas, J: Joints, p: KPose, near: boolean, cx: number, cy: number): void;
  /** After the outline: emissive bits (eyes, lanterns, heart, glint) that must stay bright. */
  paintEmissive(cv: Canvas, J: Joints, p: KPose): void;
}

export interface Leg {
  hx: number;
  hy: number;
  kx: number;
  ky: number;
  fx: number;
  fy: number;
}

export interface Joints {
  hipY: number;
  hipX: number;
  chest: P2;
  head: P2;
  shN: P2;
  shF: P2;
  legN: Leg;
  legF: Leg;
  /** The near hand (the grip) and the far hand, frame px. */
  handN: P2;
  handF: P2;
  /** The weapon's unit vector (butt → head) and its forward normal. */
  u: P2;
  n: P2;
  /** A point `k` px up the shaft and `f` px to its forward side (from the near grip). */
  at(k: number, f?: number): P2;
}

const THIGH = 21;
const SHIN = 21;

export function joints(s: KingSkin, p: KPose): Joints {
  const d = s.dims;
  const hipX = CX + p.bx;
  const hipY = 84 + p.by + p.crouch;
  const chest: P2 = [hipX + p.lean * 0.5, hipY - 25 + p.crouch * -0.15];
  const head: P2 = [hipX + p.lean + d.headDx + p.head[0], hipY - 55 + d.headDy + p.head[1] + p.crouch * -0.1];
  const shN: P2 = [chest[0] + d.shoulderDx, chest[1] - 9];
  const shF: P2 = [chest[0] - d.shoulderDx + 2, chest[1] - 10];
  const leg = (side: 1 | -1): Leg => {
    // Scissor: the near leg (side 1) steps forward as stride > 0; the rear foot lifts.
    const sx = side * p.stride;
    const fx = hipX + side * 12 + sx * 15 + p.lean * 0.1;
    const lift = Math.max(0, -sx) * 8;
    const fy = FH - 1 - lift + (p.by < 0 ? p.by : 0);
    const hx = hipX + side * 8 + p.lean * 0.2;
    const hy = hipY;
    const j = ik(hx, hy, fx, fy, THIGH, SHIN, 1);
    return { hx, hy, kx: j.jx, ky: j.jy, fx: j.ex, fy: j.ey };
  };
  const a = rad(p.wa);
  const u: P2 = [Math.cos(a), -Math.sin(a)];
  const n: P2 = [-u[1], u[0]];
  const gx = p.gx + p.bx;
  const gy = p.gy + p.by;
  return {
    hipY, hipX, chest, head, shN, shF, legN: leg(1), legF: leg(-1),
    handN: [gx, gy], handF: [gx + u[0] * p.g2, gy + u[1] * p.g2], u, n,
    at: (k, f = 0) => [gx + u[0] * k + n[0] * f, gy + u[1] * k + n[1] * f],
  };
}

/** A shading function: the tones by light, a lit rim colour on edges facing the light. */
export const shade = (tones: readonly number[], rim?: number, bias = 0): ((l: Lit) => number) => ramp(tones, { bias, ...(rim ? { rim } : {}) });

/** A tapered limb as a smooth shape with a round end. */
export const limb = (a: P2, b: P2, ra: number, rb = ra): Sdf => sdf.capsule(a[0], a[1], b[0], b[1], ra, rb);

/** Paints one King frame. */
export function paintKing(s: KingSkin, p: KPose): string[] {
  const cv = new Canvas(FW, FH);
  const J = joints(s, p);
  const d = s.dims;
  const A = s.armor;
  const C = s.cloth;
  const armor = shade(A, s.rim);
  const dark = (l: Lit): number => (l.light > 0.62 ? A[0]! : C[0]!);

  s.paintBack(cv, J, p);

  const leg = (L: Leg, near: boolean): void => {
    const sh = near ? armor : dark;
    cv.part(sdf.smooth(2, limb([L.hx, L.hy], [L.kx, L.ky], d.legW + 1, d.legW - 0.6), limb([L.kx, L.ky], [L.fx, L.fy - 4], d.legW - 0.6, d.legW - 1.4)), sh, { depth: 3.5, contour: near ? C[0]! : 0 });
    // Knee plate and boot.
    cv.part(sdf.circle(L.kx + 1.5, L.ky, d.legW - 1.2), near ? armor : dark, { depth: 2.4, contour: C[0]! });
    cv.part(sdf.ellipse(L.fx + 4.5, L.fy - 3.2, 9.5, 4.2), near ? armor : dark, { depth: 2.6, contour: C[0]! });
  };
  leg(J.legF, false);

  // The far arm, behind the torso.
  const arm = (sh: P2, hand: P2, bend: 1 | -1, near: boolean): void => {
    const j = ik(sh[0], sh[1], hand[0], hand[1], 17, 17, bend);
    const shd = near ? armor : dark;
    cv.part(sdf.smooth(1.5, limb(sh, [j.jx, j.jy], 5.6, 4.8), limb([j.jx, j.jy], [j.ex, j.ey], 4.8, 4.4)), shd, { depth: 3, contour: C[0]! });
    cv.part(sdf.capsule(j.jx + (j.ex - j.jx) * 0.35, j.jy + (j.ey - j.jy) * 0.35, j.ex, j.ey, 4.6, 5.6), shd, { depth: 2.4, contour: C[0]! });
    cv.part(sdf.circle(j.ex, j.ey, 4.4), near ? armor : dark, { depth: 2, contour: C[0]! });
  };
  arm(J.shF, J.handF, 1, false);

  // The torso: breastplate, belly and hips as one smooth mass, a skirt of tassets.
  const [chx, chy] = J.chest;
  const torso = sdf.smooth(7, sdf.ellipse(chx, chy, d.chestRx, d.chestRy), sdf.ellipse(chx - 1 + p.lean * 0.1, J.hipY - 12, d.waist, 12), sdf.box(J.hipX, J.hipY - 2, d.waist - 1, 8, 0, 3));
  cv.part(torso, armor, { depth: 5.5, contour: C[0]! });
  const skirt = sdf.poly([[J.hipX - d.waist + 1, J.hipY - 5], [J.hipX + d.waist - 1, J.hipY - 5], [J.hipX + d.waist + 3, J.hipY + 15 + p.crouch * 0.1], [J.hipX - d.waist - 3, J.hipY + 15 + p.crouch * 0.1]]);
  cv.part(skirt, (l) => (l.light > 0.7 ? A[1]! : A[0]!), { depth: 3, contour: C[0]! });
  s.paintTorso(cv, J, p);

  leg(J.legN, true);
  s.paintWeapon(cv, J, p);
  // Pauldron behind the head, the head, then the near pauldron and near arm over the weapon.
  s.paintPauldron(cv, J, p, false, J.shF[0], J.shF[1]);
  s.paintHead(cv, J, p);
  arm(J.shN, J.handN, 1, true);
  s.paintPauldron(cv, J, p, true, J.shN[0], J.shN[1]);

  cv.tidy({ spurs: false });
  cv.outline(s.O);
  s.paintEmissive(cv, J, p);
  if (p.drop > 0) crumble(cv, p.drop);
  return cv.rows();
}

/** The death's crumble: pixels drop out in a growing, edge-first pattern, the top going last. */
function crumble(cv: Canvas, k: number): void {
  for (let y = 0; y < FH; y++)
    for (let x = 0; x < FW; x++) {
      if (!cv.get(x, y)) continue;
      const r = h(x >> 1, y >> 1, 7);
      const below = 0.35 * (y / FH);
      if (r < k * 1.05 - 0.05 + below * k) cv.set(x, y, 0);
    }
}

/** Keyed poses → one frame each. `n` frames over `ticks` (the clip's length in ticks at `fps`). */
export function clip(base: KPose, keys: readonly Key<KPose>[], n: number, closed = false, loop?: number): KPose[] {
  const times = Array.from({ length: n }, (_, i) => (closed ? (n > 1 ? i / (n - 1) : 0) : i / n) * (loop ?? keys[keys.length - 1]!.at));
  const out = sample(base, keys, times, loop ? { period: loop } : undefined);
  return out.map((q, i) => ({ ...q, flutter: q.flutter + i * 0.9 }));
}

export { ease, h, rad, type Ease, type Key, type Lit, type Sdf, sdf, Canvas };

/** A filled pixel rectangle. */
export function rect(cv: Canvas, x: number, y: number, w: number, hh: number, c: number): void {
  for (let yy = y; yy < y + hh; yy++) for (let xx = x; xx < x + w; xx++) cv.set(xx, yy, c);
}
