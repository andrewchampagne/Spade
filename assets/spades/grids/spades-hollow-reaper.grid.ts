/**
 * Hollow Reaper (P3-SP-T19, ♠ Elite L, 28×62 hurtbox; progress/P3-SPADES.md's roster; the user: "monstrous archangel
 * type"): the fallen archangel, facing right. A vast hollow ink robe with nothing in it (its parted front shows the void,
 * the hem in tatters, floating a hand over the cloud), a deep hood framing a cracked porcelain archangel face (`FACE`:
 * serene, a hairline crack over the brow and down the cheek, crimson eyes; stamped upright), a pearl crown of thorns on
 * the hood, wide bell sleeves with pale porcelain hands, four tattered ink wings behind the shoulders (two up, two back
 * and down; each a leaf of coverts and four ragged primaries, the far pair darker) set with five watching eyes, and a
 * vast scythe taller than itself (an ink haft, a long dark crescent with a pearl edge).
 * 176×120 frames: the tatters' tips on the bottom row, the body's centre on the frame's centre column (88); the room
 * round it is the wings and the blade going round. Painted from a pose (`RpPose`) with the animation kit
 * (`assets/core/animkit.ts`); the scythe is re-drawn along its haft's angle (the blade on either side of it, the haft
 * foreshortened as it sweeps past the body), never rotated pixels; then the outline (ink 0), the smears and the glint.
 * Clips (the def's fps fit the brain's ticks): `idle` 6, `move` 6 (the glide), `windup` 8 + `attack` 10 (the combo: drawn
 * back over its shoulder, a cut down in front, a rising backhand), `recover` 6 (spent), `reapWindup` 10 + `reap` 6 +
 * `stuck` 6 (risen on its wings, the scythe overhead, driven down into the cloud, wrenched out), `lineWindup` 10 + `line`
 * 6 (lifted, the blade low behind, swept along the floor in front), `sink` 8 + `rise` 6 (into and out of an ink pool),
 * `hurt` 2, `death` 6 (the face cracks, the empty robe crumples, the scythe falls), and `pool` 8 (the ink pool alone, at
 * the bottom of the frame: the view's flipbook for the pools). 16 colours: `SPADES` ink ×4, shadow ×3, cloud ×3 (the
 * porcelain), crimson ×2, pearl ×2, violet (the pool's sheen, the cracks' light) + the glint. Drawn new.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, polar, rad, ramp, sample, sdf, type Key, type Sdf } from '../../core/animkit.ts';

const W = 176;
const H = 120;
/** The floor: the tatters reach row G − 1. */
const G = 120;
const r = SPADES.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('ink', 0), c('ink', 1), c('ink', 2), c('ink', 3), c('shadow', 0), c('shadow', 1), c('shadow', 2), c('cloud', 1),
  c('cloud', 2), c('cloud', 3), c('crimson', 0), c('crimson', 1), c('pearl', 1), c('pearl', 2), UNIVERSAL.ramps['glint']![0]!, c('violet', 1),
];
const O = 1;
const K1 = 2;
const K2 = 3;
const K3 = 4;
const S0 = 5;
const S1 = 6;
const S2 = 7;
const C1 = 8;
const C2 = 9;
const C3 = 10;
const CR0 = 11;
const CR1 = 12;
const P1 = 13;
const P2 = 14;
const GL = 15;
const V1 = 16;

type Pt = [number, number];

export type RpPose = {
  /** Whole-body offset (px; by < 0 lifts it); the lean about the waist (degrees, + forward). */
  bx: number;
  by: number;
  lean: number;
  /** The hood and face's offset (px). */
  head: readonly number[];
  /** The wings: 0 folded … 1 rest … 1.6 thrown wide; the stir (degrees) and its phase (0–1). */
  wings: number;
  stir: number;
  phase: number;
  /** The near hand on the haft (frame px); the haft's angle from it toward the head (degrees: 0 forward, 90 up). */
  nh: readonly number[];
  ang: number;
  /** The blade's side of the haft: −1 clockwise (the edge down when the haft points forward), +1 the other. */
  bd: number;
  /** The haft's foreshortening (1 full length; small as it sweeps past the body toward the viewer). */
  fw: number;
  /** Both hands on the haft (the far one `grip` px down it), else the far hand hangs at `fh`. */
  two: boolean;
  grip: number;
  fh: readonly number[];
  /** The scythe drawn over the body (else behind it). */
  front: boolean;
  /** The hem swept back (px) and the tatters' wave phase. */
  flut: number;
  wave: number;
  /** The eyes: 1 lit, 1.6 flared, 0 dark. */
  eye: number;
  glint: boolean;
  /** The smear: the blade's path (frame px, flattened x, y …), newest last. */
  trail: readonly number[];
  /** The ink pool under it (0 none … 1 full) and its ripple phase; how far it has sunk into it (0 … 1). */
  pool: number;
  ripple: number;
  sink: number;
  /** Death: the empty robe crumpled (0 … 1), the cracks lit (0 … 1); the scythe dropped at [x, y, angle], or none. */
  crumple: number;
  crack: number;
  drop: readonly number[];
  /** Only the pool (the `pool` clip). */
  bare: boolean;
};

const BASE: RpPose = {
  bx: 0, by: 0, lean: 2, head: [0, 0], wings: 1, stir: 0, phase: 0, nh: [106, 93], ang: 86, bd: -1, fw: 1, two: false, grip: 12,
  fh: [84, 95], front: true, flut: 0, wave: 0, eye: 1, glint: false, trail: [], pool: 0, ripple: 0, sink: 0, crumple: 0, crack: 0,
  drop: [], bare: false,
};

// ---- The body's frame (frame px before the pose).
const HIP: Pt = [88, 98];
const ARM = [13, 13] as const;
const SHOULDER = { near: [99, 78] as Pt, far: [80, 77] as Pt };
const WING_ROOT = { near: [85, 77] as Pt, far: [81, 76] as Pt };
const FACE: Pt = [96, 67];
/** The haft: hand to head and hand to butt (px); the blade's length and its curl back toward the butt (px). */
const HAFT = [46, 30] as const;
const BLADE = 34;
const CURL = 12;
/** The four wings: angle folded and at rest (degrees), length, width; `far` (behind) darker; eyes at these fractions. */
const WINGS = [
  { fold: 96, rest: 122, len: 40, wid: 6, far: true, eyes: [0.62] },
  { fold: 90, rest: 99, len: 47, wid: 6.8, far: false, eyes: [0.42, 0.78] },
  { fold: 230, rest: 194, len: 30, wid: 5, far: true, eyes: [] as number[] },
  { fold: 212, rest: 166, len: 36, wid: 5.8, far: false, eyes: [0.5, 0.85] },
] as const;
/**
 * The face, facing right (stamped upright): a serene archangel in porcelain, three-quarter profile, lit from above-front;
 * a hairline crack from the brow down across the far eye. `o` the hood's void, `c` shade, `m` porcelain, `L` lit, `E`
 * the crimson eyes, `e` their shade, `k` the crack, `n` the closed mouth.
 */
const FACE_ART = ['.oommmLo.', 'ommLkLLLo', 'omcLkLLLL', 'omeEkcLEL', 'omcmkmLLL', 'omcmmkLLm', 'oomcmkmLm', '.omcmmnnc', '.oomcmmmc', '..oocmmc.', '...ooco..'];
const FACE_KEY: Readonly<Record<string, number>> = { o: O, c: C1, m: C2, L: C3, E: CR1, e: CR0, k: S0, n: S1 };

const h01 = (a: number, b: number): number => {
  let x = (a * 374761393 + b * 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};
const unit = (deg: number): Pt => [Math.cos(rad(deg)), -Math.sin(rad(deg))];

function body(p: RpPose) {
  const a = rad(p.lean);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const down = p.sink * 80 + p.crumple * 24;
  const ox = HIP[0] + p.bx;
  const oy = HIP[1] + p.by + down;
  const to = (x: number, y: number): Pt => {
    const dx = x - HIP[0];
    const dy = y - HIP[1];
    return [ox + dx * ca - dy * sa, oy + dx * sa + dy * ca];
  };
  const from = (x: number, y: number): Pt => {
    const dx = x - ox;
    const dy = y - oy;
    return [HIP[0] + dx * ca + dy * sa, HIP[1] - dx * sa + dy * ca];
  };
  const inBody = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    return s(u, v);
  };
  return { to, inBody, down };
}

/** The blade's centre line at t (0 the haft's head → 1 the point) and its width there. */
function bladeAt(hx: number, hy: number, ang: number, bd: number, t: number): [number, number, number] {
  const [dx, dy] = unit(ang + 90 * bd);
  const [ax, ay] = unit(ang);
  const curl = CURL * t * t;
  return [hx + dx * BLADE * t - ax * curl, hy + dy * BLADE * t - ay * curl, 5.2 * (1 - t) ** 0.8 + 0.4];
}

/** The haft's head (frame px) for a hand, angle and foreshortening. */
const headOf = (nh: readonly number[], ang: number, fw: number): Pt => {
  const [ax, ay] = unit(ang);
  return [nh[0]! + ax * HAFT[0] * fw, nh[1]! + ay * HAFT[0] * fw];
};

/** The blade's point (the smear's path) and its glint (on the edge, mid-blade), frame px. */
export function bladePoints(p: Pick<RpPose, 'nh' | 'ang' | 'bd' | 'fw'>): { tip: Pt; glint: Pt } {
  const [hx, hy] = headOf(p.nh, p.ang, p.fw);
  const tip = bladeAt(hx, hy, p.ang, p.bd, 0.94);
  const g = bladeAt(hx, hy, p.ang, p.bd, 0.5);
  const [ax, ay] = unit(p.ang);
  return { tip: [tip[0], tip[1]], glint: [g[0] - ax * g[2] * 0.4, g[1] - ay * g[2] * 0.4] };
}

/** The scythe in the near hand at (x, y): the ink haft, a pearl collar, the dark crescent with its pearl edge. */
function scythe(cv: Canvas, x: number, y: number, ang: number, bd: number, fw: number): void {
  const [ax, ay] = unit(ang);
  const [hx, hy] = headOf([x, y], ang, fw);
  const bx = x - ax * HAFT[1] * fw;
  const by = y - ay * HAFT[1] * fw;
  const steep = Math.abs(hx - bx) < Math.abs(hy - by);
  cv.line(bx, by, hx, hy, K3);
  if (steep) cv.line(bx - 1, by, hx - 1, hy, K1);
  else cv.line(bx, by + 1, hx, hy + 1, K1);
  // The crescent: its back away from the hands, the edge on the inner curve (pearl).
  const N = 16;
  const back: Pt[] = [];
  const edge: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const [px, py, w] = bladeAt(hx, hy, ang, bd, i / N);
    back.push([px + ax * w * 0.5, py + ay * w * 0.5]);
    edge.push([px - ax * w * 0.5, py - ay * w * 0.5]);
  }
  cv.part(sdf.poly([...back, ...[...edge].reverse()]), ramp([K1, K2, S0], { cuts: [0.4, 0.75] }), { depth: 1.8, contour: O });
  for (let i = 2; i <= N; i++) cv.line(edge[i - 1]![0], edge[i - 1]![1], edge[i]![0], edge[i]![1], i < 5 ? P1 : P2);
  cv.part(sdf.circle(hx, hy, 1.9), ramp([P1, P2], { cuts: [0.5] }), { depth: 1 });
}

/** A wing: coverts (a leaf of ink from the root along `deg`) and four ragged primaries fanned toward the trailing edge. */
function wing(root: Pt, deg: number, len: number, wid: number, side: 1 | -1, seed: number): { parts: Sdf[]; edge: (t: number) => Pt } {
  // The coverts: a long leaf from the root, its leading edge straight, the trailing edge bellied toward `side`.
  const [mx, my] = polar(...polar(root[0], root[1], deg, len * 0.36), deg + 90 * side, wid * 0.25);
  const parts: Sdf[] = [sdf.ellipse(mx, my, len * 0.4, wid, -rad(deg))];
  // Three long ragged primaries out of its trailing half, fanned back (one torn short).
  for (const i of [2, 1, 0]) {
    const [ax, ay] = polar(...polar(root[0], root[1], deg, len * (0.42 + i * 0.05)), deg + 90 * side, (i + 0.2) * wid * 0.5);
    const a = deg + side * (6 + i * 15);
    const l = len * (0.66 - i * 0.1) * (0.85 + 0.25 * h01(seed, i)) * (i === 1 ? 0.78 : 1);
    const [tx, ty] = polar(ax, ay, a, l);
    parts.push(sdf.capsule(ax, ay, tx, ty, 2.6, 0.6));
  }
  return { parts, edge: (t) => polar(...polar(root[0], root[1], deg, len * t * 0.72), deg + 90 * side, wid * 0.3) };
}

/** A watching eye in a wing (only over the wing's ink): an ink almond, a pale eyeball, the crimson iris looking ahead. */
function eye(cv: Canvas, x: number, y: number, wide: boolean, shut: boolean): void {
  const inky = (v: number): boolean => v === K1 || v === K2 || v === K3 || v === O;
  if (!inky(cv.get(x, y)) || !inky(cv.get(x + 1, y)) || !inky(cv.get(x - 1, y))) return;
  const art = shut ? ['OOOO'] : wide ? ['.OO.', 'OWCO', 'OWWO', '.OO.'] : ['.OO.', 'OWCO', '.OO.'];
  cv.stamp(x - 1, y - 1, art.join('\n'), { O, W: C3, C: CR1 });
}

/** The ink pool on the floor under it (width by `pool`), its violet sheen moving with `ripple`. */
function inkPool(cv: Canvas, p: RpPose): void {
  if (p.pool <= 0.02) return;
  const rx = 4 + 20 * p.pool;
  const cx = HIP[0] + p.bx;
  const cy = G - 2;
  cv.part(sdf.ellipse(cx, cy, rx, 2.2 + 0.4 * p.pool), (l) => (l.z < 0.34 ? K1 : l.y < cy - 0.6 ? K2 : K1), { depth: 2 });
  // The sheen: a short violet glint sliding along the pool's lip, a pale ripple ring.
  const s = Math.sin(p.ripple * Math.PI * 2);
  const sx = Math.round(cx + s * rx * 0.45);
  for (let dx = -2; dx <= 2; dx++) if (cv.get(sx + dx, cy - 2) !== 0) cv.set(sx + dx, cy - 2, Math.abs(dx) < 2 ? V1 : S1);
  const rr = rx * (0.35 + 0.5 * ((p.ripple * 2) % 1));
  for (const d of [-1, 1]) {
    const x = Math.round(cx + d * rr);
    if (cv.get(x, cy - 1) === K1 || cv.get(x, cy - 1) === K2) cv.set(x, cy - 1, S0);
  }
}

function paint(p: RpPose): string[] {
  const cv = new Canvas(W, H);
  if (p.bare) {
    inkPool(cv, p);
    cv.outline(O);
    return cv.rows();
  }
  const { to, inBody, down } = body(p);
  const armed = p.drop.length === 0;
  const robe = ramp([K1, K2, K3], { cuts: [0.42, 0.76] });
  const robeFar = ramp([O, K1, K2], { cuts: [0.42, 0.78] });
  const pale = ramp([C1, C2, C3], { cuts: [0.38, 0.72] });
  const paleFar = ramp([S2, C1], { cuts: [0.55] });
  const [ax, ay] = unit(p.ang);
  const farHand: Pt = p.two ? [p.nh[0]! - ax * p.grip * p.fw, p.nh[1]! - ay * p.grip * p.fw] : [p.fh[0]!, p.fh[1]! + down];
  const nearHand: Pt = [p.nh[0]!, p.nh[1]! + (armed ? 0 : down)];
  const stir = (i: number): number => p.stir * Math.sin((p.phase + i * 0.21) * Math.PI * 2);
  // ---- The wings behind it all: the far pair first (darker), then the near.
  const eyes: [number, number][] = [];
  const shed = p.crumple;
  for (const far of [true, false])
    WINGS.forEach((w, i) => {
      if (w.far !== far) return;
      const open = p.wings * (1 - shed * 0.6);
      const deg = w.fold + (w.rest - w.fold) * open + stir(i) - (i < 2 ? 1 : -1) * shed * 30;
      const root = to(...(far ? WING_ROOT.far : WING_ROOT.near));
      const a = ((deg % 360) + 360) % 360;
      const side: 1 | -1 = a > 90 && a < 270 ? 1 : -1;
      const g = wing(root, deg, w.len * (1 - shed * 0.25), w.wid, side, i * 7 + 3);
      const shade = far ? ramp([O, K1, K2], { cuts: [0.5, 0.82], rim: S0 }) : ramp([K1, K2, K3], { cuts: [0.4, 0.74], rim: S1 });
      for (const part of g.parts) cv.part(part, shade, { depth: 1.6, contour: O });
      if (shed < 0.5) for (const t of w.eyes) eyes.push(g.edge(t + 0.08));
    });
  // ---- The scythe when behind; the far sleeve and hand.
  if (armed && !p.front) scythe(cv, p.nh[0]!, p.nh[1]!, p.ang, p.bd, p.fw);
  const arm = (sh: Pt, tx: number, ty: number, near: boolean): void => {
    const [sx, sy] = to(sh[0], sh[1]);
    const k = ik(sx, sy, tx, ty, ARM[0], ARM[1], near ? 1 : -1);
    cv.part(sdf.capsule(sx, sy, k.jx, k.jy, 4.6, 4), near ? robe : robeFar, { depth: 2, contour: near ? K1 : 0 });
    // The bell sleeve flares to the wrist; the porcelain hand.
    cv.part(sdf.capsule(k.jx, k.jy, k.ex, k.ey, 4, 5.4), near ? robe : robeFar, { depth: 2, contour: near ? K1 : 0 });
    cv.part(sdf.circle(k.ex + (k.ex - k.jx) * 0.12, k.ey + (k.ey - k.jy) * 0.12, 2.4), near ? pale : paleFar, { depth: 1.2 });
  };
  arm(SHOULDER.far, farHand[0], farHand[1], false);
  // ---- The robe: the skirt hung from the waist in frame space to the hem (crumpled toward the floor in death).
  const fl = p.flut;
  const hem = 113 + p.by * 0.7 + p.sink * 80 + p.crumple * 3;
  const flat = (q: Pt): Pt => [q[0], Math.min(q[1], hem - 3)];
  const wf = flat(to(102, 94));
  const wb = flat(to(74, 94));
  const skirt: Pt[] = [wf, [wf[0] + 7 - fl * 0.3, hem - 1], [wf[0] - 2, hem + 1], [(wf[0] + wb[0]) / 2 - fl * 0.5, hem], [wb[0] + 1 - fl * 0.8, hem + 1], [wb[0] - 7 - fl, hem - 1.5], wb];
  cv.part(sdf.poly(skirt), robe, { depth: 4 });
  // The tatters under the hem, swaying.
  const x0 = wb[0] - 7 - fl;
  const x1 = wf[0] + 7 - fl * 0.3;
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const x = x0 + (x1 - x0) * t;
    const len = 3 + 3 * h01(i, 11) + (p.crumple > 0 ? -2 : 0);
    const sway = Math.sin((p.wave + t * 0.9) * Math.PI * 2) * 1.2 - fl * 0.25;
    cv.part(sdf.capsule(x, hem - 2, x + sway - fl * 0.15, Math.min(G - 0.6, hem + len), 1.7, 0.5), robeFar, { depth: 1 });
  }
  // The parted front: the void inside the hollow robe.
  const [vx0, vy0] = to(100.5, 86);
  cv.part(sdf.poly([[vx0 - 1.2, vy0], [vx0 + 1.4, vy0], [wf[0] + 3 - fl * 0.2, hem - 1], [wf[0] - 2.5, hem]]), () => O, { depth: 1 });
  const torso = sdf.smooth(3, sdf.poly([[77, 76], [99, 75], [104, 84], [102, 96], [75, 96], [72, 84]]));
  cv.part(inBody(torso), robe, { depth: 5, contour: K1 });
  cv.part(inBody(sdf.poly([[99.4, 86], [101.8, 86], [103.2, 95.5], [100.2, 95.5]])), () => O, { depth: 1 });
  const mantle = sdf.smooth(2, sdf.poly([[75, 73], [99, 72], [106, 80], [98, 83.5], [73, 82]]));
  cv.part(inBody(mantle), robe, { depth: 3, contour: O });
  // ---- The hood (a deep cowl draped on the shoulders), its void, the face in it, the crown of thorns on it.
  const hx = FACE[0] + (p.head[0] ?? 0);
  const hy = FACE[1] + (p.head[1] ?? 0);
  const hood = sdf.smooth(2.4, sdf.ellipse(hx - 4, hy - 3, 9.5, 10.5), sdf.capsule(hx - 12, hy + 1, hx - 17, hy + 11, 4.6, 3.4));
  cv.part(inBody(hood), robe, { depth: 3.5, contour: O });
  cv.part(inBody(sdf.ellipse(hx - 0.5, hy - 0.5, 5.6, 7.4)), () => O, { depth: 1 });
  const [fx, fy] = to(hx, hy);
  if (Math.abs(p.lean) <= 40) cv.stamp(Math.round(fx - 0.5) - 4, Math.round(fy - 0.5) - 5, FACE_ART.join('\n'), FACE_KEY);
  // The crown: a pearl band round the hood's brow, seven thorns up out of it (long and short by turns).
  const [kx, ky] = to(hx - 4.5, hy - 11.5);
  if (p.crumple < 0.95) {
    cv.part(sdf.ellipse(kx, ky, 8.4, 2.4, -rad(p.lean) * 0.6), (l) => (l.light > 0.55 ? P2 : P1), { depth: 1.2 });
    for (let k = 0; k < 7; k++) {
      const u = -1 + (2 * k) / 6;
      const bx0 = kx + u * 7.6;
      const by0 = ky - 1 - (1 - u * u) * 0.8;
      const lean = u * 22 + p.lean * 0.6;
      const [tx, ty] = polar(bx0, by0, 90 - lean, k % 2 ? 3 : 5.5);
      cv.line(bx0, by0, tx, ty, k % 2 ? P1 : P2);
    }
  }
  // ---- The scythe over it, the far hand on the haft, the near sleeve and hand over all.
  if (armed && p.front) scythe(cv, p.nh[0]!, p.nh[1]!, p.ang, p.bd, p.fw);
  if (armed && p.two && p.front) cv.part(sdf.circle(farHand[0], farHand[1], 2.4), paleFar, { depth: 1 });
  arm(SHOULDER.near, nearHand[0], nearHand[1], true);
  if (p.drop.length === 3) scythe(cv, p.drop[0]!, p.drop[1]!, p.drop[2]!, -1, 1);
  // ---- Into the pool: nothing under the floor's lip; the pool over its foot.
  if (p.sink > 0) cv.erase((_x, y) => (y > G - 3 ? -1 : 1));
  inkPool(cv, p);
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The watching eyes (shut once the body is half gone), the face's eyes flared or dark, the cracks lit in death.
  for (const [x, y] of eyes) eye(cv, Math.round(x - 0.5), Math.round(y - 0.5), p.eye >= 1.5, p.sink > 0.45 || p.eye <= 0);
  if (Math.abs(p.lean) <= 40) {
    const ex = Math.round(fx - 0.5) - 4;
    const ey = Math.round(fy - 0.5) - 5;
    if (p.eye >= 1.5) for (const [dx, dy] of [[3, 2], [7, 2], [7, 4]] as const) if (cv.get(ex + dx, ey + dy)) cv.set(ex + dx, ey + dy, CR1);
    if (p.eye <= 0) for (const dx of [3, 7]) cv.set(ex + dx, ey + 3, O);
    if (p.crack > 0) for (const [dx, dy] of [[4, 1], [4, 2], [4, 3], [4, 4], [5, 5], [5, 6], [6, 1], [2, 5]] as const) if (cv.get(ex + dx, ey + dy)) cv.set(ex + dx, ey + dy, p.crack > 0.5 ? V1 : S0);
  }
  // The smear: the blade's path since the last frame, pale and broad by it, thinning behind.
  if (p.trail.length >= 4) {
    const pts: Pt[] = [];
    for (let i = 0; i < p.trail.length; i += 2) pts.push([p.trail[i]!, p.trail[i + 1]!]);
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const [x0s, y0s] = pts[i]!;
      const [x1s, y1s] = pts[i + 1]!;
      const age = 1 - (i + 1) / n;
      const steps = Math.max(1, Math.ceil(Math.hypot(x1s - x0s, y1s - y0s) * 1.5));
      for (let st = 0; st <= steps; st++) {
        const x = x0s + ((x1s - x0s) * st) / steps;
        const y = y0s + ((y1s - y0s) * st) / steps;
        if (age > 0.6 && (Math.floor(x) + Math.floor(y)) % 3 === 0) continue;
        const w = age < 0.3 ? 2 : age < 0.6 ? 1.3 : 0.6;
        for (let dy = -w; dy <= w; dy += 0.7)
          for (let dx = -w; dx <= w; dx += 0.7) {
            const X = Math.floor(x + dx);
            const Y = Math.floor(y + dy);
            if (Y < H && Y >= 0 && cv.get(X, Y) === 0) cv.set(X, Y, age < 0.35 ? C3 : P2);
          }
      }
    }
  }
  // The glint on the blade's edge.
  if (p.glint && armed) {
    const at = bladePoints(p).glint;
    const X = Math.floor(at[0]);
    const Y = Math.floor(at[1]);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, -2], [0, 2]] as const)
      cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : Math.abs(dx) > 1 || Math.abs(dy) > 1 ? P2 : C3);
  }
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];
const base = BASE;

/** Poses sampled at `times`; the frames in `smeared` carry the blade's path since the frame before. */
function smear(keys: Key<RpPose>[], times: readonly number[], smeared: readonly number[]): RpPose[] {
  return sample(base, keys, times).map((q, i) => {
    if (!smeared.includes(i)) return { ...q, trail: [] };
    const t0 = i === 0 ? Math.max(0, times[0]! - (times[1]! - times[0]!)) : times[i - 1]!;
    const fine = Array.from({ length: 25 }, (_, j) => t0 + ((times[i]! - t0) * j) / 24);
    return { ...q, trail: sample(base, keys, fine).flatMap((f) => bladePoints(f).tip) };
  });
}

// Idle: a slow float, the wings stirring in a wave, the tatters swaying, the scythe swaying a hair.
const idle = frames(6).map((t) => {
  const b = 0.5 - 0.5 * Math.cos(TAU * t);
  return paint({ ...base, by: Math.round(-1.5 * b), stir: 4, phase: t, wave: t, head: [0, 0.3 * b], nh: [base.nh[0]!, base.nh[1]! - 1.2 * b], ang: base.ang + 1.2 * Math.sin(TAU * t), fh: [base.fh[0]!, base.fh[1]! - 1 * b] });
});

// The glide: leaning in, the hem and tatters streaming back, the wings swept back a little and beating slowly.
const move = frames(6).map((t) => {
  const s = Math.sin(TAU * t);
  return paint({ ...base, lean: 6, by: Math.round(-1 - s), flut: 4 + s, wave: t * 2, wings: 0.9, stir: 6, phase: t, nh: [108, 92 - s], ang: 80, fh: [82, 97] });
});

// The combo's windup (8 frames, the glint on the last at 60): both hands, the scythe drawn back over its shoulder, wings rising.
const WIND: Key<RpPose>[] = [
  { at: 0, pose: {} },
  { at: 20, pose: { two: true, grip: 13, nh: [102, 86], ang: 112, lean: -1, wings: 1.1 }, ease: ease.inOut },
  { at: 44, pose: { nh: [94, 77], ang: 148, lean: -6, wings: 1.25, head: [-0.6, 0], eye: 1.6 }, ease: ease.inOut },
  { at: 60, pose: { nh: [92, 75], ang: 158, lean: -9, wings: 1.35, head: [-1, 0.2], glint: true }, ease: ease.out },
];
const windup = sample(base, WIND, frames(8, true).map((t) => t * 60)).map(paint);
const coil = sample(base, WIND, [60])[0]!;

// The combo (10 frames over 54 ticks at 24 fps): a cut down in front (live 0–12), gathered low, a rising backhand (30–42).
const ATTACK: Key<RpPose>[] = [
  { at: 0, pose: { ...coil, glint: false, eye: 1 } },
  { at: 5, pose: { nh: [114, 92], ang: -24, lean: 12, wings: 1.1, head: [1, 0.5], flut: 3 }, ease: ease.outExpo },
  { at: 15, pose: { nh: [112, 95], ang: -32, lean: 13, flut: 2 }, ease: ease.out },
  { at: 28, pose: { nh: [110, 96], ang: -40, lean: 9, flut: 1 }, ease: ease.inOut },
  { at: 35, pose: { nh: [112, 80], ang: 64, lean: 1, wings: 1.25, head: [0.4, 0], flut: -2 }, ease: ease.outExpo },
  { at: 45, pose: { nh: [108, 84], ang: 78, lean: 2, wings: 1.05, flut: 0 }, ease: ease.out },
];
const atkTimes = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45];
const attack = smear(ATTACK, atkTimes, [1, 7]).map(paint);

// Spent (looped, the punish): sagging, the scythe's butt on the cloud, the wings drooping, breathing hard.
const recover = frames(6).map((t) => {
  const b = 0.5 - 0.5 * Math.cos(TAU * t);
  return paint({ ...base, lean: 7 + b, by: 1, wings: 0.75 + 0.1 * b, stir: 3, phase: t, head: [0.6, 1 + 0.5 * b], nh: [108, 98 + b], ang: 74, fh: [86, 99], wave: t, eye: 0.8 });
});

// The reap's windup (10 frames, the glint at 78): it rises on its wings, the scythe high overhead in both hands.
const REAPW: Key<RpPose>[] = [
  { at: 0, pose: {} },
  { at: 24, pose: { by: -4, wings: 1.3, two: true, grip: 13, nh: [100, 80], ang: 110, lean: -2 }, ease: ease.inOut },
  { at: 54, pose: { by: -9, wings: 1.55, nh: [93, 63], ang: 138, lean: -8, head: [-0.8, 0], eye: 1.6, flut: -2 }, ease: ease.inOut },
  { at: 78, pose: { by: -11, wings: 1.65, nh: [91, 61], ang: 148, lean: -11, head: [-1.2, 0.2], glint: true }, ease: ease.out },
];
const reapWindup = sample(base, REAPW, frames(10, true).map((t) => t * 78)).map(paint);
const reapCoil = sample(base, REAPW, [78])[0]!;

// The reap (6 frames at 40 fps): down by frame 1 (tick 3), the blade buried point-first in the cloud ahead; held.
const REAP: Key<RpPose>[] = [
  { at: 0, pose: { ...reapCoil, glint: false, eye: 1 } },
  { at: 3, pose: { by: 0, nh: [104, 93], ang: 8, lean: 18, wings: 1.2, head: [1.2, 0.8], flut: 4 }, ease: ease.outExpo },
  { at: 9, pose: { nh: [104, 94], ang: 7, lean: 20, wings: 1.1, flut: 3 }, ease: ease.out },
  { at: 15, pose: { nh: [104, 94], ang: 7.5, lean: 19, wings: 1.05, flut: 2 }, ease: ease.inOut },
];
const reap = smear(REAP, [0, 3, 6, 9, 12, 15], [1]).map(paint);
const reapEnd = sample(base, REAP, [15])[0]!;

// Stuck (6 frames over the punish): wrenching the blade out of the cloud, wings beating, then lifting it free.
const STUCK: Key<RpPose>[] = [
  { at: 0, pose: { ...reapEnd, trail: [] } },
  { at: 0.3, pose: { lean: 22, wings: 1.3, nh: [103, 95], ang: 8, by: 1 }, ease: ease.inOut },
  { at: 0.6, pose: { lean: 15, wings: 0.95, nh: [101, 93], ang: 12 }, ease: ease.inOut },
  { at: 1, pose: { lean: 6, wings: 1, nh: [104, 88], ang: 46, by: 0 }, ease: ease.out },
];
const stuck = sample(base, STUCK, frames(6, true)).map(paint);

// The Reaping Line's windup (10 frames, the glint at 90): lifted, wings thrown wide, the blade low behind at the cloud.
const LINEW: Key<RpPose>[] = [
  { at: 0, pose: {} },
  { at: 30, pose: { by: -5, wings: 1.3, two: true, grip: 12, front: false, nh: [92, 97], ang: 176, bd: 1, lean: 4 }, ease: ease.inOut },
  { at: 62, pose: { by: -8, wings: 1.6, nh: [86, 99], ang: 179, lean: 9, head: [0.6, 0.6], eye: 1.6, flut: 2 }, ease: ease.inOut },
  { at: 90, pose: { by: -9, wings: 1.65, nh: [85, 99], ang: 180, lean: 10, glint: true }, ease: ease.out },
];
const lineWindup = sample(base, LINEW, frames(10, true).map((t) => t * 90)).map(paint);
const lineCoil = sample(base, LINEW, [90])[0]!;

// The sweep (6 frames at 30 fps): the blade skims the cloud from behind, past its foot (the haft toward us), to the front.
const LINE: Key<RpPose>[] = [
  { at: 0, pose: { ...lineCoil, glint: false, eye: 1 } },
  { at: 4, pose: { nh: [96, 101], ang: 120, fw: 0.25, front: true, lean: 12 }, ease: ease.linear },
  { at: 8, pose: { nh: [106, 99], ang: -2, bd: -1, fw: 1, lean: 14, flut: 4, head: [1, 0.6] }, ease: ease.out },
  { at: 20, pose: { nh: [106, 99], ang: -1, lean: 13, flut: 2, by: -4 }, ease: ease.out },
];
const line = smear(LINE, [0, 4, 8, 12, 16, 20], [1, 2]).map(paint);

// Into the ink (8 frames, under by tick 56): the pool spreads, it sinks, the wings folding down after it.
const SINK: Key<RpPose>[] = [
  { at: 0, pose: { pool: 0.3 } },
  { at: 16, pose: { pool: 1, sink: 0.08, wings: 0.75, flut: -1, ripple: 0.4 }, ease: ease.out },
  { at: 40, pose: { sink: 0.55, wings: 0.35, ripple: 0.9 }, ease: ease.in },
  { at: 56, pose: { sink: 1, wings: 0.2, ripple: 1.3 }, ease: ease.in },
];
const sink = sample(base, SINK, frames(8, true).map((t) => t * 56)).map(paint);

// Out of the ink (6 frames, up by tick 30): rising from the pool, the wings opening, the pool drawing in behind it.
const RISE: Key<RpPose>[] = [
  { at: 0, pose: { pool: 1, sink: 1, wings: 0.3, ripple: 0 } },
  { at: 18, pose: { sink: 0.3, wings: 0.9, ripple: 0.5, eye: 1.6 }, ease: ease.out },
  { at: 30, pose: { pool: 0.15, sink: 0, wings: 1, ripple: 0.8, eye: 1 }, ease: ease.outBack },
];
const rise = sample(base, RISE, frames(6, true).map((t) => t * 30)).map(paint);

// Struck: rocked back, the wings flaring; then gathering itself.
const hurt = [
  paint({ ...base, lean: -6, bx: -1.2, head: [-0.8, 0], wings: 1.2, nh: [104, 92], ang: 92, flut: -2 }),
  paint({ ...base, lean: -1, bx: -0.5, head: [-0.3, 0], wings: 1.05, nh: [105, 93], ang: 88 }),
];

// Death: the face cracks and the eyes flare, then the empty robe crumples to the cloud, the wings shedding, the scythe falling.
const DEATH: Key<RpPose>[] = [
  { at: 0, pose: { lean: -6, wings: 1.4, eye: 1.6, crack: 0.4, head: [-0.8, 0] } },
  { at: 0.25, pose: { lean: -2, wings: 1.2, crack: 1, eye: 1, drop: [128, 117, 172] }, ease: ease.out },
  { at: 0.55, pose: { crumple: 0.45, lean: 6, eye: 0.6 }, ease: ease.in },
  { at: 0.8, pose: { crumple: 0.85, lean: 10, eye: 0, flut: 3 }, ease: ease.in },
  { at: 1, pose: { crumple: 1, lean: 12, wings: 0.6 }, ease: ease.out },
];
const death = sample(base, DEATH, frames(6, true)).map(paint);

// The pool alone (looped): its sheen sliding, a ripple running out.
const pool = frames(8).map((t) => paint({ ...base, bare: true, pool: 1, ripple: t }));

const clips: Record<string, Clip> = { idle, move, windup, attack, recover, reapWindup, reap, stuck, lineWindup, line, sink, rise, hurt, death, pool };

const sheet: GridSheet = { id: 'spades-hollow-reaper', palette, frameW: W, frameH: H, clips };

export default sheet;
