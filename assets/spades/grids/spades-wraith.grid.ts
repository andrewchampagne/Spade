/**
 * Wraith, the seraph wraith (P3-SP-T05; redrawn P3-SP-T10, the user: "a little more human, or monstrous archangel
 * type"; ♠ flitter S, 16×16 hurtbox): a cracked porcelain face (a hairline crack, two crimson eye points, an ink tear,
 * a thin mouth) in a cowl of ink, wreathed in six wings (a pair up, a pair out, a pair down), ink-black feathers with
 * pearl tips, a violet soul-light burning under the chin and three wisp strands trailing below; the strands' ends fade
 * out in a 1-px ordered dither (never alpha). Ink wings, ink outline: the darkest thing on the white cloud, lit by its
 * face and its soul.
 *
 * 56×48 frames; its middle on the frame's centre column (28), the body's bottom (the hitbox's) on row 36: the frame
 * sits 12 px low (the def's `origin`), the room around is the wings' and the lunge's. Each frame is painted from a pose
 * (`WrPose`) with the animation kit (`assets/core/animkit.ts`): the strands, the six wings (each a leaf of ink rooted
 * behind the face, its trailing edge scalloped into feathers; the far side's darker), the cowl, the face and the soul;
 * then the outline, the eyes, the glint, the smear and the dither.
 * Clips (the def's fps fit the brain's ticks): `idle` 8 (a float bob, the wings stirring in a slow wave, the strands
 * waving, the soul breathing), `move` 8 (leaning into the drift), `windup` 12 (the rear-back: it draws up and back
 * and opens all six wings wide, the lower pair cocked behind it like blades, the eyes flaring; the glint on the near
 * blade's point last), `attack` 4 (the lunge: the lower pair swept forward like blades, a pale smear of their sweep),
 * `recover` 8 (spent: the wings sag, the soul dim, then it gathers), `vanish` 4 → `intangible` 6 → `reform` 4 (it
 * dithers out to a shimmering violet outline, only the eyes and the soul left, and back), `hurt` 3, `death` 8 (the
 * wings shed and fall, the face drops cracked, the soul rises).
 * 15 colours: `SPADES` ink ×4, violet ×2, shadow, cloud ×3, pearl ×2, crimson ×2 + the glint.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, polar, rad, ramp, sample, sdf, type Key, type Sdf } from '../../core/animkit.ts';

const W = 56;
const H = 48;
const CX = 28;
/** The middle at rest (the body's bottom is row 36). */
const CY = 28;
const r = SPADES.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('ink', 0), c('ink', 1), c('ink', 2), c('ink', 3), c('violet', 0), c('violet', 1), c('shadow', 2), c('cloud', 2), c('cloud', 3),
  c('cloud', 4), c('pearl', 1), c('pearl', 2), c('crimson', 1), c('crimson', 0), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const K1 = 2;
const K2 = 3;
const K3 = 4;
const V0 = 5;
const V1 = 6;
const S2 = 7;
const C2 = 8;
const C3 = 9;
const WH = 10;
const P1 = 11;
const P2 = 12;
const CR = 13;
const CR0 = 14;
const GL = 15;

type Pt = [number, number];
type Clip = string[][];

export type WrPose = {
  /** Body offset (px). */
  bx: number;
  by: number;
  /** The wings: 0 wrapped close … 1 rest … 1.6 thrown wide; the stir (degrees) and its phase (0–1). */
  open: number;
  stir: number;
  phase: number;
  /** The lower pair's angles (degrees: 0 ahead, 90 up, 180 behind, 270 down), far and near, and their reach (×). */
  low: readonly number[];
  reach: number;
  /** The strands: their wave's phase, how far they stream back and how far they hang (px). */
  wave: number;
  trail: number;
  droop: number;
  /** The soul-light (0 dim … 1 … 2 flaring) and the eyes (0 out … 1 … 2 flaring). */
  soul: number;
  eye: number;
  /** The lunge's smear (0 none … 1 full) and the glint on the near blade. */
  smear: number;
  glint: boolean;
  /** Faded toward the violet outline (0 solid … 1 outline only); the outline's shimmer step. */
  ghost: number;
  shim: number;
  /** Death: the wings shed (0 … 1), the face dropped (px), the soul risen (px). */
  unravel: number;
  mdrop: number;
  rise: number;
};

export const REST: WrPose = {
  bx: 0, by: 0, open: 1, stir: 0, phase: 0, low: [244, 294], reach: 1, wave: 0, trail: 0, droop: 0,
  soul: 1, eye: 1, smear: 0, glint: false, ghost: 0, shim: 0, unravel: 0, mdrop: 0, rise: 0,
};

/** The face's centre at rest. */
const FACE: Pt = [CX + 2.5, CY - 4.5];
/** The upper and middle pairs: angle wrapped and at rest (degrees), length, width; `far` (the left, behind) darker. */
const WINGS = [
  { fold: 98, rest: 120, len: 13, wid: 2.4, far: true },
  { fold: 82, rest: 62, len: 11, wid: 2.1, far: false },
  { fold: 200, rest: 172, len: 17, wid: 2.7, far: true },
  { fold: -14, rest: 8, len: 13, wid: 2.3, far: false },
] as const;
/** The ordered dither (4×4 Bayer). */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;
const keepAt = (x: number, y: number, fade: number): boolean => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16 >= fade;
const h01 = (a: number, b: number): number => {
  let x = (a * 374761393 + b * 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

/**
 * A wing: coverts (a leaf of ink from the root along `deg`) and three primaries fanned out of it toward the trailing
 * edge (`side` +1 or −1), each its own part so an ink contour parts them; the primaries' tips are returned (pearl).
 */
function wing(root: Pt, deg: number, len: number, wid: number, side: 1 | -1): { parts: Sdf[]; tips: Pt[] } {
  const [mx, my] = polar(root[0], root[1], deg, len * 0.3);
  const parts: Sdf[] = [sdf.ellipse(mx, my, len * 0.34, wid, -rad(deg))];
  const tips: Pt[] = [];
  for (const i of [2, 1, 0]) {
    const [ax, ay] = polar(...polar(root[0], root[1], deg, len * 0.3), deg + 90 * side, (i - 0.6) * wid * 0.55);
    const a = deg + side * i * 13;
    const l = len * (0.7 - i * 0.08);
    const [tx, ty] = polar(ax, ay, a, l);
    parts.push(sdf.capsule(ax, ay, tx, ty, 1.35, 0.6));
    tips.push(polar(ax, ay, a, l - 0.2));
  }
  return { parts, tips };
}

/** One strand of wisp: points from its root back and down, waving. */
function strand(root: Pt, back: number, down: number, phase: number, amp: number, n = 8): Pt[] {
  const out: Pt[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    out.push([root[0] - t * back, root[1] + t * down + Math.sin((phase + t * 0.85) * Math.PI * 2) * amp * t]);
  }
  return out;
}

/** Paints one frame. */
function paint(p: WrPose): string[] {
  const cv = new Canvas(W, H);
  const F: Pt = [FACE[0] + p.bx, FACE[1] + p.by];
  const stir = (i: number): number => p.stir * Math.sin((p.phase + i * 0.17) * Math.PI * 2);
  // The strands, from under the soul, trailing back and down; their ends dither out.
  for (const [k, [dx, dy, back, down]] of ([[-1.5, 8, 11, 10], [0.5, 8.5, 14, 7], [-3, 7.5, 8, 12]] as const).entries()) {
    const pts = strand([F[0] + dx, F[1] + dy], back + p.trail, down + p.droop, p.wave + k * 0.3, 1.4);
    pts.slice(1).forEach((q, j) => {
      const a = pts[j]!;
      const t = j / (pts.length - 1);
      const seg = sdf.capsule(a[0], a[1], q[0], q[1], 1.5 - t * 1.1, 1.5 - (t + 0.12) * 1.1);
      cv.part(seg, (l) => (keepAt(l.x, l.y, Math.max(0, t - 0.45) * 1.6 + p.unravel) ? (l.light > 0.6 ? K2 : K1) : 0), { depth: 1 });
    });
  }
  // The six wings behind the face: the far side's first (darker), the lower pair cocked or swept by the pose.
  const all: { deg: number; len: number; wid: number; far: boolean }[] = WINGS.map((w, i) => {
    const deg = w.fold + (w.rest - w.fold) * p.open + stir(i);
    return { deg: deg - (deg > 90 && deg < 270 ? -1 : 1) * p.unravel * 50, len: w.len, wid: w.wid, far: w.far };
  });
  all.push({ deg: p.low[0]! + stir(4) - p.unravel * 20, len: 13 * p.reach, wid: 2.4, far: true });
  all.push({ deg: p.low[1]! + stir(5) + p.unravel * 20, len: 11 * p.reach, wid: 2.1, far: false });
  const tips: [number, number, number][] = [];
  const order = [...all.keys()].sort((a, b) => Number(all[b]!.far) - Number(all[a]!.far));
  for (const i of order) {
    const w = all[i]!;
    const root = polar(F[0] - 0.5, F[1] + 0.5, w.deg, 2.2);
    // The trailing edge faces down on the upper and middle pairs, out on the lower.
    const a = ((w.deg % 360) + 360) % 360;
    const side: 1 | -1 = a > 90 && a < 270 ? 1 : -1;
    const g = wing(root, w.deg, w.len, w.wid, side);
    const shade = w.far ? ramp([K1, K2], { cuts: [0.62] }) : ramp([K1, K2, K3], { cuts: [0.4, 0.75] });
    for (const part of g.parts) cv.part(part, (l) => (keepAt(l.x, l.y, p.unravel * 1.2) ? shade(l) : 0), { depth: 1.5, contour: O });
    if (p.unravel < 0.5 && p.ghost < 0.2) for (const [x, y] of g.tips) tips.push([x, y, w.far ? P1 : P2]);
  }
  // The cowl of ink behind the face, the face (dropped in death), the soul under the chin.
  const fy = F[1] + p.mdrop;
  if (p.unravel < 0.4) cv.part(sdf.ellipse(F[0] - 0.8, F[1] + 0.2, 5.6, 6.2), ramp([K1, K2], { cuts: [0.7] }), { depth: 2, contour: O });
  cv.part(sdf.smooth(1, sdf.ellipse(F[0], fy, 3.5, 4.3), sdf.ellipse(F[0] + 0.6, fy + 2.4, 2.3, 2.2)), ramp([S2, C2, C3], { cuts: [0.22, 0.55] }), { depth: 3, contour: K1 });
  const sy = F[1] + 7.4 - p.rise;
  const sr = 2 + 0.5 * Math.min(p.soul, 1.6) - (p.rise > 0 ? Math.min(1.4, p.rise / 9) : 0);
  if (p.soul > 0.1 && sr > 0.4) cv.part(sdf.circle(F[0] - 0.5, sy, sr), (l) => (l.z > 0.55 && p.soul >= 0.6 ? (p.soul >= 1.6 ? WH : P2) : l.z > 0.2 ? V1 : V0), { depth: Math.max(1, sr) });
  cv.tidy({ spurs: false });
  cv.outline(O, { skip: new Set([V0, V1, P2, WH]) });
  // Pearl feather tips (on the wings' own ink only; the far side's a shade darker).
  for (const [x, y, col] of tips) {
    const v = cv.get(Math.floor(x), Math.floor(y));
    if (v === K1 || v === K2 || v === K3) cv.set(Math.floor(x), Math.floor(y), col);
  }
  // The face: the hairline crack (violet once it dies), the eyes, the ink tear, the mouth.
  const dot = (x: number, y: number, col: number): void => {
    const X = Math.floor(F[0] + x);
    const Y = Math.floor(fy + y);
    if (cv.get(X, Y)) cv.set(X, Y, col);
  };
  const crack = p.unravel > 0 ? V1 : K1;
  for (const [x, y] of [[-1, -4], [-1, -3], [-0.2, -2], [-0.6, -1]] as const) dot(x, y, crack);
  if (p.mdrop > 0) for (const [x, y] of [[0.2, 0], [1, 1], [0.6, 2], [-1.6, 1], [-2.2, 2]] as const) dot(x, y, V1);
  if (p.eye > 0) {
    const e = p.eye >= 1.6 ? WH : CR;
    for (const ex of [0, 2]) dot(ex, -1, p.glint ? GL : e);
    if (p.eye >= 1.6) for (const ex of [0, 2]) dot(ex, 0, CR);
  } else for (const ex of [0, 2]) dot(ex, -1, CR0);
  dot(0, p.eye >= 1.6 ? 1 : 0, K1);
  dot(0, p.eye >= 1.6 ? 2 : 1, K1);
  dot(1, 3, K1);
  dot(2, 3, K1);
  // The glint on the near lower blade's point (the rear-back's last frame).
  if (p.glint) {
    const w = all[4]!;
    const root = polar(F[0] - 0.5, F[1] + 0.5, w.deg, 2.2);
    const [tx, ty] = polar(root[0], root[1], w.deg, w.len - 1.2);
    const X = Math.round(tx);
    const Y = Math.round(ty);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) cv.set(X + dx, Y + dy, dx || dy ? P2 : GL);
  }
  // The lunge's smear: a pale arc of the lower blades' sweep, behind and below them.
  if (p.smear > 0) {
    for (let a = 200; a <= 330; a += 3) {
      const t = (a - 200) / 130;
      if (t < 1 - p.smear) continue;
      const [x, y] = polar(F[0] - 1, F[1] + 1, a, 13);
      const X = Math.round(x);
      const Y = Math.round(y);
      if (!cv.get(X, Y)) cv.set(X, Y, t > 0.7 ? WH : C2);
      if (t > 0.5 && !cv.get(X, Y - 1)) cv.set(X, Y - 1, C3);
    }
  }
  // Fading to the outline: the inside dithers away, the edge turns a shimmering violet; the eyes and the soul keep.
  if (p.ghost > 0) {
    const src = cv.px.slice();
    const at = (x: number, y: number): number => (x >= 0 && y >= 0 && x < W && y < H ? src[y * W + x]! : 0);
    const keep = new Set([CR, WH, GL, V1, P2]);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = at(x, y);
        if (!v || keep.has(v)) continue;
        const edge = !at(x + 1, y) || !at(x - 1, y) || !at(x, y + 1) || !at(x, y - 1);
        if (edge && v === O) cv.set(x, y, p.ghost < 0.5 ? O : h01(x + p.shim * 3, y) > 0.35 ? V1 : V0);
        else if (!keepAt(x, y, p.ghost * 1.05)) cv.set(x, y, 0);
      }
  }
  return cv.rows();
}

function clips(): Record<string, Clip> {
  const loop = (n: number, f: (t: number, i: number) => Partial<WrPose>): Clip => frames(n).map((t, i) => paint({ ...REST, ...f(t, i) }));
  const S = (t: number, k = 1): number => Math.sin(t * Math.PI * 2 * k);

  // Idle: a slow float bob, the wings stirring in a wave round the face, the strands waving, the soul breathing.
  const idlePose = (t: number): Partial<WrPose> => ({ by: -1 + S(t) * -1.2, wave: t, phase: t, stir: 7, soul: 1 + 0.45 * S(t), low: [244 + S(t) * 5, 294 - S(t) * 5] });
  const idle = loop(8, idlePose);
  // Move: leaning into the drift (the lower pair swept back), the strands streaming, the wings beating quicker.
  const move = loop(8, (t) => ({ by: -1 + S(t) * -0.8, bx: 1, open: 0.85, stir: 9, phase: 2 * t, trail: 4, droop: -1.5, wave: 2 * t, low: [206, 290] }));

  // The rear-back: up and back, all six wings thrown wide, the lower pair cocked behind like blades, the eyes flaring;
  // the glint on the near blade's point on the last frame (tick 54).
  const WIND: Key<WrPose>[] = [
    { at: 0, pose: { ...REST } },
    { at: 0.3, pose: { bx: -1, by: -1, open: 1.2, low: [212, 280], droop: 1, wave: 0.15 }, ease: ease.inOut },
    { at: 0.7, pose: { bx: -3, by: -3, open: 1.55, low: [196, 228], eye: 1.6, soul: 1.6, droop: 3, trail: -3, wave: 0.3, reach: 1.15 }, ease: ease.out },
    { at: 1, pose: { bx: -3.5, by: -3.5, open: 1.65, low: [192, 216], eye: 2, soul: 1.8, droop: 3.5, trail: -3.5, wave: 0.38, reach: 1.2 }, ease: ease.inOut },
  ];
  const windup = sample(REST, WIND, frames(12, true)).map((q, i) => paint({ ...q, glint: i === 11 }));

  // The lunge: thrown forward, the lower pair swept ahead like blades with the smear of their sweep, the rest wrapped.
  const LUNGE: Partial<WrPose>[] = [
    { bx: 4, by: 0, open: 0.55, low: [344, 326], reach: 1.25, trail: 10, droop: -3, smear: 1, eye: 2, soul: 1.6, wave: 0.45 },
    { bx: 5, by: 1, open: 0.5, low: [352, 334], reach: 1.25, trail: 9, droop: -2.5, smear: 0.6, eye: 2, soul: 1.4, wave: 0.55 },
    { bx: 4, by: 1.5, open: 0.6, low: [338, 322], reach: 1.15, trail: 7, droop: -1.5, smear: 0.25, eye: 1.6, soul: 1.2, wave: 0.65 },
    { bx: 3, by: 2, open: 0.7, low: [300, 316], reach: 1.05, trail: 6, droop: -0.5, eye: 1.4, soul: 0.8, wave: 0.75 },
  ];
  const attack = LUNGE.map((q) => paint({ ...REST, ...q }));

  // Spent: the wings sag, the soul dim (the punish), then it gathers itself back to rest.
  const REC: Key<WrPose>[] = [
    { at: 0, pose: { ...REST, ...LUNGE[3] } },
    { at: 0.45, pose: { bx: 0, by: 2.5, open: 0.35, low: [250, 290], trail: 2, droop: 2, eye: 1, soul: 0.3, wave: 1 }, ease: ease.out },
    { at: 1, pose: { ...REST, wave: 1.25 }, ease: ease.inOut },
  ];
  const recover = sample(REST, REC, frames(8, true)).map((q) => paint(q));

  // Fading: the inside dithers away to a shimmering violet outline (only the eyes and the soul keep), and back.
  const vanish = [0.3, 0.55, 0.8, 1].map((g, i) => paint({ ...REST, ...idlePose(i / 8), ghost: g, shim: i }));
  const intangible = frames(6).map((t, i) => paint({ ...REST, ...idlePose(t), ghost: 1, shim: i, soul: 1.2 + 0.5 * S(t) }));
  const reform = [0.85, 0.6, 0.35, 0.12].map((g, i) => paint({ ...REST, ...idlePose((i + 4) / 8), ghost: g, shim: i + 2 }));

  const hurt = [
    paint({ ...REST, bx: -2, by: -1, open: 0.45, low: [236, 290], eye: 2, trail: 3, wave: 0.2 }),
    paint({ ...REST, bx: -1, open: 0.75, eye: 1.6, trail: 1, wave: 0.3 }),
    paint({ ...REST, wave: 0.4 }),
  ];

  // Death: it arches back, wings wide, the soul flaring; then the wings shed and fall, the face drops cracked, the soul
  // rises.
  const DIE: Key<WrPose>[] = [
    { at: 0, pose: { ...REST, bx: -2, by: -1, open: 1.6, low: [200, 230], eye: 2, soul: 2 } },
    { at: 0.3, pose: { unravel: 0.28, mdrop: 1, eye: 1.6, rise: 2, droop: 2 }, ease: ease.out },
    { at: 0.62, pose: { unravel: 0.62, mdrop: 5, eye: 0, rise: 7, droop: 4 }, ease: ease.inOut },
    { at: 1, pose: { unravel: 1, mdrop: 10, eye: 0, rise: 13, droop: 5 }, ease: ease.in },
  ];
  const death = sample(REST, DIE, frames(8, true)).map((q, i) => paint({ ...q, wave: i / 8, mdrop: i === 0 ? 0 : q.mdrop, rise: i === 0 ? 0 : q.rise }));

  return { idle, move, windup, attack, recover, vanish, intangible, reform, hurt, death };
}

const sheet: GridSheet = { id: 'spades-wraith', palette, frameW: W, frameH: H, clips: clips() };

export default sheet;
