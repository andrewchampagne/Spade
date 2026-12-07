/**
 * ♦ props (docs/BIOME_KIT.md §3, §7; DESIGN_BIBLE §12.4). One sheet per prop (`assets/diamonds/grids/diamonds-prop-<id>.grid.ts`),
 * frame = the prop's size, clip `idle` (+ `idleGlow`, the emissive pixels). Standing art sits on the cell's floor.
 * Nothing in the view draws `PropDef`s yet (CLUBS Request #10). Pure data.
 */
import type { PropDef } from '../../schema/index.ts';
import { DIAMONDS } from '../palettes.ts';

const rose = DIAMONDS.ramps['roseGold']!;

export const DIAMONDS_PROPS: readonly PropDef[] = [
  // The Ace sanctum's fountain (BIOME_KIT §7, P3-DI-T21): a basin shaped like the ♦ pip, `idle` 4 (the rose-gold pool
  // shimmers) while full, `drained` after the gulp; bottom-centred on the fountain cell.
  { id: 'fountain-basin-D', sheet: 'diamonds-prop-fountain-basin-D', w: 48, h: 32, layer: 'actor', glow: { color: rose[1]!, radius: 4 } },
];
