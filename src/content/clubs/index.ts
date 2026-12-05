/**
 * The CLUBS content pack (Phase 3 stream CLUBS; brief: docs/phases/PHASE_3_CLUBS.md). Registered by
 * `src/content/packs.ts`. Pure except *.view.ts(x).
 */
import type { ContentPack } from '../../schema/index.ts';
import { CLUBS_BIOME } from './biome.ts';

const clubs: ContentPack = {
  id: 'clubs',
  biomes: [CLUBS_BIOME],
};

export default clubs;
