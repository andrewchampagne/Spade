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
    // (the ♦ torch: a chained iron cresset under a ceiling, a pitch torch on a stake on a floor).
    lantern: 'diamonds-props',
    decorTop: 'diamonds-decor',
    decorBottom: 'diamonds-decor',
    decorSide: 'diamonds-decor',
    // Drawn for the framework's slots the view doesn't read yet (CLUBS Request #2, Phase 4); until then the mech tiles
    // come from the generated `diamonds-mech`. `diamonds-skins`, one clip per slot: oak planks, brambles (frames follow
    // `TileMap.spikeDir`), a leaf-litter ledge, the blood bog (+ `liquidGlow`, its lit surface), a climbing rose, hemp.
    oneway: 'diamonds-skins',
    spikes: 'diamonds-skins',
    crumble: 'diamonds-skins',
    liquid: 'diamonds-skins',
    vine: 'diamonds-skins',
    rope: 'diamonds-skins',
    // The rank-7 Wildfire (a
    // seamless 160-px lip over a tiling body), the 9♦ war-hawk nest, and the 6♦ Pip-Bearer's gilt reliquary.
    threat: 'diamonds-threat',
    nest: 'diamonds-nest',
    bearer: 'diamonds-bearer',
  },
  songs: { explore: 'diamonds.explore', combat: 'diamonds.combat' },
};

const rose = r['roseGold']!;
const d = DIAMONDS_BIOME.skins!;

/**
 * ♦ Ace sanctum skin (DESIGN_BIBLE §10, docs/BIOME_KIT.md §7): a crimson shrine under rose-gold leaves. BAZAAR's `A*`
 * layout picks it by id (falling back to biome `D`). The Weald's tileset under calmer, lighter planes
 * (`diamonds-sanctum-*`: three layers, no foreground thorns), under half the darkness, pulled toward a warm bark-brown
 * instead of the forest's black, and rose-gold lights. Its fountain is the prop `fountain-basin-D`.
 */
export const DIAMONDS_SANCTUM_BIOME: BiomeDef = {
  id: 'sanctum-D',
  name: 'The Rose Shrine',
  ramps,
  fog: r['foliage']![0]!,
  tileset: 'diamonds-tiles',
  backdrops: [
    { id: 'diamonds-sanctum-far', scroll: 0.1 },
    { id: 'diamonds-sanctum-mid', scroll: 0.3 },
    { id: 'diamonds-sanctum-near', scroll: 0.6 },
  ],
  // Rose petals drifting down once the framework renders the preset (Request #1).
  particles: ['petals'],
  // Darkness 0.2 (≤ half of ♦'s 0.45): [0] pale rose-gold, [1] the torches.
  light: { ambient: bark[0]!, darkness: 0.2, colors: [rose[1]!, r['torch']![0]!, rose[0]!] },
  skins: { lantern: d.lantern!, decorTop: d.decorTop!, decorBottom: d.decorBottom!, decorSide: d.decorSide! },
  // The sanctum's own song (BIBLE §16.2: `fountain`), as `songFor` picks for an Ace.
  songs: { explore: 'fountain' },
};
