/**
 * The Lantern Revenant's thrown lantern (DESIGN_BIBLE §13.2, §12.7 projectiles): 9×11, a brass cage with a blazing
 * amber glass and a white-hot core, a ring on top, a 1-px dark outline (the only ♣ shot shaped like a lantern; the
 * Monk's orb is a round amber bead). One frame. The atlas key `proj-clubs-revenant-lantern` is the view's
 * generated-shot texture key for sprite `clubs-revenant-lantern` (Request #7: the `proj-<sprite>` trick).
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const r = CLUBS.ramps;
const palette = ['#000000', r['void']![0]!, r['amber']![0]!, r['amber']![1]!, r['amber']![2]!, r['amber']![3]!, UNIVERSAL.ramps['glint']![0]!];
/** o outline · d a brass (dark, lit) · G Y glass, flame · x white-hot core. */
const K: Record<string, number> = { o: 1, d: 2, a: 3, G: 4, Y: 5, x: 6 };

const lantern = new Pix(9, 11).art(0, 0, `
...ooo...
...oao...
..oaaao..
.odaaaao.
odGGYGGao
odGYxYGao
odGYxYGao
odGGYGGao
.odaaaao.
..oddao..
...ooo...`, K);

const sheet: GridSheet = { id: 'proj-clubs-revenant-lantern', palette, frameW: 9, frameH: 11, clips: { fly: [lantern.rows()] } };

export default sheet;
