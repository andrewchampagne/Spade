/** BAZAAR's three weapons (the Hammer, the Razor Deck and the Staff; DESIGN_BIBLE §7.2). Pure. */
import type { WeaponDef } from '../../../schema/index.ts';
import { CARDS } from './cards.ts';
import { HAMMER } from './hammer.ts';
import { STAFF } from './staff.ts';

export const BAZAAR_WEAPONS: readonly WeaponDef[] = [HAMMER, CARDS, STAFF];
