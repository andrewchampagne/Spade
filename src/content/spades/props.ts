/**
 * ♠ props (docs/BIOME_KIT.md §3, §7; DESIGN_BIBLE §12.3; texture plan rows 13–14 in progress/P3-SPADES.md): the
 * Firmament's scenery, placed by id in 2♠–10♠, and the Ace sanctum's fountain. One sheet per prop
 * (`assets/spades/grids/spades-prop-<id>.grid.ts`, drawn with `assets/spades/propkit.ts`), frame = the prop's size,
 * clip `idle` (+ `idleGlow`, the emissive pixels). Standing art sits on the cell's floor. No gallows and no ropes
 * (the user): the bells hang on bronze chains. Nothing in the view draws `PropDef`s yet (CLUBS Request #10), except
 * BAZAAR's sanctum, which draws `fountain-basin-S` by id. Pure data.
 */
import type { PropDef } from '../../schema/index.ts';
import { SPADES } from '../palettes.ts';

const candle = SPADES.ramps['pearl']![2]!;
const violet = SPADES.ramps['violet']![1]!;
const water = SPADES.ramps['sky']![2]!;

export const SPADES_PROPS: readonly PropDef[] = [
  // The sky temples' ruins (P3-SP-T22b; BIBLE §12.3 "pearl ruins, bell towers"). The belfry's bell swings
  // (`idle` 4, background life); the rest stand still.
  { id: 'firmament-belfry', sheet: 'spades-prop-firmament-belfry', w: 32, h: 48, layer: 'back' },
  { id: 'firmament-fallen-bell', sheet: 'spades-prop-firmament-fallen-bell', w: 32, h: 24, layer: 'back' },
  { id: 'firmament-pearl-column', sheet: 'spades-prop-firmament-pearl-column', w: 16, h: 64, layer: 'back' },
  { id: 'firmament-broken-column', sheet: 'spades-prop-firmament-broken-column', w: 24, h: 32, layer: 'back' },
  { id: 'firmament-broken-statue', sheet: 'spades-prop-firmament-broken-statue', w: 32, h: 32, layer: 'back' },
  { id: 'firmament-weeping-angel', sheet: 'spades-prop-firmament-weeping-angel', w: 24, h: 48, layer: 'back' },
  // The graves and the mourning: the headstones in their drift, the knight's bier (`idle` 2, its two candles
  // flicker), the tenebrae hearse (`idle` 2, five flames flicker, two wicks smoke) and the reliquary (`idle` 4, the
  // violet ♠ breathes).
  { id: 'firmament-gravestones', sheet: 'spades-prop-firmament-gravestones', w: 32, h: 24, layer: 'back' },
  { id: 'firmament-bier', sheet: 'spades-prop-firmament-bier', w: 48, h: 24, layer: 'back', glow: { color: candle, radius: 2 } },
  { id: 'firmament-mourning-candles', sheet: 'spades-prop-firmament-mourning-candles', w: 24, h: 32, layer: 'back', glow: { color: candle, radius: 3 } },
  { id: 'firmament-reliquary', sheet: 'spades-prop-firmament-reliquary', w: 24, h: 32, layer: 'back', glow: { color: violet, radius: 3 } },
  // The Ace sanctum's fountain (BIOME_KIT §7, texture plan row 14): a basin shaped like the ♠ pip in pearl stone,
  // `idle` 4 (the light-water shimmers) while full, `drained` after the gulp; bottom-centred on the fountain cell.
  { id: 'fountain-basin-S', sheet: 'spades-prop-fountain-basin-S', w: 48, h: 32, layer: 'actor', glow: { color: water, radius: 4 } },
];
