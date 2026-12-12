/**
 * The three King room biomes (ARENAS stream): `court-kc`, `court-ks`, `court-kd`. Each reuses its suit's tileset, decor
 * and lantern sheets by key (the suit streams' art, by id only) but sets its own darkness, particles and an EMPTY
 * backdrop list: the arena view (`arena/`) paints the room's own epic backdrop and lighting. Only the foreground
 * silhouette strip (scroll 1.3) stays from the suit. Pure data.
 */
import type { BiomeDef } from '../../schema/index.ts';
import { CLUBS, DIAMONDS, SPADES } from '../palettes.ts';
import { CHAMBER_BIOMES } from './biomes.chambers.ts';
import { KH_BIOME } from './biomes.kh.ts';
import { LIMBO_BIOME } from './biomes.limbo.ts';
import { QUEEN_BIOMES } from './biomes.queens.ts';
import { SANCTUM_BIOMES } from './biomes.sanctum.ts';
import { TRIAL_BIOMES } from './biomes.trials.ts';

const c = CLUBS.ramps;
const s = SPADES.ramps;
const d = DIAMONDS.ramps;

/** ♣ The Buried Throne: near-black, only light shows; the crown and the crystals are the sun. */
const KC: BiomeDef = {
  id: 'court-kc',
  name: 'The Buried Throne',
  ramps: { void: c['void']!, bedrock: [c['void']![0]!, c['stone']![1]!, c['stone']![3]!], ...c },
  fog: CLUBS.fog ?? '#141a35',
  tileset: 'clubs-tiles',
  backdrops: [{ id: 'clubs-fg', scroll: 1.3 }],
  particles: ['spores', 'drips'],
  light: { ambient: c['void']![0]!, darkness: 0.72, colors: CLUBS.lights ?? ['#5fe3d2', '#f0a33a'] },
  crumble: { delay: 60, gone: 360 },
  skins: { lantern: 'clubs-props', glowbloom: 'clubs-props', decorTop: 'clubs-decor', decorBottom: 'clubs-decor', decorSide: 'clubs-decor', oneway: 'clubs-skins', spikes: 'clubs-skins', crumble: 'clubs-skins' },
  songs: { explore: 'clubs.explore', combat: 'clubs.combat' },
};

/** ♠ The Pale Throne: a storm-grey twilight over a cloud floor; the pale king is the brightest thing in it. */
const KS: BiomeDef = {
  id: 'court-ks',
  name: 'The Pale Throne',
  ramps: { shadow: s['shadow']!, bedrock: [s['shadow']![0]!, s['shadow']![1]!, s['shadow']![2]!], ...s },
  fog: '#3b3a5a',
  tileset: 'spades-cloud-tiles',
  backdrops: [{ id: 'spades-fg', scroll: 1.3 }],
  particles: ['feathers'],
  light: { ambient: s['shadow']![0]!, darkness: 0.38, colors: SPADES.lights ?? ['#f4e3b5'] },
  crumble: { delay: 96, gone: 360 },
  skins: { lantern: 'spades-props', decorTop: 'spades-decor', decorBottom: 'spades-decor', decorSide: 'spades-decor' },
  songs: { explore: 'spades.explore', combat: 'spades.combat' },
};

/** ♦ The Iron Oak Hall: a vast torchlit hall of oak and iron, ember-red dark, the lane glowing gold. */
const KD: BiomeDef = {
  id: 'court-kd',
  name: 'The Iron Oak Hall',
  ramps: { shadow: d['shadow']!, bedrock: [d['shadow']![0]!, d['bark']![1]!, d['bark']![2]!], ...d },
  fog: DIAMONDS.fog ?? '#3a0e18',
  tileset: 'diamonds-tiles',
  backdrops: [{ id: 'diamonds-fg', scroll: 1.3 }],
  particles: ['embers'],
  light: { ambient: d['shadow']![0]!, darkness: 0.34, colors: DIAMONDS.lights ?? ['#ffd2a8', '#ffb070'] },
  crumble: { delay: 60, gone: 360 },
  skins: { lantern: 'diamonds-props', decorTop: 'diamonds-decor', decorBottom: 'diamonds-decor', decorSide: 'diamonds-decor', oneway: 'diamonds-skins', spikes: 'diamonds-skins', crumble: 'diamonds-skins' },
  songs: { explore: 'diamonds.explore', combat: 'diamonds.combat' },
};

export const BIOMES: readonly BiomeDef[] = [KC, KS, KD, KH_BIOME, ...TRIAL_BIOMES, ...QUEEN_BIOMES, ...CHAMBER_BIOMES, ...SANCTUM_BIOMES, LIMBO_BIOME];
