/**
 * ♣ Lanternroot Hollows (DESIGN_BIBLE §12.2, docs/BIOME_KIT.md §2): the CLUBS stream's biome `C`, overriding the
 * slice's core one. Sheets come from `assets/clubs/kit.ts` (`clubs-*`, built by `npm run art:build`). Pure data.
 */
import { CLUBS } from '../palettes.ts';
import type { BiomeDef } from '../../schema/index.ts';

const r = CLUBS.ramps;
const v = r['void']!;
const stone = r['stone']!;

/**
 * Ramp order matters to the framework's free-layout view: the first ramp is the darkness behind the level, the
 * second paints the 2-tile bound (`[0]` deep, `[1]` speckle and gate posts, `[2]` the lip and the gate's lit edge).
 * `bedrock` is void-black with the rim stone's lip, so the bound reads as deep rock behind the terrain, never gilt.
 */
const ramps: Readonly<Record<string, readonly string[]>> = {
  void: v,
  bedrock: [v[0]!, stone[1]!, stone[3]!],
  ...r,
};

export const CLUBS_BIOME: BiomeDef = {
  id: 'C',
  name: 'Lanternroot Hollows',
  ramps,
  fog: CLUBS.fog ?? v[2]!,
  tileset: 'clubs-tiles',
  // Far, mid, near (BIOME_KIT §2 scroll factors), then the foreground roots (≈ 1.3).
  backdrops: [
    { id: 'clubs-far', scroll: 0.1 },
    { id: 'clubs-mid', scroll: 0.3 },
    { id: 'clubs-near', scroll: 0.6 },
    { id: 'clubs-fg', scroll: 1.3 },
  ],
  // Cyan spores rising; drips (§12.2) once the framework renders that preset (Request #1).
  particles: ['spores', 'drips'],
  // §12.2: darkness 0.75; cyan biolume and amber lantern light; the ambient is the cave's black.
  light: { ambient: v[0]!, darkness: CLUBS.darkness ?? 0.75, colors: CLUBS.lights ?? ['#5fe3d2', '#f0a33a'] },
  crumble: { delay: 60, gone: 360 },
  skins: {
    // Read by the view today (`src/phaser/biomeView.ts`): decor (one sheet holds the top/bottom/side clips), the
    // lantern and the glowbloom (P3-CL-T13).
    lantern: 'clubs-props',
    glowbloom: 'clubs-props',
    decorTop: 'clubs-decor',
    decorBottom: 'clubs-decor',
    decorSide: 'clubs-decor',
    // Drawn for Phase 4 (Request #2): one clip per slot in `clubs-skins` (`bounce`, `liquid`, `bridge` with `*Glow`
    // overlays; `spikes` frames follow `TileMap.spikeDir`). Until it reads them the mech tiles come from `clubs-mech`.
    oneway: 'clubs-skins',
    spikes: 'clubs-skins',
    crumble: 'clubs-skins',
    liquid: 'clubs-skins',
    bounce: 'clubs-skins',
    bridge: 'clubs-skins',
    // The Pip-Bearer's seal (clips `carry` while fleeing, `cower` when cornered; Request #2).
    bearer: 'clubs-bearer',
    // The Rising Dark (rank 7): clips `lip` (waterline on row 14) and `body`, 160 px wide, tiling (Request #2).
    threat: 'clubs-threat',
    // The nest pod (rank 9): clips `idle` 3, `wobble` 2, `hatch` 2, `broken`, + `*Glow` overlays (Request #2).
    nest: 'clubs-nest',
  },
  songs: { explore: 'clubs.explore', combat: 'clubs.combat' },
};
