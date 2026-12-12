/**
 * Limbo's biome (`court-limbo`, the 7s' boss room, `levels/limbo.ts`): no colour, no darkness, no backdrop planes and
 * no particles. The room view (`arena/limbo.view.ts`) paints the whole look over the terrain: a white void with black
 * slabs, inverting at phase 2. The tileset is a stand-in (the view covers it). Pure data.
 */
import type { BiomeDef } from '../../schema/index.ts';

export const LIMBO_BIOME: BiomeDef = {
  id: 'court-limbo',
  name: 'Limbo',
  // The first ramp is the free level's backdrop (the camera's clear colour), the second its rock.
  ramps: { white: ['#f4f4f4', '#e6e6e6', '#cfcfcf'], ink: ['#000000', '#101010', '#202020', '#303030'] },
  fog: '#e6e6e6',
  tileset: 'spades-tiles',
  backdrops: [],
  particles: [],
  light: { ambient: '#ffffff', darkness: 0, colors: ['#ffffff'] },
  songs: { explore: 'void.explore', combat: 'void.combat' },
};
