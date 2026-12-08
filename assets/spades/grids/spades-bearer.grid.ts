/**
 * The ♠ Pip-Bearer's seal (DESIGN_BIBLE §6.2, BIOME_KIT §6; the `bearer` skin slot; 6♠ The Drifting Graves): the pip
 * seal as a fleeing bearer carries it, a pearl reliquary (a little gothic shrine: a cross on its arch, a lit pearl
 * frame) slung on a bronze chain across the back, the violet ♠ glowing in the ink behind its window. Readable at a
 * glance while the carrier runs: a gold arch with a bright ♠ in a dark window. 12×16 frames (the framework seal's
 * size), the chain on the bottom rows (it overlaps the carrier's back: the view draws the seal at the actor's top +
 * 4 px, origin bottom-centre).
 * Clips: `carry` 4 (the ♠ breathes: lit, a glint at its heart, lit, half-lit), `cower` 2 (it dims and flares while
 * the carrier shivers), + `carryGlow` / `cowerGlow` (violet and the glint only). A 1-px grey-violet outline
 * (`shadow` 0). 11 colours: `SPADES` pearl, ink, violet, bronze, shadow + the universal glint. Drawn new.
 * The view does not read the `bearer` slot yet (CLUBS Request #2): this sheet waits for Phase 4.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const FW = 12;
const FH = 16;
const r = SPADES.ramps;
const pe = r['pearl']!;
const vi = r['violet']!;
const br = r['bronze']!;
const palette = ['#000000', r['ink']![0]!, r['ink']![1]!, pe[0]!, pe[1]!, pe[2]!, vi[0]!, vi[1]!, UNIVERSAL.ramps['glint']![0]!, br[0]!, br[1]!, r['shadow']![0]!];
/** a b ink · e f g pearl · u v violet · y glint · k l bronze · o outline. */
const KEY: Record<string, number> = { a: 1, b: 2, e: 3, f: 4, g: 5, u: 6, v: 7, y: 8, k: 9, l: 10, o: 11 };
const EMISSIVE = new Set([KEY.u!, KEY.v!, KEY.y!]);

/** The reliquary: a cross on a pointed arch, a pearl frame lit on the left, an ink window, a sill and foot. */
const BOX = `
......g.....
.....gfe....
......f.....
.....gfe....
....gfbfe...
...gfbbbfe..
..gfbbbbbfe.
.gfbbbbbbbfe
.gfbbbbbbbfe
.gfbbbbbbbfe
.gfbbbbbbbfe
.gfabbbbbafe
.gfffffffffe
..eeeeeeeee.`;
/** The bronze chain it hangs from, slung across the carrier's back. */
const CHAIN = `
.lk.......kl
..lkklkklkl.`;

/** A 1-px outline round the silhouette (on transparent pixels next to the art). */
function rim(p: Pix): Pix {
  return p.outline(KEY.o!);
}

function frame(pip: string, dy = 0): Pix {
  const p = new Pix(FW, FH);
  p.art(0, dy, BOX, KEY);
  p.art(4, 6 + dy, pip, KEY);
  p.art(0, 14, CHAIN, KEY);
  return rim(p);
}

const LIT = `
..v..
.vvv.
vvvvv
vvvvv
..u..
.uvu.`;
const GLINT = `
..v..
.vyv.
vvyvv
vvvvv
..v..
.vvv.`;
const HALF = `
..u..
.uvu.
uvvvu
uuvuu
..u..
.uuu.`;
const DIM = `
..u..
.uuu.
uuuuu
uuuuu
..a..
.aua.`;
const carry = [frame(LIT), frame(GLINT), frame(LIT), frame(HALF)];
const cower = [frame(DIM, 1), frame(GLINT, 0)];

const sheet: GridSheet = {
  id: 'spades-bearer',
  palette,
  frameW: FW,
  frameH: FH,
  clips: {
    carry: carry.map((f) => f.rows()),
    cower: cower.map((f) => f.rows()),
    carryGlow: carry.map((f) => f.only(EMISSIVE).rows()),
    cowerGlow: cower.map((f) => f.only(EMISSIVE).rows()),
  },
};

export default sheet;
