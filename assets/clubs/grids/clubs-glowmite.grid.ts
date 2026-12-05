/**
 * Glowmite (DESIGN_BIBLE §13.2, S 14×10): a low teal mite, its carapace dotted with cyan glow-spots, one amber eye,
 * two antennae. 16×12 frames, feet on the bottom row, facing right. Clips: idle 2 (the spots breathe), move 4 (legs
 * scuttle, a 1 px bob), windup/attack (alias idle: it never attacks), hurt 1 (recoil, spots flare), death 4 (it curls,
 * flares and bursts into motes; the 5-tile light pulse is a sim event). 8 colours: `CLUBS` moss, biolume, one amber.
 * Drawn new (Fire-Skull's glow as loose reference, docs/ART_SOURCES.md §3).
 */
import { CLUBS } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const W = 16;
const H = 12;
const r = CLUBS.ramps;
const palette = ['#000000', r['moss']![0]!, r['moss']![1]!, r['moss']![2]!, r['moss']![3]!, r['biolume']![0]!, r['biolume']![1]!, r['amber']![2]!];
/** o outline (moss 0) · d shade · m body · q lit top · b glow-spot · w spot core · e amber eye. */
const K: Record<string, number> = { o: 1, d: 2, m: 3, q: 4, b: 5, w: 6, e: 7 };

/** The body without legs (rows 0–9). */
const BODY = `
................
............o...
.....ooooo...o..
...oodmmmmoo.o..
..odmbmmbmmqoo..
.odmbwmmbwmqqqo.
.odmmbmmmbmmqeo.
.oddmmmmmmmmmqo.
..oddddddddddo..
..oooooooooooo..`;

/** Leg rows (10–11), four scuttle phases. */
const LEGS = [
  ['..o..o..o..o..o.', '.o..o..o..o..o..'],
  ['...o..o..o..o...', '...o..o..o..o...'],
  ['.o..o..o..o..o..', '..o..o..o..o..o.'],
  ['...o..o..o..o...', '...o..o..o..o...'],
];

const mite = (legs: readonly string[], dy = 0): Pix => new Pix(W, H).art(0, dy, BODY, K).art(0, 10, legs.join('\n'), K);
/** Swaps palette indices (glow flares, hurt flash). */
const swap = (p: Pix, map: Readonly<Record<number, number>>): Pix => {
  const q = p.clone();
  for (let i = 0; i < q.px.length; i++) q.px[i] = map[q.px[i]!] ?? q.px[i]!;
  return q;
};
const flare = { [K.b!]: K.w!, [K.w!]: K.w! };

const idle = [mite(LEGS[1]!), swap(mite(LEGS[1]!), flare).p(13, 1, K.o!).p(12, 1, 0)];
/** Bob frames lift the body 1 px; the top leg row repeats in the gap so the feet stay on the bottom row. */
const bob = (legs: readonly string[]): Pix => mite(legs, -1).art(0, 9, legs[0]!, K);
const move = [mite(LEGS[0]!), bob(LEGS[1]!), mite(LEGS[2]!), bob(LEGS[3]!)];
const hurt = [swap(mite(LEGS[1]!), { ...flare, [K.m!]: K.q!, [K.d!]: K.m! }).shift(-1, 0)];

/** Death: curls and flares, a ring of spots, then scattered motes. */
const death = [
  swap(mite(LEGS[1]!, 1), { ...flare, [K.m!]: K.q!, [K.q!]: K.b! }),
  new Pix(W, H).art(3, 3, `
..owwwwo..
.owbbbbwo.
owb....bwo
owb....bwo
.owbbbbwo.
..owwwwo..`, K),
  new Pix(W, H).art(1, 1, `
....w..w....
.b........b.
w..........w
............
w..........w
.b........b.
....w..w....`, K),
  new Pix(W, H).art(0, 0, `
.b............b.
................
...w........w...
................
................
.......b........
................
..b..........b..`, K),
];

const sheet: GridSheet = {
  id: 'clubs-glowmite',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    idle: idle.map((p) => p.rows()),
    move: move.map((p) => p.rows()),
    windup: idle.map((p) => p.rows()),
    attack: idle.map((p) => p.rows()),
    hurt: hurt.map((p) => p.rows()),
    death: death.map((p) => p.rows()),
  },
};

export default sheet;
