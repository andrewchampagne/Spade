/**
 * Tallow Pilgrim (♣ crawler, M 18×30; P3-CL-T25, the user: "add a weird human character into the clubs as well"): a
 * pilgrim who stayed too long at the candle shrines and became candle-tallow. Stooped in a tattered hooded cassock
 * (indigo stone, a lit rim), a rope belt and a satchel on his back hip; his face and hands pale melting wax, two dark
 * eye hollows each with a cyan pinpoint, wax running from his chin and fingertips; three lit wicks burn through the
 * crown of his hood, crusting it with wax. 44×40 frames, facing right; the feet stand on the bottom rows (the outline
 * on the last), the body centred on the frame (the slide's puddle spans the 22 px attack box about the centre).
 *
 * Painted per pose (`PilgrimPose`) on the animation kit: the cassock (a hunched back, a jagged hem) and hood are lit
 * masses sheared by `lean` and squashed by `crouch` about the planted feet; `melt` squashes and spreads the whole
 * figure into its pool (≥ 0.9, or sliding: the puddle, a glowing pool with the cassock's heap and the hood's lump in
 * it, the wicks still burning on the lump and the two eyes peering out of the wax). The arms are two-bone reaches
 * (the near one dangling forward, the far one behind); then a dark outline; then the eyes, the flames (1 px columns,
 * a pale core, sized by `flame`), the drips. Clips (the def's fps fit the brain's ticks): idle 6 (a sway, the wicks
 * flickering, a drop forming on a fingertip and falling), move 8 (a lurching shamble, two dragging steps per loop),
 * windup 10 (66 ticks: he rears, then sags, wax streaming, the wicks flaring tall; the glint on the last), melt 4
 * (10 ticks: he slumps into the pool), attack 6 (the slide: a flowing puddle, a ripple running back over it, the lip
 * bulging, droplets flicked off the smear, the flames streaming back), reform 8 (60 ticks: he rises out of the wax,
 * strands still hanging from his hand to the pool, drops climbing up into him), hurt 3, death 6 (a last flare, then
 * he melts down, the wicks guttering to dark nubs, a cooling stain).
 * 12 colours: `CLUBS` void ×2, stone ×4, amber ×3, biolume, root + the universal glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 44;
const H = 40;
const TAU = Math.PI * 2;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 1), c('void', 2), c('stone', 0), c('stone', 1), c('stone', 2), c('stone', 3), c('amber', 1),
  c('amber', 2), c('amber', 3), UNIVERSAL.ramps['glint']![0]!, c('biolume', 1), c('root', 2),
];
const O = 1;
const V = 2;
const S0 = 3;
const S1 = 4;
const S2 = 5;
const S3 = 6;
const A1 = 7;
const A2 = 8;
const A3 = 9;
const GL = 10;
const B = 11;
const R = 12;
const CLOTH = new Set([S0, S1, S2, S3]);
const WAX = new Set([A1, A2, A3]);

export type PilgrimPose = {
  /** Whole-body offset (px). */
  bx: number;
  by: number;
  /** Lean (px at the hood, + forward) and sag (px of squash over the feet). */
  lean: number;
  crouch: number;
  /** 0 standing → 1 melted (≥ 0.9 draws the puddle); `pool` the wax pooling round his feet (0–1). */
  melt: number;
  pool: number;
  /** The hood's droop (dx, dy px), the near and far hands' offsets from rest (px). */
  head: readonly number[];
  hand: readonly number[];
  far: readonly number[];
  /** Feet: near dx, lift, far dx, lift (px); the hem's flare at its back and front (px). */
  feet: readonly number[];
  hem: readonly number[];
  /** The flames: size (0 out … 1 burning … 2 flaring), a per-wick flicker (px), the tips' lean (px, − back). */
  flame: number;
  fl: readonly number[];
  flean: number;
  /** Wax running (0 … 1 streaming: longer streaks and drips); a drop's phase on a fingertip (0 none; to 0.5 forming, then falling). */
  run: number;
  drip: number;
  /** Flash toward light (hurt); eyes: 3 glinting, 2 lit, 1 dim, 0 none; the windup's glint. */
  pale: number;
  eye: number;
  glint: boolean;
  /** The slide's flowing loop (−1 not sliding, else 0–1); the reform's rising wax (0 none, else 0–1); the death's stain (0–1). */
  slide: number;
  up: number;
  stain: number;
};

const BASE: PilgrimPose = {
  bx: 0, by: 0, lean: 0, crouch: 0, melt: 0, pool: 0, head: [0, 0], hand: [0, 0], far: [0, 0], feet: [0, 0, 0, 0],
  hem: [0, 0], flame: 1, fl: [0, 0, 0], flean: 0, run: 0.2, drip: 0, pale: 0, eye: 2, glint: false, slide: -1, up: 0,
  stain: 0,
};

// ---- The body (frame px before the pose). The ground: the feet's lowest row is 38, the outline takes row 39.
const G = 38.6;
const CX = 22;
const HOOD = { cx: 25.4, cy: 13.8, r: 5 };
/** Wicks along the hood's crown (x; the y follows its top). */
const WICKS = [23, 25.8, 28.6] as const;

type Pt = [number, number];
interface Marks {
  eyes: Pt[];
  mouth: Pt | null;
  wicks: Pt[];
  chin: Pt | null;
  hand: Pt | null;
}

function body(p: PilgrimPose) {
  const sy = (1 - 0.78 * p.melt) * (1 - p.crouch / 34);
  const sx = 1 + 0.32 * p.melt;
  const shear = (yb: number): number => (p.lean * (G - yb)) / (G - 10);
  const to = (x: number, y: number): Pt => [CX + (x - CX) * sx + shear(y) + p.bx, G - (G - y) * sy + p.by];
  const from = (x: number, y: number): Pt => {
    const yb = G - (G - (y - p.by)) / sy;
    return [CX + (x - p.bx - shear(yb) - CX) / sx, yb];
  };
  const inBody = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    return s(u, v);
  };
  return { to, from, inBody, sy };
}

const cloth = (lift: number) => (l: Lit): number => {
  if (l.rim > 0.62 && l.d > -1.1) return S3;
  const v = l.light + lift * 0.5;
  return v > 0.76 ? S2 : v > 0.4 ? S1 : S0;
};
const wax = (lift: number, bias = 0) => (l: Lit): number => {
  const v = l.light + bias + lift * 0.6;
  if (l.rim > 0.6 && l.d > -1.1) return v > 0.45 ? A3 : A2;
  return v > 0.8 ? A3 : v > 0.42 ? A2 : A1;
};

/** Pixels of the canvas in a set, mapped through a test (decals on a part: crusts, belts, streaks). */
function paintWhere(cv: Canvas, on: ReadonlySet<number>, test: (x: number, y: number) => number): void {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!on.has(cv.get(x, y))) continue;
      const col = test(x, y);
      if (col > 0) cv.set(x, y, col);
    }
}

/** A 1-px line drawn only over `on` colours (or anywhere, when `on` is null). */
function streak(cv: Canvas, a: Pt, b: Pt, col: number, on: ReadonlySet<number> | null): void {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.5));
  for (let i = 0; i <= n; i++) {
    const x = Math.floor(a[0] + ((b[0] - a[0]) * i) / n);
    const y = Math.floor(a[1] + ((b[1] - a[1]) * i) / n);
    if (!on || on.has(cv.get(x, y))) cv.set(x, y, col);
  }
}

/** The standing (or slumping) man. */
function figure(cv: Canvas, p: PilgrimPose): Marks {
  const { to, from, inBody, sy } = body(p);
  const lift = p.pale;
  const k = 0.4 + 0.6 * sy;
  const hx = p.head[0] ?? 0;
  const hy = p.head[1] ?? 0;
  // The wax pooling round his feet.
  if (p.pool > 0.02) {
    const rx = 4 + 7.5 * p.pool;
    const ry = 0.9 + 2.6 * p.pool;
    cv.part(sdf.above(sdf.ellipse(CX + 1 + p.bx, G - 0.2, rx, ry), G), wax(lift, -0.1), { depth: 1.4 });
  }
  // The far arm, behind him: a dark sleeve, a shadowed hand.
  const fs = to(19.8, 20.8);
  const ft = to(25.2 + (p.far[0] ?? 0), 28.8 + (p.far[1] ?? 0));
  const fa = ik(fs[0], fs[1], ft[0], ft[1], 4.6 * k, 4.8 * k, 1);
  cv.fill(sdf.smooth(1, sdf.capsule(fs[0], fs[1], fa.jx, fa.jy, 2.1, 2), sdf.capsule(fa.jx, fa.jy, fa.ex, fa.ey, 2, 2.2)), S0);
  cv.part(sdf.ellipse(fa.ex + 0.3, fa.ey + 1, 1.3, 1.5), () => A1, { depth: 1 });
  // Bare wax feet under the hem: the far one in shadow.
  const foot = (i: number, x: number): Sdf => sdf.ellipse(x + (p.feet[i * 2] ?? 0), 37.7 - (p.feet[i * 2 + 1] ?? 0), 2, 1.05);
  cv.part(inBody(foot(1, 19.4)), () => A1, { depth: 1 });
  cv.part(inBody(foot(0, 25)), wax(lift, 0.1), { depth: 1.2 });
  // The cassock: a hunched back, a stooped chest, a long skirt ending in a ragged hem.
  const hb = p.hem[0] ?? 0;
  const hf = p.hem[1] ?? 0;
  const skirt = sdf.poly([
    [16, 24.2], [26.6, 24.2], [29.3 + hf, 37.1], [27.8 + hf * 0.6, 36.2], [26.3, 37.4], [24.5, 36.4], [22.7, 37.4], [20.8, 36.3],
    [18.9, 37.4], [17, 36.4], [15.2 - hb * 0.6, 37.3], [13.3 - hb, 36.6],
  ]);
  const robe = sdf.smooth(2.4, sdf.ellipse(21.3, 21.6, 5.4, 5.2), sdf.circle(18.7, 18.7, 4.4), sdf.circle(24.3, 19.9, 2.8), skirt);
  cv.part(inBody(robe), cloth(lift), { depth: 3.5, contour: O });
  // The rope belt and its hanging end; the satchel on his back hip, its strap across the chest.
  paintWhere(cv, CLOTH, (x, y) => {
    const [u, v] = from(x + 0.5, y + 0.5);
    return v > 24.7 && v < 25.7 && u > 15 && u < 27.5 ? R : 0;
  });
  streak(cv, to(26.3, 25.8), to(26.6, 28.4), R, null);
  streak(cv, to(24.6, 19.5), to(16.6, 25.4), R, CLOTH);
  cv.fill(inBody(sdf.box(15.1, 27.8, 2.3, 2.5, 0, 0.9)), R, { contour: O });
  paintWhere(cv, new Set([R]), (x, y) => {
    const [u, v] = from(x + 0.5, y + 0.5);
    return u < 17.6 && v > 26.4 && v < 27.3 ? O : 0;
  });
  // The hood (its face opening dark), the wax face peering out of it, a wax crust where the wicks burn through.
  const hood = sdf.smooth(1.4, sdf.circle(HOOD.cx + hx, HOOD.cy + hy, HOOD.r), sdf.capsule(23 + hx, 14.4 + hy, 19.8, 18.3, 3.5, 2.8));
  const open = sdf.ellipse(28.6 + hx, 15.4 + hy, 2.9, 3.9);
  cv.part(inBody(sdf.sub(hood, open)), cloth(lift), { depth: 3, contour: S0 });
  cv.fill(inBody(sdf.inter(open, sdf.grow(hood, 0.6))), V);
  cv.part(inBody(sdf.ellipse(29.3 + hx, 16 + hy, 2.9, 3.9)), wax(lift, 0.36), { depth: 2 });
  paintWhere(cv, CLOTH, (x, y) => {
    const [u, v] = from(x + 0.5, y + 0.5);
    if (u < 22 + hx || u > 30 + hx) return 0;
    const top = HOOD.cy + hy - Math.sqrt(Math.max(0, HOOD.r * HOOD.r - (u - HOOD.cx - hx) ** 2));
    return v < top + 1.1 ? A2 : v < top + 2 ? A1 : 0;
  });
  // Wax running: down the hood's back from the crown, from under his chin down the chest.
  const run = p.run;
  streak(cv, to(23.1 + hx, 10.6 + hy), to(22.5 + hx, 12.6 + hy + 1.6 * run), A1, CLOTH);
  streak(cv, to(24.9 + hx, 10.2 + hy), to(24.6 + hx, 11.6 + hy + 1.2 * run), A1, CLOTH);
  streak(cv, to(27.4, 19.6), to(27.2, 21 + 2.4 * run), A1, CLOTH);
  streak(cv, to(25.9, 19.8), to(25.7, 20.6 + 2.8 * run), A1, CLOTH);
  // The near arm: a wide tattered sleeve dangling forward, the pale wax hand below its cuff.
  const ns = to(24.4, 20.6);
  const nt = to(29.8 + (p.hand[0] ?? 0), 28.4 + (p.hand[1] ?? 0));
  const na = ik(ns[0], ns[1], nt[0], nt[1], 4.6 * k, 4.8 * k, 1);
  const sleeve = sdf.smooth(1, sdf.capsule(ns[0], ns[1], na.jx, na.jy, 2.3, 2.1), sdf.capsule(na.jx, na.jy, na.ex, na.ey, 2.1, 2.6));
  cv.part(sleeve, cloth(lift), { depth: 2.2, contour: O });
  const hand: Pt = [na.ex + 0.5, na.ey + 1.3];
  cv.part(sdf.ellipse(hand[0], hand[1], 1.5, 1.7), wax(lift, 0.36), { depth: 1.2, contour: A1 });
  // The anchors drawn after the outline.
  const wicks = WICKS.map((x): Pt => {
    const u = x + hx;
    const top = HOOD.cy + hy - Math.sqrt(Math.max(0, HOOD.r * HOOD.r - (x - HOOD.cx) ** 2));
    return to(u, top);
  });
  return {
    eyes: [to(27.9 + hx, 15 + hy), to(30.6 + hx, 15.1 + hy)],
    mouth: to(29.5 + hx, 17.7 + hy),
    wicks,
    chin: to(30 + hx, 19.6 + hy),
    hand: [hand[0], hand[1] + 1.4],
  };
}

/** The puddle: a glowing pool, the cassock's heap and the hood's lump in it; sliding, a lip, a smear, a ripple. */
function puddle(cv: Canvas, p: PilgrimPose): Marks {
  const sl = p.slide >= 0;
  const ph = sl ? p.slide : 0;
  const flat = p.stain;
  const bob = sl ? 0.45 * Math.sin(TAU * ph) : 0;
  const x0 = CX + p.bx;
  const parts: Sdf[] = [sdf.ellipse(x0, G - 0.2, 11.5 + 1.6 * flat, (sl ? 4.1 : 3.6) * (1 - 0.58 * flat))];
  if (sl) {
    parts.push(sdf.circle(x0 + 10.2, G - 1.9 + bob * 0.5, 3));
    parts.push(sdf.capsule(x0 - 10, G - 0.7, x0 - 17.4 + 1.2 * Math.sin(TAU * ph), G - 0.5, 1.4, 0.6));
  }
  const cool = flat;
  const pool = cv.part(sdf.above(sdf.smooth(1.5, ...parts), G), (l) => {
    const v = l.light - cool * 0.55 + p.pale * 0.5;
    if (l.rim > 0.55 && l.d > -1.1) return v > 0.4 ? A3 : A2;
    return v > 0.8 ? A3 : v > 0.42 ? A2 : A1;
  }, { depth: 1.6 });
  // Its lit surface, and a ripple running back over it as it flows.
  const rip = x0 + 9 - 19 * ph;
  for (let x = 0; x < W; x++)
    for (let y = 0; y < H; y++) {
      if (cv.own[y * W + x] !== pool || cv.get(x, y) === 0) continue;
      if (cool > 0.7) break;
      cv.set(x, y, sl && Math.abs(x + 0.5 - rip) < 1.5 ? GL : A3);
      break;
    }
  const lump = (1 - 0.7 * flat);
  // The cassock's heap, half sunk, and the hood's lump at its front carrying the wicks (crusted with wax).
  const hood: Pt = [x0 + 2.6 + (sl ? 1 : 0), G - (sl ? 3.8 : 3.3) * lump + bob];
  cv.part(sdf.above(sdf.ellipse(x0 - 3.2, G - 2 * lump + bob * 0.6, 4.8, 2.2 * lump), G - 1), cloth(p.pale), { depth: 1.5, contour: O });
  cv.part(sdf.above(sdf.ellipse(hood[0], hood[1], 3.2, 2.6 * lump), G - 1), cloth(p.pale), { depth: 1.6, contour: O });
  const hoodTop = (x: number): number => hood[1] - 2.6 * lump * Math.sqrt(Math.max(0, 1 - ((x - hood[0]) / 3.2) ** 2));
  paintWhere(cv, CLOTH, (x, y) => (y + 0.5 < hoodTop(x + 0.5) + 1.1 && Math.abs(x + 0.5 - hood[0]) < 2.8 ? (cool > 0.6 ? A1 : A2) : 0));
  // Droplets flicked up off the smear (sliding).
  if (sl)
    for (const [o, a, h] of [[0, 12, 4], [0.5, 7, 3]] as const) {
      const q = (ph + o) % 1;
      const x = Math.floor(x0 - a - 4 * q);
      const y = Math.floor(G - 2.5 - h * Math.sin(Math.PI * q));
      if (cv.get(x, y) === 0) cv.set(x, y, q < 0.5 ? A3 : A2);
    }
  const wx = [hood[0] - 2, hood[0], hood[0] + 2];
  return {
    eyes: flat > 0.3 ? [] : [[x0 + 6.6, G - 2.3 + bob * 0.5], [x0 + 8.6, G - 2.1 + bob * 0.5]],
    wicks: wx.map((x): Pt => [x, hoodTop(x)]),
    mouth: null,
    chin: null,
    hand: null,
  };
}

function paint(p: PilgrimPose): string[] {
  const cv = new Canvas(W, H);
  const puddled = p.melt >= 0.9 || p.slide >= 0;
  const m = puddled ? puddle(cv, p) : figure(cv, p);
  // The reform: strands of wax still hanging from his hand to the pool.
  if (p.up > 0 && m.hand) streak(cv, m.hand, [m.hand[0] + 0.4, G - 1.5], A2, null);
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The eyes: dark hollows sagging under a cyan pinpoint.
  if (p.eye > 0)
    m.eyes.forEach(([ex, ey]) => {
      const X = Math.floor(ex);
      const Y = Math.floor(ey);
      if (!WAX.has(cv.get(X, Y))) return;
      cv.set(X, Y, p.eye >= 3 ? GL : p.eye >= 2 ? B : O);
      if (WAX.has(cv.get(X, Y + 1))) cv.set(X, Y + 1, O);
    });
  // A sagging mouth, open in a moan.
  if (m.mouth) {
    const X = Math.floor(m.mouth[0]);
    const Y = Math.floor(m.mouth[1]);
    for (const dy of [0, 1]) if (WAX.has(cv.get(X, Y + dy))) cv.set(X, Y + dy, O);
  }
  // The wicks and their flames: pale cores, amber tips leaning with the motion.
  let tipX = 0;
  let tipY = 0;
  m.wicks.forEach(([wx, wy], i) => {
    const X = Math.floor(wx);
    const Y = Math.floor(wy - 0.3);
    cv.set(X, Y, O);
    const h = Math.min(6, Math.max(0, Math.round(p.flame * (i === 1 ? 3.2 : 2.7) + (p.fl[i] ?? 0))));
    for (let j = 0; j < h; j++) {
      const lean = h > 1 ? Math.round((p.flean * j) / (h - 1)) : 0;
      const col = j === h - 1 ? A2 : j === 0 && h >= 3 ? GL : j === 1 && h >= 5 ? GL : A3;
      cv.set(X + lean, Y - 1 - j, col);
      if (i === 1) ((tipX = X + lean), (tipY = Y - 1 - j));
    }
    if (h >= 5) cv.set(X - (i === 0 ? 1 : 0) + (i === 2 ? 1 : 0), Y - 1, A2);
  });
  // Drips: from the chin and the fingertips, longer as the wax runs; a drop forming and falling.
  const drop = (x: number, y: number, len: number): void => {
    const X = Math.floor(x);
    const Y = Math.floor(y);
    for (let j = 0; j < len; j++) if (cv.get(X, Y + j) === 0 || cv.get(X, Y + j) === O) cv.set(X, Y + j, j === len - 1 ? A3 : A2);
  };
  if (m.chin) drop(m.chin[0], m.chin[1] + 1, Math.round(1 + 2 * p.run));
  if (m.hand) {
    drop(m.hand[0] - 0.8, m.hand[1], Math.round(1 + 2.2 * p.run + (p.drip > 0 && p.drip < 0.5 ? p.drip * 4 : 0)));
    drop(m.hand[0] + 0.9, m.hand[1] - 0.4, Math.round(1 + 1.4 * p.run));
    if (p.drip >= 0.5) {
      const X = Math.floor(m.hand[0] - 0.8);
      const Y = Math.floor(m.hand[1] + 3 + (p.drip - 0.5) * 2 * 7);
      if (cv.get(X, Y) === 0) cv.set(X, Y, A3);
      if (cv.get(X, Y + 1) === 0) cv.set(X, Y + 1, A2);
    }
  }
  // The reform: drops climbing up into him beside his body.
  if (p.up > 0 && !puddled)
    [-6.5, 7.5].forEach((dx, i) => {
      const q = (p.up + i * 0.45) % 1;
      const X = Math.floor(CX + dx);
      const Y = Math.floor(G - 3 - q * 16);
      if (cv.get(X, Y) === 0) cv.set(X, Y, A3);
      if (cv.get(X, Y + 1) === 0) cv.set(X, Y + 1, A2);
    });
  // The windup's glint: a star over the middle flame.
  if (p.glint && tipY > 0)
    for (const [dx, dy] of [[0, 0], [0, -1], [0, -2], [-1, -1], [1, -1]] as const) if (cv.get(tipX + dx, tipY - 1 + dy) === 0) cv.set(tipX + dx, tipY - 1 + dy, GL);
  return cv.rows();
}

// ---- Clips.
const FLICK: readonly (readonly number[])[] = [[0, 1, 0], [1, 0, -1], [0, -1, 1], [-1, 1, 0], [1, 0, 0], [0, 1, -1], [-1, 0, 1], [0, 1, 1]];
const idle = frames(6).map((t, i) =>
  paint({
    ...BASE, lean: 0.5 * Math.sin(TAU * t), crouch: 0.4 + 0.4 * Math.sin(TAU * t + 1), hand: [0.4 * Math.sin(TAU * t - 0.6), 0.3 * Math.sin(TAU * t)],
    fl: FLICK[i]!, flean: Math.round(-0.7 * Math.cos(TAU * t)), drip: t + 0.01,
  }),
);

/** A foot through the shamble (`u` 0–1): planted for the first half (sweeping back), dragged forward low after. */
const STRIDE = 3.5;
const step = (u: number): [number, number] => {
  const w = ((u % 1) + 1) % 1;
  if (w < 0.5) return [STRIDE - (w / 0.5) * 2 * STRIDE, 0];
  const v = (w - 0.5) / 0.5;
  return [-STRIDE + v * 2 * STRIDE, Math.round(Math.sin(v * Math.PI) * 1.2)];
};
const move = frames(8).map((t, i) => {
  const n = step(t);
  const f = step(t + 0.5);
  const half = (t * 2) % 1;
  const s = Math.sin(TAU * t);
  return paint({
    ...BASE,
    by: half >= 0.25 && half < 0.75 ? -1 : 0,
    lean: 1.2 + 0.9 * Math.sin(TAU * t * 2),
    crouch: 0.9 - 0.7 * Math.cos(TAU * t * 2),
    feet: [n[0], n[1], f[0], f[1]],
    hand: [-1.6 * s, 0.6 * Math.cos(TAU * t * 2)],
    far: [1.6 * s, 0],
    hem: [0.9 * Math.max(0, s), 0.9 * Math.max(0, -s)],
    head: [0, 0.4 * Math.max(0, Math.sin(TAU * t * 2))],
    fl: FLICK[i]!, flean: -1, run: 0.25,
  });
});

/** Windup (66 ticks): he rears, then sags, wax streaming, the wicks flaring tall; the glint on the last frame. */
const WINDUP_KEYS: Key<PilgrimPose>[] = [
  { at: 0, pose: {} },
  { at: 0.28, pose: { lean: -1.4, crouch: -1, head: [-0.5, -0.6], hand: [-0.6, -0.8], flame: 1.35, fl: [0, 1, 0], run: 0.35 }, ease: ease.out },
  { at: 0.7, pose: { lean: 1.8, crouch: 3.2, head: [0.8, 1.2], hand: [0.6, 2.6], far: [0.4, 2.2], flame: 1.85, fl: [1, 1, 1], run: 0.8, pool: 0.25 }, ease: ease.inOut },
  { at: 1, pose: { lean: 2.2, crouch: 4.2, head: [1, 1.6], hand: [0.8, 3.4], far: [0.5, 2.8], flame: 2.1, run: 1, pool: 0.42, eye: 3, glint: true }, ease: ease.out },
];
const windup = sample(BASE, WINDUP_KEYS, frames(10, true)).map(paint);

/** The melt (10 ticks): he slumps into his pool, the flames sinking with him. */
const SAG = { head: [1, 1.6], far: [0.5, 2.8], run: 1 } as const;
const melt = [0.25, 0.5, 0.75, 1].map((m) =>
  paint({ ...BASE, ...SAG, melt: m, pool: 0.42 + 0.58 * m, crouch: 4.2 * (1 - m), lean: 2.2 * (1 - m), hand: [0.8, 3.4 + 2 * m], flame: 2.1 - 0.95 * m }),
);

/** The slide: a flowing puddle, the ripple running back, the flames streaming back. */
const attack = frames(6).map((t, i) => paint({ ...BASE, melt: 1, slide: t, flame: 1.15, flean: -1, fl: FLICK[i + 1]! }));

/** The reform (60 ticks): he rises out of the wax, strands hanging from his hand, drops climbing into him. */
const reform = [
  { melt: 1, pool: 1, flame: 0.75, eye: 1 },
  { melt: 0.82, pool: 0.95, flame: 0.8, eye: 1, up: 0.15, hand: [0.4, 5], crouch: 1, lean: 1.5 },
  { melt: 0.64, pool: 0.85, flame: 0.85, up: 0.3, hand: [0.4, 4.5], crouch: 1.5, lean: 1.6 },
  { melt: 0.47, pool: 0.7, flame: 0.9, up: 0.45, hand: [0.4, 4], crouch: 1.4, lean: 1.4 },
  { melt: 0.31, pool: 0.52, flame: 0.95, up: 0.6, hand: [0.3, 3], crouch: 1.2, lean: 1.1 },
  { melt: 0.17, pool: 0.35, flame: 1, up: 0.75, hand: [0.2, 2], crouch: 0.6, lean: 0.8 },
  { melt: 0.05, pool: 0.18, flame: 1.05, up: 0.9, hand: [0, 0.8], crouch: -0.6, lean: 0.3, run: 0.6 },
  { melt: 0, pool: 0.06, flame: 1, crouch: 0.2, lean: 0.1, run: 0.4 },
].map((o) => paint({ ...BASE, run: 0.8, ...o }));

const hurt = [
  paint({ ...BASE, bx: -0.5, lean: -2.2, crouch: -0.5, head: [-0.8, -0.4], hand: [-1.2, -0.5], pale: 0.7, flame: 0.6, flean: -1, eye: 1 }),
  paint({ ...BASE, lean: -1, hand: [-0.5, 0], pale: 0.25, flame: 0.8, eye: 1 }),
  paint({ ...BASE, lean: -0.3, flame: 0.95 }),
];

/** Death (40 ticks): a last flare, then he melts down, the wicks guttering to dark nubs, a cooling stain. */
const death = [
  { melt: 0.18, pool: 0.4, crouch: 2, lean: 1.5, flame: 1.6, pale: 0.4, eye: 3, run: 1 },
  { melt: 0.45, pool: 0.65, crouch: 1, lean: 1, flame: 1, eye: 1, run: 1 },
  { melt: 0.72, pool: 0.85, flame: 0.6, eye: 1, run: 1 },
  { melt: 1, pool: 1, flame: 0.35, eye: 0 },
  { melt: 1, stain: 0.5, flame: 0.1, eye: 0 },
  { melt: 1, stain: 1, flame: 0, eye: 0 },
].map((o) => paint({ ...BASE, ...SAG, ...o }));

const sheet: GridSheet = {
  id: 'clubs-tallow-pilgrim',
  palette,
  frameW: W,
  frameH: H,
  clips: { idle, move, windup, melt, attack, reform, hurt, death },
};

export default sheet;
