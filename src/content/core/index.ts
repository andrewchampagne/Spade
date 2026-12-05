/**
 * The framework's own pack (ARCHITECTURE §4.3): the graybox biome now; the Edge, the test boss, the Lantern Monk
 * and the slice's ♣ kit and 4♣ arrive in P2-T05…T09; the slice's cues and songs (P2-T14) are in cues.ts and songs.ts.
 * Streams may override its ids.
 */
import type { BiomeDef, BossDef, ContentPack, EnemyDef } from '../../schema/index.ts';
import { CLUBS_BIOME } from './clubs.ts';
import { CORE_CUES } from './cues.ts';
import { CORE_SONGS } from './songs.ts';
import { CORE_WEAPONS } from './weapons.ts';
import { LANTERN_MONK } from './lanternMonk.ts';
import { TEST_BOSS_DEF } from './testBoss.ts';
import SHOWCASE from './levels/JKL99.ts';
import LEVEL_4C from './levels/4C.ts';

/** Neutral ramps for graybox levels (the card's suit tints them in the view). */
export const GRAYBOX_BIOME: BiomeDef = {
  id: 'graybox',
  name: 'Graybox',
  ramps: { stone: ['#1a1820', '#2c2a34', '#46434f', '#6b6775'], back: ['#0f0e13', '#17161c'] },
  fog: '#17161c',
  tileset: 'core-graybox-tiles',
  backdrops: [],
  light: { darkness: 0, colors: ['#fff4c8'] },
  songs: { explore: 'graybox.explore' },
};

const core: ContentPack = {
  id: 'core',
  biomes: [GRAYBOX_BIOME, CLUBS_BIOME],
  cues: CORE_CUES,
  songs: CORE_SONGS,
  weapons: CORE_WEAPONS,
  // P2-T07: the reference enemy (CLUBS may override the id) and the boss fallback.
  enemies: [LANTERN_MONK as EnemyDef<never>],
  bosses: [TEST_BOSS_DEF as BossDef<never>],
  // P2-T08: the mechanics showcase at `?card=JKL99` (a Joker number no run reaches).
  // P2-T09: 4♣ "The Ambush", the slice level (CLUBS takes it over in Phase 3).
  levels: [SHOWCASE, LEVEL_4C],
};

export default core;
