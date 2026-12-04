/**
 * Card-level sizes (DESIGN_BIBLE §5, master plan §3): "2 smallest, 11 = the full card".
 * k = 3 + 7·(r−2)/9, w = round(5k), h = round(7k), in 16 px tiles, portrait. The frame is 2 tiles on every side.
 */
import type { CardKind, Orientation } from '../../schema/index.ts';

/** Frame thickness in tiles. */
export const FRAME_TILES = 2;

/** Size of a card level in tiles, portrait, for rank 2–11 (11 = J/Q/K and every full card). */
export function cardTiles(rank: number): { w: number; h: number } {
  if (rank < 2 || rank > 11) throw new Error(`rank out of range: ${rank}`);
  const k = 3 + (7 * (rank - 2)) / 9;
  return { w: Math.round(5 * k), h: Math.round(7 * k) };
}

/** Size by card kind, already oriented (courts, Void and God are the full card turned landscape). */
export function levelTiles(kind: CardKind, rank: number | null): { w: number; h: number; orientation: Orientation } {
  switch (kind) {
    case 'number':
      return { ...cardTiles(rank ?? 2), orientation: 'portrait' };
    case 'face':
    case 'void':
    case 'god':
      return { w: 70, h: 50, orientation: 'landscape' };
    case 'ace':
      return { w: 31, h: 43, orientation: 'portrait' };
    case 'joker':
      return { w: 54, h: 38, orientation: 'landscape' };
    case 'rules':
      return { w: 27, h: 37, orientation: 'portrait' };
  }
}

/** The interior an author writes: the level size minus the frame on every side. */
export function interiorTiles(size: { w: number; h: number }): { w: number; h: number } {
  return { w: size.w - 2 * FRAME_TILES, h: size.h - 2 * FRAME_TILES };
}
