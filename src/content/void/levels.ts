/**
 * The four Void cards (VOID stream; DESIGN_BIBLE §5, §15), all **card layout** as the user asked: landscape 70×50 in
 * the gilt frame, 66×46 interiors, Nil dropping in at the top-left nook and leaving by the bottom-right one.
 *
 * - V-BISHOP, V-CULTIST, V-HORROR: flat, as the user asked ("just make them flat but with the textures"): one black-card
 *   floor across the bottom under open void (':' air, so the arena view's sky shows), the exit nook a dip at its right
 *   end, the stage manager out of reach near the top. Their bosses spawn by the framework's hook (still the test boss).
 * - GOD: the Dealer's table: a black card slab floating at the top of the card over the abyss and its void-fire sea;
 *   the God hovers over it. The way out is a short pit at the slab's right end floored with gold gates, over a chute
 *   down to the exit nook; the gates stay shut until his defeat (`spec.ts` TABLE.chute). Phase 3 adds five card
 *   platforms and sets the slab burning.
 * Pure.
 */
import type { LevelDef } from '../../schema/index.ts';
import { FLAT, IH, IW, inNook, TABLE } from './spec.ts';

type Grid = string[][];

/** A grid from `fill`, the corner nooks left '.' (the card layout's rule). */
const make = (fill: (x: number, y: number) => string): Grid => Array.from({ length: IH }, (_, y) => Array.from({ length: IW }, (_, x) => (inNook(x, y) ? '.' : fill(x, y))));
const rows = (g: Grid): string[] => g.map((r) => r.join(''));

/** A flat Void floor under open void. */
export function flatArena(): string[] {
  return rows(make((_x, y) => (y >= FLAT.floorRow ? '#' : ':')));
}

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

const flat = (id: 'V-BISHOP' | 'V-CULTIST' | 'V-HORROR', name: string, notes: string): LevelDef => ({
  id,
  name,
  biome: 'void',
  grid: flatArena(),
  legend: {},
  entities: [stage(FLAT.stage.x, FLAT.stage.y)],
  notes,
});

export const VOID_LEVELS: readonly LevelDef[] = [
  flat('V-BISHOP', 'The Unlit Nave', 'Flat for now (the user, 2026-12-08). The sky: a drowned cathedral of black cards, gold candle smoke.'),
  flat('V-CULTIST', 'The Candle Circle', 'Flat for now (the user, 2026-12-08). The sky: a ring of blood-red candles turning far off.'),
  flat('V-HORROR', 'The Ink Shore', 'Flat for now (the user, 2026-12-08). The sky: teal eyes opening in the deep.'),
  {
    id: 'GOD',
    name: "The Dealer's Table",
    biome: 'void',
    grid: godTable(),
    legend: {},
    entities: [{ id: 'god', x: TABLE.god.x, y: TABLE.god.upY - 1 }, stage(TABLE.stage.x, TABLE.stage.y, 'god-stage')],
    // The chute's arena, empty: it only puts the exit gates on an arena edge (the validator's rule). Nil can enter it
    // only once the God has fallen; it locks and clears at once (a clang, the clear flourish).
    arenas: [{ id: 'chute', rect: { x: TABLE.chute.x0, y: TABLE.chute.gateRow + 1, w: TABLE.chute.x1 - TABLE.chute.x0 + 1, h: IH - TABLE.chute.gateRow - 1 }, trigger: 'enter', waves: [] }],
    notes:
      'The God of Spades (§15.2). Landmark: the Dealer himself, colossal and faint behind the table, his ember eyes ' +
      'watching. Signature: the black-card slab floating over the abyss; the Flip throws Nil onto the card\'s gilt ' +
      'ceiling; The Last Hand deals five card platforms and sets the slab burning. The exit chute opens on his defeat.',
  },
];
