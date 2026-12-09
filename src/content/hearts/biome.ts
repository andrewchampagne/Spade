/**
 * ♥ The Heartwood (P3-HE-T02; the user, 2026-12-09: "the terrain is mostly flat and trees are in the background in an
 * overwhelming masterpiece"; docs/BIOME_KIT.md §2): the HEARTS stream's biome `H`, an ancient forest of colossal trees at
 * sunset. Sheets come from `assets/hearts/kit.ts` (`hearts-*`, built by `npm run art:build`) and `assets/hearts/grids/`.
 * The look and the plan: progress/P3-HEARTS.md. Pure data.
 */
import { HEARTS } from '../palettes.ts';
import type { BiomeDef } from '../../schema/index.ts';

const r = HEARTS.ramps;
const violet = r['violet']!;
const rock = r['rock']!;
const sky = r['sky']!;
const ember = r['ember']!;

/**
 * Ramp order matters to the framework's free-layout view: the first ramp is the darkness behind the level, the second
 * paints the 2-tile bound (`[0]` deep, `[1]` speckle and gate posts, `[2]` the lip and the gate's lit edge). `bedrock`
 * is deep violet with dark-earth speckle and a plum lip: deep earth behind the terrain, never gilt.
 */
const ramps: Readonly<Record<string, readonly string[]>> = {
  dusk: [violet[0]!, rock[0]!, violet[1]!],
  bedrock: [violet[0]!, rock[0]!, rock[1]!],
  ...r,
};

export const HEARTS_BIOME: BiomeDef = {
  id: 'H',
  name: 'The Heartwood',
  ramps,
  fog: HEARTS.fog ?? sky[2]!,
  tileset: 'hearts-tiles',
  // Four planes of trees, far to near, then the foreground ferns (≈ 1.3): the sky and the sun's rank of trunks, the
  // colossal trunks in the rose haze, the giant plum trunks under the autumn canopy, the titanic near trunks.
  backdrops: [
    { id: 'hearts-far', scroll: 0.08 },
    { id: 'hearts-deep', scroll: 0.18 },
    { id: 'hearts-mid', scroll: 0.35 },
    { id: 'hearts-near', scroll: 0.6 },
  ],
  // Falling leaves and drifting embers, once the view draws those presets (it draws only 'spores' today).
  particles: ['petals', 'embers'],
  // Golden hour: a light darkness pulled toward the deep violet; gold and ember lights.
  light: { ambient: violet[0]!, darkness: 0.25, colors: [sky[5]!, ember[1]!] },
  // BIOME_KIT §2: ♥ crumbling ledges (the Heartwood's rotten logs) give way 0.5 s after Nil stands on them, gone 3 s.
  crumble: { delay: 60, gone: 360 },
  skins: {
    decorTop: 'hearts-decor',
    decorBottom: 'hearts-decor',
    decorSide: 'hearts-decor',
  },
  songs: { explore: 'hearts.explore', combat: 'hearts.combat' },
};
