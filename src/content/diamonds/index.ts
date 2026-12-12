/**
 * The DIAMONDS content pack (Phase 3 stream DIAMONDS; brief: docs/phases/PHASE_3_DIAMONDS.md). Registered by
 * `src/content/packs.ts`. Pure except *.view.ts(x). The ♦ Crimson Weald biome `D` (P3-DI-T11) and the nine number
 * levels (theme table: progress/P3-DIAMONDS.md); the roster so far (Squire, War Hawk, Longbow Archer, Ballista,
 * Shieldbearer, Lancer Knight, the Knight-Errant elite, the pendulum axe) and the Ace sanctum skin (`sanctum-D`,
 * `fountain-basin-D`); the props come next.
 */
import type { ContentPack, EnemyDef } from '../../schema/index.ts';
import { DIAMONDS_BIOME, DIAMONDS_SANCTUM_BIOME } from './biome.ts';
import { DIAMONDS_CUES } from './cues.ts';
import { BALLISTA_DEF } from './enemies/ballista.ts';
import { BRIGAND_DEF } from './enemies/brigand.ts';
import { KNIGHT_ERRANT_DEF } from './enemies/knightErrant.ts';
import { LANCER_KNIGHT_DEF } from './enemies/lancerKnight.ts';
import { LONGBOW_ARCHER_DEF } from './enemies/longbowArcher.ts';
import { PENDULUM_DEF } from './enemies/pendulum.ts';
import { SHIELDBEARER_DEF } from './enemies/shieldbearer.ts';
import { SQUIRE_DEF } from './enemies/squire.ts';
import { WAR_HAWK_DEF } from './enemies/warHawk.ts';
import { DIAMONDS_PROPS } from './props.ts';
import LEVEL_2D from './levels/2D.ts';
import LEVEL_3D from './levels/3D.ts';
import LEVEL_4D from './levels/4D.ts';
import LEVEL_5D from './levels/5D.ts';
import LEVEL_6D from './levels/6D.ts';
import LEVEL_8D from './levels/8D.ts';
import LEVEL_9D from './levels/9D.ts';
import LEVEL_10D from './levels/10D.ts';
import { openSky } from './levels/sky.ts';

/** Brains are typed per state; the pack holds them erased (`EnemyDef<never>`). */
const enemy = <S>(d: EnemyDef<S>): EnemyDef<never> => d as unknown as EnemyDef<never>;

const diamonds: ContentPack = {
  id: 'diamonds',
  biomes: [DIAMONDS_BIOME, DIAMONDS_SANCTUM_BIOME],
  enemies: [enemy(SQUIRE_DEF), enemy(WAR_HAWK_DEF), enemy(LONGBOW_ARCHER_DEF), enemy(BALLISTA_DEF), enemy(SHIELDBEARER_DEF), enemy(LANCER_KNIGHT_DEF), enemy(PENDULUM_DEF), enemy(KNIGHT_ERRANT_DEF), enemy(BRIGAND_DEF)],
  props: DIAMONDS_PROPS,
  cues: DIAMONDS_CUES,
  // The Weald is out of doors: glyphs standing in open air (':') lose their backwall square (`levels/sky.ts`).
  // 7♦ is the Shade's limbo now (the court pack, `court/levels/limbo.ts`; the user, 2026-12-12).
  levels: [LEVEL_2D, LEVEL_3D, LEVEL_4D, LEVEL_5D, LEVEL_6D, LEVEL_8D, LEVEL_9D, LEVEL_10D].map(openSky),
};

export default diamonds;
