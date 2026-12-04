/**
 * The table's pixel sprites (ARCHITECTURE §7.4: v1's `tableSprites.ts`): the candle-flame flipbook, its dithered
 * halo and the Dealer's eye. The table draws them as screen-snapped 1:1 sprites at projected anchors.
 */
import { rgba } from './color.ts';
import { PixelImage } from './image.ts';
import { TABLE_COLORS } from './palette.ts';

/** Frames per flame loop, and the loop's length in seconds (presentation only). */
export const FLAME_FRAMES = 6;
export const FLAME_LOOP_S = 0.6;

export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

/**
 * A flame flipbook: FLAME_FRAMES frames of w×h side by side, a teardrop that sways and breathes, ringed from the
 * outer flame colour to the white-gold core. The bottom row is the wick's tip.
 */
export function flameFlipbook(w: number, h: number): PixelImage {
  const img = new PixelImage(w * FLAME_FRAMES, h);
  const [outer, mid, core] = TABLE_COLORS.candle.flame.map((c) => rgba(c)) as [number, number, number];
  const cx = (w - 1) / 2;
  for (let f = 0; f < FLAME_FRAMES; f++) {
    const phase = (f / FLAME_FRAMES) * Math.PI * 2;
    // The flame breathes: its height runs 85–100% of the frame.
    const fh = h * (0.92 + 0.08 * Math.sin(phase * 2));
    const top = h - fh;
    for (let y = 0; y < h; y++) {
      const s = (y + 0.5 - top) / fh; // 0 at the tip, 1 at the base
      if (s < 0 || s > 1) continue;
      const half = (w / 2) * (s < 0.72 ? Math.pow(s / 0.72, 0.75) : Math.pow(Math.cos(((s - 0.72) / 0.28) * (Math.PI / 2)), 0.45));
      const sway = Math.sin(phase + s * 3) * (1 - s) * 1.1;
      for (let x = 0; x < w; x++) {
        const d = Math.abs(x - cx - sway);
        if (d > half) continue;
        const k = half > 0 ? d / half : 1;
        const isCore = s > 0.45 && s < 0.92 && k < 0.42;
        img.set(f * w + x, y, isCore ? core : k < 0.72 && s > 0.2 ? mid : outer);
      }
    }
  }
  return img;
}

/** A round glow of radius r as an ordered-dither disc in the candles' key-light colour (additive on the table). */
export function haloImage(r: number): PixelImage {
  const size = r * 2 + 1;
  const img = new PixelImage(size, size);
  const c = rgba(TABLE_COLORS.candle.keyLight);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - r, y - r) / r;
      if (d >= 1) continue;
      const i = (1 - d) * (1 - d);
      if (i * 16 > BAYER4[(y & 3) * 4 + (x & 3)]! + 0.5) img.set(x, y, c);
    }
  }
  return img;
}

/** One of the Dealer's eyes (BIBLE §4.2): a narrow almond in his ember, 5×2. */
export function dealerEyeImage(): PixelImage {
  const img = new PixelImage(5, 2);
  const c = rgba(TABLE_COLORS.dealer.eyes);
  for (let x = 1; x < 4; x++) img.set(x, 0, c);
  for (let x = 0; x < 5; x++) img.set(x, 1, c);
  return img;
}
