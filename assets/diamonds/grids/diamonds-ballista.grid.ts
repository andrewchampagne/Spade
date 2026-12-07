/**
 * Ballista (DESIGN_BIBLE §13.4, M 32×24; the variant table in progress/P3-DIAMONDS.md; P3-DI-T28 re-drawn on the
 * animation kit with its crewman, the user: "change the knights so theyre more human"): a siege crossbow on a
 * two-wheeled carriage, worked by a crewman in a quilted gambeson who stands at its rear at the windlass (a bare face:
 * rose-gold skin, an eye, a nose). 64×44 frames, facing right, the wheels and his soles on the bottom row, the body's
 * centre on the frame's centre column (32): the engine fills the hurtbox (columns 16–47, the bottom 24 rows), the man
 * stands at its rear (columns 8–22). The lower rack's bolt rides 12 px over the feet (row 31), the repeater's upper
 * rack 28 px (row 15), the bolt's head at the mouth (column 48): the brain's `BALLISTA`.
 *
 * Each frame is painted from a pose (`BPose`) in three layers, each with its own 1-px ink outline (so the man reads
 * apart from the engine he works): behind, the crewman (two-bone legs and the far arm, the gambeson, the head); then the
 * engine (wheels, bed, stock, windlass, bow; the repeater's twin rack on its posts; strings, rope, bolts and streaks on
 * top); in front, his near arm and the crank's handle in his hands. Variants (one sheet, camelCase clips):
 *   - `ballista` (base clips): an oak frame bound in iron; the crewman bare-headed (dark hair, stubble), an ochre
 *     gambeson, a crimson hood down on his shoulders; a crimson-vaned oak bolt.
 *   - `repeater` (`…Repeater` clips): the frame in black iron with bright bands and a twin rack (a second stock and bow
 *     on two posts above the first); the crewman under a steel kettle hat, dark-bearded; iron bolts, which drop in from
 *     the rack's hopper as he cranks.
 * Clips per variant, fitted to the brain's stages (120 Hz ticks; the def's fps): idle 6 (breath, hands on the crank),
 * move 6 (= idle: it only swivels), windup 9 (seven quarter turns of the crank draw the string back, the claw catches
 * and the bolt drops into the groove, then he crouches to sight along the stock, hand on the trigger: the #fff4c8
 * glint on the bolt's tip on the last frame, from tick 113 of 120 / 138 of 144), attack (the loose: the string snaps
 * forward, a streak from the mouth, the engine kicks back a pixel and he is jolted back; the ballista's 3 frames over
 * its 10 live ticks, the repeater's 4 over 40: the upper rack, his hand back on the lever, the lower at tick 30),
 * recover 6 (the punish: he rights himself and comes back to the crank, the bow quivering), hurt 1, death 6 (the bow
 * snaps; the ballista's man is thrown back on the ground, the repeater's upper rack collapses and its man slumps over
 * the windlass; the wreck crumbles). 16 colours: `DIAMONDS` bark ×4, steel ×5, herald gold ×2, crimson ×2, rose-gold
 * (the skin) + the universal ink and glint. Drawn new.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, polar, rad, ramp, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';
import { Pix } from '../foekit.ts';
import { BALLISTA_BOLT, REPEATER_BOLT } from '../projkit.ts';

const W = 64;
const H = 44;
const G = 44;
const r = DIAMONDS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('bark', 0), c('bark', 1), c('bark', 2), c('bark', 3), c('steel', 0),
  c('steel', 1), c('steel', 2), c('steel', 3), c('steel', 4), c('heraldGold', 0), c('heraldGold', 1), c('foliage', 2),
  c('foliage', 1), c('roseGold', 0), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const B0 = 2;
const B1 = 3;
const B2 = 4;
const B3 = 5;
const S0 = 6;
const S1 = 7;
const S2 = 8;
const S3 = 9;
const S4 = 10;
const G0 = 11;
const G1 = 12;
const CR = 13;
const CD = 14;
const SK = 15;
const GL = 16;

/** The engine's materials: oak bound in iron, or black iron with bright bands. */
interface Mat {
  readonly deep: number;
  readonly dark: number;
  readonly mid: number;
  readonly lit: number;
  readonly band: number;
  readonly bandLit: number;
}
const OAK: Mat = { deep: B0, dark: B1, mid: B2, lit: B3, band: S1, bandLit: S2 };
const IRON: Mat = { deep: O, dark: S0, mid: S1, lit: S2, band: S2, bandLit: S3 };

/** A rack: the bolt's row (the stock lies under it), the stock's span, the bow's grip column and arm lengths, the claw when drawn. */
interface RackGeo {
  readonly y: number;
  readonly x0: number;
  readonly x1: number;
  readonly grip: number;
  readonly up: number;
  readonly down: number;
  readonly claw: number;
}
const LOW: RackGeo = { y: G - 13, x0: 18, x1: 42, grip: 42, up: 12, down: 10, claw: 31 };
/** The repeater's lower bow is shorter above, under the upper rack. */
const LOW_TWIN: RackGeo = { ...LOW, up: 8 };
const HIGH: RackGeo = { y: G - 29, x0: 25, x1: 42, grip: 42, up: 6, down: 6, claw: 33 };
/** The bolt's head (the mouth: the body's centre + 16). */
const MOUTH = 48;
/** The windlass: its axle and the crank's throw (px). */
const AXLE = [20.5, 28.5] as const;
const THROW = 3.6;

/** The crank's handle at `deg` (0 forward, 90 up). */
export const handle = (deg: number, kick = 0): [number, number] => {
  const [x, y] = polar(AXLE[0], AXLE[1], deg, THROW);
  return [x + kick, y];
};

export type BPose = {
  /** The crewman: whole-body offset (px), the lean about the hips (degrees, + forward), the hips' drop (px). */
  bx: number;
  by: number;
  lean: number;
  crouch: number;
  /** The head's offset over the shoulders (px). */
  head: readonly number[];
  /** Near and far foot: [dx from rest, lift] (px). */
  nf: readonly number[];
  ff: readonly number[];
  /** The near and far hands' targets (frame px; body px when `bodyHands`). */
  nh: readonly number[];
  fh: readonly number[];
  bodyHands: boolean;
  /** The engine: the crank's angle (degrees), the strings' draw (0 slack → 1 drawn), the bows' flex (px). */
  crank: number;
  low: number;
  high: number;
  flexLow: number;
  flexHigh: number;
  /** Bolts in the grooves, a streak off the mouth (the loose), the glint on the first bolt's tip. */
  boltLow: boolean;
  boltHigh: boolean;
  streakLow: boolean;
  streakHigh: boolean;
  glint: boolean;
  /** The engine's recoil (px back); the lower bow snapped; the upper rack's drop (px; death); the wreck's crumble (1 = whole). */
  kick: number;
  broken: boolean;
  drop: number;
  keep: number;
};

const REST_CRANK = -60;
const BASE: BPose = {
  bx: 0, by: 0, lean: 14, crouch: 0.6, head: [0, 0], nf: [0, 0], ff: [0, 0], nh: [0, 0], fh: [0, 0], bodyHands: false,
  crank: REST_CRANK, low: 0, high: 0, flexLow: 3, flexHigh: 2, boltLow: false, boltHigh: false, streakLow: false,
  streakHigh: false, glint: false, kick: 0, broken: false, drop: 0, keep: 1,
};

// ---- The crewman's frame (frame px before the pose).
const HIP = [12.4, 30.4] as const;
const HIPS = { near: [13.6, 30.6], far: [11.3, 30.4] } as const;
const FEET = { near: 15.8, far: 9.6 } as const;
const LEG = [7.1, 7.1] as const;
const ARM = [5.4, 5.4] as const;
const SHOULDER = { near: [13.6, 20.6], far: [11.8, 20.4] } as const;
/** The face's centre (body px). */
const FACE = { cx: 15.0, cy: 15.6 };

/** The gambeson: undyed linen (the ballista's man, against the oak) or ochre (the repeater's, against the iron): shade, lit, rim, the quilting's line on each. */
interface Coat {
  readonly shade: number;
  readonly lit: number;
  readonly rim: number;
  readonly deep: number;
}
const LINEN: Coat = { shade: S2, lit: S3, rim: S4, deep: S1 };
const OCHRE: Coat = { shade: B3, lit: G0, rim: G1, deep: B2 };
const coatOf = (twin: boolean): Coat => (twin ? OCHRE : LINEN);
const quiltNear = (k: Coat) => ramp([k.shade, k.lit], { rim: k.rim, cuts: [0.36] });
const quiltFar = (k: Coat) => ramp([k.deep, k.shade], { cuts: [0.6] });
const hoseNear = ramp([B1, B2], { cuts: [0.58] });
const hoseFar = ramp([B0, B1], { cuts: [0.7] });
const hatShade = ramp([S1, S2, S3, S4], { rim: S4, cuts: [0.3, 0.56, 0.84] });

function body(p: BPose) {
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

/** The crewman behind the engine (his near arm goes in front of it: `nearArm`). */
function crewman(p: BPose, twin: boolean): Canvas {
  const cv = new Canvas(W, H);
  const coat = coatOf(twin);
  const { to, from, inBody } = body(p);
  const hand = (h: readonly number[]): [number, number] => (p.bodyHands ? to(h[0]!, h[1]!) : [h[0]!, h[1]!]);
  const leg = (hip: readonly [number, number], foot: number, f: readonly number[], shade: (l: Lit) => number, boot: number): void => {
    const [hx, hy] = to(hip[0], hip[1]);
    const ax = foot + (f[0] ?? 0) + p.bx * 0.5;
    const ay = G - 1.5 - (f[1] ?? 0);
    const k = ik(hx, hy, ax, ay, LEG[0], LEG[1], -1);
    cv.part(sdf.smooth(1, sdf.capsule(hx, hy, k.jx, k.jy, 2.1, 1.7), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.7, 1.3)), shade, { depth: 2 });
    cv.part(sdf.capsule(k.ex - 0.8, k.ey + 0.4, k.ex + 2.4, k.ey + 0.8 - (f[1] ?? 0) * 0.15, 1.3, 0.9), ramp([boot, boot === B1 ? B2 : B1], { cuts: [0.7] }), { depth: 1.2 });
  };
  // ---- Behind: the far leg and the far arm (to the crank, or flung).
  leg(HIPS.far, FEET.far, p.ff, hoseFar, B0);
  {
    const [sx, sy] = to(SHOULDER.far[0], SHOULDER.far[1]);
    const [hx, hy] = hand(p.fh);
    const k = ik(sx, sy, hx, hy, ARM[0], ARM[1], 1);
    cv.part(sdf.smooth(0.9, sdf.capsule(sx, sy, k.jx, k.jy, 1.9, 1.6), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.6, 1.3)), quiltFar(coat), { depth: 1.8 });
    cv.part(sdf.circle(k.ex, k.ey, 1.3), ramp([B3, SK], { cuts: [0.5] }), { depth: 1 });
  }
  leg(HIPS.near, FEET.near, p.nf, hoseNear, B1);
  // ---- The gambeson: a padded coat to the thighs, quilted in rows, a belt.
  const gamb = sdf.smooth(1.4, sdf.box(13, 24.4, 3.9, 4.6, 0, 2.2), sdf.poly([[8.6, 27], [17.4, 27], [18.2, 33.2], [7.8, 33.2]]));
  cv.part(inBody(gamb), quiltNear(coat), { depth: 3.4 });
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = cv.get(x, y);
      if (v !== coat.lit && v !== coat.shade && v !== coat.rim) continue;
      const [u, w] = from(x + 0.5, y + 0.5);
      if (w < 19 || u < 7.4 || u > 18.9) continue;
      if (w > 28.2 && w < 29.6) cv.set(x, y, u > 14.8 && u < 16.4 ? G1 : B1);
      else if (Math.floor(w) % 3 === 0 && w < 28 && v !== coat.rim) cv.set(x, y, v === coat.lit ? coat.shade : coat.deep);
      else if (w > 30.4 && Math.floor(u) === 13) cv.set(x, y, v === coat.lit ? coat.shade : coat.deep);
    }
  // The neck; the ballista man's crimson hood, down on his shoulders.
  cv.part(inBody(sdf.capsule(14, 19.6, 14.6, 17.2, 1.5, 1.4)), ramp([B3, SK], { cuts: [0.55] }), { depth: 1.2 });
  if (!twin)
    cv.part(inBody(sdf.ellipse(12.6, 19.6, 3.3, 1.5, -0.12)), (l: Lit) => (l.light > 0.5 ? CR : CD), { depth: 1.6, contour: CD });
  // ---- The head: the face (a nose, the jaw), the hair or the kettle hat; the beard.
  const hx = p.head[0] ?? 0;
  const hy = p.head[1] ?? 0;
  const fx = FACE.cx + hx;
  const fy = FACE.cy + hy;
  const face = sdf.smooth(0.6, sdf.ellipse(fx, fy, 2.5, 2.8), sdf.capsule(fx + 2.1, fy - 0.2, fx + 3.1, fy + 0.4, 0.6, 0.5));
  cv.part(inBody(face), (l: Lit) => {
    const [u, v] = from(l.x + 0.5, l.y + 0.5);
    if (twin && v > fy + 0.9 && u < fx + 2.5) return l.light > 0.5 ? B2 : B1;
    if (!twin && v > fy + 1.6 && u < fx + 2.2) return B3;
    return l.light > 0.3 || v < fy ? SK : B3;
  }, { depth: 1.8 });
  if (twin) {
    // The kettle hat: a round crown over a wide brim.
    const crown = sdf.ellipse(fx - 0.9, fy - 2.6, 3.2, 2.5);
    const brim = sdf.capsule(fx - 5.2, fy - 1.4, fx + 3.4, fy - 1.6, 0.8, 0.7);
    cv.part(inBody(sdf.union(sdf.above(crown, fy - 1.2), brim)), hatShade, { depth: 2.2, contour: S1 });
  } else {
    // Dark hair, cropped, over the brow and the back of the skull; an ear.
    const hair = sdf.sub(sdf.smooth(0.6, sdf.ellipse(fx - 0.6, fy - 1.9, 2.9, 2.0), sdf.circle(fx - 2.4, fy - 0.2, 1.3)), sdf.union(sdf.box(fx + 3.4, fy + 1.4, 3.4, 2.6), sdf.box(fx + 1.4, fy + 3.2, 2.6, 2.0)));
    cv.part(inBody(hair), (l: Lit) => (l.rim > 0.6 && l.d > -1.1 ? B2 : B1), { depth: 1.6, contour: B0 });
    const [ex, ey] = to(fx - 1.1, fy + 0.4);
    cv.set(Math.floor(ex), Math.floor(ey), B3);
  }
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The eye: one dark pixel under the brow.
  const [ex, ey] = to(fx + 1.3, fy - 0.4);
  const X = Math.floor(ex);
  const Y = Math.floor(ey);
  if ([SK, B3].includes(cv.get(X, Y))) cv.set(X, Y, O);
  return cv;
}

/** His near arm, in front of the engine (to the crank's handle, the lever, or flung). */
function nearArm(p: BPose, twin: boolean): Canvas {
  const cv = new Canvas(W, H);
  const { to } = body(p);
  const [sx, sy] = to(SHOULDER.near[0], SHOULDER.near[1]);
  const [hx, hy] = p.bodyHands ? to(p.nh[0]!, p.nh[1]!) : [p.nh[0]!, p.nh[1]!];
  const k = ik(sx, sy, hx, hy, ARM[0], ARM[1], 1);
  cv.part(sdf.smooth(0.9, sdf.capsule(sx, sy, k.jx, k.jy, 2.0, 1.7), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.7, 1.4)), quiltNear(coatOf(twin)), { depth: 1.8 });
  cv.part(sdf.circle(k.ex + 0.2, k.ey, 1.4), ramp([B3, SK], { cuts: [0.42] }), { depth: 1 });
  cv.tidy({ spurs: false });
  return cv;
}

/** A shaded beam (a box) in the engine's wood. */
function beam(cv: Canvas, m: Mat, cx: number, cy: number, hw: number, hh: number, rot = 0): void {
  cv.part(sdf.box(cx, cy, hw, hh, rot, Math.min(hw, hh) * 0.4), ramp([m.dark, m.mid, m.lit], { cuts: [0.34, 0.62] }), { depth: 1.6, contour: m.deep });
}

/** An iron band across a beam (columns x…x+1, rows y0…y1). */
function band(cv: Canvas, m: Mat, x: number, y0: number, y1: number): void {
  for (let y = y0; y <= y1; y++) cv.set(x, y, y === y0 ? m.bandLit : m.band).set(x + 1, y, m.band);
}

/** The bow: two arms from an iron grip, the tips swept back by `flex` px (drawn: more). */
function bow(cv: Canvas, m: Mat, g: RackGeo, flex: number): void {
  const arm = (len: number, dir: 1 | -1): void => {
    for (let i = 0; i <= len; i++) {
      const t = i / len;
      const x = Math.round(g.grip - flex * t * t);
      const y = g.y + 1 + dir * i;
      const tip = t > 0.84;
      cv.set(x, y, tip ? S2 : m.mid).set(x + 1, y, tip ? S3 : m.lit);
      if (!tip) cv.set(x - 1, y, m.dark);
    }
  };
  arm(g.up, -1);
  arm(g.down, 1);
  for (let y = g.y - 1; y <= g.y + 3; y++) for (let x = g.grip - 1; x <= g.grip + 1; x++) cv.set(x, y, y === g.y - 1 ? S3 : x === g.grip + 1 ? S2 : S1);
}

/** Where the bow's tips are (the string's ends). */
const tips = (g: RackGeo, flex: number): { x: number; top: number; bot: number } => ({ x: Math.round(g.grip - flex), top: g.y + 1 - g.up, bot: g.y + 1 + g.down });

/** The string: from tip to tip through the claw (`draw` 0: straight at the tips; 1: back at the claw). */
function string(cv: Canvas, g: RackGeo, flex: number, draw: number, kick: number): void {
  const t = tips(g, flex);
  const tx = t.x - 1 + kick;
  const nx = Math.round(tx - (tx - (g.claw + kick)) * draw);
  cv.line(tx, t.top, nx, g.y, B3);
  cv.line(nx, g.y, tx, t.bot, B3);
  if (draw > 0.05) for (let y = g.y - 1; y <= g.y + 1; y++) cv.set(nx - 1, y, S1).set(nx, y, y === g.y - 1 ? S2 : S1);
}

const BOLT_KEY = (twin: boolean): Record<string, number> => ({ o: O, F: twin ? S0 : CR, W: twin ? S1 : B3, b: S1, c: S2, d: S3, e: S4 });

/** A loaded bolt (the projectile's own art, its head at the mouth). */
function bolt(cv: Canvas, g: RackGeo, twin: boolean, kick: number): void {
  const art = twin ? REPEATER_BOLT : BALLISTA_BOLT;
  const bw = art.trim().split(/\s+/)[0]!.length;
  const p = new Pix(W, H).art(MOUTH + kick - bw + 1, g.y - 2, art, BOLT_KEY(twin));
  for (let i = 0; i < p.px.length; i++) if (p.px[i]) cv.px[i] = p.px[i]!;
}

/** The glint on the bolt's tip: a star in the glint colour and the brightest steel. */
function glint(cv: Canvas, g: RackGeo, kick: number): void {
  const X = MOUTH + kick;
  const Y = g.y;
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [0, -2], [0, 2]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : Math.abs(dx) + Math.abs(dy) > 1 ? S3 : S4);
}

/** The streak off the mouth (the loose). */
function streak(cv: Canvas, g: RackGeo, kick: number): void {
  cv.line(g.x1 + 2 + kick, g.y, W - 1, g.y, S4);
  cv.line(g.x1 + 5 + kick, g.y - 2, W - 4, g.y - 2, S3);
  cv.line(g.x1 + 5 + kick, g.y + 2, W - 4, g.y + 2, S3);
}

/** The engine (in its own outline), strings, rope, bolts and streaks laid on top. */
function engine(p: BPose, twin: boolean): Canvas {
  const m = twin ? IRON : OAK;
  const low = twin ? LOW_TWIN : LOW;
  const cv = new Canvas(W, H);
  // The bed on its axles, the pivot block under the stock, a gold lozenge on the bed.
  beam(cv, m, 31, 35.6, 14, 1.3);
  beam(cv, m, 32.2, 33.6, 2.6, 1.4);
  for (const wx of [24, 40]) {
    cv.part(sdf.circle(wx, 39.9, 3.7), ramp([m.dark, m.mid], { rim: m.lit, cuts: [0.55] }), { depth: 1.4, contour: m.deep });
    cv.fill(sdf.circle(wx, 39.9, 2.2), m.deep);
    for (const a of [0, 60, 120]) {
      const [x0, y0] = polar(wx, 39.9, a, 2.4);
      const [x1, y1] = polar(wx, 39.9, a + 180, 2.4);
      cv.line(x0 - 0.5, y0 - 0.5, x1 - 0.5, y1 - 0.5, m.mid);
    }
    cv.fill(sdf.circle(wx, 39.9, 0.9), m.bandLit);
  }
  {
    const lx = 31;
    const ly = 35.5;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (Math.abs(x) + Math.abs(y) <= 1) cv.set(lx + x, Math.floor(ly) + y, x + y < 0 ? G1 : G0);
  }
  // The twin rack: its two posts, braces and the upper stock (the hopper's lip on top); the windlass's cheeks.
  if (twin) {
    const top = HIGH.y + 2 + p.drop;
    for (const px of [28.5, 37.5]) beam(cv, m, px + p.drop * 0.3, (top + LOW.y + 1) / 2, 1, (LOW.y + 1 - top) / 2, rad(p.drop * 1.2));
    beam(cv, m, 33, top + 4.5, 5, 0.6, rad(p.drop * 1.2));
    beam(cv, m, (HIGH.x0 + HIGH.x1) / 2 + p.drop * 0.4, HIGH.y + 1.8 + p.drop, (HIGH.x1 - HIGH.x0) / 2, 1, rad(p.drop * 1.6));
    if (p.drop === 0) {
      band(cv, m, HIGH.x0 + 4, HIGH.y + 1, HIGH.y + 2);
      band(cv, m, HIGH.x1 - 6, HIGH.y + 1, HIGH.y + 2);
    }
  }
  beam(cv, m, (low.x0 + low.x1) / 2, low.y + 1.8, (low.x1 - low.x0) / 2, 1);
  band(cv, m, low.x0 + 6, low.y + 1, low.y + 2);
  band(cv, m, low.x1 - 8, low.y + 1, low.y + 2);
  beam(cv, m, AXLE[0], AXLE[1] + 1.8, 2.0, 2.4);
  cv.part(sdf.circle(AXLE[0], AXLE[1], 2.7), ramp([m.mid, m.lit], { cuts: [0.5] }), { depth: 1.2, contour: m.deep });
  // The ratchet's spokes turn at half the crank's rate (each quarter turn of the handle shows as + then ×).
  for (const a of [0, 90]) {
    const [x0, y0] = polar(AXLE[0], AXLE[1], p.crank / 2 + a, 2.6);
    const [x1, y1] = polar(AXLE[0], AXLE[1], p.crank / 2 + a + 180, 2.6);
    cv.line(x0 - 0.5, y0 - 0.5, x1 - 0.5, y1 - 0.5, m.dark);
  }
  cv.set(Math.floor(AXLE[0]), Math.floor(AXLE[1]), m.bandLit);
  // A trigger lever under the stock's rear.
  cv.line(23, low.y + 3, 22, low.y + 5, S2);
  if (!p.broken) bow(cv, m, low, p.flexLow);
  if (twin && p.drop === 0) bow(cv, m, HIGH, p.flexHigh);
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The rope from the drum to the claw; the strings; the bolts; the streaks.
  if (p.low > 0.05) cv.line(Math.floor(AXLE[0]) + 2, low.y + 1, Math.round(low.claw + (1 - p.low) * (tips(low, p.flexLow).x - 1 - low.claw)) - 2, low.y + 1, B3);
  if (!p.broken) string(cv, low, p.flexLow, p.low, 0);
  if (twin && p.drop === 0) string(cv, HIGH, p.flexHigh, p.high, 0);
  if (p.boltLow) bolt(cv, low, twin, 0);
  if (twin && p.boltHigh && p.drop === 0) bolt(cv, HIGH, twin, 0);
  if (p.streakLow) streak(cv, low, 0);
  if (twin && p.streakHigh) streak(cv, HIGH, 0);
  if (p.glint) glint(cv, twin ? HIGH : low, 0);
  if (p.broken) {
    // The lower bow snapped: two splintered stubs hang off the grip, the string slack.
    const g = low;
    cv.line(g.grip, g.y, g.grip - 3, g.y - 5, m.mid).line(g.grip + 1, g.y, g.grip - 2, g.y - 5, m.lit);
    cv.line(g.grip, g.y + 2, g.grip - 1, g.y + 6, m.mid);
    cv.set(g.grip - 3, g.y - 6, m.lit).set(g.grip - 1, g.y + 7, m.lit);
    for (let y = g.y - 1; y <= g.y + 3; y++) cv.set(g.grip, y, S1);
  }
  return cv;
}

/** The crank's arm and handle (in his hands, in front of the drum). */
function crankLayer(p: BPose): Canvas {
  const cv = new Canvas(W, H);
  const [hx, hy] = handle(p.crank);
  cv.line(AXLE[0] - 0.5, AXLE[1] - 0.5, hx - 0.5, hy - 0.5, S1);
  cv.fill(sdf.circle(hx, hy, 1.1), B3);
  return cv;
}

/** A deterministic crumble (death): keeps a `keep` fraction of the painted pixels. */
function crumble(cv: Canvas, keep: number, salt: number): Canvas {
  if (keep >= 1) return cv;
  for (let i = 0; i < cv.px.length; i++) {
    if (!cv.px[i]) continue;
    let v = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
    v ^= v >>> 15;
    v = Math.imul(v, 0x2c1b3c6d);
    v ^= v >>> 12;
    if ((v >>> 0) / 4294967296 >= keep) cv.px[i] = 0;
  }
  return cv;
}

function paint(p: BPose, twin: boolean, salt = 0): string[] {
  const man = crewman(p, twin);
  const eng = engine(p, twin);
  const front = new Canvas(W, H);
  front.over(crankLayer(p));
  front.over(nearArm(p, twin));
  front.outline(O);
  const out = new Canvas(W, H);
  out.over(man);
  out.over(crumble(eng, p.keep, salt), -p.kick, 0);
  out.over(front);
  return out.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;

/** Hands on the crank's handle (the far hand a touch behind the near). */
const onCrank = (deg: number, kick = 0): Pick<BPose, 'nh' | 'fh' | 'crank'> => {
  const [x, y] = handle(deg, kick);
  return { crank: deg, nh: [x + 0.4, y], fh: [x - 0.9, y + 0.3] };
};
/** The lean and crouch that keep his hands on a handle at `deg` (low: he bends; forward: he leans in). */
const reach = (deg: number): Pick<BPose, 'lean' | 'crouch'> => {
  const [x, y] = handle(deg);
  return { lean: 14 + 5 * ((x - AXLE[0]) / THROW), crouch: 0.6 + 1.4 * Math.max(0, (y - AXLE[1]) / THROW) };
};

/** The hand on the trigger lever under the stock's rear. */
const LEVER: [number, number] = [22.4, LOW.y + 4.4];

function clipsFor(twin: boolean): Record<string, string[][]> {
  const draw = (q: BPose, salt = 0): string[] => paint(q, twin, salt);
  const rest = { ...BASE, ...onCrank(REST_CRANK), ...reach(REST_CRANK), flexHigh: 2 };

  // Idle: hands resting on the crank, a slow breath, a glance.
  const idle = frames(6).map((t) => {
    const b = 0.5 - 0.5 * Math.cos(TAU * t);
    return draw({ ...rest, crouch: rest.crouch + 0.8 * b, lean: rest.lean - 1.4 * b, head: [b > 0.6 ? -0.3 : 0, 0.3 * b] });
  });

  // The windup: seven quarter turns of the crank (the string comes back to the claw), the bolt drops into the groove,
  // then he crouches to sight along the stock, his hand on the trigger: the glint.
  const crankF = (i: number): BPose => {
    const deg = REST_CRANK + 90 * (i + 1);
    const k = ease.inOut(Math.min(1, (i + 1) / 7));
    return { ...rest, ...onCrank(deg), ...reach(deg), head: [0, 0.4], low: k, high: k, flexLow: 3 + 3 * k, flexHigh: 2 + 2 * k, ff: [-0.6, 0] };
  };
  const loaded = { boltLow: true, boltHigh: twin, low: 1, high: 1, flexLow: 6, flexHigh: 4 };
  const sight = { ...rest, ...loaded, crank: REST_CRANK + 90 * 7, lean: 26, crouch: 2.6, head: [0.3, 0.9], ff: [-1, 0], nh: LEVER, fh: [LEVER[0] - 2.2, LEVER[1] - 1.4] };
  const windup = [
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => draw(crankF(i))),
    draw({ ...sight, lean: 22, crouch: 2.0, head: [0.2, 0.6], nh: [LEVER[0] - 0.6, LEVER[1] - 2.4] }),
    draw({ ...sight, glint: true }),
  ];

  // The loose and the recoil: the string snaps past the tips, the engine kicks back, he is jolted back off the lever.
  const loosed = { ...rest, crank: sight.crank, low: 0, flexLow: 1.2, streakLow: true, kick: 1 };
  const jolt = (k: number, extra: Partial<BPose> = {}): BPose => ({
    ...loosed, lean: 26 - 30 * k, crouch: 2.4 - 1.6 * k, head: [-0.6 * k, 0.4 - 0.6 * k], bx: -1.2 * k, ff: [-1 - 1.4 * k, 0],
    nh: [LEVER[0] - 3 * k, LEVER[1] - 4 * k], fh: [LEVER[0] - 4.6 - 2 * k, LEVER[1] - 3 - 3 * k], ...extra,
  });
  const attack = twin
    ? [
        draw(jolt(0.45, { ...loaded, high: 0, flexHigh: 0.8, boltHigh: false, streakHigh: true, streakLow: false, glint: false, kick: 0 })),
        draw(jolt(0.6, { ...loaded, high: 0, flexHigh: 2.6, boltHigh: false, streakLow: false, kick: 0 })),
        draw({ ...sight, ...loaded, high: 0, flexHigh: 1.6, boltHigh: false, lean: 24, crouch: 2.4, nh: [LEVER[0] + 0.4, LEVER[1] + 0.4] }),
        draw(jolt(1, { flexHigh: 2.4, high: 0 })),
      ]
    : [draw(jolt(0.55)), draw(jolt(1, { streakLow: false, flexLow: 4.4 })), draw(jolt(0.95, { streakLow: false, flexLow: 2.2, kick: 0 }))];

  // The recovery (the punish): he rights himself and comes back to the crank; the bow quivers out.
  const RECOVER: Key<BPose>[] = [
    { at: 0, pose: { ...jolt(1, { streakLow: false, kick: 0, flexLow: 3.8, flexHigh: 2.6 }) } },
    { at: 0.3, pose: { lean: 0, crouch: 1.2, head: [-0.2, 0.2], bx: -0.8, ff: [-1.6, 0], flexLow: 2.4, flexHigh: 1.6 }, ease: ease.out },
    { at: 0.62, pose: { lean: 10, crouch: 0.8, head: [0, 0], bx: -0.2, ff: [-0.6, 0], nh: [handle(REST_CRANK)[0] - 1, handle(REST_CRANK)[1] - 2], fh: [handle(REST_CRANK)[0] - 2.4, handle(REST_CRANK)[1] - 1.4], flexLow: 3.4, flexHigh: 2.2 }, ease: ease.inOut },
    { at: 1, pose: { ...rest }, ease: ease.inOut },
  ];
  const recover = sample(rest, RECOVER, frames(6, true)).map((q) => draw({ ...q, crank: REST_CRANK }));

  const hurt = [draw({ ...rest, lean: 4, crouch: 1.4, head: [-0.6, 0.4], bx: -0.6, kick: 1 })];

  // Death: the bow snaps. The ballista's man is thrown back onto the ground; the repeater's upper rack collapses and
  // its man slumps forward over the windlass. Then the wreck crumbles.
  const deathKeys: Key<BPose>[] = twin
    ? [
        { at: 0, pose: { ...rest, lean: 2, crouch: 1.6, head: [-0.6, 0.4], bx: -0.6, kick: 1 } },
        { at: 0.2, pose: { broken: true, kick: 0, drop: 1, lean: 22, crouch: 3.2, head: [0.4, 1.2], nh: [21, 31], fh: [19, 32] }, ease: ease.out },
        { at: 0.45, pose: { drop: 4, lean: 40, crouch: 6.4, by: 0, head: [0.6, 1.6], nf: [0.6, 0], ff: [-0.4, 0], nh: [22, 33], fh: [20, 34] }, ease: ease.in },
        { at: 0.7, pose: { drop: 7, lean: 58, crouch: 8.2, head: [0.6, 2], nh: [23, 36], fh: [21, 37], keep: 0.8 }, ease: ease.out },
        { at: 1, pose: { drop: 8, lean: 62, crouch: 8.6, keep: 0.45 } },
      ]
    : [
        { at: 0, pose: { ...rest, lean: 2, crouch: 1.6, head: [-0.6, 0.4], bx: -0.6, kick: 1 } },
        { at: 0.2, pose: { broken: true, kick: 0, lean: -16, crouch: 1.2, bx: -2.2, head: [-0.8, -0.2], ff: [-3, 0], bodyHands: true, nh: [19, 15], fh: [10, 16] }, ease: ease.out },
        { at: 0.45, pose: { lean: -30, crouch: 5, bx: -2.2, ff: [-3, 0], nf: [1, 1.4], nh: [19, 13], fh: [9, 14] }, ease: ease.in },
        { at: 0.7, pose: { lean: -40, crouch: 9.8, bx: -1, ff: [-0.6, 0], nf: [2.6, 0], nh: [18, 26], fh: [10, 27], keep: 0.8 }, ease: ease.out },
        { at: 1, pose: { lean: -46, crouch: 10.6, bx: -0.8, nh: [18, 28], fh: [10, 29], keep: 0.45 } },
      ];
  const death = sample(rest, deathKeys, frames(6, true)).map((q, i) => draw(q, i + 1));

  return { idle, move: idle, windup, attack, recover, hurt, death };
}

const clips: Record<string, string[][]> = {};
for (const [k, v] of Object.entries(clipsFor(false))) clips[k] = v;
for (const [k, v] of Object.entries(clipsFor(true))) clips[`${k}Repeater`] = v;

const sheet: GridSheet = { id: 'diamonds-ballista', palette, frameW: W, frameH: H, clips };

export default sheet;
