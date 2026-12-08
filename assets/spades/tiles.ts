/**
 * ♠ Pale Firmament terrain (P3-SP-T04; texture plan rows 1–3 in progress/P3-SPADES.md): the cloud tileset and its
 * mechanics + backwall sheet, painted here because the shared painter (`tools/art/kit.ts`) draws rock with a lit
 * band, not cloud. Written straight to `assets/spades/atlas/` by `kit.ts` during `npm run art:build`, in the formats
 * the view reads: `spades-cloud-tiles` (8×6 frames of 16 px in `BLOB_MASKS` order, no gutter) and
 * `spades-cloud-mech` (the `MECH` layout of `src/phaser/placeholderArt.ts`; the biome's `tileset` key decides the
 * mech key, `<prefix>-tiles` → `<prefix>-mech`).
 *
 * The look (BIBLE §12.3; brief §6.5, "keep terrain mid-value and low-contrast so the ink enemies and Nil pop"):
 * - every exposed edge is a scalloped run of puffs (16-px periodic, so neighbours meet), outer corners round;
 * - the top: a 1-px lavender outline (the white lip must read against a white sky), a white crown, then the puffs'
 *   shaded undersides sinking into the body; sides: a lit rim; undersides: hanging lobes in grey-violet shade;
 * - the body: a mid lavender-grey cloud with soft, sparse billow arcs (a highlight up-left, a crease down-right).
 * Mechanics: pearl-stone one-way slabs on bronze pins, ink thorns with crimson tips, the dissolving cloud (a lighter,
 * wispier puff), ink mire under a violet sheen, a bronze bell-chain, pearl ladders and portcullis, pearl-lit updraft
 * streaks, and the interiors' backwall: quiet violet ashlar. `SPADES` colours only. Deterministic.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SPADES } from '../../src/content/palettes.ts';
import { MECH } from '../../src/phaser/placeholderArt.ts';
import { BLOB_MASKS, E, N, NE, NW, S, SE, SW, W } from '../../src/sim/level/blob.ts';
import { hexRgba, type RGBA } from '../../tools/art/grid.ts';
import { Image } from '../../tools/art/image.ts';

const TS = 16;
const R = SPADES.ramps;
const c = (ramp: string, i: number): RGBA => hexRgba(R[ramp]![i]!);

// The terrain's colours, light → dark.
const WHITE = c('cloud', 4);
const CROWN = c('cloud', 3);
const LIP = c('cloud', 2);
const LIT = c('cloud', 1);
const BODY = c('cloud', 0);
const CREASE = c('shadow', 2);
const SHADE = c('shadow', 1);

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


/**
 * A scalloped edge profile: the inset (px) of the edge at each position along it, 16-px periodic. Puffs are circles
 * (centre, radius) whose tops are the edge; between them the edge dips to `max`.
 */
function scallop(puffs: readonly (readonly [number, number])[], max: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < TS; i++) {
    let best = max;
    for (const [cx, r] of puffs)
      for (const k of [-TS, 0, TS]) {
        const dx = i + 0.5 - (cx + k);
        if (Math.abs(dx) < r) best = Math.min(best, r - Math.sqrt(r * r - dx * dx));
      }
    out.push(Math.min(max, Math.round(best)));
  }
  return out;
}

/** One puff along an edge: its centre along the edge (px, 16-periodic), radius, and how far its top sits in. */
type EdgePuff = readonly [number, number, number];

// Tops: three domes of different sizes; sides: two bulges (the east side shifted so W and E differ); undersides:
// two hanging lobes.
const TOP_PUFFS: readonly EdgePuff[] = [[2.5, 4.4, 0.6], [8.6, 5.4, 0], [14.1, 4, 1]];
const SIDE_PUFFS: readonly EdgePuff[] = [[3.5, 4.6, 0.4], [11, 4.9, 0.2]];
const BOTTOM_PUFFS: readonly EdgePuff[] = [[4, 4.6, 0.4], [11.6, 5.1, 0]];
/** Edge bands (px): inside this depth from an open edge a pixel is solid only within a puff. */
const BAND = { top: 6, side: 5, bottom: 5 } as const;

/**
 * The body's quiet texture (16-px periodic, so it must stay sparse or the grid shows): flat lavender-grey with a few
 * pale flecks of cloud and two soft folds (short arcs) placed off the grid's beat.
 */
const FLECKS: readonly (readonly [number, number])[] = [[3, 2], [4, 2], [11, 6], [6, 11], [14, 13], [15, 13]];
const FOLDS: readonly (readonly [number, number])[] = [[8, 4], [9, 4], [10, 5], [1, 9], [2, 9], [3, 10], [12, 11], [13, 11]];

function bodyAt(x: number, y: number): RGBA {
  if (FLECKS.some(([fx, fy]) => fx === x && fy === y)) return LIT;
  if (FOLDS.some(([fx, fy]) => fx === x && fy === y)) return CREASE;
  return BODY;
}

/** Screen-space puff discs for a tile's open sides: centre x, y, radius, and which side (for the outline's shade). */
interface Disc {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly side: 'top' | 'side' | 'bottom';
}

function discsFor(open: { n: boolean; s: boolean; w: boolean; e: boolean }): Disc[] {
  const out: Disc[] = [];
  const along = (list: readonly EdgePuff[], shift: number, place: (a: number, r: number, inset: number) => Disc): void => {
    for (const [c0, r, inset] of list) for (const k of [-TS, 0, TS]) out.push(place(c0 + shift + k, r, inset));
  };
  if (open.n) along(TOP_PUFFS, 0, (a, r, i) => ({ cx: a, cy: r + i, r, side: 'top' }));
  if (open.s) along(BOTTOM_PUFFS, 0, (a, r, i) => ({ cx: a, cy: TS - r - i, r, side: 'bottom' }));
  if (open.w) along(SIDE_PUFFS, 0, (a, r, i) => ({ cx: r + i, cy: a, r, side: 'side' }));
  if (open.e) along(SIDE_PUFFS, 7, (a, r, i) => ({ cx: TS - r - i, cy: a, r, side: 'side' }));
  return out;
}

function paintBlob(img: Image, ox: number, oy: number, m: number): void {
  const open = { n: !(m & N), s: !(m & S), w: !(m & W), e: !(m & E) };
  const inner = {
    ne: !!(m & N && m & E && !(m & NE)), nw: !!(m & N && m & W && !(m & NW)),
    se: !!(m & S && m & E && !(m & SE)), sw: !!(m & S && m & W && !(m & SW)),
  };
  const discs = discsFor(open);
  for (let y = 0; y < TS; y++)
    for (let x = 0; x < TS; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      // Which open edges' bands is this pixel in? In each, it must lie inside one of that side's puffs.
      const bands: ('top' | 'side' | 'bottom')[] = [];
      if (open.n && y < BAND.top) bands.push('top');
      if (open.s && TS - 1 - y < BAND.bottom) bands.push('bottom');
      if (open.w && x < BAND.side) bands.push('side');
      if (open.e && TS - 1 - x < BAND.side) bands.push('side');
      let inside = true;
      let dome: Disc | null = null;
      let domeDepth = -1;
      for (const side of new Set(bands)) {
        let hit: Disc | null = null;
        let hd = -1;
        for (const d of discs) {
          if (d.side !== side) continue;
          const dd = d.r - Math.hypot(px - d.cx, py - d.cy);
          if (dd >= 0 && dd > hd) {
            hd = dd;
            hit = d;
          }
        }
        if (!hit) {
          inside = false;
          break;
        }
        // The shading follows the shallowest dome (the one whose rim is nearest), so overlaps read as separate puffs.
        if (!dome || hd < domeDepth) {
          dome = hit;
          domeDepth = hd;
        }
      }
      if (!inside) continue;
      // Inner corners: a small round notch where the neighbours' edges turn the corner.
      const notch = (cx: number, cy: number): number => Math.hypot(cx + 0.5, cy + 0.5);
      let notchD = 99;
      if (inner.nw) notchD = Math.min(notchD, notch(x, y));
      if (inner.ne) notchD = Math.min(notchD, notch(TS - 1 - x, y));
      if (inner.sw) notchD = Math.min(notchD, notch(x, TS - 1 - y));
      if (inner.se) notchD = Math.min(notchD, notch(TS - 1 - x, TS - 1 - y));
      if (notchD < 2.2) continue;
      let col: RGBA;
      if (notchD < 3.2) col = inner.sw || inner.se ? (notchD < 2.7 ? SHADE : CREASE) : notchD < 2.7 ? CREASE : WHITE;
      else if (dome) {
        const nx = (px - dome.cx) / dome.r;
        const ny = (py - dome.cy) / dome.r;
        const rim = domeDepth < 1;
        if (rim && ny < 0.25) col = dome.side === 'bottom' ? SHADE : CREASE; // the outline against the sky
        else if (rim) col = dome.side === 'bottom' ? SHADE : CREASE; // the crease where the puff sits on the body
        else {
          // Lit from up-left: up-left faces white, the dome's lower part sinking into the body's lavender.
          const b = -0.55 * nx - 0.83 * ny + (dome.side === 'bottom' ? -0.55 : dome.side === 'side' ? -0.12 : 0);
          col = b > 0.62 ? WHITE : b > 0.3 ? CROWN : b > 0 ? LIP : b > -0.32 ? LIT : b > -0.62 ? BODY : CREASE;
        }
      } else col = bodyAt(x, y);
      img.px(ox + x, oy + y, col);
    }
}

// ---- mechanics and backwall ---------------------------------------------------------------------------------

type Plot = (x: number, y: number, col: RGBA | undefined) => void;
type Rect = (x: number, y: number, w: number, h: number, col: RGBA) => void;

/** The `spades-cloud-mech` sheet (the `MECH` layout); `grids/spades-skins.grid.ts` slices its slots from it too. */
export function paintMech(): Image {
  const img = new Image(8 * TS, 3 * TS);
  const frame = (i: number, draw: (p: Plot, r: Rect) => void): void => {
    const ox = (i % 8) * TS;
    const oy = Math.floor(i / 8) * TS;
    const p: Plot = (x, y, col) => {
      if (col && x >= 0 && y >= 0 && x < TS && y < TS) img.px(ox + x, oy + y, col);
    };
    draw(p, (x, y, w, h, col) => {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) p(xx, yy, col);
    });
  };
  const pearl = [c('pearl', 0), c('pearl', 1), c('pearl', 2)] as const;
  const bronze = [c('bronze', 0), c('bronze', 1)] as const;
  const ink = [c('ink', 0), c('ink', 1), c('ink', 2), c('ink', 3)] as const;
  const crimson = [c('crimson', 0), c('crimson', 1)] as const;
  const violet = [c('violet', 0), c('violet', 1)] as const;

  // '=' one-way: a pearl-stone slab (lit top edge, a carved face, a shaded underside) on two bronze pins.
  frame(MECH.oneway, (p, r) => {
    r(0, 0, TS, 1, pearl[2]);
    r(0, 1, TS, 3, pearl[1]);
    r(0, 4, TS, 1, pearl[0]);
    for (let x = 0; x < TS; x++) if (hash(200, x) < 0.22) p(x, 2, pearl[0]);
    for (const x of [3, 12]) {
      p(x, 5, bronze[1]);
      p(x, 6, bronze[0]);
    }
    p(0, 1, pearl[2]);
    p(8, 3, pearl[0]);
  });

  // '^' spikes: three ink thorns with crimson-white tips (hazards glow at their tips), painted up then turned.
  const shard: (RGBA | null)[][] = [...Array(TS)].map(() => Array<RGBA | null>(TS).fill(null));
  for (const [lx, w, h] of [[0, 5, 9], [5, 6, 13], [11, 5, 8]] as const)
    for (let k = 0; k < h; k++) {
      const y = TS - 1 - k;
      const half = Math.max(0, Math.round(((w - 1) / 2) * (1 - k / h)));
      const cx = lx + Math.floor(w / 2);
      for (let x = cx - half; x <= cx + half; x++) shard[y]![x] = k >= h - 2 ? (k === h - 1 ? crimson[1] : crimson[0]) : x < cx ? ink[2] : x === cx ? ink[3] : ink[1];
    }
  const spikeFrame = (i: number, map: (x: number, y: number) => [number, number]): void =>
    frame(i, (p) => {
      for (let y = 0; y < TS; y++)
        for (let x = 0; x < TS; x++) {
          const [sx, sy] = map(x, y);
          const col = shard[sy]![sx];
          if (col) p(x, y, col);
        }
    });
  spikeFrame(MECH.spikeUp, (x, y) => [x, y]);
  spikeFrame(MECH.spikeDown, (x, y) => [x, TS - 1 - y]);
  spikeFrame(MECH.spikeLeft, (x, y) => [y, TS - 1 - x]);
  spikeFrame(MECH.spikeRight, (x, y) => [y, x]);

  // '-' dissolving cloud: a brighter, wispier puff than the terrain (it must read as "not quite solid"); the shake
  // frame frays: holes open in it and the outline breaks up.
  const puffTop = scallop([[3, 4], [9, 5], [14, 3.5]], 3);
  const puff = (fray: boolean) => (p: Plot): void => {
    for (let y = 0; y < 9; y++)
      for (let x = 0; x < TS; x++) {
        const d = y - puffTop[x]!;
        const db = 8 - y - (hash(240, x) < 0.5 ? 1 : 0);
        if (d < 0 || db < 0) continue;
        if (fray && hash(241, x, y) < 0.18) continue;
        let col: RGBA;
        if (d === 0) col = fray && hash(242, x) < 0.5 ? LIP : LIT;
        else if (db === 0) col = fray ? LIT : BODY;
        else if (d === 1) col = WHITE;
        else if (d === 2) col = CROWN;
        else col = hash(243, x, y) < 0.15 ? WHITE : LIP;
        p(x, y, col);
      }
  };
  frame(MECH.crumble, puff(false));
  frame(MECH.crumbleShake, puff(true));

  // '~' ink mire: an opaque ink body (the view draws this one frame for every mire cell, so a deep pool stacks it with no
  // seam), a broken violet sheen along its top that reads as the surface on the top row and as ripples below.
  frame(MECH.liquid, (p, r) => {
    r(0, 0, TS, TS, ink[0]);
    for (let x = 0; x < TS; x++) {
      if (hash(209, x) < 0.55) p(x, 0, violet[1]);
      else if (hash(211, x) < 0.5) p(x, 0, violet[0]);
      if (hash(210, x) < 0.3) p(x, 1, violet[0]);
    }
    for (let y = 5; y < TS; y += 4) for (let x = (y * 5) % 7; x < TS; x += 7) p(x, y, ink[2]);
    p(4, 3, ink[3]); p(11, 9, ink[3]);
  });

  // '|' a bronze bell-chain: alternating links, lit on one side.
  frame(MECH.vine, (p) => {
    for (let y = 0; y < TS; y++) {
      const link = Math.floor(y / 4) % 2;
      if (link === 0) {
        p(6, y, bronze[0]); p(9, y, bronze[0]);
        if (y % 4 === 0 || y % 4 === 3) { p(7, y, bronze[1]); p(8, y, bronze[0]); }
        if (y % 4 === 1 || y % 4 === 2) p(6, y, bronze[1]);
      } else {
        p(7, y, bronze[1]); p(8, y, bronze[0]);
      }
    }
  });

  // 'H' a pearl ladder: two pearl-stone rails, a rung every 8 px pinned in bronze.
  frame(MECH.ladder, (p, r) => {
    for (const x of [2, 12]) {
      r(x, 0, 2, TS, pearl[1]);
      r(x, 0, 1, TS, pearl[2]);
    }
    for (const y of [3, 11]) {
      r(4, y, 8, 2, pearl[1]);
      r(4, y, 8, 1, pearl[2]);
      p(3, y, bronze[1]); p(12, y, bronze[1]);
    }
    p(2, 7, pearl[0]); p(13, 15, pearl[0]);
  });

  // '*' bounce (not a ♠ mechanic; kept so a stray glyph still reads): a pearl drum on a bronze stand.
  frame(MECH.bounce, (_p, r) => {
    r(6, 11, 4, 5, bronze[0]);
    r(2, 8, 12, 3, pearl[1]);
    r(2, 8, 12, 1, pearl[2]);
    r(1, 10, 14, 1, pearl[0]);
  });

  // '&' updraft: a column of rising air lit by the pale sun: thin streaks of pearl light, a gold head on each, and
  // stray motes, dense enough to read against the sky and the cloud, sparse enough that the backdrop shows through.
  frame(MECH.updraft, (p) => {
    for (const [x, y0, len] of [[1, 2, 4], [4, 10, 5], [7, 5, 3], [10, 13, 4], [13, 7, 5]] as const)
      for (let k = 0; k < len; k++) p(x, (y0 + k) % TS, k === 0 ? pearl[1] : k < len - 1 ? pearl[2] : WHITE);
    for (const [x, y] of [[3, 6], [9, 1], [12, 12], [6, 15]] as const) p(x, y, pearl[1]);
  });

  // '+' light-bridge: a faint dotted ghost when off, a glowing pearl plank when lit.
  frame(MECH.bridgeOff, (p) => {
    for (let x = 1; x < TS; x += 4) p(x, 1, LIT);
  });
  frame(MECH.bridgeLit, (p, r) => {
    r(0, 0, TS, 1, WHITE);
    r(0, 1, TS, 1, pearl[2]);
    r(0, 2, TS, 1, pearl[1]);
    for (let x = 1; x < TS; x += 3) p(x, 3, pearl[0]);
  });

  // '!' gate: a pearl portcullis with a bronze band; open, its teeth in the lintel.
  frame(MECH.gateClosed, (p, r) => {
    for (const x of [1, 6, 11]) {
      r(x, 0, 4, TS, pearl[1]);
      r(x, 0, 1, TS, pearl[2]);
      r(x + 3, 0, 1, TS, pearl[0]);
      p(x + 1, TS - 1, pearl[0]); p(x + 2, TS - 1, pearl[0]);
    }
    r(0, 6, TS, 2, bronze[0]);
    r(0, 6, TS, 1, bronze[1]);
  });
  frame(MECH.gateOpen, (_p, r) => {
    for (const x of [1, 6, 11]) {
      r(x, 0, 4, 2, pearl[1]);
      r(x + 1, 2, 2, 1, pearl[0]);
    }
  });

  // The backwall (interiors only: ruin halls, the spire's core): quiet violet ashlar, 64×32 seamless, cut in 8.
  const macro: RGBA[] = [];
  const MW = 64;
  const MH = 32;
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      const course = Math.floor(y / 8);
      const off = course % 2 ? 8 : 0;
      const bx = Math.floor((x + off) / 16);
      const lx = (x + off) % 16;
      const ly = y % 8;
      let col = CREASE;
      if (ly === 7 || lx === 15) col = SHADE; // mortar
      else if (ly === 0 || lx === 0) col = hash(260, bx, course) < 0.5 ? BODY : CREASE; // lit arris
      else if (hash(261, x, y) < 0.04) col = SHADE; // pitting
      macro.push(col);
    }
  for (let k = 0; k < 8; k++)
    frame(MECH.backwall + k, (p) => {
      const mx = (k % 4) * TS;
      const my = Math.floor(k / 4) * TS;
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) p(x, y, macro[(my + y) * MW + mx + x]);
    });
  return img;
}

// ---- output ----------------------------------------------------------------------------------------------------

/** Writes `<id>.png` + a Phaser JSON-hash atlas with the named frames (the format of `tools/art/kit.ts`). */
function save(outDir: string, id: string, img: Image, frames: Record<string, readonly [number, number, number, number]>): string {
  mkdirSync(outDir, { recursive: true });
  const out: Record<string, object> = {};
  for (const [name, [x, y, w, h]] of Object.entries(frames))
    out[name] = { frame: { x, y, w, h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w, h }, sourceSize: { w, h } };
  const json = { frames: out, meta: { app: 'spade art:build (spades tiles)', image: `${id}.png`, format: 'RGBA8888', size: { w: img.w, h: img.h }, scale: '1' } };
  const file = join(outDir, `${id}.png`);
  img.save(file);
  writeFileSync(join(outDir, `${id}.json`), `${JSON.stringify(json, null, 1)}\n`);
  return `${file} (${Object.keys(frames).length} frames, ${img.w}×${img.h})`;
}

/** Paints `spades-cloud-tiles` and `spades-cloud-mech` into `outDir`; returns the files written. */
export function paintCloudTerrain(outDir: string): string[] {
  const tiles = new Image(8 * TS, 6 * TS);
  BLOB_MASKS.forEach((m, i) => paintBlob(tiles, (i % 8) * TS, Math.floor(i / 8) * TS, m));
  const done = [save(outDir, 'spades-cloud-tiles', tiles, Object.fromEntries(BLOB_MASKS.map((_, i) => [`blob/${i}`, [(i % 8) * TS, Math.floor(i / 8) * TS, TS, TS] as const])))];
  const names: [string, number][] = Object.entries(MECH);
  for (let k = 1; k < 8; k++) names.push([`backwall${k}`, MECH.backwall + k]);
  done.push(save(outDir, 'spades-cloud-mech', paintMech(), Object.fromEntries(names.map(([n, i]) => [n, [(i % 8) * TS, Math.floor(i / 8) * TS, TS, TS] as const]))));
  return done;
}
