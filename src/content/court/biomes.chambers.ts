/**
 * The 8–10 chambers' biomes (`court-chamber-c`, `-s`, `-d`; `chamberSpec.ts`): each suit's trial biome (its tileset and
 * mechanics sheets, light, particles and songs) with the suit's own skins for the framework pieces, an EMPTY backdrop
 * list (the chamber room paints the sky) and no edge decor (the room carves the stone). Pure data.
 */
import type { BiomeDef } from '../../schema/index.ts';
import { CLUBS, DIAMONDS, SPADES } from '../palettes.ts';
import { CHAMBER_BIOME } from './chamberSpec.ts';

const c = CLUBS.ramps;
const s = SPADES.ramps;
const d = DIAMONDS.ramps;

/** ♣ The Skylantern Vault's chambers: the vault's own sky, the crystal moon, the lantern rite rising past the walls. */
const CH_C: BiomeDef = {
  id: CHAMBER_BIOME.C,
  name: 'The Skylantern Vault',
  ramps: { void: c['void']!, bedrock: [c['void']![0]!, c['stone']![1]!, c['stone']![3]!], ...c },
  fog: CLUBS.fog ?? '#141a35',
  tileset: 'clubs-tiles',
  backdrops: [],
  particles: ['spores'],
  light: { ambient: c['void']![1]!, darkness: 0.32, colors: CLUBS.lights ?? ['#5fe3d2', '#f0a33a'] },
  crumble: { delay: 60, gone: 360 },
  skins: { lantern: 'clubs-props', glowbloom: 'clubs-props', oneway: 'clubs-skins', spikes: 'clubs-skins', crumble: 'clubs-skins', liquid: 'clubs-skins', bounce: 'clubs-skins', bridge: 'clubs-skins', nest: 'clubs-nest', bearer: 'clubs-bearer' },
  songs: { explore: 'clubs.explore', combat: 'clubs.combat' },
};

/** ♠ The Cloudspire's chambers: sky-temple halls above the sea of cloud at dawn. */
const CH_S: BiomeDef = {
  id: CHAMBER_BIOME.S,
  name: 'The Cloudspire',
  ramps: { shadow: s['shadow']!, bedrock: [s['shadow']![0]!, s['shadow']![1]!, s['shadow']![2]!], ...s },
  fog: s['sky']![1]!,
  tileset: 'spades-tiles',
  backdrops: [],
  particles: ['feathers'],
  light: { ambient: s['pearl']![0]!, darkness: 0.1, colors: [s['pearl']![2]!, s['pearl']![1]!, s['cloud']![4]!] },
  crumble: { delay: 96, gone: 360 },
  skins: { lantern: 'spades-props', oneway: 'spades-skins', spikes: 'spades-skins', crumble: 'spades-skins', liquid: 'spades-skins', updraft: 'spades-skins', nest: 'spades-nest', bearer: 'spades-bearer' },
  songs: { explore: 'spades.explore', combat: 'spades.combat' },
};

/** ♦ The Gilded Lists' chambers: walled tourney courts on floating crags over the golden fields at sunset. */
const CH_D: BiomeDef = {
  id: CHAMBER_BIOME.D,
  name: 'The Gilded Lists',
  ramps: { shadow: d['shadow']!, bedrock: [d['shadow']![0]!, d['bark']![1]!, d['bark']![2]!], ...d },
  fog: d['roseGold']![0]!,
  tileset: 'diamonds-tiles',
  backdrops: [],
  particles: ['petals'],
  light: { ambient: d['shadow']![2]!, darkness: 0.16, colors: DIAMONDS.lights ?? ['#ffd2a8', '#ffb070'] },
  skins: { lantern: 'diamonds-props', oneway: 'diamonds-skins', spikes: 'diamonds-skins', crumble: 'diamonds-skins', liquid: 'diamonds-skins', vine: 'diamonds-skins', rope: 'diamonds-skins', nest: 'diamonds-nest', bearer: 'diamonds-bearer' },
  songs: { explore: 'diamonds.explore', combat: 'diamonds.combat' },
};

export const CHAMBER_BIOMES: readonly BiomeDef[] = [CH_C, CH_S, CH_D];
