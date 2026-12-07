/**
 * ♦ Crimson Weald (DESIGN_BIBLE §12.4, docs/BIOME_KIT.md §2): the DIAMONDS stream's biome `D`. Sheets come from
 * `assets/diamonds/kit.ts` (`diamonds-*`, built by `npm run art:build`) and `assets/diamonds/grids/`. Pure data.
 */
import { DIAMONDS } from '../palettes.ts';
import type { BiomeDef } from '../../schema/index.ts';

const r = DIAMONDS.ramps;
const sh = r['shadow']!;
const bark = r['bark']!;

/**
 * Ramp order matters to the framework's free-layout view: the first ramp is the darkness behind the level, the
 * second paints the 2-tile bound (`[0]` deep, `[1]` speckle and gate posts, `[2]` the lip and the gate's lit edge).
 * `bedrock` is shadow-black with dark-earth speckle and an oak-brown lip, so the bound reads as deep earth behind the
 * terrain, never gilt.
 */
const ramps: Readonly<Record<string, readonly string[]>> = {
  shadow: sh,
  bedrock: [sh[0]!, bark[1]!, bark[2]!],
  ...r,
};

export const DIAMONDS_BIOME: BiomeDef = {
  id: 'D',
  name: 'Crimson Weald',
  ramps,
  fog: DIAMONDS.fog ?? sh[2]!,
  tileset: 'diamonds-tiles',
  // Far, mid, near (BIOME_KIT §2 scroll factors), then the foreground thorns (≈ 1.3).
  backdrops: [
    { id: 'diamonds-far', scroll: 0.1 },
    { id: 'diamonds-mid', scroll: 0.3 },
    { id: 'diamonds-near', scroll: 0.6 },
    { id: 'diamonds-fg', scroll: 1.3 },
  ],
  // §12.4: falling crimson petals, once the framework renders that preset (Request: the view draws only 'spores').
  particles: ['petals'],
  // §12.4: darkness 0.45; rose-gold shafts and torchlight; the ambient is the forest's near-black maroon.
  light: { ambient: sh[0]!, darkness: DIAMONDS.darkness ?? 0.45, colors: DIAMONDS.lights ?? ['#ffd2a8', '#ffb070'] },
  skins: {
    // Read by the view today (`src/phaser/biomeView.ts`): decor (one sheet: top/bottom/side clips) and the lantern
    // (the ♦ torch: a bracket torch on a wall or ceiling, a standing brazier on a floor).
    lantern: 'diamonds-props',
    decorTop: 'diamonds-decor',
    decorBottom: 'diamonds-decor',
    decorSide: 'diamonds-decor',
  },
  songs: { explore: 'diamonds.explore', combat: 'diamonds.combat' },
};
