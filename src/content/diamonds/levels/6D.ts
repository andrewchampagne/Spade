/**
 * 6♦ "The King's Chase" (P3-DI-T06; re-cut open in T30, the user: "make it more open, i want to be fighting multiple
 * enemies at once ... an open epic layout"). Shape: loop, the king's hunting meadow under the open dusk. Grid 72×22
 * (medium bucket). The rank-6 setup (DESIGN_BIBLE §6.1, The Hunt): 3 of the 6 seals ride on fleeing Pip-Bearers
 * (crawler slots, `bearer: true`). Introduces the Shieldbearer.
 *
 * The ring: the upper road runs from the hunt camp over the west fallen trunk, through the lodge's hall on its rise,
 * over the east trunk to the kennel hill; the lower road runs down the steps into the west hollow, through the root
 * cellar under the rise and the east hollow, back up the kennel steps, one unbroken floor (the user: no "random
 * blocks" that "block enemies from moving freely"): both hollows hold the blood bog under a raft of logs (drop
 * through one and it bites), and vines hang from the trunks down to the rafts: drop anywhere, climb back at the vines. A bearer that
 * flees round one road is cut off by the other. The whole meadow is open: archers on the lodge roof and the kennel
 * hill see across both hollows, hawks work the open air, Squires drop off the trunks.
 * Seals: the hall (under the banner), the west raft, the cellar, and the three bearers (the camp's trunk, the east
 * bank, the kennel hill). The index gate stands on the west bank, under the camp: the chase ends near its start.
 * Secret: the cellar floor is cracked ('%'): the huntsman's cache (an urn).
 *
 * Threat (§6.1, budget 16): 3 bearers + 3 crawler + warden + 2 ranged + flitter + crawler|flitter slots: 15.5–16.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn by the biome view). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-tent', x: 1, y: 8 }, // the hunt camp
  { id: 'weald-campfire', x: 4, y: 8 },
  { id: 'weald-royal-banner', x: 36, y: 8 }, // the hall: the king's banner over seal 1
  { id: 'weald-trophy', x: 32, y: 8 },
  { id: 'weald-throne', x: 39, y: 8 },
  { id: 'weald-banner', x: 33, y: 2 }, // on the lodge roof
  { id: 'weald-rosebush', x: 23, y: 17 }, // the hollows' banks
  { id: 'weald-fallen-knight', x: 48, y: 17 },
  { id: 'weald-weapon-rack', x: 43, y: 17 }, // the cellar
  { id: 'weald-kennel', x: 70, y: 8 }, // the kennel hill
];

const LEVEL: LevelDef = {
  id: '6D',
  name: "The King's Chase",
  shape: 'loop',
  grid: [
    '::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::', //  0
    '::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::', //  1
    '::::::::::::::::::::::::::::::::::::::::k:::::::::::::::::::::::::::::::', //  2 an archer slot on the lodge roof
    ':::::::::::::::::::::::::::##################|::::::::::::::::::::::::::', //  3 the lodge's roof (a vine up its east eave)
    ':::::::::::::::::::::::::::#................#|::::::::::::::::::::::::::', //  4
    '::::::::::::::::::f::::::::#................#|::::::::r:::::::::::::::::', //  5 a War Hawk slot over the west hollow | a slot over the east hollow
    '::S:::::::::::::::::::::::::................:|::::::::::::::::::::::::::', //  6 'S' over the hunt camp
    '::::::::::::::::::::::::::::................:|::::::::::::::::::::::::::', //  7
    '::::l:::::::b:::::::::::::::.lw.....P.....l.:::::::::::::::::::::::klb::', //  8 the camp | a bearer on the west trunk | the hall: a Shieldbearer, seal 1 under the banner | a bearer, an archer on the kennel hill
    '######====================####################====================######', //  9 the fallen trunks (one-ways) from hill to rise to hill
    '######::::::::|::::::|::::####################::::|::::::|::::::::######', // 10 vines down from the trunks
    '######:l::::::|::::::|::::####################::::|::::::|::::::::######', // 11
    '########::::::|::::::|::::####################::::|::::::|::::::########', // 12
    '########::::::|::::::|::::####################::::|::::::|::::::########', // 13
    '########::::::|::::::|::::....................::::|::::::|::::::########', // 14 the root cellar
    '##########::::|::::::|::::....................::::|::::::|::::##########', // 15
    '##########::::|::::::|::::....................::::|::::::|::::##########', // 16
    '##########:E::|:::P::|::cl..c.l..P.......l....:l::|:::c::|::b:##########', // 17 E the index gate on the west bank | seal 2 on the west raft | Squire slots | seal 3 in the cellar | a Squire slot on the east raft | a bearer on the east bank
    '#############==========#############%############==========#############', // 18 the log rafts (one-ways) over the bog | the cracked cellar floor
    '#############~~~~~~~~~~############...###########~~~~~~~~~~#############', // 19 the blood bog under the rafts
    '###################################..u##################################', // 20 the cache (urn)
    '########################################################################', // 21
  ],
  legend: {
    b: { id: 'mob', props: { role: 'crawler', bearer: true } },
    c: { id: 'mob', props: { role: 'crawler' } },
    w: { id: 'mob', props: { role: 'warden', facing: 1 } },
    k: { id: 'mob', props: { role: 'ranged', facing: -1 } },
    f: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    "Shape: loop round the king's hunting meadow, open to the dusk. Landmark: the royal hunting lodge on its rise " +
    "under the king's banner. Signature feature: two roads round the meadow, the fallen trunks above and the lower " +
    'road over the log rafts on the blood bog and through the root cellar, joined by vines, so a fleeing bearer can ' +
    'be cut off by the other road. Seals: the hall, the west raft, the cellar and three bearers. Gate on the west bank. ' +
    'Secret: % in the cellar floor (an urn). Target 50–80 s.',
};

export default LEVEL;
