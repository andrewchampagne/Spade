/**
 * ♠ Pale Firmament backdrops (P3-SP-T04, rebuilt on the sample packs in T06; the user: "i want nice visuals and a
 * background", then "make sure you make good use of the texture packs i have provided (where applicable). i especially
 * want the background to look really nice"; texture plan rows 4–7 in progress/P3-SPADES.md). BIBLE §12.3's planes:
 * - far (`spades-far`, scroll 0.1): a dithered overcast sky; the veiled sun (Gothicvania Cemetery's moon in its whirl
 *   of cloud); a towering cumulus far off (Gothicvania Day-Platformer); Glacial Mountains' lone clouds, its horizon
 *   and its cloud-sea bands stacked a few rows apart;
 * - mid (`spades-mid`, 0.3): floating islands of cloud carrying pearl ruins (a bell tower, a broken arcade, a mourning
 *   angel, columns), chains and bells under them, over Gothic-Horror's lit cumulus bank and a Glacial band;
 * - near (`spades-near`, 0.6): belfry frames, a ruined spire, a grave cross and the Cemetery's graveyard, grey-violet
 *   silhouettes half sunk in two Glacial bands shaded down to the overcast;
 * - fg (`spades-fg`, 1.3; the view draws it along the level's top and, flipped, its bottom): a storm hem with four
 *   inverted cathedral spires and a bell on a chain, dark grey-violet, never ink.
 * Pack art is stamped at 1× (never scaled or rotated; mirrored at most), each source colour remapped one-to-one to a
 * `SPADES` colour (`stamp` throws on an unmapped one); provenance in docs/ART_SOURCES.md §3, the Glacial credit in §4.
 * Painted parts are flat crescent-cut puffs (`bank`) and architecture; the sky is a 4×4 Bayer dither (BIBLE §1.3).
 * Deterministic, seamless sideways (widths are multiples of the 384 / 256 px pack tiles); each height covers the
 * tallest level's vertical parallax (a 64-row level: far ≥ 426, mid ≥ 560, near ≥ 758 px). Written to
 * `assets/spades/atlas/` as one `layer` frame each by `kit.ts` during `npm run art:build`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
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
 * A cloud bank, drawn the pixel-art way: each pixel belongs to the front-most puff over it (later in `list` is nearer:
 * sort back to front), and each puff is flat tones cut by crescents: a thin rim and a lit crescent up-left,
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
function bellFrame(L: Layer, x: number, base: number, w: number, h: number, body: number, rim: number): void {
  // A belfry frame (no ropes anywhere): two posts lit on their sun side, a gabled beam with braces, a short chain and
  // a big bronze bell.
  const top = base - h;
  const cx = x + Math.floor(w / 2);
  for (const px of [x, x + w - 4]) {
    L.rect(px, top, 4, h, body);
    L.rect(px + 3, top, 1, h, rim);
  }
  L.poly([[x - 5, top], [x + w + 5, top], [cx, top - 11]], body);
  L.line(cx, top - 11, x + w + 5, top, rim);
  L.rect(x - 4, top, w + 8, 3, body);
  L.rect(x - 4, top + 2, w + 8, 1, rim);
  for (let k = 0; k < 2; k++) {
    L.line(x + 4, top + 9 + k, x + 9, top + 3 + k, body);
    L.line(x + w - 5, top + 9 + k, x + w - 10, top + 3 + k, body);
  }
  for (let y = top + 3; y < top + 8; y++) L.set(cx, y, y & 1 ? BR[0]! : body);
  L.rect(cx - 2, top + 8, 5, 1, body);
  L.poly([[cx - 3, top + 9], [cx + 3, top + 9], [cx + 7, top + 21], [cx - 7, top + 21]], BR[0]!);
  L.rect(cx - 2, top + 10, 1, 9, BR[1]!);
  L.rect(cx - 8, top + 21, 17, 1, body);
  L.rect(cx, top + 22, 1, 2, body);
}

// ---- sample-pack sources (docs/ART_SOURCES.md §3: credits and licences) ---------------------------------------------

const SRC = fileURLToPath(new URL('../source/', import.meta.url));
/** Vicente Nitti, Glacial Mountains (CC BY 4.0): seamless cloud bands and a lone cloud, 384 px wide. */
const GLACIAL = 'glacial-mountains/Glacial-mountains-parallax-background_vnitti/Layers/';
/** Gothicvania Cemetery (CC0): the moon in its whirl of cloud, the graveyard strip. */
const CEMETERY = 'gothicvania-cemetery/gothicvania-cemetery-files/Assets/Environment/';
const GOTHICVANIA = 'ansimuz-legacy-collection/Legacy Collection/Assets/Gothicvania/Environments/';
/** Ansimuz Gothicvania (CC0): Gothic-Horror's lit cumulus strip (256 px wide), Day-Platformer's towering cumulus. */
const HORROR = `${GOTHICVANIA}Gothic-Horror-Files/PNG/layers/`;
const DAY = `${GOTHICVANIA}Day-Platformer/PNG/`;

interface Img {
  readonly w: number;
  readonly h: number;
  readonly d: Uint8Array;
}
function pack(rel: string): Img {
  const p = PNG.sync.read(readFileSync(join(SRC, rel)));
  return { w: p.width, h: p.height, d: p.data };
}
const hexAt = (img: Img, x: number, y: number): string | null => {
  const i = (y * img.w + x) * 4;
  if (img.d[i + 3]! < 128) return null;
  return `#${[img.d[i]!, img.d[i + 1]!, img.d[i + 2]!].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};
type Remap = Readonly<Record<string, number | null>>;

/**
 * Stamps a pack image at (dx, dy): every opaque source colour maps through `map` to a `SPADES` colour (null leaves the
 * pixel out; an unmapped colour throws, so every remap is complete). `keep` (source coordinates) masks it; `flip`
 * mirrors it (drawn mirrored, never scaled or rotated).
 */
function stamp(L: Layer, img: Img, dx: number, dy: number, map: Remap, keep?: (x: number, y: number) => boolean, flip = false): void {
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      const h = hexAt(img, x, y);
      if (!h) continue;
      const c = map[h];
      if (c === undefined) throw new Error(`spades backdrops: unmapped pack colour ${h}`);
      if (c === null || (keep && !keep(x, y))) continue;
      L.set(dx + (flip ? img.w - 1 - x : x), dy + y, c);
    }
}

/**
 * Keeps each tone of a source inside its own fraction of an ellipse (source coordinates): the darker tones end nearer
 * the centre, so a cloud mass thins out along its own billows instead of a cut or a dither.
 */
const toneMask =
  (img: Img, cx: number, cy: number, rx: number, ry: number, limits: Readonly<Record<string, number>>) =>
  (x: number, y: number): boolean =>
    Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry) < (limits[hexAt(img, x, y)!] ?? Infinity);

/** Both ends of a strip slope down to `cut` (the source row hidden from there on), so a cut strip ends as a hillside. */
const slopeEnds =
  (w: number, fade: number, cut: number) =>
  (x: number, y: number): boolean => {
    const t = Math.min(x, w - 1 - x) / fade;
    return t >= 1 || y >= cut * (1 - t);
  };

/** Source pixels of colour `hex` joined to the image's top edge (a strip's sky, cut away from its clouds). */
function skyOf(img: Img, hex: string): Set<number> {
  const out = new Set<number>();
  const stack: number[] = [];
  for (let x = 0; x < img.w; x++) if (hexAt(img, x, 0) === hex) stack.push(x);
  while (stack.length) {
    const i = stack.pop()!;
    if (out.has(i)) continue;
    out.add(i);
    const x = i % img.w;
    const y = Math.floor(i / img.w);
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const)
      if (nx >= 0 && ny >= 0 && nx < img.w && ny < img.h && hexAt(img, nx, ny) === hex) stack.push(ny * img.w + nx);
  }
  return out;
}

/**
 * A Glacial cloud band tiled across the layer (`shift` px along, mirrored if `flip`), its first row at `top`, its solid
 * foot carried down to the bottom.
 */
function glacialBand(L: Layer, file: string, top: number, map: Remap, shift = 0, flip = false): void {
  const img = pack(GLACIAL + file);
  let first = 0;
  while (first < img.h && ![...Array(img.w).keys()].some((x) => hexAt(img, x, first))) first++;
  const dy = top - first;
  for (let dx = 0; dx < L.w; dx += img.w) stamp(L, img, dx + shift, dy, map, undefined, flip);
  const foot = map[hexAt(img, 0, img.h - 1)!];
  if (foot) L.rect(0, dy + img.h, L.w, L.h - (dy + img.h), foot);
}

// ---- the planes ----------------------------------------------------------------------------------------------------
//
// The view centres each plane on the screen and slides it only by its scroll × the camera's travel, so every plane is
// composed as a 360-tall picture around its middle row (far v 60–420, mid 108–468, near 204–564); a short level's sky
// is the top half of that picture (far v 88–264, mid 136–312, near 232–408).

function paintFar(): Layer {
  const W = 768;
  const H = 480;
  const L = new Layer(W, H);
  // The overcast sky: grey-blue up high, paling to the fog toward the horizon.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      L.set(x, y, bands(x, y, SKY[0]!, [{ y: 112, c: SKY[1]!, d: 70 }, { y: 182, c: SKY[2]!, d: 56 }, { y: 222, c: FOG, d: 36 }]));
  // The veiled sun: the Cemetery's moon in its whirl of cloud, remapped pale (a white sun with a warm pearl rim, the
  // whirl grey-violet), each darker tone of the whirl ending nearer the sun so it thins out along its billows.
  const moon = pack(`${CEMETERY}background.png`);
  stamp(
    L,
    moon,
    530 - 192,
    132 - 66,
    {
      '#000022': null,
      '#2c0127': null,
      '#250533': CL[1]!,
      '#42033b': CL[1]!,
      '#54004a': CL[2]!,
      '#600855': CL[2]!,
      '#6f0862': CL[3]!,
      '#790963': CL[3]!,
      '#910a6e': PE[2]!,
      '#950c79': PE[2]!,
      '#b80078': CL[4]!,
      '#ca0485': CL[4]!,
      '#e40093': CL[4]!,
    },
    toneMask(moon, 192, 70, 190, 100, { '#250533': 0.42, '#42033b': 0.58, '#54004a': 0.74, '#600855': 0.9 }),
  );
  // A towering cumulus far off on the horizon (Day-Platformer's heap), hazed into the sky, its sunlit crowns pale.
  stamp(L, pack(`${DAY}clouds.png`), 160 - 240, 150, { '#f59f9a': SKY[1]!, '#f4c09b': SKY[2]!, '#f1fda7': CL[3]! });
  // Lonely clouds drifting across the overcast (Glacial's lone cloud, one mirrored).
  const lone = pack(`${GLACIAL}cloud_lonely.png`);
  const loneMap: Remap = { '#72adee': CL[1]!, '#71c1fc': CL[2]!, '#a4d5f3': CL[4]! };
  for (const [x, y, flip] of [[18, 104, false], [318, 96, true], [690, 112, false]] as const) stamp(L, lone, x - 215, y - 39, loneMap, undefined, flip);
  // The horizon (Glacial's background band, hazed toward the sky), then the endless cloud sea: Glacial's bands stacked
  // a few rows apart, each nearer one brighter on its crowns.
  glacialBand(L, 'clouds_bg.png', 176, { '#71c1fc': SKY[2]!, '#a4d5f3': FOG });
  glacialBand(L, 'clouds_mg_3.png', 212, { '#72addd': SKY[1]! }, 96);
  glacialBand(L, 'clouds_mg_2.png', 222, { '#81ccf5': SKY[1]!, '#9cdaf7': SKY[2]! }, 200);
  glacialBand(L, 'clouds_mg_1.png', 236, { '#8ecaed': CL[1]!, '#9ee1f5': CL[2]!, '#a1e1f6': CL[2]!, '#a5e3f8': CL[2]!, '#c7f0fd': CL[3]! }, 40);
  return L;
}

function paintMid(): Layer {
  const W = 768;
  const H = 576;
  const L = new Layer(W, H);
  // The lit cumulus bank below the isles: Gothic-Horror's cloud strip, its sky cut away, remapped to the cloud greys
  // with the pale sun warm on its crowns; a mirrored Glacial band in front of its dark foot.
  const gh = pack(`${HORROR}clouds.png`);
  const ghSky = skyOf(gh, '#4e5440');
  const ghMap: Remap = { '#4e5440': CL[0]!, '#5f6946': CL[1]!, '#878b58': CL[2]!, '#bbac5c': CL[3]!, '#eccd85': PE[2]! };
  for (let dx = 0; dx < W; dx += gh.w) stamp(L, gh, dx, 266, ghMap, (x, y) => !ghSky.has(y * gh.w + x));
  L.rect(0, 266 + gh.h, W, H - 266 - gh.h, CL[0]!);
  glacialBand(L, 'clouds_mg_1_lightened.png', 352, { '#89c2e9': CL[1]!, '#98dbf4': CL[2]!, '#a5e3f8': CL[2]!, '#beeefc': CL[3]! }, 150, true);
  const stone: Stone = { lit: PE[2]!, shade: CL[1]!, dark: CL[0]!, bell: BR[1]! };
  // Floating islands carrying ruins: (x, top y, width, what stands on it).
  const isles: readonly [number, number, number, 'tower' | 'arcade' | 'angel' | 'columns'][] = [
    [34, 232, 110, 'tower'],
    [226, 256, 140, 'arcade'],
    [428, 200, 92, 'angel'],
    [590, 240, 150, 'columns'],
  ];
  isles.forEach(([x, top, w, what], k) => {
    // The underside: a hanging root of cloud and pearl rock tapering down, chains with bells from it.
    const tail = 40 + Math.round(hash(400, k) * 34);
    L.poly([[x + w * 0.12, top + 8], [x + w * 0.88, top + 8], [x + w * 0.62, top + tail * 0.6], [x + w * 0.5, top + tail]], CL[1]!);
    L.poly([[x + w * 0.5, top + 8], [x + w * 0.88, top + 8], [x + w * 0.62, top + tail * 0.6], [x + w * 0.5, top + tail]], CL[0]!);
    for (let i = 0; i < 3; i++) {
      const cx = x + w * (0.3 + 0.2 * i);
      const len = 12 + Math.round(hash(401, k, i) * 20);
      for (let y = top + 10; y < top + 10 + len; y++) L.set(cx, y, y & 1 ? BR[0]! : SH[2]!);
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
    if (what === 'tower') bellTower(L, x + w * 0.4, base, 14, 78, stone, false);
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
  return L;
}

function paintNear(): Layer {
  const W = 1536;
  const H = 768;
  const L = new Layer(W, H);
  // Silhouettes half sunk in the near cloud: belfry frames, a ruined spire, a leaning grave cross, and two drifting
  // graveyards (the Cemetery's graveyard strip remapped to the grey-violet silhouettes, its ends sloping into the cloud).
  const body = SH[2]!;
  const rim = CL[0]!;
  const yard = pack(`${CEMETERY}graveyard.png`);
  const yardMap: Remap = {
    '#000022': body,
    '#0e062c': body,
    '#0a152f': body,
    '#4c073d': SH[1]!,
    '#970c3e': SH[1]!,
    '#1a0e3c': rim,
    '#0b1f3c': rim,
    '#271b41': rim,
    '#3a2620': rim,
    '#1c3046': rim,
    '#3a2453': CL[1]!,
  };
  stamp(L, yard, 560, 364, yardMap, slopeEnds(yard.w, 64, 40));
  stamp(L, yard, 1110, 378, yardMap, slopeEnds(yard.w, 64, 26), true);
  bellFrame(L, 150, 420, 34, 70, body, rim);
  bellFrame(L, 452, 426, 40, 86, body, rim);
  bellFrame(L, 1400, 418, 30, 62, body, rim);
  // The ruined spire: a tall broken shaft with lancets, its spire snapped.
  const sx = 300;
  L.rect(sx, 272, 26, 200, body);
  L.rect(sx + 20, 272, 6, 200, rim);
  L.poly([[sx - 2, 272], [sx + 28, 272], [sx + 20, 242], [sx + 10, 258], [sx + 4, 238]], body);
  for (let y = 300; y < 420; y += 34) L.rect(sx + 10, y, 5, 14, SH[1]!);
  L.poly([[sx + 26, 318], [sx + 50, 330], [sx + 26, 342]], body);
  // A leaning grave cross.
  L.line(1010, 440, 1022, 344, body);
  L.line(1011, 440, 1023, 344, body);
  L.line(1012, 440, 1024, 344, rim);
  L.line(998, 370, 1038, 376, body);
  L.line(998, 371, 1038, 377, body);
  // The near cloud: two Glacial bands, mirrored and shaded down to the grey-violet of the overcast, crowned pale.
  glacialBand(L, 'clouds_mg_2.png', 392, { '#81ccf5': CL[0]!, '#9cdaf7': CL[1]! }, 70, true);
  glacialBand(L, 'clouds_mg_1.png', 404, { '#8ecaed': CL[0]!, '#9ee1f5': CL[1]!, '#a1e1f6': CL[1]!, '#a5e3f8': CL[1]!, '#c7f0fd': CL[2]! }, 250, true);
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
  for (let y = 8; y < 24; y++) L.set(312, y, y & 1 ? BR[0]! : body);
  L.poly([[309, 24], [316, 24], [320, 34], [305, 34]], body);
  L.line(310, 25, 307, 33, rim);
  L.rect(311, 35, 3, 2, body);
  return L;
}

// ---- the Ace sanctum's planes (`sanctum-S`, BIOME_KIT §7; P3-SP-T22b) -----------------------------------------------
//
// A calm cloud temple under a warm pearl sun: no foreground, no chains, no gibbets. The sanctum's hall fits one view,
// so each plane shows its middle 360 rows, and the hall's rose window (screen ≈ 320, 100) looks onto column 384 of the
// far and mid planes (rows ≈ 160 and 208) and column 768 of the near one (row ≈ 304): the sun, the temple's dome and
// the gap between two near columns are composed there.

/** A white sun in a dithered pearl halo, centred (cx, cy). */
function sun(L: Layer, cx: number, cy: number): void {
  for (let y = Math.floor(cy - 60); y <= cy + 60; y++)
    for (let x = Math.floor(cx - 60); x <= cx + 60; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d < 13) L.set(x, y, CL[4]!);
      else if (d < 21) L.set(x, y, bayer(x, y) < (21 - d) / 8 ? CL[4]! : PE[2]!);
      else if (d < 58 && bayer(x, y) < ((58 - d) / 37) * 0.7) L.set(x, y, PE[2]!);
    }
}

function paintSanctumFar(): Layer {
  const W = 768;
  const H = 480;
  const L = new Layer(W, H);
  // A calm, warm overcast: pale sky paling through the fog to a pearl-white horizon.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      L.set(x, y, bands(x, y, SKY[1]!, [{ y: 96, c: SKY[2]!, d: 64 }, { y: 150, c: FOG, d: 48 }, { y: 200, c: CL[3]!, d: 36 }]));
  sun(L, 384, 150);
  // Lone clouds drifting past, pale, their crowns pearl in the sun.
  const lone = pack(`${GLACIAL}cloud_lonely.png`);
  const loneMap: Remap = { '#72adee': CL[2]!, '#71c1fc': CL[3]!, '#a4d5f3': PE[2]! };
  for (const [x, y, flip] of [[120, 120, false], [560, 112, true]] as const) stamp(L, lone, x - 215, y - 39, loneMap, undefined, flip);
  // The cloud sea, its crowns warm: Glacial's bands stacked a few rows apart.
  glacialBand(L, 'clouds_bg.png', 196, { '#71c1fc': CL[3]!, '#a4d5f3': CL[4]! });
  glacialBand(L, 'clouds_mg_3.png', 226, { '#72addd': CL[2]! }, 96);
  glacialBand(L, 'clouds_mg_2.png', 236, { '#81ccf5': CL[2]!, '#9cdaf7': CL[3]! }, 200);
  glacialBand(L, 'clouds_mg_1.png', 250, { '#8ecaed': CL[1]!, '#9ee1f5': CL[2]!, '#a1e1f6': CL[2]!, '#a5e3f8': CL[2]!, '#c7f0fd': CL[3]! }, 40);
  return L;
}

/** A round temple on (cx, base): a stepped podium, a ring of columns, an entablature, a ribbed dome, a gilt ♠. */
function rotunda(L: Layer, cx: number, base: number, s: Stone): void {
  for (let k = 0; k < 3; k++) {
    L.rect(cx - 78 + k * 6, base - 2 - k * 3, 156 - k * 12, 3, s.lit);
    L.rect(cx - 78 + k * 6, base - k * 3, 156 - k * 12, 1, s.shade);
  }
  const floor = base - 9;
  for (let i = 0; i < 9; i++) column(L, Math.round(cx - 62 + i * 15.5), floor, 44, s, false);
  L.rect(cx - 70, floor - 54, 140, 5, s.lit);
  L.rect(cx - 70, floor - 49, 140, 2, s.shade);
  L.rect(cx - 70, floor - 54, 140, 1, PE[1]!);
  // The drum and the dome, lit on the left, three ribs, a lantern and the gilt ♠ on top.
  const drum = floor - 64;
  L.rect(cx - 52, drum, 104, 10, s.lit);
  L.rect(cx + 20, drum, 32, 10, s.shade);
  for (let i = 0; i < 6; i++) L.rect(cx - 44 + i * 16, drum + 2, 4, 6, s.dark);
  for (let y = drum - 36; y < drum; y++)
    for (let x = cx - 50; x <= cx + 50; x++) {
      if (((x + 0.5 - cx) / 50) ** 2 + ((y + 0.5 - drum) / 36) ** 2 > 1) continue;
      L.set(x, y, x > cx + 14 + (drum - y) * 0.3 ? s.shade : s.lit);
    }
  for (const rx of [-0.52, 0, 0.52])
    for (let y = drum - 34; y < drum; y++) {
      const w = 50 * Math.sqrt(Math.max(0, 1 - ((y + 0.5 - drum) / 36) ** 2));
      L.set(Math.round(cx + rx * w), y, s.shade);
    }
  L.rect(cx - 5, drum - 44, 10, 8, s.lit);
  L.rect(cx + 2, drum - 44, 3, 8, s.shade);
  L.poly([[cx - 4, drum - 47], [cx + 4, drum - 47], [cx, drum - 56]], PE[1]!);
  L.disc(cx - 2, drum - 46, 2.2, PE[1]!);
  L.disc(cx + 2, drum - 46, 2.2, PE[1]!);
  L.rect(cx - 1, drum - 45, 2, 3, PE[0]!);
}

function paintSanctumMid(): Layer {
  const W = 768;
  const H = 576;
  const L = new Layer(W, H);
  // The lit cumulus bank below the temple isles (Gothic-Horror's strip, its crowns warm in the sun).
  const gh = pack(`${HORROR}clouds.png`);
  const ghSky = skyOf(gh, '#4e5440');
  const ghMap: Remap = { '#4e5440': CL[1]!, '#5f6946': CL[2]!, '#878b58': CL[2]!, '#bbac5c': CL[3]!, '#eccd85': PE[2]! };
  for (let dx = 0; dx < W; dx += gh.w) stamp(L, gh, dx, 290, ghMap, (x, y) => !ghSky.has(y * gh.w + x));
  L.rect(0, 290 + gh.h, W, H - 290 - gh.h, CL[1]!);
  glacialBand(L, 'clouds_mg_1_lightened.png', 372, { '#89c2e9': CL[2]!, '#98dbf4': CL[3]!, '#a5e3f8': CL[3]!, '#beeefc': CL[4]! }, 150, true);
  const stone: Stone = { lit: PE[2]!, shade: CL[1]!, dark: CL[0]!, bell: BR[1]! };
  // The temple isle in the middle, a colonnade isle either side: (x, top, width, what).
  const isles: readonly [number, number, number, 'temple' | 'colonnade'][] = [
    [262, 262, 244, 'temple'],
    [36, 300, 150, 'colonnade'],
    [584, 296, 150, 'colonnade'],
  ];
  isles.forEach(([x, top, w, what], k) => {
    const tail = 30 + Math.round(hash(700, k) * 20);
    L.poly([[x + w * 0.14, top + 8], [x + w * 0.86, top + 8], [x + w * 0.6, top + tail * 0.6], [x + w * 0.5, top + tail]], CL[2]!);
    L.poly([[x + w * 0.5, top + 8], [x + w * 0.86, top + 8], [x + w * 0.6, top + tail * 0.6], [x + w * 0.5, top + tail]], CL[1]!);
    const n = Math.max(5, Math.round(w / 22));
    const isle: Puff[] = [];
    for (let i = 0; i < n; i++) isle.push([x + (w * (i + 0.5)) / n, top + 10 + hash(703, k, i) * 5, 12 + hash(704, k, i) * 8]);
    bank(L, isle.sort((a, b) => a[1] - b[1]), [CL[1]!, CL[2]!, CL[3]!, CL[4]!]);
    const base = top + 4;
    if (what === 'temple') rotunda(L, x + w / 2, base, stone);
    else {
      // A colonnade under one long entablature, its last bay fallen.
      for (let i = 0; i < 9; i++) column(L, Math.round(x + 10 + i * 15.5), base, 32, stone, i === 8);
      L.rect(x + 4, base - 40, 118, 4, stone.lit);
      L.rect(x + 4, base - 36, 118, 2, stone.shade);
      L.rect(x + 4, base - 40, 118, 1, PE[1]!);
    }
    const foot: Puff[] = [];
    for (let i = 0; i < n + 1; i++) foot.push([x + (w * i) / n, top + 7 + hash(705, k, i) * 4, 6 + hash(706, k, i) * 5]);
    bank(L, foot.sort((a, b) => a[1] - b[1]), [CL[2]!, CL[3]!, CL[4]!]);
  });
  return L;
}

function paintSanctumNear(): Layer {
  const W = 1536;
  const H = 768;
  const L = new Layer(W, H);
  // The temple's portico: tall pearl columns in grey-lavender (lit cream on the sun side) under a long architrave,
  // rising out of the near cloud; the window looks between the two at 688 and 848.
  const body = CL[0]!;
  const lit = PE[2]!;
  const shade = SH[2]!;
  L.rect(0, 214, W, 10, body);
  L.rect(0, 214, W, 2, lit);
  L.rect(0, 224, W, 3, shade);
  for (let x = 48; x < W; x += 160) {
    L.rect(x - 4, 227, 32, 6, body);
    L.rect(x - 4, 227, 32, 1, lit);
    L.rect(x, 233, 24, 260, body);
    L.rect(x, 233, 5, 260, lit);
    L.rect(x + 19, 233, 5, 260, shade);
    for (const fx of [9, 14]) L.rect(x + fx, 236, 1, 254, shade);
  }
  glacialBand(L, 'clouds_mg_2.png', 412, { '#81ccf5': CL[0]!, '#9cdaf7': CL[1]! }, 70, true);
  glacialBand(L, 'clouds_mg_1.png', 424, { '#8ecaed': CL[0]!, '#9ee1f5': CL[1]!, '#a1e1f6': CL[1]!, '#a5e3f8': CL[1]!, '#c7f0fd': CL[2]! }, 250, true);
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

/** Paints the Ace sanctum's three calm planes (`spades-sanctum-*`) into `dir`; returns the files written. */
export function paintSanctumBackdrops(dir: string): string[] {
  return [write(dir, 'spades-sanctum-far', paintSanctumFar()), write(dir, 'spades-sanctum-mid', paintSanctumMid()), write(dir, 'spades-sanctum-near', paintSanctumNear())];
}

/** Paints the Firmament's four planes into `dir`; returns the files written. */
export function paintFirmamentBackdrops(dir: string): string[] {
  return [write(dir, 'spades-far', paintFar()), write(dir, 'spades-mid', paintMid()), write(dir, 'spades-near', paintNear()), write(dir, 'spades-fg', paintFg())];
}
