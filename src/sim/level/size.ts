/**
 * Level sizes (DESIGN_BIBLE §5). Two layouts (P2-T16.3, the user 2026-12-04):
 * - `card` (Jokers' shop, the Void, the God, RULES): the fixed card size by kind, frame included (`levelTiles`).
 *   The card table also reads `levelTiles` for each face's orientation: keep it.
 * - `free` (number cards, courts, the Ace sanctum): any rectangle the author draws, wrapped in the 2-tile bound;
 *   its size bucket (`bucketFor`) caps the grid and sets its air-cell range (checked by `levels:check`).
 * In tiles; the frame (card) or bound (free) is 2 tiles on every side.
 */
import type { CardInfo, CardKind, LevelLayout, Orientation } from '../../schema/index.ts';

/** Frame (card layout) or bound (free layout) thickness in tiles. */
export const FRAME_TILES = 2;

/** Size of a card-layout level in tiles, portrait, for rank 2–11 (11 = the full card). k = 3 + 7·(r−2)/9, w 5k, h 7k. */
export function cardTiles(rank: number): { w: number; h: number } {
  if (rank < 2 || rank > 11) throw new Error(`rank out of range: ${rank}`);
  const k = 3 + (7 * (rank - 2)) / 9;
  return { w: Math.round(5 * k), h: Math.round(7 * k) };
}

/** Card-layout size by card kind, already oriented; the orientation is also each table face's. */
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

/** The default layout by card kind: number, face and ace levels are free-form; the rest keep the card frame. */
export function layoutFor(kind: CardKind): LevelLayout {
  return kind === 'number' || kind === 'face' || kind === 'ace' ? 'free' : 'card';
}

/** A free level's size bucket (DESIGN_BIBLE §5): the grid's maximum size and its air-cell range (bound excluded). */
export interface SizeBucket {
  readonly id: 'small' | 'medium' | 'large' | 'court' | 'sanctum';
  /** Maximum grid width and height (interior tiles). */
  readonly maxW: number;
  readonly maxH: number;
  /** Air cells (grid cells that are not '#' or '%'), inclusive. */
  readonly minAir: number;
  readonly maxAir: number;
}

/** The smallest free grid (any bucket). */
export const FREE_MIN = { w: 20, h: 12 } as const;

/** Small 2–4, Medium 5–7, Large 8–10, Court J/Q/K, Sanctum A. Within a bucket a higher rank sits higher in the air range. */
export const SIZE_BUCKETS: Readonly<Record<SizeBucket['id'], SizeBucket>> = {
  small: { id: 'small', maxW: 48, maxH: 36, minAir: 250, maxAir: 650 },
  medium: { id: 'medium', maxW: 72, maxH: 48, minAir: 650, maxAir: 1100 },
  large: { id: 'large', maxW: 96, maxH: 60, minAir: 1100, maxAir: 1700 },
  court: { id: 'court', maxW: 80, maxH: 48, minAir: 700, maxAir: 1400 },
  sanctum: { id: 'sanctum', maxW: 48, maxH: 36, minAir: 250, maxAir: 650 },
};

/** The size bucket of a free-layout card, or null for card-layout kinds (Joker, Void, God, RULES). */
export function bucketFor(card: Pick<CardInfo, 'kind' | 'rank'>): SizeBucket | null {
  switch (card.kind) {
    case 'number': {
      const r = card.rank as number;
      return r <= 4 ? SIZE_BUCKETS.small : r <= 7 ? SIZE_BUCKETS.medium : SIZE_BUCKETS.large;
    }
    case 'face':
      return SIZE_BUCKETS.court;
    case 'ace':
      return SIZE_BUCKETS.sanctum;
    default:
      return null;
  }
}

/** Air cells in a grid: every cell that is not '#' or '%'. */
export function airCells(grid: readonly string[]): number {
  let n = 0;
  for (const row of grid) for (const ch of row) if (ch !== '#' && ch !== '%') n++;
  return n;
}
