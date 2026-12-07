/**
 * Shieldbearer (DESIGN_BIBLE §13.4, M 30×38; the variant table in progress/P3-DIAMONDS.md; P3-DI-T28 redrawn as a
 * man and re-animated on the kit, the user: "change the knights so theyre more human"): a man-at-arms in an
 * open-faced bascinet with a mail aventail, his face bare (rose-gold skin, an eye under the brow, a nose; the tower
 * man a dark beard), a tabard with a lozenge over his mail, steel limbs, advancing behind his shield. 80×44 frames,
 * facing right, the soles on the bottom row, the body's centre on column 22 (the view's `origin.x` 18): the room in
 * front is the pike's.
 *
 * Each frame is painted from a pose (`SbPose`) with the animation kit (`assets/core/animkit.ts`), as the Squire is:
 * two-bone legs and arms (the far ones a shade darker, behind), the tabard, aventail, face and helm leaning and
 * crouching over the hips, the shield riding the near hand in front of all; the pike on its own layer behind the near
 * parts (its grip slides along the shaft: high on it when carried upright, near the butt for the thrust); then the
 * 1-px ink outline, the eye, the smears and the glint on top. Variants (one sheet, camelCase clips):
 *   - `tower` (base clips): azure tabard, a gold lozenge; a tall azure tower shield with a gold rim and a gold lozenge,
 *     chin-high to the ankles. The bash: braced back behind it (the lozenge glints), then the shield driven forward.
 *   - `pike` (`…Pike` clips): gold tabard, a crimson lozenge and belt, clean-shaven; a crimson kite shield with a gold
 *     rim (chest to knee) and a long pike carried upright: lowered and drawn back (its point glints), then thrust 2.5
 *     tiles out at chest height, the kite swung aside; the point drops in the recovery and the pike comes back up.
 * Clips per variant, fitted to the brain's stages (120 Hz ticks; the def's fps): idle 6 (breath), move 8 (a heavy
 * march behind the shield, the bob on the passing feet), windup 9 (the glint on the last frame, from tick 64 of 72),
 * attack 4 (the drive: the smear, the overshoot, the hold), recover 6 (the punish: guard low, winded; up again at the
 * end), block 3 (the shield jolts back, its rim flashing, a spark), death 6 (a stagger, a knee, the shield topples
 * forward, he falls on his face). `hurt` 3 is gear-free (the framework plays `hurt` for every variant).
 * 16 colours: `DIAMONDS` steel ×4, azure ×2, herald gold ×2, crimson ×2, bark ×3 (the shaft, the beard, the skin's
 * shade), rose-gold (the skin) + the universal ink and glint.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, ramp, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 80;
const H = 44;
const G = 44;
const r = DIAMONDS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('steel', 1), c('steel', 2), c('steel', 3), c('steel', 4),
  c('azure', 0), c('azure', 1), c('heraldGold', 0), c('heraldGold', 1), c('foliage', 3), c('foliage', 1),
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
const CR = 10;
const CD = 11;
const B1 = 12;
const B2 = 13;
const B3 = 14;
const SK = 15;
const GL = 16;

export type SbPose = {
  /** Whole-body offset (px); the feet stay planted unless `nf`/`ff` move them. */
  bx: number;
  by: number;
  /** The upper body's lean about the hips (degrees, + forward) and the hips' drop (px). */
  lean: number;
  crouch: number;
  /** The head's offset over the shoulders (px). */
  head: readonly number[];
  /** Near and far foot: [dx from rest, lift] (px). */
  nf: readonly number[];
  ff: readonly number[];
  /** The near (shield) hand's target (frame px, moved with the body). */
  sh: readonly number[];
  /** The far hand's target (frame px, moved with the body), the pike's angle (0 forward, 90 up) and its grip (px from the butt). */
  wh: readonly number[];
  wa: number;
  pg: number;
  /** Px of smear: behind the pike's point (the thrust) or behind the shield (the bash); a glint (the lozenge or the point). */
  smear: number;
  glint: boolean;
  /** The block: the rim flashes, a spark on the face. */
  flash: boolean;
  spark: boolean;
  /** A dropped pike [butt x, butt y, angle]; a falling shield [centre x, centre y, turn (degrees, clockwise)]; [] = held. */
  loose: readonly number[];
  drop: readonly number[];
};

export interface Gear {
  readonly pike: boolean;
  /** The shield and the pike in hand (false: the gear-free hurt). */
  readonly armed: boolean;
}

const BASE: SbPose = {
  bx: 0, by: 0, lean: 2, crouch: 0, head: [0, 0], nf: [0, 0], ff: [0, 0], sh: [29.6, 26.6], wh: [27.4, 23.6], wa: 88, pg: 26,
  smear: 0, glint: false, flash: false, spark: false, loose: [], drop: [],
};
const PIKE_BASE: SbPose = { ...BASE, sh: [28.4, 25.6], wh: [31.4, 23.8] };

// ---- The body's frame (frame px before the pose).
const HIP = [22, 28.6] as const;
const HIPS = { near: [23.2, 28.9], far: [20.9, 28.7] } as const;
const FEET = { near: 25.2, far: 19.2 } as const;
const LEG = [7.3, 7.3] as const;
const ARM = [5.4, 5.3] as const;
const SHOULDER = { near: [21.0, 16.8], far: [23.8, 16.3] } as const;
/** The face's centre (body px). */
const FACE = { cx: 24.6, cy: 10.9 };
/** The pike: 49 px, the head its last 6. */
const PIKE = { len: 49, head: 6 };
/** The shields: the tower's half sizes, the kite's; each centred this far off the hand. */
const TOWER = { hw: 4.3, hh: 14.3, off: [2.2, 0.9] };
const KITE = { off: [0.6, 0.6] };

const steelNear = ramp([S2, S3], { rim: S4, cuts: [0.5] });
const steelFar = ramp([S1, S2], { cuts: [0.72] });
const helmShade = ramp([S1, S2, S3, S4], { rim: S4, cuts: [0.3, 0.56, 0.84] });

function body(p: SbPose) {
  const a = rad(p.lean);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const ox = HIP[0] + p.bx;
  const oy = HIP[1] + p.crouch + p.by;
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

/** A shield centred at (cx, cy), turned `turn` degrees clockwise: its shape and the map into its own frame. */
function shieldShape(pike: boolean, cx: number, cy: number, turn: number): { s: Sdf; local: (x: number, y: number) => [number, number] } {
  const ct = Math.cos(rad(turn));
  const st = Math.sin(rad(turn));
  const local = (x: number, y: number): [number, number] => {
    const dx = x - cx;
    const dy = y - cy;
    return [dx * ct + dy * st, -dx * st + dy * ct];
  };
  const own: Sdf = pike
    ? sdf.smooth(1, sdf.box(0, -5.6, 3.9, 2.3, 0, 1.2), sdf.poly([[-3.9, -4.6], [3.9, -4.6], [0, 8.6]]))
    : sdf.box(0, 0, TOWER.hw, TOWER.hh, 0, 1.6);
  return { s: (x, y) => { const [u, v] = local(x, y); return own(u, v); }, local };
}

/** Paints the shield: the field shaded by its curve, the gold rim, the lozenge; the rim flashes on a block. */
function paintShield(cv: Canvas, pike: boolean, cx: number, cy: number, turn: number, flash: boolean): { lz: [number, number] } {
  const { s, local } = shieldShape(pike, cx, cy, turn);
  const [f0, f1] = pike ? [CD, CR] : [A0, A1];
  const lzy = pike ? -2.4 : 0;
  cv.part(s, (l: Lit) => {
    if (l.d > -1.05) return flash ? (l.light > 0.4 ? S4 : S3) : l.rim > 0.5 || l.light > 0.62 ? G1 : G0;
    const [u, v] = local(l.x + 0.5, l.y + 0.5);
    const q = Math.abs(u) / 2.3 + Math.abs(v - lzy) / (pike ? 2.6 : 3.4);
    if (q < 1) return u - (v - lzy) * 0.4 > -0.2 ? G1 : G0;
    return l.light > 0.56 ? f1 : f0;
  }, { depth: 3.4, contour: O });
  const ct = Math.cos(rad(turn));
  const st = Math.sin(rad(turn));
  return { lz: [cx - lzy * st, cy + lzy * ct] };
}

/** The pike on its own layer, the hand `pg` px from the butt, along `ang`. */
function pikeLayer(hx: number, hy: number, ang: number, pg: number): { cv: Canvas; tip: [number, number]; ux: number; uy: number } {
  const cv = new Canvas(W, H);
  const ux = Math.cos(rad(ang));
  const uy = -Math.sin(rad(ang));
  const sx = -uy;
  const sy = ux;
  const at = (t: number): [number, number] => [hx + ux * (t - pg), hy + uy * (t - pg)];
  const butt = at(0);
  const hb = at(PIKE.len - PIKE.head);
  const tip = at(PIKE.len);
  cv.line(butt[0], butt[1], hb[0], hb[1], (t) => (t > 0.55 ? B3 : B2));
  const mid = at(PIKE.len - PIKE.head + 2);
  cv.part(sdf.poly([[hb[0], hb[1]], [mid[0] + sx * 1.5, mid[1] + sy * 1.5], [tip[0], tip[1]], [mid[0] - sx * 1.5, mid[1] - sy * 1.5]]), (l: Lit) => (l.rim > 0.5 ? S4 : l.light > 0.55 ? S3 : S2), { depth: 1.2 });
  cv.line(hb[0], hb[1], tip[0], tip[1], S4);
  // A crimson tassel under the head.
  const t0 = at(PIKE.len - PIKE.head - 0.6);
  cv.part(sdf.circle(t0[0] - sx * 0.2, t0[1] - sy * 0.2, 1.1), (l: Lit) => (l.light > 0.5 ? CR : CD), { depth: 1 });
  return { cv, tip, ux, uy };
}

function paint(p: SbPose, gear: Gear): string[] {
  const cv = new Canvas(W, H);
  const pike = gear.pike;
  const { to, from, inBody } = body(p);
  const lift = (x: number, y: number): [number, number] => [x + p.bx, y + p.by + p.crouch];
  const leg = (hip: readonly [number, number], foot: number, f: readonly number[], shade: (l: Lit) => number): void => {
    const [hx, hy] = to(hip[0], hip[1]);
    const ax = foot + (f[0] ?? 0) + p.bx * 0.5;
    const ay = G - 1.5 - (f[1] ?? 0);
    const k = ik(hx, hy, ax, ay, LEG[0], LEG[1], -1);
    cv.part(sdf.smooth(1, sdf.capsule(hx, hy, k.jx, k.jy, 2.3, 1.9), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.9, 1.4)), shade, { depth: 2 });
    cv.part(sdf.capsule(k.ex - 0.8, k.ey + 0.5, k.ex + 2.8, k.ey + 0.9 - (f[1] ?? 0) * 0.15, 1.3, 0.9), shade, { depth: 1.2 });
  };
  const arm = (sh: readonly [number, number], hand: readonly number[], shade: (l: Lit) => number, contour?: number) => {
    const [sx, sy] = to(sh[0], sh[1]);
    const [hx, hy] = lift(hand[0] ?? 0, hand[1] ?? 0);
    const k = ik(sx, sy, hx, hy, ARM[0], ARM[1], 1);
    cv.part(sdf.smooth(0.9, sdf.capsule(sx, sy, k.jx, k.jy, 1.9, 1.6), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.6, 1.4), sdf.circle(k.ex, k.ey, 1.6)), shade, { depth: 1.8, ...(contour ? { contour } : {}) });
    return k;
  };
  // ---- Behind: the far leg and the far arm (it braces the tower or carries the pike).
  leg(HIPS.far, FEET.far, p.ff, steelFar);
  const fk = arm(SHOULDER.far, p.wh, steelFar);
  // ---- In front (ids from here on): the near leg, the tabard, the aventail, the head, the near arm, the shield.
  const front0 = cv.part(() => 1, () => 0);
  leg(HIPS.near, FEET.near, p.nf, steelNear);
  const tabard = sdf.smooth(1.4, sdf.box(22.3, 21.9, 5.0, 5.8, 0, 2.4), sdf.poly([[17.4, 26], [27.2, 26], [28.6, 34.4], [16.1, 34.4]]));
  const [cloth0, cloth1] = pike ? [G0, G1] : [A0, A1];
  cv.part(inBody(tabard), (l: Lit) => (l.light > 0.5 || (l.rim > 0.7 && l.d > -1.1) ? cloth1 : cloth0), { depth: 3.4 });
  // The belt and its buckle; the lozenge on the chest.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = cv.get(x, y);
      if (v !== cloth0 && v !== cloth1) continue;
      const [u, w] = from(x + 0.5, y + 0.5);
      if (w > 27.4 && w < 28.8) cv.set(x, y, u > 23.6 && u < 25.2 ? G1 : pike ? CD : B1);
      const q = Math.abs(u - 21.2) / 2.1 + Math.abs(w - 21.4) / 2.6;
      if (q < 1) cv.set(x, y, pike ? (u > 21.0 ? CR : CD) : u > 21.0 ? G1 : G0);
    }
  // The aventail: mail from the helm's rim over the neck and shoulders, in rows of rings.
  const hx = p.head[0] ?? 0;
  const hy = p.head[1] ?? 0;
  const fx = FACE.cx + hx;
  const fy = FACE.cy + hy;
  const avent = sdf.smooth(0.8, sdf.poly([[19.6 + hx, 9.8 + hy], [22.8 + hx, 11.4 + hy], [23.4 + hx * 0.5, 14.2 + hy * 0.5], [25.6, 14.8], [25.8, 16.4], [23, 17.4], [18.8, 17.2], [18.6, 13]]));
  cv.part(inBody(avent), (l: Lit) => {
    const [, v] = from(l.x + 0.5, l.y + 0.5);
    return Math.floor(v) % 2 === 0 ? (l.light > 0.7 ? S3 : S2) : S1;
  }, { depth: 1.6, contour: S1 });
  // The face: a nose, the eye under the brow; the tower man's beard.
  const face = sdf.smooth(0.6, sdf.ellipse(fx, fy, 2.6, 2.9), sdf.capsule(fx + 2.2, fy - 0.3, fx + 3.2, fy + 0.3, 0.6, 0.5));
  cv.part(inBody(face), (l: Lit) => {
    const [u, v] = from(l.x + 0.5, l.y + 0.5);
    if (!pike && v > fy + 1.3 && u < fx + 2.6) return l.light > 0.45 ? B2 : B1;
    return l.light > 0.3 || v < fy ? SK : B3;
  }, { depth: 1.8 });
  // The bascinet: the crown, the brow over the eye, the cheek guard down to the jaw; a short point at the back.
  const helmSolid = sdf.smooth(0.8, sdf.ellipse(fx - 1.4, fy - 2.4, 4.0, 3.4), sdf.capsule(fx - 3.6, fy - 1.8, fx - 4.4, fy + 0.8, 1.6, 1.3), sdf.capsule(fx - 2.4, fy - 4.8, fx - 4.8, fy - 5.6, 1.1, 0.4));
  const opening = sdf.union(sdf.box(fx + 5.4, fy + 1.6, 6.6, 3.0), sdf.box(fx + 2.4, fy + 5.0, 4.0, 4.0));
  cv.part(inBody(sdf.sub(helmSolid, opening)), helmShade, { depth: 2.4, contour: S1 });
  // The near arm (to the shield's grip) and its pauldron.
  const nk = arm(SHOULDER.near, p.sh, steelNear, S1);
  const [psx, psy] = to(SHOULDER.near[0], SHOULDER.near[1]);
  cv.part(sdf.circle(psx + 0.3, psy - 0.2, 2.5), steelNear, { depth: 2, contour: S1 });
  let lz: [number, number] | null = null;
  const dropped = p.drop.length === 3;
  if (gear.armed && !dropped) {
    const off = pike ? KITE.off : TOWER.off;
    lz = paintShield(cv, pike, nk.ex + off[0]!, nk.ey + off[1]!, 0, p.flash).lz;
  }
  if (gear.armed && dropped) paintShield(cv, pike, p.drop[0]!, p.drop[1]!, p.drop[2]!, false);
  // The silhouette tidied before the pike goes in (a 1-px shaft on a diagonal has no 4-neighbours to keep it).
  cv.tidy({ spurs: false });
  // ---- The pike, laid in behind the near parts (a dropped one lies over everything).
  let wpn: ReturnType<typeof pikeLayer> | null = null;
  const loose = p.loose.length === 3;
  if (gear.armed && pike) {
    wpn = loose ? pikeLayer(p.loose[0]!, p.loose[1]!, p.loose[2]!, 0) : pikeLayer(fk.ex, fk.ey, p.wa, p.pg);
    for (let i = 0; i < W * H; i++) {
      const v = wpn.cv.px[i]!;
      if (!v || (!loose && cv.own[i]! >= front0)) continue;
      cv.px[i] = v;
      cv.own[i] = -1;
    }
  }
  cv.outline(O);
  // The eye: one dark pixel under the brow, on the face's front.
  {
    const [ex, ey] = to(fx + 1.3, fy - 0.5);
    const X = Math.floor(ex);
    const Y = Math.floor(ey);
    if ([SK, B3, B2].includes(cv.get(X, Y))) cv.set(X, Y, O);
  }
  // The bash's smear: the shield's ghost trailing behind its back edge, thinning and breaking.
  if (!pike && p.smear > 0 && lz) {
    const n = Math.round(p.smear);
    const sx0 = Math.floor(lz[0] - TOWER.hw);
    for (let y = Math.floor(lz[1] - TOWER.hh + 2); y < lz[1] + TOWER.hh - 2; y++)
      for (let k = 1; k <= n; k++) {
        if (k > n * 0.5 && (y + k) % 2) continue;
        if (y % 3 === 0 && k > 1) continue;
        const v = cv.get(sx0 - k, y);
        if (v === 0 || v === O) cv.set(sx0 - k, y, k < n * 0.4 ? A1 : A0);
      }
  }
  if (wpn && !loose) {
    const [tx, ty] = wpn.tip;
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
  if (!pike && p.glint && lz) {
    const X = Math.floor(lz[0]);
    const Y = Math.floor(lz[1]);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0, 2], [0, -2]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : S4);
  }
  if (p.spark && lz) {
    const X = Math.floor(lz[0] + (pike ? 3 : 4.2));
    const Y = Math.floor(lz[1] - (pike ? 3 : 6));
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, -1], [1, 1]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : dx === 2 ? S3 : S4);
  }
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];

function clipsFor(pike: boolean): Record<string, Clip> {
  const gear: Gear = { pike, armed: true };
  const draw = (q: SbPose): string[] => paint(q, gear);
  const base = pike ? PIKE_BASE : BASE;
  const SH = base.sh;
  const WH = base.wh;

  const idle = frames(6).map((t) => {
    const s = Math.sin(TAU * t);
    const b = 0.5 - 0.5 * Math.cos(TAU * t);
    return draw({ ...base, crouch: Math.round(b), head: [0, b > 0.6 ? 0.4 : 0], wa: base.wa + (pike ? 1.2 * s : 0), sh: [SH[0]!, SH[1]! + 0.3 * b] });
  });

  // A heavy march behind the shield: each foot plants and slides back, then swings forward lifted; a bob on the passing feet.
  const STRIDE = 3.4;
  const foot = (u0: number): [number, number] => {
    const u = ((u0 % 1) + 1) % 1;
    if (u < 0.5) return [STRIDE - 2 * STRIDE * (u / 0.5), 0];
    const s = (u - 0.5) / 0.5;
    return [-STRIDE + 2 * STRIDE * ease.inOut(s), Math.sin(s * Math.PI) * 2.2];
  };
  const move = frames(8).map((t) => {
    const s2 = Math.cos(TAU * t * 2);
    return draw({
      ...base,
      lean: base.lean + 3,
      by: s2 > 0.3 ? 0 : -1,
      nf: foot(t),
      ff: foot(t + 0.5),
      sh: [SH[0]! + 0.4 * Math.sin(TAU * t), SH[1]! + (s2 > 0.3 ? 0.4 : 0)],
      wh: [WH[0]! - 0.4 * Math.sin(TAU * t), WH[1]!],
      wa: base.wa + (pike ? -2 + 2 * Math.sin(TAU * t) : 0),
    });
  });

  // The windup (9 frames, the glint on the last).
  const WINDUP: Key<SbPose>[] = pike
    ? [
        { at: 0, pose: {} },
        { at: 0.3, pose: { lean: 0, crouch: 0.6, wh: [28.6, 22.4], wa: 50, pg: 18, sh: [SH[0]! - 0.4, SH[1]! + 0.2] }, ease: ease.out },
        { at: 0.62, pose: { lean: -4, crouch: 1.4, ff: [-1.4, 0], wh: [24.4, 24.2], wa: 4, pg: 10, sh: [SH[0]! - 1.2, SH[1]! + 0.6] }, ease: ease.inOut },
        { at: 0.88, pose: { lean: -6, crouch: 1.8, wh: [22.6, 24.6], wa: 2, pg: 9, sh: [SH[0]! - 1.6, SH[1]! + 0.8] }, ease: ease.out },
        { at: 1, pose: { lean: -6, crouch: 1.8, wh: [22.4, 24.6], wa: 2, pg: 9, glint: true } },
      ]
    : [
        { at: 0, pose: {} },
        { at: 0.3, pose: { lean: -1, crouch: 0.8, head: [-0.2, 0.3], sh: [SH[0]! - 0.6, SH[1]! + 0.2] }, ease: ease.out },
        { at: 0.62, pose: { lean: -5, crouch: 1.8, head: [-0.4, 0.7], ff: [-1.8, 0], sh: [SH[0]! - 1.6, SH[1]! + 0.4], wh: [WH[0]! - 1, WH[1]! + 0.6] }, ease: ease.inOut },
        { at: 0.88, pose: { lean: -7, crouch: 2.2, head: [-0.5, 0.8], sh: [SH[0]! - 2, SH[1]! + 0.5], wh: [WH[0]! - 1.4, WH[1]! + 0.8] }, ease: ease.out },
        { at: 1, pose: { lean: -7, crouch: 2.2, glint: true } },
      ];
  const windup = sample(base, WINDUP, frames(9, true)).map(draw);

  // The drive (4 frames over the 14 / 16 live ticks): the stamp forward, the smear, the overshoot, the hold.
  const lunge = { bx: 2.4, nf: [3.4, 0], ff: [0.6, 0] };
  const attack = pike
    ? [
        draw({ ...base, ...lunge, lean: 8, crouch: 1, wh: [33.2, 24.8], wa: 0, pg: 9, smear: 22, sh: [24.2, 28.4] }),
        draw({ ...base, ...lunge, lean: 11, crouch: 1, wh: [34.6, 24.8], wa: 0, pg: 9, smear: 10, sh: [23.8, 28.8] }),
        draw({ ...base, ...lunge, lean: 11, crouch: 1, wh: [34.9, 24.9], wa: -1, pg: 9, sh: [23.8, 28.9] }),
        draw({ ...base, ...lunge, lean: 10, crouch: 1, wh: [34.4, 25.1], wa: -2, pg: 9, sh: [24, 28.9] }),
      ]
    : [
        draw({ ...base, ...lunge, lean: 8, crouch: 1, head: [0.3, 0.2], sh: [33.8, 26.4], wh: [31.6, 23.8], smear: 7 }),
        draw({ ...base, ...lunge, lean: 11, crouch: 1, head: [0.4, 0.2], sh: [35.2, 26.4], wh: [33, 23.8], smear: 3 }),
        draw({ ...base, ...lunge, lean: 11, crouch: 1, head: [0.4, 0.2], sh: [35.5, 26.5], wh: [33.2, 23.9] }),
        draw({ ...base, ...lunge, lean: 10, crouch: 1, head: [0.3, 0.3], sh: [34.8, 26.7], wh: [32.6, 24] }),
      ];

  // The recovery (the punish): guard low, winded; it comes back up at the end.
  const RECOVER: Key<SbPose>[] = pike
    ? [
        { at: 0, pose: { ...lunge, lean: 9, crouch: 1, wh: [34, 25.4], wa: -4, pg: 9, sh: [24, 29] } },
        { at: 0.3, pose: { lean: 8, crouch: 1.6, head: [0.3, 0.6], wh: [32, 27.6], wa: -10, sh: [24.2, 29.4] }, ease: ease.out },
        { at: 0.62, pose: { bx: 1.2, nf: [1.6, 0], lean: 5, crouch: 1.2, wh: [30.4, 25.4], wa: 36, pg: 16, sh: [26.2, 27.4] }, ease: ease.inOut },
        { at: 1, pose: { ...base, bx: 0, nf: [0, 0], ff: [0, 0] }, ease: ease.inOut },
      ]
    : [
        { at: 0, pose: { ...lunge, lean: 9, crouch: 1, head: [0.3, 0.3], sh: [34.6, 27], wh: [32.4, 24.2] } },
        { at: 0.3, pose: { lean: 7, crouch: 2, head: [0.5, 1], sh: [32.6, 29.2], wh: [30, 25.6] }, ease: ease.out },
        { at: 0.62, pose: { bx: 1.2, nf: [1.6, 0], lean: 5, crouch: 1.6, head: [0.3, 0.7], sh: [31, 28.4], wh: [28.6, 24.8] } },
        { at: 1, pose: { ...base, bx: 0, nf: [0, 0], ff: [0, 0] }, ease: ease.inOut },
      ];
  const recover = sample(base, RECOVER, frames(6, true)).map(draw);

  // The block (3 frames over the 12 ticks): the shield jolts back with its rim flashing and a spark, then steadies.
  const block = [
    draw({ ...base, lean: -5, crouch: 1, head: [-0.4, 0.2], ff: [-1, 0], sh: [SH[0]! - 1.8, SH[1]! - 0.2], flash: true, spark: true }),
    draw({ ...base, lean: -4, crouch: 1, head: [-0.3, 0.1], ff: [-0.8, 0], sh: [SH[0]! - 1.4, SH[1]!], flash: true }),
    draw({ ...base, lean: -1, crouch: 0.4, ff: [-0.3, 0], sh: [SH[0]! - 0.5, SH[1]!] }),
  ];

  // Death: a stagger back, a knee, the shield topples forward and he falls on his face behind it.
  const sx = SH[0]! + (pike ? KITE.off[0]! : TOWER.off[0]!);
  const sy = SH[1]! + (pike ? KITE.off[1]! : TOWER.off[1]!);
  /** The shield turning about its bottom-right corner (tower) or its point (kite) onto the ground. */
  const fall = (deg: number): number[] => {
    const px = pike ? sx : sx + TOWER.hw;
    const py = pike ? sy + 8.6 : sy + TOWER.hh;
    const ox = pike ? 0 : -TOWER.hw;
    const oy = pike ? -8.6 : -TOWER.hh;
    const ct = Math.cos(rad(deg));
    const st = Math.sin(rad(deg));
    return [px + ox * ct - oy * st, py + ox * st + oy * ct, deg];
  };
  const lay = [10, 42.2, 0];
  const DEATH: Key<SbPose>[] = [
    { at: 0, pose: { lean: -12, crouch: 0.6, head: [-0.6, -0.2], ff: [-1.6, 0], sh: [SH[0]! - 2.4, SH[1]! - 1], wh: [WH[0]! - 2, WH[1]! - 2] } },
    { at: 0.2, pose: { lean: 4, crouch: 4.4, head: [0.2, 0.6], nf: [1.6, 0], ff: [-2, 0], drop: fall(12), sh: [27, 30], wh: [26, 28], loose: pike ? [14, 26, 70] : [] }, ease: ease.out },
    { at: 0.4, pose: { lean: 22, crouch: 6.6, drop: fall(48), sh: [29, 33], wh: [28, 32], loose: pike ? [10, 40.4, 14] : [] } },
    { at: 0.6, pose: { lean: 50, crouch: 7.6, nf: [-1.6, 0.8], ff: [-3.4, 0.4], drop: fall(90), sh: [33, 37], wh: [32, 36], loose: lay }, ease: ease.in },
    { at: 0.8, pose: { lean: 78, crouch: 8.8, nf: [-5, 1.6], ff: [-6.4, 1.2], sh: [38, 40], wh: [36, 40.4] }, ease: ease.in },
    { at: 1, pose: { lean: 84, crouch: 9, wh: [37, 41] }, ease: ease.out },
  ];
  const death = sample(base, DEATH, frames(6, true)).map(draw);

  return { idle, move, windup, attack, recover, block, death };
}

const clips: Record<string, Clip> = {};
for (const [k, v] of Object.entries(clipsFor(false))) clips[k] = v;
for (const [k, v] of Object.entries(clipsFor(true))) clips[`${k}Pike`] = v;
// Hurt (gear-free: the framework plays `hurt` for every variant, mostly under the white flash): knocked back, the arms
// thrown up, settling.
const HURT: Key<SbPose>[] = [
  { at: 0, pose: { lean: -14, crouch: 0.8, head: [-0.8, -0.2], wh: [25, 18], sh: [24, 19.4], ff: [-1.6, 0] } },
  { at: 0.5, pose: { lean: -9, crouch: 1.4, head: [-0.4, 0], wh: [26, 21], sh: [25.4, 22], ff: [-1.2, 0] }, ease: ease.out },
  { at: 1, pose: { lean: -3, crouch: 0.6, head: [0, 0], wh: [27, 23], sh: [27, 24.4], ff: [-0.4, 0] }, ease: ease.inOut },
];
clips['hurt'] = sample(BASE, HURT, frames(3, true)).map((q) => paint(q, { pike: false, armed: false }));

const sheet: GridSheet = { id: 'diamonds-shieldbearer', palette, frameW: W, frameH: H, clips };

export default sheet;
