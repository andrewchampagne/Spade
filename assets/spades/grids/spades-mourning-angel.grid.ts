/**
 * Mourning Angel (P3-SP-T12, ♠ sentinel L, 20×44 hurtbox; the user: "clean up the enemies so they look a little more
 * human, or monstrous archangel type"): a towering weathered pearl-stone archangel, facing right. A hooded stone robe
 * to the floor (deep vertical folds, weathering cracks), a blank weeping face bowed under the hood (two ink hollows,
 * violet ink tears running from them), two folded stone wings rising over its shoulders and hanging down its back
 * (their feathers ink-tipped; shut eyes on them), both hands on the grip of a great stone sword planted point-down in
 * the cloud before it (bronze guard and pommel). As it raises the sword the wings spread and their feathers open into
 * eyes (ink almonds, white, violet irises looking ahead); the tears run longer.
 *
 * 128×100 frames; the body's centre on the frame's centre column (64), the feet on the bottom row (the hitbox's bottom).
 * The room around is the raised sword (its tip near the top row), the spread wings and the cleave (the blade buried in
 * the cloud ≈ 43 px ahead). Painted from a pose (`MaPose`) with the animation kit (`assets/core/animkit.ts`): the skirt
 * stands; the torso, head, wings, arms and sword lean about the hips (`tilt`, re-drawn, never rotated pixels); the arms
 * by two-bone IK to the grip; the sword through the hands; then the outline (ink), the face, the wing eyes, the glint.
 * Clips (the def's fps fit the brain's ticks): `idle` 6 (a tear drips, the wings breathe), `move` 4 (the turn: wings
 * tucked, it shifts its weight), `windup` 12 (Judgement: it draws the sword up out of the cloud, then raises it high,
 * the wings spread and the eyes open; the glint on the blade's tip last), `attack` 6 (the cleave: two smeared frames,
 * the blade in the cloud, the settle), `stuck` 6 (bowed over the buried blade, tugging; the eyes half shut), `recover`
 * 8 (it wrenches the blade free and plants it again), `hurt` 3, `death` 8 (violet light runs through cracks, it
 * crumbles from the head down). 16 colours: `SPADES` ink ×2, shadow ×3, cloud ×4, pearl ×2, violet ×2, bronze ×2 +
 * the glint. Drawn new.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, polar, rad, ramp, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 128;
const H = 100;
/** The floor (the feet stand on row BOT − 1) and the body's centre column. */
const BOT = 100;
const CX = 64;
/** The lean's pivot: the hips. */
const HIP: Pt = [CX, BOT - 20];
const r = SPADES.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('ink', 0), c('ink', 2), c('shadow', 0), c('shadow', 1), c('shadow', 2), c('cloud', 1), c('cloud', 2), c('cloud', 3),
  c('cloud', 4), c('pearl', 1), c('pearl', 2), c('violet', 0), c('violet', 1), c('bronze', 0), c('bronze', 1), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const K2 = 2;
const S0 = 3;
const S1 = 4;
const S2 = 5;
const C1 = 6;
const C2 = 7;
const C3 = 8;
const WH = 9;
const P1 = 10;
const P2 = 11;
const V0 = 12;
const V1 = 13;
const B0 = 14;
const B1 = 15;
const GL = 16;

type Pt = [number, number];

export type MaPose = {
  /** Upper-body lean about the hips (degrees, + forward) and a bob (px, + down). */
  tilt: number;
  by: number;
  /** The near wing's leading edge (body degrees: 90 up, 180 back), its fan (0 folded … 1 spread); the far wing's offset. */
  wa: number;
  fan: number;
  fwa: number;
  /** The grip (rest-frame px, before the lean) and the sword's angle (body degrees: −90 point down, 90 up, 0 ahead). */
  hand: readonly number[];
  sa: number;
  /** The wings' eyes (0 shut … 0.5 half … 1 open … 1.5 wide), the tears (1 … 2 running), a drip (0–1 down the cheek). */
  eyes: number;
  tears: number;
  drip: number;
  glint: boolean;
  /** Nothing of the sword below the floor (planted or buried). */
  bury: boolean;
  /** The cleave's smear: the blade's angle it swept from (body degrees; NaN = none). */
  smear: number;
  /** Death: violet cracks (0–1), the crumble (0–1, from the head down). */
  crack: number;
  crumble: number;
};

export const REST: MaPose = {
  tilt: 2, by: 0, wa: 98, fan: 0, fwa: -10, hand: [CX + 11.5, BOT - 29], sa: -90, eyes: 0, tears: 1, drip: 0, glint: false, bury: true,
  smear: NaN, crack: 0, crumble: 0,
};

// ---- The body (rest-frame px).
const NEAR_SH: Pt = [CX + 1.5, BOT - 35];
const FAR_SH: Pt = [CX - 2, BOT - 35.5];
const ARM = [8.5, 8.5] as const;
const ROOT = { near: [CX - 3.5, BOT - 34] as Pt, far: [CX - 1, BOT - 35.5] as Pt };
const WING = { len: 21, far: 0.84, curl: 16, n: 9 } as const;
/** The sword: the guard ahead of the grip, the blade beyond it, the pommel behind (px). */
const SWORD = { guard: 3, blade: 36, pommel: 5.5, half: 2.4 } as const;

function frameOf(p: MaPose) {
  const a = rad(p.tilt);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const oy = Math.round(p.by);
  /** Rest frame → frame (the upper body). */
  const to = (x: number, y: number): Pt => {
    const dx = x - HIP[0];
    const dy = y - HIP[1];
    return [HIP[0] + dx * ca - dy * sa, HIP[1] + oy + dx * sa + dy * ca];
  };
  const from = (x: number, y: number): Pt => {
    const dx = x - HIP[0];
    const dy = y - HIP[1] - oy;
    return [HIP[0] + dx * ca + dy * sa, HIP[1] - dx * sa + dy * ca];
  };
  const inBody = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    return s(u, v);
  };
  const ang = (deg: number): number => deg - p.tilt;
  return { to, inBody, ang };
}

/** The elbows bend forward, but back once the hands rise over the head (so the bowed face shows under the arms). */
const bendOf = (shoulderY: number, handY: number): 1 | -1 => (handY < shoulderY - 6 ? -1 : 1);

/** The grip (frame px), the sword's ends and its frame angle. */
export function swordOf(p: MaPose): { hand: Pt; guard: Pt; tip: Pt; pommel: Pt; a: number } {
  const f = frameOf(p);
  const [sx, sy] = f.to(NEAR_SH[0], NEAR_SH[1]);
  const [tx, ty] = f.to(p.hand[0]!, p.hand[1]!);
  const k = ik(sx, sy, tx, ty, ARM[0], ARM[1], 1);
  const a = f.ang(p.sa);
  return {
    hand: [k.ex, k.ey], guard: polar(k.ex, k.ey, a, SWORD.guard), tip: polar(k.ex, k.ey, a, SWORD.guard + SWORD.blade),
    pommel: polar(k.ex, k.ey, a + 180, SWORD.pommel), a,
  };
}

/** A point along a wing's curled leading edge (t 0 root … 1 wrist), frame px; and the edge's angle there. */
function edge(root: Pt, ang: number, len: number, t: number): { x: number; y: number; a: number } {
  const n = 8;
  let x = root[0];
  let y = root[1];
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) / n) * t;
    const a = rad(ang + WING.curl * s);
    x += (Math.cos(a) * len * t) / n;
    y -= (Math.sin(a) * len * t) / n;
  }
  return { x, y, a: ang + WING.curl * t };
}

/** A feather of a wing: from its root on the leading edge, its angle and length. */
function feather(root: Pt, ang: number, len: number, fan: number, k: number): { x: number; y: number; phi: number; fl: number } {
  const e = edge(root, ang, len, 0.22 + 0.78 * k);
  // Folded, the feathers hang down the back (the outer ones longest); spread, they fan back from the edge.
  const folded = 262 - 8 * k;
  const spread = e.a + 22 + 98 * (1 - k);
  const fl = (12 + 26 * k) * (1 - fan) + (len * 0.72 + 12 * k) * fan;
  return { x: e.x, y: e.y, phi: folded + (spread - folded) * fan, fl };
}

/** One stone wing: feathers hung from the leading edge (the outer first), then the coverts. `far`: in shadow. */
function wing(cv: Canvas, root: Pt, ang: number, len: number, fan: number, far: boolean): void {
  const n = WING.n;
  for (let i = n - 1; i >= 0; i--) {
    const k = i / (n - 1);
    const f = feather(root, ang, len, fan, k);
    const [ex, ey] = polar(f.x, f.y, f.phi, f.fl);
    const dx = ex - f.x;
    const dy = ey - f.y;
    const l2 = dx * dx + dy * dy || 1;
    const shade = (l: Lit): number => {
      const u = ((l.x + 0.5 - f.x) * dx + (l.y + 0.5 - f.y) * dy) / l2;
      if (u > 0.8) return far ? K2 : S0;
      if (far) return l.light > 0.6 ? S2 : S1;
      return l.light > 0.7 ? C2 : l.light > 0.45 ? C1 : l.light > 0.25 ? S2 : S1;
    };
    cv.part(sdf.capsule(f.x, f.y, ex, ey, 3, 1.4), shade, { depth: 2.2, contour: far ? K2 : S0 });
  }
  const m = edge(root, ang, len, 0.55);
  const w = edge(root, ang, len, 1);
  const cov = sdf.smooth(1.2, sdf.capsule(root[0], root[1], m.x, m.y, 3.2, 2.4), sdf.capsule(m.x, m.y, w.x, w.y, 2.4, 1.3));
  cv.part(cov, far ? ramp([S1, S2], { cuts: [0.55] }) : ramp([S1, S2, C1, C2], { cuts: [0.3, 0.5, 0.72], rim: P2 }), { depth: 2.5, contour: far ? K2 : S0 });
}

/** A cheap hash in [0, 1) (cracks, the crumble). */
const h01 = (a: number, b: number): number => {
  let x = (a * 374761393 + b * 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

/** An eye on a feather (on stone pixels only): shut (a lid), half (a violet slit), open, wide. */
function eye(cv: Canvas, x: number, y: number, open: number): void {
  const stone = (v: number): boolean => [S0, S1, S2, C1, C2, P2, K2].includes(v);
  if (!stone(cv.get(x, y)) || !stone(cv.get(x + 1, y))) return;
  const art = open < 0.3 ? ['OO'] : open < 0.75 ? ['.OO.', 'OVVO', '.OO.'] : open < 1.25 ? ['.OO.', 'OWVO', '.OO.'] : ['.OO.', 'OWVO', 'OWWO', '.OO.'];
  cv.stamp(open < 0.3 ? x : x - 1, open < 0.3 ? y : y - 1, art.join('\n'), { O, W: WH, V: V1 });
}

/** Paints one Mourning Angel frame. */
function paint(p: MaPose): string[] {
  const cv = new Canvas(W, H);
  const f = frameOf(p);
  const T = (q: readonly number[]): Pt => f.to(q[0]!, q[1]!);
  const sw = swordOf(p);
  const stoneRamp = ramp([S1, S2, C1, C2], { cuts: [0.28, 0.5, 0.74], rim: P2 });
  // The far wing (in shadow), behind everything; then the far arm.
  wing(cv, T(ROOT.far), f.ang(p.wa + p.fwa), WING.len * WING.far, p.fan, true);
  {
    const [sx, sy] = T(FAR_SH);
    const k = ik(sx, sy, sw.hand[0] - 1, sw.hand[1] + 1.5, ARM[0], ARM[1], bendOf(sy, sw.hand[1]));
    cv.part(sdf.capsule(sx, sy, k.jx, k.jy, 2, 1.7), ramp([S0, S1], { cuts: [0.5] }), { depth: 1.5 });
    cv.part(sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.7, 1.5), ramp([S0, S1], { cuts: [0.5] }), { depth: 1.5 });
  }
  // The near wing, behind the body.
  wing(cv, T(ROOT.near), f.ang(p.wa), WING.len, p.fan, false);
  // The robe: the skirt stands to the floor; the torso leans with the hips.
  const [wlx, wly] = T([CX - 6.2, BOT - 21]);
  const [wrx, wry] = T([CX + 6, BOT - 21]);
  const skirt = sdf.poly([[wlx, wly], [wrx, wry], [CX + 8.6, BOT - 6], [CX + 9.6, BOT], [CX - 10, BOT], [CX - 9, BOT - 7]]);
  const torso = f.inBody(sdf.smooth(2, sdf.poly([[CX - 6.4, BOT - 34], [CX + 5.6, BOT - 34], [CX + 6.4, BOT - 19], [CX - 6.4, BOT - 19]]), sdf.ellipse(CX - 0.2, BOT - 34, 7.2, 3.4)));
  cv.part(sdf.smooth(1.5, skirt, torso), ramp([S1, S2, C1, C2], { cuts: [0.24, 0.46, 0.7], rim: P2 }), { depth: 5, contour: S0 });
  // The skirt's folds: deep vertical grooves from the waist to the hem; a few weathering cracks.
  for (const [x0, x1, top] of [[-4.5, -6.5, 20], [-0.8, -1.6, 17], [2.6, 3.8, 18], [5.6, 7.2, 13]] as const)
    cv.line(CX + x0, BOT - top, CX + x1, BOT - 1, (t) => (cv.get(Math.round(CX + x0 + (x1 - x0) * t), Math.round(BOT - top + (top - 1) * t)) ? S1 : 0));
  for (const [x0, y0, x1, y1] of [[-3, 9, -1, 5], [-1, 5, -2, 2], [4, 30, 2, 27], [-5, 27, -3, 24]] as const) {
    const [ax, ay] = y0 > 20 ? T([CX + x0, BOT - y0]) : [CX + x0, BOT - y0];
    const [bx, by] = y1 > 20 ? T([CX + x1, BOT - y1]) : [CX + x1, BOT - y1];
    cv.line(ax, ay, bx, by, (t) => (cv.get(Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t)) ? K2 : 0));
  }
  // The hood and the bowed face.
  cv.part(f.inBody(sdf.smooth(1.2, sdf.ellipse(CX - 0.4, BOT - 41, 5.2, 5.9), sdf.ellipse(CX - 2.4, BOT - 36.6, 4.4, 2.6))), ramp([S1, S2, C1, C2], { cuts: [0.25, 0.48, 0.72], rim: C3 }), { depth: 3, contour: S0 });
  cv.part(f.inBody(sdf.ellipse(CX + 2.8, BOT - 40, 2.8, 3.9, 0.25)), ramp([C1, C2, C3], { cuts: [0.35, 0.65], rim: WH }), { depth: 2, contour: S1 });
  // The sword (guard and pommel bronze, the blade weathered stone with a dark fuller), then the near arm over it.
  {
    const a = sw.a;
    let blade: Sdf = sdf.smooth(0.6,
      sdf.capsule(sw.guard[0], sw.guard[1], ...polar(sw.guard[0], sw.guard[1], a, SWORD.blade - 5), SWORD.half, SWORD.half - 0.5),
      sdf.poly([polar(...polar(sw.guard[0], sw.guard[1], a, SWORD.blade - 6), a + 90, SWORD.half - 0.4), sw.tip, polar(...polar(sw.guard[0], sw.guard[1], a, SWORD.blade - 6), a - 90, SWORD.half - 0.4)] as Pt[]));
    let grip: Sdf = sdf.capsule(sw.pommel[0], sw.pommel[1], sw.guard[0], sw.guard[1], 1.1);
    if (p.bury) {
      blade = sdf.above(blade, BOT);
      grip = sdf.above(grip, BOT);
    }
    cv.part(grip, ramp([B0, B1], { cuts: [0.55] }), { depth: 1 });
    cv.part(blade, ramp([S2, C1, C2, C3], { cuts: [0.3, 0.52, 0.76] }), { depth: 2, contour: S1 });
    // The fuller: a dark groove down the blade's middle.
    const [f0x, f0y] = polar(sw.guard[0], sw.guard[1], a, 2);
    const [f1x, f1y] = polar(sw.guard[0], sw.guard[1], a, SWORD.blade - 9);
    cv.line(f0x, f0y, f1x, f1y, (t) => {
      const y = f0y + (f1y - f0y) * t;
      return y < BOT - 0.5 || !p.bury ? S1 : 0;
    });
    const [g0x, g0y] = polar(sw.guard[0], sw.guard[1], a + 90, 4.2);
    const [g1x, g1y] = polar(sw.guard[0], sw.guard[1], a - 90, 4.2);
    cv.part(sdf.capsule(g0x, g0y, g1x, g1y, 1.2), ramp([B0, B1, P1], { cuts: [0.45, 0.78] }), { depth: 1, contour: O });
    cv.part(sdf.circle(sw.pommel[0], sw.pommel[1], 1.8), ramp([B0, B1, P1], { cuts: [0.45, 0.78] }), { depth: 1.2, contour: O });
  }
  {
    const [sx, sy] = T(NEAR_SH);
    const k = ik(sx, sy, sw.hand[0], sw.hand[1], ARM[0], ARM[1], bendOf(sy, sw.hand[1]));
    cv.part(sdf.capsule(sx, sy, k.jx, k.jy, 2.4, 2), stoneRamp, { depth: 2, contour: S0 });
    cv.part(sdf.capsule(k.jx, k.jy, k.ex, k.ey, 2, 1.6), stoneRamp, { depth: 1.8, contour: S0 });
    cv.part(sdf.ellipse(k.ex + 0.2, k.ey, 1.9, 1.7), ramp([C1, C2, C3], { cuts: [0.4, 0.7] }), { depth: 1.2, contour: S0 });
  }
  // The cleave's smear: a pale band swept behind the blade's outer half.
  if (!Number.isNaN(p.smear)) {
    const a0 = f.ang(p.smear);
    const a1 = sw.a;
    const [hx, hy] = sw.hand;
    const R = SWORD.guard + SWORD.blade - 0.5;
    for (let rr = R - 10; rr <= R; rr += 0.5)
      for (let t = 0; t <= 1; t += 0.02) {
        // A crescent: thin where the swing began, thick behind the blade.
        if (rr < R - 1.5 - 8 * t * t) continue;
        const [x, y] = polar(hx, hy, a0 + (a1 - a0) * t, rr);
        const X = Math.round(x - 0.5);
        const Y = Math.round(y - 0.5);
        if (Y >= BOT || cv.get(X, Y) !== 0) continue;
        cv.set(X, Y, rr > R - 2 ? WH : C3);
      }
  }
  // Death: violet light runs through cracks, then it crumbles away from the head down.
  if (p.crack > 0) {
    const n = Math.round(p.crack * 7);
    for (let i = 0; i < n; i++) {
      const [x0, y0] = T([CX - 5 + h01(i, 1) * 11, BOT - 42 + h01(i, 2) * 24]);
      const ca = h01(i, 3) * 360;
      const [x1, y1] = polar(x0, y0, ca, 3 + h01(i, 4) * 4);
      const [x2, y2] = polar(x1, y1, ca + 40 - h01(i, 5) * 80, 2 + h01(i, 6) * 3);
      cv.line(x0, y0, x1, y1, (t) => (cv.get(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t)) ? V1 : 0));
      cv.line(x1, y1, x2, y2, (t) => (cv.get(Math.round(x1 + (x2 - x1) * t), Math.round(y1 + (y2 - y1) * t)) ? V0 : 0));
    }
  }
  const chunks: [number, number, number][] = [];
  if (p.crumble > 0)
    for (let y = 0; y < H; y += 2)
      for (let x = 0; x < W; x += 2) {
        const v = h01(x >> 1, y >> 1) * 0.45 + ((y - (BOT - 70)) / 70) * 0.55;
        if (v < p.crumble * 1.1) {
          const col = cv.get(x, y);
          if (col && h01(x, y + 7) < 0.18) chunks.push([x, y, col]);
          for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) cv.set(x + dx!, y + dy!, 0);
        }
      }
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The face: two ink hollows, the violet tears (longer while it raises the sword), a drip running down.
  if (p.crumble < 0.25) {
    for (const ex of [CX + 1.6, CX + 4]) {
      const [x, y] = T([ex, BOT - 40.4]);
      const X = Math.round(x - 0.5);
      const Y = Math.round(y - 0.5);
      if (!cv.get(X, Y)) continue;
      cv.set(X, Y, O);
      const len = p.tears >= 1.5 ? 4 : 2;
      for (let j = 1; j <= len; j++) if ([C1, C2, C3, WH, S1].includes(cv.get(X, Y + j))) cv.set(X, Y + j, j === len ? V0 : V1);
      if (p.drip > 0 && ex > CX + 2) {
        const dy = Math.round(len + 1 + p.drip * 4);
        if ([C1, C2, C3, WH, S1, S2].includes(cv.get(X, Y + dy))) cv.set(X, Y + dy, V1);
      }
    }
  }
  // The eyes in the wings: on the near wing's feathers, one on the far wing.
  if (p.crumble < 0.3) {
    const nearRoot = T(ROOT.near);
    for (const [k, u] of [[0.33, 0.42], [0.66, 0.4], [1, 0.36]] as const) {
      const fe = feather(nearRoot, f.ang(p.wa), WING.len, p.fan, k);
      const [x, y] = polar(fe.x, fe.y, fe.phi, fe.fl * u);
      eye(cv, Math.round(x - 1), Math.round(y - 0.5), p.eyes);
    }
    const fe = feather(T(ROOT.far), f.ang(p.wa + p.fwa), WING.len * WING.far, p.fan, 1);
    const [x, y] = polar(fe.x, fe.y, fe.phi, fe.fl * 0.3);
    eye(cv, Math.round(x - 1), Math.round(y - 0.5), p.eyes);
  }
  // Falling stone (the crumble): the chunks that broke away, dropping.
  for (const [x, y, col] of chunks) {
    const fy = Math.min(BOT - 2, y + Math.round(p.crumble * p.crumble * 26 + h01(x, y) * 6));
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) cv.set(x + dx!, fy + dy!, dy === 1 ? S0 : col === O ? S1 : col);
  }
  if (p.glint) {
    const [gx, gy] = sw.tip;
    const X = Math.round(gx - 0.5);
    const Y = Math.round(gy - 0.5);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) cv.set(X + dx!, Y + dy!, GL);
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (cv.get(X + dx!, Y + dy!) === 0) cv.set(X + dx!, Y + dy!, WH);
  }
  return cv.rows();
}

type Clip = string[][];
const TAU = Math.PI * 2;

/** The Judgement's raised pose: the sword high over its head, the wings spread, the eyes open. */
export const RAISED: Partial<MaPose> = { tilt: -7, by: -1, wa: 118, fan: 1, fwa: -30, hand: [CX + 2, BOT - 51], sa: 99, eyes: 1.5, tears: 2 };
/** The blade in the cloud: bowed over it, the wings drooped. */
export const STUCK: Partial<MaPose> = { tilt: 18, by: 1, wa: 150, fan: 0.35, fwa: -24, hand: [CX + 9.5, BOT - 24.5], sa: -14, eyes: 0.5, tears: 1.6, bury: true };

function clips(): Record<string, Clip> {
  const idle = frames(6).map((t) => paint({ ...REST, wa: 98 + 1.5 * Math.sin(TAU * t), drip: t }));
  const move = frames(4).map((t) => paint({ ...REST, tilt: 2 + 2 * Math.sin(TAU * t), by: t > 0.2 && t < 0.8 ? 1 : 0, wa: 94, fwa: -6, hand: [CX + 11, BOT - 29.5] }));

  // Judgement: it draws the sword up out of the cloud, then raises it high; the wings spread, the eyes open.
  const WIND: Key<MaPose>[] = [
    { at: 0, pose: { ...REST } },
    { at: 0.24, pose: { tilt: 5, by: 1, wa: 92, fan: 0, hand: [CX + 11, BOT - 35], sa: -82, eyes: 0.5, bury: false }, ease: ease.inOut },
    { at: 0.62, pose: { ...RAISED, wa: 112, fan: 0.9, eyes: 1 }, ease: ease.outBack },
    { at: 0.9, pose: { ...RAISED }, ease: ease.inOut },
    { at: 1, pose: { ...RAISED, wa: 121 }, ease: ease.out },
  ];
  const windT = frames(12, true);
  const windup = sample(REST, WIND, windT).map((q, i) => paint({ ...q, bury: i < 2, glint: i === windT.length - 1 }));

  // The cleave: two smeared frames, the blade in the cloud, then it settles into the stuck pose.
  const raised = { ...REST, ...RAISED, bury: false } as MaPose;
  const stuck = { ...REST, ...STUCK } as MaPose;
  const attack = [
    paint({ ...raised, tilt: 2, wa: 128, hand: [CX + 9, BOT - 46], sa: 52, smear: 99, eyes: 1.5 }),
    paint({ ...raised, tilt: 12, wa: 140, fan: 0.8, hand: [CX + 12, BOT - 34], sa: 2, smear: 52, eyes: 1.5 }),
    paint({ ...stuck, tilt: 21, by: 2, wa: 146, fan: 0.6, sa: -16, smear: 2, eyes: 1, tears: 2 }),
    paint({ ...stuck, tilt: 20, by: 2, wa: 150, fan: 0.5, sa: -15, eyes: 1, tears: 2 }),
    paint({ ...stuck, tilt: 19, by: 1, wa: 151, fan: 0.4, eyes: 0.5 }),
    paint({ ...stuck }),
  ];
  const stuckClip = frames(6).map((t) => {
    const pull = 0.5 - 0.5 * Math.cos(TAU * t);
    return paint({ ...stuck, tilt: 18 - 2 * pull, hand: [CX + 9.5 - 0.8 * pull, BOT - 24.5 - 0.6 * pull], wa: 150 - 4 * pull, eyes: pull > 0.6 ? 0.5 : 0.2 });
  });

  // The recovery: it wrenches the blade free with a heave of its wings and plants it again before it.
  const REC: Key<MaPose>[] = [
    { at: 0, pose: { ...STUCK } },
    { at: 0.3, pose: { tilt: 4, by: -1, wa: 112, fan: 0.6, hand: [CX + 10, BOT - 34], sa: -50, eyes: 0.5, bury: false }, ease: ease.out },
    { at: 0.62, pose: { tilt: 0, by: 0, wa: 100, fan: 0.1, hand: [CX + 8, BOT - 33], sa: -86, eyes: 0, bury: false }, ease: ease.inOut },
    { at: 1, pose: { ...REST }, ease: ease.in },
  ];
  const recover = sample(REST, REC, frames(8, true)).map((q, i) => paint({ ...q, bury: i === 0 || i >= 6 }));

  const hurt = [
    paint({ ...REST, tilt: -4, wa: 104, fan: 0.15, eyes: 0.5 }),
    paint({ ...REST, tilt: -2, wa: 101, fan: 0.05 }),
    paint({ ...REST, tilt: 1 }),
  ];

  // Death: it arches back, violet light runs through cracks, then it crumbles from the head down.
  const DIE: Key<MaPose>[] = [
    { at: 0, pose: { ...REST, tilt: -6, wa: 110, fan: 0.4, eyes: 1, tears: 2, crack: 0.4 } },
    { at: 0.3, pose: { tilt: -8, crack: 1, eyes: 1.5 }, ease: ease.out },
    { at: 0.55, pose: { crumble: 0.35 }, ease: ease.inOut },
    { at: 0.8, pose: { crumble: 0.7 }, ease: ease.in },
    { at: 1, pose: { crumble: 1 }, ease: ease.in },
  ];
  const death = sample(REST, DIE, frames(8, true)).map(paint);

  return { idle, move, windup, attack, stuck: stuckClip, recover, hurt, death };
}

const sheet: GridSheet = { id: 'spades-mourning-angel', palette, frameW: W, frameH: H, clips: clips() };

export default sheet;
