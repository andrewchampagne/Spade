/**
 * One transparent frame (VOID stream): the sheet of the Void's invisible actors (the stage manager, the Hellfire volley,
 * the pyre; `src/content/void/hazards.ts`), which the arena view draws from their state instead.
 */
import type { GridSheet } from '../../../src/schema/art.ts';

const sheet: GridSheet = { id: 'void-blank', palette: ['#000000'], frameW: 2, frameH: 2, clips: { idle: [['00', '00']] } };

export default sheet;
