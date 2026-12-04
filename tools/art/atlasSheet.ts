/**
 * `art:sheet` for generated kit atlases (no grid): `assets/<pack>/atlas/<id>.png`. A 47-blob tileset (frames
 * `blob/<i>`) gets its frames at ×S with indices, then a sample cave at ×2 built with the real blob mapping, the
 * backwall from `--mech <sheet>` behind every air cell and under edge tiles (as LevelScene draws it). Any other atlas
 * is drawn whole (×S when it fits in 2048 px, else ×1) on grey and on the backwall. Open it (hard rule 4).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { blobIndex, neighbourMask } from '../../src/sim/level/blob.ts';
import { backwallFrame } from '../../src/phaser/placeholderArt.ts';
import { ASSETS, hexRgba, type RGBA } from './grid.ts';
import { Image } from './image.ts';

const TS = 16;
const INK = hexRgba('#0d0a10');
const LABEL = hexRgba('#f0d38a');
const GREY = hexRgba('#7f7f86');

/** A small cave that exercises every edge case: overhangs, a pillar, single tiles, inner corners, a pit. */
const SAMPLE = [
  '##############################',
  '##############################',
  '###.......####.........#######',
  '##.........##...........######',
  '##.....................#######',
  '#..........................###',
  '#.....###.........####......##',
  '#....#####.......######......#',
  '#.....###....................#',
  '#..............#.......#.....#',
  '#.............###......#.....#',
  '##....#.......###......#....##',
  '###..###.....#####....###..###',
  '########...###################',
  '########...###################',
  '##############################',
];

interface Atlas {
  readonly png: PNG;
  readonly frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
}

function find(id: string): Atlas | null {
  for (const pack of readdirSync(ASSETS)) {
    const png = join(ASSETS, pack, 'atlas', `${id}.png`);
    const json = join(ASSETS, pack, 'atlas', `${id}.json`);
    if (existsSync(png) && existsSync(json))
      return { png: PNG.sync.read(readFileSync(png)), frames: (JSON.parse(readFileSync(json, 'utf8')) as { frames: Atlas['frames'] }).frames };
  }
  return null;
}

/** Copies a w×h region of `a` into `img` at (x, y), scale s. */
function blitRegion(img: Image, a: PNG, sx: number, sy: number, w: number, h: number, x: number, y: number, s: number): void {
  for (let yy = 0; yy < h; yy++)
    for (let xx = 0; xx < w; xx++) {
      const i = ((sy + yy) * a.width + sx + xx) * 4;
      if (a.data[i + 3]! < 128) continue;
      img.rect(x + xx * s, y + yy * s, s, s, [a.data[i]!, a.data[i + 1]!, a.data[i + 2]!, 255]);
    }
}

export function atlasSheet(id: string, S: number, dark: RGBA, mechId?: string): boolean {
  const a = find(id);
  if (!a) return false;
  const PAD = 8;
  let img: Image;
  if (a.frames['blob/0']) {
    const mech = mechId ? find(mechId) : null;
    const gridW = 8 * (TS * S + PAD) + PAD;
    const gridH = 6 * (TS * S + 12) + 20;
    const mapW = SAMPLE[0]!.length;
    const mapH = SAMPLE.length;
    const M = 2;
    const W = Math.max(gridW, mapW * TS * M + 2 * PAD);
    img = new Image(W, gridH + mapH * TS * M + 2 * PAD + 12);
    img.rect(0, 0, img.w, img.h, INK);
    img.text(`${id}  47-blob  ×${S}  then a sample cave ×${M}${mech ? ` with ${mechId}` : ''}`, PAD, 4, LABEL);
    for (let i = 0; i < 47; i++) {
      const f = a.frames[`blob/${i}`]!.frame;
      const x = PAD + (i % 8) * (TS * S + PAD);
      const y = 16 + Math.floor(i / 8) * (TS * S + 12);
      img.rect(x, y, TS * S, TS * S, i % 2 ? GREY : dark);
      blitRegion(img, a.png, f.x, f.y, TS, TS, x, y, S);
      img.text(`${i}`, x, y + TS * S + 2, LABEL);
    }
    const oy = gridH + 12;
    const solid = (x: number, y: number): boolean => SAMPLE[y]?.[x] !== '.';
    img.rect(PAD, oy, mapW * TS * M, mapH * TS * M, dark);
    for (let y = 0; y < mapH; y++)
      for (let x = 0; x < mapW; x++) {
        const s = solid(x, y);
        const edge = s && [[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dy]) => !solid(x + dx!, y + dy!));
        if (mech && (!s || edge)) {
          const bi = backwallFrame(x, y);
          blitRegion(img, mech.png, (bi % 8) * TS, Math.floor(bi / 8) * TS, TS, TS, PAD + x * TS * M, oy + y * TS * M, M);
        }
        if (s) {
          const f = a.frames[`blob/${blobIndex(neighbourMask(x, y, solid))}`]!.frame;
          blitRegion(img, a.png, f.x, f.y, TS, TS, PAD + x * TS * M, oy + y * TS * M, M);
        }
      }
  } else {
    const s = a.png.width * S <= 2048 ? S : 1;
    img = new Image(2 * a.png.width * s + 3 * PAD, a.png.height * s + 24 + 40);
    img.rect(0, 0, img.w, img.h, INK);
    img.text(`${id}  ${a.png.width}×${a.png.height}  ×${s}`, PAD, 4, LABEL);
    [GREY, dark].forEach((bg, k) => {
      const x = PAD + k * (a.png.width * s + PAD);
      img.rect(x, 16, a.png.width * s, a.png.height * s, bg);
      blitRegion(img, a.png, 0, 0, a.png.width, a.png.height, x, 16, s);
    });
    // Frame names under the left panel, one row.
    let tx = PAD;
    for (const [name, { frame: f }] of Object.entries(a.frames)) {
      if (Object.keys(a.frames).length > 1) img.text(`${name}@${f.x / TS},${f.y / TS}`, tx, 16 + a.png.height * s + 4 + ((tx / 400) | 0) * 0, LABEL);
      tx += 4 * (name.length + 8);
      if (tx > img.w - 80) break;
    }
  }
  const out = `artifacts/sheets/${id}.png`;
  img.save(out);
  console.log(`art:sheet: ${out} (${img.w}×${img.h})`);
  return true;
}
