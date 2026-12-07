/**
 * 4♦ "The Archers' Glade" (P3-DI-T04; theme table row 4). Shape: hollow, one great glade carved out of the forest
 * round a great dead oak, ledges and alcoves in its walls. Grid 44×32 (small bucket), ≈ 630 air. The rank-4 setup
 * (DESIGN_BIBLE §6.1, The Ambush): one seal locks an arena for 2 waves. New role: the Longbow Archer (ranged).
 *
 * Beats:
 * 1. The forest corridor: 'S' drops in by a torch; the corridor opens onto R0, the glade's rim ledge, under a
 *    rose-gold shaft through the canopy. The Longbow Archer (fixed, on his perch in the east wall) has the whole
 *    glade in his sight: the first ranged enemy, seen from across the hollow before he is reached.
 * 2. Down the west wall: W1 (seal 1, a torch), then the oak's west bough and crown (a Squire patrols the crown).
 * 3. The rope (the signature, first use): it hangs from the canopy past the oak's short east bough. Jump from the
 *    bough's end, catch it, pump east and leap into the high alcove in the east wall: seal 2. Too far and too high
 *    for a plain jump; nothing below but the glade floor, so a miss costs only the climb.
 * 4. The glade floor: archery butts round the oak's roots and a root arch under its trunk. Seal 3 there locks the
 *    glade: both gates slam (the corridor behind Nil, the east passage ahead) and two waves come: Squires and a War
 *    Hawk, then a second archer on the west perch (W2) and a crawler-or-flitter. The vine down from the west bough
 *    is the way back up for a seal missed above.
 * 5. The gates open: the east passage, seal 4, and the index gate (4 over ♦) beyond it.
 * Secret: the glade floor's west end is a cracked '%' wall (3 hits); behind it a forgotten cache (an urn).
 *
 * Threat (§6.1, budget 10, rolled): the fixed archer (2) + a crawler slot on the crown (1) + wave 1 (crawler,
 * crawler, flitter: 3.5) + wave 2 (ranged 2, crawler|flitter 1 or 1.5): 9.5 or 10 per roll. 6 of 7 enemies are mob
 * slots.
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn with the biome kit's props). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-banner', x: 10, y: 9 }, // a banner on the rim ledge, where the glade opens
  { id: 'weald-target', x: 12, y: 29 }, // archery butts round the oak's roots
  { id: 'weald-target', x: 27, y: 29 },
  { id: 'weald-rosebush', x: 25, y: 12 }, // thorn roses on the oak's crown
  { id: 'weald-campfire', x: 32, y: 29 }, // the archers' fire on the glade floor
  { id: 'weald-weapon-rack', x: 36, y: 29 }, // the east passage
  { id: 'weald-fallen-knight', x: 5, y: 29 }, // the cache (secret), beside the urn
];

/** The ambush: seal 3 on the glade floor locks the whole glade; both gates slam. */
const AMBUSH: ArenaDef = {
  id: 'glade',
  rect: { x: 9, y: 5, w: 25, h: 25 },
  trigger: 'seal',
  sealAt: { x: 15, y: 29 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 12, y: 29 },
      { enemy: 'mob', role: 'crawler', x: 29, y: 29 },
      { enemy: 'mob', role: 'flitter', x: 27, y: 19 },
    ],
    [
      { enemy: 'mob', role: 'ranged', x: 10, y: 21 },
      { enemy: 'mob', role: 'crawler|flitter', x: 31, y: 29 },
    ],
  ],
};

const LEVEL: LevelDef = {
  id: '4D',
  name: "The Archers' Glade",
  shape: 'hollow',
  grid: [
    '###################::::::###################', //  0
    '###################::::::###################', //  1 a rose-gold shaft through the canopy over the oak
    '###################::::::###################', //  2
    '##################::::::::##################', //  3
    '##################::::::::##################', //  4
    '#################::::::::::::::::::::#######', //  5
    '::::::::!::::::::::::::::::::::::::::#######', //  6
    '::::::::!::::::::::::::::::::::::::::#######', //  7 the high shelf (seal 2) in the glade's corner, reached by the rope
    '::::::::!::::::::::::::::::::::::::::#######', //  8
    '::S::l::!:::l:::::::::::::::::::::Pl:#######', //  9 'S' | west gate | R0 | seal 2 and a torch on the high shelf
    '##############:::::::::::::::::::###########', // 10 R0: the rim ledge
    '##############:::::::::::::::::::###########', // 11
    '#########:::::::::l:::::c::::::::###########', // 12 a Squire slot on the crown
    '#########:::::===##########::::::###########', // 13 the oak: west bough, crown
    '#########:::::::|##########::::::###########', // 14
    '#########:P:l:::|:::####:::::::::###########', // 15 seal 1 on W1
    '#############:::|:::####:::::::::###########', // 16 W1: a ledge on the west wall
    '#############:::|:::####:::::::::::#########', // 17
    '#########:::::::|:::####::::::::::l#########', // 18 the east perch: the Longbow Archer's (fixed)
    '#########:::::::|:::####:::::::::a:#########', // 19
    '#########:::::::|:::####:::::::::###########', // 20 a vine down from the oak's west bough (the way back up from the floor)
    '#########:::::::|:::####====::::############', // 21 a branch off the trunk's east side (a perch in the fight)
    '############::::|:::####::::::::############', // 22 W2: the west perch (wave 2's archer)
    '############::::|:::####::::::::############', // 23
    '###########:::::|:::####::::::::############', // 24
    '###########:::::|:::####::::::::############', // 25
    '###########:::::|:::####::::::::::!:::::::::', // 26
    '####....#:::::::::::#::#::::::::::!:::::::::', // 27 the root arch
    '####....%::::::::::##::##:::::::::!:::::::::', // 28 the cracked wall | the cache
    '####..u.%::::::P:l:##::##:::::::::!:::P:l:E:', // 29 the cache, an urn | seal 3 locks the glade | the east gate, seal 4, the index gate
    '############################################', // 30
    '############################################', // 31
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    a: { id: 'longbow-archer', props: { facing: -1 } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [{ id: 'rope', x: 28, y: 5, props: { length: 6 } }, ...PROPS],
  arenas: [AMBUSH],
  notes:
    "Shape: hollow. Landmark: the great dead oak in the glade's middle (crown, boughs, a root arch), archery butts " +
    "round its roots. Signature feature: the swinging rope, first use: from the oak's short east bough to the high " +
    'alcove (seal 2), out of reach of a plain jump, over the glade floor (a miss costs only the climb). Route: S → rim ' +
    'ledge R0 → W1 (seal 1) → west bough, crown (Squire) → rope → alcove (seal 2) → glade floor: seal 3 locks the ' +
    'glade (both gates), 2 rolled waves; the fixed archer on the east perch → east passage, seal 4 → the index gate. ' +
    'The vine from the west bough climbs back up from the floor. Secret: % at the floor\'s west end (an urn). Target ' +
    '40–60 s.',
};

export default LEVEL;
