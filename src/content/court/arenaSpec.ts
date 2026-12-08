/**
 * The court arenas' shared numbers: the CONTRACT between the two court streams (bosses, arenas). Pure.
 *
 * The user's scope (2026-12-08): the three KING rooms, one per suit built so far (K♣, K♠, K♦; K♥ waits for HEARTS).
 * Each King is its own `BossDef`, placed by its own level (`KC`, `KS`, `KD`; the framework ignores `BossDef.variants`).
 * All three rooms share one footprint, so a boss brain never hard-codes a room: it reads this file (or probes
 * `ctx.solid`). Rooms differ in dressing, platforms, backdrop and light, never in this footprint.
 *
 * Coordinates: INTERIOR tiles are the level grid's (x right, y DOWN, (0,0) the grid's top-left); FULL-GRID tiles
 * (what `Actor.x/y`, `ctx.solid` and `ctx.player` use) add the 2-tile bedrock bound (`FRAME`). The `ARENA` numbers
 * below are FULL-GRID.
 *
 *   interior 48 × 24 · walls at interior x 0 and 47 · a solid ceiling cap at row 0 (rooms may hang teeth or beams below
 *   it, never lower than row 4) · floor = interior rows 21–23 (solid), so the guaranteed air is rows 1–20
 *   `S` (Nil's drop-in) at interior (4, 20) · the boss stands at interior x 33 · the index gate `E` at (43, 20),
 *   a 3×4 doorway (x 42–44, rows 17–20) at the room's right end, sealed until the court falls.
 *   ~44 × 21 open tiles (the camera shows 40 × 22.5), ≈ 900 air cells (court bucket 700–1400).
 */

/** The bedrock bound around every free level, in tiles (`FRAME` in `src/sim/level/build.ts`). */
export const FRAME = 2;

/** The three King rooms: level id (= card id), the boss placed in it, the room's name and the suit biome it sits on. */
export const ROOMS = {
  KC: { boss: 'king-beneath', name: 'The Buried Throne', suit: 'C' },
  KS: { boss: 'king-of-the-pale-throne', name: 'The Pale Throne', suit: 'S' },
  KD: { boss: 'iron-oak-king', name: 'The Iron Oak Hall', suit: 'D' },
} as const;
export type RoomId = keyof typeof ROOMS;
export type KingId = (typeof ROOMS)[RoomId]['boss'];

/** Interior size and key cells (interior tiles). */
export const INTERIOR = {
  w: 48,
  h: 24,
  /** First solid floor row (the boss and Nil stand with their feet on this line). */
  floorRow: 21,
  /** Nil's drop-in `S` and the boss's spawn cell (an air cell standing on the floor). */
  start: { x: 4, y: 20 },
  boss: { x: 33, y: 20 },
  /** The index gate's `E` (bottom-centre of its 3×4 doorway). */
  exit: { x: 43, y: 20 },
} as const;

/**
 * The room in FULL-GRID tiles. Air spans x ∈ [minX, maxX) and y ∈ [ceilY, floorY); a feet position on the floor has
 * y = floorY. `centerX` is the room's middle; `bossX` the boss's spawn column (its cell centre is `bossX + 0.5`).
 */
export const ARENA = {
  minX: FRAME + 1,
  maxX: FRAME + INTERIOR.w - 1,
  ceilY: FRAME + 1,
  floorY: FRAME + INTERIOR.floorRow,
  centerX: FRAME + INTERIOR.w / 2,
  bossX: FRAME + INTERIOR.boss.x,
  startX: FRAME + INTERIOR.start.x,
  exitX: FRAME + INTERIOR.exit.x,
  /** Air height above the floor, in tiles. */
  height: INTERIOR.floorRow - 1,
  /** Open width, in tiles. */
  width: INTERIOR.w - 2,
} as const;

/** The boss lunge/dash/charge speeds below are tuned for this width: a full crossing at 20 tiles/s ≈ 2.2 s. */
export const ARENA_NOTES = 'Walls are solid from floor to ceiling; platforms differ per room: probe with ctx.solid/ctx.ground, never assume.';
