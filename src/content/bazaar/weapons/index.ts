/** BAZAAR's four weapons (the Hammer, the Shotgun, the Staff and the Joker's Razor Deck; DESIGN_BIBLE §7.2). Pure. */
import type { WeaponDef } from '../../../schema/index.ts';
import { CARDS } from './cards.ts';
import { HAMMER } from './hammer.ts';
import { SHOTGUN } from './shotgun.ts';
import { STAFF } from './staff.ts';

export const BAZAAR_WEAPONS: readonly WeaponDef[] = [HAMMER, SHOTGUN, CARDS, STAFF];
