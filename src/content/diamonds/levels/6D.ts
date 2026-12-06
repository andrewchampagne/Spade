/**
 * 6♦ "The King's Chase" (P3-DI-T06; theme table row 6). Shape: loop, a ring round the royal hunting grounds: the
 * canopy walk (north) with the king's lodge in its middle, the kennels (east), the blood bog (south), the hunt camp
 * (west), back to the start. Grid 60×24 (medium bucket), ≈ 900 air. The rank-6 setup (DESIGN_BIBLE §6.1, The Hunt):
 * 3 of the 6 seals ride on fleeing Pip-Bearers (rolled crawler slots, `bearer: true`). New role: the Shieldbearer
 * (warden).
 *
 * Beats:
 * 1. The hunt camp: 'S' drops in at the canopy's west end, above the camp; a bearer (a squire with the king's seal)
 *    on the canopy walk ahead flees east toward the lodge or back toward the camp's drop.
 * 2. The king's lodge: its gabled hall lies across the canopy walk, open at both ends. A Shieldbearer holds the hall;
 *    seal 1 under the royal banner; a second bearer flees out of whichever door Nil does not come through. The
 *    lodge's cellar hole drops to the island in the bog (the shortcut through the ring); its vine climbs back.
 * 3. The canopy's east end: an archer on an oak bough. Down into the kennels: seal 2 on the kennel ledge.
 * 4. The blood bog (the signature): the east bank (a second Shieldbearer), then west across it: a standing vine,
 *    a fallen log on stumps (the third bearer flees along it), the island (the Ballista turns on its stand, seal 3),
 *    the second log, the second vine. A bearer that runs is cut off from the other side: by the cellar hole from
 *    the lodge, or round the ring.
 * 5. The hunt camp again: the west bank, the index gate (6 over ♦) under the hunters' ledge, 'S' just above.
 *    The camp's ledges (crates, the buttress, the outer wall) climb back to the canopy.
 * Secret: the east bank's outer wall is cracked ('%', 3 hits); behind it a cache (an urn).
 *
 * Threat (§6.1, budget 16, rolled): 3 bearer crawlers (3) + 2 wardens (6) + a ranged (2) + a sentinel (2.5) + a
 * flitter (1.5) + a crawler|flitter (1 or 1.5): 16 or 16.5 per roll. Every enemy is a mob slot.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn with the biome kit's props). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-tent', x: 3, y: 10 }, // the hunt camp's tent on the outer-wall ledge
  { id: 'weald-weapon-rack', x: 3, y: 16 }, // spears on the camp crates
  { id: 'weald-campfire', x: 10, y: 19 }, // the hunt camp's fire on the west bank
  { id: 'weald-royal-banner', x: 27, y: 7 }, // the landmark: the king's banner in the lodge hall
  { id: 'weald-trophy', x: 31, y: 7 }, // antlers on the hall wall
  { id: 'weald-rosebush', x: 44, y: 7 }, // thorn roses at the canopy's east end
  { id: 'weald-kennel', x: 47, y: 11 }, // the kennels
  { id: 'weald-fallen-knight', x: 58, y: 19 }, // the cache (secret)
];

const LEVEL: LevelDef = {
  id: '6D',
  name: "The King's Chase",
  shape: 'loop',
  grid: [
    '######........####......########........#####.....##########', //  0 north arc: the canopy walk | foliage clumps under the canopy
    '##....................############....................######', //  1 the royal hunting lodge's gabled roof
    '##..................################..................######', //  2
    '##...........r...........................k............######', //  3
    '##..........=====......................=====..........######', //  4 oak boughs (one-way)
    '##....................................................######', //  5
    '##....................................................######', //  6
    '##........Sl.....b...lw..P......b.l...................######', //  7 'S' | a bearer | the hall: a Shieldbearer, seal 1, a bearer
    '##.......###################|.#################.......######', //  8
    '##.......###################|.#################.......######', //  9 the lodge's cellar hole, a vine to the island
    '##.......###################|.#################.......######', // 10
    '#####....###................|...............###.Pl.|..######', // 11 south arc: the bog hollow | Wc: a ledge on the outer wall
    '#####....###................|...............######.|..######', // 12 the kennel ledge
    '##.......###................|..f............######.|..######', // 13
    '##....######................|...............###....|..######', // 14 Wb: a ledge on the buttress, the gate beneath
    '##....###...................|......................|..######', // 15 a vine up from the east bank
    '##............|.............|............|.........|..######', // 16
    '#####.........|..........................|.........|..%....#', // 17 standing vines in the bog | Wa: the camp crates
    '#####.........|............t..P.....b....|.........|..%....#', // 18 the cracked wall | the cache | the Ballista on the island, seal 3 | a bearer on the log
    '#####l.E......|...#====#..#####..#====#..|..l...w.....%.ul.#', // 19 fallen logs on stumps
    '############..|...#....#..#####..#....#..|..################', // 20 the island
    '############~~~~~~#~~~~#~~#####~~#~~~~#~~~~~################', // 21 the blood bog
    '############~~~~~~#~~~~#~~#####~~#~~~~#~~~~~################', // 22
    '############################################################', // 23
  ],
  legend: {
    b: { id: 'mob', props: { role: 'crawler', bearer: true } },
    w: { id: 'mob', props: { role: 'warden', facing: -1 } },
    k: { id: 'mob', props: { role: 'ranged', facing: -1 } },
    t: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    f: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    "Shape: loop. Landmark: the royal hunting lodge (gabled, the king's banner in its hall) on the canopy walk. " +
    'Signature feature: the blood bog splits the chase: standing vines and fallen logs on stumps cross it, and the ' +
    "lodge's cellar hole drops onto its island, so a fleeing bearer is cut off from the other side. Route (either " +
    'way round): S → canopy (bearer) → lodge hall (Shieldbearer, seal 1, bearer) → canopy east (archer) → kennels ' +
    '(seal 2) → east bank (Shieldbearer) → the bog: vine, log (bearer), island (Ballista, seal 3), log, vine → ' +
    'west bank → the index gate under the camp ledges, S above. Secret: % in the east bank\'s outer wall (an urn). ' +
    'Target 50–80 s.',
};

export default LEVEL;
