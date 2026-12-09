/**
 * ♠ Pale Firmament (DESIGN_BIBLE §12.3, docs/BIOME_KIT.md §2): the SPADES stream's biome `S`. Sheets come from
 * `assets/spades/kit.ts` (the cloud terrain and the four planes, painted by `assets/spades/tiles.ts` and
 * `backdrops.ts`) and `assets/spades/grids/`. Texture plan: progress/P3-SPADES.md. Pure data.
 */
import { SPADES } from '../palettes.ts';
import type { BiomeDef } from '../../schema/index.ts';

const r = SPADES.ramps;
const sh = r['shadow']!;

/**
 * Ramp order matters to the framework's free-layout view: the first ramp is the darkness behind the level, the
 * second paints the 2-tile bound (`[0]` deep, `[1]` speckle and gate posts, `[2]` the lip and the gate's lit edge).
 * `bedrock` is the storm's grey-violet: the bound reads as a dark cloud wall round the white terrain, never gilt.
 */
const ramps: Readonly<Record<string, readonly string[]>> = {
  shadow: sh,
  bedrock: [sh[0]!, sh[1]!, sh[2]!],
  ...r,
};

export const SPADES_BIOME: BiomeDef = {
  id: 'S',
  name: 'Pale Firmament',
  ramps,
  fog: SPADES.fog ?? r['sky']![2]!,
  // The Firmament's own cloud terrain (`spades-cloud-tiles`, + `spades-cloud-mech`); `spades-tiles` is the pearl
  // masonry kept for the Ace sanctum.
  tileset: 'spades-cloud-tiles',
  // §12.3: endless cloud banks under a pale sun (far), floating pearl ruins and bell towers (mid), gibbets with bells
  // in the near cumulus (near), dark cathedral spires in the foreground (≈ 1.3).
  backdrops: [
    { id: 'spades-far', scroll: 0.1 },
    { id: 'spades-mid', scroll: 0.3 },
    { id: 'spades-near', scroll: 0.6 },
    { id: 'spades-fg', scroll: 1.3 },
  ],
  // §12.3: pale feathers, once the framework renders that preset (the view draws only 'spores' today).
  particles: ['feathers'],
  // §12.3: darkness 0.15 (the enemies are the darkest things on screen); pearl candlelight; the ambient is the
  // shadow's mid violet, so the little darkness there is reads as overcast, not night.
  light: { ambient: sh[1]!, darkness: SPADES.darkness ?? 0.15, colors: SPADES.lights ?? ['#f4e3b5'] },
  // §12.3: a dissolving cloud fades 0.8 s after Nil first stands on it and is gone 3 s.
  crumble: { delay: 96, gone: 360 },
  skins: {
    // Read by the view today (`src/phaser/biomeView.ts`): decor (one sheet: top/bottom/side clips) and the lantern
    // (the ♠ mourning lights: a censer on a chain under a ceiling, a pearl candle cluster on a floor).
    lantern: 'spades-props',
    decorTop: 'spades-decor',
    decorBottom: 'spades-decor',
    decorSide: 'spades-decor',
    // Drawn for the framework's slots the view doesn't read yet (CLUBS Request #2, Phase 4); until then the mech tiles
    // come from the generated `spades-cloud-mech`. `spades-skins`, one clip per slot, sliced from that same painter
    // (`assets/spades/tiles.ts`) so nothing changes look: pearl slabs on bronze brackets, ink thorns (frames follow
    // `TileMap.spikeDir`), the dissolving cloud, the ink mire (+ `liquidGlow`, its violet sheen), the pearl-lit
    // updraft (a 4-frame rising loop). No vine or rope in ♠ (the user: no ropes anywhere).
    oneway: 'spades-skins',
    spikes: 'spades-skins',
    crumble: 'spades-skins',
    liquid: 'spades-skins',
    updraft: 'spades-skins',
    // The rank-7 Collapsing Cloudbank (a seamless 160-px lip, the lobed underside with reapers' hands, under a tiling
    // body; it falls from above), the 9♠ ink pod in its pearl cage, and the 6♠ Pip-Bearer's pearl reliquary.
    threat: 'spades-threat',
    nest: 'spades-nest',
    bearer: 'spades-bearer',
  },
  songs: { explore: 'spades.explore', combat: 'spades.combat' },
};

const pe = r['pearl']!;
const s = SPADES_BIOME.skins!;

/**
 * ♠ Ace sanctum skin (DESIGN_BIBLE §10, docs/BIOME_KIT.md §7; texture plan row 14): a cloud temple with pearl columns.
 * BAZAAR's `A*` layout picks it by id (falling back to biome `S`). The pearl masonry the shared painter makes
 * (`spades-tiles`: a cream lip over pale violet ashlar) instead of the cloud terrain, under three calm planes
 * (`spades-sanctum-*`: a warm sun over the cloud sea, a domed rotunda and colonnades on cloud isles, a portico of
 * pearl columns; no foreground spires), darkness 0.06 (≤ half of ♠'s 0.15) pulled toward the pearl's old gold
 * instead of violet, and pearl lights. Its fountain is the prop `fountain-basin-S`.
 */
export const SPADES_SANCTUM_BIOME: BiomeDef = {
  id: 'sanctum-S',
  name: 'The Pearl Temple',
  ramps,
  fog: SPADES.fog ?? r['sky']![2]!,
  tileset: 'spades-tiles',
  backdrops: [
    { id: 'spades-sanctum-far', scroll: 0.1 },
    { id: 'spades-sanctum-mid', scroll: 0.3 },
    { id: 'spades-sanctum-near', scroll: 0.6 },
  ],
  // Pale feathers drifting down once the framework renders the preset (as biome `S`).
  particles: ['feathers'],
  // Warm pearl light: [0] cream, [1] gold, [2] white.
  light: { ambient: pe[0]!, darkness: 0.06, colors: [pe[2]!, pe[1]!, r['cloud']![4]!] },
  skins: { lantern: s.lantern!, decorTop: s.decorTop!, decorBottom: s.decorBottom!, decorSide: s.decorSide! },
  // The sanctum's own song (BIBLE §16.2: `fountain`), as `songFor` picks for an Ace.
  songs: { explore: 'fountain' },
};
