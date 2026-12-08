/**
 * Wraith (P3-SP-T05, ♠ flitter S, 16×16 hurtbox; the user: "i would also like the creatures to be mystical"): a
 * tattered ink shroud, facing right: a peaked hood with a pale porcelain mask in its dark (a hairline crack, a thin
 * mouth slit, two crimson eye points), a violet rune burning at its heart over a pearl soul-light, two ragged sleeves
 * ending in long bone-white claws, and a hem that frays into three trailing strands of wisp; the strands' ends fade
 * out in a 1-px ordered dither (never alpha). Ink body, ink outline: the darkest thing on the white cloud, lit by its
 * mask, claws and rune.
 *
 * 56×48 frames; its middle on the frame's centre column (28), the body's bottom (the hitbox's) on row 36: the frame
 * sits 12 px low (the def's `origin`), the room around is the tail, the raised claws and the lunge's smear. Each frame
 * is painted from a pose (`WrPose`) with the animation kit (`assets/core/animkit.ts`): the hood and the shroud are a
 * rigid set of signed-distance parts tilted about the middle (`lean`; re-drawn, never rotated pixels), the strands
 * hung from the hem in frame space (they trail and wave), the arms by two-bone IK to the hands, the claws drawn from
 * the forearm's line; then the outline, the eyes, the glint and the dither.
 * Clips (the def's fps fit the brain's ticks): `idle` 8 (a float bob, the strands waving, the rune breathing), `move`
 * 8 (leaning into the drift, the strands streaming), `windup` 12 (the rear-back: it draws up and back, the claws
 * raised behind it, the eyes flaring; the glint on the near claws last), `attack` 4 (the lunge: stretched forward,
 * claws thrust, a pale smear of the claws' sweep behind them), `recover` 8 (spent: it sags, the rune dim, then gathers),
 * `vanish` 4 → `intangible` 6 → `reform` 4 (it dithers out to a shimmering violet outline, only the eyes and the rune
 * left, and back), `hurt` 3, `death` 8 (it unravels into falling strands, the mask cracks and drops, the soul rises).
 * 15 colours: `SPADES` ink ×4, violet ×2, shadow, cloud ×3, pearl ×2, crimson ×2 + the glint. Drawn new.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, linePoints, rad, ramp, sample, sdf, type Key, type Sdf } from '../../core/animkit.ts';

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
  /** Body offset (px) and lean (degrees, + forward) about its middle. */
  bx: number;
  by: number;
  lean: number;
  /** The strands: their wave's phase (0–1 a cycle), how far they stream back and how far they hang (px). */
  wave: number;
  trail: number;
  droop: number;
  /** Hand targets (rest-frame px; they lean with the body) and the claws' curl (0 spread … 1 hooked). */
  nh: readonly number[];
  fh: readonly number[];
  curl: number;
  /** The rune's soul-light (0 dim … 1 … 2 flaring) and the eyes (0 out … 1 … 2 flaring). */
  soul: number;
  eye: number;
  /** The lunge's smear (0 none … 1 full) and the glint on the near claws. */
  smear: number;
  glint: boolean;
  /** The near arm drawn back behind the shroud (the rear-back). */
  nback: boolean;
  /** Faded toward the violet outline (0 solid … 1 outline only); the outline's shimmer step. */
  ghost: number;
  shim: number;
  /** Death: unravelled (0 … 1), the mask dropped (px), the soul risen (px). */
  unravel: number;
  mdrop: number;
  rise: number;
};

export const REST: WrPose = {
  bx: 0, by: 0, lean: 4, wave: 0, trail: 0, droop: 0, nh: [CX + 6, CY + 5], fh: [CX + 3, CY + 6], curl: 0.35,
  soul: 1, eye: 1, smear: 0, glint: false, nback: false, ghost: 0, shim: 0, unravel: 0, mdrop: 0, rise: 0,
};

const NEAR_SH: Pt = [CX + 3, CY - 1];
const FAR_SH: Pt = [CX - 2, CY - 1.5];
const ARM = [5.6, 5.4] as const;
const MASK: Pt = [CX + 3.4, CY - 5];
const HEART: Pt = [CX + 1, CY + 1];
/** The ordered dither (4×4 Bayer). */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;
const keepAt = (x: number, y: number, fade: number): boolean => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16 >= fade;

const h01 = (a: number, b: number): number => {
  let x = (a * 374761393 + b * 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

/** The body's frame: rest-frame points to the frame (lean about the middle, then the offset), and shapes likewise. */
function body(p: WrPose) {
  const a = rad(p.lean);
  const cs = Math.cos(a);
  const sn = Math.sin(a);
  const ox = CX + p.bx;
  const oy = CY + p.by;
  return {
    to: (x: number, y: number): Pt => [ox + (x - CX) * cs - (y - CY) * sn, oy + (x - CX) * sn + (y - CY) * cs],
    inBody: (s: Sdf): Sdf => (x, y) => {
      const dx = x - ox;
      const dy = y - oy;
      return s(CX + dx * cs + dy * sn, CY - dx * sn + dy * cs);
    },
  };
}

/** One strand of wisp: points from its root back and down, waving; radius tapers from `r0`. */
function strand(root: Pt, back: number, down: number, phase: number, amp: number, n = 9): Pt[] {
  const out: Pt[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const w = Math.sin((phase + t * 0.85) * Math.PI * 2) * amp * t;
    out.push([root[0] - t * back, root[1] + t * down + w]);
  }
  return out;
}

const chain = (pts: readonly Pt[], r0: number, r1: number): Sdf =>
  sdf.union(...pts.slice(1).map((q, k) => {
    const a = pts[k]!;
    const t0 = k / (pts.length - 1);
    const t1 = (k + 1) / (pts.length - 1);
    return sdf.capsule(a[0], a[1], q[0], q[1], r0 + (r1 - r0) * t0, r0 + (r1 - r0) * t1);
  }));

/** Paints one wraith frame. */
function paint(p: WrPose): string[] {
  const cv = new Canvas(W, H);
  const b = body(p);
  const T = (q: readonly number[]): Pt => b.to(q[0]!, q[1]!);
  const shroud = ramp([K1, K2, K3], { cuts: [0.4, 0.74], rim: K3 });
  // The strands from the hem, in frame space (they trail behind whatever the lean).
  const hem = T([CX - 0.5, CY + 5]);
  const strands: Pt[][] = [
    strand(hem, 11 + p.trail, 7 + p.droop, p.wave, 2),
    strand(T([CX + 3.5, CY + 5.5]), 4 + p.trail * 0.5, 6 + p.droop * 0.7, p.wave + 0.3, 1.2, 6),
    strand(T([CX - 4, CY + 3.5]), 9 + p.trail * 1.1, 3 + p.droop * 0.5, p.wave + 0.55, 1.6, 7),
  ];
  // The far sleeve, behind the shroud.
  const arm = (sh: Pt, hand: readonly number[], near: boolean): { e: Pt; h: Pt } => {
    const [sx, sy] = T(sh);
    const [tx, ty] = T(hand);
    const k = ik(sx, sy, tx, ty, ARM[0], ARM[1], near ? 1 : -1);
    const tone = near ? ramp([K1, K2, K3], { cuts: [0.45, 0.8] }) : ramp([O, K1], { cuts: [0.6] });
    cv.part(sdf.smooth(0.8, sdf.capsule(sx, sy, k.jx, k.jy, 1.7, 1.3), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.3, 1.1)), tone, { depth: 1.5, contour: near ? O : 0 });
    return { e: [k.jx, k.jy], h: [k.ex, k.ey] };
  };
  const far = arm(FAR_SH, p.fh, false);
  const back = p.nback ? arm(NEAR_SH, p.nh, true) : null;
  // The shroud: the strands, the hanging body, the peaked hood (the point flops back).
  cv.part(sdf.union(chain(strands[2]!, 2.2, 0.4), chain(strands[1]!, 2, 0.4)), ramp([O, K1, K2], { cuts: [0.35, 0.8] }), { depth: 2 });
  const torso = b.inBody(sdf.smooth(2.5, sdf.ellipse(CX, CY + 1, 6.6, 5.6), sdf.ellipse(CX + 1, CY - 4.5, 5.4, 5.8), sdf.capsule(CX - 1, CY - 9, CX - 4.5, CY - 12, 1.6, 0.4)));
  cv.part(sdf.smooth(2, torso, chain(strands[0]!, 4.4, 0.5)), shroud, { depth: 3 });
  // The hood's dark mouth, the mask in it.
  const [mx, my] = T(MASK);
  if (p.mdrop === 0) {
    cv.part(b.inBody(sdf.ellipse(MASK[0] - 0.2, MASK[1] + 0.2, 3.6, 4.4)), (l) => (-l.d < 0.9 ? O : V0), { depth: 1 });
    cv.part(b.inBody(sdf.ellipse(MASK[0], MASK[1], 2.5, 3.3)), ramp([S2, C2, C3, WH], { cuts: [0.25, 0.55, 0.85] }), { depth: 2 });
  }
  // The rune at its heart: a violet diamond over the pearl soul-light.
  const [hx, hy] = T(HEART);
  const rune = (x: number, y: number, s: number): void => {
    const X = Math.round(x - 0.5);
    const Y = Math.round(y - 0.5);
    const arm4 = s < 0.5 ? V0 : V1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) cv.set(X + dx, Y + dy, arm4);
    cv.set(X, Y, s < 0.5 ? V0 : s < 1.5 ? P2 : WH);
    if (s >= 1.5) for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) cv.set(X + dx, Y + dy, s >= 1.8 ? P1 : V0);
  };
  // The near sleeve over the shroud, then the claws.
  const near = back ?? arm(NEAR_SH, p.nh, true);
  // The rune's light shows through the sleeve.
  if (p.rise === 0) rune(hx, hy, p.soul);
  const tips: Pt[] = [];
  const claws = (e: Pt, h: Pt, len: number, glint: boolean): Pt => {
    const base = Math.atan2(h[1] - e[1], h[0] - e[0]);
    let tip: Pt = h;
    [-0.6, 0, 0.6].forEach((da, i) => {
      const a0 = base + da * (1 - p.curl * 0.35);
      const half = len * 0.5;
      const [x1, y1] = [h[0] + Math.cos(a0) * half, h[1] + Math.sin(a0) * half];
      const a1 = a0 + p.curl * 0.9;
      const [x2, y2] = [x1 + Math.cos(a1) * (len - half), y1 + Math.sin(a1) * (len - half)];
      cv.line(h[0], h[1], x1, y1, (t) => (t < 0.5 ? S2 : C2));
      cv.line(x1, y1, x2, y2, (t) => (t > 0.6 ? WH : C3));
      if (i === 1) tip = [x2, y2];
      if (glint || len > 5) tips.push([x2, y2]);
    });
    return glint ? tip : h;
  };
  claws(far.e, far.h, 4.6, false);
  const tip = claws(near.e, near.h, 6.2, p.glint);
  // The smear: a pale crescent of the claws' sweep, behind the thrust hands (the lunge).
  // Death: it unravels from the hem up in strands that slide down, the mask falling cracked, the soul rising.
  if (p.unravel > 0) {
    const src = cv.px.slice();
    cv.px.fill(0);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = src[y * W + x]!;
        if (!v) continue;
        const u = h01(x >> 1, 7);
        const gone = ((CY + 14 - y) / 30) * 0.55 + u * 0.45 < p.unravel * 1.15;
        if (gone) continue;
        const slide = Math.round(p.unravel * p.unravel * (4 + u * 8));
        cv.set(x, y + slide, v);
      }
  }
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The smear (the lunge): violet trails of the claws' light streaming back from each near claw's tip, dithering out.
  if (p.smear > 0) {
    const L = 4 + 10 * p.smear;
    const a = rad(p.lean * 0.4);
    for (const [k, [tx, ty]] of tips.entries()) {
      const len = L * (k === 1 ? 1 : 0.75);
      const pts = linePoints(Math.round(tx - 0.5), Math.round(ty - 0.5), Math.round(tx - 0.5 - Math.cos(a) * len), Math.round(ty - 0.5 - Math.sin(a) * len));
      pts.forEach(([x, y], n) => {
        const t = n / Math.max(1, pts.length - 1);
        if (n === 0 || cv.get(x, y) !== 0) return;
        if (t > 0.5 && !keepAt(x, y, (t - 0.5) / 0.5)) return;
        cv.set(x, y, t < 0.3 ? C3 : t < 0.6 ? V1 : V0);
      });
    }
  }
  // The fallen mask (death): cracked through, sliding down.
  if (p.mdrop > 0) {
    const m = new Canvas(W, H);
    m.part(sdf.ellipse(mx, my + p.mdrop, 2.5, 3.3), ramp([S2, C2, C3, WH], { cuts: [0.25, 0.55, 0.85] }), { depth: 2 });
    m.line(mx - 0.5, my + p.mdrop - 3, mx + 0.5, my + p.mdrop + 3, S2);
    m.outline(O);
    cv.over(m);
  }
  // The mask's hairline crack and mouth slit; the eye points.
  if (p.mdrop === 0) {
    const px = (q: Pt, col: number, only = true): void => {
      const X = Math.round(q[0] - 0.5);
      const Y = Math.round(q[1] - 0.5);
      if (!only || cv.get(X, Y) !== 0) cv.set(X, Y, col);
    };
    px(T([MASK[0] - 0.6, MASK[1] - 2.6]), S2);
    px(T([MASK[0] + 0.4, MASK[1] + 2]), S2);
    px(T([MASK[0] + 1.4, MASK[1] + 2]), S2);
    if (p.eye > 0) {
      for (const dx of [-0.5, 1.6]) {
        px(T([MASK[0] + dx, MASK[1] - 0.4]), p.eye >= 1.6 ? WH : CR);
        if (p.eye >= 1.6) px(T([MASK[0] + dx, MASK[1] + 0.6]), CR);
        else if (p.eye >= 1) px(T([MASK[0] + dx, MASK[1] + 0.6]), CR0);
      }
    }
  }
  // The soul rising free (death): the rune, brightening.
  if (p.rise > 0) rune(hx, hy - p.rise, 2);
  // The strands' ends fade out in the ordered dither (and the whole wraith, fading in death).
  const all = strands.map((s, i) => ({ s, start: i === 0 ? 0.45 : 0.3 }));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = cv.get(x, y);
      if (!v || v === CR || v === WH || v === P2) continue;
      let best = Infinity;
      let fade = 0;
      for (const { s, start } of all)
        s.forEach((q, k) => {
          const d = (q[0] - x - 0.5) ** 2 + (q[1] - y - 0.5) ** 2;
          if (d < best) {
            best = d;
            fade = Math.max(0, (k / (s.length - 1) - start) / (1 - start));
          }
        });
      // Only the strands: never the body's own pixels near the hem.
      const [bx0, by0] = T([CX, CY]);
      if ((x + 0.5 - bx0) ** 2 + (y + 0.5 - by0) ** 2 < 49) fade = 0;
      if (p.unravel > 0.5) fade = Math.max(fade, (p.unravel - 0.5) * 1.6);
      if (fade > 0 && !keepAt(x, y, fade * 0.95)) cv.set(x, y, 0);
    }
  // Faded: only a shimmering violet outline, the eyes and the rune (the inside dithers away as it goes).
  if (p.ghost > 0) {
    const src = cv.px.slice();
    const at = (x: number, y: number): number => (x >= 0 && y >= 0 && x < W && y < H ? src[y * W + x]! : 0);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = at(x, y);
        // The eyes and the rune keep (the rune's pixels lie within 2 px of the heart); everything else goes.
        if (!v || v === CR || v === CR0 || (Math.abs(x + 0.5 - hx) <= 2.6 && Math.abs(y + 0.5 - hy) <= 2.6 && (v === V0 || v === V1 || v === P2 || v === WH || v === P1))) continue;
        const edge = !at(x + 1, y) || !at(x - 1, y) || !at(x, y + 1) || !at(x, y - 1);
        if (edge) {
          if (p.ghost >= 0.5) cv.set(x, y, (x + y + p.shim) % 7 === 0 ? 0 : (x + y + p.shim) % 7 < 4 ? V1 : V0);
        } else if (!keepAt(x, y, p.ghost)) cv.set(x, y, 0);
      }
  }
  if (p.glint) {
    const X = Math.round(tip[0] - 0.5);
    const Y = Math.round(tip[1] - 0.5);
    cv.set(X, Y, WH);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) cv.set(X + dx, Y + dy, GL);
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) if (!cv.get(X + dx, Y + dy)) cv.set(X + dx, Y + dy, GL);
  }
  return cv.rows();
}

function clips(): Record<string, Clip> {
  const loop = (n: number, f: (t: number, i: number) => Partial<WrPose>): Clip => frames(n).map((t, i) => paint({ ...REST, ...f(t, i) }));
  const S = (t: number, k = 1): number => Math.sin(t * Math.PI * 2 * k);

  // Idle: a slow float bob (the hands lag it), the strands waving, the rune breathing.
  const idlePose = (t: number): Partial<WrPose> => ({
    by: -1 + S(t) * -1.2, wave: t, soul: 1 + 0.45 * S(t), nh: [CX + 6, CY + 5 + S(t - 0.12) * 1], fh: [CX + 3, CY + 6 + S(t - 0.2) * 1], lean: 4 + S(t) * 1.5,
  });
  const idle = loop(8, idlePose);
  // Move: leaning into the drift, the strands streaming out behind, waving twice as quick.
  const move = loop(8, (t) => ({
    by: -1 + S(t) * -0.8, lean: 12 + S(t) * 1.5, trail: 4 + S(t, 2) * 0.8, droop: -1.5, wave: 2 * t, nh: [CX + 4, CY + 6 + S(t - 0.15) * 0.8], fh: [CX + 1, CY + 6.5], curl: 0.5, soul: 1,
  }));

  // The rear-back: it draws up and back, the claws rise behind it and spread, the eyes flare, the strands curl under;
  // the glint on the near claws on the last frame (tick 54).
  const WIND: Key<WrPose>[] = [
    { at: 0, pose: { ...REST } },
    { at: 0.3, pose: { lean: -3, by: -1, nh: [CX + 1, CY + 4], fh: [CX - 2, CY + 4], nback: true, curl: 0.5, wave: 0.15, droop: 1 }, ease: ease.inOut },
    { at: 0.7, pose: { lean: -9, by: -3, nh: [CX - 8, CY - 3], fh: [CX - 9, CY - 1], curl: 0.1, eye: 1.6, soul: 1.6, droop: 3, trail: -3, wave: 0.3 }, ease: ease.out },
    { at: 1, pose: { lean: -11, by: -3.5, nh: [CX - 9.5, CY - 4], fh: [CX - 10, CY - 1.5], curl: 0, eye: 2, soul: 1.8, droop: 3.5, trail: -3.5, wave: 0.38 }, ease: ease.inOut },
  ];
  const windup = sample(REST, WIND, frames(12, true)).map((q, i) => paint({ ...q, glint: i === 11 }));

  // The lunge: stretched forward, the claws thrust ahead with the smear of their sweep behind, then the follow-through.
  const LUNGE: Partial<WrPose>[] = [
    { lean: 26, by: 0, nh: [CX + 14, CY + 0], fh: [CX + 12, CY + 2], curl: 0.15, trail: 10, droop: -3, smear: 1, eye: 2, soul: 1.6, wave: 0.45 },
    { lean: 24, by: 1, nh: [CX + 15, CY + 2], fh: [CX + 12, CY + 4], curl: 0.3, trail: 9, droop: -2.5, smear: 0.6, eye: 2, soul: 1.4, wave: 0.55 },
    { lean: 19, by: 1.5, nh: [CX + 13, CY + 4], fh: [CX + 10, CY + 5], curl: 0.6, trail: 7, droop: -1.5, smear: 0.25, eye: 1.6, soul: 1.2, wave: 0.65 },
    { lean: 14, by: 2, nh: [CX + 11, CY + 5], fh: [CX + 8, CY + 6], curl: 0.8, trail: 6, droop: -0.5, eye: 1.4, soul: 0.8, wave: 0.75 },
  ];
  const attack = LUNGE.map((q) => paint({ ...REST, ...q }));

  // Spent: it sags low and open, the rune dim (the punish), then gathers itself back to rest.
  const REC: Key<WrPose>[] = [
    { at: 0, pose: { ...REST, ...LUNGE[3] } },
    { at: 0.45, pose: { lean: -2, by: 2.5, nh: [CX + 6, CY + 7], fh: [CX + 3, CY + 7], curl: 0.9, trail: 2, droop: 2, eye: 1, soul: 0.3, wave: 1 }, ease: ease.out },
    { at: 1, pose: { ...REST, wave: 1.25 }, ease: ease.inOut },
  ];
  const recover = sample(REST, REC, frames(8, true)).map((q) => paint(q));

  // Fading: the inside dithers away to a shimmering violet outline (only the eyes and the rune keep), and back.
  const vanish = [0.3, 0.55, 0.8, 1].map((g, i) => paint({ ...REST, ...idlePose(i / 8), ghost: g, shim: i }));
  const intangible = frames(6).map((t, i) => paint({ ...REST, ...idlePose(t), ghost: 1, shim: i, soul: 1.2 + 0.5 * S(t) }));
  const reform = [0.85, 0.6, 0.35, 0.12].map((g, i) => paint({ ...REST, ...idlePose((i + 4) / 8), ghost: g, shim: i + 2 }));

  const hurt = [
    paint({ ...REST, lean: -14, bx: -1, by: -1, nh: [CX - 6, CY + 1], fh: [CX - 7, CY + 2], nback: true, curl: 0.1, eye: 2, trail: 3, wave: 0.2 }),
    paint({ ...REST, lean: -7, bx: -1, nh: [CX + 1, CY + 5], fh: [CX - 2, CY + 5], nback: true, eye: 1.6, trail: 1, wave: 0.3 }),
    paint({ ...REST, lean: 0, wave: 0.4 }),
  ];

  // Death: it arches back, the rune flaring; then it unravels from the hem up, the mask drops cracked, the soul rises.
  const DIE: Key<WrPose>[] = [
    { at: 0, pose: { ...REST, lean: -10, by: -1, nh: [CX - 8, CY - 5], fh: [CX - 9, CY - 3], nback: true, curl: 0, eye: 2, soul: 2 } },
    { at: 0.3, pose: { unravel: 0.28, mdrop: 1, eye: 1.6, rise: 2, droop: 2 }, ease: ease.out },
    { at: 0.62, pose: { unravel: 0.62, mdrop: 5, eye: 0, rise: 7, droop: 4 }, ease: ease.inOut },
    { at: 1, pose: { unravel: 1, mdrop: 10, eye: 0, rise: 13, droop: 5 }, ease: ease.in },
  ];
  const death = sample(REST, DIE, frames(8, true)).map((q, i) => paint({ ...q, wave: i / 8, mdrop: i === 0 ? 0 : q.mdrop, rise: i === 0 ? 0 : q.rise }));

  return { idle, move, windup, attack, recover, vanish, intangible, reform, hurt, death };
}

const sheet: GridSheet = { id: 'spades-wraith', palette, frameW: W, frameH: H, clips: clips() };

export default sheet;
