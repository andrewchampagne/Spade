/** The stage manager's sheet: one transparent pixel (an invisible actor; `src/content/court/arena/stage.ts`). */
import type { GridSheet } from '../../../src/schema/art.ts';

const sheet: GridSheet = {
  id: 'court-stage',
  palette: ['#000000', '#ffffff'],
  frameW: 1,
  frameH: 1,
  clips: { idle: [['0']] },
};

export default sheet;
