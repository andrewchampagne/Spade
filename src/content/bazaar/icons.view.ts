/**
 * The framework's small icons (`src/ui/icons.ts`) as `IconPix`, for the view side until P3-BZ-T02's own icons:
 * 12×16 boon cards, 12×12 ware flasks and the 10×12 reel emblems.
 */
import type { BoonId, WareId } from '../../schema/index.ts';
import { ICONS, KEY, type IconGrid } from '../../ui/icons.ts';
import type { IconPix } from './icons.ts';

const cache = new Map<string, IconPix>();
function fromGrid(id: string): IconPix {
  let hit = cache.get(id);
  if (hit) return hit;
  const g: IconGrid = ICONS[id]!;
  const px: string[] = [];
  for (const row of g.rows) for (const ch of row) px.push(KEY[ch] ?? '');
  hit = { w: g.w, h: g.h, px };
  cache.set(id, hit);
  return hit;
}

export const boonIcon = (id: BoonId): IconPix => fromGrid(`boon-${id}`);
export const wareIcon = (id: WareId): IconPix => fromGrid(`ware-${id}`);
export const emblemIcon = (id: BoonId): IconPix => fromGrid(`emblem-${id}`);
