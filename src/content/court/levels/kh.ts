/**
 * K♥ the Heartwood King's room (`KH`): the King footprint (`../arenaSpec.ts`, the same hall as `KC`/`KS`/`KD`) on the
 * Heartwood (the user, 2026-12-10: "also make the king for hearts"). SCAFFOLD: a plain hall with the stage manager;
 * until `heartwood-king` is registered the framework fights the test boss here. The K♥ builder fills this file, the
 * biome (`../biomes.kh.ts`), the boss content (`../bosses/kh.ts`) and the room view (`../arena/kh.view.ts`). Pure.
 */
import type { LevelDef } from '../../../schema/index.ts';
import { hall, lamp, perch, rows, STAGE_X } from './rooms.ts';

function heartwoodHall(): string[] {
  const g = hall();
  perch(g, 16, 6, 11);
  perch(g, 12, 20, 27);
  perch(g, 16, 35, 40);
  for (const x of [12, 35]) lamp(g, x);
  return rows(g);
}

export const KH: LevelDef = {
  id: 'KH',
  name: 'The Elder Grove',
  biome: 'court-kh',
  grid: heartwoodHall(),
  legend: { l: 'lantern' },
  entities: [{ id: 'court-stage', x: STAGE_X, y: 0 }],
  notes: 'K♥ scaffold: the King footprint with three perches; the K♥ builder replaces it.',
};
