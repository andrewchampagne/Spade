/**
 * 4♥ "The Hart's Glade" (P3-HE-T09; the user, 2026-12-09: "only worry about stages 2-4 for now. i just want to use
 * those to test the enemies ... the terrain is mostly flat and trees are in the background in an overwhelming
 * masterpiece"). Shape: hollow, one sunlit glade between the roots of two titans, open to the sunset (':' air). Grid
 * 40×22 (small bucket): exactly one screen, so the camera holds still and the whole fight is in view, the sun at its
 * centre. The rank-4 setup (DESIGN_BIBLE §6.1, The Ambush): seal 3 on the Hart Stone locks the glade for 2 waves.
 * Introduces the Cinderback.
 *
 * Beats: drop onto the West Titan's root → its bough (seal 1) → down the vine or off the bough to the floor (a beast)
 * → the Hart Stone at the glade's heart, under the sun (seal 3: the lock) → the east floor, a Cinderback alone (seal 4,
 * the safe lesson: it backs off and spits) → the east bough to the East Titan's root (seal 2). Break the Hart Stone's
 * seal and the glade wakes: the root arch's gate slams over the index gate. Wave 1: two beasts at once, from both
 * sides. Wave 2: a Cinderback spitting from the west bough, a beast or an owl on the east bough, a beast on the floor.
 * The lock holds on the level's own bounds (the glade is the whole level but the arch), so no wall hides the trees.
 * The floor is flat from root to root; the Hart Stone is the only thing on it (a boar charges into it, a Cinderback is
 * cornered against it). Secret: the West Titan's root foot is cracked ('%'): a cache (an urn).
 *
 * Threat (§6.1, budget 10): a crawler and a ranged slot, then waves (1–1.25 × 2) and (2 + 1–1.5 + 1–1.25): 9–10.5.
 * Every enemy is a mob slot.
 */
import type { ArenaDef, LevelDef } from '../../../schema/index.ts';

/** The glade: every column west of the root arch, the full height; seal 3 locks it; the arch's gate (col 34) slams. */
const GLADE: ArenaDef = {
  id: 'glade',
  rect: { x: 0, y: 0, w: 34, h: 22 },
  trigger: 'seal',
  sealAt: { x: 20, y: 12 },
  waves: [
    // Wave 1, the ambush: two beasts at once, from both sides of the glade.
    [
      { enemy: 'mob', role: 'crawler', x: 6, y: 15 },
      { enemy: 'mob', role: 'crawler', x: 32, y: 15, delay: 30 },
    ],
    // Wave 2: a Cinderback on the west bough, a beast or an owl on the east bough, a beast on the floor.
    [
      { enemy: 'mob', role: 'ranged', x: 6, y: 9 },
      { enemy: 'mob', role: 'crawler|flitter', x: 31, y: 9, delay: 50 },
      { enemy: 'mob', role: 'crawler', x: 14, y: 15, delay: 110 },
    ],
  ],
};

const LEVEL: LevelDef = {
  id: '4H',
  name: "The Hart's Glade",
  shape: 'hollow',
  grid: [
    '::::::::::::::::::::::::::::::::::::::::', //  0 open sunset over the glade
    '::::::::::::::::::::::::::::::::::::::::', //  1
    '::::::::::::::::::::::::::::::::::::::::', //  2
    ':S::::::::::::::::::::::::::::::::::::::', //  3 'S' over the West Titan's root
    '::::::::::::::::::::::::::::::::::::::::', //  4
    '::::::::::::::::::::::::::::::::::::::::', //  5
    '::::::::::::::::::::::::::::::::::::::::', //  6
    ':::::::::::::::::::::::::::::::::::::P::', //  7 seal 2 on the East Titan's root
    '####::::::::::::::::::::::::::::::######', //  8 the West Titan's root | the East Titan's root (the arch's crown)
    '####::::P:::::::::::::::::::::::::######', //  9 seal 1 on the west bough
    '####========::::::::::::::::======######', // 10 the west bough (on the root) | the east bough (on the root)
    '####:::::::|::::::::::::::::|:::::######', // 11 the boughs hang vines to the floor
    '####:::::::|::::::::P:::::::|:::::!:::##', // 12 seal 3 on the Hart Stone locks the glade | the root arch: the gate, the index gate
    '#####::::::|::::::####::::::|:::::!:::##', // 13 the Hart Stone
    '##..%::::::|::::::####::::::|:::::!:::##', // 14 the root's cracked foot, the cache
    '##u.%::::::|::c:::####:::P::|:r:::!:E:##', // 15 the cache's urn | a crawler slot | seal 4, a ranged slot | E
    '########################################', // 16 the glade floor
    '########################################', // 17
    '########################################', // 18
    '########################################', // 19
    '########################################', // 20
    '########################################', // 21
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    r: { id: 'mob', props: { role: 'ranged' } },
    u: 'urn',
  },
  arenas: [GLADE],
  notes:
    "Shape: hollow, one sunlit glade between two titans' roots (one screen). Landmark: the Hart Stone at the glade's " +
    "heart, under the setting sun. Signature feature: the glade as one arena: the Hart Stone's seal wakes it, the gate " +
    "in the East Titan's root arch slams over the index gate, and the beasts come in two waves (both sides at once, " +
    'then a Cinderback on the west bough); the lock holds on the level bounds, so no wall hides the trees. Route: S → ' +
    'the west root → the bough (seal 1) → the floor (a beast) → the Hart Stone (seal 3, the lock) → the east floor (seal ' +
    "4, a lone Cinderback) → the east bough → the east root (seal 2) → the waves → the index gate. Secret: % at the " +
    "west root's foot (an urn). Target 40–60 s.",
};

export default LEVEL;
