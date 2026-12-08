/**
 * The King of the Pale Throne (K♠; BOSSES stream): see `assets/court/gen/pale.ts` (the skin) and `clips.ts` (the poses).
 * 160×128 frames, feet on the bottom row, facing right; the body 72×96 (the hitbox), the sunburst crown, cloud mantle and
 * scythe-sword reach past it. Painted at build time from poses.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { PALE } from '../gen/pale.ts';
import { paleExtras, PALE_KIND } from '../gen/paleClips.ts';
import { buildSheet } from '../gen/sheet.ts';

const sheet: GridSheet = buildSheet('court-king-pale-throne', PALE, PALE_KIND, paleExtras);

export default sheet;
