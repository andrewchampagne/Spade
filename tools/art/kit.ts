/**
 * Biome-kit painters for `art:build` (ARCHITECTURE §8, docs/BIOME_KIT.md), fed by `assets/<pack>/kit.ts`:
 * - the 47-blob tileset: 8×6 frames of 16 px in `BLOB_MASKS` order, no gutter (Phaser reads it as a tileset image);
 *   a lit edge band on exposed tops (moss, snow…), a cobbled rim on the sides, a rough underside, jagged transparent
 *   outlines (the view draws the backwall under edge tiles), a quiet interior;
 * - its mechanics + backwall sheet (`TilesetSpec.mech`), in the `MECH` layout of `src/phaser/placeholderArt.ts`;
 *   the backwall is a 64×32 seamless stratified-rock macro cut into 8 frames (the view picks by x % 4, y % 2);
 * - parallax backdrops: sample-pack layers recoloured by luminance onto a ramp ('import', optional mirror for a
 *   seamless wrap, glowing pinpricks), or generated hanging roots ('roots', the foreground).
 * Deterministic: seeded hashes only, so the same kit gives the same bytes.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import type { BackdropSpec, BiomeArtSpec, TilesetSpec } from '../../src/schema/art.ts';
import { BLOB_MASKS, E, N, NE, NW, S, SE, SW, W } from '../../src/sim/level/blob.ts';
import { MECH } from '../../src/phaser/placeholderArt.ts';
import { hexRgba, type RGBA } from './grid.ts';
import { Image } from './image.ts';

const TS = 16;
const CLEAR: RGBA = [0, 0, 0, 0];

/** A 0–1 hash of integers (seeded noise). */
export function hash(...n: number[]): number {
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

interface Frame {
  frame: { x: number; y: number; w: number; h: number };
  rotated: false;
  trimmed: false;
  spriteSourceSize: { x: 0; y: 0; w: number; h: number };
  sourceSize: { w: number; h: number };
}

/** Writes `<id>.png` + a Phaser JSON-hash atlas with the named frames. Returns the PNG path. */
function save(outDir: string, id: string, img: Image, frames: Record<string, [number, number, number, number]>): string {
  mkdirSync(outDir, { recursive: true });
  const out: Record<string, Frame> = {};
  for (const [name, [x, y, w, h]] of Object.entries(frames))
    out[name] = { frame: { x, y, w, h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w, h }, sourceSize: { w, h } };
  const json = { frames: out, meta: { app: 'spade art:build (kit)', image: `${id}.png`, format: 'RGBA8888', size: { w: img.w, h: img.h }, scale: '1' } };
  const file = join(outDir, `${id}.png`);
  img.save(file);
  writeFileSync(join(outDir, `${id}.json`), `${JSON.stringify(json, null, 1)}\n`);
  return `${file} (${Object.keys(frames).length} frames, ${img.w}×${img.h})`;
}

const ramp = (r: readonly string[]): RGBA[] => r.map(hexRgba);

// ---- the 47-blob tileset -------------------------------------------------------------------------------------

type Kind = 'top' | 'side' | 'bottom';

/** Periodic (16 px) edge roughness: 0, 1 or 2 px of inset at each position along an edge. */
function edgeNoise(seed: number, edge: number, max: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < TS; i++) {
    const v = hash(seed, edge, i);
    out.push(max >= 2 && v > 0.86 ? 2 : v > 0.62 ? 1 : 0);
  }
  // No lone 2-deep pits: a 2 needs a 1 beside it.
  return out.map((v, i) => (v === 2 && out[(i + 1) % TS] === 0 && out[(i + TS - 1) % TS] === 0 ? 1 : v));
}

/** The interior's quiet texture: a few low-contrast cracks and specks, the same in every frame (16 px periodic). */
function interiorTexture(seed: number): Uint8Array {
  const t = new Uint8Array(TS * TS); // 0 base, 1 crack, 2 speck
  const pts = [0, 1, 2].map((k) => [hash(seed, 50, k) * TS, hash(seed, 60, k) * TS] as const);
  for (let y = 0; y < TS; y++)
    for (let x = 0; x < TS; x++) {
      const ds = pts
        .map(([px, py]) => {
          const dx = Math.min(Math.abs(x + 0.5 - px), TS - Math.abs(x + 0.5 - px));
          const dy = Math.min(Math.abs(y + 0.5 - py), TS - Math.abs(y + 0.5 - py)) * 1.7;
          return Math.hypot(dx, dy);
        })
        .sort((a, b) => a - b);
      if (ds[1]! - ds[0]! < 0.9 && hash(seed, 70, x, y) < 0.7) t[y * TS + x] = 1;
      else if (hash(seed, 80, x, y) < 0.025) t[y * TS + x] = 2;
    }
  return t;
}

/** One 47-blob frame for reduced mask `m` into `img` at (ox, oy). */
function paintBlob(img: Image, ox: number, oy: number, m: number, t: TilesetSpec, glow: RGBA | null, tex: Uint8Array): void {
  const top = ramp(t.top);
  const body = ramp(t.body);
  const jN = edgeNoise(t.seed, 1, 1);
  const jS = edgeNoise(t.seed, 2, 2);
  const jW = edgeNoise(t.seed, 3, 2);
  const jE = edgeNoise(t.seed, 4, 2);
  const drip = [...Array(TS).keys()].map((i) => {
    const v = hash(t.seed, 9, i);
    return v > 0.8 ? 3 : v > 0.55 ? 2 : v > 0.3 ? 1 : 0;
  });
  const open = { n: !(m & N), s: !(m & S), w: !(m & W), e: !(m & E) };
  const inner = {
    ne: !!(m & N && m & E && !(m & NE)), nw: !!(m & N && m & W && !(m & NW)),
    se: !!(m & S && m & E && !(m & SE)), sw: !!(m & S && m & W && !(m & SW)),
  };
  const MOSS = 3;
  for (let y = 0; y < TS; y++)
    for (let x = 0; x < TS; x++) {
      const xr = TS - 1 - x;
      const yr = TS - 1 - y;
      // Rounded outer corners.
      if ((open.n && open.w && x + y < 2) || (open.n && open.e && xr + y < 2) || (open.s && open.w && x + yr < 2) || (open.s && open.e && xr + yr < 2)) continue;
      let best = 99;
      let kind: Kind = 'top';
      const offer = (d: number, k: Kind): void => {
        if (d < best || (d === best && k === 'top')) {
          best = d;
          kind = k;
        }
      };
      if (open.n) offer(y - jN[x]!, 'top');
      if (open.s) offer(yr - jS[x]!, 'bottom');
      if (open.w) offer(x - jW[y]!, 'side');
      if (open.e) offer(xr - jE[y]!, 'side');
      // Inner corners: the neighbours' bands turn the corner in a 3×3 notch.
      const notch = (cx: number, cy: number, fromTop: boolean): void => {
        if (cx > 2 || cy > 2) return;
        const d = Math.max(cx, cy) - 1;
        offer(d, fromTop ? (cy <= cx ? 'side' : 'top') : cy <= cx ? 'side' : 'bottom');
      };
      if (inner.nw) notch(x, y, true);
      if (inner.ne) notch(xr, y, true);
      if (inner.sw) notch(x, yr, false);
      if (inner.se) notch(xr, yr, false);
      if (best < 0) continue;
      let c: RGBA;
      const tx = tex[y * TS + x]!;
      const interior = tx === 1 ? body[2]! : tx === 2 ? body[4]! : body[3]!;
      if (kind === 'top') {
        const dl = drip[x]!;
        if (best === 0) c = glow && hash(t.seed, 11, x) < 0.12 ? glow : hash(t.seed, 12, x) < 0.35 ? top[2]! : top[3]!;
        else if (best === 1) c = top[2]!;
        else if (best < MOSS) c = top[1]!;
        else if (best < MOSS + dl) c = top[0]!;
        else if (best === MOSS + dl) c = body[4]!;
        else c = interior;
      } else if (kind === 'side') {
        // A cobbled rim: pebbles 3–5 px long, split by dark seams.
        const along = open.w || open.e ? y : x;
        const seam = hash(t.seed, 20, along) < 0.22;
        if (best === 0) c = seam ? body[2]! : hash(t.seed, 21, along) < 0.45 ? body[6]! : body[5]!;
        else if (best === 1) c = seam ? body[2]! : body[5]!;
        else if (best === 2) c = seam ? body[3]! : body[4]!;
        else if (best === 3 && hash(t.seed, 22, along) < 0.5) c = body[4]!;
        else c = interior;
      } else {
        if (best === 0) c = hash(t.seed, 30, x) < 0.2 ? body[2]! : body[4]!;
        else if (best === 1) c = body[2]!;
        else c = interior;
      }
      img.px(ox + x, oy + y, c);
    }
}

function paintTileset(t: TilesetSpec): Image {
  const img = new Image(8 * TS, 6 * TS);
  const tex = interiorTexture(t.seed);
  const glow = t.mech ? hexRgba(t.mech.glow[2] ?? t.mech.glow[0]!) : null;
  BLOB_MASKS.forEach((m, i) => paintBlob(img, (i % 8) * TS, Math.floor(i / 8) * TS, m, t, glow, tex));
  return img;
}

// ---- mechanics and backwall ----------------------------------------------------------------------------------

type Plot = (x: number, y: number, c: RGBA | undefined) => void;

/** The backwall macro: 64×32 stratified rock (toroidal Voronoi, cells stretched sideways), low contrast. */
function backwallMacro(back: RGBA[], seed: number): RGBA[] {
  const MW = 64;
  const MH = 32;
  const pts = [...Array(9).keys()].map((k) => [hash(seed, 100, k) * MW, hash(seed, 101, k) * MH, hash(seed, 102, k)] as const);
  const cell = new Int16Array(MW * MH);
  const edge = new Uint8Array(MW * MH);
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      let d1 = 1e9;
      let d2 = 1e9;
      let id = 0;
      pts.forEach(([px, py], k) => {
        const dx = Math.min(Math.abs(x + 0.5 - px), MW - Math.abs(x + 0.5 - px)) * 0.62;
        const dy = Math.min(Math.abs(y + 0.5 - py), MH - Math.abs(y + 0.5 - py));
        const d = Math.hypot(dx, dy);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          id = k;
        } else if (d < d2) d2 = d;
      });
      cell[y * MW + x] = id;
      edge[y * MW + x] = d2 - d1 < 0.75 ? 1 : 0;
    }
  const out: RGBA[] = [];
  const wrap = (x: number, y: number): number => ((y + MH) % MH) * MW + ((x + MW) % MW);
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      const i = y * MW + x;
      const lift = pts[cell[i]!]![2] < 0.2 ? 1 : 0; // a few lighter slabs
      let c: RGBA;
      // Broken seams (a quiet wall, not masonry), a lit lip on some slab tops, sparse grit.
      if (edge[i] && hash(seed, 104, x >> 1, y) < 0.72) c = back[0]!;
      else if (edge[wrap(x, y - 1)] && !edge[i] && hash(seed, 105, x >> 1, y) < 0.5) c = back[2]!;
      else c = hash(seed, 103, x, y) < 0.02 ? back[0]! : back[1 + lift]!;
      out.push(c);
    }
  return out;
}

function paintMech(t: TilesetSpec): Image {
  const mk = t.mech!;
  const top = ramp(t.top);
  const body = ramp(t.body);
  const back = ramp(t.backwall);
  const glow = ramp(mk.glow);
  const hz = ramp(mk.hazard);
  const wood = ramp(mk.wood);
  const water = ramp(mk.water);
  const img = new Image(8 * TS, 3 * TS);
  const frame = (i: number, draw: (p: Plot, r: (x: number, y: number, w: number, h: number, c: RGBA) => void) => void): void => {
    const ox = (i % 8) * TS;
    const oy = Math.floor(i / 8) * TS;
    const p: Plot = (x, y, c) => {
      if (c && x >= 0 && y >= 0 && x < TS && y < TS) img.px(ox + x, oy + y, c);
    };
    draw(p, (x, y, w, h, c) => {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) p(xx, yy, c);
    });
  };

  // '=' one-way: a gnarled root beam with a moss lip and hanging rootlets.
  frame(MECH.oneway, (p, r) => {
    r(0, 1, TS, 3, wood[1]!);
    r(0, 4, TS, 1, wood[0]!);
    for (let x = 0; x < TS; x++) {
      p(x, 0, hash(t.seed, 200, x) < 0.5 ? top[2] : top[1]);
      if (hash(t.seed, 201, x) < 0.3) p(x, 2, wood[0]);
      if (hash(t.seed, 202, x) < 0.25) p(x, 1, wood[2]);
    }
    p(3, 5, wood[0]); p(3, 6, wood[0]); p(4, 7, wood[0]); p(11, 5, wood[0]); p(12, 6, wood[0]);
  });

  // '^' spikes: three crystal shards with pale tips (hazards glow at their tips), painted up then turned.
  const shard: RGBA[][] = [...Array(TS)].map(() => Array<RGBA>(TS).fill(CLEAR));
  const shards = [[1, 5, 9], [6, 5, 13], [11, 4, 8]] as const; // left x, base width, height
  for (const [lx, w, h] of shards)
    for (let k = 0; k < h; k++) {
      const y = TS - 1 - k;
      const half = Math.max(0, Math.round(((w - 1) / 2) * (1 - k / h)));
      const cx = lx + Math.floor(w / 2);
      for (let x = cx - half; x <= cx + half; x++) shard[y]![x] = k === h - 1 ? hz[3]! : x < cx ? hz[1]! : x === cx ? hz[2]! : hz[0]!;
    }
  const spikeFrame = (i: number, map: (x: number, y: number) => [number, number]): void =>
    frame(i, (p) => {
      for (let y = 0; y < TS; y++)
        for (let x = 0; x < TS; x++) {
          const [sx, sy] = map(x, y);
          const c = shard[sy]![sx]!;
          if (c[3]) p(x, y, c);
        }
    });
  spikeFrame(MECH.spikeUp, (x, y) => [x, y]);
  spikeFrame(MECH.spikeDown, (x, y) => [x, TS - 1 - y]);
  // Left = the solid is on the left (base at x 0, pointing right); right = the mirror (ARCH §5.2 spike facing).
  spikeFrame(MECH.spikeLeft, (x, y) => [y, TS - 1 - x]);
  spikeFrame(MECH.spikeRight, (x, y) => [y, x]);

  // '-' crumble: a cracked ledge (the shake frame jitters a pixel and opens the cracks).
  const ledge = (shake: boolean) => (p: Plot, r: (x: number, y: number, w: number, h: number, c: RGBA) => void): void => {
    const o = shake ? 1 : 0;
    r(o, 1, TS - o, 6, body[3]!);
    r(o, 0, TS - o, 1, top[2]!);
    r(o, 1, TS - o, 1, top[1]!);
    r(o, 7, TS - o, 1, body[2]!);
    for (const cx of shake ? [3, 7, 12] : [4, 11]) for (let y = 2; y < 7; y++) p(cx + o + ((y & 1) ? 0 : 1), y, body[1]);
    for (let x = o; x < TS; x += 5) p(x, 8, body[2]);
  };
  frame(MECH.crumble, ledge(false));
  frame(MECH.crumbleShake, ledge(true));

  // '~' black water: a faint moss sheen on the surface, still and deep below.
  frame(MECH.liquid, (p, r) => {
    r(0, 4, TS, TS - 4, water[0]!);
    r(0, 4, TS, 1, water[2]!);
    for (let x = 0; x < TS; x++) if (hash(t.seed, 210, x) < 0.25) p(x, 5, water[1]);
    p(5, 4, glow[2]); p(12, 4, glow[1]);
    for (let y = 7; y < TS; y += 3) for (let x = (y * 5) % 7; x < TS; x += 7) p(x, y, water[1]);
  });

  // '|' vine: a hanging root with moss leaves (tiles vertically).
  frame(MECH.vine, (p) => {
    for (let y = 0; y < TS; y++) {
      const x = 7 + (y % 8 < 4 ? 0 : 1);
      p(x, y, wood[2]);
      p(x + 1, y, wood[1]);
    }
    for (const [x, y, d] of [[5, 2, -1], [10, 6, 1], [5, 10, -1], [10, 13, 1]] as const) {
      p(x, y, top[2]); p(x + d, y + 1, top[1]); p(x, y + 1, top[1]);
    }
  });

  // 'H' ladder (2026-12-05, the user's ask): two root-wood rails, a rung every 8 px lashed with biolume twine at
  // each end (the knots catch the light, so a ladder reads as a column of cyan points in the dark).
  frame(MECH.ladder, (p, r) => {
    for (const x of [2, 12]) {
      r(x, 0, 2, TS, wood[1]!);
      r(x, 0, 1, TS, wood[2]!);
    }
    for (const y of [3, 11]) {
      r(4, y, 8, 2, wood[2]!);
      r(4, y + 1, 8, 1, wood[1]!);
      p(3, y, glow[2]); p(12, y, glow[2]);
      p(3, y + 1, glow[1]); p(12, y + 1, glow[1]);
    }
    p(2, 7, wood[0]); p(13, 15, wood[0]);
  });

  // '*' bounce: a glowing mushroom cap with pale spots on a root stem.
  frame(MECH.bounce, (p, r) => {
    r(6, 11, 4, 5, wood[2]!);
    r(9, 11, 1, 5, wood[1]!);
    r(2, 8, 12, 3, glow[1]!);
    r(4, 6, 8, 2, glow[1]!);
    r(4, 6, 8, 1, glow[2]!);
    r(2, 8, 2, 1, glow[2]!);
    r(12, 8, 2, 1, glow[2]!);
    r(1, 10, 14, 1, glow[0]!);
    p(6, 7, glow[3]); p(10, 8, glow[3]); p(4, 9, glow[3]);
  });

  // '&' updraft: rising spore streaks.
  frame(MECH.updraft, (p) => {
    for (const [x, y0] of [[2, 1], [7, 9], [12, 4]] as const) for (let k = 0; k < 3; k++) p(x, (y0 + k * 5) % TS, k === 0 ? glow[2] : glow[1]);
  });

  // '+' light-bridge: a faint dotted ghost when off, a glowing plank when lit.
  frame(MECH.bridgeOff, (p) => {
    for (let x = 1; x < TS; x += 4) p(x, 1, top[0]);
  });
  frame(MECH.bridgeLit, (p, r) => {
    r(0, 0, TS, 1, glow[3]!);
    r(0, 1, TS, 1, glow[2]!);
    r(0, 2, TS, 1, glow[1]!);
    for (let x = 1; x < TS; x += 3) p(x, 3, glow[0]);
  });

  // '!' gate: root-bound stone bars; open, a stub in the ceiling.
  frame(MECH.gateClosed, (_p, r) => {
    for (const x of [1, 6, 11]) {
      r(x, 0, 4, TS, body[4]!);
      r(x, 0, 1, TS, body[5]!);
      r(x + 3, 0, 1, TS, body[2]!);
    }
    r(0, 6, TS, 2, wood[1]!);
    r(0, 6, TS, 1, wood[2]!);
  });
  frame(MECH.gateOpen, (_p, r) => {
    for (const x of [1, 6, 11]) r(x, 0, 4, 2, body[4]!);
  });

  // The backwall: 8 frames of a 64×32 macro.
  const macro = backwallMacro(back, t.seed);
  for (let k = 0; k < 8; k++)
    frame(MECH.backwall + k, (p) => {
      const mx = (k % 4) * TS;
      const my = Math.floor(k / 4) * TS;
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, macro[(my + y) * 64 + mx + x]);
    });
  return img;
}

// ---- backdrops -----------------------------------------------------------------------------------------------

const luma = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Sample-pack layers composited (1-bit alpha), recoloured by luminance onto `colors`, optionally mirrored. */
function paintImport(b: BackdropSpec): Image {
  const srcs = (b.from ?? []).map((f) => PNG.sync.read(readFileSync(join('assets', 'source', f))));
  if (!srcs.length) throw new Error(`${b.id}: 'import' needs from[]`);
  const w = srcs[0]!.width;
  const h = srcs[0]!.height;
  const px = new Uint8Array(w * h * 4);
  for (const s of srcs)
    for (let i = 0; i < w * h; i++)
      if (s.data[i * 4 + 3]! >= 128) {
        px.set(s.data.subarray(i * 4, i * 4 + 3), i * 4);
        px[i * 4 + 3] = 255;
      }
  let lo = 1e9;
  let hi = -1e9;
  for (let i = 0; i < w * h; i++) {
    if (!px[i * 4 + 3]) continue;
    const l = luma(px[i * 4]!, px[i * 4 + 1]!, px[i * 4 + 2]!);
    lo = Math.min(lo, l);
    hi = Math.max(hi, l);
  }
  const cols = ramp(b.colors);
  const outW = b.mirror ? 2 * w : w;
  const img = new Image(outW, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!px[i * 4 + 3]) continue;
      const l = luma(px[i * 4]!, px[i * 4 + 1]!, px[i * 4 + 2]!);
      const k = hi > lo ? Math.min(cols.length - 1, Math.floor(((l - lo) / (hi - lo)) * cols.length)) : 0;
      img.px(x, y, cols[k]!);
      if (b.mirror) img.px(outW - 1 - x, y, cols[k]!);
    }
  pinpricks(img, b);
  return img;
}

/** Glowing pinpricks on opaque pixels away from the layer's edges (far cave life). */
function pinpricks(img: Image, b: BackdropSpec): void {
  if (!b.pinpricks) return;
  const cols = ramp(b.pinpricks.colors);
  let placed = 0;
  for (let k = 0; placed < b.pinpricks.count && k < b.pinpricks.count * 40; k++) {
    const x = Math.floor(hash(b.seed, 300, k) * img.w);
    const y = Math.floor(hash(b.seed, 301, k) * img.h);
    const opaque = (xx: number, yy: number): boolean => xx >= 0 && yy >= 0 && xx < img.w && yy < img.h && img.png.data[(yy * img.w + xx) * 4 + 3] === 255;
    if (![[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].every(([dx, dy]) => opaque(x + dx!, y + dy!))) continue;
    const c = cols[Math.floor(hash(b.seed, 302, k) * cols.length)]!;
    img.px(x, y, c);
    if (hash(b.seed, 303, k) < 0.3) img.px(x, y + 1, cols[0]!);
    placed++;
  }
}

/** Hanging roots (the foreground silhouettes): tapering, wiggling strands from the top edge, seamless sideways. */
function paintRoots(b: BackdropSpec): Image {
  const W = 640;
  const img = new Image(W, b.height);
  const [dark, rim] = ramp(b.colors);
  const strands = Math.round(14 * (b.roughness ?? 1));
  for (let k = 0; k < strands; k++) {
    let x = hash(b.seed, 400, k) * W;
    const len = 16 + Math.floor(hash(b.seed, 401, k) * (b.height - 18));
    const w0 = 3 + Math.floor(hash(b.seed, 402, k) * 4);
    let drift = hash(b.seed, 403, k) < 0.5 ? -0.35 : 0.35;
    for (let y = 0; y < len; y++) {
      if (hash(b.seed, 404, k, y) < 0.08) drift = -drift;
      x += drift * hash(b.seed, 405, k, y);
      const w = Math.max(1, Math.round(w0 * (1 - y / len)));
      const x0 = Math.round(x - w / 2);
      for (let i = 0; i < w; i++) img.px(((x0 + i) % W + W) % W, y, i === 0 && w > 1 ? rim! : dark!);
      // Side rootlets.
      if (y > 4 && hash(b.seed, 406, k, y) < 0.05) {
        const dir = hash(b.seed, 407, k, y) < 0.5 ? -1 : 1;
        for (let j = 1; j < 5; j++) img.px(((x0 + (dir > 0 ? w : -1) + dir * j) % W + W) % W, y + Math.floor(j / 2), dark!);
      }
    }
  }
  // A ragged rock lip along the very top so the strands hang from something.
  for (let x = 0; x < W; x++) {
    const d = 2 + Math.floor(hash(b.seed, 410, x >> 2) * 4);
    for (let y = 0; y < d; y++) img.px(x, y, dark!);
  }
  return img;
}

function paintBackdrop(b: BackdropSpec): Image {
  if (b.kind === 'import') return paintImport(b);
  if (b.kind === 'roots') return paintRoots(b);
  throw new Error(`${b.id}: backdrop kind '${b.kind}' has no painter yet`);
}

/** The kit painter `art:build` runs for each `assets/<pack>/kit.ts`. */
export function paintKit(_pack: string, spec: BiomeArtSpec, outDir: string): string[] {
  const done: string[] = [];
  const t = spec.tileset;
  const tiles = paintTileset(t);
  done.push(save(outDir, t.id, tiles, Object.fromEntries(BLOB_MASKS.map((_, i) => [`blob/${i}`, [(i % 8) * TS, Math.floor(i / 8) * TS, TS, TS]]))));
  if (t.mech) {
    const names: [string, number][] = Object.entries(MECH);
    for (let k = 1; k < 8; k++) names.push([`backwall${k}`, MECH.backwall + k]);
    done.push(save(outDir, t.mech.id, paintMech(t), Object.fromEntries(names.map(([n, i]) => [n, [(i % 8) * TS, Math.floor(i / 8) * TS, TS, TS]]))));
  }
  for (const b of spec.backdrops) {
    const img = paintBackdrop(b);
    done.push(save(outDir, b.id, img, { layer: [0, 0, img.w, img.h] }));
  }
  return done;
}
