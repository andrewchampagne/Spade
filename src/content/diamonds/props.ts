/**
 * ♦ props (docs/BIOME_KIT.md §3, §7; DESIGN_BIBLE §12.4). One sheet per prop (`assets/diamonds/grids/diamonds-prop-<id>.grid.ts`),
 * frame = the prop's size, clip `idle` (+ `idleGlow`, the emissive pixels). Standing art sits on the cell's floor.
 * Nothing in the view draws `PropDef`s yet (CLUBS Request #10). Pure data.
 */
import type { PropDef } from '../../schema/index.ts';
import { DIAMONDS } from '../palettes.ts';

const rose = DIAMONDS.ramps['roseGold']!;
const torch = DIAMONDS.ramps['torch']![0]!;

export const DIAMONDS_PROPS: readonly PropDef[] = [
  // The Weald's scenery (P3-DI-T12; BIBLE §12.4 "campfires, weapon racks, banners, fallen knights" plus the stream's
  // own), placed by id in 2D–10D. Drawn with `assets/diamonds/propkit.ts`; the banners sway (`idle` 4, background life).
  { id: 'weald-fallen-knight', sheet: 'diamonds-prop-weald-fallen-knight', w: 32, h: 16, layer: 'back' },
  { id: 'weald-weapon-rack', sheet: 'diamonds-prop-weald-weapon-rack', w: 32, h: 24, layer: 'back' },
  { id: 'weald-rosebush', sheet: 'diamonds-prop-weald-rosebush', w: 24, h: 16, layer: 'back' },
  { id: 'weald-banner', sheet: 'diamonds-prop-weald-banner', w: 16, h: 40, layer: 'back' },
  { id: 'weald-royal-banner', sheet: 'diamonds-prop-weald-royal-banner', w: 24, h: 56, layer: 'back' },
  // The camp's fire: `idle` 4 (the tongues dance, an ember lifts), `idleGlow` the flames.
  { id: 'weald-campfire', sheet: 'diamonds-prop-weald-campfire', w: 24, h: 16, layer: 'back', glow: { color: torch, radius: 3 } },
  { id: 'weald-target', sheet: 'diamonds-prop-weald-target', w: 24, h: 24, layer: 'back' },
  { id: 'weald-tilt-post', sheet: 'diamonds-prop-weald-tilt-post', w: 16, h: 48, layer: 'back' },
  // The Ace sanctum's fountain (BIOME_KIT §7, P3-DI-T21): a basin shaped like the ♦ pip, `idle` 4 (the rose-gold pool
  // shimmers) while full, `drained` after the gulp; bottom-centred on the fountain cell.
  { id: 'fountain-basin-D', sheet: 'diamonds-prop-fountain-basin-D', w: 48, h: 32, layer: 'actor', glow: { color: rose[1]!, radius: 4 } },
];
