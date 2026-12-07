/**
 * `weald-campfire` (P3-DI-T12; DESIGN_BIBLE §12.4 "campfires"): a camp's fire, a teepee of oak logs and a log across
 * its front in a ring of field stones, the flames licking up through it. `idle` 4: the tongues dance and an ember
 * lifts off; `idleGlow` the flames and the ember (above the darkness). 24×16, `back`, a warm torch glow.
 */
import { art, KEY, line, OUTLINE, Pix, propSheet } from '../propkit.ts';

const base = new Pix(24, 16);
line(base, 4, 14, 11, 7, 'l');
line(base, 5, 14, 12, 7, 'm');
line(base, 19, 14, 12, 7, 'l');
line(base, 18, 14, 11, 7, 'm');
base.r(6, 12, 12, 1, KEY['n']!).r(6, 13, 12, 1, KEY['m']!);
art(base, 5, 12, 'n');
art(base, 5, 13, 'l');
art(base, 0, 12, `
.tuut..............tuut.
tuvvut.tuut..tuut.tuvvut
stuuts.stts..stts.stuuts
`);
base.outline(OUTLINE);

const FLAMES = [
  `
....D....
...DE....
...EZ.D..
..DEZDE..
..EZZEZ..
.DZZFZZD.
.EZFFFZE.
DZZFFFZZD
EZFFFFFZE
.ZFFFFFZ.
`,
  `
.....D...
....ED...
.D..ZE...
.ED.ZZD..
.EZEZZE..
.DZZFZZE.
.EZFFFZE.
DZZFFFZZD
EZFFFFFZE
.ZFFFFFZ.
`,
  `
...D.....
...ED..D.
..DZE..E.
..EZZDEZ.
..EZZEZZ.
.DZZFZZD.
.EZFFFZE.
DZZFFFZZD
EZFFFFFZE
.ZFFFFFZ.
`,
  `
.....D...
....DE...
....EZ...
..D.ZZE..
..EEZZZD.
.DZZFFZE.
.EZFFFZE.
DZZFFFZZD
EZFFFFFZE
.ZFFFFFZ.
`,
];
const EMBERS: readonly (readonly [number, number, string])[] = [[10, 0, 'D'], [14, 1, 'Z'], [9, 1, 'E'], [15, 0, 'D']];

const frames = FLAMES.map((f, i) => {
  const p = art(base.clone(), 8, 2, f);
  const [x, y, c] = EMBERS[i]!;
  return art(p, x, y, c);
});

export default propSheet('diamonds-prop-weald-campfire', 24, 16, frames);
