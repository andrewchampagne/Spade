/**
 * A tiny software painter for the rooms' backdrops (ARENAS stream): hard pixels only (no antialiasing, no scaling), so
 * the art stays on the 640×360 grid; gradients and glows are ordered-dither bands between palette colours. Seeded,
 * deterministic. Textures are canvas textures built once per level.
 */
import type Phaser from 'phaser';

export const rgb = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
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
export const bayer = (x: number, y: number): number => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16;

/** Smooth value noise in [0, 1) along one axis (for ridges and cloud edges). */
export function noise1(seed: number): (x: number) => number {
  const r = rng(seed);
  const t = Array.from({ length: 256 }, () => r());
  return (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return t[i & 255]! * (1 - u) + t[(i + 1) & 255]! * u;
  };
}

/** Fractal noise from `noise1` octaves. */
export function fbm(seed: number, octaves = 4): (x: number) => number {
  const ns = Array.from({ length: octaves }, (_, i) => noise1(seed + i * 101));
  return (x) => {
    let a = 0;
    let amp = 0.5;
    let f = 1;
    let norm = 0;
    for (const n of ns) {
      a += n(x * f) * amp;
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

  disc(cx: number, cy: number, r: number, c: number): void {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) this.set(x, y, c);
  }

  /** Even-odd scanline polygon fill. */
  poly(pts: readonly (readonly [number, number])[], c: number): void {
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const p of pts) {
      y0 = Math.min(y0, p[1]);
      y1 = Math.max(y1, p[1]);
    }
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(this.h - 1, Math.ceil(y1)); y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % pts.length]!;
        if ((a[1] <= y + 0.5 && b[1] > y + 0.5) || (b[1] <= y + 0.5 && a[1] > y + 0.5)) xs.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]!); x < Math.round(xs[k + 1]!); x++) this.set(x, y, c);
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
  }

  /** A vertical dithered gradient through `ramp` over rows y0..y1 (the whole width). */
  gradV(y0: number, y1: number, ramp: readonly number[]): void {
    for (let y = Math.max(0, y0); y < Math.min(this.h, y1); y++) {
      const t = Math.min(0.9999, Math.max(0, (y - y0) / Math.max(1, y1 - y0))) * (ramp.length - 1);
      const i = Math.floor(t);
      const f = t - i;
      for (let x = 0; x < this.w; x++) this.set(x, y, f > bayer(x, y) ? ramp[i + 1]! : ramp[i]!);
    }
  }

  /** A dithered radial glow: `ramp[0]` at the centre toward `ramp[last]` at the radius; beyond it, untouched. */
  glow(cx: number, cy: number, r: number, ramp: readonly number[], power = 1): void {
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d >= 1) continue;
        const t = Math.pow(d, power) * (ramp.length - 1);
        const i = Math.min(ramp.length - 2, Math.floor(t));
        this.set(x, y, t - i > bayer(x, y) ? ramp[i + 1]! : ramp[i]!);
      }
  }

  /** Fills columns from the ridge `base − fn(x)` down to `bottom` (a mountain or cloud silhouette). */
  ridge(bottom: number, base: number, fn: (x: number) => number, c: number): void {
    for (let x = 0; x < this.w; x++) {
      const top = Math.round(base - fn(x));
      for (let y = Math.max(0, top); y < Math.min(this.h, bottom); y++) this.set(x, y, c);
    }
  }

  /** Fills columns from `top` down to `base + fn(x)` (hanging rock: stalactites, ceilings). */
  hang(top: number, base: number, fn: (x: number) => number, c: number): void {
    for (let x = 0; x < this.w; x++) {
      const end = Math.round(base + fn(x));
      for (let y = Math.max(0, top); y < Math.min(this.h, end); y++) this.set(x, y, c);
    }
  }

  /** Paints `c` on every transparent pixel that touches an opaque one (a 1-px outline). */
  outline(c: number): void {
    const hit: number[] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) if (!this.solid(x, y) && (this.solid(x - 1, y) || this.solid(x + 1, y) || this.solid(x, y - 1) || this.solid(x, y + 1))) hit.push(x, y);
    for (let i = 0; i < hit.length; i += 2) this.set(hit[i]!, hit[i + 1]!, c);
  }

  /** Re-colours opaque pixels that touch transparency on the lit side (`dx`, `dy`): a rim light. */
  rim(c: number, dx: number, dy: number): void {
    const hit: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.solid(x, y) && !this.solid(x + dx, y + dy)) hit.push(x, y);
    for (let i = 0; i < hit.length; i += 2) this.set(hit[i]!, hit[i + 1]!, c);
  }

  /** Scatters 1-px specks of `colors` on `count` random pixels (where `ok` allows). */
  specks(count: number, colors: readonly number[], r: () => number, ok: (x: number, y: number) => boolean = () => true): void {
    for (let i = 0; i < count; i++) {
      const x = Math.floor(r() * this.w);
      const y = Math.floor(r() * this.h);
      if (ok(x, y)) this.set(x, y, colors[Math.floor(r() * colors.length)]!);
    }
  }

  /** Copies `src`'s pixels onto this wherever `mask` is opaque. */
  copyMasked(src: Pix, mask: Pix): void {
    for (let i = 0; i < this.px.length; i += 4) {
      if (!mask.px[i + 3] || !src.px[i + 3]) continue;
      this.px[i] = src.px[i]!;
      this.px[i + 1] = src.px[i + 1]!;
      this.px[i + 2] = src.px[i + 2]!;
      this.px[i + 3] = 255;
    }
  }

  /** Bakes this into a canvas texture under `key` (replacing one of that name). */
  texture(scene: Phaser.Scene, key: string): string {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.createCanvas(key, this.w, this.h);
    const g = tex?.getContext();
    if (!tex || !g) return key;
    g.putImageData(new ImageData(new Uint8ClampedArray(this.px), this.w, this.h), 0, 0);
    tex.refresh();
    return key;
  }
}

/** A smooth (non-pixelated) additive light: a radial falloff, white → transparent, `size` px square. */
export function glowTexture(scene: Phaser.Scene, key: string, size = 128, falloff = 2): string {
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, size, size);
  const g = tex?.getContext();
  if (!tex || !g) return key;
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      const a = d >= 1 ? 0 : Math.pow(1 - d, falloff);
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  g.putImageData(img, 0, 0);
  tex.refresh();
  return key;
}

/** A soft light shaft: bright at the top, fading down, soft at both edges (rotate and tint it; ADD blend). */
export function shaftTexture(scene: Phaser.Scene, key: string, w = 48, h = 256): string {
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, w, h);
  const g = tex?.getContext();
  if (!tex || !g) return key;
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const spread = 0.35 + 0.65 * (y / h);
      const dx = Math.abs(x + 0.5 - w / 2) / (w / 2) / spread;
      const a = dx >= 1 ? 0 : Math.pow(1 - dx, 1.6) * Math.pow(1 - y / h, 1.25);
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(a * 255);
    }
  g.putImageData(img, 0, 0);
  tex.refresh();
  return key;
}
