/**
 * The Queen rooms' biomes (`court-qc`, `court-qs`, `court-qd`, `court-qh`). Each reuses its suit's tileset, decor and
 * backdrop planes by sheet key (the suit streams' art, by id only) under its own darkness and particles; the room view
 * (`arena/queen.view.ts`) adds the light (moon, shafts, lanterns), the veils and banners, the motes and the grade.
 * Q♣ is dark on purpose: the room's lanterns are its light, and her Lights Out snuffs them. Pure data.
 */
import type { BiomeDef } from '../../schema/index.ts';
import { CLUBS, DIAMONDS, HEARTS, SPADES } from '../palettes.ts';

const c = CLUBS.ramps;
const s = SPADES.ramps;
const d = DIAMONDS.ramps;
const h = HEARTS.ramps;

/** ♣ The Veiled Gallery: a crypt gallery under the caves, hung with veils; lantern light and crystal glow only. */
const QC: BiomeDef = {
  id: 'court-qc',
  name: 'The Veiled Gallery',
  ramps: { void: c['void']!, bedrock: [c['void']![0]!, c['stone']![1]!, c['stone']![3]!], ...c },
  fog: CLUBS.fog ?? '#141a35',
  tileset: 'clubs-tiles',
  backdrops: [{ id: 'clubs-far', scroll: 0.1 }, { id: 'clubs-mid', scroll: 0.3 }, { id: 'clubs-near', scroll: 0.6 }],
  particles: ['spores', 'drips'],
  light: { ambient: c['void']![1]!, darkness: 0.5, colors: CLUBS.lights ?? ['#5fe3d2', '#f0a33a'] },
  skins: { glowbloom: 'clubs-props', decorTop: 'clubs-decor', decorBottom: 'clubs-decor', decorSide: 'clubs-decor', oneway: 'clubs-skins', spikes: 'clubs-skins', crumble: 'clubs-skins' },
  songs: { explore: 'clubs.explore', combat: 'clubs.combat' },
};

/** ♠ The Mourning Chapel: a ruined chapel above the clouds at moonrise; cold and pale, the veils black. */
const QS: BiomeDef = {
  id: 'court-qs',
  name: 'The Mourning Chapel',
  ramps: { shadow: s['shadow']!, bedrock: [s['shadow']![0]!, s['shadow']![1]!, s['shadow']![2]!], ...s },
  fog: s['shadow']![1]!,
  tileset: 'spades-tiles',
  backdrops: [{ id: 'spades-far', scroll: 0.1 }, { id: 'spades-mid', scroll: 0.3 }, { id: 'spades-near', scroll: 0.6 }],
  particles: ['feathers'],
  light: { ambient: s['shadow']![0]!, darkness: 0.34, colors: [s['pearl']![2]!, s['cloud']![3]!] },
  skins: { decorTop: 'spades-decor', decorBottom: 'spades-decor', decorSide: 'spades-decor' },
  songs: { explore: 'spades.explore', combat: 'spades.combat' },
};

/** ♦ The Thorn Garden: a walled rose garden at dusk, the last light rose-gold. */
const QD: BiomeDef = {
  id: 'court-qd',
  name: 'The Thorn Garden',
  ramps: { shadow: d['shadow']!, bedrock: [d['shadow']![0]!, d['bark']![1]!, d['bark']![2]!], ...d },
  fog: d['foliage']![1]!,
  tileset: 'diamonds-tiles',
  backdrops: [{ id: 'diamonds-far', scroll: 0.1 }, { id: 'diamonds-mid', scroll: 0.3 }, { id: 'diamonds-near', scroll: 0.6 }],
  particles: ['petals'],
  light: { ambient: d['shadow']![1]!, darkness: 0.3, colors: DIAMONDS.lights ?? ['#ffd2a8', '#ffb070'] },
  skins: { decorTop: 'diamonds-decor', decorBottom: 'diamonds-decor', decorSide: 'diamonds-decor', oneway: 'diamonds-skins', spikes: 'diamonds-skins', crumble: 'diamonds-skins' },
  songs: { explore: 'diamonds.explore', combat: 'diamonds.combat' },
};

/** ♥ The Twilight Hollow: a glade among the Heartwood's great trees at twilight, the moon rising through the canopy. */
const QH: BiomeDef = {
  id: 'court-qh',
  name: 'The Twilight Hollow',
  ramps: { dusk: [h['violet']![0]!, h['rock']![0]!, h['violet']![1]!], bedrock: [h['violet']![0]!, h['rock']![0]!, h['rock']![1]!], ...h },
  fog: h['violet']![1]!,
  tileset: 'hearts-tiles',
  backdrops: [{ id: 'hearts-far', scroll: 0.08 }, { id: 'hearts-deep', scroll: 0.18 }, { id: 'hearts-mid', scroll: 0.35 }, { id: 'hearts-near', scroll: 0.6 }],
  particles: ['petals'],
  light: { ambient: h['violet']![0]!, darkness: 0.4, colors: [h['teal']![3]!, h['ember']![1]!] },
  skins: { decorTop: 'hearts-decor', decorBottom: 'hearts-decor', decorSide: 'hearts-decor' },
  songs: { explore: 'hearts.explore', combat: 'hearts.combat' },
};

export const QUEEN_BIOMES: readonly BiomeDef[] = [QC, QS, QD, QH];
