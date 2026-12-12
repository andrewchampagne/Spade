/**
 * The VOID content pack (Phase 3 stream VOID; brief: docs/phases/PHASE_3_VOID.md). Registered by
 * `src/content/packs.ts`. Pure except *.view.ts(x).
 * - `biome.ts`: the Void biome (black card stock edged in gilt; the arena view paints each card's sky).
 * - `levels.ts`: the four Void cards, card layout: the three chambers (one flat floor, perches) and GOD (the table).
 * - `chambers.ts`: the three chambers dealt in order before the God (the user, 2026-12-11: the courts' formats in
 *   sequence): `bishop.ts` the Void Bishop's trial (a Jack's), `cultist.ts` the Void Cultist (a Queen's), `horror.ts` the
 *   Void Horror (a King's); `beat.ts` their room beats.
 * - `god.ts`: the God of Spades; `hazards.ts`: the stage manager, the Hellfire volley, the pyre; `cues.ts`: his sounds.
 */
import type { ContentPack } from '../../schema/index.ts';
import { BISHOP_CUES, BISHOP_DEF } from './bishop.ts';
import { VOID_BIOME } from './biome.ts';
import { CULTIST_CUES, CULTIST_DEF } from './cultist.ts';
import { GOD_CUES } from './cues.ts';
import { GOD_DEF } from './god.ts';
import { HORROR_CUES, HORROR_DEF } from './horror.ts';
import { VOID_HAZARDS } from './hazards.ts';
import { VOID_LEVELS } from './levels.ts';

const voidPack: ContentPack = {
  id: 'void',
  levels: VOID_LEVELS,
  biomes: [VOID_BIOME],
  bosses: [GOD_DEF as never, BISHOP_DEF as never, CULTIST_DEF as never, HORROR_DEF as never],
  enemies: VOID_HAZARDS,
  cues: [...GOD_CUES, ...BISHOP_CUES, ...CULTIST_CUES, ...HORROR_CUES],
};

export default voidPack;
