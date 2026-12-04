/**
 * The Lantern Monk's light orb (DESIGN_BIBLE §13.6, §12.7 projectiles): an 8×8 amber orb with a 1-px dark outline and
 * a glint core, on 12×12 frames (the orb centred). `fly` 3 (a flickering core, loops); `burst` 4 (the orb pops into
 * the pool of light: flash, ring, 6 motes, fading). `CLUBS` amber + biolume + the universal glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../gridkit.ts';

const S = 12;
const r = CLUBS.ramps;
const palette = ['#000000', r['void']![1]!, r['amber']![1]!, r['amber']![2]!, r['amber']![3]!, UNIVERSAL.ramps['glint']![0]!, r['biolume']![0]!, r['biolume']![1]!];
/** o outline · a A L amber → pale · w glint · E e biolume. */
const K: Record<string, number> = { o: 1, a: 2, A: 3, L: 4, w: 5, E: 6, e: 7 };

/** Fly frames: the core pulses glint → pale → glint, with a 1-px sparkle that wanders. */
const fly = [
  new Pix(S, S).art(2, 2, `
..oooo..
.oaAAao.
oaALLAao
oALwwLAo
oALwwLAo
oaALLAao
.oaAAao.
..oooo..`, K),
  new Pix(S, S).art(2, 2, `
..oooo..
.oaAAao.
oaAwLAao
oALLwLAo
oAwLLLAo
oaALLAao
.oaAAao.
..oooo..`, K).p(10, 1, K.w!),
  new Pix(S, S).art(2, 2, `
..oooo..
.oaALao.
oaLwwLao
oALwwLAo
oALLLLAo
oaALAAao
.oaAAao.
..oooo..`, K).p(1, 10, K.L!),
];

const burst = [
  new Pix(S, S).art(1, 1, `
...oooo...
..oLLLLo..
.oLwwwwLo.
oLww..wwLo
oLw....wLo
oLw....wLo
oLww..wwLo
.oLwwwwLo.
..oLLLLo..
...oooo...`, K),
  new Pix(S, S).art(0, 0, `
....LL..L...
..L......L..
.w........w.
L..........L
............
L..........E
E..........L
............
L..........L
.w........w.
..L......E..
....LE..L...`, K),
  new Pix(S, S).art(0, 0, `
.....E......
.E........e.
............
............
e...........
...........E
............
............
E...........
............
.e........E.
.....e......`, K),
  new Pix(S, S).art(0, 0, `
............
.....E......
.E..........
...........E
............
............
............
E...........
............
..........E.
............
............`, K),
];

const sheet: GridSheet = {
  id: 'core-lantern-orb',
  palette,
  frameW: S,
  frameH: S,
  clips: { fly: fly.map((p) => p.rows()), burst: burst.map((p) => p.rows()) },
};

export default sheet;
