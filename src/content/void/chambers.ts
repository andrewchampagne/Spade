/**
 * The Void hand's three chambers: the CONTRACT between their levels (`levels.ts`), the bosses' brains (`bishop.ts`,
 * `cultist.ts`, `horror.ts`) and the arena view (`arena/`). Pure.
 *
 * The user (2026-12-11): "finish up the void, where each of the first 3 chambers are the similar format as jack queen
 * king, but its done sequentially". So the hand is a court in miniature, dealt in order (`rollVoidOrder`):
 *  1. **V-BISHOP**, a Jack's format: a swarm trial on an open platform. The Void Bishop presides over it as the Trial
 *     Seal does (warded, his bar the trial's progress), calling down Pillars of Judgment; four waves, one per suit (the
 *     run's four biomes sung back by his Hollow Choir); won, he sinks to the floor and one strike claims him.
 *  2. **V-CULTIST**, a Queen's: a fast masked assassin (Dash Slash, Blade Flurry, Candle Blink, the Dagger Fan).
 *  3. **V-HORROR**, a King's: a gaunt humanoid horror out of the ink (Claw Slam, Ink Sweep, the Gaze), its front
 *     armoured by its spurred forearms, its eye the pogo target; phase 2 plays each move twice (the beam there and back).
 * Then the God. Every chamber is card layout (DESIGN_BIBLE §5, the user): the 66×46 interior inside the gilt frame, the
 * drop-in at the top-left nook, the exit the bottom-right nook, one flat black-card floor (`FLAT.floorRow`) under open
 * void (the arena view paints each card's sky).
 *
 * Interior tiles (x right, y DOWN) unless a name says full grid (`full()`: the space of `Actor.x/y` and `ctx`).
 */
import { ARENA_X0, ARENA_X1, FLAT, full } from './spec.ts';

/** A one-way perch: [row, x0, x1] (interior, inclusive). */
export type Perch = readonly [row: number, x0: number, x1: number];

/** The floor line in full-grid tiles (feet on the floor). */
export const FLOOR_Y = full(FLAT.floorRow);
/** Keeps a world x inside the card (a `margin` off the frame). */
export const clampX = (x: number, margin = 1.5): number => Math.max(ARENA_X0 + margin, Math.min(ARENA_X1 - margin, x));

// ---- 1. The Bishop's trial (a Jack's format) -------------------------------------------------------------------------

/**
 * The trial platform: the floor, one-way perches in three tiers climbing toward the centre (4 tiles up, then 3 per
 * tier, the base kit's reach), the Bishop's watch over the centre perch, between the upper tiers (low enough that the
 * camera keeps him in view from the floor). The ring (the arena) starts right of the drop-in: step in and the trial begins.
 * The watch gate: one '!' sealed in the floor's bottom row on the ring's bottom edge (shut while the trial runs); the
 * Bishop reads it with `ctx.solid` to know the trial is won.
 */
export const TRIAL = {
  perches: [
    [40, 6, 11], [40, 27, 38], [40, 54, 59],
    [37, 14, 19], [37, 46, 51],
    [34, 21, 26], [34, 39, 44],
  ] as readonly Perch[],
  /** The Bishop's spawn cell (on the floor; his brain lifts him to his watch at once). */
  bishop: { x: 33, y: FLAT.floorRow - 1 },
  /** The ring (interior): right of the drop-in, below the stage manager, down into the floor's bottom row. */
  ring: { x: 5, y: 4, w: 58, h: 42 },
  gate: { x: 40, y: 45 },
} as const;

/**
 * The trial in full-grid tiles: the centre column, the watch gate, the Bishop's posts (tiles above the floor line). The
 * watch keeps his mitre under the boss bar while Nil stands on the floor (the camera shows ~15 tiles above his feet).
 */
export const TRIAL_GRID = {
  centerX: full(33) + 0.5,
  gate: { x: full(TRIAL.gate.x), y: full(TRIAL.gate.y) },
  watch: 7.5,
  rest: 0.6,
} as const;

/** One spawn: enemy id, interior cell (air; grounded enemies stand on the tile below), ticks into the wave. */
export type Spawn = readonly [id: string, x: number, y: number, delay: number];

const ON_FLOOR = FLAT.floorRow - 1;
const F = (id: string, x: number, delay: number): Spawn => [id, x, ON_FLOOR, delay];
const P = (id: string, i: number, delay: number): Spawn => {
  const [y, x0, x1] = TRIAL.perches[i]!;
  return [id, Math.round((x0 + x1) / 2), y - 1, delay];
};
const A = (id: string, x: number, y: number, delay: number): Spawn => [id, x, y, delay];

/** The first wave waits out the title card and the Bishop's call; the rest breathe 0.5 s. */
const OPEN = 170;
const NEXT = 60;

/**
 * The Hollow Choir: four waves, the four suits in the order of the bible (§12), each by its roster's ids
 * (`src/content/roster.ts`): ♣ the lantern things, ♠ the ink and the wraiths, ♦ the steel with archers on the perches,
 * ♥ the beasts, and last the Knight-Errant, the run's champion, come back for the finale.
 */
export const CHOIR: readonly (readonly Spawn[])[] = [
  [F('glowmite', 14, OPEN), F('glowmite', 52, OPEN + 10), F('sporeling', 24, OPEN + 30), F('sporeling', 42, OPEN + 40), A('wisp', 18, 32, OPEN + 60), A('wisp', 48, 32, OPEN + 70), F('candlewarden', 33, OPEN + 100)],
  [F('inkling', 12, NEXT), F('inkling', 54, NEXT + 10), F('gravedigger', 22, NEXT + 30), F('gravedigger', 44, NEXT + 40), A('wraith', 16, 31, NEXT + 60), A('wraith', 50, 31, NEXT + 70), P('scythe-acolyte', 1, NEXT + 100)],
  [F('squire', 12, NEXT), F('squire', 54, NEXT + 10), F('brigand', 24, NEXT + 30), F('brigand', 42, NEXT + 40), P('longbow-archer', 3, NEXT + 60), P('longbow-archer', 4, NEXT + 70), A('war-hawk', 33, 30, NEXT + 90), F('shieldbearer', 33, NEXT + 110)],
  [F('duskwolf', 14, NEXT), F('duskwolf', 52, NEXT + 10), F('tuskboar', 8, NEXT + 30), F('tuskboar', 58, NEXT + 40), A('hornowl', 24, 30, NEXT + 60), P('cinderback', 6, NEXT + 80), F('knight-errant', 33, NEXT + 120)],
];

/** Enemies the trial spawns in all (the Bishop's bar drains by kills against this). */
export const CHOIR_TOTAL = CHOIR.reduce((n, w) => n + w.length, 0);

// ---- 2. The Candle Circle (a Queen's format) -------------------------------------------------------------------------

/** Four perches, a candle burning on each (the bible's "blinks between 4 candles"); the Cultist starts on the floor. */
export const CIRCLE = {
  perches: [[40, 9, 14], [40, 52, 57], [37, 21, 26], [37, 40, 45]] as readonly Perch[],
  cultist: { x: 44, y: FLAT.floorRow - 1 },
} as const;

/** The candles in full-grid tiles: x, feet y (each stands on its perch's middle). */
export const CANDLES: readonly { readonly x: number; readonly y: number }[] = CIRCLE.perches.map(([row, x0, x1]) => ({ x: full((x0 + x1 + 1) / 2), y: full(row) }));

// ---- 3. The Ink Shore (a King's format) ----------------------------------------------------------------------------

/**
 * A flat shore with a low ledge at each end; the Gaze raises three black-card pillars from the floor (1 wide, 3 tall)
 * to hide behind, sunk again after the beam.
 */
export const SHORE = {
  perches: [[40, 4, 9], [40, 56, 61]] as readonly Perch[],
  horror: { x: 46, y: FLAT.floorRow - 1 },
  /** The pillars' columns (interior) and height (tiles, standing on the floor). */
  pillars: { xs: [16, 33, 50] as readonly number[], h: 3 },
} as const;
