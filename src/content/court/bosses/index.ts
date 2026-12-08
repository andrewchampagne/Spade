/**
 * BOSSES stream entry: everything the court bosses register (BossDefs, their minions, cues). Owned by the BOSSES stream.
 */
import type { BossDef, CueDef, EnemyDef } from '../../../schema/index.ts';

export const BOSS_CONTENT: {
  readonly bosses: readonly BossDef<never>[];
  readonly enemies: readonly EnemyDef<never>[];
  readonly cues: readonly CueDef[];
} = { bosses: [], enemies: [], cues: [] };
