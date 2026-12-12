/**
 * The Void arenas' shared measures (VOID stream; DESIGN_BIBLE §5, §15): the card interior (landscape 70×50 in the gilt
 * frame, 66×46 inside), the flat floor of the three Void cards, the God's table over the abyss, the five card platforms
 * of The Last Hand and the exit chute. Interior tiles unless a name says `full` (the full grid the actors and `ctx`
 * use: interior + `FRAME`). The levels, the God's brain and the arena view all read these. Pure.
 */
export const FRAME = 2;
export const IW = 66;
export const IH = 46;

/** The three Void cards (V-BISHOP, V-CULTIST, V-HORROR): one flat floor, open void above. */
export const FLAT = {
  /** The floor's top row (rows `floorRow`…IH−1 are solid). */
  floorRow: 44,
  /** The stage manager's cell: open void near the top of the card, far out of reach (a pocket would show in the floor). */
  stage: { x: 33, y: 2 },
} as const;

/** The God's table: a black card slab floating at the top of the card, the abyss under it, the exit chute at the right. */
export const TABLE = {
  /** The slab's top row (Nil stands with feet on it) and its last row. */
  top: 18,
  bottom: 21,
  /**
   * The exit: a 3-deep pit in the slab's right end (columns x0…x1) floored with gold gates on row `gateRow`, over a
   * chute walled from the abyss by column `wall`, down to the exit nook. The gates sit on the edge of the chute's
   * empty arena (the validator counts gates open and wants them on an arena edge); `god-stage` shuts them on the first
   * tick (the framework opens every gate at the start) and the God's defeat clears them.
   */
  chute: { x0: 63, x1: 65, wall: 62, gateRow: 21 },
  /** The void-fire sea at the bottom of the abyss (decor: the slab seals it). */
  fireRow: 44,
  /** The stage manager's cell: in the sealed abyss under the slab, where nothing can reach it. */
  stage: { x: 31, y: 30 },
  /**
   * The God's hover (feet): his x, and his feet row upright, while the Flip has Nil on the ceiling, and in The Last
   * Hand; `spawnY` the level's spawn row. Low enough that Nil can just walk under him (the user, 2026-12-09: "make him
   * lower to the ground just enough so you can walk under him barely"): on the 176×200 sheet (2026-12-12) his flames
   * end up to 10 px under his feet line, so upright and in The Last Hand ~31 px of air is left over Nil's floor (the
   * slab, the card platforms), Nil's sprite 30 px tall; on the ceiling, ~35 px over his hood's crown (160 px over his
   * feet). His perches only rise from these rows (`GOD.stalk.rise`, away from Nil's floor). `bob` (tiles) his drift.
   */
  god: { x: 33, upY: 15.4, downY: 12.2, highY: 12.4, spawnY: 14, bob: 0.15 },
  /** The Last Hand: five one-way card platforms on row `row`, each [x0, x1] inclusive. */
  cards: { row: 15, spans: [[2, 9], [15, 22], [28, 35], [41, 48], [54, 61]] as readonly (readonly [number, number])[] },
} as const;

/** Full-grid helpers (the space of `Actor.x/y` and `ctx`). */
export const full = (n: number): number => n + FRAME;
/** The slab top in full-grid tiles (the floor line upright). */
export const SLAB_TOP = full(TABLE.top);
/** The ceiling (the frame's underside) in full-grid tiles: Nil's floor line while the Flip holds. */
export const CEILING = FRAME;
/** The arena's left and right walls (full grid: the frame's inner edges). */
export const ARENA_X0 = FRAME;
export const ARENA_X1 = full(IW);
/** The card layout's corner nooks (3×4, left '.' in every grid; the builder clears them). */
export const NOOK = { w: 3, h: 4 } as const;
export const inNook = (x: number, y: number): boolean => (x < NOOK.w && y < NOOK.h) || (x >= IW - NOOK.w && y >= IH - NOOK.h);
