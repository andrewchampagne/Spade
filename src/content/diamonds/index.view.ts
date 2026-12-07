/**
 * DIAMONDS' view pack (ARCHITECTURE §4.5), discovered by the view side (`src/table/index.ts`, `src/ui/overlays.ts`).
 * Importing the two modules below registers the ♦ effects with the VFX registry (`src/phaser/vfx.ts`, as BAZAAR does;
 * `ViewPack.vfx` is not read by the framework yet):
 * - `enemies/fx.view.ts`: the ♦ enemies' attack, hit and death effects (`cue.enemy.<id>.<cue>`, `enemy.<id>`, and the
 *   brains' presentational `vfx` ids), the way CLUBS' are done in `src/phaser/enemyFx/` (P3-DI-T26);
 * - `weald.view.ts`: the Crimson Weald's dressing (P3-DI-T24, T12).
 */
import type { ViewPack } from '../../schema/index.ts';
import './enemies/fx.view.ts';
import './weald.view.ts';

const views: ViewPack = { id: 'diamonds' };

export default views;
