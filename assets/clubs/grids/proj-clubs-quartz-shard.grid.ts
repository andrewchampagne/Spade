/**
 * The Quartz Hulk's crystal shard (DESIGN_BIBLE §13.2, §12.7 projectiles): 8×8, a violet quartz splinter tilted like
 * a thrown spike, its lit face pale crystal, a glint at the tip, a 1-px dark outline (a shape no other ♣ shot has:
 * the Sentinel's beam is a cyan bead, the Monk's orb amber). One frame. The atlas key `proj-clubs-quartz-shard` is
 * the view's generated-shot texture key for sprite `clubs-quartz-shard` (Request #7: the `proj-<sprite>` trick).
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const r = CLUBS.ramps;
const palette = ['#000000', r['void']![1]!, r['crystal']![0]!, r['crystal']![1]!, r['crystal']![2]!, UNIVERSAL.ramps['glint']![0]!];
/** o outline · d C P crystal (deep, shade, lit) · x glint. */
const K: Record<string, number> = { o: 1, d: 2, C: 3, P: 4, x: 5 };

const shard = new Pix(8, 8).art(0, 0, `
.....ooo
....oPxo
...oCPPo
..oCPPo.
.odCPo..
odCPo...
odCo....
.oo.....`, K);

const sheet: GridSheet = { id: 'proj-clubs-quartz-shard', palette, frameW: 8, frameH: 8, clips: { fly: [shard.rows()] } };

export default sheet;
