/**
 * The standard 47-blob autotile mapping (ARCHITECTURE §5.3). Neighbour bits: N 1, NE 2, E 4, SE 8, S 16,
 * SW 32, W 64, NW 128. A corner counts only when both adjacent edges are set. The 47 reduced masks, sorted
 * ascending, give frame indices 0–46; `art:build` lays tilesets out as 8×6 frames in this order. Pure.
 */
export const N = 1;
export const NE = 2;
export const E = 4;
export const SE = 8;
export const S = 16;
export const SW = 32;
export const W = 64;
export const NW = 128;

/** Drops corner bits whose two adjacent edges are not both set. */
export function reduceMask(m: number): number {
  let r = m & (N | E | S | W);
  if (m & NE && m & N && m & E) r |= NE;
  if (m & SE && m & S && m & E) r |= SE;
  if (m & SW && m & S && m & W) r |= SW;
  if (m & NW && m & N && m & W) r |= NW;
  return r;
}

/** The 47 reduced masks in frame order. */
export const BLOB_MASKS: readonly number[] = (() => {
  const set = new Set<number>();
  for (let m = 0; m < 256; m++) set.add(reduceMask(m));
  return [...set].sort((a, b) => a - b);
})();

const INDEX = new Map<number, number>(BLOB_MASKS.map((m, i) => [m, i]));

/** Frame index 0–46 for a raw 8-neighbour mask. */
export function blobIndex(mask: number): number {
  return INDEX.get(reduceMask(mask))!;
}

/** The raw mask of cell (x, y) given a "same terrain" predicate. */
export function neighbourMask(x: number, y: number, solid: (x: number, y: number) => boolean): number {
  let m = 0;
  if (solid(x, y - 1)) m |= N;
  if (solid(x + 1, y - 1)) m |= NE;
  if (solid(x + 1, y)) m |= E;
  if (solid(x + 1, y + 1)) m |= SE;
  if (solid(x, y + 1)) m |= S;
  if (solid(x - 1, y + 1)) m |= SW;
  if (solid(x - 1, y)) m |= W;
  if (solid(x - 1, y - 1)) m |= NW;
  return m;
}
