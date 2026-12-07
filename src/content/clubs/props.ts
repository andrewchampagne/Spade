/**
 * ♣ prop clusters (docs/BIOME_KIT.md §3, DESIGN_BIBLE §12.2 "lanterns, pews, candle shrines, crystal geodes" plus the
 * stream's own). One sheet per prop (`assets/clubs/grids/clubs-prop-<id>.grid.ts`), frame = the prop's size, clip
 * `idle` (+ `idleGlow`, the emissive pixels); `lantern-chain` and `spore-drift` loop (background life, ≤ 3 animating
 * per screen). Standing art sits on the cell's floor; `lantern-chain` hangs from the solid above. Nothing in the view
 * draws `PropDef`s yet (Request #10). The framework `lantern` is the light source; these are scenery. Pure data.
 */
import type { PropDef } from '../../schema/index.ts';
import { CLUBS } from '../palettes.ts';

const r = CLUBS.ramps;
const cyan = r['biolume']![0]!;
const amber = r['amber']![2]!;
const violet = r['crystal']![2]!;

export const CLUBS_PROPS: readonly PropDef[] = [
  { id: 'glowcap-cluster', sheet: 'clubs-prop-glowcap-cluster', w: 32, h: 24, layer: 'back', glow: { color: cyan, radius: 3 } },
  { id: 'crystal-geode', sheet: 'clubs-prop-crystal-geode', w: 32, h: 24, layer: 'actor', glow: { color: violet, radius: 2 } },
  { id: 'candle-shrine', sheet: 'clubs-prop-candle-shrine', w: 24, h: 24, layer: 'back', glow: { color: amber, radius: 3 } },
  { id: 'chapel-pew', sheet: 'clubs-prop-chapel-pew', w: 32, h: 16, layer: 'back' },
  { id: 'pilgrim-waystone', sheet: 'clubs-prop-pilgrim-waystone', w: 16, h: 32, layer: 'back', glow: { color: cyan, radius: 2 } },
  { id: 'oil-barrel', sheet: 'clubs-prop-oil-barrel', w: 16, h: 16, layer: 'actor' },
  { id: 'lantern-chain', sheet: 'clubs-prop-lantern-chain', w: 16, h: 48, layer: 'back', glow: { color: amber, radius: 3 } },
  { id: 'spore-drift', sheet: 'clubs-prop-spore-drift', w: 32, h: 32, layer: 'back', glow: { color: cyan, radius: 2 } },
  // The Ace sanctum (BIOME_KIT §7, P3-CL-T20). The fountain basin: `idle` 4 (the pool's shimmer) while full, `drained`
  // after the gulp, each with its `*Glow`; bottom-centred on the fountain cell. The grotto's pale cyan crystals.
  { id: 'fountain-basin-C', sheet: 'clubs-prop-fountain-basin-C', w: 48, h: 32, layer: 'actor', glow: { color: cyan, radius: 4 } },
  { id: 'sanctum-crystals', sheet: 'clubs-prop-sanctum-crystals', w: 32, h: 32, layer: 'back', glow: { color: cyan, radius: 3 } },
];
