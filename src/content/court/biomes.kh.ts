/**
 * K♥'s room biome `court-kh` (SCAFFOLD; the K♥ builder owns this file): the Heartwood's tiles, decor and its four
 * tree planes by sheet key (the HEARTS stream's art, by id only), a golden-hour light. Pure data.
 */
import type { BiomeDef } from '../../schema/index.ts';
import { HEARTS } from '../palettes.ts';

const r = HEARTS.ramps;
const violet = r['violet']!;
const rock = r['rock']!;
const sky = r['sky']!;
const ember = r['ember']!;

export const KH_BIOME: BiomeDef = {
  id: 'court-kh',
  name: 'The Elder Grove',
  ramps: { dusk: [violet[0]!, rock[0]!, violet[1]!], bedrock: [violet[0]!, rock[0]!, rock[1]!], ...r },
  fog: HEARTS.fog ?? sky[2]!,
  tileset: 'hearts-tiles',
  backdrops: [
    { id: 'hearts-far', scroll: 0.08 },
    { id: 'hearts-deep', scroll: 0.18 },
    { id: 'hearts-mid', scroll: 0.35 },
    { id: 'hearts-near', scroll: 0.6 },
  ],
  particles: ['petals', 'embers'],
  light: { ambient: violet[0]!, darkness: 0.25, colors: [sky[5]!, ember[1]!] },
  crumble: { delay: 60, gone: 360 },
  skins: { decorTop: 'hearts-decor', decorBottom: 'hearts-decor', decorSide: 'hearts-decor' },
  songs: { explore: 'hearts.explore', combat: 'hearts.combat' },
};
