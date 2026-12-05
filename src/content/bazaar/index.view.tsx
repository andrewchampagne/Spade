/**
 * BAZAAR's view pack (ARCHITECTURE §4.5): the `shop.tooltip`, `fortune` and `prism-reel` overlays (P3-BZ-T01, T03)
 * and the faces of the Aces and Jokers (`faces.view.ts`, T11).
 * Importing `dress.view.ts` and `sanctum.view.ts` registers the tent's and the sanctum's dressing and VFX with the
 * VFX registry (`ViewPack.vfx` is not read by the framework yet: Request #3). It also installs the sanctum's biome
 * probe (`sanctum/levels.ts`: `sanctum-<S>` when a pack registers it, else the suit biome; Request #12).
 * Importing `weapons/weapons.view.ts` skins Nil's swings for the bazaar weapons (Request #9).
 */
import { registry } from '../packs.ts';
import type { ViewPack } from '../../schema/index.ts';
import './dress.view.ts';
import './weapons/weapons.view.ts';
import { BAZAAR_FACES } from './faces.view.ts';
import './sanctum.view.ts';
import { BAZAAR_OVERLAYS } from './overlays.view.tsx';
import { setSanctumBiomeProbe } from './sanctum/levels.ts';

setSanctumBiomeProbe((id) => registry.biome(id)?.id === id);

const views: ViewPack = {
  id: 'bazaar',
  overlays: BAZAAR_OVERLAYS,
  faces: BAZAAR_FACES,
};

export default views;
