/**
 * Wisp (DESIGN_BIBLE §13.2, S 12×12): a hooded flame of cyan light, a dark cowl at the front holding one amber eye,
 * flame tips trailing up and back. 16×16 frames, the body's bottom on the bottom row, facing right.
 * Clips: idle 3 (the tips flicker), move 4 (a 1-px bob, the tips stream back), windup 2 (it douses: the body goes to
 * dark stone with a rim, only the eye burns; frame 1 adds the #fff4c8 glint on the eye), attack 2 (the dark dive,
 * tips flattened, a smoke trail), recover 2 (relit, dazed: the eye shut, then blinking), hurt 1 (flare, recoil),
 * death 4 (it gutters into a ring of motes). 12 colours: `CLUBS` moss, biolume, stone, void, one amber + the glint.
 * Drawn new (Fire-Skull's flame as loose reference, docs/ART_SOURCES.md §3).
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const W = 16;
const H = 16;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('moss', 0), c('moss', 1), c('moss', 2), c('moss', 3), c('biolume', 0), c('biolume', 1), c('void', 1),
  c('stone', 1), c('stone', 3), UNIVERSAL.ramps['glint']![0]!, c('amber', 3),
];
/** o outline · d m l moss (dark → light) · b w biolume · v cowl · s S doused body / rim · g glint · e eye. */
const K: Record<string, number> = { o: 1, d: 2, m: 3, l: 4, b: 5, w: 6, v: 7, s: 8, S: 9, g: 10, e: 11 };

/** The body, rows 4–15 (the tips above are drawn per frame). */
const BODY = `
..olbbbbboo.....
..olbwbbbbbboo..
.olbwwwbbbvvvlo.
.olbwwbbvvveelo.
.olbbwbbvvvvvlo.
.omlbbbbbvvvblo.
.omlbbbbbbbbblo.
..omlbbbbbbblo..
..omllbbbbllmo..
...odmlllllmo...
....oddmmmdo....
.....oooooo.....`;

/** One flame tip (rows 0–3) curling up and back; three flicker phases and a streamed-back one (move). */
const TIPS = [
  `
.o..............
.olo............
..olbo..........
..olbbo.........`,
  `
................
o...............
oloo............
.olbbo..........`,
  `
..o.............
.olo............
.olbo...........
..olbo..........`,
  `
................
................
oooo............
olbbboo.........`,
];

const wisp = (tips: number, dy = 0): Pix => new Pix(W, H).art(0, 4 + dy, BODY, K).art(0, dy, TIPS[tips]!, K);
/** Swaps palette indices. */
const swap = (p: Pix, map: Readonly<Record<number, number>>): Pix => {
  const q = p.clone();
  for (let i = 0; i < q.px.length; i++) q.px[i] = map[q.px[i]!] ?? q.px[i]!;
  return q;
};
/** Doused: the light goes out of the body (dark stone, a stone rim where it was outlined), the cowl and eye stay. */
const DOUSE = { [K.b!]: K.s!, [K.w!]: K.s!, [K.l!]: K.s!, [K.m!]: K.v!, [K.d!]: K.v!, [K.o!]: K.S! };
const glint = (p: Pix): Pix => p.p(12, 7, K.g!).p(12, 5, K.g!).p(12, 9, K.g!).p(14, 7, K.g!).p(15, 7, K.g!);
/** Shut eye (dazed): the eye row goes to cowl, a 1-px lid line under it. */
const shut = (p: Pix): Pix => p.p(11, 7, K.v!).p(12, 7, K.v!).p(11, 8, K.e!).p(12, 8, K.e!);

const idle = [wisp(0), wisp(1), wisp(2)];
const move = [wisp(3), wisp(3, 1).art(0, 0, '................', K), wisp(1), wisp(3, 1)];
const windup = [swap(wisp(1), DOUSE), glint(swap(wisp(3), DOUSE))];
/** The dive: doused, the tips flattened back into a smoke trail behind. */
const dive = (k: number): Pix => {
  const p = swap(wisp(3), DOUSE);
  const trail = k === 0 ? [[0, 9], [0, 11], [1, 13]] : [[0, 10], [0, 12], [1, 8]];
  trail.forEach(([x, y]) => p.p(x!, y!, K.S!));
  return glint(p.p(12, 5, 0).p(12, 9, 0));
};
const attack = [dive(0), dive(1)];
const recover = [shut(wisp(0)).shift(-1, 0), wisp(2).shift(1, 0)];
const hurt = [swap(wisp(1), { [K.b!]: K.w!, [K.l!]: K.b!, [K.m!]: K.l! }).shift(-1, 0)];

/** Death: it gutters (doused), flares into a ring, then scattered motes. */
const death = [
  swap(wisp(1, 1), { [K.b!]: K.w!, [K.m!]: K.b!, [K.l!]: K.w! }),
  new Pix(W, H).art(3, 5, `
..owwwwo..
.owbbbbwo.
owb....bwo
owb....bwo
owb....bwo
.owbbbbwo.
..owwwwo..`, K),
  new Pix(W, H).art(1, 3, `
....w..w.....
.b.........b.
w...........w
.............
.............
w...........w
.b.........b.
....w..w.....`, K),
  new Pix(W, H).art(0, 1, `
.b............b.
................
...w........w...
................
................
................
.......b........
................
..b..........b..`, K),
];

const sheet: GridSheet = {
  id: 'clubs-wisp',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    idle: idle.map((p) => p.rows()),
    move: move.map((p) => p.rows()),
    windup: windup.map((p) => p.rows()),
    attack: attack.map((p) => p.rows()),
    recover: recover.map((p) => p.rows()),
    hurt: hurt.map((p) => p.rows()),
    death: death.map((p) => p.rows()),
  },
};

export default sheet;
