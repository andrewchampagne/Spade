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
  // The camps, the lodge, the lists and the stair's foot (T12 part 3): every id the levels place now has art.
  { id: 'weald-tent', sheet: 'diamonds-prop-weald-tent', w: 32, h: 24, layer: 'back' },
  { id: 'weald-pavilion', sheet: 'diamonds-prop-weald-pavilion', w: 40, h: 32, layer: 'back' },
  { id: 'weald-throne', sheet: 'diamonds-prop-weald-throne', w: 24, h: 32, layer: 'back' },
  { id: 'weald-lance-rack', sheet: 'diamonds-prop-weald-lance-rack', w: 24, h: 32, layer: 'back' },
  { id: 'weald-herald-stand', sheet: 'diamonds-prop-weald-herald-stand', w: 16, h: 32, layer: 'back' },
  { id: 'weald-trophy', sheet: 'diamonds-prop-weald-trophy', w: 24, h: 24, layer: 'back' },
  { id: 'weald-armour-stand', sheet: 'diamonds-prop-weald-armour-stand', w: 16, h: 32, layer: 'back' },
  { id: 'weald-perch', sheet: 'diamonds-prop-weald-perch', w: 16, h: 24, layer: 'back' },
  { id: 'weald-kennel', sheet: 'diamonds-prop-weald-kennel', w: 32, h: 24, layer: 'back' },
  { id: 'weald-headsman-block', sheet: 'diamonds-prop-weald-headsman-block', w: 24, h: 16, layer: 'back' },
  { id: 'weald-gibbet', sheet: 'diamonds-prop-weald-gibbet', w: 24, h: 48, layer: 'back' },
  // The hermit's shrine (`idle` 2, the candle flickers) and the Wildfire's charred tree (`idle` 2, the embers pulse).
  { id: 'weald-shrine', sheet: 'diamonds-prop-weald-shrine', w: 16, h: 24, layer: 'back', glow: { color: torch, radius: 2 } },
  { id: 'weald-charred-tree', sheet: 'diamonds-prop-weald-charred-tree', w: 32, h: 48, layer: 'back', glow: { color: torch, radius: 2 } },
  // The Ace sanctum's fountain (BIOME_KIT §7, P3-DI-T21): a basin shaped like the ♦ pip, `idle` 4 (the rose-gold pool
  // shimmers) while full, `drained` after the gulp; bottom-centred on the fountain cell.
  { id: 'fountain-basin-D', sheet: 'diamonds-prop-fountain-basin-D', w: 48, h: 32, layer: 'actor', glow: { color: rose[1]!, radius: 4 } },
];
