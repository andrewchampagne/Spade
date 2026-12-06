/**
 * 8♣ "The Geode Maw": one great geode cracked open under a broken dome, and the creatures pour out of its crystal.
 * Cut 2026-12-05 to the user's asks, first "more of a chamber room where monsters continuously spawn … similar to a
 * miniboss room but with more enemies … include the revenant sometimes … fairly open", then (the same day) "the
 * ropes … are too slow … something more like a ladder", "much better for combat and less for puzzle solving" and
 * "better level design overall for these larger, trial like rooms". Shape: hollow, the OPEN one of the large trials
 * (7♣ is the tall one, 9♣ the flat one). Grid 78×26 (large bucket), ≈ 1130 air.
 *
 * The rank-8 setup is played as one long Siege inside a single lock: stepping through the west gate onto the entry
 * shelf shuts both gates, and the creatures keep coming in four waves, each a trickle (a spawn every ≈ 1–3 s, every
 * point glowing first) that starts as soon as the last one falls; the gates open after wave 4. Sometimes (35% of runs,
 * rolled from the run seed) the Lantern Revenant steps out of the geode in the last wave.
 *
 * The room (52×18 inside, sat on the card's bottom edge so the camera holds all of it from the floor or the shelf):
 * - The floor runs flat wall to wall: the fight's ground. Two low geode outcrops (2 high, hop them) under the bridge
 *   are the Hulk's stun posts; the open floor between them is where the big ones step out.
 * - Two tiers, 4 apart (one full jump): at tier 2 (8 up) the entry shelf and the east perch on the walls and the long
 *   bridge across the middle, under the dome's light; at tier 1 a float on each side steps between them.
 * - Four ladders, floor to tier 2, a lantern over each: one under each wall perch, one at each end of the bridge.
 *   Ladders, not chains (the user found the chains too slow): W takes one, it climbs fast, Space jumps off.
 * - The 8 seals ring the room (shelf, west floor, both floats, both halves of the bridge, the centre floor, the
 *   perch): breaking them is the movement of the fight.
 * - The antechamber (S) is outside the lock; the exit hall and the index gate wait behind the east gate.
 * Secret: the cracked '%' wall at the antechamber's west end, an urn in the nook behind it.
 *
 * Threat (§6.1, budget 22, rolled): wave 1 5.5–6 · wave 2 5–6 · wave 3 6.5 · wave 4 3, + the Revenant (8, chance
 * 0.35): 20–21.5 without him, 28–29.5 with him; mean ≈ 23.5. 15 of 16 enemies are mob slots; the Revenant is the set
 * piece (an Elite at rank 8: the user's ask, `allowRoles`). The 2 stalactites are hazards (threat 0).
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** The chamber's lock: cols 13–64, rows 6–23; gates at col 12 (rows 12–15) and col 65 (rows 20–23). */
const MAW: ArenaDef = {
  id: 'maw',
  rect: { x: 13, y: 6, w: 52, h: 18 },
  trigger: 'enter',
  waves: [
    // Wave 1, the cracks open: crawlers on the floor and the floats, a Wisp in the open air under the dome.
    [
      { enemy: 'mob', role: 'crawler', x: 16, y: 23 },
      { enemy: 'mob', role: 'crawler', x: 61, y: 23, delay: 60 },
      { enemy: 'mob', role: 'flitter', x: 38, y: 11, delay: 150 },
      { enemy: 'mob', role: 'crawler|flitter', x: 22, y: 19, delay: 260 },
      { enemy: 'mob', role: 'crawler', x: 55, y: 19, delay: 360 },
    ],
    // Wave 2, the high ground: the Monk on the east perch, then the floor and the bridge fill in behind it.
    [
      { enemy: 'mob', role: 'ranged', x: 61, y: 15 },
      { enemy: 'mob', role: 'crawler|flitter', x: 34, y: 23, delay: 90 },
      { enemy: 'mob', role: 'crawler|flitter', x: 43, y: 23, delay: 200 },
      { enemy: 'mob', role: 'crawler', x: 37, y: 15, delay: 320 },
    ],
    // Wave 3, the Hulk between the outcrops (bait its charge into one), escorts a beat later.
    [
      { enemy: 'mob', role: 'brute', x: 40, y: 23 },
      { enemy: 'mob', role: 'crawler', x: 15, y: 23, delay: 150 },
      { enemy: 'mob', role: 'flitter', x: 52, y: 10, delay: 280 },
    ],
    // Wave 4, the last surge; sometimes the Revenant steps out of the geode behind it.
    [
      { enemy: 'mob', role: 'crawler', x: 21, y: 23 },
      { enemy: 'mob', role: 'crawler', x: 56, y: 23, delay: 40 },
      { enemy: 'lantern-revenant', x: 40, y: 23, chance: 0.35, delay: 120 },
      { enemy: 'mob', role: 'crawler', x: 41, y: 15, delay: 200 },
    ],
  ],
};

/** Prop clusters, by id (drawn once Request #10 lands). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'crystal-geode', x: 29, y: 23 },
  { id: 'crystal-geode', x: 48, y: 23 },
  { id: 'crystal-geode', x: 38, y: 23 },
  { id: 'candle-shrine', x: 9, y: 15 },
  { id: 'pilgrim-waystone', x: 4, y: 15 },
  { id: 'lantern-chain', x: 30, y: 6 },
  { id: 'lantern-chain', x: 47, y: 6 },
  { id: 'glowcap-cluster', x: 17, y: 23 },
  { id: 'spore-drift', x: 60, y: 23 },
  { id: 'oil-barrel', x: 69, y: 23 },
];

const LEVEL: LevelDef = {
  id: '8C',
  name: 'The Geode Maw',
  shape: 'hollow',
  grid: [
    '####################################::::::####################################', //  0
    '###################################::::::::###################################', //  1
    '###################################::::::::###################################', //  2
    '##################################::::::::::##################################', //  3
    '##################################::::::::::##################################', //  4
    '#################################::::::::::::#################################', //  5
    '#######::##############.t............................t.#######################', //  6
    '#######::###########......................................####################', //  7
    '###.........####..............................................################', //  8
    '###..l......#....................................................#############', //  9
    '###.........#....................................................#############', // 10
    '###.........#....................................................#############', // 11
    '###.........!......l.......l......................l.......l......#############', // 12
    '..%.........!....................................................#############', // 13
    '..%.........!....................................................#############', // 14
    'u.%...S.....!...P................P..........P.................P..#############', // 15
    '#############======H.......H======================H.......H======#............', // 16
    '#############......H.......H......................H.......H......#............', // 17
    '#############......H.......H......................H.......H......#...l......l.', // 18
    '#############......H...P...H......................H...P...H......#............', // 19
    '#############......H======.H......................H.======H......!............', // 20
    '#############......H.......H......................H.......H......!............', // 21
    '#############......H.......H..##..............##..H.......H......!............', // 22
    '#############.P....H.......H..##...P..........##..H.......H......!.......E....', // 23
    '##############################################################################', // 24
    '##############################################################################', // 25
  ],
  legend: {
    l: 'lantern',
    t: { id: 'stalactite', props: { ceiling: true } },
    u: 'urn',
  },
  entities: [...PROPS],
  arenas: [MAW],
  allowRoles: ['elite'],
  notes:
    'Shape: hollow (the open one). Landmark: the Geode Maw, one great geode cracked open under a broken dome, the ' +
    'creatures pouring out of its crystal. Signature feature: the whole level is one lock (the user: a chamber where ' +
    'monsters keep spawning, like a miniboss room with more enemies, fairly open): step onto the entry shelf and both ' +
    'gates shut; four waves trickle in (a spawn every 1–3 s, each glowing first); the Hulk in wave 3 between the geode ' +
    'outcrops (its stun posts); sometimes (35%) the Lantern Revenant in wave 4. The room is 52×18, about a screen: a ' +
    'flat floor, two tiers 4 apart (the wall perches and the long bridge at tier 2, a float each side at tier 1) and ' +
    'four fast ladders (no chains), so the fight reads and the player picks the line. The 8 seals ring the tiers, so ' +
    'breaking them is the movement of the fight. Route: S in the antechamber → the entry shelf (seal 1) → the chamber, ' +
    'any order → the east gate opens after wave 4 → the index gate in the exit hall. Secret: % wall at the ' +
    "antechamber's west end (an urn). Target 60–90 s.",
};

export default LEVEL;
