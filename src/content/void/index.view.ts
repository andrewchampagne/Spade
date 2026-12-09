/**
 * The VOID view pack: importing the arena registers the Void's room runtime (skies, post shader, particles) and the
 * God of Spades' fight effects with the framework's VFX registry.
 */
import type { ViewPack } from '../../schema/index.ts';
import './arena/index.view.ts';

const views: ViewPack = { id: 'void' };

export default views;
