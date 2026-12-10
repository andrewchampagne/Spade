/**
 * The COURT content pack (brief: docs/phases/PHASE_3_COURT.md). Registered by `src/content/packs.ts`. Pure except
 * *.view.ts. Two streams fill it (progress/P3-COURT.md): BOSSES own `bosses/**` (the three Kings, their minions and
 * cues); ARENAS own `levels/**`, `biomes.ts` and `arena/**` (the three King rooms, their backdrops, lighting and
 * shaders). They meet only in `arenaSpec.ts` and `beats.ts`.
 */
import type { ContentPack } from '../../schema/index.ts';
import { BIOMES } from './biomes.ts';
import { BOSS_CONTENT } from './bosses/index.ts';
import { COURT_STAGE } from './arena/stage.ts';
import { CHAMBER_PROPS } from './chamberSpec.ts';
import { LEVELS } from './levels/index.ts';

const court: ContentPack = {
  id: 'court',
  levels: LEVELS,
  biomes: BIOMES,
  bosses: BOSS_CONTENT.bosses,
  enemies: [...BOSS_CONTENT.enemies, COURT_STAGE as never],
  cues: BOSS_CONTENT.cues,
  // The 8–10 chambers' rune pillars (painted by the chamber room, `arena/chamber.view.ts`).
  props: CHAMBER_PROPS,
};

export default court;
