/**
 * ♣ mechanic skins (docs/BIOME_KIT.md §2, DESIGN_BIBLE §12.2): 16×16 tiles, one clip per `SkinSlot`, for when the view
 * reads `BiomeDef.skins` beyond decor and lanterns (Request #2; today the mech tiles come from `clubs-mech`).
 * `oneway` a root beam (2 variants) · `spikes` crystal shards, frames up/down/left/right · `crumble` a packed root
 * ledge, rest and shaking · `liquid` black water, surface and deep (Request #5) · `bounce` a glowcap, rest and
 * squashed · `bridge` a glowbloom light-bridge, off and lit. `*Glow` clips hold the emissive pixels (cyan spots, the
 * water's surface line, the lit bridge), for an overlay above the darkness. Drawn new. `CLUBS` + glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const S = 16;
const r = CLUBS.ramps;
const palette = ['#000000', ...r['void']!, r['stone']![1]!, r['stone']![2]!, r['stone']![3]!, ...r['root']!, ...r['moss']!, ...r['biolume']!, ...r['crystal']!, UNIVERSAL.ramps['glint']![0]!];
/** o i j k void · u v w stone · a b c root · m n p q moss · s t biolume · x y z crystal · g glint. */
const KEY: Record<string, number> = { o: 1, i: 2, j: 3, k: 4, u: 5, v: 6, w: 7, a: 8, b: 9, c: 10, m: 11, n: 12, p: 13, q: 14, s: 15, t: 16, x: 17, y: 18, z: 19, g: 20 };
const EMISSIVE = new Set([KEY.s!, KEY.t!]);

const tile = (s: string, dy = 0): Pix => new Pix(S, S).art(0, dy, s, KEY);
const floor = (s: string): Pix => tile(s, S - s.split('\n').filter((l) => l.trim().length).length);
const flipY = (p: Pix): Pix => {
  const o = new Pix(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) o.p(x, y, p.get(x, S - 1 - y));
  return o;
};
/** Turns art drawn pointing up so it points right (its base on the left wall). */
const right = (p: Pix): Pix => {
  const o = new Pix(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) o.p(x, y, p.get(y, S - 1 - x));
  return o;
};

const oneway = [
  tile(`
cccbcccbccbcccbc
bbabbbbabbbbabbb
abaaoaabaaaoabaa
.ao....ao...ao..
.......a........
.......o........`),
  tile(`
ccbccccbcccbccbc
bbbbabbbbbabbbbb
aaboaaabaaoaabaa
..a.....ao...ao.
..o......a......
.........o......`),
];

const spikeUp = floor(`
...g.......g....
...zy......zy...
..xzy..g..xzy...
..xzy.xzy.xzyy..
.xxzyyxzyxxzyy..
.xxzyyxzyyxzyyx.
oxyzyyxyyyxyyyxo
ooxxooxxooxxooxo`);
// Frames follow `TileMap.spikeDir`: 0 on a floor, 1 on a ceiling, 2 on a left wall, 3 on a right wall.
const spikes = [spikeUp, flipY(spikeUp), right(spikeUp), right(spikeUp).flipX()];

/** A packed root-and-earth ledge with cracks; `shake` shifts a row and opens the cracks. */
const crumbleBody = (shake: boolean): Pix => {
  const p = new Pix(S, S).r(0, 0, S, S, KEY.a!).r(0, 0, S, 2, KEY.c!).r(0, 2, S, 2, KEY.b!);
  const cracks = shake ? [[3, 2, 6], [9, 1, 9], [13, 4, 11], [6, 8, 14]] : [[3, 3, 5], [10, 2, 7], [13, 6, 9]];
  for (const [x, y0, y1] of cracks) for (let y = y0!; y <= y1!; y++) p.p(x! + (y % 3 === 0 ? 1 : 0), y, KEY.o!);
  for (const [x, y] of [[1, 6], [7, 5], [11, 12], [4, 11], [14, 14]]) p.p(x!, y!, KEY.b!);
  return shake ? p.shift(0, 1).r(0, 0, S, 1, KEY.c!) : p;
};
const crumble = [crumbleBody(false), crumbleBody(true)];

/** Black water: a biolume surface line, a near-black body flecked with deep teal. */
const water = (surface: boolean): Pix => {
  const p = new Pix(S, S).r(0, 0, S, S, KEY.o!);
  for (const [x, y] of [[2, 5], [9, 7], [13, 11], [5, 12], [11, 3], [7, 14]]) p.p(x!, y!, KEY.m!);
  if (surface) p.r(0, 0, S, 1, KEY.s!).p(3, 0, KEY.t!).p(10, 0, KEY.t!).p(6, 1, KEY.m!).p(13, 1, KEY.m!);
  return p;
};
const liquid = [water(true), water(false)];

const STEM = `
......owwo......
......ovwo......
......ovwo......
.....oovwoo.....
.....ovvwvo.....
....oovvvwoo....`;
const bounce = [
  tile(`
.....oooooo.....
...ooqqtqqqoo...
..oqqsqqqqsqqo..
.oqpqqqtqqqpqqo.
oqpppsppppppsppo
onnnnnnnnnnnnnno
.oommmmmmmmmmoo.
.....ommmmo.....
......owwo......
......owwo......${STEM}`),
  tile(`
................
................
....oooooooo....
..ooqqtqqqqqoo..
.oqqsqqqtqqsqqo.
oqpppsppppppsppo
onnnnnnnnnnnnnno
.oommmmmmmmmmoo.
.....ommmmo.....
......owwo......${STEM}`),
];

const bridge = [
  tile(`
.m..m..m..m..m..
................
..m.....m.....m.`),
  tile(`
sssstssssssstsss
nsnsnsnsnsnsnsns
.s...s...s...s..`),
];

const rows = (ps: Pix[]): string[][] => ps.map((p) => p.rows());
const glow = (ps: Pix[]): string[][] => ps.map((p) => p.only(EMISSIVE).rows());

const sheet: GridSheet = {
  id: 'clubs-skins',
  palette,
  frameW: S,
  frameH: S,
  clips: {
    oneway: rows(oneway),
    spikes: rows(spikes),
    crumble: rows(crumble),
    liquid: rows(liquid),
    liquidGlow: glow(liquid),
    bounce: rows(bounce),
    bounceGlow: glow(bounce),
    bridge: rows(bridge),
    bridgeGlow: glow(bridge),
  },
};

export default sheet;
