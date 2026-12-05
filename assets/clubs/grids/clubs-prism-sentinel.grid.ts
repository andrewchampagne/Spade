/**
 * Prism Sentinel (DESIGN_BIBLE §13.2, M 24×32): a stone idol, a crown of three violet crystal spires over a head band
 * with one cyan eye, a carved ♣ on its column, and a faceted prism lens set low in its front (the beam leaves it 14 px
 * above the feet); a mossy, root-wrapped plinth. 32×36 frames, feet on the bottom row, facing right.
 * Clips: idle 2 (the lens dim, the eye breathes), windup 2 (the lens charges cyan; frame 1 adds the #fff4c8 glint
 * on the lens), attack 2 (the lens blazes, a beam stub out of it, flickering), recover 2 (the lens cools dark, a wisp
 * of smoke), hurt 1 (recoil, the crown flashes), death 4 (the crown shatters, the idol cracks and sinks). No move
 * clip: it never moves. 12 colours: `CLUBS` void, stone, crystal, biolume, moss, root + the universal glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const W = 32;
const H = 36;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 1), c('stone', 1), c('stone', 2), c('stone', 3), c('crystal', 0), c('crystal', 1), c('crystal', 2),
  c('biolume', 0), c('biolume', 1), c('moss', 1), c('root', 1), UNIVERSAL.ramps['glint']![0]!,
];
/** o outline · d m l stone (dark → lit) · c C P crystal (deep → pale) · b w biolume · g moss · r root · x glint. */
const K: Record<string, number> = { o: 1, d: 2, m: 3, l: 4, c: 5, C: 6, P: 7, b: 8, w: 9, g: 10, r: 11, x: 12 };

/** The crown: three spires, the middle one tallest (rows 1–10). */
const CROWN = `
..........oo
.........oPCo
.........oPCo
........oPPCco
....o...oPCCco.o
...oPo..oPCCcooPo
...oPCo.oPCCcoPCo
..oPCcooPPCCcoPCco
..oPCcooPCCCcoPCco
..oPCcooPCCCcoPCco`;

/** Head band, column with a carved ♣, plinth (rows 11–35). The lens is drawn per frame. */
const BODY = `
..oooooooooooooooooo
.odmmmmmmmmmmmmmlllo
.odmmmmmmmmmmmmlbblo
.odddmmmmmmmmmmmlllo
..oooommmmmmmmmlloo
....odmmmmggmmmllo
....odmmmmggmmmllo
....odmmggmgggmllo
....odmmgggggggllo
....odmmggmgmggllo
....odmmmmmgmmmllo
....odmmmmgggmmllo
....odmmmmmmmmmllo
...oddmmmmmmmmmlllo
...odmmmmmmmmmmmllo
...odmmmmmmmmmmmllo
..oddmmmmmmmmmmmlllo
.oodmmmmmmmmmmmmmllooo
oggggggggggggggggggggo
odmmmmmmmmmmmmmmmllllo
odmmmmmmmmmmmmmmmllllo
odrmmmmmmmmmmmrmmllrlo
odrrmmmmmmmmmrrmmlrrlo
orrrrmmmmmmmrrrrmrrrro
.oooooooooooooooooooo`;

/** The lens (a faceted diamond, centre about (24, 21)); L its core, Q the hot centre, set per frame. */
const LENS = `
..ooo
.oPCCo
oPCLLCo
oPLQQLCo
oCLQQLco
.oCLLco
..occo
...oo`;

const idol = (dy: number, crown: boolean): Pix => {
  const p = new Pix(W, H).art(4, 11 + dy, BODY, K);
  return crown ? p.art(4, 1 + dy, CROWN, K) : p;
};
/** The idol with its lens: core `L`, centre `Q`. */
const sentinel = (core: number, hot: number, dy = 0, crown = true): Pix => idol(dy, crown).art(19, 17 + dy, LENS, { ...K, L: core, Q: hot });

/** Eye: bright (w) or breathing low (b). */
const eye = (p: Pix, on: boolean): Pix => p.p(20, 13, on ? K.w! : K.b!).p(21, 13, on ? K.w! : K.b!);
/** The #fff4c8 glint on the lens: a 5-px star. */
const glint = (p: Pix): Pix => p.p(23, 18, K.x!).p(23, 19, K.x!).p(23, 23, K.x!).p(21, 21, K.x!).p(26, 20, K.x!).p(27, 20, K.x!).p(23, 20, K.x!);
/** A beam stub out of the lens to the frame's edge (the segments carry it on). */
const stub = (p: Pix, k: number): Pix => {
  for (let x = 27; x < W; x++) {
    p.p(x, 19, K.o!).p(x, 20, K.C!).p(x, 21, K.w!).p(x, 22, K.C!).p(x, 23, K.o!);
    if ((x + k) % 3 === 0) p.p(x, 21, K.x!);
  }
  return p;
};

const idle = [eye(sentinel(K.c!, K.C!), true), eye(sentinel(K.c!, K.C!), false)];
const windup = [eye(sentinel(K.C!, K.b!), true), glint(eye(sentinel(K.b!, K.w!), true))];
const attack = [stub(eye(sentinel(K.w!, K.x!), true), 0), stub(eye(sentinel(K.b!, K.w!), true), 1).p(27, 18, K.w!).p(27, 24, K.w!)];
/** Cooling: the lens dark, a wisp of smoke rising off it. */
const recover = [
  eye(sentinel(K.c!, K.c!), true).p(26, 16, K.d!).p(27, 15, K.d!),
  eye(sentinel(K.c!, K.C!), false).p(27, 14, K.d!).p(26, 12, K.d!),
];
/** Struck: knocked back 1 px, the crown flashes pale. */
const flash = (p: Pix): Pix => {
  const q = p.clone();
  for (let i = 0; i < q.px.length; i++) if (q.px[i] === K.C! || q.px[i] === K.c!) q.px[i] = K.P!;
  return q;
};
const hurt = [flash(eye(sentinel(K.c!, K.C!), true)).shift(-1, 0)];

/** Death: the crown shatters (shards fly), the idol cracks and sinks into its plinth, the lens goes out. */
const crack = (p: Pix, dy: number): Pix => p.p(16, 22 + dy, K.o!).p(15, 23 + dy, K.o!).p(15, 24 + dy, K.o!).p(14, 25 + dy, K.o!).p(15, 26 + dy, K.o!).p(14, 27 + dy, K.o!);
const dead = (dy: number): Pix => crack(sentinel(K.c!, K.c!, dy, false), dy);
const death = [
  flash(crack(sentinel(K.c!, K.c!), 0)),
  dead(1).art(6, 2, `
..P.......C
.....P.......
PC.........CP
....C....P...`, K),
  dead(3).art(2, 1, `
P.....................C
......C........P.......
.......................
C...................P..
..........P............`, K),
  dead(6).art(1, 30, `
.C........................P.
P..........................C`, K),
];

const sheet: GridSheet = {
  id: 'clubs-prism-sentinel',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    idle: idle.map((p) => p.rows()),
    windup: windup.map((p) => p.rows()),
    attack: attack.map((p) => p.rows()),
    recover: recover.map((p) => p.rows()),
    hurt: hurt.map((p) => p.rows()),
    death: death.map((p) => p.rows()),
  },
};

export default sheet;
