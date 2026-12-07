/**
 * ♦ mechanic skins (docs/BIOME_KIT.md §2, DESIGN_BIBLE §12.4, §12.7): 16×16 tiles, one clip per `SkinSlot`, for when
 * the view reads `BiomeDef.skins` beyond decor and lanterns (CLUBS Request #2; today the mech tiles come from the
 * generated `diamonds-mech`). Drawn new, `DIAMONDS` (propkit letters):
 * - `oneway` an oak plank on iron brackets (2 variants: nailed, knotted);
 * - `spikes` brambles: dark thorny stems, crimson barbs, pale rose tips that read as sharp; frames up/down/left/right
 *   (`TileMap.spikeDir`: 0 floor, 1 ceiling, 2 left wall, 3 right wall);
 * - `crumble` a packed earth ledge under leaf litter, rest and shaking (the cracks open, a row drops);
 * - `liquid` the blood bog: surface (a lit crimson line, a bubble) and deep (near-black, maroon swirls) + `liquidGlow`
 *   (the surface line, so the hazard reads by its surface in the dark);
 * - `vine` a climbing rose (2 variants, tiling vertically: bare, in bloom);
 * - `rope` hemp, tiling vertically (2: the twist, the iron ring it hangs from).
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';
import { art, EMISSIVE, KEY, OUTLINE, PALETTE } from '../propkit.ts';

const S = 16;
const tile = (s: string, dy = 0): Pix => art(new Pix(S, S), 0, dy, s);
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
nmmmmnmmmmmmnmmm
mlllmllllmllllml
ltlllkllllllltll
lllklllllklllllk
kkkkkkkkkkkkkkkk
.ou.........uo..
..o..........o..`),
  tile(`
mmmnmmmmmmnmmmmn
lllmlllkkllllmll
ltllllkllkllltll
llllklkkkllllkll
kkkkkkkkkkkkkkkk
.ou.........uo..
..o..........o..`),
];

const spikeUp = floor(`
...g.......f....
...c...g...c....
..kc...c..kd..g.
..kb..kd..kb..c.
.dkb..kb.ckb.kd.
..kbcdkb..kbdkb.
.kkbkkbkkkbkkbk.
okkkokkkkokkkkko`);
const spikes = [spikeUp, flipY(spikeUp), right(spikeUp), right(spikeUp).flipX()];

/** A packed earth ledge under crimson leaf litter; `shake` drops a row and opens the cracks. */
const crumbleBody = (shake: boolean): Pix => {
  const p = new Pix(S, S).r(0, 0, S, S, KEY['k']!).r(0, 0, S, 2, KEY['c']!).r(0, 2, S, 1, KEY['b']!);
  for (const [x, y] of [[2, 0], [7, 1], [12, 0], [4, 2], [10, 2]]) p.p(x!, y!, KEY[x! % 3 ? 'd' : 'g']!);
  const cracks = shake ? [[3, 2, 6], [9, 1, 9], [13, 3, 11], [6, 8, 14]] : [[3, 3, 5], [10, 3, 7], [13, 6, 9]];
  for (const [x, y0, y1] of cracks) for (let y = y0!; y <= y1!; y++) p.p(x! + (y % 3 === 0 ? 1 : 0), y, KEY['o']!);
  for (const [x, y] of [[1, 6], [7, 5], [11, 12], [4, 11], [14, 14]]) p.p(x!, y!, KEY['l']!);
  return shake ? p.shift(0, 1).r(0, 0, S, 1, KEY['c']!) : p;
};
const crumble = [crumbleBody(false), crumbleBody(true)];

/** The blood bog: a near-black body with maroon swirls; the surface a lit crimson line with a bubble. */
const bog = (surface: boolean): Pix => {
  const p = new Pix(S, S).r(0, 0, S, S, KEY['p']!);
  for (const [x, y, w] of [[2, 5, 3], [9, 8, 4], [12, 12, 2], [4, 13, 3], [11, 3, 2]]) p.r(x!, y!, w!, 1, KEY['a']!);
  for (const [x, y] of [[6, 10], [14, 6], [1, 9]]) p.p(x!, y!, KEY['o']!);
  if (surface) {
    p.r(0, 0, S, 1, KEY['D']!).p(4, 0, KEY['G']!).p(11, 0, KEY['G']!).r(0, 1, S, 1, KEY['b']!);
    art(p, 7, 0, `
.D.
DbD`);
  }
  return p;
};
const liquid = [bog(true), bog(false)];

const vine = [
  tile(`
.......kl.......
.......lk.......
......kl..bc....
......lk.bcc....
.....bkl..b.....
....cbkl........
.....dlk........
.......lk.......
.......kl.......
........lk.cb...
........kl.ccb..
........lk.b....
.......lk.......
...bc.kl........
...ccbll........
....b.lk........`),
  tile(`
.......kl.......
.......lk.......
......kl..bc....
......lk.bcc....
....cdkl..b.....
...cdgdl........
....dcck........
.....c.lk.......
.......kl.......
........lk.cb...
........kl.ccb..
........lk.b....
.......lk.......
...bc.kl........
...ccbll........
....b.lk........`),
];

const TWIST = `
......kmnk......
......knlk......
......klmk......`;
const rope = [
  tile(`${TWIST}${TWIST}${TWIST}${TWIST}${TWIST}
......kmnk......`),
  tile(`
.....tuvvt......
....tu...vt.....
....u.....v.....
....tu...vt.....
.....tuuvt......
......kmnk......
.....kmnlmk.....
......klmk......
......kmnk......
......knlk......
......klmk......
......kmnk......
......knlk......
......klmk......
......kmnk......
......knlk......`),
];

const rows = (ps: Pix[]): string[][] => ps.map((p) => p.outline(OUTLINE).rows());
const sheet: GridSheet = {
  id: 'diamonds-skins',
  palette: PALETTE,
  frameW: S,
  frameH: S,
  clips: {
    oneway: rows(oneway),
    spikes: spikes.map((p) => p.rows()),
    crumble: crumble.map((p) => p.rows()),
    liquid: liquid.map((p) => p.rows()),
    liquidGlow: liquid.map((p) => p.only(EMISSIVE).rows()),
    vine: rows(vine),
    rope: rows(rope),
  },
};

export default sheet;
