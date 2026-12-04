/**
 * An RGBA8 bitmap in plain TypeScript (ARCHITECTURE §13: v1's `PixelImage`). Row 0 is the top. Sprite alpha is
 * 1-bit (DESIGN_BIBLE §1.3). The table's pixel sprites and the card back are drawn into these; Node-safe.
 */
import type { Rgba } from './color.ts';

export class PixelImage {
  readonly data: Uint8ClampedArray<ArrayBuffer>;

  constructor(
    readonly w: number,
    readonly h: number,
    data?: Uint8ClampedArray<ArrayBuffer>,
  ) {
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 0 || h < 0) throw new Error(`bad image size ${w}×${h}`);
    this.data = data ?? new Uint8ClampedArray(w * h * 4);
    if (this.data.length !== w * h * 4) throw new Error('image data does not match its size');
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  /** The packed colour at (x, y); transparent outside the image. */
  get(x: number, y: number): Rgba {
    if (!this.inBounds(x, y)) return 0;
    const i = (y * this.w + x) * 4;
    const d = this.data;
    return ((d[i]! << 24) | (d[i + 1]! << 16) | (d[i + 2]! << 8) | d[i + 3]!) >>> 0;
  }

  /** Writes one pixel; ignores coordinates outside the image. */
  set(x: number, y: number, c: Rgba): void {
    if (!this.inBounds(x, y)) return;
    const i = (y * this.w + x) * 4;
    const d = this.data;
    d[i] = (c >>> 24) & 255;
    d[i + 1] = (c >>> 16) & 255;
    d[i + 2] = (c >>> 8) & 255;
    d[i + 3] = c & 255;
  }

  fillRect(x: number, y: number, w: number, h: number, c: Rgba): void {
    for (let yy = Math.max(0, y); yy < Math.min(this.h, y + h); yy++) {
      for (let xx = Math.max(0, x); xx < Math.min(this.w, x + w); xx++) this.set(xx, yy, c);
    }
  }
}
