/**
 * Scythebearer (P3-SP-T16, ♠ brute L, 32×56 hurtbox; progress/P3-SPADES.md's roster and variant table; the user: "clean
 * up the enemies so they look a little more human"): a towering executioner, facing right. A hulking man in an ink
 * cassock to the ankles (a barrel chest, broad shoulders under a mantle, the hem swinging, the boot toes showing as he
 * walks), the sleeves pushed up over scarred bare forearms (grey skin, pale scar lines), big grey fists.
 *   - `reaper` (base clips): a deep rounded ink hood, a gaunt grey face in its mouth (`FACE`: a heavy brow, crimson eye
 *     points in deep sockets, a long nose, hollow cheeks, a hard mouth; stamped upright, so the lean never smears it, and
 *     turned into the shadow once he falls past 45°); a scythe taller than himself (an ash haft, a long iron crescent
 *     with a pearl edge). The wind draws it round behind him, the blade low at his heels (the glint on its edge last);
 *     the sweep goes up over his back, over his head and down into the cloud in front (smeared); the haul drags it out.
 *   - `headsman` (`…Headsman` clips): a tight pointed executioner's hood with a mask (`MASK`: crimson eye points through
 *     the holes, the grey jaw below); a broad bearded axe on a shorter haft. The raise lifts it high over his head (the
 *     glint on its edge last), the chop drives it down into the cloud in front (smeared), the wrench pulls it free.
 * 160×96 frames, the soles on the bottom row, the body's centre on the frame's centre column (80): the room around is
 * the blade going round (4 tiles from his shoulders). Painted from a pose (`SbPose`) with the animation kit
 * (`assets/core/animkit.ts`): the skirt hung in frame space from the waist; the torso, mantle and hood lean about the
 * hips; the arms by two-bone IK (the far one darker, behind); the weapon re-drawn along its haft's angle (never rotated
 * pixels); then the outline (ink 0), the smears and the glint.
 * Clips per variant (the def's fps fit the brain's ticks): idle 4, move 6, windup 10, attack 6, recover 6, death 6 (to
 * his knees, the weapon dropped on the cloud, over on his face). `hurt` 2 is the reaper's. 15 colours: `SPADES` ink ×4,
 * shadow ×3 (the iron), cloud ×3 (the skin), crimson, bronze ×2 (the haft), pearl (the edge, the smear) + the glint.
 * Drawn new.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, rad, ramp, sample, sdf, type Key, type Sdf } from '../../core/animkit.ts';

const W = 160;
const H = 96;
/** The floor: the soles stand on row G − 1. */
const G = 96;
const r = SPADES.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('ink', 0), c('ink', 1), c('ink', 2), c('ink', 3), c('shadow', 0), c('shadow', 1), c('shadow', 2), c('cloud', 0),
  c('cloud', 1), c('cloud', 2), c('crimson', 1), c('bronze', 0), c('bronze', 1), c('pearl', 2), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const K1 = 2;
const K2 = 3;
const K3 = 4;
const S0 = 5;
const S1 = 6;
const S2 = 7;
const C0 = 8;
const C1 = 9;
const C2 = 10;
const CR = 11;
const B0 = 12;
const B1 = 13;
const P2 = 14;
const GL = 15;

export type SbPose = {
  /** Whole-body offset (px); the lean about the hips (degrees, + forward); the hips' drop (px). */
  bx: number;
  by: number;
  lean: number;
  crouch: number;
  /** The hood and face's offset over the shoulders (px). */
  head: readonly number[];
  /** Near and far boot: [dx from rest, lift] (px). */
  nf: readonly number[];
  ff: readonly number[];
  /** The near fist on the haft (frame px); the haft's angle from it to the head (degrees: 0 forward, 90 up). */
  nh: readonly number[];
  ang: number;
  /** Both hands on the haft (the far fist `grip` px down it toward the butt), else the far fist hangs at `fh`. */
  two: boolean;
  grip: number;
  fh: readonly number[];
  /** The haft drawn over the body (else behind him). */
  front: boolean;
  /** The cassock's hem swinging back (px). */
  flut: number;
  glint: boolean;
  /** The smear: the blade's path (frame px, flattened x, y …), newest last. */
  trail: readonly number[];
  /** Death: the weapon dropped on the cloud at [x, y, angle] (where the near fist held it), or none. */
  drop: readonly number[];
};

export interface Gear {
  readonly axe: boolean;
}

const BASE: SbPose = {
  bx: 0, by: 0, lean: 3, crouch: 0, head: [0, 0], nf: [0, 0], ff: [0, 0], nh: [97, 61], ang: 86, two: false, grip: 12, fh: [72, 71],
  front: true, flut: 0, glint: false, trail: [], drop: [],
};

// ---- The body's frame (frame px before the pose).
const HIP = [80, 68] as const;
const FEET = { near: 86, far: 74 } as const;
const ARM = [11.5, 11.5] as const;
const SHOULDER = { near: [88.5, 51], far: [72.5, 50.5] } as const;
/** The face's middle (rest): the stamp's column 4, row 5. */
const FACE = { cx: 86.5, cy: 43.5 };
/**
 * His face, facing right (stamped upright): a gaunt, hard man in three-quarter profile, grey, lit from above-front.
 * `h` the hood's shadow, `d` shade, `s` the hollows, `m` skin, `L` lit, `W` the nose's light, `b` the heavy brow,
 * `E` the eyes (crimson points in deep sockets), `n` the hard mouth.
 */
const FACE_ART = ['hhhhhhh.', 'hhdmLLLh', 'hdbbbLbb', 'hdEsdLEs', 'hdmsdLLW', 'hdsmmLLL', 'hdsmLmmd', 'hhdnnnnd', '.hdmmmmd', '..hdddd.'];
/** The headsman's mask (`k` cloth, `K` its light, `o` the eye holes, `E` the eyes), the grey jaw under it. */
const MASK_ART = ['hhhhhhh.', 'hkkkKKKh', 'hkkKKKKK', 'hkEokKEo', 'hkkkkKKK', 'hkkkKKKk', 'hkkkkKKk', 'hhdnnnnd', '.hdmmmmd', '..hdddd.'];
const FACE_KEY = { h: K1, d: S2, s: S1, m: C0, L: C1, W: C2, b: S0, E: CR, n: S0, k: K2, K: K3, o: O };
/** The haft: fist to head and fist to butt (px), per weapon. */
const HAFT = { scythe: [44, 16], axe: [31, 14] } as const;
/** The scythe's blade: its length and how far it curls back toward the butt (px). */
const BLADE = 27;
const CURL = 10;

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
  return { to, inBody };
}

/** Screen unit vector for a polar angle (degrees, y up). */
const unit = (deg: number): [number, number] => [Math.cos(rad(deg)), -Math.sin(rad(deg))];

/** The scythe blade's centre line at t (0 the haft's head → 1 the point), and its width there. */
function bladeAt(hx: number, hy: number, ang: number, t: number): [number, number, number] {
  const [dx, dy] = unit(ang - 90);
  const [ax, ay] = unit(ang);
  const curl = CURL * t * t;
  return [hx + dx * BLADE * t - ax * curl, hy + dy * BLADE * t - ay * curl, 3.8 * (1 - t) ** 0.85 + 0.35];
}

/** The axe head's outline in its own frame (u along the edge's way, v up the haft), and its edge. */
const AXE: readonly (readonly [number, number])[] = [[-1.5, 2.2], [3.5, 2.4], [7.5, 6.4], [11.6, 9.2], [13.4, 5], [13.8, 0], [13.2, -5], [11.2, -8.8], [7.4, -7.6], [3.5, -2.6], [-1.5, -2.2]];
const AXE_EDGE: readonly (readonly [number, number])[] = [[11.6, 9.4], [13.2, 5], [13.6, 0], [13, -5], [11.2, -9.2]];

/** Where the blade's working point is (the smear's path) and its glint, frame px. */
export function bladePoints(nh: readonly number[], ang: number, axe: boolean): { tip: [number, number]; glint: [number, number] } {
  const [ax, ay] = unit(ang);
  const L = axe ? HAFT.axe[0] : HAFT.scythe[0];
  const hx = nh[0]! + ax * L;
  const hy = nh[1]! + ay * L;
  if (axe) {
    const [dx, dy] = unit(ang - 90);
    const at = (u: number, v: number): [number, number] => [hx + dx * u + ax * v, hy + dy * u + ay * v];
    return { tip: at(13.6, 0), glint: at(10.6, 2) };
  }
  const tip = bladeAt(hx, hy, ang, 0.94);
  // On the iron itself (over the dark blade it reads on the white cloud too), toward the inner edge.
  const g = bladeAt(hx, hy, ang, 0.6);
  return { tip: [tip[0], tip[1]], glint: [g[0] - ax * g[2] * 0.15, g[1] - ay * g[2] * 0.15] };
}

/** A crisp 2-px haft: a pixel-perfect line in bronze, its shade line beside it (behind, or under). */
function haft(cv: Canvas, x0: number, y0: number, x1: number, y1: number): void {
  const steep = Math.abs(x1 - x0) < Math.abs(y1 - y0);
  cv.line(x0, y0, x1, y1, B0);
  if (steep) cv.line(x0 - 1, y0, x1 - 1, y1, K2);
  else cv.line(x0, y0 + 1, x1, y1 + 1, K2);
}

/** The weapon in the near fist at (x, y), angled `ang`: the ash haft, a bronze collar, the iron blade with its pearl edge. */
function weapon(cv: Canvas, x: number, y: number, ang: number, axe: boolean): void {
  const [fwd, back] = axe ? HAFT.axe : HAFT.scythe;
  const [ax, ay] = unit(ang);
  const hx = x + ax * fwd;
  const hy = y + ay * fwd;
  const iron = ramp([S0, S1, S2], { cuts: [0.42, 0.78] });
  if (axe) {
    const [dx, dy] = unit(ang - 90);
    const at = (u: number, v: number): [number, number] => [hx + dx * u + ax * v, hy + dy * u + ay * v];
    // The back spike and the top spike, then the broad bearded blade.
    cv.part(sdf.poly([at(-1.5, 2), at(-6.5, 0.4), at(-1.5, -1.2)]), iron, { depth: 1 });
    cv.part(sdf.capsule(hx, hy, hx + ax * 5, hy + ay * 5, 1.1, 0.3), iron, { depth: 1 });
    haft(cv, x - ax * back, y - ay * back, hx + ax * 1.5, hy + ay * 1.5);
    cv.part(sdf.poly(AXE.map(([u, v]) => at(u, v))), iron, { depth: 2, contour: S0 });
    for (let i = 1; i < AXE_EDGE.length; i++) {
      const [u0, v0] = AXE_EDGE[i - 1]!;
      const [u1, v1] = AXE_EDGE[i]!;
      const [x0, y0] = at(u0, v0);
      const [x1, y1] = at(u1, v1);
      cv.line(x0, y0, x1, y1, P2);
    }
    cv.part(sdf.circle(hx, hy, 1.6), ramp([B0, B1], { cuts: [0.5] }), { depth: 1 });
    return;
  }
  haft(cv, x - ax * back, y - ay * back, hx, hy);
  // The long crescent: its back toward the haft's head side, the edge on the inner curve (toward the hands).
  const N = 14;
  const backPts: [number, number][] = [];
  const edgePts: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const [bx, by, w] = bladeAt(hx, hy, ang, t);
    backPts.push([bx + ax * w * 0.45, by + ay * w * 0.45]);
    edgePts.push([bx - ax * w * 0.55, by - ay * w * 0.55]);
  }
  cv.part(sdf.poly([...backPts, ...[...edgePts].reverse()]), iron, { depth: 1.6, contour: S0 });
  for (let i = 2; i <= N; i++) cv.line(edgePts[i - 1]![0], edgePts[i - 1]![1], edgePts[i]![0], edgePts[i]![1], P2);
  cv.part(sdf.circle(hx, hy, 1.7), ramp([B0, B1], { cuts: [0.5] }), { depth: 1 });
}

function paint(p: SbPose, gear: Gear): string[] {
  const cv = new Canvas(W, H);
  const axe = gear.axe;
  const armed = p.drop.length === 0;
  const { to, inBody } = body(p);
  const robe = ramp([K1, K2, K3], { cuts: [0.42, 0.74] });
  const robeFar = ramp([O, K1, K2], { cuts: [0.42, 0.78] });
  const skin = ramp([C0, C1, C2], { cuts: [0.4, 0.76] });
  const skinFar = ramp([S2, C0], { cuts: [0.55] });
  const [ax, ay] = unit(p.ang);
  const farFist: [number, number] = p.two ? [p.nh[0]! - ax * p.grip, p.nh[1]! - ay * p.grip] : [p.fh[0]!, p.fh[1]!];
  /** A sleeve to the elbow, the bare forearm (scarred on the near arm), the fist. */
  const arm = (sh: readonly [number, number], tx: number, ty: number, near: boolean, bend: 1 | -1 = 1): void => {
    const [sx, sy] = to(sh[0], sh[1]);
    const k = ik(sx, sy, tx, ty, ARM[0], ARM[1], bend);
    cv.part(sdf.capsule(sx, sy, k.jx, k.jy, 3.9, 3.3), near ? robe : robeFar, { depth: 2, contour: near ? K1 : 0 });
    cv.part(sdf.capsule(k.jx, k.jy, k.ex, k.ey, 2.7, 2.2), near ? skin : skinFar, { depth: 1.5, contour: near ? C0 : 0 });
    // The pushed-up sleeve's cuff.
    cv.part(sdf.circle(k.jx, k.jy, 3.2), near ? robe : robeFar, { depth: 1 });
    if (near) {
      // Two old scars across the forearm.
      for (const f of [0.42, 0.66]) {
        const mx = k.jx + (k.ex - k.jx) * f;
        const my = k.jy + (k.ey - k.jy) * f;
        const len = Math.hypot(k.ex - k.jx, k.ey - k.jy) || 1;
        const nx = -(k.ey - k.jy) / len;
        const ny = (k.ex - k.jx) / len;
        cv.line(mx - nx * 1.4 - 0.4, my - ny * 1.4, mx + nx * 1.4 + 0.4, my + ny * 1.4, S1);
      }
    }
    cv.part(sdf.circle(k.ex, k.ey, 2.5), near ? skin : skinFar, { depth: 1 });
  };
  const boot = (foot: number, f: readonly number[], near: boolean): void => {
    const x = foot + (f[0] ?? 0) + p.bx * 0.5;
    const y = G - 1.6 - (f[1] ?? 0);
    cv.part(sdf.capsule(x - 1.8, y, x + 3, y + 0.3, 1.6, 1.3), ramp(near ? [O, K2] : [O, K1], { cuts: [0.7] }), { depth: 1 });
  };
  // ---- Behind: the weapon when it is behind him, the far boot, the far arm.
  if (armed && !p.front) weapon(cv, p.nh[0]!, p.nh[1]!, p.ang, axe);
  boot(FEET.far, p.ff, false);
  arm(SHOULDER.far, farFist[0], farFist[1], false);
  // ---- The near boot, the skirt (hung from the waist in frame space to the floor), the torso, the belt, the mantle.
  boot(FEET.near, p.nf, true);
  const wf = to(91.5, 66.5);
  const wb = to(68.5, 66.5);
  const hem = G - 2;
  const fl = p.flut;
  const skirt: [number, number][] = [wf, [wf[0] + 3.4 - fl * 0.3, hem], [(wf[0] + wb[0]) / 2 - fl * 0.5, hem + 0.7], [wb[0] - 3.4 - fl, hem - 0.3 + fl * 0.1], wb];
  cv.part(sdf.poly(skirt), robe, { depth: 3.5 });
  // Two folds down the skirt.
  const mid = (wf[0] + wb[0]) / 2;
  cv.line(mid + 4 - fl * 0.2, (wf[1] + wb[1]) / 2 + 4, mid + 5 - fl * 0.4, hem - 0.6, K1);
  cv.line(mid - 4 - fl * 0.3, (wf[1] + wb[1]) / 2 + 5, mid - 5 - fl * 0.6, hem - 0.6, K1);
  const torso = sdf.smooth(3, sdf.poly([[70, 48.5], [90.5, 48.5], [95.5, 56], [93, 68], [68.5, 68], [66.5, 56.5]]));
  cv.part(inBody(torso), robe, { depth: 5, contour: K1 });
  // The broad belt and its buckle.
  const [b0x, b0y] = to(68.8, 66.4);
  const [b1x, b1y] = to(92.8, 66.4);
  cv.line(b0x, b0y, b1x, b1y, O);
  cv.line(b0x, b0y + 1, b1x, b1y + 1, K1);
  const [bkx, bky] = to(88, 66.4);
  cv.part(sdf.box(bkx, bky + 0.5, 1.4, 1.3), ramp([B0, B1], { cuts: [0.5] }), { depth: 1 });
  const mantle = sdf.smooth(2, sdf.poly([[69.5, 46.5], [91, 45.5], [96, 53.5], [87, 55.8], [67.5, 54.5]]));
  cv.part(inBody(mantle), robe, { depth: 3, contour: O });
  // ---- The hood (the reaper's deep cowl, the headsman's tight point), the face or the mask in it.
  const hx = FACE.cx + (p.head[0] ?? 0);
  const hy = FACE.cy + (p.head[1] ?? 0);
  const hood = axe
    ? sdf.smooth(1.4, sdf.ellipse(hx - 1.6, hy - 0.4, 6, 6.8), sdf.capsule(hx - 3.2, hy - 5, hx - 6.4, hy - 13.5, 3.4, 0.5))
    : sdf.smooth(2, sdf.ellipse(hx - 2.6, hy - 1, 7.8, 8.4), sdf.capsule(hx - 7.5, hy - 3, hx - 10.5, hy + 3.5, 3.4, 2.2));
  cv.part(inBody(hood), robe, { depth: 3.5, contour: O });
  const [fx, fy] = to(hx, hy);
  if (Math.abs(p.lean) <= 45) {
    if (!axe) cv.part(inBody(sdf.ellipse(hx - 0.3, hy + 0.6, 4.7, 5.9)), (l) => (-l.d < 0.9 ? O : K1), { depth: 1 });
    cv.stamp(Math.round(fx - 0.5) - 4, Math.round(fy - 0.5) - 5, (axe ? MASK_ART : FACE_ART).join('\n'), FACE_KEY);
  } else cv.part(inBody(sdf.ellipse(hx - 0.6, hy + 0.6, 3.6, 4.4)), ramp([K1, S0], { cuts: [0.6] }), { depth: 1.4 });
  // ---- The weapon over him, the far fist gripping it, the near arm and fist over all.
  if (armed && p.front) weapon(cv, p.nh[0]!, p.nh[1]!, p.ang, axe);
  if (armed && p.two && p.front) cv.part(sdf.circle(farFist[0], farFist[1], 2.5), skinFar, { depth: 1 });
  arm(SHOULDER.near, p.nh[0]!, p.nh[1]!, true);
  // Death: the weapon dropped on the cloud.
  if (p.drop.length === 3) weapon(cv, p.drop[0]!, p.drop[1]!, p.drop[2]!, axe);
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The smear: the blade's path since the last frame, pale and broad by it, thinning behind.
  if (p.trail.length >= 4) {
    const pts: [number, number][] = [];
    for (let i = 0; i < p.trail.length; i += 2) pts.push([p.trail[i]!, p.trail[i + 1]!]);
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const [x0, y0] = pts[i]!;
      const [x1, y1] = pts[i + 1]!;
      const age = 1 - (i + 1) / n;
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
      for (let st = 0; st <= steps; st++) {
        const x = x0 + ((x1 - x0) * st) / steps;
        const y = y0 + ((y1 - y0) * st) / steps;
        if (age > 0.6 && (Math.floor(x) + Math.floor(y)) % 3 === 0) continue;
        const w = age < 0.3 ? 2 : age < 0.6 ? 1.3 : 0.6;
        for (let dy = -w; dy <= w; dy += 0.7)
          for (let dx = -w; dx <= w; dx += 0.7) {
            const X = Math.floor(x + dx);
            const Y = Math.floor(y + dy);
            if (Y < H && cv.get(X, Y) === 0) cv.set(X, Y, age < 0.35 ? C2 : P2);
          }
      }
    }
  }
  // The glint on the blade's edge.
  if (p.glint && armed) {
    const at = bladePoints(p.nh, p.ang, axe).glint;
    const X = Math.floor(at[0]);
    const Y = Math.floor(at[1]);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, -2], [0, 2]] as const)
      cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : Math.abs(dx) > 1 || Math.abs(dy) > 1 ? P2 : C2);
  }
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];

function clipsFor(axe: boolean): Record<string, Clip> {
  const gear: Gear = { axe };
  const draw = (q: SbPose): string[] => paint(q, gear);
  const base = BASE;
  const smear = (keys: Key<SbPose>[], times: readonly number[], upTo: number): SbPose[] =>
    sample(base, keys, times).map((q, i) => {
      const t0 = i === 0 ? Math.max(0, times[0]! - (times[1]! - times[0]!)) : times[i - 1]!;
      const fine = Array.from({ length: 25 }, (_, j) => t0 + ((times[i]! - t0) * j) / 24);
      return { ...q, trail: i <= upTo ? sample(base, keys, fine).flatMap((f) => bladePoints(f.nh, f.ang, axe).tip) : [] };
    });

  // Idle: a slow, heavy breath, the shoulders rising and falling; the weapon sways a hair in his fist.
  const idle = frames(4).map((t) => {
    const b = 0.5 - 0.5 * Math.cos(TAU * t);
    return draw({ ...base, by: Math.round(b * 0.8 - 0.4), lean: base.lean + 0.8 * b, head: [0.2 * b, 0.4 * b], nh: [base.nh[0]!, base.nh[1]! + 0.6 * b], ang: base.ang + 1.2 * Math.sin(TAU * t), fh: [base.fh[0]!, base.fh[1]! + 0.5 * b] });
  });

  // A heavy, measured walk: long strides under the cassock (the boot toes in turn), the hem swinging, the body dipping
  // on each footfall, the weapon bobbing, the far fist swinging.
  const STRIDE = 5.2;
  const foot = (u0: number): [number, number] => {
    const u = ((u0 % 1) + 1) % 1;
    if (u < 0.5) return [STRIDE - 2 * STRIDE * (u / 0.5), 0];
    const s = (u - 0.5) / 0.5;
    return [-STRIDE + 2 * STRIDE * ease.inOut(s), Math.sin(s * Math.PI) * 1.8];
  };
  const move = frames(6).map((t) => {
    const s = Math.sin(TAU * t);
    const dip = Math.cos(TAU * t * 2);
    return draw({
      ...base, lean: base.lean + 3, by: dip > 0.5 ? 1 : 0, nf: foot(t), ff: foot(t + 0.5), flut: 1.2 + 0.9 * dip, head: [0.4, dip > 0.5 ? 0.5 : 0],
      nh: [base.nh[0]! + 0.8 * s, base.nh[1]! + 0.6 * dip], ang: base.ang - 2.5 * s, fh: [base.fh[0]! - 2 * s, base.fh[1]! - 0.5 * Math.abs(s)],
    });
  });

  // The windup (10 frames, the last the glint). The reaper draws the scythe round behind him in both hands, twisting
  // away, until the blade hangs low at his heels; the headsman lifts the axe high over his head, leaning back.
  const WIND: Key<SbPose>[] = axe
    ? [
        { at: 0, pose: {} },
        { at: 22, pose: { two: true, grip: 9, nh: [93, 56], ang: 100, lean: 1, crouch: 1 }, ease: ease.inOut },
        { at: 58, pose: { grip: 7, nh: [86, 37], ang: 132, lean: -5, head: [-0.8, 0], nf: [2, 0], ff: [-2, 0] }, ease: ease.inOut },
        { at: 90, pose: { nh: [81, 33], ang: 146, lean: -9, crouch: 2, head: [-1.4, 0.4], glint: true }, ease: ease.out },
      ]
    : [
        { at: 0, pose: {} },
        { at: 24, pose: { two: true, grip: 12, nh: [93, 59], ang: 104, lean: 0, crouch: 1 }, ease: ease.inOut },
        { at: 50, pose: { front: false, nh: [78, 62], ang: 168, lean: -6, head: [-0.8, 0.2], nf: [2.5, 0], ff: [-2.5, 0] }, ease: ease.inOut },
        { at: 80, pose: { nh: [69, 65], ang: 204, lean: -11, crouch: 3, head: [-1.6, 0.6] }, ease: ease.inOut },
        { at: 102, pose: { nh: [67, 66], ang: 212, lean: -13, crouch: 3.6, head: [-1.8, 0.7], glint: true }, ease: ease.out },
      ];
  const windAt = axe ? 90 : 102;
  const windup = sample(base, WIND, frames(10, true).map((t) => t * windAt)).map(draw);
  const coil = sample(base, WIND, [windAt])[0]!;

  // The attack (6 frames). The sweep: up over his back, over his head, down into the cloud in front (the blade in front
  // by frame 1), the follow-through low. The chop: the axe driven down into the cloud in front by frame 1, held.
  const ATTACK: Key<SbPose>[] = axe
    ? [
        { at: 0, pose: { ...coil, glint: false, nh: [88, 38], ang: 112, lean: -2, crouch: 1 } },
        { at: 3, pose: { nh: [95, 67], ang: -30, lean: 18, crouch: 5, head: [1, 0.6], nf: [3, 0], flut: 1.8 }, ease: ease.outExpo },
        { at: 9, pose: { nh: [95, 68], ang: -31, lean: 19, crouch: 6, flut: 1.2 }, ease: ease.out },
        { at: 15, pose: { nh: [95, 67.5], ang: -30.5, lean: 18.5, crouch: 5.5 }, ease: ease.inOut },
      ]
    : [
        { at: 0, pose: { ...coil, glint: false, front: true, nh: [76, 52], ang: 160, lean: -6, crouch: 2 } },
        { at: 4, pose: { nh: [97, 47], ang: 96, lean: 2, crouch: 1, head: [0, 0] }, ease: ease.linear },
        { at: 8, pose: { nh: [101, 55], ang: 28, lean: 12, crouch: 2, nf: [3, 0], flut: 1.6 }, ease: ease.linear },
        { at: 12, pose: { nh: [104, 64], ang: -12, lean: 18, crouch: 3.5, head: [1, 0.6], flut: 2 }, ease: ease.out },
        { at: 20, pose: { nh: [103.5, 65], ang: -15, lean: 19, crouch: 4, flut: 1 }, ease: ease.out },
      ];
  const atkTimes = axe ? [0, 3, 6, 9, 12, 15] : [0, 4, 8, 12, 16, 20];
  const attack = smear(ATTACK, atkTimes, axe ? 1 : 3).map(draw);
  const strikeEnd = sample(base, ATTACK, [atkTimes[atkTimes.length - 1]!])[0]!;

  // The haul (6 frames over the punish): the blade dragged up out of the cloud and brought back to his side.
  const HAUL: Key<SbPose>[] = [
    { at: 0, pose: { ...strikeEnd, trail: [] } },
    { at: 0.3, pose: { lean: 21, crouch: 5, nh: axe ? [93, 69] : [101, 67], ang: axe ? -24 : -6 }, ease: ease.out },
    { at: 0.62, pose: { lean: 10, crouch: 2, nh: [97, 60], ang: axe ? 40 : 46, nf: [1.5, 0] }, ease: ease.inOut },
    { at: 1, pose: { ...base, two: true }, ease: ease.inOut },
  ];
  const recover = sample(base, HAUL, frames(6, true)).map((q, i) => draw({ ...q, two: i < 5 }));

  // Death: he sags, sinks to his knees as the weapon drops on the cloud, and topples forward onto his face.
  const DROP = axe ? [118, 92, 178] : [126, 93, 176];
  const DEATH: Key<SbPose>[] = [
    { at: 0, pose: { lean: 6, crouch: 2, head: [-0.4, 0.6], bx: -0.6, two: false } },
    { at: 0.3, pose: { lean: 12, crouch: 9, head: [0.2, 1], ff: [-3, 0], drop: DROP, fh: [74, 76], nh: [96, 74] }, ease: ease.out },
    { at: 0.55, pose: { lean: 20, crouch: 15, head: [0.4, 1.2], nh: [98, 80] }, ease: ease.inOut },
    { at: 0.8, pose: { lean: 52, crouch: 18, bx: 1, nh: [102, 84], fh: [86, 86] }, ease: ease.in },
    { at: 1, pose: { lean: 80, crouch: 19, bx: 2, nh: [106, 88], fh: [92, 89] }, ease: ease.out },
  ];
  const death = sample(base, DEATH, frames(6, true)).map(draw);

  return { idle, move, windup, attack, recover, death };
}

/** Struck (the reaper's look): rocked back on his heels, then gathering himself. */
function hurtClip(): Clip {
  const gear: Gear = { axe: false };
  return [
    paint({ ...BASE, lean: -5, crouch: 1, bx: -1.2, head: [-0.8, 0], ff: [-1.4, 0], nh: [94, 61], ang: 94, fh: [70, 69], flut: -1 }, gear),
    paint({ ...BASE, lean: -1, crouch: 0.6, bx: -0.5, head: [-0.3, 0], nh: [96, 61], ang: 89 }, gear),
  ];
}

const clips: Record<string, Clip> = {};
for (const [k, v] of Object.entries(clipsFor(false))) clips[k] = v;
for (const [k, v] of Object.entries(clipsFor(true))) clips[`${k}Headsman`] = v;
clips['hurt'] = hurtClip();

const sheet: GridSheet = { id: 'spades-scythebearer', palette, frameW: W, frameH: H, clips };

export default sheet;
