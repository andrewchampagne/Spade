/**
 * The VOID content pack (Phase 3 stream VOID; brief: docs/phases/PHASE_3_VOID.md). Registered by
 * `src/content/packs.ts`. Pure except *.view.ts(x).
 * - `biome.ts`: the Void biome (black card stock edged in gilt; the arena view paints each card's sky).
 * - `levels.ts`: the four Void cards, card layout: V-BISHOP, V-CULTIST, V-HORROR (flat for now) and GOD (the table).
 * - `god.ts`: the God of Spades; `hazards.ts`: the stage manager, the Hellfire volley, the pyre; `cues.ts`: his sounds.
 * The three Void bosses are not built yet: their cards play the framework's test boss under their names.
 */
import type { ContentPack } from '../../schema/index.ts';
import { VOID_BIOME } from './biome.ts';
import { GOD_CUES } from './cues.ts';
import { GOD_DEF } from './god.ts';
import { VOID_HAZARDS } from './hazards.ts';
import { VOID_LEVELS } from './levels.ts';

const voidPack: ContentPack = {
  id: 'void',
  levels: VOID_LEVELS,
  biomes: [VOID_BIOME],
  bosses: [GOD_DEF as never],
  enemies: VOID_HAZARDS,
  cues: GOD_CUES,
};

export default voidPack;
