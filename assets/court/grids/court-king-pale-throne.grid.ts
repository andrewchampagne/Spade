/**
 * The King of the Pale Throne (K♠) sheet (BOSSES stream): SpriteCook key poses (`assets/court/source/king-pale-throne.poses.png`) animated at build
 * time by `assets/court/gen/kingArt.ts`; the spec (palette, anchors, glints, fixes) is `PALE_ART` in `gen/kings.ts`.
 * Feet on the bottom row, facing right, the body on the centre column; phase 2 repeats every clip suffixed `2`.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { buildKingSheet } from '../gen/kingArt.ts';
import { PALE_ART } from '../gen/kings.ts';

const sheet: GridSheet = buildKingSheet(PALE_ART);

export default sheet;
