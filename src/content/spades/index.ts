/**
 * The SPADES content pack (Phase 3 stream SPADES; brief: docs/phases/PHASE_3_SPADES.md). Registered by
 * `src/content/packs.ts`. Pure except *.view.ts(x). The ♠ Pale Firmament: its biome `S`, the heavy-hitter roster
 * (`enemies/index.ts`; progress/P3-SPADES.md's roster table), the cues, the number levels (`levels/index.ts`), the
 * `firmament-*` props (`props.ts`) and the Ace sanctum skin (`sanctum-S`, `fountain-basin-S`).
 */
import type { ContentPack } from '../../schema/index.ts';
import { SPADES_BIOME, SPADES_SANCTUM_BIOME } from './biome.ts';
import { SPADES_CUES } from './cues.ts';
import { SPADES_ENEMIES } from './enemies/index.ts';
import { SPADES_LEVELS } from './levels/index.ts';
import { SPADES_PROPS } from './props.ts';

const spades: ContentPack = {
  id: 'spades',
  biomes: [SPADES_BIOME, SPADES_SANCTUM_BIOME],
  enemies: SPADES_ENEMIES,
  props: SPADES_PROPS,
  cues: SPADES_CUES,
  levels: SPADES_LEVELS,
};

export default spades;
