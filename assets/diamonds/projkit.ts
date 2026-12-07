/**
 * The ♦ shots (DESIGN_BIBLE §12.7 projectiles: ≥ 4 px, a 1-px dark outline, a shape unique to their enemy, never
 * terrain-coloured). The view draws a shot unrotated and unflipped (`proj-<sprite>`, a one-frame atlas), so each shot
 * has a right-flying and a left-flying sheet; the brain picks the sprite by its direction at the release.
 */
import { DIAMONDS, UNIVERSAL } from '../../src/content/palettes.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import { Pix } from './foekit.ts';

const r = DIAMONDS.ramps;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, r['foliage']![3]!, r['bark']![3]!, r['steel']![1]!, r['steel']![2]!, r['steel']![3]!,
  r['steel']![4]!, r['torch']![0]!, UNIVERSAL.ramps['glint']![0]!,
];
/** o ink · F crimson fletching · W ash shaft · b c d e steel · T torch · g glint. */
const K: Record<string, number> = { o: 1, F: 2, W: 3, b: 4, c: 5, d: 6, e: 7, T: 8, g: 9 };

/** One shot sheet from right-facing letter art; `left` mirrors it. */
export function shot(id: string, rightArt: string, left: boolean): GridSheet {
  const rows = rightArt.split('\n').map((l) => l.trim()).filter((l) => l.length);
  const w = rows[0]!.length;
  const p = new Pix(w, rows.length).art(0, 0, rightArt, K);
  const q = left ? p.flipX() : p;
  return { id, palette, frameW: w, frameH: rows.length, clips: { fly: [q.rows()] } };
}

/** The longbow's light arrow: 12×5, crimson fletching, an ash shaft, a steel bodkin. */
export const ARROW = `
.oo......o..
oFFoooooodo.
oFWWWWWWWdeo
oFFoooooodo.
.oo......o..`;

/** The crossbow's heavy bolt: 10×5, steel vanes, a dark iron shaft, a squat square head (it can't be cut). */
export const BOLT = `
.oo...ooo.
ocdooodddo
obbbbbbdeo
ocdooodddo
.oo...ooo.`;

/** The fire arrow: 13×6, its pitch-wrapped head burning, the flame streaming back over the shaft. */
export const FIRE_ARROW = `
.......ooTo..
.oo...oTFTTo.
oFFoooFTgTFTo
oFWWWWWbFTeeo
oFFoooooooooo
.oo..........`;

/** The ballista's oak bolt: 17×5, crimson vanes, a thick ash shaft, an iron head (heavy: it can't be cut). */
export const BALLISTA_BOLT = `
.ooo........ooo..
oFFFoooooooodddo.
oFWWWWWWWWWWcdeeo
oFFFoooooooodddo.
.ooo........ooo..`;

/** The repeater's iron bolt: 15×5, black-iron vanes and shaft, a bright steel head. */
export const REPEATER_BOLT = `
.oo........oo..
obboooooooodddo
obcccccccccddeo
obboooooooodddo
.oo........oo..`;
