/**
 * ♥ The Heartwood's backdrops, painted new (P3-HE-T02; the user, 2026-12-09: "the terrain is mostly flat and trees are
 * in the background in an overwhelming masterpiece"). An ancient forest of colossal trees at sunset, the low sun in the
 * middle of the view and every trunk backlit by it, in four planes, back to front:
 * - far (`hearts-far`, scroll 0.08): the sunset sky in dithered bands (deep violet → rose → coral → gold), the great low
 *   sun in its halo with god-rays fanning from it, two ranks of colossal trunks dissolving into the glow, the far canopy;
 * - deep (`hearts-deep`, 0.18): slim colossal trunks in the rose haze, boughs climbing into a dusky canopy, feet lost in
 *   the mist;
 * - mid (`hearts-mid`, 0.35): giant plum trunks rimmed in coral and gold, boughs hung with moss, the autumn canopy,
 *   falling leaves;
 * - near (`hearts-near`, 0.6): titanic trunks, near-black and fissured, with buttress roots, bracket fungi and hanging
 *   vines, an ember rim where the sun catches them; ferns at their feet; the dark leaf ceiling with lit edges.
 * No foreground strip: the view lays it along a level's floor and ceiling, and on the ♥ levels' thick floors it only
 * scratched the ground (clean visuals first, the user).
 * Composition: the view centres a layer on the screen when the camera is centred on a level, and the small flat ♥
 * levels barely scroll, so each plane is composed around its middle like a painting: the sun at the screen's centre,
 * the canopy opening above it, the nearest trunks framing the sides. Each plane's trunks are painted as one silhouette
 * and shaded by their distance to its edges, so roots, gaps and overlaps get their rims right; a rim faces the sun and
 * brightens with its glow. Colours: `HEARTS` only, no teal (the beasts own the cool colours, so they pop). Each plane is
 * palette-indexed, deterministic (seeded hashes) and seamless sideways (widths are multiples of 4, so the Bayer dither
 * wraps too); each height covers a level's vertical parallax (up to 36 tiles tall) without a wrap. Written to
 * `assets/hearts/atlas/` as one `layer` frame each by `kit.ts` during `npm run art:build`. Drawn new: no sample-pack
 * source.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { HEARTS } from '../../src/content/palettes.ts';

const R = HEARTS.ramps;
const hex = (ramp: string, i: number): string => R[ramp]![i]!;

/** The palette (index 0 is transparent), every colour from `HEARTS`. */
const PAL = [
  '#000000',
  hex('violet', 0), hex('rock', 0), hex('sky', 0), hex('violet', 1), hex('rock', 1), hex('sky', 1), hex('rock', 2),
  hex('rock', 3), hex('sky', 2), hex('sky', 3), hex('rock', 4), hex('ember', 0), hex('sky', 4), hex('blush', 0),
  hex('ember', 1), hex('snow', 0), hex('sky', 5), hex('snow', 1),
] as const;
const VIO0 = 1;
const ROCK0 = 2;
const SKY0 = 3;
const VIO1 = 4;
const ROCK1 = 5;
const SKY1 = 6;
const ROCK2 = 7;
const ROCK3 = 8;
const SKY2 = 9;
const SKY3 = 10;
const ROCK4 = 11;
const EMB0 = 12;
const SKY4 = 13;
const EMB1 = 15;
const SKY5 = 17;
const SNOW1 = 18;

/** The haze ladder (the sky's bands), dark → light: the far planes are a rung or two below the haze behind them. */
const LAD = [SKY0, SKY1, SKY2, SKY3, SKY4, EMB1, SKY5, SNOW1] as const;
/** The near trunks, near-black to the ember rim. */
const NEAR = [VIO0, ROCK0, VIO1, ROCK1, ROCK2, ROCK3, ROCK4, EMB0, EMB1] as const;
/** The mid trunks, plum to the gold rim. */
const MID = [VIO1, ROCK1, SKY1, SKY2, SKY3, SKY4, EMB1] as const;

// ---- noise and dither ---------------------------------------------------------------------------------------------

/** A 0–1 hash of integers. */
function hash(...n: number[]): number {
  let h = 0x811c9dc5;
  for (const v of n) {
    h ^= v | 0;
    h = Math.imul(h, 0x01000193);
    h ^= h >>> 15;
  }
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither threshold of a pixel, 0–1. */
const bayer = (x: number, y: number): number => (BAYER[(((y % 4) + 4) % 4) * 4 + (((x % 4) + 4) % 4)]! + 0.5) / 16;

/** Periodic value noise (period `p` px, `cells` lattice points per period), cosine-smoothed, 0–1. */
function pnoise(x: number, p: number, cells: number, seed: number): number {
  const u = (x / p) * cells;
  const i = Math.floor(u);
  const t = (1 - Math.cos((u - i) * Math.PI)) / 2;
  const a = hash(seed, ((i % cells) + cells) % cells);
  const b = hash(seed, (((i + 1) % cells) + cells) % cells);
  return a + (b - a) * t;
}

/** Periodic fractal noise, 0–1. */
function fbm(x: number, p: number, seed: number, octaves = 4, cells = 4): number {
  let v = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    v += amp * pnoise(x, p, cells << o, seed + o * 101);
    norm += amp;
    amp *= 0.5;
  }
  return v / norm;
}

/** Smooth 1-D value noise (not periodic), 0–1: bark and sway along a trunk. */
function vnoise(y: number, scale: number, seed: number): number {
  const u = y / scale;
  const i = Math.floor(u);
  const t = (1 - Math.cos((u - i) * Math.PI)) / 2;
  return hash(seed, i) + (hash(seed, i + 1) - hash(seed, i)) * t;
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** A dithered pick from a ramp (dark → light): the float rung `v` quantised by the Bayer threshold. */
const pick = (ramp: readonly number[], v: number, x: number, y: number): number => {
  const f = Math.floor(v);
  return ramp[clamp(f + (v - f > bayer(x, y) ? 1 : 0), 0, ramp.length - 1)]!;
};

/** Piecewise-linear lookup over sorted control points. */
function curve(pts: readonly (readonly [number, number])[], v: number): number {
  if (v <= pts[0]![0]) return pts[0]![1];
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i]!;
    if (v <= x1) {
      const [x0, y0] = pts[i - 1]!;
      return y0 + ((y1 - y0) * (v - x0)) / (x1 - x0 || 1);
    }
  }
  return pts[pts.length - 1]![1];
}

// ---- the layer ---------------------------------------------------------------------------------------------------

/** A palette-indexed layer that wraps sideways (0 = transparent). `sy` maps a row to its screen row (camera centred). */
class Layer {
  readonly px: Uint8Array;
  constructor(readonly w: number, readonly h: number) {
    this.px = new Uint8Array(w * h);
  }
  /** The screen row (0–359) this layer row shows at with the camera centred on the level. */
  sy(y: number): number {
    return y - this.h / 2 + 180;
  }
  /** The layer row for a screen row. */
  ly(sy: number): number {
    return Math.round(sy + this.h / 2 - 180);
  }
  /** The screen column a layer column shows at with the camera centred (the layer's middle column at 320). */
  sx(x: number): number {
    return ((((Math.round(x) % this.w) + this.w) % this.w) - this.w / 2 + 320);
  }
  private i(x: number, y: number): number {
    const xx = ((Math.round(x) % this.w) + this.w) % this.w;
    return Math.round(y) * this.w + xx;
  }
  set(x: number, y: number, c: number): void {
    if (y < 0 || y >= this.h || c <= 0) return;
    this.px[this.i(x, y)] = c;
  }
  get(x: number, y: number): number {
    return y < 0 || y >= this.h ? 0 : this.px[this.i(x, y)]!;
  }
  /** A thick line (a bough), tapering from r0 to r1; `side` is −1 on its upper edge, +1 on its lower. */
  limb(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, c: (x: number, y: number, t: number, side: number) => number): void {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      const r = r0 + (r1 - r0) * t;
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d <= r) this.set(x, y, c(x, y, t, (y + 0.5 - cy) / Math.max(r, 0.5)));
        }
    }
  }
}

/**
 * A bough: leaving the trunk at (x0, y0) steeply upward and arching out to (x1, y1), tapering r0 → r1 (a quadratic
 * curve drawn in segments); `c` as for `limb`, with t running 0 → 1 along the whole bough.
 */
function bough(L: Layer, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, c: (x: number, y: number, t: number, side: number) => number): void {
  const qx = x0 + (x1 - x0) * 0.15;
  const qy = y0 + (y1 - y0) * 0.85;
  const n = 8;
  let px = x0;
  let py = y0;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const ex = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * qx + t * t * x1;
    const ey = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * qy + t * t * y1;
    L.limb(px, py, ex, ey, r0 + ((r1 - r0) * (i - 1)) / n, r0 + (r1 - r0) * t, (x, y, tt, s) => c(x, y, (i - 1 + tt) / n, s));
    px = ex;
    py = ey;
  }
}

function save(outDir: string, id: string, L: Layer): string {
  mkdirSync(outDir, { recursive: true });
  const png = new PNG({ width: L.w, height: L.h });
  png.data.fill(0);
  const rgb = PAL.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] as const);
  for (let i = 0; i < L.px.length; i++) {
    const c = L.px[i]!;
    if (!c) continue;
    const [cr, cg, cb] = rgb[c]!;
    png.data[i * 4] = cr;
    png.data[i * 4 + 1] = cg;
    png.data[i * 4 + 2] = cb;
    png.data[i * 4 + 3] = 255;
  }
  const file = join(outDir, `${id}.png`);
  writeFileSync(file, PNG.sync.write(png));
  const frame = { frame: { x: 0, y: 0, w: L.w, h: L.h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: L.w, h: L.h }, sourceSize: { w: L.w, h: L.h } };
  const json = { frames: { layer: frame }, meta: { app: 'spade art:build (hearts backdrops)', image: `${id}.png`, format: 'RGBA8888', size: { w: L.w, h: L.h }, scale: '1' } };
  writeFileSync(join(outDir, `${id}.json`), `${JSON.stringify(json, null, 1)}\n`);
  return `${file} (1 frames, ${L.w}×${L.h})`;
}

// ---- the light: the sky's bands and the sun (screen space, camera centred) ---------------------------------------
// The ♥ levels are small and flat (≤ 650 air cells under ≈ 13 open rows), so their floor sits near screen row 260 with
// the camera centred: the trunks' feet, the mist and the horizon glow are placed just above it.

/** The far horizon's screen row; the sun sits above it. */
export const HORIZON = 222;
/** The sun: its screen column and row (the middle of the view) and its radius. */
export const SUN = { sx: 320, sy: 190, r: 21 } as const;

/** The sky (and the far floor's haze) as a ladder value by screen row. */
const SKY_ROWS: readonly (readonly [number, number])[] = [
  [-400, 0], [28, 0], [58, 1], [100, 1], [122, 2], [148, 2], [166, 3], [184, 3], [198, 4], [210, 4], [HORIZON, 5],
  [HORIZON + 1, 4.6], [HORIZON + 16, 4], [HORIZON + 44, 3], [HORIZON + 96, 2.3], [900, 2],
];
const hazeAt = (sy: number): number => curve(SKY_ROWS, sy);

/** The sun's glow (ladder steps added to the haze) at a screen pixel. */
function glow(sx: number, sy: number): number {
  const d = Math.hypot(sx - SUN.sx, (sy - SUN.sy) * 1.15);
  return 2.1 * Math.exp(-((d / 52) ** 2)) + 1.1 * Math.exp(-((d / 150) ** 2)) + 0.45 * Math.exp(-((d / 330) ** 2));
}

/** God-rays: brighter wedges fanning from the sun through the trunks (ladder steps added), none below the horizon. */
function rays(sx: number, sy: number): number {
  const dx = sx - SUN.sx;
  const dy = sy - SUN.sy;
  const d = Math.hypot(dx, dy);
  if (d < 26 || sy > HORIZON + 2) return 0;
  // 360 "px" of angle so the periodic noise wraps round the circle.
  const u = ((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * 360;
  const on = smooth(0.52, 0.62, fbm(u, 360, 71, 3, 9));
  return 0.95 * on * smooth(26, 64, d) * (1 - smooth(150, 470, d)) * (1 - smooth(HORIZON - 18, HORIZON + 2, sy));
}

/** How strongly the sun backlights a screen pixel: 0.4 far from it, up to 1.25 beside it. */
const backlight = (sx: number, sy: number): number => clamp(0.4 + glow(sx, sy), 0.4, 1.25);

/** The canopy's opening above the sun (0–1) by screen column. */
const opening = (sx: number): number => Math.exp(-(((sx - SUN.sx) / 175) ** 2));

// ---- trunks ------------------------------------------------------------------------------------------------------

interface Trunk {
  /** Centre x at the base, half-width of the column, the lean (px per px up), the base's screen row. */
  readonly x: number;
  readonly hw: number;
  readonly lean: number;
  readonly base: number;
  /** Root flare: extra half-width at the base and how high it reaches (px). */
  readonly flare: number;
  readonly flareH: number;
  /** Root arches carved into the foot; edge roughness (px) for the bark's broken outline. */
  readonly roots: number;
  readonly rough: number;
  readonly seed: number;
}

/** A trunk's centre and half-width at a screen row (`null` below its base). */
function trunkAt(t: Trunk, sy: number): { cx: number; hw: number } | null {
  const up = t.base - sy;
  if (up < 0) return null;
  const sway = (vnoise(sy, 90, t.seed) - 0.5) * t.hw * 0.35 + (vnoise(sy, 37, t.seed + 9) - 0.5) * 1.5;
  const flare = t.flare * Math.exp(-up / t.flareH) + t.flare * 0.25 * Math.exp(-up / (t.flareH * 4));
  return { cx: t.x + t.lean * up + sway, hw: t.hw + flare };
}

/** Root arches at the foot: gaps between the flanges, deeper toward the outside. */
function carved(t: Trunk, u: number, up: number): boolean {
  if (t.roots <= 0 || up >= t.flareH * 1.6) return false;
  const k = Math.sin((u * 0.5 + 0.5) * Math.PI * t.roots + hash(t.seed) * 6.28);
  const archH = t.flareH * 1.1 * (0.35 + 0.65 * Math.abs(u)) * smooth(0.25, 0.9, k);
  return up < archH && Math.abs(u) > 0.18;
}

/** A trunk pixel: across the trunk (−1 left edge … +1 right), where, and its distances (px) to the silhouette's edges. */
interface Px {
  readonly u: number;
  readonly x: number;
  readonly y: number;
  readonly sy: number;
  readonly dL: number;
  readonly dR: number;
}

/**
 * Paints trunks as one silhouette (later ones in front), then shades each pixel with `shade(trunk, px)`, knowing its
 * distances to the silhouette's edges along the row: roots and gaps get rims, overlaps (a trunk against the one behind
 * it) don't. Rows wrap sideways.
 */
function paintTrunks(L: Layer, trunks: readonly Trunk[], top: number, shade: (t: Trunk, p: Px) => number): void {
  const id = new Uint8Array(L.w * L.h);
  const uu = new Float32Array(L.w * L.h);
  trunks.forEach((t, k) => {
    for (let y = 0; y < L.h; y++) {
      const sy = L.sy(y);
      if (sy < top) continue;
      const a = trunkAt(t, sy);
      if (!a) continue;
      const up = t.base - sy;
      const eL = t.rough ? (vnoise(sy, 5, t.seed + 71) - 0.5) * t.rough : 0;
      const eR = t.rough ? (vnoise(sy, 5, t.seed + 73) - 0.5) * t.rough : 0;
      for (let x = Math.floor(a.cx - a.hw - 2); x <= Math.ceil(a.cx + a.hw + 2); x++) {
        const xc = x + 0.5;
        if (xc < a.cx - a.hw - eL || xc > a.cx + a.hw + eR) continue;
        const u = clamp((xc - a.cx) / a.hw, -1, 1);
        if (carved(t, u, up)) continue;
        const i = y * L.w + (((x % L.w) + L.w) % L.w);
        id[i] = k + 1;
        uu[i] = u;
      }
    }
  });
  for (let y = 0; y < L.h; y++) {
    const row = y * L.w;
    const sy = L.sy(y);
    const put = (x: number, dL: number, dR: number): void => {
      const t = trunks[id[row + x]! - 1]!;
      L.set(x, y, shade(t, { u: uu[row + x]!, x, y, sy, dL, dR }));
    };
    let s = -1;
    for (let x = 0; x < L.w; x++)
      if (!id[row + x]) {
        s = x;
        break;
      }
    if (s < 0) {
      for (let x = 0; x < L.w; x++) put(x, 99, 99);
      continue;
    }
    // Walk the row once round from an empty pixel, shading each run of trunk pixels.
    let start = -1;
    for (let j = 1; j <= L.w; j++) {
      const on = j < L.w && id[row + ((s + j) % L.w)] !== 0;
      if (on && start < 0) start = j;
      else if (!on && start >= 0) {
        for (let q = start; q < j; q++) put((s + q) % L.w, q - start, j - 1 - q);
        start = -1;
      }
    }
  }
}

/** Which edge of a trunk catches the sun (`d`, px from it) and which is in shadow (`far`); both glow when it's behind. */
function rimOf(L: Layer, t: Trunk, p: Px): { d: number; far: number } {
  const dx = SUN.sx - L.sx(t.x);
  if (Math.abs(dx) < t.hw + 24) return { d: Math.min(p.dL, p.dR), far: 99 };
  return dx > 0 ? { d: p.dR, far: p.dL } : { d: p.dL, far: p.dR };
}

/** Bark: long irregular fissures (about one per `per` px of half-width) wandering down a trunk and breaking. */
const fissureRows = new Map<number, Float64Array>();
function fissure(t: Trunk, u: number, sy: number, per: number): number {
  const n = Math.max(2, Math.round(t.hw / per));
  const key = t.seed * 8192 + Math.round(sy) + 4096;
  let ps = fissureRows.get(key);
  if (!ps) {
    ps = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      const on = vnoise(sy, 28, t.seed * 7 + k * 29) > 0.27;
      const base = -0.94 + (1.88 * (k + 0.5 + (hash(t.seed, k, 1) - 0.5) * 0.7)) / n;
      ps[k] = on ? base + (vnoise(sy, 44, t.seed + k * 13) - 0.5) * 0.18 + (vnoise(sy, 8, t.seed + k * 5) - 0.5) * 0.035 : 9;
    }
    fissureRows.set(key, ps);
  }
  const v = Math.asin(u) / (Math.PI / 2);
  let best = 9;
  for (const p of ps) best = Math.min(best, Math.abs(v - p));
  // Screen px from the fissure's line: the cylinder foreshortens toward the edges.
  const px = best * t.hw * (Math.PI / 2) * Math.sqrt(Math.max(0.04, 1 - u * u));
  return px < 0.6 ? 1 : px < 1.25 ? 0.45 : 0;
}

// ---- canopy ------------------------------------------------------------------------------------------------------

/**
 * A canopy band: leaf masses hanging from the top of the layer down to a scalloped edge (`edge(x)`, screen rows), built
 * of overlapping clumps so the underside reads as foliage. `shade(x, y, depthFromEdge, lit)` colours each pixel; lit
 * is how much the pixel faces down and toward the sun (0–1).
 */
function canopy(L: Layer, edge: (x: number) => number, clumpR: readonly [number, number], count: number, seed: number, shade: (x: number, y: number, d: number, lit: number) => number): void {
  for (let x = 0; x < L.w; x++) {
    const e = edge(x);
    for (let y = 0; y < L.h; y++) {
      const sy = L.sy(y);
      if (sy > e) break;
      L.set(x, y, shade(x, y, e - sy, 0));
    }
  }
  for (let k = 0; k < count; k++) {
    const cx = hash(seed, k) * L.w;
    const r = clumpR[0] + (clumpR[1] - clumpR[0]) * hash(seed, k, 2) ** 1.5;
    const e = edge(cx);
    const cy = e + (hash(seed, k, 3) - 0.35) * r * 1.2;
    const toSun = L.sx(cx) < SUN.sx ? 1 : -1;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        // A lumpy disc: the radius wobbles with the angle so the clump edge breaks into leaf tufts.
        const ang = Math.atan2(dy, dx);
        const wob = 1 + 0.16 * Math.sin(ang * 5 + k) + 0.1 * Math.sin(ang * 11 + k * 3);
        const d = Math.hypot(dx, dy) / (r * wob);
        if (d > 1) continue;
        const lit = clamp(((dx * 0.5 * toSun + dy * 0.86) / r) * 0.8 + 0.25, 0, 1);
        const ly = L.ly(y);
        L.set(x, ly, shade(x, ly, (1 - d) * r, lit * (d > 0.72 ? 1 : 0.55)));
      }
  }
}

// ---- far: the sky, the sun, the far ranks ------------------------------------------------------------------------

function paintFar(): Layer {
  const W = 960;
  const L = new Layer(W, 420);
  // The haze tops out a rung under the sun's white-gold disc, so the disc reads as the brightest thing in the view.
  const haze = (x: number, sy: number): number => Math.min(6, hazeAt(sy) + glow(L.sx(x), sy) + rays(L.sx(x), sy));
  // The sky and the far floor's haze.
  for (let y = 0; y < L.h; y++) {
    const sy = L.sy(y);
    for (let x = 0; x < W; x++) L.set(x, y, pick(LAD, haze(x, sy), x, y));
  }
  // The sun's disc: a white-gold core, a gold ring.
  const sunX = W / 2 + SUN.sx - 320;
  for (let y = 0; y < L.h; y++) {
    const sy = L.sy(y);
    for (let x = sunX - 30; x <= sunX + 30; x++) {
      const d = Math.hypot(x + 0.5 - sunX, sy + 0.5 - SUN.sy);
      if (d <= SUN.r - 3) L.set(x, y, SNOW1);
      else if (d <= SUN.r) L.set(x, y, bayer(x, y) < 0.6 ? SNOW1 : SKY5);
    }
  }
  // Two ranks of colossal trunks: a ghost rank half-dissolved in the haze, then the far rank a rung darker than it.
  const ghost: Trunk[] = [];
  const far: Trunk[] = [];
  // The sun's face stays clear: a trunk that would cross it steps aside (one slim trunk crosses its edge on purpose).
  const clear = (x: number, hw: number): number => {
    const dx = x - sunX;
    return Math.abs(dx) < SUN.r + hw + 4 ? sunX + (dx < 0 ? -1 : 1) * (SUN.r + hw + 4) : x;
  };
  for (let k = 0; k < 30; k++) {
    const hw = 3 + hash(4, k) * 7;
    const x = clear((k + 0.5) * (W / 30) + (hash(3, k) - 0.5) * 18, hw);
    ghost.push({ x, hw, lean: (hash(5, k) - 0.5) * 0.03, base: HORIZON + 2, flare: 4, flareH: 6, roots: 0, rough: 0, seed: 100 + k });
  }
  for (let k = 0; k < 19; k++) {
    const hw = 5 + hash(7, k) ** 1.6 * 15;
    const x = clear((k + 0.5) * (W / 19) + (hash(6, k) - 0.5) * 26, hw);
    far.push({ x, hw, lean: (hash(8, k) - 0.5) * 0.04, base: HORIZON + 4 + hash(9, k) * 6, flare: hw * 0.9, flareH: 9, roots: 3, rough: 0, seed: 200 + k });
  }
  far.push({ x: sunX + SUN.r - 5, hw: 2.5, lean: 0.01, base: HORIZON + 5, flare: 3, flareH: 8, roots: 0, rough: 0, seed: 219 });
  paintTrunks(L, ghost, -300, (_t, p) => pick(LAD, haze(p.x, p.sy) - ((p.x + p.y) % 2 === 0 ? 1 : 0), p.x, p.y));
  paintTrunks(L, far, -300, (t, p) => {
    // A rung under the haze; the sunward edge catches the glow near the sun.
    const lit = rimOf(L, t, p).d === 0 && glow(L.sx(p.x), p.sy) > 0.9;
    return pick(LAD, haze(p.x, p.sy) - (lit ? 0 : 1), p.x, p.y);
  });
  // The far floor: undergrowth humps and roots along the horizon, a rung under the haze.
  for (let x = 0; x < W; x++) {
    const top = HORIZON + 1 - Math.round(3 * fbm(x, W, 31, 4, 16) + (hash(32, x >> 2) < 0.08 ? 2 : 0));
    for (let sy = top; sy < HORIZON + 200; sy++) {
      const y = L.ly(sy);
      if (y >= L.h) break;
      L.set(x, y, pick(LAD, haze(x, sy) - 1, x, y));
    }
  }
  // The far canopy closing overhead: deep violet masses, their undersides warmed by the glow.
  canopy(L, (x) => 36 + 26 * fbm(x, W, 41, 4, 6), [10, 26], 80, 42, (x, y, d, lit) => {
    const sy = L.sy(y);
    if (lit > 0.75 && d < 2.5) return pick(LAD, hazeAt(sy) * 0.5 + 0.6, x, y);
    return d < 1.5 && sy > 40 ? SKY0 : VIO0;
  });
  return L;
}

// ---- deep: slim colossal trunks in the rose haze -----------------------------------------------------------------

const DEEP_BASE = 234;

function paintDeep(): Layer {
  const W = 1120;
  const L = new Layer(W, 460);
  // The view (camera centred) shows x 240–880 with the sun at 560: slim trunks either side of it, none across its face.
  const specs: readonly (readonly [number, number])[] = [
    [40, 12], [140, 9], [236, 15], [330, 8], [392, 10], [500, 7], [628, 11], [668, 6], [770, 13], [880, 9], [968, 15], [1060, 8],
  ];
  const trunks: Trunk[] = specs.map(([x, hw], k) => ({ x, hw, lean: (hash(13, k) - 0.5) * 0.04, base: DEEP_BASE + hash(14, k) * 5, flare: hw * 0.9, flareH: 10 + hw * 0.4, roots: hw > 9 ? 2 : 0, rough: 0, seed: 300 + k }));
  const mist = (sy: number): number => smooth(DEEP_BASE - 46, DEEP_BASE + 2, sy);
  const tone = (x: number, sy: number): number => hazeAt(sy) + 0.55 * glow(L.sx(x), sy);
  // Boughs (behind the trunks), climbing into the canopy.
  trunks.forEach((t, k) => {
    for (let b = 0; b < 2; b++) {
      if (t.hw < 8 && b === 1) continue;
      const side = (hash(15, k, b) < 0.5 ? -1 : 1) * (b === 0 ? 1 : -1);
      const sy0 = 66 + hash(16, k, b) * 70;
      const a = trunkAt(t, sy0)!;
      const len = 30 + hash(17, k, b) * 50;
      const sy1 = sy0 - len * (1 + hash(18, k, b) * 0.6);
      bough(L, a.cx, L.ly(sy0), a.cx + side * len, L.ly(sy1), Math.max(1.5, t.hw * 0.4), 0.8, (x, y) => pick(LAD, tone(x, L.sy(y)) - 1.9, x, y));
    }
  });
  paintTrunks(L, trunks, -300, (t, p) => {
    const k = backlight(L.sx(p.x), p.sy);
    const { d } = rimOf(L, t, p);
    const v = tone(p.x, p.sy) - 1.8 + 1.0 * mist(p.sy) + (d === 0 ? 1.1 * k : d === 1 ? 0.4 * k : 0);
    return pick(LAD, v, p.x, p.y);
  });
  // The misty floor.
  for (let x = 0; x < W; x++) {
    const top = DEEP_BASE - Math.round(3 * fbm(x, W, 51, 4, 12));
    for (let sy = top; ; sy++) {
      const y = L.ly(sy);
      if (y >= L.h) break;
      L.set(x, y, pick(LAD, tone(x, sy) - 0.9, x, y));
    }
  }
  // The dusky canopy, opening above the sun.
  canopy(L, (x) => 58 + 34 * fbm(x, W, 61, 4, 7) - 22 * opening(L.sx(x)), [12, 30], 64, 62, (x, y, d, lit) => {
    if (lit > 0.82 && d < 2.5) return bayer(x, y) < 0.5 ? SKY2 : SKY1;
    if (lit > 0.6 && d < 4) return SKY1;
    return d < 1.5 ? SKY1 : SKY0;
  });
  return L;
}

// ---- mid: giant plum trunks under the autumn canopy --------------------------------------------------------------

const MID_BASE = 250;

function paintMid(): Layer {
  const W = 1280;
  const L = new Layer(W, 520);
  // The view shows x 320–960 with the sun at 640: a giant either side of it, the rest off to the sides.
  const specs: readonly (readonly [number, number])[] = [[64, 30], [252, 26], [526, 23], [790, 17], [1004, 32], [1166, 22]];
  const trunks: Trunk[] = specs.map(([x, hw], k) => ({ x, hw, lean: (hash(21, k) - 0.5) * 0.05, base: MID_BASE + hash(22, k) * 4, flare: hw * 1.05, flareH: 16 + hw * 0.3, roots: 3, rough: 0.9, seed: 400 + k }));
  /** Mist at the feet: how far a row has faded into the rose haze (0–1). */
  const mist = (sy: number): number => smooth(MID_BASE - 64, MID_BASE + 4, sy);
  // Boughs reaching into the canopy, hung with moss.
  trunks.forEach((t, k) => {
    for (let b = 0; b < 2; b++) {
      const side = b === 0 ? -1 : 1;
      const sy0 = 70 + hash(24, k, b) * 70;
      const a = trunkAt(t, sy0)!;
      const toSun = side === (L.sx(t.x) < SUN.sx ? 1 : -1);
      const len = (toSun ? 40 : 60) + hash(25, k, b) * (toSun ? 40 : 70);
      const x1 = a.cx + side * len;
      const sy1 = sy0 - len * (0.9 + hash(26, k, b) * 0.5);
      bough(L, a.cx + side * a.hw * 0.4, L.ly(sy0), x1, L.ly(sy1), t.hw * 0.32, 1.2, (_x, _y, _t, s) => (s > 0.55 ? SKY1 : s < -0.6 ? VIO1 : ROCK1));
      for (let m = 0; m < 4; m++) {
        const tt = 0.3 + 0.6 * hash(27, k, b, m);
        const mx = a.cx + (x1 - a.cx) * tt;
        const my = L.ly(sy0 + (sy1 - sy0) * tt) + 2;
        const ml = 8 + hash(28, k, b, m) * 26;
        for (let j = 0; j < ml; j++) L.set(mx + Math.round(Math.sin((j + m * 7) / 6) * 1.2), my + j, j > ml - 3 ? SKY2 : ROCK1);
      }
    }
  });
  paintTrunks(L, trunks, -300, (t, p) => {
    const k = backlight(L.sx(p.x), p.sy);
    const { d, far } = rimOf(L, t, p);
    let v = 1 + 0.8 * smooth(86, 226, p.sy) + 1.9 * mist(p.sy);
    v += 2.9 * k * Math.exp(-d / 1.3) + 0.8 * k * Math.exp(-d / 5);
    if (far === 0) v += 0.9 * k;
    const f = fissure(t, p.u, p.sy, 8);
    v -= f === 1 ? 0.8 : f * clamp(v - 2, 0, 1) * 0.8;
    return pick(MID, v, p.x, p.y);
  });
  // The floor: rose mist, a lit lip.
  for (let x = 0; x < W; x++) {
    const top = MID_BASE - Math.round(4 * fbm(x, W, 81, 4, 14));
    for (let sy = top; ; sy++) {
      const y = L.ly(sy);
      if (y >= L.h) break;
      L.set(x, y, pick(MID, 2.3 + 0.5 * glow(L.sx(x), sy) + (sy - top < 1 ? 0.6 : 0), x, y));
    }
  }
  // The autumn canopy: plum masses, coral and gold where the sun strikes their undersides; open above the sun.
  canopy(L, (x) => 44 + 46 * fbm(x, W, 91, 4, 6) - 30 * opening(L.sx(x)), [14, 36], 96, 92, (x, y, d, lit) => {
    const k = backlight(L.sx(x), L.sy(y));
    if (lit * k > 0.9 && d < 1.6) return SKY4;
    if (lit > 0.8 && d < 3) return SKY3;
    if (lit > 0.6 && d < 5) return bayer(x, y) < 0.5 ? SKY2 : SKY1;
    return d < 2 ? ROCK1 : VIO1;
  });
  // Falling leaves in the open air.
  for (let k = 0; k < 64; k++) {
    const x = hash(93, k) * W;
    const sy = 56 + hash(94, k) ** 0.8 * 180;
    const y = L.ly(sy);
    if (L.get(x, y) !== 0 || L.get(x + 1, y + 1) !== 0) continue;
    const c = [SKY4, SKY3, EMB0, SKY3][Math.floor(hash(95, k) * 4)]!;
    L.set(x, y, c);
    L.set(x + 1, y + (hash(97, k) < 0.5 ? 1 : 0), c);
  }
  return L;
}

// ---- near: the titanic trunks ------------------------------------------------------------------------------------

const NEAR_BASE = 266;

function paintNear(): Layer {
  const W = 1600;
  const L = new Layer(W, 620);
  // The view shows x 480–1120 with the sun at 800: a titan on the left, a giant on the right, two more off to the sides.
  const specs: readonly (readonly [number, number])[] = [[190, 50], [560, 60], [1080, 38], [1360, 70]];
  const trunks: Trunk[] = specs.map(([x, hw], k) => ({ x, hw, lean: (hash(31, k) - 0.5) * 0.04, base: NEAR_BASE + hash(32, k) * 3, flare: hw * 0.95, flareH: 22 + hw * 0.2, roots: hw > 45 ? 5 : 4, rough: 1.5, seed: 500 + k }));
  const sunward = (t: Trunk): number => (L.sx(t.x) < SUN.sx ? 1 : -1);
  const ceiling = (x: number): number => 30 + 38 * fbm(x, W, 121, 4, 7) - 26 * opening(L.sx(x));
  // Boughs into the leaf ceiling (behind the trunks), their undersides catching the glow.
  trunks.forEach((t, k) => {
    for (let b = 0; b < 2; b++) {
      const side = b === 0 ? -1 : 1;
      const sy0 = 14 + hash(33, k, b) * 40;
      const a = trunkAt(t, sy0)!;
      const len = 110 + hash(34, k, b) * 150;
      bough(L, a.cx + side * a.hw * 0.6, L.ly(sy0), a.cx + side * (a.hw + len), L.ly(sy0 - len * 0.45), t.hw * 0.3, 3, (x, y, _t, s) =>
        s > 0.72 ? (backlight(L.sx(x), L.sy(y)) > 0.7 ? ROCK2 : ROCK1) : s > 0.4 ? VIO1 : VIO0,
      );
    }
  });
  paintTrunks(L, trunks, -400, (t, p) => {
    const k = backlight(L.sx(p.x), p.sy);
    const { d, far } = rimOf(L, t, p);
    // ROCK0 bark warming toward the sunward edge, the rim itself burning ember; a thin cool rim on the shadow side.
    let v = 1 + 1.1 * k * Math.exp(-d / 8) + 4.6 * k * Math.exp(-d / 1.3);
    if (far === 0) v += 1.5 * k;
    else if (far === 1) v += 0.5 * k;
    const f = fissure(t, p.u, p.sy, 6);
    v -= f === 1 ? 1 : f * clamp(v - 1.6, 0, 1.2);
    return pick(NEAR, v, p.x, p.y);
  });
  // Knot holes on the titans: a dark hollow with a lit lower lip.
  for (const k of [1, 3]) {
    const t = trunks[k]!;
    const sy0 = 146 + hash(35, k) * 40;
    const a = trunkAt(t, sy0)!;
    const cx = a.cx - sunward(t) * a.hw * 0.3;
    const ry = 11 + hash(37, k) * 6;
    const rx = ry * 0.6;
    for (let dy = -ry; dy <= ry; dy++)
      for (let dx = -rx; dx <= rx; dx++) {
        const d = (dx / rx) ** 2 + (dy / ry) ** 2;
        if (d > 1) continue;
        L.set(cx + dx, L.ly(sy0 + dy), d > 0.62 ? (dy > ry * 0.25 ? ROCK2 : dy > -ry * 0.3 ? ROCK1 : ROCK0) : VIO0);
      }
  }
  // Bracket fungi in tiers on the sunward faces, lit along their tops: [trunk, screen row, shelves].
  const tiers: readonly (readonly [number, number, number])[] = [[0, 132, 3], [1, 100, 3], [1, 206, 2], [2, 160, 3], [3, 116, 3], [3, 200, 2]];
  for (const [n, [k, sy0, count]] of tiers.entries()) {
    const t = trunks[k]!;
    const a = trunkAt(t, sy0)!;
    const x0 = a.cx + sunward(t) * a.hw * (0.3 + 0.35 * hash(41, n));
    for (let s = 0; s < count; s++) {
      const w = 4 + Math.round(hash(42, n, s) * 5);
      const h = w > 6 ? 3 : 2;
      const cx = Math.round(x0 + (hash(43, n, s) - 0.5) * 12);
      const cy = L.ly(sy0 + s * 7);
      for (let dx = -w; dx <= w; dx++) {
        if (L.get(cx + dx, cy) === 0) continue;
        const top = Math.round(h * Math.sqrt(1 - (dx / (w + 0.5)) ** 2));
        for (let dy = -top; dy <= 0; dy++) L.set(cx + dx, cy + dy, dy === -top ? ROCK4 : dy === 0 ? ROCK2 : ROCK3);
        L.set(cx + dx, cy + 1, VIO0);
      }
    }
  }
  // Hanging vines from the leaf ceiling: [screen column (camera centred), length].
  const vines: readonly (readonly [number, number])[] = [[178, 120], [352, 96], [505, 150], [660, 80], [-300, 130], [930, 110]];
  for (const [k, [sx0, len]] of vines.entries()) {
    const x0 = sx0 - 320 + W / 2;
    const sy0 = ceiling(x0) - 6;
    const phase = hash(45, k) * 6.28;
    const drift = (hash(46, k) - 0.5) * 10;
    const lit = (L.sx(x0) < SUN.sx ? 1 : 0);
    for (let j = 0; j < len; j++) {
      const t = j / len;
      const x = Math.round(x0 + Math.sin(t * 2.4 + phase) * 4 * t + drift * t * t);
      const y = L.ly(sy0 + j);
      const k2 = backlight(L.sx(x), sy0 + j);
      L.set(x + lit, y, k2 > 0.75 ? ROCK1 : VIO0);
      L.set(x + 1 - lit, y, VIO0);
      if (j % 7 === 4 && t < 0.95) {
        const side = Math.floor(j / 7) % 2 === 0 ? -1 : 1;
        const bx = x + (side > 0 ? 1 : 0);
        for (let q = 1; q <= 4; q++) L.set(bx + side * q, y + (q >> 1), q === 4 ? (k2 > 0.7 ? ROCK2 : VIO1) : VIO0);
        L.set(bx + side * 2, y + 2, VIO0);
      }
    }
  }
  // The floor: dark earth with a lit lip.
  for (let x = 0; x < W; x++) {
    const top = NEAR_BASE - Math.round(5 * fbm(x, W, 111, 4, 16));
    const lip = backlight(L.sx(x), top) > 0.8 ? ROCK2 : ROCK1;
    for (let sy = top; ; sy++) {
      const y = L.ly(sy);
      if (y >= L.h) break;
      L.set(x, y, sy - top < 1 ? lip : sy - top < 3 && bayer(x, y) < 0.5 ? VIO1 : ROCK0);
    }
  }
  // Ferns at the trunks' feet: arching fronds, dark with lit tips.
  for (let k = 0; k < 30; k++) {
    const t = trunks[k % trunks.length]!;
    const x0 = t.x + (hash(112, k) - 0.5) * (t.hw + t.flare) * 3.2;
    const sy0 = NEAR_BASE - 3 * fbm(x0, W, 111, 4, 16);
    const fronds = 4 + Math.floor(hash(113, k) * 4);
    const size = 12 + hash(114, k) * 20;
    const tip = backlight(L.sx(x0), sy0) > 0.75 ? ROCK3 : ROCK2;
    for (let f = 0; f < fronds; f++) {
      const ang = Math.PI * (0.12 + 0.76 * (f / (fronds - 1)));
      const len = size * (0.7 + 0.3 * hash(115, k, f));
      for (let s = 0; s <= len; s++) {
        const u = s / len;
        const fx = x0 + Math.cos(ang) * s * (1 + u * 0.3);
        const fy = sy0 - Math.sin(ang) * s + u * u * len * 0.55;
        const c = u > 0.84 ? tip : VIO0;
        L.set(fx, L.ly(fy), c);
        if (s % 3 === 0 && u < 0.9) L.set(fx + (Math.cos(ang) > 0 ? 1 : -1), L.ly(fy) - 1, c);
      }
    }
  }
  // The leaf ceiling: near-black masses, ember-lit along their sunward undersides; open above the sun.
  canopy(L, ceiling, [18, 44], 110, 122, (x, y, d, lit) => {
    const k = backlight(L.sx(x), L.sy(y));
    if (lit > 0.86 && d < 2.2) return k > 0.8 ? EMB0 : ROCK4;
    if (lit > 0.7 && d < 4) return bayer(x, y) < 0.5 ? ROCK3 : ROCK2;
    if (d < 2) return VIO1;
    return d < 8 && bayer(x, y) < 0.3 ? ROCK0 : VIO0;
  });
  // Light motes drifting in the glow.
  for (let k = 0; k < 46; k++) {
    const x = W / 2 + (hash(131, k) - 0.5) * 1100;
    const y = L.ly(60 + hash(132, k) * 190);
    if (L.get(x, y) !== 0) continue;
    L.set(x, y, hash(133, k) < 0.4 ? SKY5 : EMB1);
  }
  return L;
}

/** Paints the Heartwood's planes into `outDir` (`kit.ts` calls this during `npm run art:build`). Returns the files. */
export function paintHeartwoodBackdrops(outDir: string): string[] {
  const planes: readonly (readonly [string, Layer])[] = [
    ['hearts-far', paintFar()],
    ['hearts-deep', paintDeep()],
    ['hearts-mid', paintMid()],
    ['hearts-near', paintNear()],
  ];
  return planes.map(([id, L]) => save(outDir, id, L));
}

/** The painted planes without writing them (previews and tests): palette-indexed layers and the palette. */
export const HEARTWOOD_PLANES = { far: paintFar, deep: paintDeep, mid: paintMid, near: paintNear, palette: PAL } as const;
