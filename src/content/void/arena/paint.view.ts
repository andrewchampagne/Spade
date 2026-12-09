/**
 * A small software painter for the Void's skies (VOID stream): hard pixels only (no antialiasing, no scaling), so the
 * art stays on the 640×360 grid; gradients and glows are ordered-dither bands between palette colours. Seeded and
 * deterministic (the view may use Math.random, but a sky should look the same every visit). Textures are canvas
 * textures built once per scene.
 */
import type Phaser from 'phaser';

export const hex = (s: string): number => parseInt(s.replace('#', ''), 16);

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

/** Smooth 2D value noise in [0, 1), tiling every `period` cells. */
export function noise2(seed: number, period = 64): (x: number, y: number) => number {
  const r = rng(seed);
  const t = Array.from({ length: period * period }, () => r());
  const at = (i: number, j: number): number => t[(((j % period) + period) % period) * period + (((i % period) + period) % period)]!;
  return (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const a = at(i, j) * (1 - u) + at(i + 1, j) * u;
    const b = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u;
    return a * (1 - v) + b * v;
  };
}

/** Fractal 2D noise (octaves of `noise2`), in [0, 1). */
export function fbm2(seed: number, octaves = 4, period = 64): (x: number, y: number) => number {
  const ns = Array.from({ length: octaves }, (_, i) => noise2(seed + i * 977, period));
  return (x, y) => {
    let a = 0;
    let amp = 0.5;
    let f = 1;
    let norm = 0;
    for (const n of ns) {
      a += n(x * f, y * f) * amp;
      norm += amp;
      amp *= 0.5;
      f *= 2;
    }
    return a / norm;
  };
}

export class Pix {
  readonly px: Uint8ClampedArray;
  constructor(readonly w: number, readonly h: number) {
    this.px = new Uint8ClampedArray(w * h * 4);
  }

  set(x: number, y: number, c: number, a = 255): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.px[i] = (c >> 16) & 255;
    this.px[i + 1] = (c >> 8) & 255;
    this.px[i + 2] = c & 255;
    this.px[i + 3] = a;
  }

  /** Is the pixel opaque? */
  solid(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && this.px[(y * this.w + x) * 4 + 3]! > 0;
  }

  rect(x: number, y: number, w: number, h: number, c: number, a = 255): void {
    for (let yy = Math.floor(y); yy < Math.floor(y + h); yy++) for (let xx = Math.floor(x); xx < Math.floor(x + w); xx++) this.set(xx, yy, c, a);
  }

  /** A filled ellipse. */
  oval(cx: number, cy: number, rx: number, ry: number, c: number, a = 255): void {
    for (let y = -ry; y <= ry; y++) {
      const h = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.5)) ** 2)));
      for (let x = -h; x <= h; x++) this.set(cx + x, cy + y, c, a);
    }
  }

  /** A filled polygon (even-odd scanline). */
  poly(pts: readonly (readonly [number, number])[], c: number, a = 255): void {
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const [, y] of pts) {
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i]!;
        const [bx, by] = pts[(i + 1) % pts.length]!;
        if ((ay <= y + 0.5 && by > y + 0.5) || (by <= y + 0.5 && ay > y + 0.5)) xs.push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]!); x < Math.round(xs[i + 1]!); x++) this.set(x, y, c, a);
    }
  }

  /** Lights the opaque pixels on a shape's top-left edges with `c` (a rim light). */
  rim(c: number, dx = -1, dy = -1): void {
    const hits: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.solid(x, y) && !this.solid(x + dx, y + dy)) hits.push(x, y);
    for (let i = 0; i < hits.length; i += 2) this.set(hits[i]!, hits[i + 1]!, c);
  }

  /** Uploads as a canvas texture under `key` (replacing an old one). */
  texture(scene: Phaser.Scene, key: string): string {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, this.w, this.h);
    if (!tex) return key;
    const ctx = tex.getContext();
    const img = ctx.createImageData(this.w, this.h);
    img.data.set(this.px);
    ctx.putImageData(img, 0, 0);
    tex.refresh();
    return key;
  }
}

/**
 * A soft round light (radial, smooth: lights and halos are VFX, the one place smooth falloff is allowed) for additive
 * blending, white so it can be tinted. Cached by key.
 */
export function glowTexture(scene: Phaser.Scene, key = 'void-glow', size = 64): string {
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, size, size);
  if (!tex) return key;
  const ctx = tex.getContext();
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  tex.refresh();
  return key;
}
