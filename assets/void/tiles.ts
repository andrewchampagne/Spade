/**
 * The Void's terrain (VOID stream; DESIGN_BIBLE §12.6, §15.1 "black cards edged in gold"): the 47-blob tileset
 * `void-tiles` and its mechanics + backwall sheet `void-mech`, painted here because the shared painter
 * (`tools/art/kit.ts`) draws lit rock, not card stock. Written to `assets/void/atlas/` by `kit.ts` during
 * `npm run art:build`, in the formats the view reads (8×6 blob frames, no gutter; the `MECH` layout of
 * `src/phaser/placeholderArt.ts`; the biome's `void-tiles` key implies `void-mech`).
 *
 * The look (the user, 2026-12-12: platforms "more flat and god like"; a marble top on a night body): flat slabs
 * with crisp square corners. A pale marble top face (the `bone` ramp, faint veins) over a gold inlay line, the body
 * dark obsidian cut from the night sky (a faint star-chart lattice of 16-px diamonds with a small star at each node,
 * world-periodic so tiles join), a gold trim down the sides and a dim violet rim on the underside, where the room
 * view's underglow catches. Mechanics: thin floating marble slabs for the one-ways, a cracked marble ledge, violet
 * crystal spikes with void-fire tips, the void-fire sea, a gold chain and ladder, gold bars, and a starry ink backwall
 * for the corner nooks. `VOID` colours only. Deterministic.
 * Influence: Ansimuz Living-Tissue (glowing edges against a dark body), the Midnight card back on the table.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { VOID } from '../../src/content/palettes.ts';
import { MECH } from '../../src/phaser/placeholderArt.ts';
import { BLOB_MASKS, E, N, NE, NW, S, SE, SW, W } from '../../src/sim/level/blob.ts';
import { hexRgba, type RGBA } from '../../tools/art/grid.ts';
import { Image } from '../../tools/art/image.ts';

const TS = 16;
const R = VOID.ramps;
const c = (ramp: string, i: number): RGBA => hexRgba(R[ramp]![i]!);

const INK = c('void', 0);
const DEEP = c('void', 1);
const LINE = c('void', 2);
const DOT = c('void', 3);
const VIO = c('void', 4);
const LILAC = c('void', 5);
const G0 = c('goldEdge', 0);
const G1 = c('goldEdge', 1);
const G2 = c('goldEdge', 2);
const F0 = c('voidFire', 0);
const F1 = c('voidFire', 1);
const F2 = c('voidFire', 2);
const B0 = c('bone', 0);
const B1 = c('bone', 1);
const B2 = c('bone', 2);

/** A 0–1 hash of integers (the mix `tools/art/kit.ts` uses). */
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

/** The night body (16-px period, so tiles join): a faint diamond star chart, a small star at each node, two fixed stars. */
function night(x: number, y: number): RGBA {
  const lx = x & 15;
  const ly = y & 15;
  // The node star at (8, 8): a lit heart and four short arms.
  const dx = Math.abs(lx - 8);
  const dy = Math.abs(ly - 8);
  if (dx === 0 && dy === 0) return B1;
  if ((dx === 0 && dy === 1) || (dy === 0 && dx === 1)) return DOT;
  if ((lx === 0 && ly === 0) || (lx === 3 && ly === 12) || (lx === 13 && ly === 3)) return LINE;
  if (lx === 11 && ly === 13) return VIO;
  const a = (x + y) & 15;
  const b = (x - y + 64) & 15;
  return a === 0 || b === 0 ? LINE : DEEP;
}

/** The marble top face, `d` px under the surface (0 lit … 3 shadow), with faint diagonal veins. */
function marble(x: number, d: number): RGBA {
  if (d === 0) return hash(31, x) < 0.12 ? LILAC : B2;
  if (d === 3) return B0;
  const vein = (x * 3 + d * 5) % 13 === 0 || (x * 7 + d * 3) % 17 === 0;
  return vein ? B0 : B1;
}

/** One blob frame for reduced mask `m` into `img` at (ox, oy): square corners, the marble top, gold sides. */
function paintBlob(img: Image, ox: number, oy: number, m: number): void {
  const open = { n: !(m & N), s: !(m & S), w: !(m & W), e: !(m & E) };
  const inner = {
    ne: !!(m & N && m & E && !(m & NE)), nw: !!(m & N && m & W && !(m & NW)),
    se: !!(m & S && m & E && !(m & SE)), sw: !!(m & S && m & W && !(m & SW)),
  };
  for (let y = 0; y < TS; y++)
    for (let x = 0; x < TS; x++) {
      const xr = TS - 1 - x;
      const yr = TS - 1 - y;
      let d = 99;
      let side = 'top' as 'top' | 'side' | 'bottom';
      const offer = (v: number, k: 'top' | 'side' | 'bottom'): void => {
        if (v < d || (v === d && k === 'top')) {
          d = v;
          side = k;
        }
      };
      if (open.n) offer(y, 'top');
      if (open.s) offer(yr, 'bottom');
      if (open.w) offer(x, 'side');
      if (open.e) offer(xr, 'side');
      // Inner corners: the edge turns the corner in a notch as deep as its band.
      const notch = (cx: number, cy: number, fromTop: boolean): void => {
        const deep = fromTop ? 6 : 3;
        if (cx >= deep || cy >= deep) return;
        offer(Math.max(cx, cy), fromTop ? 'top' : 'bottom');
      };
      if (inner.nw) notch(x, y, true);
      if (inner.ne) notch(xr, y, true);
      if (inner.sw) notch(x, yr, false);
      if (inner.se) notch(xr, yr, false);
      let col: RGBA;
      if (side === 'top' && d < 6) {
        // The marble face (4 px), the gold inlay with a few glints, a dark rule; then the night body.
        if (d < 4) col = marble(x, d);
        else if (d === 4) col = hash(34, x) < 0.18 ? G2 : G1;
        else col = INK;
      } else if (side === 'side' && d < 3) {
        // A marble edge, a gold trim, a dark rule.
        col = d === 0 ? (y < 6 ? B1 : B0) : d === 1 ? (hash(32, y) < 0.25 ? G1 : G0) : INK;
      } else if (side === 'bottom' && d < 3) {
        // The underside: a dim violet rim (the underglow catches it), a gold line, a dark rule.
        col = d === 0 ? VIO : d === 1 ? G0 : INK;
      } else col = night(x, y);
      img.px(ox + x, oy + y, col);
    }
}

// ---- mechanics and backwall ---------------------------------------------------------------------------------

type Plot = (x: number, y: number, col: RGBA | undefined) => void;
type Rect = (x: number, y: number, w: number, h: number, col: RGBA) => void;

function paintMech(): Image {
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

  // '=' one-way: a thin floating marble slab: the marble face, the gold inlay, a sliver of night, a gold underline, the
  // violet rim the underglow catches.
  frame(MECH.oneway, (p) => {
    for (let x = 0; x < TS; x++) {
      for (let d = 0; d < 3; d++) p(x, d, marble(x, d === 2 ? 3 : d));
      p(x, 3, hash(40, x) < 0.2 ? G2 : G1);
      p(x, 4, INK);
      p(x, 5, (x & 7) === 3 ? DOT : DEEP);
      p(x, 6, G0);
      p(x, 7, VIO);
    }
  });

  // '^' spikes: three violet crystal shards, void-fire at the tips (hazards glow at their tips); painted up, turned.
  const shard: (RGBA | null)[][] = [...Array(TS)].map(() => Array<RGBA | null>(TS).fill(null));
  for (const [lx, w, h] of [[0, 5, 9], [5, 6, 14], [11, 5, 8]] as const)
    for (let k = 0; k < h; k++) {
      const y = TS - 1 - k;
      const half = Math.max(0, Math.round(((w - 1) / 2) * (1 - k / h)));
      const cx = lx + Math.floor(w / 2);
      for (let x = cx - half; x <= cx + half; x++)
        shard[y]![x] = k >= h - 2 ? (k === h - 1 ? F2 : F1) : x < cx ? DOT : x === cx ? LILAC : VIO;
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

  // '-' a cracked marble ledge; the shake frame opens the cracks and drops a chip of marble.
  const ledge = (shake: boolean) => (p: Plot, r: Rect): void => {
    for (let x = 0; x < TS; x++) for (let d = 0; d < 3; d++) p(x, d, marble(x, d === 2 ? 3 : d));
    r(0, 3, TS, 1, G0);
    r(0, 4, TS, 3, DEEP);
    r(0, 7, TS, 1, VIO);
    for (const [x0, y0] of [[4, 0], [10, 1], [13, 0]] as const)
      for (let k = 0; k < 6; k++) p(x0 + ((k * 3 + x0) % 2), y0 + k, shake ? INK : B0);
    if (shake) {
      p(7, 0, undefined);
      p(4, 0, INK);
      p(11, 8, B1);
      p(12, 9, B0);
    }
  };
  frame(MECH.crumble, ledge(false));
  frame(MECH.crumbleShake, ledge(true));

  // '~' the void-fire sea: an opaque deep body (stacks with no seam), a burning surface of violet tongues on top.
  frame(MECH.liquid, (p, r) => {
    r(0, 0, TS, TS, LINE);
    for (let x = 0; x < TS; x++) {
      const t = hash(50, x);
      p(x, 0, t < 0.35 ? F2 : t < 0.7 ? F1 : VIO);
      if (hash(51, x) < 0.6) p(x, 1, t < 0.5 ? F1 : VIO);
      if (hash(52, x) < 0.35) p(x, 2, F0);
    }
    for (let y = 5; y < TS; y += 4) for (let x = (y * 5) % 7; x < TS; x += 6) p(x, y, F0);
    p(4, 9, VIO);
    p(12, 13, VIO);
  });

  // '|' a gold chain: alternating links lit on one side.
  frame(MECH.vine, (p) => {
    for (let y = 0; y < TS; y++) {
      if (Math.floor(y / 4) % 2 === 0) {
        p(6, y, G0);
        p(9, y, G0);
        if (y % 4 === 0 || y % 4 === 3) {
          p(7, y, G1);
          p(8, y, G0);
        } else p(6, y, G1);
      } else {
        p(7, y, G1);
        p(8, y, G0);
      }
    }
  });

  // 'H' a gilt ladder: two gold rails, two rungs.
  frame(MECH.ladder, (_p, r) => {
    for (const x of [2, 12]) {
      r(x, 0, 2, TS, G0);
      r(x, 0, 1, TS, G1);
    }
    for (const y of [3, 11]) {
      r(4, y, 8, 2, G0);
      r(4, y, 8, 1, G1);
    }
  });

  // '*' bounce: a gilt drum on a dark stand.
  frame(MECH.bounce, (_p, r) => {
    r(6, 11, 4, 5, LINE);
    r(2, 8, 12, 3, G0);
    r(2, 8, 12, 1, G2);
    r(1, 10, 14, 1, INK);
  });

  // '&' updraft: rising streaks of void-fire and motes, sparse enough for the void to show through.
  frame(MECH.updraft, (p) => {
    for (const [x, y0, len] of [[1, 2, 4], [4, 10, 5], [7, 5, 3], [10, 13, 4], [13, 7, 5]] as const)
      for (let k = 0; k < len; k++) p(x, (y0 + k) % TS, k === 0 ? F2 : k < len - 1 ? F1 : F0);
    for (const [x, y] of [[3, 6], [9, 1], [12, 12], [6, 15]] as const) p(x, y, LILAC);
  });

  // '+' light-bridge: a dotted gold ghost when off; a lit gilt plank when on.
  frame(MECH.bridgeOff, (p) => {
    for (let x = 1; x < TS; x += 4) p(x, 1, G0);
  });
  frame(MECH.bridgeLit, (p, r) => {
    r(0, 0, TS, 1, G2);
    r(0, 1, TS, 1, G1);
    r(0, 2, TS, 1, G0);
    for (let x = 1; x < TS; x += 3) p(x, 3, VIO);
  });

  // '!' gate: gold bars with a dark band; open, the teeth in the lintel.
  frame(MECH.gateClosed, (p, r) => {
    for (const x of [1, 6, 11]) {
      r(x, 0, 4, TS, G0);
      r(x, 0, 1, TS, G1);
      r(x + 3, 0, 1, TS, INK);
      p(x + 1, TS - 1, G1);
    }
    r(0, 6, TS, 2, DEEP);
    r(0, 6, TS, 1, LINE);
  });
  frame(MECH.gateOpen, (_p, r) => {
    for (const x of [1, 6, 11]) {
      r(x, 0, 4, 2, G0);
      r(x + 1, 2, 2, 1, G1);
    }
  });

  // The backwall (the corner nooks): ink with a faint lattice and sparse stars, 64×32 seamless, cut in 8.
  const MW = 64;
  const MH = 32;
  const macro: RGBA[] = [];
  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++) {
      let col = INK;
      if (((x + y) & 15) === 0 || ((x - y + 64) & 15) === 0) col = DEEP;
      const s = hash(60, x, y);
      if (s < 0.012) col = DOT;
      else if (s < 0.015) col = LILAC;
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
  const json = { frames: out, meta: { app: 'spade art:build (void tiles)', image: `${id}.png`, format: 'RGBA8888', size: { w: img.w, h: img.h }, scale: '1' } };
  const file = join(outDir, `${id}.png`);
  img.save(file);
  writeFileSync(join(outDir, `${id}.json`), `${JSON.stringify(json, null, 1)}\n`);
  return `${file} (${Object.keys(frames).length} frames, ${img.w}×${img.h})`;
}

/** Paints `void-tiles` and `void-mech` into `outDir`; returns the files written. */
export function paintVoidTerrain(outDir: string): string[] {
  const tiles = new Image(8 * TS, 6 * TS);
  BLOB_MASKS.forEach((m, i) => paintBlob(tiles, (i % 8) * TS, Math.floor(i / 8) * TS, m));
  const done = [save(outDir, 'void-tiles', tiles, Object.fromEntries(BLOB_MASKS.map((_, i) => [`blob/${i}`, [(i % 8) * TS, Math.floor(i / 8) * TS, TS, TS] as const])))];
  const names: [string, number][] = Object.entries(MECH);
  for (let k = 1; k < 8; k++) names.push([`backwall${k}`, MECH.backwall + k]);
  done.push(save(outDir, 'void-mech', paintMech(), Object.fromEntries(names.map(([n, i]) => [n, [(i % 8) * TS, Math.floor(i / 8) * TS, TS, TS] as const]))));
  return done;
}
