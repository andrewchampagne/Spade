/**
 * The sanctum keeper's sprite (P3-BZ-T08): one blank 2×2 frame. The keeper is an unseen stage hand
 * (`src/content/bazaar/sanctum/keeper.ts`); a real (empty) sheet stops the framework drawing its placeholder.
 */
import type { GridSheet } from '../../../src/schema/art.ts';

const sheet: GridSheet = { id: 'bazaar-keeper', palette: ['#000000'], frameW: 2, frameH: 2, clips: { idle: [['00', '00']] } };

export default sheet;
