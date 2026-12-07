/**
 * 7♦ "The Burning Ravine" (P3-DI-T07; re-cut for combat in T25, the CLUBS T24 rules: flat floors in rooms the camera
 * holds, tiers 4 apart, ladders for every climb over one jump, locked mini-rooms with two waves, the gate outside
 * every lock). Shape: shaft, the TALL one of the large trials: a ravine climbed terrace by terrace from its floor to
 * the hermit's chapel on its lip, ladders zig-zagging up the clefts in its walls. Grid 36×48 (medium bucket),
 * ≈ 1000 air, all of it under the dusk sky but the chapel and the cache.
 *
 * The rank-7 setup (DESIGN_BIBLE §6.1, §6.3, The Pursuit): the first seal wakes the Wildfire below (a little quicker
 * than the suit's 0.9 tiles/s: the locks hold it, Decisions T25), so the climb runs ahead of the flames.
 *
 * Beats (bottom to top):
 * 1. The ravine floor: 'S' drops in among charred trees; a Squire; seal 1 at the west end wakes the Wildfire. The
 *    west ladder climbs the cleft to the camp's door.
 * 2. The charcoal burners' camp (lock 1): seal 2 on the floor slams both doors; wave 1 two Squires and a rolled
 *    crawler-or-flitter, wave 2 an archer on the west bench and a Squire. Seal 3 on the east bench. Out the east
 *    door, the east ladder.
 * 3. The broken bridge (open): the Ballista on the west outcrop shoots the length of the terrace (its bolts stick in
 *    the east wall as ledges for 3 s), a War Hawk under the rock; seal 4 mid-floor. The west ladder.
 * 4. The archers' terrace (lock 2): seal 6 on the stand slams the doors; wave 1 a Shieldbearer and a Squire, wave 2
 *    an archer and a War Hawk. Seal 5 by the west door. Out east, the last ladder.
 * 5. The lip: an archer by the chapel door; the hermit's chapel (the landmark) under its roof: seal 7 and the index
 *    gate (7 over ♦), outside every lock.
 * Secret: the floor's east wall is cracked ('%', 3 hits): the hermit's cache (an urn).
 *
 * Threat (§6.1, budget 19, rolled): floor 1 · camp 1 + 1 + 1–1.5 then 2 + 1 · bridge 2.5 + 1.5 · terrace 3 + 1 then
 * 2 + 1.5 · lip 2: 20.5–21 per roll. Every enemy is a mob slot. Props by id (drawn by the biome view, T12).
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';
import { OBJECTIVES } from '../../../sim/tuning.ts';

/** The camp: cols 6–29, rows 28–35; seal 2 at (17, 35) locks it; doors at cols 5 and 30, rows 32–35. */
const CAMP: ArenaDef = {
  id: 'camp',
  rect: { x: 6, y: 28, w: 24, h: 8 },
  trigger: 'seal',
  sealAt: { x: 17, y: 35 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 9, y: 35 },
      { enemy: 'mob', role: 'crawler', x: 26, y: 35, delay: 30 },
      { enemy: 'mob', role: 'crawler|flitter', x: 17, y: 30, delay: 90 },
    ],
    [
      { enemy: 'mob', role: 'ranged', x: 11, y: 31 },
      { enemy: 'mob', role: 'crawler', x: 21, y: 35, delay: 60 },
    ],
  ],
};

/** The archers' terrace: cols 6–29, rows 10–17; seal 6 on the stand (18, 13) locks it; doors at cols 5 and 30. */
const TERRACE: ArenaDef = {
  id: 'terrace',
  rect: { x: 6, y: 10, w: 24, h: 8 },
  trigger: 'seal',
  sealAt: { x: 18, y: 13 },
  waves: [
    [
      { enemy: 'mob', role: 'warden', x: 25, y: 17 },
      { enemy: 'mob', role: 'crawler', x: 8, y: 17, delay: 40 },
    ],
    [
      { enemy: 'mob', role: 'ranged', x: 24, y: 17 },
      { enemy: 'mob', role: 'flitter', x: 15, y: 11, delay: 60 },
    ],
  ],
};

/** Prop clusters, by id (drawn by the biome view). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-charred-tree', x: 9, y: 44 }, // the burnt forest on the ravine floor
  { id: 'weald-charred-tree', x: 22, y: 44 },
  { id: 'weald-campfire', x: 14, y: 35 }, // the charcoal burners' kiln fire
  { id: 'weald-weapon-rack', x: 28, y: 35 },
  { id: 'weald-rosebush', x: 12, y: 26 }, // thorn roses on the broken bridge
  { id: 'weald-fallen-knight', x: 25, y: 26 }, // a knight who did not outrun the fire
  { id: 'weald-banner', x: 12, y: 17 }, // the archers' war banner on their terrace
  { id: 'weald-shrine', x: 11, y: 8 }, // the landmark: the hermit's altar in the chapel
  { id: 'weald-fallen-knight', x: 31, y: 44 }, // the cache (secret)
];

const LEVEL: LevelDef = {
  id: '7D',
  name: 'The Burning Ravine',
  shape: 'shaft',
  grid: [
    '################::::::::::::::######', //  0 the dusk over the ravine's lip
    '##############::::::::::::::::::####', //  1
    '##############:::::::::::::::::::###', //  2 the chapel's roof
    '##############:::::::::::::::::::###', //  3
    '###...........:::::::::::::::::::###', //  4 the hermit's chapel (under its roof)
    '###...........:::::::::::::::::::###', //  5
    '###.......l...:::::::::::::::::::###', //  6
    '###...........:::::::::::::::::::###', //  7
    '###..E...P....::k:::l::::::l:::::###', //  8 'E' the index gate, seal 7 | an archer by the door
    '###############################H####', //  9
    '######::l::::::::::::::::::l::#H:###', // 10 the archers' terrace (lock 2)
    '######::::::::::::::::::::::::#H:###', // 11
    '######::::::::::::::::::::::::#H:###', // 12
    '######::::::::::::P:::::::::::#H:###', // 13 seal 6 on the stand (the lock)
    '###:l!:::::::==========:::::::!H:###', // 14 the stand (one-way)
    '###::!::::::::::::::::::::::::!H:###', // 15
    '###::!::::::::::::::::::::::::!H:###', // 16
    '###::!:::P::::::::::::::::::::!H:###', // 17 seal 5 by the west door
    '####H###############################', // 18
    '###:H#l:::::::::####:::::::::l######', // 19 the broken bridge
    '###:H#:::::::::######::::::f::######', // 20 a War Hawk slot under the rock
    '###:H#::::::::########::::::::######', // 21
    '###:H#::t:::::::::::::::::::::######', // 22 the Ballista on the west outcrop
    '###:H::=====::::::::::::=====::l:###', // 23 the outcrops (one-way)
    '###:H::::::::::::::::::::::::::::###', // 24
    '###:H::::::::::::::::::::::::::::###', // 25
    '###:H:::::::::::::P::::::::::::::###', // 26 seal 4
    '###############################H####', // 27
    '######l::::::::::l::::::::::::#H:###', // 28 the charcoal burners' camp (lock 1)
    '######::::::::::::::::::::::::#H:###', // 29
    '######::::::::::::::::::::::::#H:###', // 30
    '######::::::::::::::::::P:::::#H:###', // 31 seal 3 on the east bench
    '###:l!:::=====::::::::=====:::!H:###', // 32 the benches (one-way)
    '###::!::::::::::::::::::::::::!H:###', // 33
    '###::!::::::::::::::::::::::::!H:###', // 34
    '###::!:::::::::::P::::::::::::!H:###', // 35 seal 2 (the lock)
    '####H###############################', // 36
    '###:H#:l::::::::::::::::l:::::######', // 37 the ravine floor
    '###:H#::::::::::::::::::::::::######', // 38
    '###:H#::::::::::::::::::::::::######', // 39
    '###:H#::::::::::::::::::::::::######', // 40
    '###:H:::::::::::::::::::::::::######', // 41
    '###:H:::::::::::::::::::::::::%..###', // 42 the cracked wall | the hermit's cache
    '###:H:::::::::::::::::::::::::%..###', // 43
    '###:H:::::::P:::::c:::::::S:::%.u###', // 44 seal 1 wakes the Wildfire | a Squire | 'S'
    '####################################', // 45
    '####################################', // 46
    '####################################', // 47
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    f: { id: 'mob', props: { role: 'flitter' } },
    k: { id: 'mob', props: { role: 'ranged', facing: 1 } },
    t: { id: 'mob', props: { role: 'sentinel', facing: 1 } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  arenas: [CAMP, TERRACE],
  // The Wildfire a little quicker than the suit's 0.9 (Decisions, T25): the locks hold it, so it must catch up.
  pursuit: { from: 'below', speed: 1.1, graceTicks: OBJECTIVES.threatGrace },
  notes:
    "Shape: shaft (the tall one). Landmark: the hermit's cliff chapel on the ravine's lip, the index gate under its " +
    'roof. Signature feature: terraces stacked up the ravine, ladders zig-zagging up the clefts between them, the ' +
    'Wildfire rising behind; two terraces are mini-room locks (a seal, both doors slam, two waves) and hold the fire. ' +
    'Route: S → floor (Squire; seal 1 wakes the fire) → west ladder → the camp (lock: seal 2; seal 3) → east ladder ' +
    '→ the broken bridge (Ballista, hawk; seal 4) → west ladder → the archers\' terrace (seal 5; lock: seal 6) → east ' +
    "ladder → the lip (archer) → the chapel: seal 7, the index gate. Secret: % in the floor's east wall (an urn). " +
    'Target 60–90 s.',
};

export default LEVEL;
