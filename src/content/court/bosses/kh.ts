/**
 * K♥'s boss content (SCAFFOLD; the K♥ builder owns this file): the Heartwood King's `BossDef`, its minions and cues.
 * `./index.ts` spreads these lists into the court pack. Pure.
 */
import type { BossDef, CueDef, EnemyDef } from '../../../schema/index.ts';

export const KH_CONTENT: {
  readonly bosses: readonly BossDef<never>[];
  readonly enemies: readonly EnemyDef<never>[];
  readonly cues: readonly CueDef[];
} = { bosses: [], enemies: [], cues: [] };
