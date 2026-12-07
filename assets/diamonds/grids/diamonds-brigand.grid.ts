/**
 * Brigand (P3-DI-T29, ♦ crawler M, 12×24 hurtbox; the variant table in progress/P3-DIAMONDS.md; the user: "another
 * human character"): an outlaw of the Crimson Weald, lean and quick, low on his feet. A hood over a bare face (rose-gold
 * skin, an eye, a nose, a stubbled jaw, a scar across the cheek), a dark leather jerkin, soft boots. 64×38 frames,
 * facing right, the soles on the bottom row, the body's centre on the frame's centre column (32): the room either side
 * is the rush's smear and the cudgel's swing.
 *
 * Each frame is painted from a pose (`BrPose`) with the animation kit (`assets/core/animkit.ts`), as the Shieldbearer
 * is: two-bone legs and arms (the far ones a shade darker, behind), the jerkin, tabard and hood leaning and crouching
 * over the hips, the near arm in front; the weapons on their own layers (the far knife behind the body, the near knife or
 * the cudgel in front), then the 1-px ink outline, the eye, the scar, the smears and the glint on top.
 * Variants (one sheet, camelCase clips):
 *   - `cutthroat` (base clips): a dark brown hood with a long tail, a stolen crimson tabard torn at the hem (a faded
 *     gold lozenge), twin knives held reversed. The crossing dash: he drops into a crouch, the far knife drawn back along
 *     his forearm, the near knife low (its blade glints); then a low rush, both blades out, the tabard streaming, a
 *     crimson smear behind; a skid with his back to Nil, then he rises on guard.
 *   - `footpad` (`…Footpad` clips): a crimson hood, a dun leather jerkin with a rope belt, no tabard; an oak cudgel
 *     studded with iron. The crouch with the cudgel cocked over his shoulder (its head glints), the rush, the hop (up,
 *     the cudgel overhead, then swung down), the smash (its head in the dirt), the wrench free.
 * Clips per variant, fitted to the brain's stages (120 Hz; the def's fps): idle 6 (bouncing on his toes), move 8 (a
 * low lope), windup 9 (the glint on the last frame, from tick 57 of 60 / 63 of 66), attack 4 (the rush, looped), hop 4
 * (the footpad's leap; the cutthroat's is his rush), recover 6 (the cutthroat's skid, then on guard after the brain's
 * turn; the footpad's smash and wrench), death 6 (the cutthroat to his knees and on his face, the footpad thrown on his
 * back). `hurt` 2 is gear-free (the framework plays `hurt` for every variant). 16 colours: `DIAMONDS` bark ×4, steel
 * ×4, crimson ×3, herald gold, rose-gold (the skin) + the universal ink and glint. Drawn new.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, polar, rad, ramp, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 64;
const H = 38;
const G = 38;
const r = DIAMONDS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('bark', 0), c('bark', 1), c('bark', 2), c('bark', 3), c('steel', 1),
  c('steel', 2), c('steel', 3), c('steel', 4), c('foliage', 0), c('foliage', 1), c('foliage', 2), c('heraldGold', 0),
  c('roseGold', 0), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const B0 = 2;
const B1 = 3;
const B2 = 4;
const B3 = 5;
const S1 = 6;
const S2 = 7;
const S3 = 8;
const S4 = 9;
const F0 = 10;
const F1 = 11;
const F2 = 12;
const G0 = 13;
const SK = 14;
const GL = 15;

export type BrPose = {
  /** Whole-body offset (px); the lean about the hips (degrees, + forward); the hips' drop (px). */
  bx: number;
  by: number;
  lean: number;
  crouch: number;
  /** The head's offset over the shoulders (px). */
  head: readonly number[];
  /** Near and far foot: [dx from rest, lift] (px). */
  nf: readonly number[];
  ff: readonly number[];
  /** Near and far hands' targets (body px: they lean and crouch with him). */
  nh: readonly number[];
  fh: readonly number[];
  /** The near and far knives' angles (degrees, 0 forward, 90 up, in the frame), or the cudgel's (in the near hand). */
  na: number;
  fa: number;
  /** The cloth streaming back (px: the tabard's hem, the hood's tail). */
  flut: number;
  /** Px of smear behind the rush; the glint on the attacking edge. */
  smear: number;
  glint: boolean;
  /** Death: the weapons dropped (drawn lying at [x, y, angle] in the frame) or none. */
  drop: readonly number[];
};

export interface Gear {
  readonly footpad: boolean;
  /** Weapons in hand (false: the gear-free hurt). */
  readonly armed: boolean;
}

const BASE: BrPose = {
  bx: 0, by: 0, lean: 10, crouch: 1.4, head: [0, 0], nf: [0, 0], ff: [0, 0], nh: [36.2, 22.4], fh: [34, 21.4], na: -110, fa: -120,
  flut: 0, smear: 0, glint: false, drop: [],
};
const PAD_BASE: BrPose = { ...BASE, nh: [35.6, 21.4], fh: [33.6, 21.6], na: 118 };

// ---- The body's frame (frame px before the pose).
const HIP = [31.5, 25.6] as const;
const HIPS = { near: [32.6, 25.8], far: [30.4, 25.6] } as const;
const FEET = { near: 34.2, far: 28.8 } as const;
const LEG = [6.4, 6.4] as const;
const ARM = [4.8, 4.7] as const;
const SHOULDER = { near: [32.0, 16.6], far: [30.4, 16.4] } as const;
/** The face's centre (body px). */
const FACE = { cx: 33.8, cy: 12.0 };
/** The knife: blade px; the cudgel: px, its head the last 4. */
const KNIFE = 5;
const CUDGEL = 10;

const hoseNear = ramp([B1, B2], { cuts: [0.6] });
const hoseFar = ramp([B0, B1], { cuts: [0.72] });

function body(p: BrPose) {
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

/** A knife from the fist at `ang`: a dark hilt pixel, the blade in steel with a lit edge. */
function knife(cv: Canvas, x: number, y: number, ang: number): [number, number] {
  const [hx, hy] = polar(x, y, ang + 180, 1.2);
  cv.line(hx, hy, x, y, B0);
  const [tx, ty] = polar(x, y, ang, KNIFE);
  cv.line(x, y, tx, ty, (t) => (t > 0.5 ? S4 : S3));
  const [ex, ey] = polar(x + 0.6, y + 0.6, ang, KNIFE - 1.4);
  cv.line(x + 0.6, y + 0.6, ex, ey, S1);
  return [tx, ty];
}

/** The cudgel from the fist at `ang`: an oak haft thickening to an iron-studded head. */
function cudgel(cv: Canvas, x: number, y: number, ang: number): [number, number] {
  const [bx, by] = polar(x, y, ang + 180, 1.6);
  const [tx, ty] = polar(x, y, ang, CUDGEL);
  cv.part(sdf.capsule(bx, by, tx, ty, 0.8, 1.9), ramp([B1, B2, B3], { cuts: [0.35, 0.65] }), { depth: 1.4 });
  for (const t of [0.62, 0.8, 0.96]) {
    const [sx, sy] = polar(x, y, ang, CUDGEL * t);
    const [ox, oy] = polar(sx, sy, ang + 90, t > 0.9 ? 0.2 : 1.1);
    cv.set(Math.floor(ox), Math.floor(oy), S3);
  }
  return [tx, ty];
}

function paint(p: BrPose, gear: Gear): string[] {
  const cv = new Canvas(W, H);
  const pad = gear.footpad;
  const { to, from, inBody } = body(p);
  const hand = (h: readonly number[]): [number, number] => to(h[0]!, h[1]!);
  const leg = (hip: readonly [number, number], foot: number, f: readonly number[], shade: (l: Lit) => number, boot: number): void => {
    const [hx, hy] = to(hip[0], hip[1]);
    const ax = foot + (f[0] ?? 0) + p.bx * 0.5;
    const ay = G - 1.5 - (f[1] ?? 0);
    const k = ik(hx, hy, ax, ay, LEG[0], LEG[1], -1);
    cv.part(sdf.smooth(1, sdf.capsule(hx, hy, k.jx, k.jy, 1.9, 1.5), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.5, 1.2)), shade, { depth: 2 });
    cv.part(sdf.capsule(k.ex - 0.6, k.ey + 0.4, k.ex + 2.2, k.ey + 0.7 - (f[1] ?? 0) * 0.15, 1.2, 0.8), ramp([boot, boot === B0 ? B1 : B2], { cuts: [0.7] }), { depth: 1.2 });
  };
  // Leather sleeves to the elbow; the cutthroat's forearms bare (rolled sleeves), the footpad's in dun leather.
  const sleeve = pad ? ramp([B1, B2], { cuts: [0.45] }) : ramp([B2, B3], { cuts: [0.5] });
  const sleeveFar = pad ? ramp([B0, B1], { cuts: [0.6] }) : ramp([B1, B2], { cuts: [0.66] });
  const forearm = pad ? sleeve : ramp([B3, SK], { cuts: [0.45] });
  const forearmFar = pad ? sleeveFar : ramp([B2, B3], { cuts: [0.5] });
  const arm = (sh: readonly [number, number], h: readonly number[], shade: (l: Lit) => number) => {
    const [sx, sy] = to(sh[0], sh[1]);
    const [hx, hy] = hand(h);
    const k = ik(sx, sy, hx, hy, ARM[0], ARM[1], 1);
    cv.part(sdf.capsule(sx, sy, k.jx, k.jy, 1.6, 1.4), shade, { depth: 1.6 });
    cv.part(sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.3, 1.1), shade === sleeve ? forearm : forearmFar, { depth: 1.4 });
    cv.part(sdf.circle(k.ex, k.ey, 1.2), ramp([B3, SK], { cuts: [0.45] }), { depth: 1 });
    return k;
  };
  const armed = gear.armed && p.drop.length === 0;
  // ---- Behind: the far knife, the far leg, the far arm; the hood's tail.
  const [fsx, fsy] = to(SHOULDER.far[0], SHOULDER.far[1]);
  const fk0 = ik(fsx, fsy, ...hand(p.fh), ARM[0], ARM[1], 1);
  let farTip: [number, number] | null = null;
  if (armed && !pad) farTip = knife(cv, fk0.ex, fk0.ey, p.fa);
  leg(HIPS.far, FEET.far, p.ff, hoseFar, B0);
  arm(SHOULDER.far, p.fh, sleeveFar);
  const hx = p.head[0] ?? 0;
  const hy = p.head[1] ?? 0;
  const fx = FACE.cx + hx;
  const fy = FACE.cy + hy;
  const [hood0, hood1] = pad ? [F1, F2] : [B1, B2];
  cv.part(inBody(sdf.capsule(fx - 3.4, fy - 1.4, fx - 5.6 - p.flut * 0.7, fy + 2.4 - p.flut * 0.3, 1.3, 0.6)), ramp([pad ? F0 : B0, hood0], { cuts: [0.55] }), { depth: 1.4 });
  // ---- In front: the near leg, the jerkin, the tabard (the cutthroat's), the mantle, the face, the hood.
  leg(HIPS.near, FEET.near, p.nf, hoseNear, B1);
  const [j0, j1] = [B1, B2];
  cv.part(inBody(sdf.smooth(1.2, sdf.box(31.6, 20.6, 3.0, 4.4, 0, 1.8), sdf.box(31.6, 25.4, 3.2, 1.6, 0, 1))), ramp([j0, j1], { cuts: [0.5] }), { depth: 3 });
  if (!pad) {
    const f = p.flut;
    const hem: [number, number][] = [[35.0, 22], [34.4 - f * 0.3, 28.2], [33.2 - f * 0.5, 26.8], [32.2 - f * 0.7, 29], [30.9 - f * 0.85, 27], [29.6 - f, 28.6], [28.6 - f, 26.2], [28.4, 21]];
    const tabard = sdf.poly([[29.0, 15.8], [34.6, 16.2], ...hem]);
    cv.part(inBody(tabard), (l: Lit) => (l.light > 0.62 ? F2 : l.light > 0.3 ? F1 : F0), { depth: 3, contour: F0 });
    // The faded lozenge on the chest and a dark belt.
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = cv.get(x, y);
        if (v !== F0 && v !== F1 && v !== F2) continue;
        const [u, w] = from(x + 0.5, y + 0.5);
        if (w > 23.4 && w < 24.6) cv.set(x, y, u > 32.6 && u < 33.8 ? G0 : B0);
        else if (Math.abs(u - 32.4) / 1.4 + Math.abs(w - 19.6) / 1.9 < 1) cv.set(x, y, G0);
      }
  } else {
    // The footpad's rope belt, knotted at the front.
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = cv.get(x, y);
        if (v !== B1 && v !== B2) continue;
        const [u, w] = from(x + 0.5, y + 0.5);
        if (w > 23.6 && w < 24.8 && u > 28.4 && u < 35) cv.set(x, y, u > 33.4 && u < 34.6 ? SK : B3);
      }
  }
  cv.part(inBody(sdf.ellipse(31.2, 16.4, 3.1, 1.3, -0.1)), ramp([hood0, hood1], { cuts: [0.55] }), { depth: 1.4, contour: pad ? F0 : B0 });
  const face = sdf.smooth(0.6, sdf.ellipse(fx, fy, 2.2, 2.6), sdf.capsule(fx + 1.9, fy - 0.2, fx + 2.9, fy + 0.4, 0.6, 0.5));
  cv.part(inBody(face), (l: Lit) => {
    const [, v] = from(l.x + 0.5, l.y + 0.5);
    if (v > fy + 1.2) return B3;
    return l.light > 0.3 || v < fy ? SK : B3;
  }, { depth: 1.6 });
  const hoodSolid = sdf.smooth(0.8, sdf.ellipse(fx - 1.3, fy - 1.5, 3.2, 3.0), sdf.capsule(fx - 3.0, fy - 1, fx - 3.3, fy + 1.8, 1.3, 1.1), sdf.capsule(fx + 0.4, fy - 4.2, fx - 2.2, fy - 5.6, 0.9, 0.3));
  const opening = sdf.union(sdf.box(fx + 4.0, fy + 1.0, 5.0, 2.9), sdf.box(fx + 2.0, fy + 4.2, 3.4, 3.2));
  cv.part(inBody(sdf.sub(hoodSolid, opening)), ramp([pad ? F0 : B0, hood0, hood1], { cuts: [0.3, 0.62] }), { depth: 2.2, contour: pad ? F0 : B0 });
  // ---- The near arm and its weapon, in front of all.
  const front0 = cv.part(() => 1, () => 0);
  const nk = arm(SHOULDER.near, p.nh, sleeve);
  let tip: [number, number] | null = null;
  if (armed) tip = pad ? cudgel(cv, nk.ex, nk.ey, p.na) : knife(cv, nk.ex, nk.ey, p.na);
  void front0;
  if (p.drop.length === 3 && gear.armed) {
    if (pad) cudgel(cv, p.drop[0]!, p.drop[1]!, p.drop[2]!);
    else {
      knife(cv, p.drop[0]!, p.drop[1]!, p.drop[2]!);
      knife(cv, p.drop[0]! - 6, p.drop[1]! + 0.4, p.drop[2]! + 160);
    }
  }
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The eye under the hood's brow; the scar across the cheek.
  {
    const [ex, ey] = to(fx + 1.1, fy - 0.6);
    const X = Math.floor(ex);
    const Y = Math.floor(ey);
    if ([SK, B3].includes(cv.get(X, Y))) cv.set(X, Y, O);
    // The scar: two darker pixels running down across the cheek, behind the eye.
    for (const [dx, dy] of [[-0.4, 0.4], [0.4, 1.3]] as const) {
      const [sx, sy] = to(fx + dx, fy + dy);
      const SX = Math.floor(sx);
      const SY = Math.floor(sy);
      if (cv.get(SX, SY) === SK) cv.set(SX, SY, B3);
    }
  }
  // The rush's smear: streaks behind the body (crimson cloth and a pale blade line), thinning and breaking.
  if (p.smear > 0) {
    const n = Math.round(p.smear);
    let back = W;
    for (let x = 0; x < W && back === W; x++) for (let y = 0; y < H; y++) if (cv.get(x, y)) { back = x; break; }
    for (const [row, col] of [[0.34, pad ? B2 : F1], [0.58, pad ? B3 : F2], [0.8, S3]] as const) {
      const y = Math.floor(G - 1 - (G - 1 - (HIP[1] + p.crouch - 12)) * (1 - row) - 2);
      for (let k = 1; k <= n; k++) {
        if (k > n * 0.5 && k % 2) continue;
        const x = back - k + (row === 0.8 ? 2 : 0);
        if (cv.get(x, y) === 0) cv.set(x, y, k < n * 0.3 ? col : row === 0.8 ? S2 : F0);
      }
    }
  }
  if (p.glint && tip) {
    const X = Math.floor(tip[0]);
    const Y = Math.floor(tip[1]);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : Math.abs(dx) > 1 ? S3 : S4);
  }
  void farTip;
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];

function clipsFor(pad: boolean): Record<string, Clip> {
  const gear: Gear = { footpad: pad, armed: true };
  const draw = (q: BrPose): string[] => paint(q, gear);
  const base = pad ? PAD_BASE : BASE;
  const NH = base.nh;
  const FH = base.fh;

  // Idle: coiled low, bouncing on his toes, the blades (or the cudgel) loose in his hands.
  const idle = frames(6).map((t) => {
    const b = 0.5 - 0.5 * Math.cos(TAU * t);
    return draw({ ...base, by: -Math.round(b), crouch: base.crouch + 0.6 * (1 - b), nh: [NH[0]!, NH[1]! + 0.4 * b], fh: [FH[0]!, FH[1]! - 0.3 * b], na: base.na + (pad ? 3 * b : 6 * b), flut: 0.6 * b });
  });

  // A low lope: long strides, arms pumping, the cloth streaming.
  const STRIDE = 4.4;
  const foot = (u0: number): [number, number] => {
    const u = ((u0 % 1) + 1) % 1;
    if (u < 0.5) return [STRIDE - 2 * STRIDE * (u / 0.5), 0];
    const s = (u - 0.5) / 0.5;
    return [-STRIDE + 2 * STRIDE * ease.inOut(s), Math.sin(s * Math.PI) * 2.8];
  };
  const move = frames(8).map((t) => {
    const s = Math.sin(TAU * t);
    const s2 = Math.cos(TAU * t * 2);
    return draw({
      ...base, lean: 20, crouch: 2.2, by: s2 > 0.3 ? 0 : -1, nf: foot(t), ff: foot(t + 0.5), flut: 2.4 + 0.8 * s2,
      nh: [NH[0]! - 1.6 * s, NH[1]! - 0.6], fh: [FH[0]! + 1.6 * s, FH[1]! - 0.4], na: base.na + (pad ? -6 * s : 10 * s), fa: base.fa - 8 * s,
    });
  });

  // The windup (9 frames): down into a crouch, the weapon drawn back (the cutthroat's far knife along his forearm, the
  // near one low and forward; the footpad's cudgel cocked over his shoulder); the glint on the last frame.
  const WINDUP: Key<BrPose>[] = pad
    ? [
        { at: 0, pose: {} },
        { at: 0.35, pose: { lean: 4, crouch: 3, head: [-0.2, 0.3], ff: [-1.4, 0], nh: [30.2, 16.6], na: 130, fh: [33.4, 19.6] }, ease: ease.out },
        { at: 0.75, pose: { lean: 14, crouch: 5.2, head: [0, 0.6], ff: [-2.6, 0], nf: [0.8, 0], nh: [29, 15.8], na: 146, fh: [34.6, 21.4] }, ease: ease.inOut },
        { at: 1, pose: { lean: 16, crouch: 5.6, nh: [28.8, 15.6], na: 148, glint: true }, ease: ease.out },
      ]
    : [
        { at: 0, pose: {} },
        { at: 0.35, pose: { lean: 16, crouch: 3.4, head: [0.2, 0.3], ff: [-1.6, 0], nh: [36.6, 23.6], na: -150, fh: [29.4, 20.6], fa: 175 }, ease: ease.out },
        { at: 0.75, pose: { lean: 26, crouch: 5.6, head: [0.4, 0.6], ff: [-3, 0], nf: [1, 0], nh: [37.4, 24.4], na: -160, fh: [28.2, 21], fa: 182 }, ease: ease.inOut },
        { at: 1, pose: { lean: 28, crouch: 6, nh: [37.6, 24.6], na: -162, fh: [28, 21.2], fa: 184, glint: true }, ease: ease.out },
      ];
  const windup = sample(base, WINDUP, frames(9, true)).map(draw);

  // The rush (4 frames, looped): very low, a long stride, the weapons out; the smear behind.
  const rush = frames(4).map((t) => {
    const s = Math.sin(TAU * t);
    const run = { ...base, lean: 38, crouch: 6.2, head: [0.6, 0.4], flut: 4.4 + s, smear: 14 + 3 * s, nf: [4.6 + 1.4 * s, s > 0 ? 0 : 1], ff: [-5 - 1.4 * s, s > 0 ? 1.2 : 0] };
    return draw(pad ? { ...run, nh: [29.4, 16], na: 150 + 4 * s, fh: [35.4, 21.6] } : { ...run, nh: [39.4, 22.8], na: -8 + 6 * s, fh: [37.2, 20.4], fa: 8 - 6 * s });
  });

  // The footpad's hop: up off both feet, the cudgel overhead, then swung down. (The cutthroat's `hop` is his rush.)
  const hop = pad
    ? [
        draw({ ...base, lean: 10, crouch: 0.6, by: -0.5, nf: [1.6, 1.4], ff: [-2.2, 2.4], nh: [29.6, 10.4], na: 120, fh: [33, 15], flut: 0 }),
        draw({ ...base, lean: 4, crouch: -1, by: -1, nf: [1.2, 4.4], ff: [-1, 5], nh: [29.4, 9.2], na: 150, fh: [32.6, 14.4] }),
        draw({ ...base, lean: 12, crouch: 0, by: -1, nf: [1.8, 4.2], ff: [-0.6, 4.6], nh: [30.6, 8.8], na: 100, fh: [34.4, 14.6] }),
        draw({ ...base, lean: 24, crouch: 1.2, by: 0, nf: [2.4, 2.4], ff: [-1.6, 3], nh: [38.4, 16.4], na: 30, fh: [36.4, 17.6], smear: 0 }),
      ]
    : rush;

  // The recovery: the cutthroat's skid (his back to Nil: braced back against the slide), then up on guard once the brain
  // has turned him; the footpad's smash (the cudgel's head in the dirt), the wrench, the cudgel back on his shoulder.
  const RECOVER: Key<BrPose>[] = pad
    ? [
        { at: 0, pose: { lean: 34, crouch: 6.4, head: [0.6, 0.8], nf: [3, 0], ff: [-3.4, 0], nh: [38.4, 25.2], na: -14, fh: [36.6, 24.4] } },
        { at: 0.2, pose: { lean: 36, crouch: 6.6, nh: [38.6, 25.4], na: -16 } },
        { at: 0.4, pose: { lean: 18, crouch: 4.4, head: [-0.2, 0.4], nh: [36.6, 23.6], na: 40, fh: [35.4, 22] }, ease: ease.out },
        { at: 0.7, pose: { lean: 10, crouch: 2.4, nf: [1, 0], ff: [-1.2, 0], nh: [32.6, 16.6], na: 140, fh: [34, 21] }, ease: ease.inOut },
        { at: 1, pose: { ...base }, ease: ease.inOut },
      ]
    : [
        { at: 0, pose: { lean: 2, crouch: 6.4, head: [-0.4, 0.4], nf: [5.6, 0], ff: [-1.6, 0], nh: [36, 27.4], na: -100, fh: [27.6, 19.6], fa: 200, flut: 3, smear: 5 } },
        { at: 0.2, pose: { lean: -4, crouch: 6, flut: 2, smear: 2, nh: [35.6, 27.8] } },
        { at: 0.4, pose: { lean: 0, crouch: 5.4, flut: 1, smear: 0, nf: [3.6, 0], ff: [-1.2, 0] }, ease: ease.out },
        { at: 0.6, pose: { lean: 18, crouch: 3.6, head: [0.3, 0.3], nf: [1.6, 0], ff: [-2, 0], nh: [37.6, 19.6], na: -60, fh: [35.6, 18.6], fa: -70, flut: 0.6 }, ease: ease.inOut },
        { at: 1, pose: { lean: 14, crouch: 2.4, head: [0, 0], nf: [0.6, 0], ff: [-1, 0], nh: [37.4, 19.8], na: -50, fh: [35.4, 18.8], fa: -60, flut: 0 }, ease: ease.inOut },
      ];
  const recover = sample(base, RECOVER, frames(6, true)).map(draw);

  // Death: the cutthroat sinks to his knees, the knives fall, he pitches onto his face; the footpad is thrown back on
  // his back, the cudgel spinning out of his hand.
  const DEATH: Key<BrPose>[] = pad
    ? [
        { at: 0, pose: { lean: -8, crouch: 1, head: [-0.6, -0.2], bx: -0.6, ff: [-2, 0], nh: [30, 14], na: 160 } },
        { at: 0.25, pose: { lean: -26, crouch: 3.4, bx: -2.4, head: [-0.8, -0.4], ff: [-3.4, 0], nf: [0.6, 1.2], nh: [36, 10], fh: [27, 12], drop: [42, 33.6, 10] }, ease: ease.out },
        { at: 0.55, pose: { lean: -52, crouch: 8, bx: -3.6, ff: [-2, 0], nf: [3, 1.6], nh: [36, 14], fh: [26, 16] }, ease: ease.in },
        { at: 0.8, pose: { lean: -76, crouch: 10.6, bx: -4.2, nf: [4.4, 0], ff: [1, 0], nh: [34, 21], fh: [26, 22] }, ease: ease.out },
        { at: 1, pose: { lean: -80, crouch: 11, bx: -4.4 } },
      ]
    : [
        { at: 0, pose: { lean: 2, crouch: 2, head: [-0.6, 0.2], bx: -0.6, nh: [35, 21], fh: [32, 20] } },
        { at: 0.25, pose: { lean: 8, crouch: 5.6, head: [0.2, 0.8], nf: [1, 0], ff: [-2, 0], nh: [35, 26], fh: [31, 25], drop: [39, 35.6, 10] }, ease: ease.out },
        { at: 0.5, pose: { lean: 22, crouch: 8.4, head: [0.4, 1.2], nf: [-1, 0], ff: [-4.6, 0], nh: [36, 28], fh: [33, 28] }, ease: ease.inOut },
        { at: 0.8, pose: { lean: 64, crouch: 9.6, bx: 1, head: [0.6, 1.2], ff: [-6, 0], nh: [41, 30], fh: [38, 30] }, ease: ease.in },
        { at: 1, pose: { lean: 78, crouch: 10, bx: 1.4, nh: [42, 32], fh: [39, 32] }, ease: ease.out },
      ];
  const death = sample(base, DEATH, frames(6, true)).map(draw);

  return { idle, move, windup, attack: rush, hop, recover, death };
}

/** Struck (gear-free, the cutthroat's look): rocked back, then gathering himself. */
function hurtClip(): Clip {
  const gear: Gear = { footpad: false, armed: false };
  return [
    paint({ ...BASE, lean: -6, crouch: 1.6, bx: -1, head: [-0.8, 0], ff: [-1.2, 0], nh: [34, 19], fh: [30, 18], flut: 1.2 }, gear),
    paint({ ...BASE, lean: 2, crouch: 2.2, bx: -0.6, head: [-0.3, 0.4], nh: [35, 21], fh: [32, 20], flut: 0.6 }, gear),
  ];
}

const clips: Record<string, Clip> = {};
for (const [k, v] of Object.entries(clipsFor(false))) clips[k] = v;
for (const [k, v] of Object.entries(clipsFor(true))) clips[`${k}Footpad`] = v;
clips['hurt'] = hurtClip();

const sheet: GridSheet = { id: 'diamonds-brigand', palette, frameW: W, frameH: H, clips };

export default sheet;
