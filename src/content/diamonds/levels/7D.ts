/**
 * 7♦ "The Burning Ravine" (P3-DI-T07; theme table row 7). Shape: shaft, a ravine climbed from its floor to the lip,
 * landings alternating west and east up its walls. Grid 36×48 (medium bucket), ≈ 990 air. The rank-7 setup
 * (DESIGN_BIBLE §6.1, §6.3, The Pursuit): the first seal wakes the Wildfire below (the ♦ suit default, 0.9 tiles/s;
 * it never covers an unbroken seal), so the climb runs ahead of the flames.
 *
 * Beats:
 * 1. The ravine floor: 'S' drops in among charred trees; a Squire; seal 1 by the far wall wakes the Wildfire.
 * 2. The climb (the signature): each landing's vine hangs from its lip into the open middle of the ravine, the
 *    escape ladders; the next landing's lip is a jump off the vine's top. The fire, rising through the middle, is
 *    always in sight below.
 *    L1 (west): an archer, seal 2. L2 (east): a Shieldbearer holds the landing in front of seal 3 (and a War Hawk
 *    over the gap). L3 (west): the Ballista, facing east across the ravine (its bolts stick in the east wall as
 *    ledges for 3 s), a rolled crawler-or-flitter, seal 4. L4 (east): a second Shieldbearer and seal 5, brambles at
 *    the landing's far end. L5 (west): an archer, seal 6.
 * 3. The lip: the hermit's cliff chapel (the landmark); a Ballista at its door faces the last vine; seal 7, the index
 *    gate (7 over ♦) inside under its roof, the dusk sky beyond.
 * Secret: L2's east end is a cracked wall ('%', 3 hits); behind it the hermit's cache (an urn).
 *
 * Threat (§6.1, budget 19, rolled): 2 wardens (6) + 2 sentinels (5) + 2 ranged (4) + a crawler (1) + a flitter
 * (1.5) + a crawler|flitter (1 or 1.5): 18.5 or 19 per roll. Every enemy is a mob slot.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn with the biome kit's props). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-charred-tree', x: 14, y: 44 }, // the burnt forest on the ravine floor
  { id: 'weald-charred-tree', x: 25, y: 44 },
  { id: 'weald-banner', x: 7, y: 38 }, // a war banner the archers planted on L1
  { id: 'weald-weapon-rack', x: 30, y: 32 }, // the Shieldbearers' rack on L2
  { id: 'weald-rosebush', x: 7, y: 26 }, // thorn roses on L3
  { id: 'weald-fallen-knight', x: 21, y: 20 }, // a knight who did not outrun the fire, on L4
  { id: 'weald-campfire', x: 11, y: 14 }, // the archers' fire on L5
  { id: 'weald-shrine', x: 30, y: 8 }, // the landmark: the hermit's altar in the chapel
  { id: 'weald-fallen-knight', x: 34, y: 31 }, // the cache (secret)
];

const LEVEL: LevelDef = {
  id: '7D',
  name: 'The Burning Ravine',
  shape: 'shaft',
  grid: [
    '####################################', //  0
    '####################################', //  1
    '####::::::::::::::::::##############', //  2 the dusk sky over the ravine
    '####::::::::::::::::::##############', //  3 the hermit's chapel
    '####::::::::::::::::::#.........####', //  4
    '####::::::::::::::::::#.........####', //  5
    '####:::::::::::::::::::.........####', //  6
    '####:::::::::::::::::::.........####', //  7
    '####::::::::::::::::s::.P.l.E...####', //  8 a Ballista on the lip (faces west), seal 7, the index gate in the chapel
    '#######...........|#################', //  9 the lip | vine 6
    '#######...........|#################', // 10
    '#######...........|......#####..####', // 11
    '####..............|.............####', // 12
    '####..............|...........######', // 13
    '####.k...P...l................######', // 14 an archer, seal 6
    '###############|..............######', // 15 L5 (west) | vine 5
    '###############|..............######', // 16
    '#########......|................####', // 17
    '####...........|................####', // 18
    '####...........|................####', // 19
    '####................l..w...P.^^^####', // 20 brambles at the east end of L4
    '######............|#################', // 21 L4 (east) | vine 4
    '######............|#################', // 22
    '######............|.......##########', // 23
    '####..............|.............####', // 24
    '####..............|...........######', // 25
    '####.t...P..rl................######', // 26 the Ballista (faces east), seal 4
    '###############|..............######', // 27 L3 (west) | vine 3
    '###############|..............######', // 28
    '########.......|f...............####', // 29
    '####...........|................%..#', // 30
    '####...........|................%..#', // 31 the cracked wall | the cache
    '####................l...w...P...%ul#', // 32 a Shieldbearer, seal 3
    '######............|#################', // 33 L2 (east) | vine 2
    '######............|#################', // 34
    '######............|........#########', // 35
    '####..............|.............####', // 36
    '####..............|...........######', // 37
    '####.k...P...l................######', // 38 an archer, seal 2
    '###############|..............######', // 39 L1 (west) | vine 1
    '###############|................####', // 40
    '#########......|................####', // 41
    '####...........|.....###........####', // 42 a boulder on the ravine floor
    '####...........|.....###........####', // 43
    '####.S..l..c.........###...P....####', // 44 'S' | a Squire | seal 1 wakes the Wildfire
    '####################################', // 45
    '####################################', // 46
    '####################################', // 47
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    f: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    k: { id: 'mob', props: { role: 'ranged', facing: 1 } },
    w: { id: 'mob', props: { role: 'warden', facing: -1 } },
    t: { id: 'mob', props: { role: 'sentinel', facing: 1 } },
    s: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    "Shape: shaft. Landmark: the hermit's cliff chapel on the ravine's lip, the index gate under its roof. Signature " +
    "feature: vines as escape ladders: each landing's vine hangs from its lip into the ravine's open middle, the " +
    'Wildfire rising through it behind. Route: S → floor (Squire; seal 1 wakes the fire) → vine → L1 (archer, ' +
    'seal 2) → vine → L2 (Shieldbearer, seal 3, hawk) → vine → L3 (Ballista, rolled slot, seal 4) → vine → L4 ' +
    '(Shieldbearer, seal 5, brambles) → vine → L5 (archer, seal 6) → vine → the lip (Ballista, seal 7) → the ' +
    "chapel's index gate. Secret: % at L2's east end (an urn). Target 50–80 s.",
};

export default LEVEL;
