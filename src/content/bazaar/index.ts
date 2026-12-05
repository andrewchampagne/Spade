/**
 * The BAZAAR content pack (Phase 3 stream BAZAAR; brief: docs/phases/PHASE_3_BAZAAR.md). Registered by
 * `src/content/packs.ts`. Pure except *.view.ts(x).
 * - P3-BZ-T01: Motley's tent (`JK1`, `JK2`, `JK*` and their biomes `bazaar-red|black|loki`), Motley, the shop and
 *   reel cues. P3-BZ-T04–T06: the Maul, Darts and Rapier (`weapons/`) and their `weapon.<id>.*` cues. Overlays, the stall dressing and VFX live in `index.view.tsx`.
 */
import type { ContentPack, EnemyDef } from '../../schema/index.ts';
import { BAZAAR_CUES } from './cues.ts';
import { SHOP_BIOMES } from './shop/biomes.ts';
import { SHOP_LEVELS } from './shop/levels.ts';
import { MOTLEYS } from './shop/motley.ts';
import { WEAPON_CUES } from './weapons/cues.ts';
import { BAZAAR_WEAPONS } from './weapons/index.ts';

const bazaar: ContentPack = {
  id: 'bazaar',
  levels: SHOP_LEVELS,
  biomes: SHOP_BIOMES,
  enemies: MOTLEYS as unknown as readonly EnemyDef<never>[],
  cues: [...BAZAAR_CUES, ...WEAPON_CUES],
  weapons: BAZAAR_WEAPONS,
};

export default bazaar;
