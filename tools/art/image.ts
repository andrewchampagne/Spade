/** A tiny RGBA image for the art tools (pngjs underneath): fill, blit with integer scale, 3×5 pixel labels. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { PNG } from 'pngjs';
import type { RGBA } from './grid.ts';

export class Image {
  readonly png: PNG;
  constructor(readonly w: number, readonly h: number) {
    this.png = new PNG({ width: w, height: h });
  }

  px(x: number, y: number, c: RGBA): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || c[3] === 0) return;
    this.png.data.set(c, (y * this.w + x) * 4);
  }

  rect(x: number, y: number, w: number, h: number, c: RGBA): void {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.px(xx, yy, c);
  }

  /** Copies `src` (w × h RGBA) at (x, y), each pixel as an s×s block; transparent pixels are skipped. */
  blit(src: Uint8Array, w: number, h: number, x: number, y: number, s = 1): void {
    for (let sy = 0; sy < h; sy++)
      for (let sx = 0; sx < w; sx++) {
        const i = (sy * w + sx) * 4;
        if (src[i + 3] === 0) continue;
        const c: RGBA = [src[i]!, src[i + 1]!, src[i + 2]!, 255];
        this.rect(x + sx * s, y + sy * s, s, s, c);
      }
  }

  /** Text in the 3×5 font at scale s (lower case is drawn as upper case). Returns the width drawn. */
  text(str: string, x: number, y: number, c: RGBA, s = 1): number {
    let cx = x;
    for (const ch of str.toUpperCase()) {
      const g = FONT[ch] ?? FONT['?']!;
      for (let r = 0; r < 5; r++) for (let col = 0; col < 3; col++) if (g[r]! & (4 >> col)) this.rect(cx + col * s, y + r * s, s, s, c);
      cx += 4 * s;
    }
    return cx - x;
  }

  save(file: string): void {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, PNG.sync.write(this.png));
  }
}

/** 3×5 glyphs, one row per number (bit 2 = left column). */
const FONT: Readonly<Record<string, readonly number[]>> = {
  A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [3, 4, 4, 4, 3], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7], F: [7, 4, 6, 4, 4],
  G: [3, 4, 5, 5, 3], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 2], K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7],
  M: [5, 7, 7, 5, 5], N: [6, 5, 5, 5, 5], O: [2, 5, 5, 5, 2], P: [6, 5, 6, 4, 4], Q: [2, 5, 5, 6, 3], R: [6, 5, 6, 5, 5],
  S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2], U: [5, 5, 5, 5, 7], V: [5, 5, 5, 5, 2], W: [5, 5, 7, 7, 5], X: [5, 5, 2, 5, 5],
  Y: [5, 5, 2, 2, 2], Z: [7, 1, 2, 4, 7], '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '2': [6, 1, 2, 4, 7], '3': [6, 1, 2, 1, 6],
  '4': [5, 5, 7, 1, 1], '5': [7, 4, 6, 1, 6], '6': [3, 4, 7, 5, 7], '7': [7, 1, 1, 2, 2], '8': [7, 5, 7, 5, 7], '9': [7, 5, 7, 1, 6],
  ' ': [0, 0, 0, 0, 0], '/': [1, 1, 2, 4, 4], '-': [0, 0, 7, 0, 0], '.': [0, 0, 0, 0, 2], ':': [0, 2, 0, 2, 0], '?': [6, 1, 2, 0, 2],
  '×': [0, 5, 2, 5, 0], '#': [5, 7, 5, 7, 5],
};
