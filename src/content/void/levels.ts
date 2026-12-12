/**
 * The four Void cards (VOID stream; DESIGN_BIBLE §5, §15), all **card layout** as the user asked: landscape 70×50 in
 * the gilt frame, 66×46 interiors, Nil dropping in at the top-left nook and leaving by the bottom-right one.
 *
 * - V-BISHOP, V-CULTIST, V-HORROR: the three chambers, dealt in order (`chambers.ts`, the user 2026-12-11: the courts'
 *   formats in sequence): one black-card floor across the bottom under open void (':' air, so the arena view's sky
 *   shows; the user, 2026-12-08: "flat but with the textures"), the exit nook a dip at its right end, the stage manager
 *   out of reach near the top, one-way perches. V-BISHOP is a Jack's trial (the ring, its four waves, the watch gate
 *   sealed in the floor); V-CULTIST a Queen's room (four candle perches); V-HORROR a King's shore (two ledges).
 * - GOD: the Dealer's table: a black card slab floating at the top of the card over the abyss and its void-fire sea;
 *   the God hovers over it. The way out is a short pit at the slab's right end floored with gold gates, over a chute
 *   down to the exit nook; the gates stay shut until his defeat (`spec.ts` TABLE.chute). Phase 3 adds five card
 *   platforms and sets the slab burning.
 * Pure.
 */
import type { LevelDef } from '../../schema/index.ts';
import { CHOIR, CIRCLE, SHORE, TRIAL, type Perch } from './chambers.ts';
import { FLAT, IH, IW, inNook, TABLE } from './spec.ts';

type Grid = string[][];

/** A grid from `fill`, the corner nooks left '.' (the card layout's rule). */
const make = (fill: (x: number, y: number) => string): Grid => Array.from({ length: IH }, (_, y) => Array.from({ length: IW }, (_, x) => (inNook(x, y) ? '.' : fill(x, y))));
const rows = (g: Grid): string[] => g.map((r) => r.join(''));

/** The God's table over the abyss. */
export function godTable(): string[] {
  const { top, bottom, chute, fireRow } = TABLE;
  const g = make((x, y) => {
    if (y < top) return ':';
    if (y <= bottom) return x < chute.x0 ? '#' : y === chute.gateRow ? '!' : ':';
    if (x === chute.wall) return '#';
    if (x > chute.wall) return ':';
    return y >= fireRow ? '~' : ':';
  });
  return rows(g);
}

const stage = (x: number, y: number, id = 'void-stage') => ({ id, x, y });

/** A chamber's grid: the flat floor, its one-way perches, and any extra cells ([x, y, glyph]). */
function chamber(perches: readonly Perch[], extra: readonly (readonly [number, number, string])[] = []): string[] {
  const g = make((_x, y) => (y >= FLAT.floorRow ? '#' : ':'));
  for (const [y, x0, x1] of perches) for (let x = x0; x <= x1; x++) g[y]![x] = '=';
  for (const [x, y, c] of extra) g[y]![x] = c;
  return rows(g);
}

const stageHere = stage(FLAT.stage.x, FLAT.stage.y);

/** Chamber 1, the Bishop's trial (a Jack's format): the ring and its four waves; the watch gate sealed in the floor. */
const BISHOP: LevelDef = {
  id: 'V-BISHOP',
  name: 'The Unlit Nave',
  biome: 'void',
  grid: chamber(TRIAL.perches, [[TRIAL.gate.x, TRIAL.gate.y, '!']]),
  legend: {},
  entities: [{ id: 'v-bishop', x: TRIAL.bishop.x, y: TRIAL.bishop.y }, stageHere],
  arenas: [{ id: 'choir', rect: TRIAL.ring, trigger: 'enter', waves: CHOIR.map((w) => w.map(([enemy, x, y, delay]) => ({ enemy, x, y, delay }))) }],
  notes:
    'Chamber 1 of the Void hand, a Jack\'s swarm trial (the user, 2026-12-11). The sky: a drowned cathedral of black cards, ' +
    'gold candle smoke. Step into the ring and the Hollow Choir sings the four suits back, wave by wave, while the Void Bishop ' +
    'presides, warded, calling down Pillars of Judgment; when the last falls he sinks to the floor: strike him to end it.',
};

/** Chamber 2, the Candle Circle (a Queen's format): four candle perches; the Cultist on the floor. */
const CULTIST: LevelDef = {
  id: 'V-CULTIST',
  name: 'The Candle Circle',
  biome: 'void',
  grid: chamber(CIRCLE.perches),
  legend: {},
  entities: [{ id: 'v-cultist', x: CIRCLE.cultist.x, y: CIRCLE.cultist.y }, stageHere],
  notes:
    'Chamber 2 of the Void hand, a Queen\'s duel (the user, 2026-12-11). The sky: a ring of blood-red candles turning far ' +
    'off. The Thousand-Masked stalks the floor between four candles and strikes like the court Queens: a streak, a flurry, ' +
    'a blink through candle smoke, a fan of daggers.',
};

/** Chamber 3, the Ink Shore (a King's format): a flat shore, a ledge at each end; the Gaze raises its pillars. */
const HORROR: LevelDef = {
  id: 'V-HORROR',
  name: 'The Ink Shore',
  biome: 'void',
  grid: chamber(SHORE.perches),
  legend: {},
  entities: [{ id: 'v-horror', x: SHORE.horror.x, y: SHORE.horror.y }, stageHere],
  notes:
    'Chamber 3 of the Void hand, a King\'s fight (the user, 2026-12-11). The sky: a black hole, violet eyes opening in the ' +
    'deep. That Which Sleeps, a gaunt humanoid horror, wades out of the ink: claw slams to jump, sweeps, and the Gaze, a ' +
    'beam to hide from behind the pillars it raises; phase 2 plays each move twice.',
};

export const VOID_LEVELS: readonly LevelDef[] = [
  BISHOP,
  CULTIST,
  HORROR,
  {
    id: 'GOD',
    name: "The Dealer's Table",
    biome: 'void',
    grid: godTable(),
    legend: {},
    entities: [{ id: 'god', x: TABLE.god.x, y: TABLE.god.spawnY }, stage(TABLE.stage.x, TABLE.stage.y, 'god-stage')],
    // The God's 176×200 sheet stands ~200 px over the slab: the view frames 48 px higher so his hood and the Deal's
    // card stay clear of the boss bar (the user's OK, 2026-12-12).
    cameraLift: 48,
    // The chute's arena, empty: it only puts the exit gates on an arena edge (the validator's rule). Nil can enter it
    // only once the God has fallen; it locks and clears at once (a clang, the clear flourish).
    arenas: [{ id: 'chute', rect: { x: TABLE.chute.x0, y: TABLE.chute.gateRow + 1, w: TABLE.chute.x1 - TABLE.chute.x0 + 1, h: IH - TABLE.chute.gateRow - 1 }, trigger: 'enter', waves: [] }],
    notes:
      'The God of Spades (§15.2). Landmark: the Dealer himself, colossal and faint behind the table, his ember eyes ' +
      'watching. Signature: the black-card slab floating over the abyss; the Flip throws Nil onto the card\'s gilt ' +
      'ceiling; The Last Hand deals five card platforms and sets the slab burning. The exit chute opens on his defeat.',
  },
];
