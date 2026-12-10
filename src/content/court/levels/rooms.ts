/**
 * The King rooms' grids (ARENAS stream). One footprint (`arenaSpec.ts`), three rooms: a flat floor for the Sovereign's
 * shockwaves and charge, a solid ceiling cap, the drop-in `S` at the left, the index gate `E` at the right end, and
 * per-room one-way perches, teeth and beams. Open air is ':' (no backwall), so each room's own backdrop shows through
 * it (the arena view paints it); the dressing in the terrain is minimal on purpose. Pure.
 */
import { INTERIOR } from '../arenaSpec.ts';

export type Grid = string[][];

const { w: W, h: H, floorRow } = INTERIOR;

/** Interior column of the stage manager's pocket (row 0). */
export const STAGE_X = 24;

/** An empty hall: solid cap row 0, walls at x 0 and 47, ':' air to the floor, a 3-row solid floor, `S` and `E`. */
export function hall(): Grid {
  const g: Grid = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (y === 0 || y >= floorRow || x === 0 || x === W - 1 ? '#' : ':')));
  g[INTERIOR.start.y]![INTERIOR.start.x] = 'S';
  g[INTERIOR.exit.y]![INTERIOR.exit.x] = 'E';
  // The stage manager's sealed pocket in the ceiling cap (an invisible actor; see `arena/stage.ts`).
  g[0]![STAGE_X] = '.';
  return g;
}

/** Sets `ch` over x0..x1 (inclusive) on row y. */
export const row = (g: Grid, y: number, x0: number, x1: number, ch: string): void => {
  for (let x = x0; x <= x1; x++) g[y]![x] = ch;
};

/** A one-way perch. */
export const perch = (g: Grid, y: number, x0: number, x1: number): void => row(g, y, x0, x1, '=');

/** Teeth hanging from the ceiling cap: [x, length] pairs (never below row 4). */
export function teeth(g: Grid, list: readonly (readonly [number, number])[]): void {
  for (const [x, len] of list) for (let y = 1; y <= Math.min(3, len); y++) g[y]![x] = '#';
}

/** A lantern (the framework light entity) in the air cell under the ceiling, if it is clear. */
export const lamp = (g: Grid, x: number, y = 1): void => {
  if (g[y]![x] === ':') g[y]![x] = 'l';
};

export const rows = (g: Grid): string[] => g.map((r) => r.join(''));

/** K♣ The Buried Throne: a cave hall under a jagged ceiling, perches stepping up the left, a high shelf on the right. */
export function buriedThrone(): string[] {
  const g = hall();
  teeth(g, [[4, 1], [5, 2], [6, 3], [7, 1], [12, 2], [13, 1], [21, 3], [22, 2], [23, 1], [29, 1], [30, 2], [37, 3], [38, 2], [39, 1], [44, 2], [45, 1]]);
  perch(g, 17, 5, 10);
  perch(g, 13, 12, 17);
  perch(g, 17, 19, 24);
  perch(g, 11, 33, 39);
  for (const x of [10, 26, 42]) lamp(g, x);
  return rows(g);
}

/** K♠ The Pale Throne: open sky over a cloud floor, perches rising and falling like cloud steps. */
export function paleThrone(): string[] {
  const g = hall();
  perch(g, 17, 6, 11);
  perch(g, 14, 14, 19);
  perch(g, 11, 22, 27);
  perch(g, 14, 30, 35);
  perch(g, 17, 37, 40);
  for (const x of [3, 44]) lamp(g, x);
  return rows(g);
}

/** K♦ The Iron Oak Hall: a long, clear lane for the charge, oak beams overhead, balconies at the ends. */
export function ironOakHall(): string[] {
  const g = hall();
  // Roof beams: two thick oak beams hanging from the cap (never in the lane's reach).
  for (const x0 of [10, 23]) for (let y = 1; y <= 2; y++) row(g, y, x0, x0 + 3, '#');
  perch(g, 15, 3, 9);
  perch(g, 15, 36, 40);
  perch(g, 10, 16, 31);
  for (const x of [7, 20, 27, 42]) lamp(g, x);
  return rows(g);
}
