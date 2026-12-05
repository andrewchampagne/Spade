/**
 * The BAZAAR content pack (Phase 3 stream BAZAAR; brief: docs/phases/PHASE_3_BAZAAR.md). Registered by
 * `src/content/packs.ts`. Pure except *.view.ts(x).
 * - P3-BZ-T01: Motley's tent (`JK1`, `JK2`, `JK*` and their biomes `bazaar-red|black|loki`), Motley, the shop and
 *   reel cues. Overlays, the stall dressing and VFX live in `index.view.tsx`.
 * - P3-BZ-T08–T10: the Ace sanctum (`AC`, `AD`, `AH`, `AS`: one layout, biome `sanctum-<S>` or the suit's), its
 *   keeper and its cues (the two sips, the drain, the chest).
 */
import type { ContentPack, EnemyDef } from '../../schema/index.ts';
import { BAZAAR_CUES } from './cues.ts';
import { SANCTUM_CUES } from './sanctum/cues.ts';
import { KEEPERS } from './sanctum/keeper.ts';
import { SANCTUM_LEVELS } from './sanctum/levels.ts';
import { SHOP_BIOMES } from './shop/biomes.ts';
import { SHOP_LEVELS } from './shop/levels.ts';
import { MOTLEYS } from './shop/motley.ts';

const bazaar: ContentPack = {
  id: 'bazaar',
  levels: [...SHOP_LEVELS, ...SANCTUM_LEVELS],
  biomes: SHOP_BIOMES,
  enemies: [...MOTLEYS, ...KEEPERS] as unknown as readonly EnemyDef<never>[],
  cues: [...BAZAAR_CUES, ...SANCTUM_CUES],
};

export default bazaar;
