/**
 * Limbo, the 7s' boss room (the user, 2026-12-12: "the 7 levels instead have you boss fight a dude ... make the
 * background black and white like some weird simplified undertale arena where its just white and black platforms, kind
 * of like a state of limbo"; then "can you remove the platforms"). All four 7s (7♣ 7♠ 7♦ 7♥) are the same room, outside
 * every suit's biome: the court footprint (`../arenaSpec.ts`: 48 × 24, the drop-in `S` at the left, the index gate `E`
 * at the right) and nothing else, one flat floor between the walls for his lunges, his flurries and the slabs. The room
 * view (`../arena/limbo.view.ts`) paints the limbo itself: a white void over a black floor, inverting to a black void
 * over a white floor at phase 2. No seals: the Shade is the 7's objective (the exit opens when he falls). Pure.
 */
import type { LevelDef } from '../../../schema/index.ts';
import { INTERIOR } from '../arenaSpec.ts';
import { SHADE_ID } from '../bosses/shade.ts';
import { hall, rows, STAGE_X } from './rooms.ts';

/** The four 7s. */
export const LIMBO_CARDS = ['7C', '7S', '7D', '7H'] as const;

const room = (id: (typeof LIMBO_CARDS)[number]): LevelDef => ({
  id,
  name: 'Limbo',
  shape: 'arena',
  biome: 'court-limbo',
  grid: rows(hall()),
  legend: {},
  entities: [{ id: SHADE_ID, x: INTERIOR.boss.x, y: INTERIOR.boss.y }, { id: 'court-stage', x: STAGE_X, y: 0 }],
  notes:
    'Shape: arena (a boss room). Landmark: limbo, a white void over a black floor that inverts to black over white at ' +
    'phase 2. Signature: the Shade, fast and menacing (Rend, Flurry, Hands Below, Eyes in the Dark, Limbo Lines); no ' +
    'seals, the exit opens when he falls. No platforms (the user): one flat floor wall to wall.',
});

export const LIMBO_LEVELS: readonly LevelDef[] = LIMBO_CARDS.map(room);
