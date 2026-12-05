/**
 * Stalactite (♣ hazard, BIOME_KIT §4, S 12×16): a spike of cave stone with a violet crystal tip and one cyan glint,
 * hung from the frame's top row, its tip on the bottom row. Clips: idle 2 (hang; the tip glints), windup 2 (shake:
 * ±1 px, the #fff4c8 glint on the tip, grit falling), attack 1 (fall), shatter 4 (on the floor: crumples, shards fly,
 * gone), gone 1 (blank), regrow 4 (grows back down from the ceiling), move/hurt alias the hang, death the shatter.
 * 10 colours: `CLUBS` stone, crystal, biolume, the glint. Drawn new.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const S = 16;
const r = CLUBS.ramps;
const palette = ['#000000', r['void']![0]!, r['stone']![1]!, r['stone']![2]!, r['stone']![3]!, ...r['crystal']!, ...r['biolume']!, UNIVERSAL.ramps['glint']![0]!];
/** o outline · u v w stone · x y z crystal · s t biolume · h glint. */
const K: Record<string, number> = { o: 1, u: 2, v: 3, w: 4, x: 5, y: 6, z: 7, s: 8, t: 9, h: 10 };

const at = (s: string, dy = 0): Pix => new Pix(S, S).art(0, dy, s, K);
const HANG = `
.ouuvvvvvvvwwo..
..ouvvvvvvvwo...
..ouuvvvvvwwo...
...ouvvvvvwo....
...ouxvvvwzo....
....oxyzzso.....
....oxyzzso.....
....oxyzzso.....
.....oyzso......
.....oyzso......
.....oyzso......
......oyso......
......oyso......
......ozto......
.......oto......
.......ot.......`;
const hang = at(HANG);
const lines = HANG.split('\n').filter((l) => l.trim());
// T14: the crystal a step paler (mid and light violet, no dark core) with a cyan rim down its lit side and a pale
// cyan tip, so a resting row reads in the dark before it shakes. idle 2 flickers the rim.
const idle = [hang, hang.clone().p(7, 12, K.t!).p(8, 9, K.t!)];

const shake = (dx: number, grit: readonly (readonly [number, number])[]): Pix => {
  const p = hang.shift(dx, 0).p(8 + dx, 14, K.h!).p(8 + dx, 13, K.h!);
  for (const [x, y] of grit) p.p(x, y, K.w!);
  return p;
};
const windup = [shake(-1, [[2, 4], [12, 7]]), shake(1, [[3, 8], [13, 11]])];

const shatter = [
  at(`
......oxzo......
.....oxxzyo.....
..y..oxzyyo.x...
.x..oxxyyyo...y.
.ouuvvxyyvvwuo..`, 11),
  at(`
..y..........x..
................
.x....z...y....y
................
....oxo.yo..x...
.y..ouvvwo.....x
...ouvvvvwo.....`, 9),
  at(`
x..............y
................
...x...uv...y...
....ouvvwo......`, 12),
  new Pix(S, S),
];
const regrow = [4, 7, 11, 16].map((n) => {
  const p = at(lines.slice(0, n).join('\n'));
  return n < S ? p.p(7, n - 1, K.s!).p(8, n - 1, K.t!) : p;
});

const rows = (ps: Pix[]): string[][] => ps.map((p) => p.rows());

const sheet: GridSheet = {
  id: 'clubs-stalactite',
  palette,
  frameW: S,
  frameH: S,
  clips: {
    idle: rows(idle),
    move: rows([hang]),
    windup: rows(windup),
    attack: rows([hang]),
    hurt: rows([hang]),
    death: rows(shatter),
    shatter: rows(shatter),
    gone: rows([new Pix(S, S)]),
    regrow: rows(regrow),
  },
};

export default sheet;
