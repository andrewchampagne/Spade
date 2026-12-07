/** BAZAAR's three weapons (P3-BZ-T04–T06; DESIGN_BIBLE §7.2). Pure. */
import type { WeaponDef } from '../../../schema/index.ts';
import { DARTS } from './darts.ts';
import { MAUL } from './maul.ts';
import { RAPIER } from './rapier.ts';

export const BAZAAR_WEAPONS: readonly WeaponDef[] = [MAUL, DARTS, RAPIER];
