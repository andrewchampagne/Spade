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
    // The slice's decor and lantern art until the CLUBS decor and props pass replaces them (checklist: edge decor).
    lantern: 'core-clubs-props',
    glowbloom: 'core-clubs-props',
    decorTop: 'core-clubs-decor',
    decorBottom: 'core-clubs-decor',
    decorSide: 'core-clubs-decor',
  },
  songs: { explore: 'clubs.explore', combat: 'clubs.combat' },
};
