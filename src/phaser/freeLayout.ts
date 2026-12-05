/**
 * Free-layout level art (P2-T16.3, DESIGN_BIBLE §5): the 2-tile bound drawn as the biome's deep bedrock (never the
 * card's gilt), and the index gate: the exit doorway as a standing stone monument, posts and a lintel inside its 3×4
 * cells and a plaque above carrying the card's corner index (rank over suit). Placeholder art the suit streams may
 * reskin; drawn at whole pixels, never scaled or rotated.
 */
import type Phaser from 'phaser';
import type { BuiltLevel } from '../sim/level/build.ts';
import { FRAME } from '../sim/level/build.ts';
import { T } from '../sim/platformer/tilemap.ts';
import type { TilePalette } from './placeholderArt.ts';

const TS = 16;

/** Camera margin for a free level (px): the view may show at most 1 tile of the 2-tile bound. */
export const FREE_PAST = -(FRAME - 1) * TS;

const num = (hex: string): number => parseInt(hex.replace('#', ''), 16);

/** The bound texture (rebuilt each level): dark rock, deeper toward the outside, a lip where it meets the air. */
export function makeBound(scene: Phaser.Scene, level: BuiltLevel, pal: TilePalette): string {
  const key = 'ph-bound';
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const { w: W, h: H, map } = level;
  const tex = scene.textures.createCanvas(key, W * TS, H * TS);
  const g = tex?.getContext();
  if (!tex || !g) return key;
  const deep = num(pal.rock[0] ?? '#1c1a22');
  const mid = num(pal.rock[1] ?? pal.rock[0] ?? '#2c2a34');
  const lip = num(pal.rock[2] ?? pal.rock[1] ?? '#46434f');
  const img = g.createImageData(W * TS, H * TS);
  const put = (x: number, y: number, c: number, a = 255): void => {
    const i = (y * W * TS + x) * 4;
    img.data[i] = (c >> 16) & 255;
    img.data[i + 1] = (c >> 8) & 255;
    img.data[i + 2] = c & 255;
    img.data[i + 3] = a;
  };
  const air = (x: number, y: number): boolean => {
    const t = map.get(x, y);
    return t !== T.Frame && t !== T.Solid && t !== T.Breakable;
  };
  for (let ty = 0; ty < H; ty++)
    for (let tx = 0; tx < W; tx++) {
      if (map.get(tx, ty) !== T.Frame) continue;
      const outer = tx === 0 || ty === 0 || tx === W - 1 || ty === H - 1;
      for (let py = 0; py < TS; py++)
        for (let px = 0; px < TS; px++) {
          const x = tx * TS + px;
          const y = ty * TS + py;
          // A sparse ordered speckle of the mid rock on the inner tile; the outer tile fades toward black.
          const speck = !outer && ((x * 7 + y * 13) % 23 === 0 || (x * 3 + y * 5) % 31 === 0);
          put(x, y, speck ? mid : deep, outer && (x + y) % 2 === 0 ? 200 : 255);
        }
      // A 2 px lip on any side that faces open air (the rock's edge reads like the terrain's).
      if (air(tx, ty - 1)) for (let px = 0; px < TS; px++) put(tx * TS + px, ty * TS, lip), put(tx * TS + px, ty * TS + 1, mid);
      if (air(tx, ty + 1)) for (let px = 0; px < TS; px++) put(tx * TS + px, ty * TS + TS - 1, mid);
      if (air(tx - 1, ty)) for (let py = 0; py < TS; py++) put(tx * TS, ty * TS + py, mid);
      if (air(tx + 1, ty)) for (let py = 0; py < TS; py++) put(tx * TS + TS - 1, ty * TS + py, mid);
    }
  g.putImageData(img, 0, 0);
  tex.refresh();
  return key;
}

/** 3×5 rank glyphs and 5×5 suit pips for the gate's plaque. */
const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'], '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'], J: ['001', '001', '001', '101', '111'], Q: ['010', '101', '101', '110', '011'],
  K: ['101', '110', '100', '110', '101'], A: ['010', '101', '111', '101', '101'],
};
const PIPS: Readonly<Record<string, readonly string[]>> = {
  C: ['01110', '01110', '11111', '11111', '00100'], S: ['00100', '01110', '11111', '11111', '00100'],
  D: ['00100', '01110', '11111', '01110', '00100'], H: ['01010', '11111', '11111', '01110', '00100'],
};

/** The index gate around `level.exit` (depth 44: under the exit's bars and glow at 45). */
export function drawIndexGate(scene: Phaser.Scene, level: BuiltLevel, pal: TilePalette): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(44);
  const e = level.exit;
  const x0 = e.x * TS;
  const y0 = e.y * TS;
  const w = e.w * TS;
  const h = e.h * TS;
  const stone = num(pal.rock[1] ?? '#46434f');
  const lit = num(pal.rock[2] ?? pal.rock[1] ?? '#6b6775');
  const dark = num(pal.rock[0] ?? '#1c1a22');
  // Posts and lintel inside the doorway's outer 4 px (the exit view fills the inside).
  g.fillStyle(stone, 1).fillRect(x0, y0, 4, h).fillRect(x0 + w - 4, y0, 4, h).fillRect(x0, y0, w, 4);
  g.fillStyle(lit, 1).fillRect(x0, y0, 1, h).fillRect(x0 + w - 4, y0, 1, h).fillRect(x0, y0, w, 1);
  g.fillStyle(dark, 1).fillRect(x0 + 3, y0 + 4, 1, h - 4).fillRect(x0 + w - 1, y0, 1, h);
  // Bases.
  g.fillStyle(stone, 1).fillRect(x0 - 2, y0 + h - 3, 7, 3).fillRect(x0 + w - 5, y0 + h - 3, 7, 3);
  // The plaque: the card's corner index, rank over suit, in gilt.
  const rank = level.card.rank === null ? '' : String(level.card.rank);
  const pip = level.card.suit ? PIPS[level.card.suit] : undefined;
  const rw = rank.length * 4 - 1;
  const pw = Math.max(rw, pip ? 5 : 0) + 6;
  const ph = 5 + (pip ? 7 : 0) + 6;
  const px = x0 + Math.round((w - pw) / 2);
  const py = y0 - ph;
  g.fillStyle(dark, 1).fillRect(px - 1, py - 1, pw + 2, ph + 1);
  g.fillStyle(stone, 1).fillRect(px, py, pw, ph);
  g.fillStyle(lit, 1).fillRect(px, py, pw, 1);
  const ink = (rows: readonly string[], ox: number, oy: number): void => {
    rows.forEach((r, yy) => [...r].forEach((b, xx) => b === '1' && g.fillRect(ox + xx, oy + yy, 1, 1)));
  };
  g.fillStyle(0xc9a352, 1);
  [...rank].forEach((ch, i) => ink(GLYPHS[ch] ?? [], px + Math.round((pw - rw) / 2) + i * 4, py + 3));
  if (pip) ink(pip, px + Math.round((pw - 5) / 2), py + 10);
  return g;
}
