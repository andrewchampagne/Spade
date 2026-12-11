/**
 * The Ace halls' biomes (`court-sanctum-c`, `-s`, `-d`, `-h`; `sanctumSpec.ts`): BIBLE §10's four sanctum skins in
 * the trials' skies. Each takes its suit's tileset (for the mechanics sheet), lantern sheet and ramps by key, an EMPTY
 * backdrop list and no edge decor (the sanctum room paints the sky, the apse and the stone), a light darkness so the
 * halls glow, and the sanctum's own song (`fountain`, as `songFor` picks for every Ace). Pure data.
 */
import type { BiomeDef } from '../../schema/index.ts';
import { CLUBS, DIAMONDS, HEARTS, SPADES } from '../palettes.ts';
import { SANCTUM_BIOME } from './sanctumSpec.ts';

const c = CLUBS.ramps;
const s = SPADES.ramps;
const d = DIAMONDS.ramps;
const h = HEARTS.ramps;

/** ♣ The Lantern Grotto: a crystal grotto in the Skylantern Vault, the crystal moon in its rose window. */
const SC: BiomeDef = {
  id: SANCTUM_BIOME.C,
  name: 'The Lantern Grotto',
  ramps: { void: c['void']!, bedrock: [c['void']![0]!, c['stone']![1]!, c['stone']![3]!], ...c },
  fog: CLUBS.fog ?? '#141a35',
  tileset: 'clubs-tiles',
  backdrops: [],
  particles: ['spores'],
  light: { ambient: c['void']![2]!, darkness: 0.24, colors: [c['biolume']![1]!, c['amber']![3]!, c['amber']![2]!] },
  skins: { lantern: 'clubs-props', glowbloom: 'clubs-props' },
  songs: { explore: 'fountain' },
};

/** ♠ The Pearl Temple: a cloud temple with pearl columns, the dawn sun in its rose window over the sea of cloud. */
const SS: BiomeDef = {
  id: SANCTUM_BIOME.S,
  name: 'The Pearl Temple',
  ramps: { shadow: s['shadow']!, bedrock: [s['shadow']![0]!, s['shadow']![1]!, s['shadow']![2]!], ...s },
  fog: s['sky']![1]!,
  tileset: 'spades-tiles',
  backdrops: [],
  particles: ['feathers'],
  light: { ambient: s['pearl']![0]!, darkness: 0.06, colors: [s['pearl']![2]!, s['pearl']![1]!, s['cloud']![4]!] },
  skins: { lantern: 'spades-props' },
  songs: { explore: 'fountain' },
};

/** ♦ The Rose Shrine: a crimson shrine under rose-gold leaves, the last sun in its rose window over the golden fields. */
const SD: BiomeDef = {
  id: SANCTUM_BIOME.D,
  name: 'The Rose Shrine',
  ramps: { shadow: d['shadow']!, bedrock: [d['shadow']![0]!, d['bark']![1]!, d['bark']![2]!], ...d },
  fog: d['roseGold']![0]!,
  tileset: 'diamonds-tiles',
  backdrops: [],
  particles: ['petals'],
  light: { ambient: d['shadow']![2]!, darkness: 0.14, colors: [d['roseGold']![1]!, d['torch']![0]!, d['roseGold']![0]!] },
  skins: { lantern: 'diamonds-props' },
  songs: { explore: 'fountain' },
};

/** ♥ The Sunset Terrace: a terrace high above the Heartwood's canopy, the golden-hour sun in its rose window. */
const SH: BiomeDef = {
  id: SANCTUM_BIOME.H,
  name: 'The Sunset Terrace',
  ramps: { dusk: [h['violet']![0]!, h['rock']![0]!, h['violet']![1]!], bedrock: [h['violet']![0]!, h['rock']![0]!, h['rock']![1]!], ...h },
  fog: HEARTS.fog ?? h['sky']![2]!,
  tileset: 'hearts-tiles',
  backdrops: [],
  particles: ['petals'],
  light: { ambient: h['violet']![1]!, darkness: 0.12, colors: [h['sky']![5]!, h['ember']![1]!] },
  songs: { explore: 'fountain' },
};

export const SANCTUM_BIOMES: readonly BiomeDef[] = [SC, SS, SD, SH];
