/**
 * The Midnight card back (DESIGN_BIBLE §4.2, §12.6; ARCHITECTURE §13: the demo's foil back at 126×176 pixel
 * resolution). A colour map plus a foil mask; the deck's material turns the mask into metal, emboss and glitter.
 * Every back is identical (holo cards too). Drawn for the table's size: on the felt a back is ~42 px wide, so the
 * design is a few bold shapes (gilt frames, corner diamonds, a spade medallion) over a quiet navy lattice.
 */
import { rgba } from '../art/color.ts';
import { PixelImage } from '../art/image.ts';
import { TABLE_COLORS } from '../art/palette.ts';
import { FACE_CORNER_R, FACE_H, FACE_W } from '../faces.ts';
import { inRoundRect } from './pixelDraw.ts';
import { pipMask } from './pips.ts';

export interface CardBackArt {
  /** The colour map, 126×176. */
  readonly color: PixelImage;
  /** Opaque where the back is foil; its grey level is how metallic. */
  readonly foil: PixelImage;
  /** Every colour the back uses (the soft quantize pulls toward them). */
  readonly palette: readonly string[];
}

let midnight: CardBackArt | null = null;

export function midnightBack(): CardBackArt {
  if (midnight) return midnight;
  const W = FACE_W;
  const H = FACE_H;
  const B = TABLE_COLORS.back;
  const color = new PixelImage(W, H);
  const foil = new PixelImage(W, H);
  const deep = rgba(B.deep);
  const base = rgba(B.base);
  const accent = rgba(B.accent);
  const gold = rgba(B.foil);
  const full = rgba('#ffffff');
  const half = rgba('#808080');
  const set = (x: number, y: number, c: number, metal = 0): void => {
    color.set(x, y, c);
    foil.set(x, y, metal ? (metal === 1 ? full : half) : 0);
  };
  const foilPx = (x: number, y: number): void => set(x, y, gold, 1);
  // The field: navy, with a quiet diamond lattice in the lattice blue inside the inner frame.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!inRoundRect(x, y, 0, 0, W, H, FACE_CORNER_R)) continue;
      const lattice = x >= 12 && x < W - 12 && y >= 12 && y < H - 12 && ((x + y) % 8 === 0 || (x - y + 1000) % 8 === 0);
      set(x, y, lattice ? accent : base, lattice ? 2 : 0);
    }
  }
  const ring = (inset: number, r: number, t: number): void => {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (inRoundRect(x, y, inset, inset, W - 2 * inset, H - 2 * inset, r) &&
            !inRoundRect(x, y, inset + t, inset + t, W - 2 * (inset + t), H - 2 * (inset + t), Math.max(0, r - t))) foilPx(x, y);
      }
    }
  };
  ring(3, 7, 2);
  ring(9, 3, 1);
  // Corner diamonds just inside the inner frame.
  const diamond = (cx: number, cy: number, r: number): void => {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(y) <= r) foilPx(cx + x, cy + y);
  };
  for (const [dx, dy] of [[16, 16], [W - 17, 16], [16, H - 17], [W - 17, H - 17]] as const) diamond(dx, dy, 2);
  const mx = (W - 1) / 2;
  const my = (H - 1) / 2;
  // The emblem: a large gilt spade on a deep navy plaque. The spade is half-metal so the key light shows its gold
  // (full metal only mirrored the dark room at the camera's angle), and no ring hugs it: on the felt a back is ~42 px
  // wide, and a ring merged with the spade into one blob.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (Math.abs(x - mx) + Math.abs(y - my) * 0.8 <= 40) set(x, y, deep);
    }
  }
  const spade = pipMask('S', 49);
  const sx = Math.round(mx - (spade.w - 1) / 2);
  const sy = Math.round(my - spade.h / 2);
  for (let y = 0; y < spade.h; y++) for (let x = 0; x < spade.w; x++) if (spade.on[y * spade.w + x]) set(sx + x, sy + y, gold, 2);
  midnight = { color, foil, palette: [B.deep, B.base, B.accent, B.foil] };
  return midnight;
}
