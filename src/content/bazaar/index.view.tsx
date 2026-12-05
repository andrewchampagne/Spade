/**
 * BAZAAR's view pack (ARCHITECTURE §4.5): the `shop.tooltip` and `fortune` overlays (P3-BZ-T01). Importing
 * `dress.view.ts` registers the tent's stage dressing and the shop VFX with the VFX registry (`ViewPack.vfx` is not
 * read by the framework yet: Request #3). Importing `weapons/weapons.view.ts` skins Nil's swings for the bazaar weapons.
 */
import type { ViewPack } from '../../schema/index.ts';
import './dress.view.ts';
import './weapons/weapons.view.ts';
import { BAZAAR_OVERLAYS } from './overlays.view.tsx';

const views: ViewPack = {
  id: 'bazaar',
  overlays: BAZAAR_OVERLAYS,
};

export default views;
