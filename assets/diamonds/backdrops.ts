/**
 * ♦ Crimson Weald backdrops, painted new (P3-DI-T24; the user, 2026-12-07: "choose a nice cool looking background").
 * DESIGN_BIBLE §12.4's planes, back to front:
 * - far (`diamonds-far`, scroll 0.1): a crimson dusk in dithered bands, stars, a great rose-gold moon in its halo with
 *   cloud streaks across it, two ridges (the far hills, then a pine treeline), the castle on its crag with pennants and
 *   lit windows, mist at its foot;
 * - mid (`diamonds-mid`, 0.3): the ruined curtain wall: towers (two broken), crenellations, a collapsed breach, an
 *   arcade and a gatehouse arch you see the dusk through, heraldic banners (azure and crimson, the ♦ lozenge in gold),
 *   lit arrow slits, ivy, pines, mist along the foot;
 * - near (`diamonds-near`, 0.6): the forest: great dark trunks with fissured bark, the crimson canopy and hanging moss,
 *   rose-gold shafts of light with motes, thorny undergrowth with a few roses.
 * Palette-indexed from `DIAMONDS` (+ nothing else), deterministic (seeded hashes), seamless sideways (every width a
 * multiple of 4, so the Bayer dither wraps too); each height covers the tallest ♦ level's vertical parallax without a
 * wrap (7♦: 52 rows with the bound, so far ≥ 408, mid ≥ 502, near ≥ 643 px). Written straight to
 * `assets/diamonds/atlas/` as one `layer` frame each (the atlas format of `tools/art/kit.ts`) by `kit.ts` during
 * `npm run art:build`. Drawn new: no sample-pack source.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { DIAMONDS } from '../../src/content/palettes.ts';

const r = DIAMONDS.ramps;
const SH = r['shadow']!;
const LF = r['foliage']!;
const RG = r['roseGold']!;
const AZ = r['azure']!;
const HG = r['heraldGold']!;
const TORCH = r['torch']![0]!;

/** A 0–1 hash of integers (the same mix as `tools/art/kit.ts`). */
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
const bayer = (x: number, y: number): number => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16;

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

/** A palette-indexed layer that wraps sideways (0 = transparent). */
class Layer {
  readonly px: Uint8Array;
  constructor(readonly w: number, readonly h: number) {
    this.px = new Uint8Array(w * h);
  }
  private i(x: number, y: number): number {
    const xx = ((Math.round(x) % this.w) + this.w) % this.w;
    return Math.round(y) * this.w + xx;
  }
  set(x: number, y: number, c: number): void {
    if (y < 0 || y >= this.h) return;
    this.px[this.i(x, y)] = c;
  }
  get(x: number, y: number): number {
    return y < 0 || y >= this.h ? 0 : this.px[this.i(x, y)]!;
  }
  rect(x: number, y: number, w: number, h: number, c: number): void {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, c);
  }
  /** A filled disc (pixel centres within r). */
  disc(cx: number, cy: number, rad: number, c: number): void {
    for (let y = Math.floor(cy - rad); y <= Math.ceil(cy + rad); y++)
      for (let x = Math.floor(cx - rad); x <= Math.ceil(cx + rad); x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= rad * rad) this.set(x, y, c);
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
  /** A 1-px line. */
  line(x0: number, y0: number, x1: number, y1: number, c: number): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) this.set(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), c);
  }
}

/** A dithered vertical gradient: from `top`, each stop turns the colour to `c` across `d` px centred on `y`. */
function bands(x: number, y: number, top: number, stops: readonly { y: number; c: number; d: number }[]): number {
  let c = top;
  for (const s of stops) {
    const t = (y - (s.y - s.d / 2)) / s.d;
    if (t >= 1 || (t > 0 && bayer(x, y) < t)) c = s.c;
  }
  return c;
}

/** A pine silhouette: tiers of jagged boughs on a spine, base at (x, base), `h` tall; rim pixels on the right. */
function pine(L: Layer, x: number, base: number, h: number, body: number, rim: number, seed: number, rimEvery = 2): void {
  for (let dy = 0; dy < h; dy++) {
    const y = base - h + dy;
    const k = dy / h;
    const tier = (dy % 13) / 13;
    const hw = Math.round(k * h * 0.2 * (0.5 + 0.5 * tier) + (hash(seed, dy) < 0.3 ? 1 : 0));
    for (let xx = x - hw; xx <= x + hw; xx++) L.set(xx, y, body);
    if (rim && dy % rimEvery === 0 && hw > 0) L.set(x + hw, y, rim);
  }
  L.set(x, base - h - 1, body);
}

/** Writes `<id>.png` + a JSON-hash atlas with one `layer` frame (the shape `tools/art/kit.ts` saves). */
function save(outDir: string, id: string, L: Layer, pal: readonly string[]): string {
  mkdirSync(outDir, { recursive: true });
  const png = new PNG({ width: L.w, height: L.h });
  png.data.fill(0);
  const rgb = pal.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] as const);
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
  const json = { frames: { layer: frame }, meta: { app: 'spade art:build (diamonds backdrops)', image: `${id}.png`, format: 'RGBA8888', size: { w: L.w, h: L.h }, scale: '1' } };
  writeFileSync(join(outDir, `${id}.json`), `${JSON.stringify(json, null, 1)}\n`);
  return `${file} (1 frames, ${L.w}×${L.h})`;
}

// ---- far: the dusk, the moon, the castle on its crag ------------------------------------------------------------

/** The moon's centre and radius in the far layer (px). */
export const MOON = { x: 456, y: 146, r: 40 } as const;

function paintFar(): { L: Layer; pal: string[] } {
  const W = 640;
  const H = 480;
  const L = new Layer(W, H);
  const pal = ['#000000', SH[0]!, SH[1]!, SH[2]!, LF[0]!, LF[1]!, LF[2]!, LF[3]!, RG[0]!, RG[1]!, RG[2]!, TORCH];
  const [s1, s2, f0, f1, f2, f3, r0, r1, r2, t] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  // The dusk: near-black maroon overhead, down through the crimsons to a rose-gold glow on the horizon.
  const sky = [
    { y: 124, c: s2, d: 32 },
    { y: 184, c: f0, d: 26 },
    { y: 232, c: f1, d: 20 },
    { y: 274, c: f2, d: 16 },
    { y: 306, c: f3, d: 12 },
    { y: 330, c: r0, d: 8 },
  ];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) L.set(x, y, bands(x, y, s1, sky));
  const { x: MX, y: MY, r: MR } = MOON;
  const md = (x: number, y: number): number => Math.hypot(x + 0.5 - MX, y + 0.5 - MY);
  // Stars in the dark overhead, clear of the moon's glow; the brightest twinkle (a cross).
  for (let k = 0, n = 0; n < 52 && k < 4000; k++) {
    const x = Math.floor(hash(51, k) * W);
    const y = Math.floor(hash(52, k) * 176);
    if (md(x, y) < MR + 30) continue;
    const b = hash(53, k);
    L.set(x, y, b < 0.12 ? r1 : b < 0.5 ? r2 : f2);
    if (b < 0.06) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) L.set(x + dx, y + dy, f2);
    n++;
  }
  // The halo: a crimson ring, then a dithered glow fading into the sky.
  for (let y = MY - 66; y <= MY + 66; y++)
    for (let x = MX - 66; x <= MX + 66; x++) {
      const d = md(x, y);
      if (d <= MR) continue;
      if (d <= MR + 5) {
        if (bayer(x, y) < 0.6) L.set(x, y, f2);
      } else if (d <= MR + 24) {
        const dens = 0.5 * (1 - (d - MR - 5) / 19);
        if (bayer(x, y) < dens && L.get(x, y) <= f0) L.set(x, y, f1);
      }
    }
  // The moon: pale rose-gold, its lower-left limb shaded, faint peach seas (dithered), a few craters.
  for (let y = MY - MR - 1; y <= MY + MR + 1; y++)
    for (let x = MX - MR - 1; x <= MX + MR + 1; x++) {
      const d = md(x, y);
      if (d > MR) continue;
      const lit = (x + 0.5 - MX) * 0.6 - (y + 0.5 - MY) * 0.8;
      L.set(x, y, d > MR - 3 && lit < -6 ? r0 : r1);
    }
  const seas: readonly (readonly [number, number, number, number])[] = [[-13, -9, 12, 8], [9, 9, 14, 7], [-4, 19, 9, 5], [15, -15, 6, 5]];
  for (const [ox, oy, rx, ry] of seas)
    for (let y = MY + oy - ry; y <= MY + oy + ry; y++)
      for (let x = MX + ox - rx; x <= MX + ox + rx; x++)
        if (((x + 0.5 - MX - ox) / rx) ** 2 + ((y + 0.5 - MY - oy) / ry) ** 2 <= 1 && md(x, y) < MR - 1 && bayer(x, y) < 0.375) L.set(x, y, r0);
  for (const [ox, oy, cr] of [[17, -17, 4], [-21, 7, 3], [4, -26, 2.5], [25, 4, 3], [-9, 27, 2.5]] as const) {
    for (let y = MY + oy - cr - 1; y <= MY + oy + cr + 1; y++)
      for (let x = MX + ox - cr - 1; x <= MX + ox + cr + 1; x++) {
        const d = Math.hypot(x + 0.5 - MX - ox, y + 0.5 - MY - oy);
        if (d <= cr && d > cr - 1.2 && md(x, y) < MR - 1) L.set(x, y, (x - MX - ox) - (y - MY - oy) < 0 ? r0 : r1);
      }
  }
  // Clouds: long banks darker than the sky they cross, a puffy top dithered into the sky, the underside lit by the
  // afterglow below the horizon; a silver (rose-gold) lining where the moon is behind them.
  const clouds: readonly (readonly [number, number, number, number, number, number, number])[] = [
    // y (base), x0, length, height, body, lit underside, seed
    [MY + 14, MX - 110, 230, 10, f0, f1, 1],
    [MY + 31, MX - 36, 132, 6, s2, f0, 2],
    [218, 10, 310, 13, s2, f1, 4],
    [262, 460, 300, 12, f0, f2, 6],
    [302, 150, 230, 8, f1, f3, 7],
  ];
  for (const [y0, x0, len, ch, body, lit, seed] of clouds)
    for (let i = 0; i < len; i++) {
      const x = x0 + i;
      const env = Math.pow(Math.sin((Math.PI * (i + 0.5)) / len), 0.7);
      const puff = 0.5 + 0.5 * Math.abs(Math.sin(i / (8 + 6 * hash(seed, 1)) + seed)) * (0.7 + 0.3 * hash(seed, i >> 4));
      const h = Math.round(ch * env * puff);
      if (h < 2) continue;
      const top = y0 - h;
      const behind = L.get(x, top - 1);
      const moonlit = behind >= r0 && behind <= r2;
      for (let y = top; y <= y0; y++) {
        if (y === top && !moonlit && bayer(x, y) < 0.5) continue;
        L.set(x, y, y === top && moonlit ? r0 : y >= y0 - (h > 6 ? 1 : 0) ? lit : body);
      }
    }
  // A few birds crossing the moon.
  for (const [bx, by] of [[MX - 58, MY - 22], [MX - 46, MY - 31], [MX - 70, MY - 36]] as const)
    for (const [dx, dy] of [[-2, -1], [-1, 0], [0, -1], [1, 0], [2, -1]] as const) L.set(bx + dx, by + dy, s1);
  // Ridge A: the far hills against the glow (valleys let the horizon band show).
  const ridgeA = (x: number): number => Math.round(348 - (10 + 34 * fbm(x, W, 61)));
  for (let x = 0; x < W; x++) {
    const top = ridgeA(x);
    for (let y = top; y < H; y++) L.set(x, y, f1);
    L.set(x, top, f2);
  }
  // Ridge B and its pine treeline: the dark treeline against the crimson dusk.
  const ridgeB = (x: number): number => Math.round(372 - (6 + 20 * fbm(x, W, 71)));
  for (let x = 0; x < W; x++) for (let y = ridgeB(x); y < H; y++) L.set(x, y, s2);
  for (let x = 0, k = 0; x < W; k++) {
    const tall = hash(72, k) < 0.18;
    const h = Math.round((tall ? 20 : 7) + hash(73, k) * (tall ? 12 : 13));
    pine(L, x, ridgeB(x) + 2, h, s2, 0, 74 + k);
    x += 3 + Math.floor(hash(75, k) * 6);
  }
  // The castle on its crag (left of the moon), the far layer's nearest silhouette (so its darkest): a curtain wall,
  // the keep and its spire, two roofed towers, pennants. Painted in stand-in indices first, so the rims below find
  // only its own edges.
  const CX = 120;
  const K = 250;
  const PEN = 251;
  L.poly(
    [
      [CX - 58, 390], [CX - 50, 366], [CX - 41, 348], [CX - 36, 326], [CX - 31, 312], [CX - 28, 298], [CX - 20, 288],
      [CX - 14, 276], [CX + 2, 273], [CX + 14, 271], [CX + 30, 268], [CX + 38, 276], [CX + 46, 279], [CX + 52, 290],
      [CX + 57, 306], [CX + 63, 316], [CX + 68, 334], [CX + 76, 346], [CX + 84, 368], [CX + 92, 390],
    ],
    K,
  );
  const wall = (x0: number, y0: number, w: number, h: number, merlon: number): void => {
    L.rect(x0, y0, w, h, K);
    for (let x = x0; x < x0 + w; x++) if ((x - x0) % (merlon * 2 - 1) < merlon) L.rect(x, y0 - 2, 1, 2, K);
  };
  wall(CX - 18, 254, 80, 16, 3);
  wall(CX + 4, 218, 26, 36, 3);
  L.rect(CX + 13, 196, 7, 22, K);
  L.poly([[CX + 11, 196], [CX + 22, 196], [CX + 16.5, 178]], K);
  for (const [tx, ty, tw] of [[CX - 16, 226, 11], [CX + 46, 230, 12]] as const) {
    L.rect(tx, ty, tw, 30, K);
    L.poly([[tx - 2, ty], [tx + tw + 2, ty], [tx + tw / 2, ty - 18]], K);
  }
  for (const [px, py, len] of [[CX + 16, 178, 9], [CX - 11, 208, 6], [CX + 52, 212, 6]] as const) {
    L.rect(px, py - 7, 1, 7, K);
    for (let i = 0; i < len; i++) L.rect(px + 1 + i, py - 7 + (i % 3 === 2 ? 1 : 0), 1, i < len - 2 ? 2 : 1, PEN);
  }
  // Moonlit rims on its right edges (the moon is to the right), where sky is behind them; lit windows.
  for (let y = 170; y < 392; y++)
    for (let x = CX - 64; x < CX + 100; x++) {
      const n = L.get(x + 1, y);
      if (L.get(x, y) === K && n !== K && n !== PEN && n !== s1 && n !== s2) L.set(x, y, f0);
    }
  for (let i = 0; i < L.px.length; i++) {
    if (L.px[i] === K) L.px[i] = s1;
    else if (L.px[i] === PEN) L.px[i] = f2;
  }
  for (const [wx, wy] of [[CX + 9, 228], [CX + 22, 228], [CX + 15, 240], [CX - 12, 236], [CX + 50, 240], [CX + 30, 260], [CX + 2, 260], [CX + 15, 202]] as const)
    L.rect(wx, wy, 1, 2, t);
  // Mist at the crag's foot and over the treeline, then the dark ground (the bottom matches the top: no seam).
  for (let y = 352; y < 424; y++) {
    const dens = 0.55 * Math.exp(-(((y - 380) / 18) ** 2));
    for (let x = 0; x < W; x++) {
      const c = L.get(x, y);
      if ((c === s2 || c === s1) && bayer(x, y) < dens) L.set(x, y, c === s2 ? f0 : s2);
    }
  }
  for (let y = 410; y < H; y++) for (let x = 0; x < W; x++) if (bands(x, y, s2, [{ y: 440, c: s1, d: 24 }]) === s1) L.set(x, y, s1);
  return { L, pal };
}

// ---- mid: the ruined curtain wall and its banners ---------------------------------------------------------------

function paintMid(): { L: Layer; pal: string[] } {
  const W = 960;
  const H = 512;
  const L = new Layer(W, H);
  const pal = ['#000000', SH[0]!, SH[1]!, SH[2]!, LF[0]!, LF[1]!, AZ[0]!, HG[0]!, TORCH, LF[2]!, HG[1]!];
  const [s0, s1, s2, f0, f1, az, hg, t, f2, hg1] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  type Seg = { x0: number; x1: number; top: (x: number) => number; merlon: number; tower: boolean };
  const jag = (x: number, base: number, amp: number, seed: number): number => base + Math.round(amp * hash(seed, x >> 1));
  const segs: Seg[] = [
    { x0: 0, x1: 56, top: () => 296, merlon: 5, tower: false },
    { x0: 56, x1: 120, top: (x) => (x < 92 ? 196 : jag(x, 202 + (x - 92) * 0.9, 10, 11)), merlon: 4, tower: true },
    { x0: 120, x1: 330, top: () => 292, merlon: 5, tower: false },
    { x0: 330, x1: 388, top: (x) => jag(x, 172 + Math.abs(x - 352) * 0.35, 9, 12), merlon: 0, tower: true },
    { x0: 388, x1: 520, top: (x) => Math.round(292 + 74 * Math.pow(Math.sin((Math.PI * (x - 388)) / 132), 1.4) + 4 * hash(13, x >> 1)), merlon: 0, tower: false },
    { x0: 520, x1: 578, top: () => 206, merlon: 4, tower: true },
    { x0: 578, x1: 800, top: () => 298, merlon: 5, tower: false },
    { x0: 800, x1: 858, top: (x) => (x > 830 ? 184 : jag(x, 186 + (830 - x) * 0.8, 9, 14)), merlon: 4, tower: true },
    { x0: 858, x1: 960, top: () => 296, merlon: 5, tower: false },
  ];
  const topAt = new Int32Array(W);
  for (const s of segs)
    for (let x = s.x0; x < s.x1; x++) {
      let top = s.top(x);
      // Crenellations (whole merlons only, away from the segment's ends).
      if (s.merlon && x - s.x0 > 1 && s.x1 - x > 1 && (x - s.x0) % (s.merlon * 2 - 1) < s.merlon) top -= s.tower ? 5 : 4;
      topAt[x] = top;
      for (let y = top; y < H; y++) L.set(x, y, s2);
    }
  // Ashlar courses: dark mortar lines, staggered joints (low contrast: the wall sits back).
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (L.get(x, y) !== s2 || y < topAt[x]! + 3) continue;
      const course = Math.floor(y / 10);
      if (y % 10 === 0 && course % 2 === 0 && hash(21, x >> 3, course) < 0.55) L.set(x, y, s1);
      else if (y % 10 > 1 && (x + (course % 2) * 9) % 18 === 0 && hash(22, x, course) < 0.4) L.set(x, y, s1);
    }
  // The arcade's arches and the gatehouse (with its portcullis half raised): openings onto the dusk.
  const arch = (cx: number, w: number, spring: number, bottom: number): void => {
    const rad = w / 2;
    for (let y = spring - rad; y < bottom; y++)
      for (let x = Math.round(cx - rad); x < Math.round(cx + rad); x++) {
        if (y < spring && (x + 0.5 - cx) ** 2 + (y + 0.5 - spring) ** 2 > rad * rad) continue;
        L.set(x, y, 0);
      }
    // Voussoirs: a lit ring on the arch's right shoulder.
    for (let a = -Math.PI; a <= 0; a += 0.04) {
      const x = Math.round(cx + Math.cos(a) * (rad + 1));
      const y = Math.round(spring + Math.sin(a) * (rad + 1));
      if (L.get(x, y) === s2 || L.get(x, y) === s1) L.set(x, y, a > -Math.PI / 2 ? f0 : s1);
    }
  };
  for (const cx of [162, 226, 290]) arch(cx, 24, 352, 404);
  arch(680, 40, 352, 410);
  for (let y = 332; y < 372; y++) for (let x = 661; x < 700; x++) if (L.get(x, y) === 0 && ((x - 661) % 6 === 0 || (y - 332) % 7 === 0)) L.set(x, y, s1);
  for (let x = 661; x < 700; x += 6) L.rect(x, 372, 1, 3, s1);
  // Pines in front of the breach and between the towers.
  pine(L, 452, 410, 158, s1, f0, 31, 3);
  pine(L, 476, 408, 104, s1, f0, 32, 3);
  pine(L, 912, 404, 124, s1, f0, 33, 3);
  pine(L, 18, 406, 92, s1, f0, 34, 3);
  // Moonlight from the upper right: the top edge of every merlon and tower, and their right faces.
  for (let x = 0; x < W; x++)
    for (let y = 0; y < H; y++) {
      const c = L.get(x, y);
      if (c !== s2) continue;
      if (L.get(x, y - 1) === 0) {
        L.set(x, y, bayer(x, y) < 0.35 ? f1 : f0);
        break;
      }
    }
  for (let y = 0; y < 400; y++)
    for (let x = 0; x < W; x++) if (L.get(x, y) === s2 && L.get(x + 1, y) === 0 && L.get(x, y - 1) !== 0) L.set(x, y, f0);
  // Arrow slits: most lit by torches within, a few dark.
  const slits: readonly (readonly [number, number])[] = [[78, 228], [78, 262], [100, 300], [356, 206], [356, 248], [372, 290], [544, 236], [552, 270], [826, 220], [826, 256], [844, 296]];
  slits.forEach(([x, y], k) => {
    const lit = hash(41, k) < 0.7;
    L.rect(x, y, 2, 7, lit ? t : s0);
    if (lit) L.set(x, y - 1, f2);
  });
  for (const [x, y] of [[668, 318], [690, 318]] as const) L.rect(x, y, 3, 3, t);
  // Heraldic banners hung under the battlements: azure with the gold ♦ lozenge, crimson with a gold band and ♦.
  const banner = (x: number, y0: number, w: number, len: number, azure: boolean, tattered = false): void => {
    for (let i = -1; i <= w; i++) L.set(x + i, y0, hg);
    const body = azure ? az : f1;
    for (let y = y0 + 1; y <= y0 + len; y++) {
      const fromEnd = y0 + len - y;
      for (let i = 0; i < w; i++) {
        if (fromEnd < 4 && Math.abs(i - (w - 1) / 2) < 4 - fromEnd) continue; // swallowtail
        if (tattered && fromEnd < 7 && hash(51, x + i, y) < 0.35) continue;
        L.set(x + i, y, i === 0 ? s1 : body);
      }
    }
    const lz = (cy: number): void => {
      const cx = x + (w - 1) / 2;
      for (let dy = -3; dy <= 3; dy++)
        for (let i = 0; i < w; i++) if (Math.abs(x + i - cx) + Math.abs(dy) <= 3.2) L.set(x + i, cy + dy, dy === -3 ? hg1 : hg);
    };
    if (azure) lz(y0 + Math.round(len * 0.42));
    else {
      L.rect(x + 1, y0 + Math.round(len * 0.28), w - 1, 2, hg);
      lz(y0 + Math.round(len * 0.58));
    }
  };
  banner(150, 297, 10, 40, true);
  banner(250, 297, 10, 46, false);
  banner(543, 212, 12, 56, true);
  banner(612, 303, 10, 38, false);
  banner(742, 303, 10, 42, true);
  banner(822, 192, 10, 30, false, true);
  // Ivy climbing the wall's foot.
  for (let k = 0; k < 16; k++) {
    let x = Math.floor(hash(61, k) * W);
    const len = 30 + Math.floor(hash(62, k) * 70);
    for (let i = 0; i < len; i++) {
      const y = 400 - i;
      if (L.get(x, y) !== s2 && L.get(x, y) !== s1) break;
      L.set(x, y, f0);
      if (hash(63, k, i) < 0.3) L.set(x + (hash(64, k, i) < 0.5 ? -1 : 1), y, hash(65, k, i) < 0.3 ? f1 : f0);
      if (hash(66, k, i) < 0.2) x += hash(67, k, i) < 0.5 ? -1 : 1;
    }
  }
  // Mist along the foot, then the dark ground.
  for (let y = 392; y < 432; y++) {
    const dens = 0.5 * Math.exp(-(((y - 410) / 11) ** 2));
    for (let x = 0; x < W; x++) if (L.get(x, y) !== 0 && bayer(x + 1, y) < dens) L.set(x, y, f0);
  }
  for (let y = 404; y < H; y++) for (let x = 0; x < W; x++) if (L.get(x, y) === 0) L.set(x, y, bayer(x, y) < 0.5 * Math.exp(-(((y - 410) / 11) ** 2)) ? f0 : s1);
  for (let y = 432; y < H; y++) for (let x = 0; x < W; x++) L.set(x, y, s1);
  return { L, pal };
}

// ---- near: the forest -------------------------------------------------------------------------------------------

function paintNear(): { L: Layer; pal: string[] } {
  const W = 1280;
  const H = 656;
  const L = new Layer(W, H);
  const pal = ['#000000', SH[0]!, SH[1]!, SH[2]!, LF[0]!, LF[1]!, LF[2]!, RG[0]!, LF[3]!];
  const [s0, s1, s2, f0, f1, f2, r0, f3] = [1, 2, 3, 4, 5, 6, 7, 8];
  // Trunks: great dark boles, a shadowed left side, fissured bark, a moonlit right edge, root flares.
  const trunks: readonly (readonly [number, number, number])[] = [
    // x at the base, width, lean (px from base to crown)
    [70, 30, -12],
    [380, 40, -6],
    [640, 18, 10],
    [880, 34, -10],
    [1120, 22, 6],
  ];
  trunks.forEach(([bx, w, lean], k) => {
    for (let y = 60; y < H; y++) {
      const v = y / H;
      const cx = bx + lean * (1 - v);
      const flare = y > H - 64 ? ((y - (H - 64)) / 64) ** 2 * 18 : 0;
      const hw = (w / 2) * (0.82 + 0.18 * v) + flare;
      const x0 = Math.round(cx - hw);
      const x1 = Math.round(cx + hw);
      for (let x = x0; x <= x1; x++) {
        const u = (x - x0) / Math.max(1, x1 - x0);
        let c = u < 0.14 ? s0 : s1;
        if (x >= x1 - 1) c = s2;
        if (x === x1 && y % 3 !== 0) c = hash(81, k, y >> 2) < 0.4 ? f0 : s2;
        // Fissures: dark vertical seams with gaps.
        if (u > 0.2 && u < 0.85 && (x - x0 + k * 3) % 6 === 0 && hash(82, k, x, y >> 3) < 0.8) c = s0;
        L.set(x, y, c);
      }
    }
    // A knot and a branch up into the canopy.
    const ky = 250 + Math.floor(hash(83, k) * 220);
    const kx = bx + lean * (1 - ky / H);
    for (let y = ky - 4; y <= ky + 4; y++)
      for (let x = Math.round(kx - 3); x <= Math.round(kx + 3); x++)
        if (((x + 0.5 - kx) / 3) ** 2 + ((y + 0.5 - ky) / 4) ** 2 <= 1) L.set(x, y, ((x - kx) > 1 && y < ky) ? s2 : s0);
    const dir = hash(84, k) < 0.5 ? -1 : 1;
    const by = 150 + Math.floor(hash(85, k) * 70);
    const bxx = bx + lean * (1 - by / H);
    for (let i = 0; i < 90; i++) {
      const x = bxx + dir * i * 0.9;
      const y = by - i * 0.85;
      const th = Math.max(1, Math.round(6 - i / 18));
      for (let j = 0; j < th; j++) L.set(x, y + j, j === 0 ? s2 : s1);
    }
  });
  // The canopy: crimson leaf masses (one silhouette: lit only along its true upper-right edges, shadowed along its
  // underside, a sparse leaf texture inside); holes let the dusk through.
  const LEAF = 200;
  for (let k = 0; k < 230; k++) {
    const cx = hash(91, k) * W;
    const holes = fbm(cx, W, 92, 3) > 0.6;
    const cy = 8 + hash(93, k) * (holes ? 60 : 150);
    const rad = 9 + hash(94, k) * 22;
    // A lumpy outline (leaf clumps round the edge), not a disc.
    const lumps = 5 + Math.floor(rad / 3);
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++)
      for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const t = (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI);
        const edge = rad * (0.74 + 0.26 * pnoise(t * 64, 64, lumps, 300 + k)) - 1.5 * hash(95, x, y);
        if (Math.hypot(dx, dy) <= edge && L.get(x, y) === 0) L.set(x, y, LEAF);
      }
  }
  for (let y = 0; y < 260; y++)
    for (let x = 0; x < W; x++) {
      if (L.get(x, y) !== LEAF) continue;
      const open = (dx: number, dy: number): boolean => L.get(x + dx, y + dy) === 0;
      let c = f0;
      if (open(0, -1) || open(1, 0) || open(1, -1)) c = hash(96, x, y) < 0.22 ? f2 : f1;
      else if (open(0, 2) || open(0, 1)) c = s2;
      else if (bayer(x, y) < 0.1 && hash(97, x >> 1, y >> 1) < 0.5) c = f1;
      L.set(x, y, c);
    }
  for (let i = 0; i < L.px.length; i++) if (L.px[i] === LEAF) L.px[i] = f0;
  // Hanging moss and vines from the canopy, a leaf every few px.
  for (let k = 0; k < 26; k++) {
    let x = Math.floor(hash(101, k) * W);
    let y = 60;
    while (y < 240 && L.get(x, y) !== 0) y++;
    const len = 30 + Math.floor(hash(102, k) * 190);
    for (let i = 0; i < len; i++) {
      if (L.get(x, y + i) === 0 || L.get(x, y + i) === f0 || L.get(x, y + i) === s2) L.set(x, y + i, s2);
      if (i % 7 === 3) L.set(x + (i % 14 === 3 ? 1 : -1), y + i, hash(103, k, i) < 0.35 ? f1 : f0);
      if (hash(104, k, i) < 0.08) x += hash(105, k, i) < 0.5 ? -1 : 1;
    }
    L.set(x, y + len, f0);
    L.set(x + 1, y + len + 1, f0);
  }
  // Thorny undergrowth along the foot: dark bushes (one silhouette, a rim of maroon leaves only on its true top edge),
  // thorns, a few roses.
  const BUSH = 201;
  for (let k = 0; k < 120; k++) {
    const cx = hash(111, k) * W;
    const cy = 604 + hash(112, k) * 36;
    const rad = 8 + hash(113, k) * 20;
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++)
      for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d > rad - 2 * hash(114, x, y)) continue;
        if (L.get(x, y) === 0 || L.get(x, y) === BUSH) L.set(x, y, BUSH);
      }
  }
  for (let y = 540; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (L.get(x, y) !== BUSH) continue;
      const top = L.get(x, y - 1) === 0;
      const near = top || L.get(x, y - 2) === 0;
      L.set(x, y, top ? (hash(115, x, y) < 0.3 ? f1 : f0) : near && hash(119, x, y) < 0.5 ? f0 : bayer(x, y) < 0.3 ? s0 : s1);
    }
  for (let k = 0; k < 120; k++) {
    const cx = hash(111, k) * W;
    const cy = 604 + hash(112, k) * 36;
    const rad = 8 + hash(113, k) * 20;
    for (let j = 0; j < 3; j++) {
      const tx = Math.round(cx - rad / 2 + hash(116, k, j) * rad);
      let ty = Math.round(cy - rad);
      while (L.get(tx, ty) !== 0 && ty > cy - rad - 6) ty--;
      L.line(tx, ty, tx + (hash(117, k, j) < 0.5 ? -2 : 2), ty - 4 - Math.floor(hash(118, k, j) * 5), s1);
    }
  }
  for (let k = 0; k < 16; k++) {
    const x = Math.floor(hash(121, k) * W);
    let y = 560;
    while (y < H && L.get(x, y) === 0) y++;
    if (y >= H - 4) continue;
    L.rect(x, y, 2, 2, f2);
    L.set(x, y, f3);
  }
  for (let y = H - 10; y < H; y++) for (let x = 0; x < W; x++) L.set(x, y, s0);
  // Rose-gold shafts of light slanting down from the canopy holes: a sparse dither on the open air only, with motes.
  const shafts: readonly (readonly [number, number])[] = [
    [180, 46],
    [520, 64],
    [700, 30],
    [1040, 54],
  ];
  shafts.forEach(([tx, w], k) => {
    for (let y = 30; y < H - 40; y++) {
      const v = (y - 30) / (H - 70);
      const cx = tx - 0.36 * (y - 30);
      const half = w / 2 + v * 10;
      for (let x = Math.floor(cx - half); x <= cx + half; x++) {
        if (L.get(x, y) !== 0) continue;
        const e = Math.abs(x + 0.5 - cx) / half;
        const dens = (0.24 * Math.pow(1 - v, 1.3) + 0.025) * (1 - e * e);
        if (bayer(x, y) < dens) L.set(x, y, v < 0.28 ? f2 : f1);
      }
    }
    for (let m = 0; m < 9; m++) {
      const y = 80 + Math.floor(hash(131, k, m) * 380);
      const x = Math.round(tx - 0.36 * (y - 30) + (hash(132, k, m) - 0.5) * w * 0.8);
      if (L.get(x, y) === 0 || L.get(x, y) === f1 || L.get(x, y) === f2) L.set(x, y, r0);
    }
  });
  return { L, pal };
}

/** Paints the three ♦ planes into `outDir` (`kit.ts` calls this during `npm run art:build`). Returns the files. */
export function paintWealdBackdrops(outDir: string): string[] {
  const planes: readonly (readonly [string, { L: Layer; pal: string[] }])[] = [
    ['diamonds-far', paintFar()],
    ['diamonds-mid', paintMid()],
    ['diamonds-near', paintNear()],
  ];
  return planes.map(([id, p]) => save(outDir, id, p.L, p.pal));
}

/** The painted planes without writing them (previews and tests). */
export const WEALD_PLANES = { far: paintFar, mid: paintMid, near: paintNear } as const;
