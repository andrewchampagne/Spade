/**
 * The Shade (the 7s' boss in limbo): drawn by `../gen/shade.ts` (96×64 frames, facing right, the soles on the bottom row,
 * the body on column 48). Every clip but the roar and the death also comes suffixed `2`, white-outlined for the inverted
 * limbo of phase 2.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { buildShadeSheet } from '../gen/shade.ts';

const sheet: GridSheet = buildShadeSheet();

export default sheet;
