/**
 * The COURT view pack: importing these registers the bosses' VFX (`bosses/fx.view.ts`, BOSSES stream) and the
 * arenas' light and shader layers (`arena/index.view.ts`, ARENAS stream) with the framework's registries.
 */
import type { ViewPack } from '../../schema/index.ts';
import './arena/index.view.ts';
import './bosses/fx.view.ts';

const views: ViewPack = { id: 'court' };

export default views;
