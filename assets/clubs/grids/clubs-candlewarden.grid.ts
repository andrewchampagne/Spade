/**
 * Candlewarden (DESIGN_BIBLE §13.2, M; P3-AN-T06 re-animated on the kit): a squat lamplighter-warden in slate plate and
 * a moss tabard with a ♣, a candle burning on its bucket helm, cyan eyes in the visor slit, a tall brass lantern-shield
 * held forward with a flame behind its glass and a ♣ boss. 56×48 frames, feet on the bottom row (their outline),
 * facing right; the body ≈ 26×38 (the candle's flame above).
 *
 * Every frame is painted from a pose (`WardenPose`) with the animation kit: shaded plate (pauldrons, a barrel cuirass,
 * a skirt of lames), the tabard and its sigil fixed to the body (they ride its lean), a brass shield with a bevelled
 * rim, its glass and the flame inside, internal contours, a 1-px outline; the candle's flame is unoutlined light.
 * Clips (the def's fps fit the brain's stages): idle 6 (breath, the flames flickering), move 8 (a heavy, planted step),
 * windup 8 (it draws the shield back and in, sinks its weight onto the back foot, the candle flaring; the glint on the
 * shield's rim on the last two), attack 3 (the thrust: the shield driven out with a lunge, held), recover 6 (the
 * follow-through: the shield swung wide and low, the open front, then drawn back), hurt 2, death 6 (it rocks back, the
 * shield drops, it sinks to its knees, the flames gutter out). `bare*`: the same with the glass dark and cracked (the
 * Maul broke it) and the shield's flame out. 15 colours: `CLUBS` void, stone ×4, moss ×3, amber ×4, biolume ×2 + the
 * universal glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 56;
const H = 48;
const r = CLUBS.ramps;
const c = (rp: string, i: number): string => r[rp]![i]!;
const palette = [
  '#000000', c('void', 1),
  c('stone', 0), c('stone', 1), c('stone', 2), c('stone', 3),
  c('moss', 0), c('moss', 1), c('moss', 2),
  c('amber', 0), c('amber', 1), c('amber', 2), c('amber', 3),
  c('biolume', 0), c('biolume', 1),
  UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const S0 = 2;
const S1 = 3;
const S2 = 4;
const S3 = 5;
const M0 = 6;
const M1 = 7;
const M2 = 8;
const A0 = 9;
const A1 = 10;
const A2 = 11;
const A3 = 12;
const B0 = 13;
const B1 = 14;
const X = 15;

export type WardenPose = {
  /** Body offset (px) and lean (degrees, + = forward) about the hips. */
  bx: number;
  by: number;
  lean: number;
  /** The shield: offset from its rest (body px) and its own tilt (degrees, + = top forward). */
  sx: number;
  sy: number;
  srot: number;
  /** Feet: [near dx, near lift, far dx, far lift] (px). */
  feet: readonly number[];
  /** The far arm's swing (degrees, + = forward). */
  arm: number;
  /** The helm candle's flame: height (0 = out), lean (px), flicker phase (0–3). */
  flame: number;
  sway: number;
  flick: number;
  /** The shield's flame 0–3 (the glass's light) and the glass whole (false: dark and cracked). */
  lamp: number;
  lit: boolean;
  eye: number;
  glint: boolean;
};

const BASE: WardenPose = {
  bx: 0, by: 0, lean: 0, sx: 0, sy: 0, srot: 0, feet: [0, 0, 0, 0], arm: 0, flame: 1, sway: 0, flick: 0, lamp: 1.5, lit: true, eye: 2, glint: false,
};

// ---- Anatomy (the body's frame, facing right; the ground is row 47).
/** The layout is drawn on a 50-px stage, set `DX` px into the frame (the frame's centre, x 28, is the feet's anchor). */
const DX = 3;
const PIV = [22, 38] as const;
const FOOT = { near: [26, 45.6], far: [18, 45.6] } as const;
const HIP = { near: [25, 37], far: [19.5, 37] } as const;
const SHIELD = { cx: 34, cy: 30, hw: 5.6, hh: 11.6 };
const CANDLE = [21.5, 9] as const;

interface Xf {
  to(x: number, y: number): [number, number];
  from(x: number, y: number): [number, number];
  s(f: Sdf): Sdf;
}
function xform(p: WardenPose): Xf {
  const th = rad(p.lean);
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  const [px, py] = PIV;
  const from = (x: number, y: number): [number, number] => {
    const dx = x - p.bx - DX - px;
    const dy = y - p.by - py;
    return [px + cs * dx + sn * dy, py - sn * dx + cs * dy];
  };
  return {
    to: (x, y) => {
      const dx = x - px;
      const dy = y - py;
      return [px + cs * dx - sn * dy + p.bx + DX, py + sn * dx + cs * dy + p.by];
    },
    from,
    s: (f) => (x, y) => {
      const [bx, by] = from(x, y);
      return f(bx, by);
    },
  };
}

const tone = (v: number, tones: readonly number[], cuts: readonly number[]): number => {
  let i = 0;
  while (i < cuts.length && v > cuts[i]!) i++;
  return tones[i]!;
};
/** Plate: a bright rim on the lit edges, a shadowed underside, three steps by the bulge. */
const plate = (bias = 0) => (l: Lit): number =>
  l.rim > 0.6 && l.d > -1.05 ? S3 : l.ny > 0.7 && l.d > -1.4 ? S0 : tone(l.light + bias, [S0, S1, S2, S3], [0.34, 0.62, 0.88]);
const farPlate = (l: Lit): number => (l.rim > 0.65 && l.d > -1.05 ? S2 : l.ny > 0.5 ? S0 : tone(l.light, [S0, S1], [0.6]));
const brass = (l: Lit): number => (l.rim > 0.55 && l.d > -1.05 ? A3 : l.ny > 0.6 && l.d > -1.3 ? A0 : tone(l.light, [A0, A1, A2], [0.4, 0.74]));

const CLUB = `
.mmm.
.mMm.
mmmmm
mMmMm
mm.mm
..m..
.mmm.`;

function paint(p: WardenPose): Canvas {
  const cv = new Canvas(W, H);
  const xf = xform(p);

  const legAt = (hip: readonly number[], foot: readonly number[], dx: number, lift: number, shade: (l: Lit) => number): number => {
    const [hx, hy] = xf.to(hip[0]!, hip[1]!);
    const fx = foot[0]! + DX + dx;
    const fy = foot[1]! - lift;
    const k = ik(hx, hy, fx, fy - 2.4, 4.6, 4.4, 1);
    return cv.part(
      sdf.union(sdf.capsule(hx, hy, k.jx, k.jy, 3, 2.8), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 2.8, 2.6), sdf.box(fx + 1, fy - 0.6, 3.8, 1.6, 0, 1.2)),
      shade,
      { contour: O, depth: 2 },
    );
  };

  // ---- Behind: the far leg, the far arm (a gauntlet hanging at its side).
  legAt(HIP.far, FOOT.far, p.feet[2]!, p.feet[3]!, farPlate);
  {
    const [sx, sy] = xf.to(15, 22.5);
    const ex = sx + Math.sin(rad(p.arm + p.lean)) * 8.5;
    const ey = sy + Math.cos(rad(p.arm + p.lean)) * 8.5;
    cv.part(sdf.union(sdf.capsule(sx, sy, ex, ey, 2.8, 2.4), sdf.circle(ex, ey + 0.6, 2.7)), farPlate, { contour: O, depth: 2 });
  }

  // ---- The body: the skirt of lames, the barrel cuirass, the tabard with its ♣, the belt, the pauldrons.
  const skirt = xf.s(sdf.poly([[15, 31], [29.5, 31], [31, 40.5], [13.5, 40.5]]));
  cv.part(skirt, (l) => {
    const [bx] = xf.from(l.x + 0.5, l.y + 0.5);
    const lame = Math.floor((bx - 13.5) / 3.6);
    return l.ny > 0.6 && l.d > -1.2 ? S0 : tone(l.light + (lame % 2 ? -0.08 : 0.04), [S0, S1, S2], [0.36, 0.7]);
  }, { contour: O, depth: 2.5 });
  const cuirass = xf.s(sdf.box(22, 27, 8.2, 7.6, 0, 4.2));
  cv.part(cuirass, plate(), { contour: O, depth: 4 });
  // The tabard: a moss panel down the front, its hem ragged over the skirt.
  const tabard: Sdf = (x, y) => Math.max(sdf.box(23.5, 31, 5, 10.5, 0, 1.5)(x, y), y - (40.6 + (Math.floor(x) % 3 === 0 ? 0.8 : 0)));
  cv.part(xf.s(tabard), (l) => (l.rim > 0.6 && l.d > -1.05 ? M2 : l.ny > 0.6 && l.d > -1.2 ? M0 : tone(l.light, [M0, M1, M1], [0.4, 0.8])), { contour: O, depth: 2 });
  // The ♣ on the tabard (stamped upright at its body point).
  {
    const [tx, ty] = xf.to(23.5, 26.5);
    cv.stamp(Math.round(tx) - 2, Math.round(ty) - 3, CLUB, { m: M2, M: M2 });
  }
  // The brass belt.
  cv.part(xf.s(sdf.box(22, 33.2, 8.6, 1.1)), (l) => (l.ny < -0.3 ? A2 : A1), { contour: O, depth: 1 });
  {
    const [kx, ky] = xf.to(26, 33.2);
    cv.set(Math.round(kx), Math.round(ky), A3);
  }
  // Pauldrons.
  cv.part(xf.s(sdf.ellipse(15.5, 21.8, 4, 3.2)), farPlate, { contour: O, depth: 2 });
  cv.part(xf.s(sdf.ellipse(28.5, 21.6, 4.4, 3.4)), plate(0.08), { contour: O, depth: 2.5 });

  // ---- The near leg.
  legAt(HIP.near, FOOT.near, p.feet[0]!, p.feet[1]!, plate());

  // ---- The helm: a rounded bucket, the visor slit, a brass collar, the candle's cup.
  const helm = xf.s(sdf.smooth(1.5, sdf.box(22, 15.5, 6, 5.8, 0, 3), sdf.box(23.5, 17.5, 5.6, 3.2, 0, 1.5)));
  const helmId = cv.part(helm, plate(0.06), { contour: O, depth: 3 });
  const onHelm = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && cv.own[y * W + x] === helmId && cv.get(x, y) !== O;
  {
    // The visor slit and the eyes.
    const [vx, vy] = xf.to(24.5, 15.5);
    const Y = Math.round(vy);
    for (let x = Math.round(vx) - 2; x <= Math.round(vx) + 4; x++) if (onHelm(x, Y)) cv.set(x, Y, O);
    for (let x = Math.round(vx) - 2; x <= Math.round(vx) + 4; x++) if (onHelm(x, Y - 1)) cv.set(x, Y - 1, S3);
    const e = p.eye >= 1.5 ? B1 : p.eye >= 0.5 ? B0 : O;
    cv.set(Math.round(vx) + 1, Y, e).set(Math.round(vx) + 2, Y, e);
    if (p.eye >= 1.5) cv.set(Math.round(vx), Y, B0);
    // Breathing holes.
    const [bx, by] = xf.to(26.5, 18.5);
    cv.set(Math.round(bx), Math.round(by), S0).set(Math.round(bx) + 2, Math.round(by), S0);
  }
  cv.part(xf.s(sdf.box(22.5, 21, 6.4, 1.1, 0, 0.6)), (l) => (l.ny < -0.3 ? A2 : A1), { contour: O, depth: 1 });
  // The candle: a brass cup on the crown, a wax column with a drip.
  cv.part(xf.s(sdf.box(CANDLE[0], CANDLE[1] + 0.6, 2.4, 1, 0, 0.5)), (l) => (l.ny < -0.3 ? A2 : A1), { contour: O, depth: 1 });
  cv.part(xf.s(sdf.box(CANDLE[0], CANDLE[1] - 2.2, 1.2, 2.2, 0, 0.4)), (l) => (l.nx > 0.3 ? A3 : l.nx < -0.3 ? A1 : A3), { contour: O, depth: 1 });
  {
    const [dx, dy] = xf.to(CANDLE[0] - 1.2, CANDLE[1] - 2);
    cv.set(Math.round(dx), Math.round(dy), A3).set(Math.round(dx), Math.round(dy) + 1, A3);
  }

  // ---- The shield: a brass body with a bevelled rim, the glass with its flame, the ♣ boss, rivets.
  const [scx, scy] = xf.to(SHIELD.cx + p.sx, SHIELD.cy + p.sy);
  const rot = rad(p.lean + p.srot);
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  /** Shield-local (u right, v down) → frame. */
  const sl = (u: number, v: number): [number, number] => [scx + cs * u - sn * v, scy + sn * u + cs * v];
  const loc = (f: Sdf): Sdf => (x, y) => {
    const dx = x - scx;
    const dy = y - scy;
    return f(cs * dx + sn * dy, -sn * dx + cs * dy);
  };
  const body = loc(sdf.box(0, 0, SHIELD.hw, SHIELD.hh, 0, 4.4));
  const shieldId = cv.part(body, (l) => (l.d > -1.6 ? brass(l) : tone(l.light, [A0, A1, A1, A2], [0.3, 0.55, 0.85])), { contour: O, depth: 2.5 });
  const onShield = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && cv.own[y * W + x] === shieldId;
  // The inner bevel: a dark groove inside the rim.
  cv.part(loc(sdf.sub(sdf.box(0, 0, SHIELD.hw - 1.5, SHIELD.hh - 1.5, 0, 3.2), sdf.box(0, 0, SHIELD.hw - 2.3, SHIELD.hh - 2.3, 0, 2.6))), () => A0, { onPaint: true });
  // The glass.
  const glass = loc(sdf.box(0, -4.6, 2.6, 4, 0, 1.4));
  if (p.lit) {
    const k = Math.max(0, p.lamp);
    const fl = ((Math.round(p.flick) % 4) + 4) % 4;
    const tipU = [0, 0.5, -0.3, 0.3][fl]! * 0.9;
    const tall = 1.6 + 1.1 * Math.min(2, k) + [0, 0.5, 0.2, -0.3][fl]!;
    const flame = loc(sdf.smooth(1, sdf.circle(0, -2.4, 1.6 + 0.2 * k), sdf.capsule(0, -2.4, tipU, -2.4 - tall, 1.2, 0.2)));
    cv.part(glass, (l) => {
      const fd = flame(l.x + 0.5, l.y + 0.5);
      if (fd < -1.1) return k >= 1 ? X : A3;
      if (fd < -0.2) return A3;
      if (fd < 0.6) return A2;
      return l.d > -0.8 ? A1 : k >= 2.5 ? A2 : A1;
    }, { contour: O, depth: 1 });
  } else {
    cv.part(glass, (l) => (l.d > -0.7 ? S0 : O), { contour: O, depth: 1 });
    // Cracks across the dark glass.
    for (const [u0, v0, u1, v1] of [[-1.6, -7.4, 0.4, -4.2], [0.4, -4.2, 1.8, -1.6], [0.4, -4.2, -1.4, -2.2]] as const) {
      const [x0, y0] = sl(u0, v0);
      const [x1, y1] = sl(u1, v1);
      const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) * 1.5));
      for (let i = 0; i <= n; i++) {
        const x = Math.round(x0 + ((x1 - x0) * i) / n);
        const y = Math.round(y0 + ((y1 - y0) * i) / n);
        if (onShield(x, y) && cv.get(x, y) === O) cv.set(x, y, S2);
      }
    }
  }
  // The ♣ boss (upright), and rivets at the corners.
  {
    const [bx, by] = sl(0, 4.6);
    cv.stamp(Math.round(bx) - 2, Math.round(by) - 3, CLUB, { m: A3, M: A2 });
    for (const [u, v] of [[-3.4, -9.2], [3.4, -9.2], [-3.4, 9.2], [3.4, 9.2]] as const) {
      const [x, y] = sl(u, v);
      if (onShield(Math.round(x), Math.round(y))) cv.set(Math.round(x), Math.round(y), A3);
    }
  }

  // The ground line: row 47 is the feet's outline.
  for (let x = 0; x < W; x++) cv.set(x, H - 1, 0);
  cv.tidy({ spurs: false });
  cv.outline(O);

  // ---- Unoutlined light: the candle's flame, the windup's glint.
  if (p.flame > 0.05) {
    const [bx, by] = xf.to(CANDLE[0], CANDLE[1] - 4.6);
    const fl = ((Math.round(p.flick) % 4) + 4) % 4;
    const h = (2.6 + [0, 0.8, 0.3, -0.4][fl]!) * p.flame;
    const tx = bx + p.sway + [0, 0.6, -0.5, 0.3][fl]!;
    const ty = by - h;
    const fs = sdf.smooth(0.8, sdf.circle(bx, by - 0.4, 1.3 * Math.min(1.2, p.flame + 0.2)), sdf.capsule(bx, by - 0.4, tx, ty, 1, 0.15));
    cv.part(fs, (l) => (l.d < -1 ? X : l.d < -0.3 ? A3 : A2));
    if (p.flame > 0.4) cv.set(Math.round(bx), Math.round(by) - 1, X);
  }
  if (p.glint) {
    const [gx, gy] = sl(SHIELD.hw - 1, -SHIELD.hh + 1.5);
    const X0 = Math.round(gx);
    const Y0 = Math.round(gy);
    cv.set(X0, Y0, X).set(X0 - 1, Y0, X).set(X0 + 1, Y0, X).set(X0, Y0 - 1, X).set(X0, Y0 + 1, X).set(X0, Y0 - 2, X).set(X0 + 2, Y0, X);
  }
  return cv;
}

// ---- Clips. Times run 0–1 over each clip; the def's fps map them onto the brain's ticks.
const TAU = Math.PI * 2;
const poses = (keys: readonly Key<WardenPose>[], n: number): WardenPose[] => sample({ ...BASE }, keys, frames(n, true));

/** Breath: the chest rises, the shield sways a touch, both flames flicker. */
const idle: WardenPose[] = frames(6).map((t, i) => ({
  ...BASE,
  by: 0.5 - 0.5 * Math.cos(TAU * t),
  sy: 0.5 - 0.5 * Math.cos(TAU * t - 0.5),
  srot: 0.8 * Math.sin(TAU * t),
  arm: 2 * Math.sin(TAU * t),
  flick: i,
  sway: 0.3 * Math.sin(TAU * t),
  lamp: 1.4 + 0.3 * Math.sin(TAU * t * 2),
}));

/** The heavy step: each boot planted (stance 0.6), the body rising over the planted leg, the shield bobbing late. */
const STRIDE = 9.6;
const gait = (phase: number): [number, number] => {
  const q = ((phase % 1) + 1) % 1;
  if (q < 0.6) return [STRIDE / 2 - (STRIDE * q) / 0.6, 0];
  const u = (q - 0.6) / 0.4;
  return [-STRIDE / 2 + STRIDE * ease.inOut(u), 2.6 * Math.sin(Math.PI * u)];
};
const move: WardenPose[] = frames(8).map((t, i) => {
  const n = gait(t);
  const f = gait(t + 0.5);
  return {
    ...BASE,
    feet: [n[0], n[1], f[0], f[1]],
    by: 0.8 - 0.8 * Math.cos(2 * TAU * t + 0.6),
    lean: 2 + 0.8 * Math.sin(2 * TAU * t),
    sy: 1 - 1 * Math.cos(2 * TAU * t - 0.4),
    srot: 1.2 * Math.sin(TAU * t),
    arm: -10 * Math.sin(TAU * t),
    sway: -0.8,
    flick: i,
  };
});

/**
 * The windup (72 ticks; 8 frames at 12 fps, the last at tick 70): it draws the shield back and in against its chest,
 * sinks onto the back foot, the near boot sliding forward to brace; the candle flares; the glint on the last two.
 */
const windupKeys: Key<WardenPose>[] = [
  { at: 0, pose: { lean: 0, sx: 0, flame: 1.1, flick: 0 } },
  { at: 0.3, pose: { lean: -4, bx: -1, by: 0.6, sx: -3.5, sy: -1, srot: -5, feet: [1.5, 0, -1, 0], arm: -14, flame: 1.3, sway: -0.6, flick: 1, lamp: 1.8 }, ease: ease.inOut },
  { at: 0.7, pose: { lean: -7, bx: -2, by: 1.4, sx: -5.5, sy: -1.4, srot: -9, feet: [3, 0, -1.5, 0], arm: -24, flame: 1.6, sway: -1, flick: 2, lamp: 2.4 }, ease: ease.out },
  { at: 0.86, pose: { lean: -7.6, bx: -2.2, by: 1.6, sx: -6, srot: -10, flame: 1.7, flick: 3, lamp: 2.7, glint: true }, ease: ease.inOut },
  { at: 1, pose: { lean: -8, bx: -2.4, by: 1.8, sx: -6.2, srot: -10.5, flame: 1.75, flick: 1, lamp: 3 } },
];

/** The thrust (14 ticks; 3 at 24 fps, held): the shield driven out with a lunge off the back foot. */
const attackKeys: Key<WardenPose>[] = [
  { at: 0, pose: { lean: 4, bx: 1.6, by: 0.4, sx: 4.5, sy: 0, srot: 3, feet: [4, 0, 0, 0], arm: 18, flame: 1.2, sway: -1.6, flick: 2, lamp: 2.8 } },
  { at: 0.5, pose: { lean: 7, bx: 3, by: 1, sx: 7.5, sy: 0.4, srot: 6, feet: [5, 0, 1.5, 0], arm: 28, sway: -2, flick: 0, lamp: 2.6 }, ease: ease.outExpo },
  { at: 1, pose: { lean: 6.6, bx: 3, by: 1.2, sx: 7.2, sy: 0.6, srot: 5, arm: 30, sway: -1.6, flick: 3, lamp: 2.4 }, ease: ease.out },
];

/**
 * The follow-through (60 ticks; 6 at 12 fps, held): the shield carries on, swung wide and low (the open front), the
 * body settling back over its feet; then it draws the shield back up.
 */
const recoverKeys: Key<WardenPose>[] = [
  { at: 0, pose: { lean: 6, bx: 2.6, by: 1.4, sx: 7, sy: 2.5, srot: 16, feet: [5, 0, 1.5, 0], arm: 22, flame: 1, sway: -1, flick: 1, lamp: 2 } },
  { at: 0.3, pose: { lean: 3.5, bx: 1.6, by: 1.8, sx: 6, sy: 3.6, srot: 24, arm: 10, sway: 0.4, flick: 2, lamp: 1.6 }, ease: ease.out },
  { at: 0.65, pose: { lean: 1.5, bx: 0.6, by: 1.2, sx: 4, sy: 3, srot: 16, feet: [2.5, 0, 0.5, 0], arm: 2, sway: 0.6, flick: 3, lamp: 1.4 }, ease: ease.inOut },
  { at: 1, pose: { lean: 0.5, bx: 0, by: 0.4, sx: 1.5, sy: 1.5, srot: 6, feet: [1, 0, 0, 0], arm: 0, sway: 0, flick: 0, lamp: 1.4 }, ease: ease.inOut },
];

const hurtKeys: Key<WardenPose>[] = [
  { at: 0, pose: { lean: -7, bx: -2, by: 0.4, sx: -2.5, sy: -1, srot: -8, arm: -16, eye: 1, flame: 0.7, sway: 1.4, flick: 2, lamp: 1 } },
  { at: 1, pose: { lean: -5, bx: -1.6, by: 0.6, sx: -2, sy: -0.4, srot: -5, arm: -10, eye: 1, flame: 0.9, sway: 1, flick: 1, lamp: 1.2 }, ease: ease.out },
];

/** Death (40 ticks; 6 at 18 fps): it rocks back, the shield drops, it sinks to its knees, the flames gutter out. */
const death = poses(
  [
    { at: 0, pose: { lean: -8, bx: -2, sx: -1, sy: 1, srot: -6, eye: 1, flame: 0.8, sway: 1.6, flick: 2, lamp: 1, arm: -20 } },
    { at: 0.25, pose: { lean: -10, bx: -3, by: 2, sx: 2, sy: 2.5, srot: 14, eye: 0, flame: 0.5, sway: 1.8, flick: 1, lamp: 0.4, lit: false } },
    { at: 0.55, pose: { lean: -6, bx: -3.4, by: 5.5, sx: 4, sy: 3.5, srot: 40, flame: 0.25, flick: 3, feet: [1.5, 0, -1.5, 0] } },
    { at: 0.8, pose: { lean: 4, bx: -2.6, by: 8, sx: 6, sy: 2, srot: 70, flame: 0, feet: [2.5, 0, -2, 0], arm: 10 }, ease: ease.in },
    { at: 1, pose: { lean: 10, bx: -1.6, by: 9.5, sx: 6.5, sy: 0.5, srot: 80, flame: 0, arm: 20 } },
  ],
  6,
);

/** The shield's face at rest (px from the feet, facing right): the brain's flare point. */
export const SHIELD_FACE = { x: SHIELD.cx + DX - W / 2, y: SHIELD.cy - H } as const;

function set(lit: boolean): Record<string, WardenPose[]> {
  const off = (ps: WardenPose[]): WardenPose[] => (lit ? ps : ps.map((q) => ({ ...q, lit: false, lamp: 0 })));
  return {
    idle: off(idle),
    move: off(move),
    windup: off(poses(windupKeys, 8)),
    attack: off(poses(attackKeys, 3)),
    recover: off(poses(recoverKeys, 6)),
  };
}
const main = set(true);
const bare = set(false);
const hurt = poses(hurtKeys, 2);
export const wardenClips = { ...main, hurt, death } as const;

const rows = (ps: readonly WardenPose[]): string[][] => ps.map((q) => paint(q).rows());
const sheet: GridSheet = {
  id: 'clubs-candlewarden',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    idle: rows(main['idle']!),
    move: rows(main['move']!),
    windup: rows(main['windup']!),
    attack: rows(main['attack']!),
    recover: rows(main['recover']!),
    bareIdle: rows(bare['idle']!),
    bareMove: rows(bare['move']!),
    bareWindup: rows(bare['windup']!),
    bareAttack: rows(bare['attack']!),
    bareRecover: rows(bare['recover']!),
    hurt: rows(hurt),
    death: rows(death),
  },
};

export default sheet;
