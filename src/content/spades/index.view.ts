/**
 * SPADES' view pack (ARCHITECTURE §4.5), discovered by the view side (`src/table/index.ts`, `src/ui/overlays.ts`).
 * Importing the modules below registers the ♠ effects with the VFX registry (`src/phaser/vfx.ts`, as DIAMONDS does):
 * - `enemies/fx.view.ts`: the ♠ enemies' attack, hit and death effects (`cue.enemy.<id>.<cue>`, `enemy.<id>`, and the
 *   brains' presentational `spades.<enemy>.<what>` vfx ids);
 * - `firmament.view.ts`: the Pale Firmament's dressing.
 */
import type { ViewPack } from '../../schema/index.ts';
import './enemies/fx.view.ts';
import './firmament.view.ts';

const views: ViewPack = { id: 'spades' };

export default views;
