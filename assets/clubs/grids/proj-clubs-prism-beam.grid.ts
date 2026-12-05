/**
 * The Prism Sentinel's beam segment (DESIGN_BIBLE §13.2, §12.7 projectiles): 12×6, a cyan-white core in a violet
 * sheath, a 1-px dark outline, tapered ends; laid ≈ 11 px apart in flight they read as one beaded laser (a shape no
 * other ♣ shot has). One frame. The atlas key `proj-clubs-prism-beam` is the view's generated-shot texture key for
 * sprite `clubs-prism-beam` (`projectileTexture` in `src/phaser/actorArt.ts` reuses an existing `proj-<sprite>`
 * texture), so this art stands in for the generic 6×6 shot (Request #7 asks for a proper hook). `CLUBS` + glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const r = CLUBS.ramps;
const palette = ['#000000', r['void']![1]!, r['crystal']![1]!, r['crystal']![2]!, r['biolume']![1]!, UNIVERSAL.ramps['glint']![0]!];
/** o outline · C P crystal · w biolume · x glint. */
const K: Record<string, number> = { o: 1, C: 2, P: 3, w: 4, x: 5 };

const seg = new Pix(12, 6).art(0, 0, `
..oooooooo..
.oCPPPPPPCo.
oPwwxwwxwwPo
oPwxwwxwwwPo
.oCPPPPPPCo.
..oooooooo..`, K);

const sheet: GridSheet = { id: 'proj-clubs-prism-beam', palette, frameW: 12, frameH: 6, clips: { fly: [seg.rows()] } };

export default sheet;
