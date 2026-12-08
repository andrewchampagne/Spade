/**
 * Bell Warden (P3-SP-T14, ♠ warden M, 28×36 hurtbox; progress/P3-SPADES.md's roster and variant table; the user:
 * "clean up the enemies so they look a little more human"): a tall, gaunt bell-ringer, facing right. A long ink robe
 * to the floor (the hem swinging, the boot toes showing as he walks), a grey-violet cowl with a tall point and a capelet
 * over the shoulders, a stern, gaunt grey face in the cowl's mouth (`FACE`: a heavy brow, crimson eye points in deep
 * sockets, a long nose out of the hood, hollow cheeks, a thin hard mouth; stamped upright, so the lean never smears it,
 * and turned into the shadow once he falls past 45°), pale bony hands.
 *   - `bell` (base clips): a bronze funeral bell carried before him by its crown as a shield (its lit stripe and bands,
 *     the lip rolled), a long wooden mallet in his far hand (its head over his back shoulder). Toll: he lifts the bell at
 *     arm's length and draws the mallet back high (the glint on its head last), the mallet comes over and strikes, the
 *     bell shudders; the hum lowers it. Bell Bash: the bell drawn back to his shoulder (the glint on its lip last), driven
 *     forward with a lunge (smeared), its lip on the cloud; the haul back to guard.
 *   - `censer` (`…Censer` clips): a smaller bell on a chain from his fist (a violet wisp curling off it, as a censer's
 *     smoke), hung before his belly. Toll: whirled up overhead on the lengthening chain (the glint on the bell last), it
 *     rings at the top. Censer Swing: the chain drawn back low behind him (glint), swung over and down in front to its
 *     full reach (smeared), then reeled in.
 * 96×64 frames, the soles on the bottom row, the body's centre on the frame's centre column (48): the room around is the
 * raised bell, the whirled chain and the reach. Painted from a pose (`BwPose`) with the animation kit
 * (`assets/core/animkit.ts`): the skirt hung in frame space from the waist; the torso, capelet and cowl lean about the
 * hips; the arms by two-bone IK (the far one darker, behind); the bell hung from the near fist by its crown and tilted,
 * re-drawn (never rotated pixels); then the outline (ink 0), the smears, the wisp and the glint.
 * Clips per variant (the def's fps fit the brain's ticks): idle 4, move 6, block 3, toll 8, ring 4, hum 6, windup 8,
 * attack 5, recover 6, death 6 (to his knees, the bell dropped ringing on the cloud, over on his face). `hurt` 2 is
 * gear-free. 16 colours: `SPADES` ink ×4, shadow ×3 (the cowl), cloud ×2 (the face, the hands), crimson, bronze ×2,
 * pearl ×2 (the bell's light), violet (the wisp) + the glint. Drawn new.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, linePoints, polar, rad, ramp, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 96;
const H = 64;
/** The floor: the soles stand on row G − 1. */
const G = 64;
const r = SPADES.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('ink', 0), c('ink', 1), c('ink', 2), c('ink', 3), c('shadow', 0), c('shadow', 1), c('shadow', 2), c('cloud', 1),
  c('cloud', 3), c('crimson', 1), c('bronze', 0), c('bronze', 1), c('pearl', 1), c('pearl', 2), UNIVERSAL.ramps['glint']![0]!, c('violet', 1),
];
const O = 1;
const K1 = 2;
const K2 = 3;
const K3 = 4;
const S0 = 5;
const S1 = 6;
const S2 = 7;
const C1 = 8;
const C3 = 9;
const CR = 10;
const B0 = 11;
const B1 = 12;
const P1 = 13;
const P2 = 14;
const GL = 15;
const V1 = 16;

export type BwPose = {
  /** Whole-body offset (px); the lean about the hips (degrees, + forward); the hips' drop (px). */
  bx: number;
  by: number;
  lean: number;
  crouch: number;
  /** The cowl and face's offset over the shoulders (px). */
  head: readonly number[];
  /** Near and far boot: [dx from rest, lift] (px). */
  nf: readonly number[];
  ff: readonly number[];
  /** The near fist (frame px): the bell's crown (the censer's: empty). The bell's tilt (degrees, + its mouth forward). */
  nh: readonly number[];
  rot: number;
  /**
   * The far fist (frame px): the mallet's, or the censer's chain (held across his body, so a raised arm never crosses
   * his face); the mallet's angle (degrees, 0 forward, 90 up); the mallet or the chain drawn over the body.
   */
  fh: readonly number[];
  ma: number;
  front: boolean;
  /** The censer's chain: its angle from the fist (degrees; −90 hangs straight down) and length (px). */
  ca: number;
  cl: number;
  /** The robe's hem swinging back (px); the bell's shudder (px, the ring). */
  flut: number;
  shake: number;
  glint: '' | 'mallet' | 'bell';
  /** The smear: the working end's path (frame px, flattened x, y …), newest last. */
  trail: readonly number[];
  /** Death: the bell dropped on the cloud at [x, y, tilt] (its crown), or none. */
  drop: readonly number[];
  /** The censer's wisp: its sway's phase (0–1; negative: none). */
  wisp: number;
};

export interface Gear {
  readonly censer: boolean;
  /** The bell (and mallet) in hand (false: the gear-free hurt). */
  readonly armed: boolean;
}

const BASE: BwPose = {
  bx: 0, by: 0, lean: 2, crouch: 0, head: [0, 0], nf: [0, 0], ff: [0, 0], nh: [58.5, 44.5], rot: 0, fh: [41.5, 51], ma: 100, front: false,
  ca: -90, cl: 5, flut: 0, shake: 0, glint: '', trail: [], drop: [], wisp: -1,
};
const CEN_BASE: BwPose = { ...BASE, nh: [51.8, 49.6], fh: [57.5, 42.5], front: true, wisp: 0 };

// ---- The body's frame (frame px before the pose).
const HIP = [47, 50] as const;
const FEET = { near: 51, far: 44 } as const;
const ARM = [6.8, 6.6] as const;
const SHOULDER = { near: [51.5, 41.2], far: [44.6, 40.6] } as const;
/** The face's middle (rest): the stamp's column 3, row 4. */
const FACE = { cx: 53, cy: 36 };
/**
 * His face, facing right (stamped upright): a gaunt, stern man in three-quarter profile, pale grey lit from above-front.
 * `h` the hood's shadow, `d` shade, `m` skin, `L` lit, `b` the heavy brow, `E` the eyes (crimson points in deep
 * sockets), `n` the hard mouth.
 */
const FACE_ART = ['hhhhhh.', 'hdmLLL.', 'hbbLbb.', 'hdEdLEd', 'hdmmLLL', 'hddmLmd', 'hdnnnd.', '.hdmmd.', '..hdd..'];
/** The great bell's profile (crown at v 0, mouth down; u across): its right half, mirrored. */
const BELL: readonly (readonly [number, number])[] = [[1.6, 1.6], [3.4, 2.2], [4.3, 3.6], [4.6, 6.4], [5.1, 9.4], [6.0, 11.8], [7.2, 13.6], [7.5, 14.6], [7.1, 15.4]];
const BELL_LEN = 15.4;
/** The censer's little bell (a scale of the great one) and the mallet's handle and head. */
const SMALL = 0.62;
const HANDLE = 13;
/** The ordered dither (4×4 Bayer), for the wisp's fade. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;
const keepAt = (x: number, y: number, fade: number): boolean => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16 >= fade;

function body(p: BwPose) {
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

/** A bell's frame: its crown at (x, y), tilted `rot` degrees (the mouth swung forward), scaled `s`. */
function bellFrame(x: number, y: number, rot: number, s: number) {
  const cr = Math.cos(rad(rot));
  const sr = Math.sin(rad(rot));
  const to = (u: number, v: number): [number, number] => [x + (u * cr + v * sr) * s, y + (-u * sr + v * cr) * s];
  const local = (px: number, py: number): [number, number] => {
    const dx = (px - x) / s;
    const dy = (py - y) / s;
    return [dx * cr - dy * sr, dx * sr + dy * cr];
  };
  return { to, local };
}

/** The bell's half width at `v` along it (local units). */
function halfAt(v: number): number {
  if (v <= BELL[0]![1]) return BELL[0]![0];
  for (let i = 1; i < BELL.length; i++) {
    const [u1, v1] = BELL[i]!;
    const [u0, v0] = BELL[i - 1]!;
    if (v <= v1) return u0 + ((u1 - u0) * (v - v0)) / (v1 - v0);
  }
  return BELL[BELL.length - 1]![0];
}

/** Where a bell's lip is (its mouth's middle, or its front lip with `front`), frame px. */
function lipOf(x: number, y: number, rot: number, s: number, front = false): [number, number] {
  return bellFrame(x, y, rot, s).to(front ? 6.8 : 0, BELL_LEN - 0.6);
}

/**
 * A bronze bell hung by its crown at (x, y): the yoke loop, a cylinder's light across it (a dark back, the bronze, a
 * pearl stripe and a spark of pearl-white on the lit front), the shoulder and sound-bow bands, the rolled lip.
 */
function bell(cv: Canvas, x: number, y: number, rot: number, s: number): void {
  const f = bellFrame(x, y, rot, s);
  const pts: [number, number][] = [...BELL.map(([u, v]) => f.to(u, v)), ...[...BELL].reverse().map(([u, v]) => f.to(-u, v))];
  // The yoke loop on the crown (the fist grips it).
  const [lx, ly] = f.to(0, 0.6);
  cv.part(sdf.circle(lx, ly, 1.3 * s + 0.2), ramp([B0, B1], { cuts: [0.55] }), { depth: 1 });
  cv.part(sdf.grow(sdf.poly(pts), 0.35), (l: Lit) => {
    const [u, v] = f.local(l.x + 0.5, l.y + 0.5);
    const k = u / Math.max(1, halfAt(v));
    if (s > 0.8 && ((v > 3.4 && v < 4.3) || (v > 12.5 && v < 13.3))) return k > 0.25 && k < 0.6 ? B1 : B0;
    if (v > 14.2) return k < -0.35 ? B0 : k < 0.45 ? B1 : P1;
    if (k < -0.42) return B0;
    if (k < 0.12) return B1;
    if (k < 0.52) return P1;
    if (k < 0.72) return s > 0.8 && v > 4.5 && v < 12 ? P2 : P1;
    return B1;
  }, { depth: 1.5 });
}

/** The mallet in the far fist at (x, y), angled `ang`: an oak handle, an iron head. Returns the head's striking face. */
function mallet(cv: Canvas, x: number, y: number, ang: number): [number, number] {
  const [gx, gy] = polar(x, y, ang + 180, 2.6);
  const [ex, ey] = polar(x, y, ang, HANDLE);
  cv.part(sdf.capsule(gx, gy, ex, ey, 0.85), ramp([B0, B1], { cuts: [0.62] }), { depth: 1 });
  const [hx, hy] = polar(x, y, ang, HANDLE + 1.4);
  const a = rad(-ang);
  cv.part(sdf.box(hx, hy, 1.9, 3.3, a, 0.6), (l: Lit) => {
    const dx = l.x + 0.5 - hx;
    const dy = l.y + 0.5 - hy;
    const across = -dx * Math.sin(a) + dy * Math.cos(a);
    if (Math.abs(across) > 2.3) return S0;
    return l.light > 0.55 ? S2 : S1;
  }, { depth: 1.4 });
  return polar(hx, hy, ang - 90, 3.2);
}

/** A bell's tilt that lays its axis along a chain at angle `ca` (degrees, polar): its crown at the chain's end, its mouth out. */
const chainRot = (ca: number): number => (Math.atan2(Math.cos(rad(ca)), -Math.sin(rad(ca))) * 180) / Math.PI;

/** The censer's chain from the fist and the little bell on it; returns the bell's crown. */
function censer(cv: Canvas, x: number, y: number, ca: number, cl: number): [number, number, number] {
  const [ex, ey] = polar(x, y, ca, cl);
  cv.line(x, y, ex, ey, (t) => (Math.round(t * cl) % 2 ? S2 : K3));
  // The bell hangs along the chain: its axis on the chain's line.
  const rot = chainRot(ca);
  bell(cv, ex, ey, rot, SMALL);
  return [ex, ey, rot];
}

/** Where the working end is for a pose (the bell's lip, the censer bell, the mallet's head), frame px: the smear's path. */
export function tipOf(p: BwPose, censerOn: boolean, what: 'bell' | 'mallet'): [number, number] {
  if (what === 'mallet') return polar(p.fh[0]!, p.fh[1]!, p.ma, HANDLE + 1.4);
  if (!censerOn) return lipOf(p.nh[0]!, p.nh[1]!, p.rot, 1, true);
  const [ex, ey] = polar(p.fh[0]!, p.fh[1]!, p.ca, p.cl);
  const rot = chainRot(p.ca);
  return lipOf(ex, ey, rot, SMALL);
}

function paint(p: BwPose, gear: Gear): string[] {
  const cv = new Canvas(W, H);
  const cen = gear.censer;
  const armed = gear.armed && p.drop.length === 0;
  const { to, inBody } = body(p);
  const robe = ramp([K1, K2, K3], { cuts: [0.42, 0.74] });
  const robeFar = ramp([O, K1, K2], { cuts: [0.42, 0.78] });
  const arm = (sh: readonly [number, number], tx: number, ty: number, near: boolean) => {
    const [sx, sy] = to(sh[0], sh[1]);
    const k = ik(sx, sy, tx, ty, ARM[0], ARM[1], 1);
    // A wide robe sleeve to the wrist.
    cv.part(sdf.smooth(1, sdf.capsule(sx, sy, k.jx, k.jy, 2.4, 2.1), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 2.1, 2.3)), near ? robe : robeFar, { depth: 2, contour: near ? K1 : 0 });
    return k;
  };
  const fist = (x: number, y: number, near: boolean): void => {
    cv.part(sdf.circle(x, y, 1.6), ramp(near ? [C1, C3] : [S2, C1], { cuts: [0.55] }), { depth: 1 });
  };
  const boot = (foot: number, f: readonly number[], near: boolean): void => {
    const x = foot + (f[0] ?? 0) + p.bx * 0.5;
    const y = G - 1.4 - (f[1] ?? 0);
    cv.part(sdf.capsule(x - 1.2, y, x + 2.2, y + 0.2, 1.3, 1.1), ramp(near ? [O, K2] : [O, K1], { cuts: [0.7] }), { depth: 1 });
  };
  // ---- Behind: the far boot, the far arm and its fist, the mallet or the chain (unless it swings over him).
  boot(FEET.far, p.ff, false);
  const far = arm(SHOULDER.far, p.fh[0]!, p.fh[1]!, false);
  let malletFace: [number, number] | null = null;
  let bellCrown: [number, number, number] | null = null;
  if (armed && !cen && !p.front) malletFace = mallet(cv, far.ex, far.ey, p.ma);
  if (armed && cen && !p.front) bellCrown = censer(cv, far.ex, far.ey, p.ca, p.cl);
  fist(far.ex, far.ey, false);
  // ---- The near boot, the skirt (hung from the waist in frame space to the floor), the torso, the capelet.
  boot(FEET.near, p.nf, true);
  const wf = to(53.2, 49.5);
  const wb = to(41.6, 49.5);
  const hem = G - 1.6;
  const fl = p.flut;
  const skirt: [number, number][] = [wf, [wf[0] + 1.8 - fl * 0.3, hem], [(wf[0] + wb[0]) / 2 - fl * 0.5, hem + 0.6], [wb[0] - 1.8 - fl, hem - 0.3 + fl * 0.1], wb];
  cv.part(sdf.poly(skirt), robe, { depth: 3 });
  // A fold down the skirt.
  cv.line((wf[0] + wb[0]) / 2 + 1 - fl * 0.2, (wf[1] + wb[1]) / 2 + 3, (wf[0] + wb[0]) / 2 + 0.6 - fl * 0.45, hem - 0.5, K1);
  const torso = sdf.smooth(2, sdf.poly([[44, 39.6], [52.2, 39.6], [53.8, 44.5], [53.4, 50.4], [41.4, 50.4], [41.8, 44.5]]));
  cv.part(inBody(torso), robe, { depth: 4, contour: K1 });
  const cowl = ramp([S0, S1, S2], { cuts: [0.4, 0.72] });
  const capelet = sdf.smooth(1.5, sdf.poly([[43.2, 38.4], [53, 38.4], [55.2, 44.2], [49, 45.4], [41.6, 44.6]]));
  cv.part(inBody(capelet), cowl, { depth: 2.5, contour: S0 });
  // ---- The cowl: a tall point flopping back, the hood's dark mouth, the face in it.
  const hx = FACE.cx + (p.head[0] ?? 0);
  const hy = FACE.cy + (p.head[1] ?? 0);
  const hood = sdf.smooth(1.6, sdf.ellipse(hx - 3, hy - 0.4, 5.6, 6.4), sdf.capsule(hx - 5.4, hy - 4.6, hx - 8.6, hy - 9, 2.6, 0.6));
  cv.part(inBody(hood), cowl, { depth: 3, contour: O });
  const [fx, fy] = to(hx, hy);
  if (Math.abs(p.lean) <= 45) {
    cv.part(inBody(sdf.ellipse(hx - 0.4, hy + 0.4, 3.9, 4.8)), (l) => (-l.d < 0.9 ? O : K1), { depth: 1 });
    cv.stamp(Math.round(fx - 0.5) - 3, Math.round(fy - 0.5) - 4, FACE_ART.join('\n'), { h: K1, d: S2, m: C1, L: C3, b: S0, E: CR, n: S0 });
  } else cv.part(inBody(sdf.ellipse(hx - 0.6, hy + 0.6, 3.2, 3.8)), ramp([S1, S2], { cuts: [0.6] }), { depth: 1.4 });
  // ---- The near arm, the bell from its fist, the fist over the bell's crown; the mallet (or the chain) over all.
  if (cen) {
    const near = arm(SHOULDER.near, p.nh[0]!, p.nh[1]!, true);
    fist(near.ex, near.ey, false);
    if (armed && p.front) {
      bellCrown = censer(cv, far.ex, far.ey, p.ca, p.cl);
      fist(far.ex, far.ey, false);
    }
  } else {
    const near = arm(SHOULDER.near, p.nh[0]!, p.nh[1]!, true);
    if (armed) {
      bell(cv, near.ex + p.shake, near.ey, p.rot, 1);
      bellCrown = [near.ex + p.shake, near.ey, p.rot];
    }
    fist(near.ex, near.ey, true);
  }
  if (armed && !cen && p.front) malletFace = mallet(cv, far.ex, far.ey, p.ma);
  // Death: the bell (and the mallet) dropped on the cloud.
  if (p.drop.length === 3 && gear.armed) {
    if (cen) {
      bell(cv, p.drop[0]!, p.drop[1]!, p.drop[2]!, SMALL);
      const [cx0, cy0] = bellFrame(p.drop[0]!, p.drop[1]!, p.drop[2]!, SMALL).to(0, 0);
      cv.line(cx0, cy0, cx0 - 6, G - 1, (t) => (Math.round(t * 6) % 2 ? S2 : K3));
    } else {
      mallet(cv, 30, G - 2, 176);
      bell(cv, p.drop[0]!, p.drop[1]!, p.drop[2]!, 1);
    }
  }
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The censer's wisp (on clear pixels): it leaves the little bell's crown and curls up in a lazy S, violet, dithering
  // out as it rises.
  if (cen && armed && p.wisp >= 0 && bellCrown) {
    const [bx0, by0] = bellFrame(bellCrown[0], bellCrown[1], bellCrown[2], SMALL).to(2.2, 3);
    const N = 9;
    let prev: [number, number] | null = null;
    for (let j = 0; j < N; j++) {
      const k = j / (N - 1);
      const x = Math.round(bx0 + 1.2 + Math.sin(Math.PI * 2 * p.wisp + k * 4.5) * (0.4 + 1.3 * k) - 0.5);
      const y = Math.floor(by0) - 1 - j;
      const run: [number, number][] = prev ? linePoints(prev[0], prev[1], x, y).slice(1) : [[x, y]];
      for (const [X, Y] of run) {
        if (cv.get(X, Y) !== 0) continue;
        if (k > 0.45 && !keepAt(X, Y, (k - 0.45) / 0.65)) continue;
        cv.set(X, Y, V1);
      }
      prev = [x, y];
    }
  }
  // The smear: the working end's path since the last frame, pale and broad by it, thinning behind.
  if (p.trail.length >= 4) {
    const pts: [number, number][] = [];
    for (let i = 0; i < p.trail.length; i += 2) pts.push([p.trail[i]!, p.trail[i + 1]!]);
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[i + 1]!;
      const age = 1 - (i + 1) / n;
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 1.5));
      for (let st = 0; st <= steps; st++) {
        const x = ax + ((bx - ax) * st) / steps;
        const y = ay + ((by - ay) * st) / steps;
        if (age > 0.6 && (Math.floor(x) + Math.floor(y)) % 3 === 0) continue;
        const w = age < 0.3 ? 1.4 : age < 0.6 ? 0.9 : 0.4;
        for (let dy = -w; dy <= w; dy += 0.7)
          for (let dx = -w; dx <= w; dx += 0.7) {
            const X = Math.floor(x + dx);
            const Y = Math.floor(y + dy);
            if (Y < H && cv.get(X, Y) === 0) cv.set(X, Y, age < 0.35 ? C3 : P1);
          }
      }
    }
  }
  // The glint: on the mallet's striking face, or the bell's lip.
  const at: [number, number] | null = p.glint === 'mallet' ? malletFace : p.glint === 'bell' && bellCrown ? lipOf(bellCrown[0], bellCrown[1], bellCrown[2], cen ? SMALL : 1, !cen) : null;
  if (at) {
    const X = Math.floor(at[0]);
    const Y = Math.floor(at[1]);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, -2]] as const)
      cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : Math.abs(dx) > 1 || Math.abs(dy) > 1 ? P1 : C3);
  }
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];

function clipsFor(cen: boolean): Record<string, Clip> {
  const gear: Gear = { censer: cen, armed: true };
  const draw = (q: BwPose): string[] => paint(q, gear);
  const base = cen ? CEN_BASE : BASE;
  const NH = base.nh;
  const smear = (keys: Key<BwPose>[], times: readonly number[], upTo: number, what: 'bell' | 'mallet'): BwPose[] =>
    sample(base, keys, times).map((q, i) => {
      const t0 = i === 0 ? Math.max(0, times[0]! - (times[1]! - times[0]!)) : times[i - 1]!;
      const fine = Array.from({ length: 7 }, (_, j) => t0 + ((times[i]! - t0) * j) / 6);
      return { ...q, trail: i <= upTo ? sample(base, keys, fine).flatMap((f) => tipOf(f, cen, what)) : [] };
    });

  // Idle: a slow breath, the shoulders rising and falling; the bell sways a hair on its grip (the little bell on its
  // chain, the wisp curling up off it).
  const idle = frames(4).map((t) => {
    const b = 0.5 - 0.5 * Math.cos(TAU * t);
    return draw({ ...base, by: Math.round(b * 0.8 - 0.4), lean: base.lean + 0.8 * b, head: [0.2 * b, 0.3 * b], nh: [NH[0]!, NH[1]! + 0.5 * b], rot: 1.5 * Math.sin(TAU * t), ca: -90 + 5 * Math.sin(TAU * t), fh: [base.fh[0]!, base.fh[1]! + 0.4 * b], wisp: cen ? t : -1 });
  });

  // A measured walk: long slow strides under the robe (the boot toes showing in turn), the hem swinging, the body
  // dipping on each footfall, the bell bobbing.
  const STRIDE = cen ? 4.2 : 4.8;
  const foot = (u0: number): [number, number] => {
    const u = ((u0 % 1) + 1) % 1;
    if (u < 0.5) return [STRIDE - 2 * STRIDE * (u / 0.5), 0];
    const s = (u - 0.5) / 0.5;
    return [-STRIDE + 2 * STRIDE * ease.inOut(s), Math.sin(s * Math.PI) * 1.6];
  };
  const move = frames(6).map((t) => {
    const s = Math.sin(TAU * t);
    const dip = Math.cos(TAU * t * 2);
    return draw({
      ...base, lean: base.lean + 2, by: dip > 0.5 ? 1 : 0, nf: foot(t), ff: foot(t + 0.5), flut: 1 + 0.8 * dip, head: [0.3, dip > 0.5 ? 0.4 : 0],
      nh: [NH[0]! + 0.6 * s, NH[1]! + 0.5 * dip], rot: -3 * s, ca: -96 - 8 * s, fh: [base.fh[0]! - 0.8 * s, base.fh[1]!], wisp: cen ? t : -1,
    });
  });

  // Block: struck on the bell: it rocks back on its grip and swings forward again; he braces.
  const block = cen
    ? [draw({ ...base, ca: -122, bx: -0.5, lean: 1, wisp: 0.2 }), draw({ ...base, ca: -72, bx: -0.3, wisp: 0.4 }), draw({ ...base, ca: -96, wisp: 0.6 })]
    : [draw({ ...base, rot: -14, shake: 0.6, bx: -0.6, lean: 0.5 }), draw({ ...base, rot: 8, shake: -0.4, bx: -0.3 }), draw({ ...base, rot: -3 })];

  // The toll (8 frames). The bell: lifted at arm's length to shoulder height, the mallet drawn back high over his back
  // shoulder (the glint on its head last). The censer: the far fist raised over his cowl, the chain paying out, the
  // little bell whirled round above his head like a lasso (seen from the side: a flat circle, the near side lower), the
  // glint on it last as it comes round in front.
  const lasso = (th: number): BwPose => {
    const dx = 12 * Math.cos(th);
    const dy = -2 + 1.8 * Math.sin(th);
    return { ...base, fh: [46, 27.5], ca: (Math.atan2(-dy, dx) * 180) / Math.PI, cl: Math.hypot(dx, dy), lean: -2, crouch: 0.6 };
  };
  const whirl: BwPose[] = [
    { ...base },
    { ...base, fh: [53, 34], ca: -20, cl: 7, lean: 1, crouch: 0.4 },
    { ...base, fh: [47.5, 28], ca: 30, cl: 10, lean: -1, crouch: 0.6 },
    ...[0, 1, 2, 3, 4].map((j) => ({ ...lasso(Math.PI / 4 + (j * Math.PI) / 2), glint: j === 4 ? ('bell' as const) : ('' as const) })),
  ];
  const TOLL: Key<BwPose>[] = cen
    ? [{ at: 0, pose: {} }, { at: 1, pose: { ...whirl[7]! } }]
    : [
        { at: 0, pose: {} },
        { at: 0.35, pose: { nh: [61.5, 42.5], rot: -4, lean: 0, crouch: 0.5, fh: [41.4, 45], ma: 122 }, ease: ease.inOut },
        { at: 0.72, pose: { nh: [64.2, 40.4], rot: -6, lean: -3, crouch: 0.4, head: [-0.4, 0], fh: [41.2, 33], ma: 156 }, ease: ease.inOut },
        { at: 1, pose: { nh: [64.4, 40], rot: -5, lean: -4, fh: [40.8, 32], ma: 164, glint: 'mallet' }, ease: ease.out },
      ];
  const toll = (cen ? whirl : sample(base, TOLL, frames(8, true))).map(draw);
  const tollEnd = { ...sample(base, TOLL, [1])[0]!, glint: '' as const };

  // The ring (4 frames): the mallet comes over his cowl and strikes the bell's shoulder, the bell shudders (the censer:
  // the little bell flung up to the top of its circle, ringing).
  const RING: Key<BwPose>[] = cen
    ? [
        { at: 0, pose: { ...tollEnd } },
        { at: 0.3, pose: { ca: 70, cl: 11.5, lean: -3 }, ease: ease.out },
        { at: 1, pose: { ca: 64, cl: 11, lean: -2 } },
      ]
    : [
        { at: 0, pose: { ...tollEnd, fh: [45, 30], ma: 96, front: true } },
        { at: 0.3, pose: { fh: [46.4, 43.6], ma: 1, lean: 1, head: [0.2, 0] }, ease: ease.in },
        { at: 1, pose: { fh: [45.4, 43], ma: 12, lean: 0 } },
      ];
  const ringTimes = [0.1, 0.32, 0.62, 1];
  const ring = smear(RING, ringTimes, cen ? 1 : 1, cen ? 'bell' : 'mallet').map((q, i) => draw({ ...q, shake: cen ? 0 : [0, 0.8, -0.6, 0.4][i]!, rot: q.rot + [0, 2, -1.6, 1][i]!, ca: q.ca + (cen ? [0, 0, 4, -3][i]! : 0) }));
  const ringEnd = sample(base, RING, [1])[0]!;

  // The hum (6 frames): the bell lowered back to guard, still trembling at first, the mallet back over his shoulder
  // (the censer's arm comes down and the chain draws in).
  const HUM: Key<BwPose>[] = cen
    ? [
        { at: 0, pose: { ...ringEnd } },
        { at: 0.35, pose: { fh: [50, 31], ca: 10, cl: 10, lean: 0 }, ease: ease.out },
        { at: 0.7, pose: { fh: [55, 38], ca: -55, cl: 7, lean: 1.5 } },
        { at: 1, pose: { ...base }, ease: ease.inOut },
      ]
    : [
        { at: 0, pose: { ...ringEnd } },
        { at: 0.35, pose: { nh: [62, 42.5], rot: -2, fh: [43, 46], ma: 70, front: false, lean: 1 }, ease: ease.out },
        { at: 1, pose: { ...base }, ease: ease.inOut },
      ];
  const hum = sample(base, HUM, frames(6, true)).map((q, i) => draw({ ...q, shake: cen ? 0 : [0.5, -0.4, 0.3, 0, 0, 0][i]!, wisp: cen && i > 2 ? i / 6 : -1 }));

  // The bash's wind (8 frames): the bell drawn back to his near shoulder, tilted back, a lean back onto the far foot
  // (the glint on the bell's front lip last). The censer: the chain drawn back low behind him, the little bell trailing.
  const WIND: Key<BwPose>[] = cen
    ? [
        { at: 0, pose: { ca: 270 } },
        { at: 0.3, pose: { fh: [50, 45], ca: 235, cl: 8, lean: -2, crouch: 0.8, front: false }, ease: ease.inOut },
        { at: 0.7, pose: { fh: [41, 46.5], ca: 212, cl: 12.5, lean: -6, crouch: 1.6, ff: [-2.4, 0], nf: [0.8, 0], head: [-0.5, 0.2], flut: -0.6 }, ease: ease.inOut },
        { at: 1, pose: { fh: [40.5, 46.5], ca: 210, cl: 13, lean: -7, crouch: 1.8, glint: 'bell' }, ease: ease.out },
      ]
    : [
        { at: 0, pose: {} },
        { at: 0.3, pose: { lean: -3, crouch: 1, nh: [55.4, 43.4], rot: -10, ff: [-1.5, 0] }, ease: ease.inOut },
        { at: 0.7, pose: { lean: -8, crouch: 1.8, nh: [51, 41.4], rot: -22, ff: [-2.6, 0], nf: [0.6, 0], head: [-0.6, 0.2], flut: -0.6 }, ease: ease.inOut },
        { at: 1, pose: { lean: -9, crouch: 2, nh: [50.6, 41], rot: -24, glint: 'bell' }, ease: ease.out },
      ];
  const windup = sample(base, WIND, frames(8, true)).map(draw);
  const windEnd = { ...sample(base, WIND, [1])[0]!, glint: '' as const };

  // The bash (5 frames, 3 ticks apart over its 18): the bell driven forward with a lunge, its mouth turned to the front
  // (smeared), held out, sinking. The censer: the chain swung over his head and down in front to its full reach.
  const BASH: Key<BwPose>[] = cen
    ? [
        { at: 0, pose: { ...windEnd } },
        { at: 2, pose: { fh: [44, 29], ca: 120, cl: 15, lean: 2, crouch: 1, front: true }, ease: ease.in },
        { at: 4, pose: { fh: [56, 34], ca: 15, cl: 20, lean: 12, crouch: 1.4, nf: [2.4, 0], ff: [-1, 0], flut: 1.6, head: [0.5, 0.2] }, ease: ease.linear },
        { at: 7, pose: { fh: [58, 38], ca: -24, cl: 21, lean: 15, flut: 2 }, ease: ease.out },
        { at: 12, pose: { fh: [58, 40], ca: -56, cl: 20, lean: 13, flut: 1.4 }, ease: ease.inOut },
        { at: 18, pose: { fh: [57, 41], ca: -74, cl: 19, lean: 12 } },
      ]
    : [
        { at: 0, pose: { ...windEnd } },
        { at: 3, pose: { lean: 16, crouch: 1.4, nh: [66, 45], rot: 28, nf: [3, 0], ff: [-1, 0], flut: 1.6, head: [0.6, 0.2] }, ease: ease.outExpo },
        { at: 7, pose: { lean: 19, nh: [67.6, 46.4], rot: 33, flut: 2.2 }, ease: ease.out },
        { at: 12, pose: { lean: 18, nh: [67, 47.6], rot: 31, flut: 1.6 }, ease: ease.inOut },
        { at: 18, pose: { lean: 17, nh: [66.4, 48.6], rot: 28 } },
      ];
  const bashTimes = [1.5, 3, 6, 9, 12];
  const bashPoses = smear(BASH, bashTimes, cen ? 2 : 1, 'bell');
  const attack = bashPoses.map(draw);
  const bashEnd = sample(base, BASH, [18])[0]!;

  // The haul (6 frames): the bell's lip on the cloud, then he hauls it back up to guard (the censer: the little bell
  // swings down and under, and he reels the chain in).
  const HAUL: Key<BwPose>[] = cen
    ? [
        { at: 0, pose: { ...bashEnd } },
        { at: 0.3, pose: { fh: [58, 42], ca: -104, cl: 16, lean: 9 }, ease: ease.out },
        { at: 0.62, pose: { fh: [57.6, 42.5], ca: -84, cl: 10, lean: 5 }, ease: ease.inOut },
        { at: 1, pose: { ...base }, ease: ease.inOut },
      ]
    : [
        { at: 0, pose: { ...bashEnd } },
        { at: 0.25, pose: { lean: 21, crouch: 3, nh: [66, 50.4], rot: 36 }, ease: ease.out },
        { at: 0.6, pose: { lean: 9, crouch: 1.6, nh: [62, 47], rot: 14, nf: [1.5, 0] }, ease: ease.inOut },
        { at: 1, pose: { ...base }, ease: ease.inOut },
      ];
  const recover = sample(base, HAUL, frames(6, true)).map((q, i) => draw({ ...q, wisp: cen && i > 3 ? i / 6 : -1 }));

  // Death: he sags, sinks to his knees as the bell drops ringing on the cloud, and topples forward onto his face.
  const DEATH: Key<BwPose>[] = [
    { at: 0, pose: { lean: 4, crouch: 1, head: [-0.4, 0.4], bx: -0.6 } },
    { at: 0.3, pose: { lean: 10, crouch: 6, head: [0.2, 0.8], ff: [-2, 0], drop: cen ? [61, 59.5, 88] : [63, 56.2, 88], fh: [43, 54], nh: [57, 52] }, ease: ease.out },
    { at: 0.55, pose: { lean: 18, crouch: 11, head: [0.4, 1], nh: [58, 56] }, ease: ease.inOut },
    { at: 0.8, pose: { lean: 52, crouch: 13, bx: 1, nh: [60, 58], fh: [53, 59] }, ease: ease.in },
    { at: 1, pose: { lean: 78, crouch: 14, bx: 2, nh: [62, 60], fh: [57, 61] }, ease: ease.out },
  ];
  const death = sample(base, DEATH, frames(6, true)).map(draw);

  return { idle, move, block, toll, ring, hum, windup, attack, recover, death };
}

/** Struck (gear-free, the bell's look): rocked back on his heels, then gathering himself. */
function hurtClip(): Clip {
  const gear: Gear = { censer: false, armed: false };
  return [
    paint({ ...BASE, lean: -5, crouch: 1, bx: -1.2, head: [-0.8, 0], ff: [-1.4, 0], nh: [55, 45], fh: [40.5, 49], flut: -1 }, gear),
    paint({ ...BASE, lean: -1, crouch: 0.6, bx: -0.5, head: [-0.3, 0], nh: [56.5, 45] }, gear),
  ];
}

const clips: Record<string, Clip> = {};
for (const [k, v] of Object.entries(clipsFor(false))) clips[k] = v;
for (const [k, v] of Object.entries(clipsFor(true))) clips[`${k}Censer`] = v;
clips['hurt'] = hurtClip();

const sheet: GridSheet = { id: 'spades-bell-warden', palette, frameW: W, frameH: H, clips };

export default sheet;
