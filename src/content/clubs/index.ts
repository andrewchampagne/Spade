/**
 * The CLUBS content pack (Phase 3 stream CLUBS; brief: docs/phases/PHASE_3_CLUBS.md). Registered by
 * `src/content/packs.ts`. Pure except *.view.ts(x).
 */
import type { ContentPack, EnemyDef } from '../../schema/index.ts';
import { CLUBS_BIOME, CLUBS_SANCTUM_BIOME } from './biome.ts';
import { CLUBS_CUES } from './cues.ts';
import { CANDLEWARDEN_DEF } from './enemies/candlewarden.ts';
import { GLOWMITE_DEF } from './enemies/glowmite.ts';
import { LANTERN_MONK } from './enemies/lanternMonk.ts';
import { LANTERN_REVENANT_DEF } from './enemies/lanternRevenant.ts';
import { MOSSBACK_DEF } from './enemies/mossback.ts';
import { QUARTZ_HULK_DEF } from './enemies/quartzHulk.ts';
import { SPORELING_DEF } from './enemies/sporeling.ts';
import { STALACTITE_DEF } from './enemies/stalactite.ts';
import { TALLOW_PILGRIM_DEF } from './enemies/tallowPilgrim.ts';
import { WISP_DEF } from './enemies/wisp.ts';
import LEVEL_2C from './levels/2C.ts';
import LEVEL_3C from './levels/3C.ts';
import LEVEL_4C from './levels/4C.ts';
import LEVEL_5C from './levels/5C.ts';
import LEVEL_6C from './levels/6C.ts';
import LEVEL_8C from './levels/8C.ts';
import LEVEL_9C from './levels/9C.ts';
import LEVEL_10C from './levels/10C.ts';
import { CLUBS_PROPS } from './props.ts';

/** Brains are typed per state; the pack holds them erased (`EnemyDef<never>`). */
const enemy = <S>(d: EnemyDef<S>): EnemyDef<never> => d as unknown as EnemyDef<never>;

const clubs: ContentPack = {
  id: 'clubs',
  biomes: [CLUBS_BIOME, CLUBS_SANCTUM_BIOME],
  enemies: [enemy(GLOWMITE_DEF), enemy(WISP_DEF), enemy(LANTERN_MONK), enemy(MOSSBACK_DEF), enemy(CANDLEWARDEN_DEF), enemy(QUARTZ_HULK_DEF), enemy(LANTERN_REVENANT_DEF), enemy(STALACTITE_DEF), enemy(SPORELING_DEF), enemy(TALLOW_PILGRIM_DEF)],
  props: CLUBS_PROPS,
  cues: CLUBS_CUES,
  // 7♣ is the Shade's limbo now (the court pack, `court/levels/limbo.ts`; the user, 2026-12-12).
  levels: [LEVEL_2C, LEVEL_3C, LEVEL_4C, LEVEL_5C, LEVEL_6C, LEVEL_8C, LEVEL_9C, LEVEL_10C],
};

export default clubs;
