/**
 * BAZAAR's kit painter (P3-BZ-T01): `npx tsx assets/bazaar/build.ts`. `art:build` paints one `kit.ts` per pack with
 * the rock painter; the tent needs three canvases and a wooden stage, so this script paints them itself (Request #2)
 * into `assets/bazaar/atlas/`, in the framework's formats (47-blob 8×6 tileset `bazaar-<v>-tiles`, mechanics +
 * backwall sheet `bazaar-<v>-mech` in the `MECH` layout). Deterministic. Colours: `SHOP` + `UNIVERSAL` ink only.
 *
 * - **Terrain:** an exposed top is a plank deck (the `wood` ramp) with a trim lip (gilt; silver for the Black Joker)
 *   and a scalloped, fringed valance; under it the pleated stage skirt in the canvas (T01b: no brick masses); a lit
 *   left edge, a gold hem on undersides. Square blocks: a stage, not a cave.
 * - **Backwall:** the harlequin canvas: tall diamonds (16×32) in two dark canvas steps over a 64×32 repeat (the
 *   view picks backwall frames by `x % 4`, `y % 2`), ink seams and a trim stitch where four diamonds meet.
 * - **Mechanics:** a plank one-way, a candy-striped rope, a drum-skin bounce pad; the rest plain (the tent has none).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { SHOP, UNIVERSAL } from '../../src/content/palettes.ts';
import { BLOB_MASKS, E, N, NE, NW, S, SE, SW, W } from '../../src/sim/level/blob.ts';
import { MECH } from '../../src/phaser/placeholderArt.ts';
import { hexRgba, type RGBA } from '../../tools/art/grid.ts';
import { Image } from '../../tools/art/image.ts';

const TS = 16;
const OUT = join('assets', 'bazaar', 'atlas');
const r = SHOP.ramps;
const wood = r['wood']!.map(hexRgba);
const ink = hexRgba(UNIVERSAL.ramps['ink']![0]!);

type Variant = 'red' | 'black' | 'loki';
const CANVAS: Readonly<Record<Variant, { a: string; b: string; seam: string; stripe: string }>> = {
  red: { a: r['redCanvas']![0]!, b: r['redCanvas']![1]!, seam: UNIVERSAL.ramps['ink']![0]!, stripe: r['redCanvas']![3]! },
  black: { a: r['blackCanvas']![1]!, b: r['blackCanvas']![2]!, seam: r['blackCanvas']![0]!, stripe: r['blackCanvas']![4]! },
  loki: { a: r['lokiCanvas']![0]!, b: r['lokiCanvas']![1]!, seam: UNIVERSAL.ramps['ink']![0]!, stripe: r['lokiCanvas']![3]! },
};
/** The stage skirt's cloth: shadow, base, fold, highlight, the valance's lit top (one step above the backwall). */
const CLOTH: Readonly<Record<Variant, readonly string[]>> = {
  red: r['redCanvas']!.slice(0, 5),
  black: r['blackCanvas']!.slice(1, 5).concat(r['silverTrim']![0]!),
  loki: r['lokiCanvas']!.slice(0, 5),
};
const TRIM: Readonly<Record<Variant, readonly string[]>> = { red: r['trim']!, black: r['silverTrim']!, loki: r['trim']! };

/** A 0–1 hash (stable art noise). */
function hash(...n: number[]): number {
  let v = 0x9e3779b9;
  for (const k of n) {
    v ^= k | 0;
    v = Math.imul(v, 0x85ebca6b);
    v ^= v >>> 13;
  }
  v = Math.imul(v ^ (v >>> 16), 0xc2b2ae35);
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
}

function save(id: string, img: Image, frames: Record<string, [number, number, number, number]>): void {
  mkdirSync(OUT, { recursive: true });
  const out: Record<string, object> = {};
  for (const [name, [x, y, w, h]] of Object.entries(frames))
    out[name] = { frame: { x, y, w, h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w, h }, sourceSize: { w, h } };
  const json = { frames: out, meta: { app: 'spade bazaar build', image: `${id}.png`, format: 'RGBA8888', size: { w: img.w, h: img.h }, scale: '1' } };
  img.save(join(OUT, `${id}.png`));
  writeFileSync(join(OUT, `${id}.json`), `${JSON.stringify(json, null, 1)}\n`);
  console.log(`bazaar build: ${join(OUT, id)}.png (${Object.keys(frames).length} frames, ${img.w}×${img.h})`);
}

/** Plank body colour at (x, y) inside a block (16 px periodic). */
function plank(x: number, y: number): RGBA {
  const row = y >> 2;
  if ((y & 3) === 3) return wood[0]!;
  const joint = (row * 7 + 5) & 15;
  if (x === joint) return wood[0]!;
  if ((y & 3) === 0 && hash(row, x >> 1, 3) < 0.35) return wood[2]!;
  return wood[1]!;
}

/** The stage skirt's pleats at (x, y) (8-px folds in the canvas's middle steps): what fills a block under its deck. */
function pleat(x: number, y: number, c: readonly RGBA[]): RGBA {
  void y;
  return [c[0], c[1], c[2], c[2], c[3], c[2], c[1], c[1]][x & 7]!;
}

/**
 * One 47-blob frame (T01b: no more brick masses). An exposed top is a stage deck: a trim lip, planks, then a scalloped
 * valance with a gold fringe hanging over the skirt. Everything under a deck is the pleated stage skirt in the
 * variant's canvas (vertical folds, so it never reads as the diamond backwall); a lit left edge, an ink right edge,
 * a gold hem and ink on an exposed underside.
 */
function paintBlock(img: Image, ox: number, oy: number, m: number, trim: readonly RGBA[], cloth: readonly RGBA[]): void {
  const open = (bit: number): boolean => !(m & bit);
  for (let y = 0; y < TS; y++)
    for (let x = 0; x < TS; x++) {
      let c = pleat(x, y, cloth);
      if (open(N)) {
        // The deck (rows 0–7) and its valance: one scallop per tile, a fringe pixel at its lowest point.
        const s = 10 + Math.round(4 * Math.sin(((x + 0.5) / TS) * Math.PI));
        if (y === 0) c = trim[1]!;
        else if (y === 1) c = trim[0]!;
        else if (y < 7) c = plank(x, y + 1);
        else if (y === 7) c = ink;
        else if (y < s) c = y === s - 1 ? trim[1]! : y === 8 ? cloth[4]! : cloth[3]!;
        else if (y === s && (x === 7 || x === 8)) c = trim[0]!;
      }
      if (open(W) && x === 0) c = ink;
      else if (open(W) && x === 1) c = open(N) && y < 7 ? wood[2]! : cloth[3]!;
      if (open(E) && x === TS - 1) c = ink;
      else if (open(E) && x === TS - 2) c = cloth[0]!;
      if (open(S) && y === TS - 1) c = ink;
      else if (open(S) && y === TS - 2) c = trim[0]!;
      // Inner corners: a notch of the edge where only the diagonal is open.
      if (!open(N) && !open(W) && open(NW) && x === 0 && y === 0) c = trim[0]!;
      if (!open(N) && !open(E) && open(NE) && x === TS - 1 && y === 0) c = trim[0]!;
      if (!open(S) && !open(W) && open(SW) && x === 0 && y === TS - 1) c = ink;
      if (!open(S) && !open(E) && open(SE) && x === TS - 1 && y === TS - 1) c = ink;
      img.px(ox + x, oy + y, c);
    }
}

function tileset(v: Variant): void {
  const trim = TRIM[v].map(hexRgba);
  const cloth = CLOTH[v].map(hexRgba);
  const img = new Image(8 * TS, 6 * TS);
  BLOB_MASKS.forEach((m, i) => paintBlock(img, (i % 8) * TS, Math.floor(i / 8) * TS, m, trim, cloth));
  save(`bazaar-${v}-tiles`, img, Object.fromEntries(BLOB_MASKS.map((_, i) => [`blob/${i}`, [(i % 8) * TS, Math.floor(i / 8) * TS, TS, TS]])));
}

/** The harlequin canvas at (px, py) of its 64×32 repeat. */
function harlequin(px: number, py: number, v: Variant): RGBA {
  const c = CANVAS[v];
  let best = Infinity;
  let col = c.a;
  // Diamond centres: A row at y 16 (x 8, 24, 40, 56), B rows at y 0 and 32 (x 0, 16, 32, 48, 64).
  const centres: [number, number, string][] = [];
  for (let i = 0; i < 4; i++) centres.push([8 + 16 * i, 16, i % 2 ? c.a : c.b]);
  for (let i = 0; i <= 4; i++) for (const y of [0, 32]) centres.push([16 * i, y, i % 2 ? c.b : c.a]);
  for (const [cx, cy, k] of centres) {
    const d = Math.abs(px + 0.5 - cx) / 8 + Math.abs(py + 0.5 - cy) / 16;
    if (d < best) {
      best = d;
      col = k;
    }
  }
  if (best > 0.93) col = c.seam;
  // A stitch where four diamonds meet.
  if ((px % 16 === 8 && py === 0) || (px % 16 === 0 && py === 16)) col = TRIM[v][0]!;
  return hexRgba(col);
}

function mech(v: Variant): void {
  const trim = TRIM[v].map(hexRgba);
  const stripe = hexRgba(CANVAS[v].stripe);
  const img = new Image(8 * TS, 3 * TS);
  const at = (i: number): [number, number] => [(i % 8) * TS, Math.floor(i / 8) * TS];
  const rect = (i: number, x: number, y: number, w: number, h: number, c: RGBA): void => {
    const [ox, oy] = at(i);
    img.rect(ox + x, oy + y, w, h, c);
  };
  // One-way: a plank with its trim lip and two brackets.
  const oneway = (i: number): void => {
    rect(i, 0, 0, TS, 1, trim[1]!);
    rect(i, 0, 1, TS, 4, wood[1]!);
    rect(i, 0, 5, TS, 1, ink);
    rect(i, 0, 2, TS, 1, wood[2]!);
    for (const x of [3, 12]) rect(i, x, 6, 2, 3, wood[0]!);
  };
  oneway(MECH.oneway);
  // Spikes (unused in the tent): plain brass points.
  for (const k of [MECH.spikeUp, MECH.spikeDown, MECH.spikeLeft, MECH.spikeRight]) for (let s = 0; s < 4; s++) rect(k, s * 4 + 1, 8, 2, 8, trim[0]!);
  // Crumble: a cracked plank.
  for (const k of [MECH.crumble, MECH.crumbleShake]) {
    oneway(k);
    rect(k, k === MECH.crumble ? 7 : 6, 1, 1, 4, ink);
  }
  rect(MECH.liquid, 0, 4, TS, 12, wood[0]!);
  // A candy-striped rope (climbable).
  for (let y = 0; y < TS; y++) {
    rect(MECH.vine, 6, y, 1, 1, ink);
    rect(MECH.vine, 7, y, 3, 1, ((y >> 1) & 1) ? stripe : trim[1]!);
    rect(MECH.vine, 10, y, 1, 1, ink);
  }
  // A drum-skin bounce pad: parchment skin, a trim rim, a striped drum.
  rect(MECH.bounce, 1, 6, 14, 2, hexRgba(r['inkParch']![1]!));
  rect(MECH.bounce, 0, 8, TS, 1, trim[1]!);
  for (let x = 0; x < TS; x++) rect(MECH.bounce, x, 9, 1, 7, (x >> 2) & 1 ? stripe : wood[1]!);
  rect(MECH.updraft, 7, 0, 2, TS, wood[2]!);
  rect(MECH.bridgeOff, 0, 0, TS, 3, wood[0]!);
  rect(MECH.bridgeLit, 0, 0, TS, 3, trim[1]!);
  for (const k of [MECH.gateClosed, MECH.gateOpen]) for (let x = 1; x < TS; x += 4) rect(k, x, k === MECH.gateOpen ? 12 : 0, 2, k === MECH.gateOpen ? 4 : TS, trim[0]!);
  // The harlequin backwall: 8 frames, one 64×32 repeat.
  for (let k = 0; k < 8; k++) {
    const [ox, oy] = at(MECH.backwall + k);
    for (let y = 0; y < TS; y++)
      for (let x = 0; x < TS; x++) img.px(ox + x, oy + y, harlequin((k % 4) * TS + x, (k >> 2) * TS + y, v));
  }
  const names: [string, number][] = Object.entries(MECH);
  for (let k = 1; k < 8; k++) names.push([`backwall${k}`, MECH.backwall + k]);
  save(`bazaar-${v}-mech`, img, Object.fromEntries(names.map(([n, i]) => [n, [...at(i), TS, TS] as [number, number, number, number]])));
}

for (const v of ['red', 'black', 'loki'] as const) {
  tileset(v);
  mech(v);
}
