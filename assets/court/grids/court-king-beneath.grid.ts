/**
 * The King Beneath (K♣) sheet (BOSSES stream): SpriteCook key poses (`assets/court/source/king-beneath.poses.png`) animated at build
 * time by `assets/court/gen/kingArt.ts`; the spec (palette, anchors, glints, fixes) is `BENEATH_ART` in `gen/kings.ts`.
 * Feet on the bottom row, facing right, the body on the centre column; phase 2 repeats every clip suffixed `2`.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { buildKingSheet } from '../gen/kingArt.ts';
import { BENEATH_ART } from '../gen/kings.ts';

const sheet: GridSheet = buildKingSheet(BENEATH_ART);

export default sheet;
