/**
 * The HEARTS content pack (Phase 3 stream HEARTS; brief: docs/phases/PHASE_3_HEARTS.md, the user's 2026-12-09 direction
 * in progress/P3-HEARTS.md). Registered by `src/content/packs.ts`. Pure except *.view.ts(x). ♥ The Heartwood (biome
 * `H`): colossal trees at sunset over flat forest floors, and its beasts.
 */
import type { ContentPack } from '../../schema/index.ts';
import { HEARTS_BIOME } from './biome.ts';
import { HEARTS_CUES } from './cues.ts';
import { HEARTS_ENEMIES } from './enemies/index.ts';
import L2H from './levels/2H.ts';
import L3H from './levels/3H.ts';
import L4H from './levels/4H.ts';

const hearts: ContentPack = {
  id: 'hearts',
  biomes: [HEARTS_BIOME],
  enemies: HEARTS_ENEMIES,
  cues: HEARTS_CUES,
  levels: [L2H, L3H, L4H],
};

export default hearts;
