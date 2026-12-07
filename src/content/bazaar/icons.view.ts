/**
 * BAZAAR's icons for the view side (P3-BZ-T02): the pack's own pure grids (`icons.ts`), by role.
 * - `boonIcon`: the 24×32 boon card (tooltip, Fortune verdict);
 * - `wareIcon`: the 24×24 ware medallion (tooltip);
 * - `emblemIcon`: the bare 16×16 emblem (Fortune reels, a boon floating over the altar);
 * - `wareArt`: the bare 14×14 ware (floating over its drum on the boardwalk).
 */
import type { BoonId, WareId } from '../../schema/index.ts';
import { BAZAAR_ICONS, type IconPix } from './icons.ts';

const get = (id: string): IconPix => BAZAAR_ICONS[id]!;

export const boonIcon = (id: BoonId): IconPix => get(`card-${id}`);
export const wareIcon = (id: WareId): IconPix => get(`medal-${id}`);
export const emblemIcon = (id: BoonId): IconPix => get(`emblem-${id}`);
export const wareArt = (id: WareId): IconPix => get(`ware-${id}`);
