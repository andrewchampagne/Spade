/**
 * HEARTS' view pack (ARCHITECTURE §4.5), discovered by the view side. Importing `enemies/fx.view.ts` registers the ♥
 * beasts' effects with the VFX registry (`src/phaser/vfx.ts`, as DIAMONDS and SPADES do).
 */
import type { ViewPack } from '../../schema/index.ts';
import './enemies/fx.view.ts';

const views: ViewPack = { id: 'hearts' };

export default views;
