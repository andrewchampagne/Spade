/**
 * The Jacks' swarm trials: the CONTRACT between the trial levels (`levels/trials.ts`), the Trial Seal's brain
 * (`bosses/trial.ts`) and the trial rooms (`arena/trial.view.ts`). Pure.
 *
 * The user (2026-12-10): "make the jack a swarming trial chamber thats a very open, epic platform, with almost a genshin
 * impact type feel. use similar bold particles and lighting/shaders as the others."
 *
 * One footprint for all four (interior tiles, x right, y DOWN):
 *   64 × 24 · no walls, no ceiling (the card's bound is the edge: open sky) · a 3-row floor (rows 21–23) · one-way
 *   perches in three tiers (rows 17, 14, 11) climbing toward the centre from both sides · `S` at the far left, outside
 *   the trial ring · the Seal placed at the centre (it floats up to watch, between the top perches, low enough that the
 *   camera keeps it in view from the floor) · `E` at the right end (its 3×4 doorway, x 60–62, rows 17–20, stays clear).
 * The ring (the arena rect) starts 4 tiles in: step into it and the trial begins. Four waves, each when the last is dead.
 * The watch gate: one '!' cell sealed inside the floor on the ring's bottom edge (closed while the trial runs, open before
 * and after); the Seal reads it with `ctx.solid` to know the trial is won. The stage manager's pocket is sealed in the
 * floor too (the open sky has no ceiling cap to hide it in).
 */
import { FRAME } from './arenaSpec.ts';

export const TRIAL = {
  w: 64,
  h: 24,
  floorRow: 21,
  start: { x: 2, y: 20 },
  seal: { x: 32, y: 20 },
  exit: { x: 61, y: 20 },
  /** The trial ring (interior tiles): the whole room right of the drop-in, down into the floor's middle row. */
  ring: { x: 4, y: 0, w: 60, h: 23 },
  /** The watch gate (interior): on the ring's bottom edge, walled in by the floor on every side. */
  gate: { x: 40, y: 22 },
  /** The stage manager's sealed pocket (interior), in the floor's bottom row. */
  stage: { x: 24, y: 23 },
  /** One-way perches: [row, x0, x1] (inclusive). 4 tiles up from the floor, then 3 per tier, ≤ 3 across: the base kit. */
  perches: [
    [17, 6, 11], [17, 27, 36], [17, 52, 57],
    [14, 13, 18], [14, 45, 50],
    [11, 21, 26], [11, 37, 42],
  ] as readonly (readonly [number, number, number])[],
} as const;

/** The trial room in FULL-GRID tiles (what `Actor.x/y` and `ctx.solid` use). */
export const TRIAL_GRID = {
  centerX: FRAME + TRIAL.w / 2,
  floorY: FRAME + TRIAL.floorRow,
  gate: { x: FRAME + TRIAL.gate.x, y: FRAME + TRIAL.gate.y },
  /** The Seal's watch: feet this many tiles above the floor line while the trial runs; just above it once won. */
  watch: 12,
  rest: 0.75,
} as const;

/** One spawn: enemy id, interior cell (an air cell; grounded enemies stand on the tile below), ticks into the wave. */
export type Spawn = readonly [id: string, x: number, y: number, delay: number];

const FLOOR = 20;
/** A spawn on the floor. */
const F = (id: string, x: number, delay: number): Spawn => [id, x, FLOOR, delay];
/** A spawn on a perch: P(id, perch index in `TRIAL.perches`, delay), standing at the perch's middle. */
const P = (id: string, i: number, delay: number): Spawn => {
  const [y, x0, x1] = TRIAL.perches[i]!;
  return [id, Math.round((x0 + x1) / 2), y - 1, delay];
};
/** A spawn in the air (flitters). */
const A = (id: string, x: number, y: number, delay: number): Spawn => [id, x, y, delay];

/** The first wave waits out the title card (1.25 s + the 0.6 s spawn glow); later waves breathe 0.5 s first. */
const OPEN = 150;
const NEXT = 60;

export interface TrialDef {
  /** The card / level id. */
  readonly card: 'JC' | 'JS' | 'JD' | 'JH';
  readonly suit: 'C' | 'S' | 'D' | 'H';
  /** The Seal's boss id and title-card name. */
  readonly boss: string;
  readonly title: string;
  /** The room's name (the level's). */
  readonly room: string;
  /** The waves, in order. */
  readonly waves: readonly (readonly Spawn[])[];
}

/**
 * The four trials (suit rosters by id only, the built enemies: `src/content/roster.ts`). Each: a crawler swarm, then
 * flyers join, then ranged on the perches with a warden, then the suit's Elite (♥ has none built: a full pack instead).
 */
export const TRIALS: readonly TrialDef[] = [
  {
    card: 'JC', suit: 'C', boss: 'trial-of-lanterns', title: 'The Trial of Lanterns', room: 'The Skylantern Vault',
    waves: [
      [F('glowmite', 12, OPEN), F('glowmite', 52, OPEN + 10), F('sporeling', 20, OPEN + 30), F('sporeling', 44, OPEN + 40), F('tallow-pilgrim', 28, OPEN + 70), F('glowmite', 38, OPEN + 80)],
      [A('wisp', 14, 9, NEXT), A('wisp', 50, 9, NEXT + 20), F('glowmite', 8, NEXT + 30), F('glowmite', 56, NEXT + 30), F('tallow-pilgrim', 22, NEXT + 60), F('tallow-pilgrim', 42, NEXT + 70), A('wisp', 32, 12, NEXT + 90)],
      [P('lantern-monk', 3, NEXT), P('lantern-monk', 4, NEXT + 20), F('candlewarden', 32, NEXT + 50), F('sporeling', 14, NEXT + 70), F('sporeling', 50, NEXT + 80), A('wisp', 22, 6, NEXT + 100), A('wisp', 42, 6, NEXT + 110)],
      [F('glowmite', 10, NEXT), F('glowmite', 54, NEXT + 10), A('wisp', 18, 8, NEXT + 30), A('wisp', 46, 8, NEXT + 40), P('lantern-monk', 5, NEXT + 60), F('lantern-revenant', 32, NEXT + 110)],
    ],
  },
  {
    card: 'JS', suit: 'S', boss: 'trial-of-clouds', title: 'The Trial of Clouds', room: 'The Cloudspire Ring',
    waves: [
      [F('inkling', 12, OPEN), F('inkling', 52, OPEN + 10), F('gravedigger', 20, OPEN + 30), F('gravedigger', 44, OPEN + 40), F('inkling', 28, OPEN + 70), F('gravedigger', 38, OPEN + 80)],
      [A('wraith', 14, 9, NEXT), A('wraith', 50, 9, NEXT + 20), F('inkling', 8, NEXT + 30), F('inkling', 56, NEXT + 30), F('gravedigger', 22, NEXT + 60), F('gravedigger', 42, NEXT + 70), A('archangel', 32, 13, NEXT + 90)],
      [P('scythe-acolyte', 3, NEXT), P('scythe-acolyte', 4, NEXT + 20), F('bell-warden', 32, NEXT + 50), F('inkling', 14, NEXT + 70), F('inkling', 50, NEXT + 80), A('wraith', 22, 6, NEXT + 100), A('wraith', 42, 6, NEXT + 110)],
      [F('inkling', 10, NEXT), F('inkling', 54, NEXT + 10), A('archangel', 18, 7, NEXT + 30), A('wraith', 46, 8, NEXT + 40), P('scythe-acolyte', 6, NEXT + 60), F('hollow-reaper', 32, NEXT + 110)],
    ],
  },
  {
    card: 'JD', suit: 'D', boss: 'trial-of-steel', title: 'The Trial of Steel', room: 'The Gilded Lists',
    waves: [
      [F('squire', 12, OPEN), F('squire', 52, OPEN + 10), F('brigand', 20, OPEN + 30), F('brigand', 44, OPEN + 40), F('squire', 28, OPEN + 70), F('brigand', 38, OPEN + 80)],
      [A('war-hawk', 14, 9, NEXT), A('war-hawk', 50, 9, NEXT + 20), F('squire', 8, NEXT + 30), F('squire', 56, NEXT + 30), F('brigand', 22, NEXT + 60), F('brigand', 42, NEXT + 70), A('war-hawk', 32, 12, NEXT + 90)],
      [P('longbow-archer', 3, NEXT), P('longbow-archer', 4, NEXT + 20), F('shieldbearer', 32, NEXT + 50), F('squire', 14, NEXT + 70), F('squire', 50, NEXT + 80), A('war-hawk', 22, 6, NEXT + 100), A('war-hawk', 42, 6, NEXT + 110)],
      [F('brigand', 10, NEXT), F('brigand', 54, NEXT + 10), A('war-hawk', 18, 8, NEXT + 30), A('war-hawk', 46, 8, NEXT + 40), P('longbow-archer', 5, NEXT + 60), F('knight-errant', 32, NEXT + 110)],
    ],
  },
  {
    card: 'JH', suit: 'H', boss: 'trial-of-the-hunt', title: 'The Trial of the Hunt', room: 'The Canopy Ring',
    waves: [
      [F('duskwolf', 12, OPEN), F('duskwolf', 52, OPEN + 10), F('duskwolf', 22, OPEN + 40), F('duskwolf', 42, OPEN + 50), F('duskwolf', 32, OPEN + 90)],
      [F('tuskboar', 8, NEXT), F('tuskboar', 56, NEXT + 20), A('hornowl', 18, 8, NEXT + 40), A('hornowl', 46, 8, NEXT + 50), F('duskwolf', 24, NEXT + 70), F('duskwolf', 40, NEXT + 80)],
      [P('cinderback', 3, NEXT), P('cinderback', 4, NEXT + 20), F('tuskboar', 14, NEXT + 50), F('tuskboar', 50, NEXT + 60), F('duskwolf', 26, NEXT + 80), F('duskwolf', 38, NEXT + 90)],
      [F('tuskboar', 10, NEXT), F('tuskboar', 54, NEXT + 10), F('duskwolf', 20, NEXT + 40), F('duskwolf', 44, NEXT + 50), A('hornowl', 32, 13, NEXT + 70), P('cinderback', 6, NEXT + 80), F('duskwolf', 32, NEXT + 110)],
    ],
  },
];

/** Enemies a trial spawns in all (the Seal drains its bar by kills against this). */
export const trialTotal = (t: TrialDef): number => t.waves.reduce((n, w) => n + w.length, 0);

export const trialFor = (card: string): TrialDef | undefined => TRIALS.find((t) => t.card === card);
