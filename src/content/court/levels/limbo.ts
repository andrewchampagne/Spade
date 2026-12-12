/**
 * Limbo, the 7s' boss room (the user, 2026-12-12: "the 7 levels instead have you boss fight a dude ... make the
 * background black and white like some weird simplified undertale arena where its just white and black platforms, kind
 * of like a state of limbo"). All four 7s (7♣ 7♠ 7♦ 7♥) are the same room, outside every suit's biome: the court
 * footprint (`../arenaSpec.ts`: 48 × 24, the drop-in `S` at the left, the index gate `E` at the right, a flat floor for
 * his lunges and the slabs), and four floating slabs set symmetrically, two low at the ends and two high in the middle
 * (the Limbo Lines' low slabs pass under them, the high ones sweep them). The room view (`../arena/limbo.view.ts`) paints
 * the limbo itself: a white void with black slabs, inverting to a black void with white slabs at phase 2.
 * No seals: the Shade is the 7's objective (the exit opens when he falls). Pure.
 */
import type { LevelDef } from '../../../schema/index.ts';
import { INTERIOR } from '../arenaSpec.ts';
import { SHADE_ID } from '../bosses/shade.ts';
import { hall, perch, rows, STAGE_X } from './rooms.ts';

/** The four 7s. */
export const LIMBO_CARDS = ['7C', '7S', '7D', '7H'] as const;

function limboGrid(): string[] {
  const g = hall();
  perch(g, 16, 5, 11);
  perch(g, 16, 36, 42);
  perch(g, 12, 14, 19);
  perch(g, 12, 28, 33);
  return rows(g);
}

const room = (id: (typeof LIMBO_CARDS)[number]): LevelDef => ({
  id,
  name: 'Limbo',
  shape: 'arena',
  biome: 'court-limbo',
  grid: limboGrid(),
  legend: {},
  entities: [{ id: SHADE_ID, x: INTERIOR.boss.x, y: INTERIOR.boss.y }, { id: 'court-stage', x: STAGE_X, y: 0 }],
  notes:
    'Shape: arena (a boss room). Landmark: limbo, a white void of black slabs that inverts to black and white at phase 2. ' +
    'Signature: the Shade, fast and menacing (Rend, Hands Below, Eyes in the Dark, Limbo Lines); no seals, the exit ' +
    'opens when he falls. Flat floor for his lunges and the slabs; two low perches at the ends, two high in the middle.',
});

export const LIMBO_LEVELS: readonly LevelDef[] = LIMBO_CARDS.map(room);
