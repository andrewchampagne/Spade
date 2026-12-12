/**
 * The VOID view pack: importing the arena registers the Void's room runtime (skies, post shader, particles) and the
 * God of Spades' fight effects with the framework's VFX registry; `faces` are the four Void cards' portrait faces.
 */
import type { ViewPack } from '../../schema/index.ts';
import './arena/index.view.ts';
import { VOID_FACES } from './faces.view.ts';

const views: ViewPack = { id: 'void', faces: VOID_FACES };

export default views;
