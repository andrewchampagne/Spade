/**
 * The ♠ nest pod (DESIGN_BIBLE §6.2, BIOME_KIT §6; the `nest` skin slot; 9♠ The Ink Rookery, where every seal is a
 * pod): a glossy ink pod in a pearl birdcage on a pearl plinth, the violet ♠ glowing through the ink. It hatches
 * Inklings (the ♠ crawler). 16×16 frames, the framework nest's size (origin bottom-centre, the plinth on the bottom
 * row).
 * Clips: `idle` 3 (the ♠ breathes: dim, lit, full with a glint at its heart), `wobble` 2 (the 0.6 s before a hatch:
 * the pod rocks against the bars, violet cracks open), `hatch` 2 (the pod splits and light spills; then its top
 * bursts, ink flying, the bars bowed), `broken` 1 (the burst cage, a bar snapped, the shell halves in an ink puddle),
 * and `idleGlow` / `wobbleGlow` / `hatchGlow` (the lit pixels only: violet and the glint).
 * A 1-px grey-violet outline (`shadow` 0) so the pearl cage reads on the white sky and the cloud. 12 colours: `SPADES`
 * ink, pearl, violet, shadow + the universal glint. Drawn new. The view does not read the `nest` slot yet (CLUBS
 * Request #2): this sheet waits for Phase 4.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const S = 16;
const r = SPADES.ramps;
const ink = r['ink']!;
const pe = r['pearl']!;
const vi = r['violet']!;
const palette = ['#000000', ink[0]!, ink[1]!, ink[2]!, ink[3]!, pe[0]!, pe[1]!, pe[2]!, vi[0]!, vi[1]!, UNIVERSAL.ramps['glint']![0]!, r['shadow']![0]!];
/** a b c d ink (black → sheen) · e f g pearl · u v violet · y glint · o outline. */
const KEY: Record<string, number> = { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, u: 8, v: 9, y: 10, o: 11 };
const EMISSIVE = new Set([KEY.u!, KEY.v!, KEY.y!]);
const OUTLINE = KEY.o!;

/** A 1-px outline round the silhouette only: the air between the bars and the pod stays clear. */
function rim(p: Pix): Pix {
  const out = new Uint8Array(S * S);
  const stack: number[] = [];
  for (let i = 0; i < S; i++) stack.push(i, (S - 1) * S + i, i * S, i * S + S - 1);
  while (stack.length) {
    const i = stack.pop()!;
    if (out[i] || p.px[i]) continue;
    out[i] = 1;
    const x = i % S;
    const y = Math.floor(i / S);
    if (x > 0) stack.push(i - 1);
    if (x < S - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - S);
    if (y < S - 1) stack.push(i + S);
  }
  const src = p.clone();
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++)
      if (out[y * S + x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => src.get(x + dx!, y + dy!))) p.p(x, y, OUTLINE);
  return p;
}

/** The pod: a glossy ink egg, its sheen high on the left. 9×10. */
const POD = `
...cdc...
..cdcbb..
.cdbbbbb.
cdbbbbbba
cdbbbbbba
cbbbbbbba
cbbbbbbba
bbbbbbbaa
.bbbbbaa.
..abaaa..`;

/** The ♠ pip, 5×6, in three strengths. */
const PIP_DIM = `
..u..
.uuu.
uuuuu
uuuuu
..u..
.uuu.`;
const PIP_LIT = `
..v..
.vvv.
vvuvv
vvvvv
..u..
.uvu.`;
const PIP_FULL = `
..v..
.vyv.
vvyvv
vvvvv
..v..
.vvv.`;

/** The cage: a ring and finial, four bars (the outer two behind-dark, the front two lit) and the plinth. */
function cage(p: Pix, bowed = false, snapped = false): Pix {
  const k = KEY;
  // The finial and the ring.
  p.p(7, 0, k.g!);
  p.r(5, 1, 5, 1, k.f!).p(5, 1, k.g!).p(9, 1, k.e!);
  // The dome: the outer bars curve in to the ring.
  const out = bowed ? 1 : 0;
  for (const [x, y] of [[4, 2], [3, 3], [2, 4]] as const) p.p(x - (y > 2 ? out : 0), y, k.e!);
  for (const [x, y] of [[10, 2], [11, 3], [12, 4]] as const) p.p(x + (y > 2 ? out : 0), y, k.e!);
  for (let y = 5; y <= 12; y++) {
    const b = bowed && y > 5 && y < 11 ? 1 : 0;
    p.p(1 - b, y, k.e!).p(13 + b, y, k.e!);
  }
  // The front bars, lit on their left faces, over the pod.
  for (let y = 2; y <= 12; y++) {
    if (snapped && y >= 6 && y <= 9) continue;
    const b = bowed && y > 3 && y < 11 ? 1 : 0;
    p.p(4 - b, y, k.g!).p(10 + b, y, k.f!);
  }
  if (snapped) p.p(3, 10, k.g!).p(5, 5, k.g!); // the snapped ends, bent
  // The plinth: a lit lip, a body, a shaded foot.
  p.r(1, 13, 13, 1, k.g!).p(13, 13, k.f!);
  p.r(1, 14, 13, 1, k.f!).p(1, 14, k.g!).p(13, 14, k.e!);
  p.r(2, 15, 11, 1, k.e!);
  return p;
}

function frame(dx: number, pip: string, cracks = ''): Pix {
  const p = new Pix(S, S);
  p.art(3 + dx, 3, POD, KEY);
  p.art(5 + dx, 5, pip, KEY);
  if (cracks) p.art(3 + dx, 4, cracks, KEY);
  return rim(cage(p));
}

const CRACKS = `
.........
..u......
...u...v.
..u...u..
.........
.......u.
.u.....v.
..v......`;
const idle = [frame(0, PIP_DIM), frame(0, PIP_LIT), frame(0, PIP_FULL)];
const wobble = [frame(-1, PIP_FULL, CRACKS), frame(1, PIP_FULL, CRACKS)];

// The hatch: the pod splits down its middle and light spills out; then its top bursts and ink flies.
const split = new Pix(S, S);
split.art(3, 3, `
..cd.c...
.cdc.bb..
cdbbvbbb.
cdbuyubba
cdbvyvbba
cbbuyubba
cbbbvbbba
bbbbubbaa
.bbbbbaa.
..abaaa..`, KEY);
rim(cage(split));
const burst = new Pix(S, S);
burst.art(1, 1, `
..b....d....a.
.......y......
.c..v..y..v..b
....uvyyyvu...
..b..vyyyv..a.
.....uvyvu....
....bc.v.ba...
..d...........
...cdb...baa..
...cbbbbbbaa..
....abbbbaa...`, KEY);
rim(cage(burst, true));
const hatch = [split, burst];

// Broken: the burst cage with a front bar snapped, the shell halves lying in a puddle of ink on the plinth.
const broken = new Pix(S, S);
broken.art(2, 9, `
..cd.....bc.
.cdb....bbba
.cbba..abbba
abbbbaaaabaa`, KEY);
rim(cage(broken, true, true));

const sheet: GridSheet = {
  id: 'spades-nest',
  palette,
  frameW: S,
  frameH: S,
  clips: {
    idle: idle.map((f) => f.rows()),
    wobble: wobble.map((f) => f.rows()),
    hatch: hatch.map((f) => f.rows()),
    broken: [broken.rows()],
    idleGlow: idle.map((f) => f.only(EMISSIVE).rows()),
    wobbleGlow: wobble.map((f) => f.only(EMISSIVE).rows()),
    hatchGlow: hatch.map((f) => f.only(EMISSIVE).rows()),
  },
};

export default sheet;
