/**
 * K♥ The Elder Grove (`KH`): the Heartwood King's room (the user, 2026-12-10: "also make the king for hearts"). The King
 * footprint (`../arenaSpec.ts`, the same hall as `KC`/`KS`/`KD`) in a clearing among colossal trees at sunset: a long,
 * flat floor of leaf litter (the lane the shockwaves and the Wild Hunt's spirits run along), three one-way root-bough
 * perches (a low one at each end, a high one in the middle: out of the spirits' lane, under the falling boughs), no
 * lanterns (the canopy's sun shafts and the fireflies are the room view's, `../arena/kh.view.ts`). The boss is placed by
 * id at the King's spot, the stage manager in its ceiling pocket. Pure.
 */
import type { LevelDef } from '../../../schema/index.ts';
import { INTERIOR } from '../arenaSpec.ts';
import { hall, perch, rows, STAGE_X } from './rooms.ts';

function elderGrove(): string[] {
  const g = hall();
  perch(g, 16, 6, 11);
  perch(g, 12, 20, 27);
  perch(g, 16, 36, 41);
  return rows(g);
}

export const KH: LevelDef = {
  id: 'KH',
  name: 'The Elder Grove',
  biome: 'court-kh',
  grid: elderGrove(),
  legend: {},
  entities: [{ id: 'heartwood-king', x: INTERIOR.boss.x, y: INTERIOR.boss.y }, { id: 'court-stage', x: STAGE_X, y: 0 }],
  notes:
    'K♥, the Heartwood King. Landmark: a clearing among colossal trees at sunset, god-rays through the canopy. ' +
    'Signature: the Wild Hunt\'s ember wolf-spirits racing along the flat floor; phase 2 the canopy burns and boughs fall. ' +
    'Flat floor for shockwaves and spirits, perches low at both ends and high in the middle.',
};
