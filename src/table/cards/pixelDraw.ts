/**
 * Crisp pixel drawing on a 2D canvas for card faces (DESIGN_BIBLE §1.3: 1-bit alpha, no antialiasing).
 * Canvas paths and text are antialiased, so shapes and glyphs are drawn into a scratch mask, thresholded to
 * 1 bit, and stamped in one flat colour. Fonts are the UI's pixel fonts at native sizes (ARCHITECTURE §4.4).
 */
import type { Suit } from '../../schema/index.ts';
import { pipMask } from './pips.ts';

export type PixelFont = 'title' | 'body' | 'caps';

/** Font families and their native pixel sizes (ARCHITECTURE §4.4; whole multiples only). */
export const FONTS: Readonly<Record<PixelFont, { family: string; size: number }>> = {
  title: { family: '"Jacquarda Bastarda 9"', size: 13 },
  body: { family: '"Pixelify Sans"', size: 11 },
  caps: { family: 'Silkscreen', size: 8 },
};

/** Loads the faces' fonts (they may not be in the DOM yet). */
export async function loadFaceFonts(): Promise<void> {
  if (typeof document === 'undefined') return;
  await Promise.all(Object.values(FONTS).map((f) => document.fonts.load(`${f.size}px ${f.family}`).catch(() => [])));
}

let scratch: CanvasRenderingContext2D | null = null;

function mask(w: number, h: number): CanvasRenderingContext2D {
  if (!scratch) {
    const c = document.createElement('canvas');
    scratch = c.getContext('2d', { willReadFrequently: true })!;
  }
  if (scratch.canvas.width < w || scratch.canvas.height < h) {
    scratch.canvas.width = Math.max(scratch.canvas.width, w);
    scratch.canvas.height = Math.max(scratch.canvas.height, h);
  }
  scratch.setTransform(1, 0, 0, 1, 0, 0);
  scratch.clearRect(0, 0, w, h);
  return scratch;
}

/**
 * Draws `draw` (white, on a clear scratch) and stamps every pixel it covers by at least `threshold` onto `g`
 * in `color`. The result is 1-bit: whole pixels, one colour.
 */
export function stamp(g: CanvasRenderingContext2D, color: string, draw: (m: CanvasRenderingContext2D) => void, threshold = 0.5): void {
  const w = g.canvas.width;
  const h = g.canvas.height;
  const m = mask(w, h);
  m.fillStyle = '#ffffff';
  m.strokeStyle = '#ffffff';
  draw(m);
  const src = m.getImageData(0, 0, w, h).data;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = color;
  const t = threshold * 255;
  for (let y = 0; y < h; y++) {
    let run = -1;
    for (let x = 0; x <= w; x++) {
      const hit = x < w && src[(y * w + x) * 4 + 3]! >= t;
      if (hit && run < 0) run = x;
      else if (!hit && run >= 0) {
        g.fillRect(run, y, x - run, 1);
        run = -1;
      }
    }
  }
  g.restore();
}

export interface TextOpts {
  font: PixelFont;
  /** Whole multiple of the font's native size. */
  scale?: number;
  align?: 'left' | 'center' | 'right';
  /** Extra px between letters (negative tightens a wide index like "10"). */
  spacing?: number;
}

/** Crisp text with its alphabetic baseline at y. Returns its width in px. */
export function pixelText(g: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, o: TextOpts): number {
  const f = FONTS[o.font];
  const font = `${f.size * (o.scale ?? 1)}px ${f.family}`;
  const spacing = `${o.spacing ?? 0}px`;
  g.font = font;
  g.letterSpacing = spacing;
  const w = Math.ceil(g.measureText(text).width - (o.spacing ?? 0));
  g.letterSpacing = '0px';
  const left = o.align === 'center' ? Math.round(x - w / 2) : o.align === 'right' ? Math.round(x - w) : Math.round(x);
  stamp(g, color, (m) => {
    m.font = font;
    m.letterSpacing = spacing;
    m.textBaseline = 'alphabetic';
    m.textAlign = 'left';
    m.fillText(text, left, Math.round(y));
    m.letterSpacing = '0px';
  });
  return w;
}

/** The width text would take. */
export function textWidth(g: CanvasRenderingContext2D, text: string, o: TextOpts): number {
  const f = FONTS[o.font];
  g.font = `${f.size * (o.scale ?? 1)}px ${f.family}`;
  return Math.ceil(g.measureText(text).width);
}

/** A crisp suit pip `size` px tall centred on (cx, cy) (upside down when `flip`). */
export function pip(g: CanvasRenderingContext2D, suit: Suit, cx: number, cy: number, size: number, color: string, flip = false): void {
  const m = pipMask(suit, size);
  const x0 = Math.round(cx - (m.w - 1) / 2);
  const y0 = Math.round(cy - m.h / 2);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = color;
  for (let y = 0; y < m.h; y++) {
    const row = flip ? m.h - 1 - y : y;
    let run = -1;
    for (let x = 0; x <= m.w; x++) {
      const hit = x < m.w && m.on[row * m.w + x]!;
      if (hit && run < 0) run = x;
      else if (!hit && run >= 0) {
        g.fillRect(x0 + run, y0 + y, x - run, 1);
        run = -1;
      }
    }
  }
  g.restore();
}

/** Pixel-centre test against a rounded rectangle. */
export function inRoundRect(px: number, py: number, x: number, y: number, w: number, h: number, r: number): boolean {
  const cx = px + 0.5;
  const cy = py + 0.5;
  if (cx < x || cy < y || cx > x + w || cy > y + h) return false;
  const qx = Math.max(x + r - cx, cx - (x + w - r), 0);
  const qy = Math.max(y + r - cy, cy - (y + h - r), 0);
  return qx * qx + qy * qy <= r * r;
}

/** Fills a rounded rectangle, pixel-exact. */
export function fillRoundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string): void {
  g.fillStyle = color;
  for (let py = Math.floor(y); py < Math.ceil(y + h); py++) {
    let run = -1;
    for (let px = Math.floor(x); px <= Math.ceil(x + w); px++) {
      const hit = px < Math.ceil(x + w) && inRoundRect(px, py, x, y, w, h, r);
      if (hit && run < 0) run = px;
      else if (!hit && run >= 0) {
        g.fillRect(run, py, px - run, 1);
        run = -1;
      }
    }
  }
}

/** Strokes the ring between a rounded rectangle and the one `t` px inside it, pixel-exact. */
export function strokeRoundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, t: number, color: string): void {
  g.fillStyle = color;
  for (let py = Math.floor(y); py < Math.ceil(y + h); py++) {
    for (let px = Math.floor(x); px < Math.ceil(x + w); px++) {
      if (inRoundRect(px, py, x, y, w, h, r) && !inRoundRect(px, py, x + t, y + t, w - 2 * t, h - 2 * t, Math.max(0, r - t))) {
        g.fillRect(px, py, 1, 1);
      }
    }
  }
}
