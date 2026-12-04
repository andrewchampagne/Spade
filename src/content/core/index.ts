/**
 * The framework's own pack (ARCHITECTURE §4.3): the graybox biome now; the Edge, the test boss, the Lantern Monk
 * and the slice's ♣ kit and 4♣ arrive in P2-T05…T09. Streams may override its ids.
 */
import type { BiomeDef, ContentPack } from '../../schema/index.ts';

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
  biomes: [GRAYBOX_BIOME],
};

export default core;
