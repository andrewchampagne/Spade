/**
 * The Jacks' trial biomes (`court-jc`, `court-js`, `court-jd`, `court-jh`). Like the King rooms: the suit's tileset,
 * decor and lantern sheets by key, light darkness (these are bright, open skies), and an EMPTY backdrop list: the trial
 * room (`arena/trial.view.ts`) paints the sky, the floating ruins, the light and the motes. Pure data.
 */
import type { BiomeDef } from '../../schema/index.ts';
import { CLUBS, DIAMONDS, HEARTS, SPADES } from '../palettes.ts';

const c = CLUBS.ramps;
const s = SPADES.ramps;
const d = DIAMONDS.ramps;
const h = HEARTS.ramps;

/** ♣ The Skylantern Vault: a cavern so vast it has its own sky; a rite of lanterns rising past the platform. */
const JC: BiomeDef = {
  id: 'court-jc',
  name: 'The Skylantern Vault',
  ramps: { void: c['void']!, bedrock: [c['void']![0]!, c['stone']![1]!, c['stone']![3]!], ...c },
  fog: CLUBS.fog ?? '#141a35',
  tileset: 'clubs-tiles',
  backdrops: [],
  particles: ['spores'],
  light: { ambient: c['void']![1]!, darkness: 0.3, colors: CLUBS.lights ?? ['#5fe3d2', '#f0a33a'] },
  skins: { lantern: 'clubs-props', glowbloom: 'clubs-props', decorTop: 'clubs-decor', decorBottom: 'clubs-decor', decorSide: 'clubs-decor', oneway: 'clubs-skins', spikes: 'clubs-skins', crumble: 'clubs-skins' },
  songs: { explore: 'clubs.explore', combat: 'clubs.combat' },
};

/** ♠ The Cloudspire Ring: a sky temple's ring above a sea of cloud at dawn. */
const JS: BiomeDef = {
  id: 'court-js',
  name: 'The Cloudspire Ring',
  ramps: { shadow: s['shadow']!, bedrock: [s['shadow']![0]!, s['shadow']![1]!, s['shadow']![2]!], ...s },
  fog: s['sky']![1]!,
  tileset: 'spades-tiles',
  backdrops: [],
  particles: ['feathers'],
  light: { ambient: s['pearl']![0]!, darkness: 0.08, colors: [s['pearl']![2]!, s['pearl']![1]!, s['cloud']![4]!] },
  skins: { lantern: 'spades-props', decorTop: 'spades-decor', decorBottom: 'spades-decor', decorSide: 'spades-decor' },
  songs: { explore: 'spades.explore', combat: 'spades.combat' },
};

/** ♦ The Gilded Lists: a tourney ring on a floating crag over golden fields at sunset, banners in the wind. */
const JD: BiomeDef = {
  id: 'court-jd',
  name: 'The Gilded Lists',
  ramps: { shadow: d['shadow']!, bedrock: [d['shadow']![0]!, d['bark']![1]!, d['bark']![2]!], ...d },
  fog: d['roseGold']![0]!,
  tileset: 'diamonds-tiles',
  backdrops: [],
  particles: ['petals'],
  light: { ambient: d['shadow']![2]!, darkness: 0.12, colors: DIAMONDS.lights ?? ['#ffd2a8', '#ffb070'] },
  skins: { lantern: 'diamonds-props', decorTop: 'diamonds-decor', decorBottom: 'diamonds-decor', decorSide: 'diamonds-decor', oneway: 'diamonds-skins', spikes: 'diamonds-skins', crumble: 'diamonds-skins' },
  songs: { explore: 'diamonds.explore', combat: 'diamonds.combat' },
};

/** ♥ The Canopy Ring: a hunting ring on a colossal bough high in the Heartwood, at golden hour. */
const JH: BiomeDef = {
  id: 'court-jh',
  name: 'The Canopy Ring',
  ramps: { dusk: [h['violet']![0]!, h['rock']![0]!, h['violet']![1]!], bedrock: [h['violet']![0]!, h['rock']![0]!, h['rock']![1]!], ...h },
  fog: HEARTS.fog ?? h['sky']![2]!,
  tileset: 'hearts-tiles',
  backdrops: [],
  particles: ['petals', 'embers'],
  light: { ambient: h['violet']![0]!, darkness: 0.14, colors: [h['sky']![5]!, h['ember']![1]!] },
  skins: { decorTop: 'hearts-decor', decorBottom: 'hearts-decor', decorSide: 'hearts-decor' },
  songs: { explore: 'hearts.explore', combat: 'hearts.combat' },
};

export const TRIAL_BIOMES: readonly BiomeDef[] = [JC, JS, JD, JH];
