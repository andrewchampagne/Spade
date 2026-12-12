/**
 * The big top's software painter (BAZAAR; the bright shop, 2026-12-12): hard pixels only (no antialiasing, no
 * scaling), so everything stays on the 640×360 grid; gradients are ordered-dither bands between palette colours.
 * Seeded and deterministic: the carnival looks the same every visit. Textures are canvas textures, cached by key.
 */
import type Phaser from 'phaser';

export const hex = (s: string): number => parseInt(s.replace('#', ''), 16);

/** Mixes two 0xRRGGBB colours (t = 0 → a, 1 → b). */
export function mix(a: number, b: number, t: number): number {
  const ch = (s: number): number => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Mulberry32: a seeded stream in [0, 1). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** The 4×4 ordered-dither threshold at (x, y), in (0, 1). */
export const bayer = (x: number, y: number): number => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16;

/** Picks a ramp step for a 0–1 value, dithered between neighbouring steps. */
export function ramp(steps: readonly number[], t: number, x: number, y: number): number {
  const v = (t > 0 ? Math.min(0.9999, t) : 0) * (steps.length - 1);
  const i = Math.floor(v);
  return steps[Math.min(steps.length - 1, i + (v - i > bayer(x, y) ? 1 : 0))]!;
}

/** An RGBA pixel buffer (0xRRGGBB in, transparent by default). */
export class Pix {
  private readonly buf: Uint8ClampedArray<ArrayBuffer>;
  private readonly data: Uint32Array;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.buf = new Uint8ClampedArray(w * h * 4);
    this.data = new Uint32Array(this.buf.buffer);
  }

  set(x: number, y: number, c: number): this {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    this.data[y * this.w + x] = (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;
    return this;
  }

  /** Is (x, y) painted? */
  has(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && this.data[y * this.w + x] !== 0;
  }

  rect(x: number, y: number, w: number, h: number, c: number): this {
    for (let yy = Math.max(0, y); yy < Math.min(this.h, y + h); yy++) for (let xx = Math.max(0, x); xx < Math.min(this.w, x + w); xx++) this.set(xx, yy, c);
    return this;
  }

  /** A filled disc of radius r (pixel centres inside). */
  disc(cx: number, cy: number, r: number, c: number): this {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) this.set(x, y, c);
    return this;
  }

  /** A 1-px line (Bresenham). */
  line(x0: number, y0: number, x1: number, y1: number, c: number): this {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) return this;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  clear(): this {
    this.data.fill(0);
    return this;
  }

  /** Writes the pixels into the canvas texture `key` (made on first use) and returns the key. */
  texture(scene: Phaser.Scene, key: string): string {
    let t = scene.textures.exists(key) ? (scene.textures.get(key) as Phaser.Textures.CanvasTexture) : scene.textures.createCanvas(key, this.w, this.h);
    if (!t) return key;
    if (!('getContext' in t)) return key;
    t = t as Phaser.Textures.CanvasTexture;
    t.getContext().putImageData(new ImageData(this.buf, this.w, this.h), 0, 0);
    t.refresh();
    return key;
  }
}
