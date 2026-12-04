/**
 * `npm run palette:sheet`: draws every palette in src/content/palettes.ts into docs/art/palettes.png
 * (DESIGN_BIBLE §12; ARCHITECTURE §8). Labelled with a tiny built-in 3×5 pixel font, scaled ×3. Open it and look.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { PNG } from 'pngjs';
import { ALL_PALETTES, type Palette } from '../src/content/palettes.ts';

const OUT = 'docs/art/palettes.png';
const SCALE = 3;
const SW = 14; // swatch size
const GAP = 2;
const LABEL_W = 58;
const COL_W = LABEL_W + 6 * (SW + GAP) + 10;
const INK = '#0d0a10';
const PARCH = '#ecdfc2';
const SUB = '#b7a888';
const GILT = '#c9a352';

// 3×5 glyphs, rows top→bottom, 3 bits each (MSB = left column).
const FONT: Record<string, number[]> = {
  A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [3, 4, 4, 4, 3], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7],
  F: [7, 4, 6, 4, 4], G: [3, 4, 5, 5, 3], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 2],
  K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7], M: [5, 7, 7, 5, 5], N: [6, 5, 5, 5, 5], O: [2, 5, 5, 5, 2],
  P: [6, 5, 6, 4, 4], Q: [2, 5, 5, 6, 3], R: [6, 5, 6, 5, 5], S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2],
  U: [5, 5, 5, 5, 7], V: [5, 5, 5, 5, 2], W: [5, 5, 7, 7, 5], X: [5, 5, 2, 5, 5], Y: [5, 5, 2, 2, 2],
  Z: [7, 1, 2, 4, 7], '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '2': [6, 1, 2, 4, 7], '3': [6, 1, 2, 1, 6],
  '4': [5, 5, 7, 1, 1], '5': [7, 4, 6, 1, 6], '6': [3, 4, 7, 5, 7], '7': [7, 1, 2, 2, 2], '8': [7, 5, 7, 5, 7],
  '9': [7, 5, 7, 1, 6], '.': [0, 0, 0, 0, 2], "'": [2, 2, 0, 0, 0], '-': [0, 0, 7, 0, 0], ' ': [0, 0, 0, 0, 0],
  '/': [1, 1, 2, 4, 4],
  '♣': [2, 2, 7, 2, 7], '♠': [2, 7, 7, 2, 7], '♦': [2, 7, 7, 7, 2], '♥': [5, 7, 7, 2, 0],
};

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

interface Canvas { w: number; h: number; px: Uint8Array }

function rect(cv: Canvas, x: number, y: number, w: number, h: number, color: string): void {
  // Whole pixels only: a fractional y would index the wrong row (half a row = half the image width sideways).
  x = Math.floor(x);
  y = Math.floor(y);
  const [r, g, b] = hex(color);
  for (let yy = Math.max(0, y); yy < Math.min(cv.h, y + h); yy++) {
    for (let xx = Math.max(0, x); xx < Math.min(cv.w, x + w); xx++) {
      const i = (yy * cv.w + xx) * 3;
      cv.px[i] = r;
      cv.px[i + 1] = g;
      cv.px[i + 2] = b;
    }
  }
}

function text(cv: Canvas, x: number, y: number, s: string, color: string): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] ?? FONT[' ']!;
    g.forEach((row, ry) => {
      for (let bit = 0; bit < 3; bit++) if (row & (4 >> bit)) rect(cv, cx + bit, y + ry, 1, 1, color);
    });
    cx += 4;
  }
}

function paletteHeight(p: Palette): number {
  const rows = Object.keys(p.ramps).length + (p.fog || p.lights ? 1 : 0);
  return 10 + rows * (SW + GAP) + 8;
}

function drawPalette(cv: Canvas, x: number, y: number, p: Palette): void {
  text(cv, x, y, p.name, GILT);
  if (p.darkness !== undefined) text(cv, x + COL_W - 52, y, `dark ${p.darkness.toFixed(2)}`, SUB);
  let ry = y + 10;
  const row = (label: string, colors: readonly string[]): void => {
    text(cv, x, ry + (SW - 5) / 2, label, PARCH);
    colors.forEach((c, i) => {
      const sx = x + LABEL_W + i * (SW + GAP);
      rect(cv, sx - 1, ry - 1, SW + 2, SW + 2, '#2b2834');
      rect(cv, sx, ry, SW, SW, c);
    });
    ry += SW + GAP;
  };
  for (const [name, colors] of Object.entries(p.ramps)) row(name, colors);
  const extra = [...(p.fog ? [p.fog] : []), ...(p.lights ?? [])];
  if (extra.length) row(p.fog ? 'fog lights' : 'lights', extra);
}

// Two columns, balanced by height.
const cols: Palette[][] = [[], []];
const heights = [0, 0];
for (const p of ALL_PALETTES) {
  const c = heights[0]! <= heights[1]! ? 0 : 1;
  cols[c]!.push(p);
  heights[c]! += paletteHeight(p);
}
const W = 8 + 2 * COL_W;
const H = 18 + Math.max(...heights) + 4;
const cv: Canvas = { w: W, h: H, px: new Uint8Array(W * H * 3) };
rect(cv, 0, 0, W, H, INK);
text(cv, 6, 5, 'SPADE V2 PALETTES - SRC/CONTENT/PALETTES.TS', PARCH);
cols.forEach((list, c) => {
  let y = 18;
  for (const p of list) {
    drawPalette(cv, 6 + c * COL_W, y, p);
    y += paletteHeight(p);
  }
});

const png = new PNG({ width: W * SCALE, height: H * SCALE });
for (let y = 0; y < H * SCALE; y++) {
  for (let x = 0; x < W * SCALE; x++) {
    const s = ((Math.floor(y / SCALE) * W) + Math.floor(x / SCALE)) * 3;
    const d = (y * W * SCALE + x) * 4;
    png.data[d] = cv.px[s]!;
    png.data[d + 1] = cv.px[s + 1]!;
    png.data[d + 2] = cv.px[s + 2]!;
    png.data[d + 3] = 255;
  }
}
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, PNG.sync.write(png));
console.log(`palette:sheet → ${OUT} (${W * SCALE}×${H * SCALE})`);
