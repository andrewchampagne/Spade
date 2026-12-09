/**
 * The Void (DESIGN_BIBLE §12.6, §15.1): the VOID stream's biome `void`, the one the four Void cards use. The terrain is
 * the kit's black card stock edged in gilt (`void-tiles` + `void-mech`, `assets/void/tiles.ts`); there are no parallax
 * planes: the arena view (`arena/`) paints each card's own sky, motes and light, as the King rooms do. Pure data.
 */
import type { BiomeDef } from '../../schema/index.ts';
import { VOID } from '../palettes.ts';

const r = VOID.ramps;
const v = r['void']!;
const g = r['goldEdge']!;

export const VOID_BIOME: BiomeDef = {
  id: 'void',
  name: 'The Void',
  // The first ramp is the darkness behind the level; `bedrock` paints a free bound (unused: the Void is card layout).
  ramps: { void: v, bedrock: [v[0]!, v[2]!, g[0]!], ...r },
  fog: VOID.fog ?? v[1]!,
  tileset: 'void-tiles',
  backdrops: [],
  // §12.6: void motes and drifting card debris (the arena view draws its own; the framework draws only 'spores').
  particles: ['void-motes'],
  // §12.6: darkness 0.6 in the palette; the arenas sit a little lighter so the painted sky reads, and the God's
  // light, the gilt and the void-fire glow above the darkness layer (the arena view's additive lights).
  light: { ambient: v[1]!, darkness: 0.42, colors: [...(VOID.lights ?? ['#a35cf0']), g[1]!] },
  crumble: { delay: 72, gone: 360 },
  songs: { explore: 'void.explore', combat: 'void.combat' },
};
