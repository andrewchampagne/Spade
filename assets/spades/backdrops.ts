/**
 * ♠ Pale Firmament backdrops, painted new (P3-SP-T04; the user: "i want nice visuals and a background"; texture plan
 * rows 4–7 in progress/P3-SPADES.md). DESIGN_BIBLE §12.3's planes, back to front:
 * - far (`spades-far`, scroll 0.1): the overcast sky in dithered bands, a pale veiled sun with its halo and cloud
 *   streaks across it, distant floating ruins and a far bell tower, then the endless cloud sea in soft billows;
 * - mid (`spades-mid`, 0.3): floating islands of cloud carrying pearl ruins (a bell tower with its bronze bell,
 *   broken arcades, a mourning angel, columns), chains hanging from their roots, a cloud bank along the foot;
 * - near (`spades-near`, 0.6): great cumulus banks in lavender and grey-violet with lit crowns, gallows with hanging
 *   bells and a ruined spire half sunk in them;
 * - fg (`spades-fg`, 1.3; the view draws it along the level's top and, flipped, its bottom): dark cathedral spires
 *   with crockets, a bell hanging from one, rising from a fringe of storm cloud.
 * Puffs are shaded discs (lit up-left, a crease where a puff sits over another), dithered with a 4×4 Bayer matrix
 * (dithering is allowed on backgrounds, BIBLE §1.3). `SPADES` colours only, deterministic, seamless sideways (every
 * width a multiple of 4); each height covers the tallest level's vertical parallax without a wrap (a 64-row level:
 * far ≥ 426, mid ≥ 560, near ≥ 758 px). Written to `assets/spades/atlas/` as one `layer` frame each by `kit.ts`
 * during `npm run art:build`. No sample-pack source.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { SPADES } from '../../src/content/palettes.ts';

const R = SPADES.ramps;
/** The palette: 0 transparent, then named colours. */
const PAL: string[] = ['#000000'];
const idx = (hex: string): number => {
  const i = PAL.indexOf(hex);
  if (i > 0) return i;
  PAL.push(hex);
  return PAL.length - 1;
};
const col = (ramp: string, i: number): number => idx(R[ramp]![i]!);
const SKY = [col('sky', 0), col('sky', 1), col('sky', 2)];
const CL = [col('cloud', 0), col('cloud', 1), col('cloud', 2), col('cloud', 3), col('cloud', 4)];
const SH = [col('shadow', 0), col('shadow', 1), col('shadow', 2)];
const PE = [col('pearl', 0), col('pearl', 1), col('pearl', 2)];
const BR = [col('bronze', 0), col('bronze', 1)];
const FOG = idx(SPADES.fog ?? R['sky']![2]!);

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
const bayer = (x: number, y: number): number => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16;

/** Periodic value noise (period `p`, `cells` lattice points per period), cosine-smoothed, 0–1. */
function pnoise(x: number, p: number, cells: number, seed: number): number {
  const u = (x / p) * cells;
  const i = Math.floor(u);
  const t = (1 - Math.cos((u - i) * Math.PI)) / 2;
  const a = hash(seed, ((i % cells) + cells) % cells);
  const b = hash(seed, (((i + 1) % cells) + cells) % cells);
  return a + (b - a) * t;
}

/** A palette-indexed layer that wraps sideways (0 = transparent). */
class Layer {
  readonly px: Uint8Array;
  constructor(readonly w: number, readonly h: number) {
    this.px = new Uint8Array(w * h);
  }
  private i(x: number, y: number): number {
    return Math.round(y) * this.w + ((((Math.round(x) % this.w) + this.w) % this.w));
  }
  set(x: number, y: number, c: number): void {
    if (y < 0 || y >= this.h || c === undefined) return;
    this.px[this.i(x, y)] = c;
  }
  get(x: number, y: number): number {
    return y < 0 || y >= this.h ? 0 : this.px[this.i(x, y)]!;
  }
  rect(x: number, y: number, w: number, h: number, c: number): void {
    for (let yy = Math.round(y); yy < Math.round(y + h); yy++) for (let xx = Math.round(x); xx < Math.round(x + w); xx++) this.set(xx, yy, c);
  }
  /** A filled polygon (scanline, even-odd), wrapping sideways. */
  poly(pts: readonly (readonly [number, number])[], c: number): void {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const yc = y + 0.5;
      const xs: number[] = [];
      for (let k = 0; k < pts.length; k++) {
        const [x0, y0] = pts[k]!;
        const [x1, y1] = pts[(k + 1) % pts.length]!;
        if ((y0 <= yc && y1 > yc) || (y1 <= yc && y0 > yc)) xs.push(x0 + ((yc - y0) / (y1 - y0)) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k]! - 0.5); x <= Math.floor(xs[k + 1]! - 0.5); x++) this.set(x, y, c);
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: number): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) this.set(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), c);
  }
  disc(cx: number, cy: number, r: number, c: number): void {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) this.set(x, y, c);
  }
}

/** One cloud puff: centre, radius. */
type Puff = readonly [number, number, number];

/** Puffs are a little wider than tall: lumps of cloud, not balls. */
const EX = 1.25;
const EY = 0.85;

/**
 * A cloud bank, drawn the pixel-art way: each pixel belongs to the front-most puff over it (later in `list` is nearer;
 * `bankPuffs` sorts back to front), and each puff is flat tones cut by crescents: a thin rim and a lit crescent up-left,
 * a shade crescent on its right flank (tapering to nothing under it: bottoms melt into the mass), the body between. Where a nearer
 * puff's top lies over a puff behind, the pixel just above it steps one tone darker (a soft fold, never an outline).
 * Under `base` (when given) a gently rolling cloud floor lies behind the puffs and fills the bank to `bottom`, lit
 * where it shows between them; a bank with `base` wraps sideways (its puffs are given once, in 0..w). `ramp` is
 * dark → light, 3–5 colours: [fold?, shade?, body, lit, rim].
 */
function bank(L: Layer, list: readonly Puff[], ramp: readonly number[], base: number | null = null, bottom = L.h, seed = 0): void {
  if (!list.length) return;
  const full = base !== null;
  const n = ramp.length;
  // Tone ladder, dark → light: fold, shade, body, lit, rim (short ramps reuse their darkest).
  const tones = [ramp[0]!, ramp[Math.max(0, n - 4)]!, ramp[Math.max(0, n - 3)]!, ramp[n - 2]!, ramp[n - 1]!];
  const [SHADE, BODY, LIT, RIM] = [1, 2, 3, 4];
  const top = Math.max(0, Math.floor(Math.min(...list.map(([, cy, r]) => cy - r * EY))));
  const x0 = full ? 0 : Math.floor(Math.min(...list.map(([cx, , r]) => cx - r * EX)));
  const x1 = full ? L.w - 1 : Math.ceil(Math.max(...list.map(([cx, , r]) => cx + r * EX)));
  const W = x1 - x0 + 1;
  const H = bottom - top;
  if (H <= 0) return;
  const FLOOR = -2;
  const own = new Int16Array(W * H).fill(-1);
  const col = (x: number): number => (full ? ((x % W) + W) % W : x - x0);
  list.forEach(([cx, cy, r], k) => {
    const a = r * EX;
    const b = r * EY;
    for (let y = Math.max(top, Math.floor(cy - b)); y <= Math.min(bottom - 1, Math.ceil(cy + b)); y++)
      for (let x = Math.floor(cx - a); x <= Math.ceil(cx + a); x++) {
        if (((x + 0.5 - cx) / a) ** 2 + ((y + 0.5 - cy) / b) ** 2 > 1) continue;
        const xx = col(x);
        if (xx >= 0 && xx < W) own[(y - top) * W + xx] = k;
      }
  });
  // The cloud floor: a slow roll, periodic in the layer's width, behind every puff.
  const sd = seed || Math.round((base ?? 0) * 7);
  const floorTop = (x: number): number =>
    (base ?? 0) + (pnoise(x, L.w, 7, sd + 17) - 0.5) * 10 + (pnoise(x, L.w, 19, sd + 23) - 0.5) * 4;
  if (full)
    for (let x = 0; x < W; x++)
      for (let y = Math.max(top, Math.ceil(floorTop(x))); y < bottom; y++) {
        const i = (y - top) * W + x;
        if (own[i] === -1) own[i] = FLOOR;
      }
  const at = (x: number, y: number): number => (y < 0 || y >= H || x < 0 || x >= W ? -1 : own[y * W + x]!);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const k = own[y * W + x]!;
      if (k === -1) continue;
      let t: number;
      if (k === FLOOR) {
        const d = y + top - floorTop(x + x0);
        const falling = floorTop(x + x0 + 1) - floorTop(x + x0 - 1) > 0.5;
        t = d < 1 && !falling ? RIM : d < 3 ? LIT : BODY;
      } else {
        const [cx, cy, r] = list[k]!;
        const a = r * EX;
        const b = r * EY;
        let rx = x + x0 + 0.5 - cx;
        if (full) rx = ((((rx + L.w / 2) % L.w) + L.w) % L.w) - L.w / 2;
        const ry = y + top + 0.5 - cy;
        const out = (ox: number, oy: number): boolean => ((rx - ox) / a) ** 2 + ((ry - oy) / b) ** 2 > 1;
        if (out(1.2, 1.6)) t = RIM;
        else if (out(a * 0.3, b * 0.3)) t = LIT;
        else if (out(-a * 0.22, b * 0.05)) t = SHADE;
        else t = BODY;
      }
      // The soft fold: just above a nearer puff, one tone darker.
      const below = at(full ? (x + W) % W : x, y + 1);
      if (below >= 0 && below > k) t = Math.max(0, t - 1);
      L.set(x + x0, y + top, tones[t]!);
    }
}

/**
 * A row of puffs along a baseline, in 0..w (the bank wraps them), sorted back (higher) to front (lower): big base
 * puffs, and on about half of them one or two smaller crown puffs raised on their shoulders (cumulus, cauliflower).
 */
function bankPuffs(w: number, base: number, rMin: number, rMax: number, step: number, seed: number, rise = 0.55): Puff[] {
  const out: Puff[] = [];
  const n = Math.round(w / step);
  for (let k = 0; k < n; k++) {
    const x = (k * w) / n + (hash(seed, k) - 0.5) * step * 0.6;
    const r = rMin + (rMax - rMin) * hash(seed, k, 1);
    const y = base - r * rise + (hash(seed, k, 2) - 0.5) * r * 0.5;
    out.push([x, y, r]);
    const crowns = hash(seed, k, 3) < 0.55 ? (hash(seed, k, 4) < 0.4 ? 2 : 1) : 0;
    for (let c = 0; c < crowns; c++) {
      const cr = r * (0.45 + 0.2 * hash(seed, k, 5 + c));
      const side = c === 0 ? hash(seed, k, 7) - 0.5 : 0.35 - hash(seed, k, 8) * 0.7;
      out.push([x + side * r * 0.9, y - r * (0.55 + 0.25 * hash(seed, k, 9 + c)), cr]);
    }
  }
  return out.sort((a, b) => a[1] - b[1]);
}

/** A dithered vertical gradient: each stop turns the colour to `c` across `d` px centred on `y`. */
function bands(x: number, y: number, top: number, stops: readonly { y: number; c: number; d: number }[]): number {
  let c = top;
  for (const s of stops) {
    const t = (y - (s.y - s.d / 2)) / s.d;
    if (t >= 1 || (t > 0 && bayer(x, y) < t)) c = s.c;
  }
  return c;
}

// ---- architecture ------------------------------------------------------------------------------------------------

interface Stone {
  /** Lit face, shaded face, openings / deep shade. */
  readonly lit: number;
  readonly shade: number;
  readonly dark: number;
  readonly bell: number;
}

/** A bell tower on (x, base): a shaft, an open belfry with a bell, a spire. `w` wide, `h` to the spire's tip. */
function bellTower(L: Layer, x: number, base: number, w: number, h: number, s: Stone, broken = false): void {
  const shaftTop = base - Math.round(h * 0.62);
  L.rect(x, shaftTop, w, base - shaftTop, s.lit);
  L.rect(x + Math.ceil(w * 0.6), shaftTop, Math.floor(w * 0.4), base - shaftTop, s.shade);
  // Lancet windows down the shaft.
  for (let y = shaftTop + 6; y < base - 8; y += 12) L.rect(x + Math.floor(w / 2) - 1, y, 2, 5, s.dark);
  // Belfry: two piers and an arch, the bell inside.
  const bTop = shaftTop - Math.round(h * 0.16);
  L.rect(x - 1, bTop, w + 2, 2, s.lit);
  L.rect(x - 1, bTop + 2, 2, shaftTop - bTop - 2, s.lit);
  L.rect(x + w - 1, bTop + 2, 2, shaftTop - bTop - 2, s.shade);
  L.rect(x + 1, bTop + 2, w - 2, shaftTop - bTop - 2, s.dark);
  const bx = x + w / 2;
  const by = bTop + 4;
  L.poly([[bx - 1, by], [bx + 1, by], [bx + 3, by + 6], [bx - 3, by + 6]], s.bell);
  L.set(bx, by + 7, s.bell);
  L.rect(x - 2, shaftTop, w + 4, 1, s.shade);
  if (broken) {
    L.poly([[x - 1, bTop], [x + w * 0.5, bTop - 4], [x + w * 0.7, bTop - 1], [x + w + 1, bTop]], s.lit);
    return;
  }
  // Spire.
  const tip = base - h;
  L.poly([[x - 1, bTop], [x + w + 1, bTop], [x + w / 2 + 0.5, tip]], s.lit);
  L.poly([[x + w / 2, bTop], [x + w + 1, bTop], [x + w / 2 + 0.5, tip]], s.shade);
  L.set(Math.round(x + w / 2), tip - 1, s.lit);
  L.set(Math.round(x + w / 2), tip - 2, s.lit);
}

/** An arcade: `n` round arches on piers from (x, base), `aw` per bay, `h` tall; some arches broken. */
function arcade(L: Layer, x: number, base: number, n: number, aw: number, h: number, s: Stone, seed: number): void {
  const w = n * aw;
  L.rect(x, base - h, w, h, s.lit);
  L.rect(x, base - h, w, 2, s.shade);
  for (let k = 0; k < n; k++) {
    const ax = x + k * aw + 2;
    const iw = aw - 4;
    const top = base - h + 6;
    // The opening: a rectangle under a half disc.
    for (let y = top; y < base; y++)
      for (let xx = ax; xx < ax + iw; xx++) {
        const cy = top + iw / 2;
        const dx = xx + 0.5 - (ax + iw / 2);
        if (y >= cy || dx * dx + (y + 0.5 - cy) ** 2 <= (iw / 2) ** 2) L.set(xx, y, 0);
      }
    // Shade inside the right jamb.
    L.rect(ax + iw, top + iw / 2, 1, base - top - iw / 2, s.shade);
    if (hash(seed, k) < 0.35) {
      // A broken bay: the top gone in a jagged notch.
      for (let xx = x + k * aw; xx < x + (k + 1) * aw; xx++) {
        const cut = Math.round(2 + 4 * hash(seed, k, xx));
        for (let y = base - h; y < base - h + cut; y++) L.set(xx, y, 0);
      }
    }
  }
}

/** A column (a capital, a shaft, a base), sometimes broken. */
function column(L: Layer, x: number, base: number, h: number, s: Stone, broken: boolean): void {
  L.rect(x - 2, base - 2, 7, 2, s.lit);
  L.rect(x, base - h, 3, h - 2, s.lit);
  L.rect(x + 2, base - h, 1, h - 2, s.shade);
  if (broken) {
    L.set(x, base - h - 1, s.lit);
    L.set(x + 1, base - h - 2, s.lit);
  } else L.rect(x - 1, base - h - 2, 5, 2, s.lit);
}

/** A mourning angel on a plinth: folded wings, bowed head, a sword point-down. Base at (x, base). */
function angel(L: Layer, x: number, base: number, s: Stone): void {
  L.rect(x - 5, base - 4, 11, 4, s.shade);
  L.rect(x - 4, base - 5, 9, 1, s.lit);
  L.poly([[x - 3, base - 5], [x + 3, base - 5], [x + 2, base - 18], [x - 2, base - 18]], s.lit);
  L.poly([[x + 1, base - 5], [x + 3, base - 5], [x + 2, base - 18], [x + 1, base - 18]], s.shade);
  L.disc(x, base - 20, 2.2, s.lit);
  // Wings: folded, rising above the shoulders.
  L.poly([[x - 2, base - 17], [x - 6, base - 25], [x - 7, base - 14], [x - 4, base - 9]], s.lit);
  L.poly([[x + 2, base - 17], [x + 6, base - 25], [x + 7, base - 14], [x + 4, base - 9]], s.shade);
  // The sword, point down before it.
  L.line(x, base - 15, x, base - 6, s.dark);
  L.line(x - 2, base - 14, x + 2, base - 14, s.dark);
}

/** Gallows: a post, an arm, a brace and a bell on a rope. Base at (x, base), `dir` the arm's side. */
function gallows(L: Layer, x: number, base: number, h: number, dir: 1 | -1, body: number, rim: number, bell: number): void {
  // A gibbet: a thick post with a lit edge, a beam, a diagonal brace, a rope and a big bronze bell.
  L.rect(x, base - h, 5, h, body);
  L.rect(x + (dir > 0 ? 4 : 0), base - h, 1, h, rim);
  const armEnd = x + dir * Math.round(h * 0.42);
  L.rect(Math.min(x, armEnd), base - h, Math.abs(armEnd - x) + 5, 3, body);
  L.rect(Math.min(x, armEnd), base - h, Math.abs(armEnd - x) + 5, 1, rim);
  const bx = x + (dir > 0 ? 5 : 0);
  for (let k = 0; k < 3; k++) L.line(bx, base - h + 18 + k, bx + dir * 16, base - h + 3 + k, body);
  const rx = armEnd + (dir > 0 ? 2 : 2);
  L.line(rx, base - h + 3, rx, base - h + 14, body);
  L.poly([[rx - 2, base - h + 14], [rx + 3, base - h + 14], [rx + 6, base - h + 25], [rx - 5, base - h + 25]], bell);
  L.rect(rx - 1, base - h + 15, 1, 8, BR[1]!);
  L.rect(rx - 5, base - h + 25, 12, 1, body);
  L.rect(rx, base - h + 26, 1, 2, body);
}

// ---- the planes ----------------------------------------------------------------------------------------------------

function paintFar(): Layer {
  const W = 640;
  const H = 480;
  const L = new Layer(W, H);
  // The overcast sky: grey-blue up high, paling to the fog and cloud-white toward the horizon.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      L.set(x, y, bands(x, y, SKY[0]!, [{ y: 120, c: SKY[1]!, d: 70 }, { y: 205, c: SKY[2]!, d: 60 }, { y: 268, c: FOG, d: 40 }, { y: 318, c: CL[3]!, d: 30 }]));
  // The pale sun behind the overcast: a white disc, a pearl halo dithered into the sky.
  const sx = 452;
  const sy = 150;
  for (let y = sy - 60; y <= sy + 60; y++)
    for (let x = sx - 60; x <= sx + 60; x++) {
      const d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy);
      if (d <= 13) L.set(x, y, CL[4]!);
      else if (d <= 17) L.set(x, y, bayer(x, y) < (17 - d) / 4 ? CL[4]! : idx(R['pearl']![2]!));
      else if (d <= 34 && bayer(x, y) < ((34 - d) / 17) * 0.55) L.set(x, y, idx(R['pearl']![2]!));
      else if (d <= 58 && bayer(x, y) < ((58 - d) / 24) * 0.35) L.set(x, y, FOG);
    }
  // Thin streaks of high cloud, one veiling the sun.
  const streaks: readonly [number, number, number, number][] = [[60, 270, 70, 2], [148, 320, 180, 3], [166, 140, 90, 2], [210, 420, 260, 2], [232, 40, 120, 2], [96, 520, 150, 2]];
  streaks.forEach(([y, x0, len, th], k) => {
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const thick = Math.round(th * Math.sin(t * Math.PI) + (pnoise(i, len, 4, 300 + k) - 0.5) * 2);
      for (let dy = 0; dy < thick; dy++) L.set(x0 + i, y + dy, dy === 0 ? CL[4]! : CL[3]!);
      if (thick > 0) L.set(x0 + i, y + thick, CL[2]!);
    }
  });
  // Distant floating ruins: small islands fogged almost into the sky.
  const far: Stone = { lit: CL[3]!, shade: SKY[2]!, dark: SKY[1]!, bell: CL[2]! };
  const isles: readonly [number, number, number][] = [[90, 238, 34], [318, 214, 26], [540, 250, 40]];
  isles.forEach(([x, y, w], k) => {
    bank(L, [[x + w * 0.3, y + 3, w * 0.28], [x + w * 0.62, y + 4, w * 0.24], [x + w * 0.45, y + 6, w * 0.3]], [SKY[2]!, SKY[2]!, FOG, CL[3]!]);
    L.poly([[x + w * 0.2, y + 6], [x + w * 0.8, y + 6], [x + w * 0.5, y + 22 + k * 3]], SKY[2]!);
    if (k === 1) bellTower(L, x + w * 0.4, y, 6, 30, far);
    else {
      column(L, x + w * 0.25, y, 10, far, k === 0);
      column(L, x + w * 0.6, y, 13, far, false);
      L.rect(x + w * 0.2, y - 13, w * 0.5, 2, far.lit);
    }
  });
  // The endless cloud sea: three banks, each nearer one lower, larger and a step brighter on its crown.
  const seaBack = bankPuffs(W, 330, 9, 20, 16, 310, 0.5);
  bank(L, seaBack, [SKY[2]!, FOG, CL[3]!], 330);
  const seaMid = bankPuffs(W, 372, 14, 30, 24, 311, 0.5);
  bank(L, seaMid, [CL[2]!, FOG, CL[3]!, CL[4]!], 372);
  const seaFront = bankPuffs(W, 430, 20, 42, 34, 312, 0.45);
  bank(L, seaFront, [CL[1]!, CL[2]!, CL[3]!, CL[4]!], 430);
  return L;
}

function paintMid(): Layer {
  const W = 960;
  const H = 576;
  const L = new Layer(W, H);
  const stone: Stone = { lit: PE[2]!, shade: CL[1]!, dark: CL[0]!, bell: BR[1]! };
  // Floating islands carrying ruins: (x, top y, width, what stands on it).
  const isles: readonly [number, number, number, 'tower' | 'arcade' | 'angel' | 'columns'][] = [
    [40, 232, 120, 'tower'],
    [250, 300, 150, 'arcade'],
    [470, 210, 96, 'angel'],
    [640, 268, 170, 'columns'],
    [860, 330, 84, 'tower'],
  ];
  isles.forEach(([x, top, w, what], k) => {
    // The underside: a hanging root of cloud and pearl rock tapering down, chains with bells from it.
    const tail = 46 + Math.round(hash(400, k) * 40);
    L.poly([[x + w * 0.12, top + 8], [x + w * 0.88, top + 8], [x + w * 0.62, top + tail * 0.6], [x + w * 0.5, top + tail]], CL[1]!);
    L.poly([[x + w * 0.5, top + 8], [x + w * 0.88, top + 8], [x + w * 0.62, top + tail * 0.6], [x + w * 0.5, top + tail]], CL[0]!);
    for (let i = 0; i < 3; i++) {
      const cx = x + w * (0.3 + 0.2 * i);
      const len = 14 + Math.round(hash(401, k, i) * 26);
      for (let y = top + 10; y < top + 10 + len; y += 2) L.set(cx, y, SH[2]!);
      if (hash(402, k, i) < 0.5) L.poly([[cx - 1, top + 10 + len], [cx + 1, top + 10 + len], [cx + 3, top + 16 + len], [cx - 3, top + 16 + len]], BR[0]!);
    }
    // The island's cloud body: puffs along its rim, lit crowns.
    const isle: Puff[] = [];
    const n = Math.max(4, Math.round(w / 22));
    for (let i = 0; i < n; i++) {
      const px = x + (w * (i + 0.5)) / n;
      const r = 12 + hash(403, k, i) * 10;
      isle.push([px, top + 10 - r * 0.25 + hash(404, k, i) * 6, r]);
    }
    bank(L, isle.sort((a, b) => a[1] - b[1]), [CL[0]!, CL[1]!, CL[2]!, CL[3]!, CL[4]!]);
    // What stands on it.
    const base = top + 2;
    if (what === 'tower') bellTower(L, x + w * 0.4, base, 14, k === 0 ? 112 : 84, stone, k !== 0);
    else if (what === 'arcade') arcade(L, x + w * 0.12, base, 5, 20, 34, stone, 410 + k);
    else if (what === 'angel') {
      angel(L, x + w * 0.5, base, stone);
      column(L, x + w * 0.18, base, 22, stone, true);
      column(L, x + w * 0.8, base, 30, stone, false);
    } else {
      [0.1, 0.26, 0.42, 0.58, 0.74, 0.9].forEach((t, i) => column(L, x + w * t, base, 26 + ((i * 7) % 11), stone, i === 2 || i === 5));
      L.rect(x + w * 0.08, base - 40, w * 0.38, 3, stone.lit);
      L.rect(x + w * 0.08, base - 37, w * 0.38, 1, stone.shade);
    }
    // A last row of puffs over the island's foot, so the ruins stand in cloud.
    const foot: Puff[] = [];
    for (let i = 0; i < n + 1; i++) foot.push([x + (w * i) / n, top + 6 + hash(405, k, i) * 4, 6 + hash(406, k, i) * 5]);
    bank(L, foot.sort((a, b) => a[1] - b[1]), [CL[1]!, CL[2]!, CL[3]!, CL[4]!]);
  });
  // The cloud bank along the foot.
  const foot1 = bankPuffs(W, 470, 18, 40, 30, 420, 0.5);
  bank(L, foot1, [CL[1]!, CL[2]!, CL[3]!, CL[4]!], 470);
  const foot2 = bankPuffs(W, 520, 22, 46, 38, 421, 0.45);
  bank(L, foot2, [CL[0]!, CL[1]!, CL[2]!, CL[3]!], 520);
  return L;
}

function paintNear(): Layer {
  const W = 1280;
  const H = 768;
  const L = new Layer(W, H);
  // Silhouettes half sunk in the near cloud: gallows with bells, a ruined spire, a leaning grave cross.
  const body = SH[2]!;
  const rim = CL[0]!;
  gallows(L, 150, 500, 128, 1, body, rim, BR[0]!);
  gallows(L, 760, 510, 150, -1, body, rim, BR[0]!);
  gallows(L, 1130, 496, 116, 1, body, rim, BR[0]!);
  // The ruined spire: a tall broken shaft with a lancet, its spire snapped.
  L.rect(420, 330, 26, 230, body);
  L.rect(440, 330, 6, 230, rim);
  L.poly([[418, 330], [448, 330], [440, 300], [430, 316], [424, 296]], body);
  for (let y = 360; y < 520; y += 34) L.rect(430, y, 5, 14, SH[1]!);
  L.poly([[446, 380], [470, 392], [446, 404]], body);
  // A leaning grave cross.
  L.line(980, 520, 994, 404, body);
  L.line(981, 520, 995, 404, body);
  L.line(982, 520, 996, 404, rim);
  L.line(970, 432, 1010, 438, body);
  L.line(970, 433, 1010, 439, body);
  // The cumulus banks: big puffs, crowned white, grey-violet in their folds.
  const back = bankPuffs(W, 560, 30, 70, 56, 500, 0.55);
  bank(L, back, [CL[0]!, CL[2]!, CL[3]!, CL[4]!], 560);
  const front = bankPuffs(W, 650, 40, 96, 80, 501, 0.5);
  bank(L, front, [SH[2]!, CL[1]!, CL[2]!, CL[3]!, CL[4]!], 650);
  bank(L, bankPuffs(W, 748, 46, 104, 92, 502, 0.42), [SH[2]!, CL[0]!, CL[1]!, CL[2]!, CL[3]!], 748);
  return L;
}

function paintFg(): Layer {
  const W = 640;
  const H = 72;
  const L = new Layer(W, H);
  // Dark grey-violet, never ink: the enemies stay the darkest things on screen (§12.3).
  const body = SH[0]!;
  const rim = SH[1]!;
  // The storm's underside along the edge (row 0 is the level's edge; the view flips the strip for the bottom): a band
  // with a scalloped hem of hanging puffs.
  L.rect(0, 0, W, 5, body);
  for (let k = 0; k < 40; k++) L.disc(k * 16 + (hash(600, k) - 0.5) * 8, 3 + hash(602, k) * 3, 5 + hash(601, k) * 6, body);
  // Inverted cathedral spires (rising, once flipped): a tower with a lancet slit and a belt, then a tapering spire with
  // crockets on both edges and a finial; lit on the left edge.
  const spires: readonly [number, number, number][] = [[70, 22, 60], [232, 16, 44], [392, 26, 66], [540, 18, 50]];
  for (const [x, w, h] of spires) {
    const tower = Math.round(h * 0.38);
    L.rect(x - w / 2, 0, w, tower, body);
    L.rect(x - 1, Math.round(tower * 0.3), 2, Math.round(tower * 0.45), rim);
    L.rect(x - w / 2 - 2, tower - 2, w + 4, 2, body);
    const sw = w - 4;
    const tip = h - 4;
    L.poly([[x - sw / 2, tower], [x + sw / 2, tower], [x + 0.5, tip]], body);
    for (let y = tower + 5; y < tip - 4; y += 6) {
      const half = (sw / 2) * (1 - (y - tower) / (tip - tower));
      L.set(x - half - 1, y, body);
      L.set(x - half - 2, y + 1, body);
      L.set(x + half + 1, y, body);
      L.set(x + half + 2, y + 1, body);
    }
    L.line(x - sw / 2 + 1, tower, x, tip - 1, rim);
    L.disc(x + 0.5, tip + 1, 1.6, body);
    L.rect(x, tip + 2, 1, 3, body);
  }
  // A bell on a chain between two spires.
  L.line(312, 8, 312, 24, body);
  L.poly([[309, 24], [316, 24], [320, 34], [305, 34]], body);
  L.line(310, 25, 307, 33, rim);
  L.rect(311, 35, 3, 2, body);
  return L;
}

// ---- output --------------------------------------------------------------------------------------------------------

function write(dir: string, id: string, L: Layer): string {
  const png = new PNG({ width: L.w, height: L.h });
  const rgb = PAL.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] as const);
  for (let i = 0; i < L.w * L.h; i++) {
    const c = L.px[i]!;
    if (!c) continue;
    const [r, g, b] = rgb[c]!;
    png.data[i * 4] = r;
    png.data[i * 4 + 1] = g;
    png.data[i * 4 + 2] = b;
    png.data[i * 4 + 3] = 255;
  }
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${id}.png`);
  writeFileSync(file, PNG.sync.write(png));
  const json = {
    frames: { layer: { frame: { x: 0, y: 0, w: L.w, h: L.h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: L.w, h: L.h }, sourceSize: { w: L.w, h: L.h } } },
    meta: { app: 'spade art:build (spades backdrops)', image: `${id}.png`, format: 'RGBA8888', size: { w: L.w, h: L.h }, scale: '1' },
  };
  writeFileSync(join(dir, `${id}.json`), `${JSON.stringify(json, null, 1)}\n`);
  return `${file} (1 frame, ${L.w}×${L.h})`;
}

/** Paints the Firmament's four planes into `dir`; returns the files written. */
export function paintFirmamentBackdrops(dir: string): string[] {
  return [write(dir, 'spades-far', paintFar()), write(dir, 'spades-mid', paintMid()), write(dir, 'spades-near', paintNear()), write(dir, 'spades-fg', paintFg())];
}
