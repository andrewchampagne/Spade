/** The five shop wares (DESIGN_BIBLE §9.2). Pure data; `shop.ts` applies them. */
import type { WareDef, WareId } from '../schema/index.ts';
import { WARES } from './tuning.ts';

export const WARE_DEFS: readonly WareDef[] = [
  { id: 'heart-tonic', name: 'Heart Tonic', price: 45, rule: '+3 hearts at once (up to max).', icon: 'ware-heart-tonic' },
  { id: 'heart-vessel', name: 'Heart Vessel', price: 110, rule: '+1 max heart and heal 1 (cap 14).', icon: 'ware-heart-vessel' },
  { id: 'strength-draught', name: 'Strength Draught', price: 70, rule: '+10% damage for the run; at most 3 per run.',
    maxPerRun: WARES.maxStrength, icon: 'ware-strength-draught' },
  { id: 'invincibility-potion', name: 'Invincibility Potion', price: 60, rule: 'Carried (max 2); key 1 drinks: 5 s invulnerable.',
    maxHeld: WARES.maxPotions, icon: 'ware-invincibility-potion' },
  { id: 'death-defiance', name: 'Death Defiance', price: 180, rule: 'Held (max 1): at 0 hearts revive at 3 with 2 s invulnerability.',
    maxHeld: 1, icon: 'ware-death-defiance' },
];

/** Stock per shop (§9.2). */
export const WARE_STOCK: Readonly<Record<WareId, number>> = {
  'heart-tonic': 2, 'heart-vessel': 1, 'strength-draught': 1, 'invincibility-potion': 1, 'death-defiance': 1,
};

const BY_ID = new Map<string, WareDef>(WARE_DEFS.map((w) => [w.id, w]));

export function ware(id: WareId): WareDef {
  return BY_ID.get(id)!;
}
