/**
 * CLUBS' view pack (ARCHITECTURE §4.5), discovered by the view side (`src/table/index.ts`, `src/ui/overlays.ts`).
 * Importing `enemies/fx.view.ts` registers the ♣ effects that live in this pack with the VFX registry
 * (`src/phaser/vfx.ts`; `ViewPack.vfx` is not read by the framework yet), as DIAMONDS does. The older club enemies'
 * effects stay in the framework's `src/phaser/enemyFx/`; new ones go here (P3-CL-T25, the Tallow Pilgrim).
 */
import type { ViewPack } from '../../schema/index.ts';
import './enemies/fx.view.ts';

const views: ViewPack = { id: 'clubs' };

export default views;
