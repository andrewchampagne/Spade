/**
 * The King Beneath (K♣; BOSSES stream): see `assets/court/gen/beneath.ts` (the skin) and `clips.ts` (the poses).
 * 160×128 frames, feet on the bottom row, facing right; the body 72×96 (the hitbox), the crown, mantle spikes and
 * scepter reach past it. Painted at build time from poses: no hand-typed rows.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { BENEATH } from '../gen/beneath.ts';
import { beneathExtras, BENEATH_KIND } from '../gen/beneathClips.ts';
import { buildSheet } from '../gen/sheet.ts';

const sheet: GridSheet = buildSheet('court-king-beneath', BENEATH, BENEATH_KIND, beneathExtras);

export default sheet;
