/**
 * The Iron Oak King (K♦; BOSSES stream): see `assets/court/gen/ironoak.ts` (the skin) and `clips.ts` (the poses).
 * 160×128 frames, feet on the bottom row, facing right; the body 72×96 (the hitbox), the antlers, crimson cloak and
 * greatsword reach past it. Painted at build time from poses.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { IRONOAK } from '../gen/ironoak.ts';
import { ironoakExtras, IRONOAK_KIND } from '../gen/ironoakClips.ts';
import { buildSheet } from '../gen/sheet.ts';

const sheet: GridSheet = buildSheet('court-king-iron-oak', IRONOAK, IRONOAK_KIND, ironoakExtras);

export default sheet;
