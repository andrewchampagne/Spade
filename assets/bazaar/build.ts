/**
 * BAZAAR's kit painter (P3-BZ-T01; the bright big top, 2026-12-12): `npx tsx assets/bazaar/build.ts`. `art:build`
 * paints one `kit.ts` per pack with the rock painter; the tent needs three canvases and a wooden stage, so this script
 * paints them itself (Request #2) into `assets/bazaar/atlas/`, in the framework's formats (47-blob 8×6 tileset
 * `bazaar-<v>-tiles`, mechanics + backwall sheet `bazaar-<v>-mech` in the `MECH` layout). Deterministic. Colours:
 * `SHOP` only.
 *
 * - **Terrain:** an exposed top is a painted plank deck under a bright gilt lip, with a scalloped valance in the
 *   variant's accent (Red: teal, Black: pink, Loki: violet) hemmed in gold, a cream pom-pom under each scallop; under
 *   it the stage skirt in candy stripes (the canvas and cream, 8 px each, a lit fold and a shaded fold), outlined in
 *   the canvas's darkest step, a gold hem on undersides. The roof is drawn over by the big top's canopy
 *   (`src/content/bazaar/bigtop.view.ts`).
 * - **Backwall:** a plain twilight in the variant's sky with a few stars: what shows before the big top installs
 *   (the dive's first frame); the big top then hides it and paints the carnival sky behind the open tent.
 * - **Mechanics:** a plank one-way, a candy-striped rope, a drum-skin bounce pad; the rest plain (the tent has none).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { SHOP } from '../../src/content/palettes.ts';
import { BLOB_MASKS, E, N, NE, NW, S, SE, SW, W } from '../../src/sim/level/blob.ts';
import { MECH } from '../../src/phaser/placeholderArt.ts';
import { hexRgba, type RGBA } from '../../tools/art/grid.ts';
import { Image } from '../../tools/art/image.ts';

const TS = 16;
const OUT = join('assets', 'bazaar', 'atlas');
const r = SHOP.ramps;
const wood = r['wood']!.map(hexRgba);
const cream = r['cream']!.map(hexRgba);

type Variant = 'red' | 'black' | 'loki';
/** The candy stripes: A (the canvas) and B (cream or white), each lit, body, shade; the outline. */
interface Cloth {
  readonly a: readonly RGBA[];
  readonly b: readonly RGBA[];
  readonly line: RGBA;
}
const CLOTH: Readonly<Record<Variant, Cloth>> = {
  red: { a: [3, 2, 1].map((i) => hexRgba(r['redCanvas']![i]!)), b: [cream[2]!, cream[1]!, cream[0]!], line: hexRgba(r['redCanvas']![0]!) },
  black: {
    a: [3, 2, 1].map((i) => hexRgba(r['blackCanvas']![i]!)),
    b: [hexRgba(r['silverTrim']![2]!), hexRgba(r['silverTrim']![1]!), hexRgba(r['blackCanvas']![4]!)],
    line: hexRgba(r['blackCanvas']![0]!),
  },
  loki: { a: [3, 2, 1].map((i) => hexRgba(r['lokiCanvas']![i]!)), b: [cream[2]!, cream[1]!, cream[0]!], line: hexRgba(r['lokiCanvas']![0]!) },
};
/** The valance's accent: shade, body, light. */
const ACCENT: Readonly<Record<Variant, readonly string[]>> = { red: r['teal']!, black: r['pink']!, loki: r['violet']! };
const TRIM: Readonly<Record<Variant, readonly string[]>> = { red: r['trim']!, black: r['silverTrim']!, loki: r['trim']! };
const SKY: Readonly<Record<Variant, readonly string[]>> = { red: r['redSky']!, black: r['blackSky']!, loki: r['lokiSky']! };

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

/** Plank body colour at (x, y) inside a block (16 px periodic): painted boards, a joint per board, a lit grain. */
function plank(x: number, y: number): RGBA {
  const row = y >> 2;
  if ((y & 3) === 3) return wood[0]!;
  const joint = (row * 7 + 5) & 15;
  if (x === joint) return wood[0]!;
  if ((y & 3) === 0 && hash(row, x >> 1, 3) < 0.45) return wood[2]!;
  return wood[1]!;
}

/** The candy stripes at x: A (x 0–7) and B (x 8–15), each with a lit fold on its left and a shaded fold on its right. */
function stripe(x: number, c: Cloth): RGBA {
  const k = x & 15;
  if (k < 8) return k === 0 ? c.a[0]! : k >= 6 ? c.a[2]! : c.a[1]!;
  return k === 8 ? c.b[0]! : k >= 14 ? c.b[2]! : c.b[1]!;
}

/**
 * One 47-blob frame. An exposed top is a stage deck: a gilt lip, painted planks, then a scalloped valance in the
 * accent with a gold hem and a cream pom-pom under each scallop. Everything under a deck is the candy-striped skirt;
 * an exposed side is outlined in the canvas's darkest step (lit on the left), an exposed underside hemmed in gold.
 */
function paintBlock(img: Image, ox: number, oy: number, m: number, v: Variant): void {
  const c = CLOTH[v];
  const trim = TRIM[v].map(hexRgba);
  const acc = ACCENT[v].map(hexRgba);
  const open = (bit: number): boolean => !(m & bit);
  for (let y = 0; y < TS; y++)
    for (let x = 0; x < TS; x++) {
      let col = stripe(x, c);
      if (open(N)) {
        const s = 10 + Math.round(3 * Math.sin(((x + 0.5) / TS) * Math.PI));
        if (y === 0) col = trim[2]!;
        else if (y === 1) col = trim[1]!;
        else if (y < 7) col = plank(x, y + 1);
        else if (y === 7) col = wood[0]!;
        else if (y < s) col = y === s - 1 ? trim[1]! : y === 8 ? acc[2]! : acc[1]!;
        else if ((x === 7 || x === 8) && y <= s + 1) col = y === s ? cream[2]! : cream[1]!;
      }
      if (open(W) && x === 0) col = c.line;
      else if (open(W) && x === 1 && !(open(N) && y < 8)) col = c.a[0]!;
      if (open(E) && x === TS - 1) col = c.line;
      else if (open(E) && x === TS - 2 && !(open(N) && y < 2)) col = c.b[2]!;
      if (open(S) && y === TS - 1) col = c.line;
      else if (open(S) && y === TS - 2) col = trim[1]!;
      else if (open(S) && y === TS - 3) col = trim[0]!;
      // Inner corners: a notch of the edge where only the diagonal is open.
      if (!open(N) && !open(W) && open(NW) && x === 0 && y === 0) col = trim[1]!;
      if (!open(N) && !open(E) && open(NE) && x === TS - 1 && y === 0) col = trim[1]!;
      if (!open(S) && !open(W) && open(SW) && x === 0 && y === TS - 1) col = c.line;
      if (!open(S) && !open(E) && open(SE) && x === TS - 1 && y === TS - 1) col = c.line;
      img.px(ox + x, oy + y, col);
    }
}

function tileset(v: Variant): void {
  const img = new Image(8 * TS, 6 * TS);
  BLOB_MASKS.forEach((m, i) => paintBlock(img, (i % 8) * TS, Math.floor(i / 8) * TS, m, v));
  save(`bazaar-${v}-tiles`, img, Object.fromEntries(BLOB_MASKS.map((_, i) => [`blob/${i}`, [(i % 8) * TS, Math.floor(i / 8) * TS, TS, TS]])));
}

function mech(v: Variant): void {
  const trim = TRIM[v].map(hexRgba);
  const c = CLOTH[v];
  const party = r['party']!.map(hexRgba);
  const img = new Image(8 * TS, 3 * TS);
  const at = (i: number): [number, number] => [(i % 8) * TS, Math.floor(i / 8) * TS];
  const rect = (i: number, x: number, y: number, w: number, h: number, col: RGBA): void => {
    const [ox, oy] = at(i);
    img.rect(ox + x, oy + y, w, h, col);
  };
  // One-way: a painted plank with its gilt lip and two brackets.
  const oneway = (i: number): void => {
    rect(i, 0, 0, TS, 1, trim[2]!);
    rect(i, 0, 1, TS, 4, wood[1]!);
    rect(i, 0, 5, TS, 1, c.line);
    rect(i, 0, 2, TS, 1, wood[2]!);
    for (const x of [3, 12]) rect(i, x, 6, 2, 3, wood[0]!);
  };
  oneway(MECH.oneway);
  // Spikes (unused in the tent): plain brass points.
  for (const k of [MECH.spikeUp, MECH.spikeDown, MECH.spikeLeft, MECH.spikeRight]) for (let s = 0; s < 4; s++) rect(k, s * 4 + 1, 8, 2, 8, trim[0]!);
  // Crumble: a cracked plank.
  for (const k of [MECH.crumble, MECH.crumbleShake]) {
    oneway(k);
    rect(k, k === MECH.crumble ? 7 : 6, 1, 1, 4, c.line);
  }
  rect(MECH.liquid, 0, 4, TS, 12, wood[0]!);
  // A candy-striped rope (climbable).
  for (let y = 0; y < TS; y++) {
    rect(MECH.vine, 6, y, 1, 1, c.line);
    rect(MECH.vine, 7, y, 3, 1, (y >> 1) & 1 ? c.a[1]! : cream[2]!);
    rect(MECH.vine, 10, y, 1, 1, c.line);
  }
  // A drum-skin bounce pad: parchment skin, a gilt rim, a party-striped drum.
  rect(MECH.bounce, 1, 6, 14, 2, cream[2]!);
  rect(MECH.bounce, 0, 8, TS, 1, trim[1]!);
  for (let x = 0; x < TS; x++) rect(MECH.bounce, x, 9, 1, 7, (x >> 2) & 1 ? party[0]! : party[1]!);
  rect(MECH.updraft, 7, 0, 2, TS, wood[2]!);
  rect(MECH.bridgeOff, 0, 0, TS, 3, wood[0]!);
  rect(MECH.bridgeLit, 0, 0, TS, 3, trim[1]!);
  for (const k of [MECH.gateClosed, MECH.gateOpen]) for (let x = 1; x < TS; x += 4) rect(k, x, k === MECH.gateOpen ? 12 : 0, 2, k === MECH.gateOpen ? 4 : TS, trim[0]!);
  // The backwall: 8 frames of a 64×32 twilight repeat (a dithered violet, a few stars), until the big top installs.
  const sky = SKY[v].map(hexRgba);
  for (let k = 0; k < 8; k++) {
    const [ox, oy] = at(MECH.backwall + k);
    for (let y = 0; y < TS; y++)
      for (let x = 0; x < TS; x++) {
        const gx = (k % 4) * TS + x;
        const gy = (k >> 2) * TS + y;
        const star = hash(gx, gy, 41) < 0.012;
        img.px(ox + x, oy + y, star ? sky[6]! : (gx + gy) % 4 === 0 && hash(gx >> 2, gy >> 2, 9) < 0.5 ? sky[4]! : sky[3]!);
      }
  }
  const names: [string, number][] = Object.entries(MECH);
  for (let k = 1; k < 8; k++) names.push([`backwall${k}`, MECH.backwall + k]);
  save(`bazaar-${v}-mech`, img, Object.fromEntries(names.map(([n, i]) => [n, [...at(i), TS, TS] as [number, number, number, number]])));
}

for (const v of ['red', 'black', 'loki'] as const) {
  tileset(v);
  mech(v);
}
