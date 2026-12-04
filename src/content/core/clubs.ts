/**
 * The slice's ♣ Lanternroot Hollows biome (DESIGN_BIBLE §12.2), held in `core` until the CLUBS stream takes it over
 * (it registers its own 'C' with `clubs-*` sheets). Sheets are built by `npm run art:build` from `assets/core/kit.ts`
 * and `assets/core/grids/core-clubs-*.grid.ts`. Pure data.
 */
import { CLUBS } from '../palettes.ts';
import type { BiomeDef } from '../../schema/index.ts';

export const CLUBS_BIOME: BiomeDef = {
  id: 'C',
  name: 'Lanternroot Hollows',
  ramps: CLUBS.ramps,
  fog: CLUBS.fog ?? '#141a35',
  tileset: 'core-clubs-tiles',
  // Far, mid, near (BIOME_KIT §2 scroll factors), then the foreground roots (≈ 1.3).
  backdrops: [
    { id: 'core-clubs-far', scroll: 0.1 },
    { id: 'core-clubs-mid', scroll: 0.3 },
    { id: 'core-clubs-near', scroll: 0.6 },
    { id: 'core-clubs-fg', scroll: 1.3 },
  ],
  particles: ['spores'],
  // §12.2: darkness 0.75; cyan biolume and amber lantern light.
  light: { ambient: '#07060f', darkness: CLUBS.darkness ?? 0.75, colors: CLUBS.lights ?? ['#5fe3d2', '#f0a33a'] },
  crumble: { delay: 60, gone: 360 },
  skins: {
    lantern: 'core-clubs-props',
    glowbloom: 'core-clubs-props',
    decorTop: 'core-clubs-decor',
    decorBottom: 'core-clubs-decor',
    decorSide: 'core-clubs-decor',
  },
  songs: { explore: 'clubs.explore', combat: 'clubs.combat' },
};
