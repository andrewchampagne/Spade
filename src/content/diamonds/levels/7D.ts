/**
 * 7♦ "The Burning Ravine" (P3-DI-T07; re-cut open in T30, the user: "make it more open, i want to be fighting
 * multiple enemies at once ... an open epic layout"). Shape: shaft, one wide ravine open to the dusk (26 across: the
 * view holds wall to wall). Grid 34×46 (medium bucket). The rank-7 setup (DESIGN_BIBLE §6.1, The Pursuit): breaking
 * seal 1 on the ravine floor wakes the Wildfire (§6.3), which climbs from below at 1.1 tiles/s; outrun it to the rest.
 *
 * The climb: six terraces out from the west and east cliffs by turns, 6 rows apart, each reached by the roots hanging
 * off its lip (vines). Every terrace holds a fight you can see coming across the open air: two Squires (T1), a
 * Shieldbearer (T2) under fire from the archer across on T3, the Ballista on T4 loosing west over the gap while a War
 * Hawk stoops, two Squires and a slot on T5, a Squire at the lip. Foot soldiers drop down to Nil; the fire behind keeps
 * the pace. The index gate is in the hermit's chapel on the east lip, past seal 7.
 * Secret: T3's back wall is cracked ('%'): a cave cache (an urn).
 *
 * Threat (§6.1, budget 19): 8 crawler + warden + ranged + sentinel + 2 flitter + crawler|flitter slots: 19.5–20.
 */
import type { LevelDef } from '../../../schema/index.ts';
import { OBJECTIVES } from '../../../sim/tuning.ts';

/** The Wildfire climbs from the ravine floor once seal 1 breaks (§6.3). */

const LEVEL: LevelDef = {
  id: '7D',
  name: 'The Burning Ravine',
  shape: 'shaft',
  grid: [
    '####::::::::::::::::::::::::::####', //  0
    '####:::::::::::::::::#############', //  1 the hermit's chapel: roof
    '####:::::::::::::::::#........####', //  2
    '####:::::::::::::::::#........####', //  3
    '####::::::::::::r:::::........####', //  4 a crawler|flitter slot in the open air
    '####::::::::::::::::::........####', //  5
    '####::::::::::::::::c:.lP...E.####', //  6 the lip: a Squire slot, seal 7 in the chapel, E the index gate
    '####::::::::::::::|###############', //  7 roots down the lip (x 18)
    '####::::::::::::::|:::::::::::####', //  8
    '####::::::::::::::|:::::::::::####', //  9
    '####::::::::::::::|:::::::::::####', // 10
    '####::::::::::::::|:::::::::::####', // 11
    '####::c:P::c:l::::::::::::::::####', // 12 T5: two Squire slots, seal 6
    '###############|::::::::::::::####', // 13 roots (x 15)
    '####:::::::::::|f:::::::::::::####', // 14 a War Hawk slot
    '####:::::::::::|::::::::::::::####', // 15
    '####:::::::::::|::::::::::::::####', // 16
    '####:::::::::::|::::::::::::::####', // 17
    '####::::::::::::::::l:c::P::t:####', // 18 T4: a Squire, seal 5, the Ballista facing west
    '####::::::::::::::|###############', // 19 roots (x 18)
    '####::::::::::::::|:::::::::::####', // 20
    '####::::::::::::::|:::::::::::####', // 21
    '#..%::::::::::::::|:::::::::::####', // 22 the cache (urn) behind the cracked wall
    '#u.%::::::::::::::|:::::::::::####', // 23
    '####:k:P:::c:l::::::::::::::::####', // 24 T3: an archer facing east, a Squire, seal 4
    '###############|::::::::f:::::####', // 25 roots (x 15) | a War Hawk slot
    '####:::::::::::|::::::::::::::####', // 26
    '####:::::::::::|::::::::::::::####', // 27
    '####:::::::::::|::::::::::::::####', // 28
    '####:::::::::::|::::::::::::::####', // 29
    '####::::::::::::::::l::w::P:::####', // 30 T2: a Shieldbearer, seal 3
    '####::::::::::::::|###############', // 31 roots (x 18)
    '####::::::::::::::|:::::::::::####', // 32
    '####::::::::::::::|:::::::::::####', // 33
    '####::::::::::::::|:::::::::::####', // 34
    '####::::::::::::::|:::::::::::####', // 35
    '####::P:c::c:l::::::::::::::::####', // 36 T1: two Squire slots, seal 2
    '###############|::::::::::::::####', // 37 roots (x 15)
    '####:::::::::::|::::::::::::::####', // 38
    '####:::::::::::|::::::::::::::####', // 39
    '####:::::::::::|::::::::S:::::####', // 40 'S'
    '####:::::::::::|::::::::::::::####', // 41
    '####::::l:::P::::::c::::::::::####', // 42 the ravine floor: seal 1 wakes the Wildfire, a Squire slot
    '##################################', // 43
    '##################################', // 44
    '##################################', // 45
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    f: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    w: { id: 'mob', props: { role: 'warden', facing: -1 } },
    k: { id: 'mob', props: { role: 'ranged', facing: 1 } },
    t: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [
    { id: 'weald-charred-tree', x: 15, y: 42 }, // the ravine floor
    { id: 'weald-fallen-knight', x: 22, y: 42 },
    { id: 'weald-banner', x: 5, y: 36 }, // T1
    { id: 'weald-weapon-rack', x: 28, y: 30 }, // T2
    { id: 'weald-target', x: 9, y: 24 }, // T3
    { id: 'weald-tent', x: 26, y: 18 }, // T4
    { id: 'weald-rosebush', x: 9, y: 12 }, // T5
    { id: 'weald-shrine', x: 26, y: 6 }, // the hermit's chapel
  ],
  pursuit: { from: 'below', speed: 1.1, graceTicks: OBJECTIVES.threatGrace },
  notes:
    "Shape: shaft, one wide ravine open to the dusk. Landmark: the hermit's cliff chapel at the ravine's lip. " +
    'Signature feature: six terraces out from the cliffs by turns, the roots off each lip climbed like vines, the ' +
    'Wildfire rising behind; every terrace a fight seen across the open air. Route: seal 1 on the floor wakes the ' +
    "fire → T1–T5 (seals 2–6) → the lip (seal 7) → the index gate in the chapel. Secret: % in T3's back wall (an " +
    'urn). Target 50–80 s.',
};

export default LEVEL;
