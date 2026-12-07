/**
 * 9♦ "The Tourney Causeway" (P3-DI-T09; re-cut for combat in T25, the CLUBS T24 rules; was "The Drowned Lists", island
 * to island over the bog on banner poles and ropes). Shape: gallery, the FLAT one of the large trials: the champions'
 * causeway runs dead flat through three lists of the tourney ground, each open to the dusk, the stands' timber towers
 * between them pierced by low lit arches (5 high). Grid 96×20 (large bucket), ≈ 1330 air.
 *
 * The rank-9 setup (DESIGN_BIBLE §6.1, The Nest): all 9 seals are nests, seal-pods that hatch Squires while Nil is
 * near (3 hits break one). Each list is a mini-room lock: its middle nest slams both its gates and brings two waves,
 * while the list's other nests keep hatching.
 *
 * Beats (west to east):
 * 1. The landing ('S'), then the tilt yard: the tilt barrier's rail (one-way) on its two end posts; nests on the
 *    floor west of it, on the rail (the lock) and east of it; a War Hawk over the yard. Wave 1 two Squires and a War
 *    Hawk; wave 2 the Lancer Knight in the lane under the rail (the end posts stop his lance) and a Squire.
 * 2. The royal stand (the landmark): its lower tier and two royal boxes, 4 apart; the king's Ballista on the east box
 *    shoots the length of the list; nests on the floor, the lower tier (the lock) and the west box. Wave 1 a
 *    Shieldbearer and a Squire; wave 2 an archer on the tier and a War Hawk.
 * 3. The melee ground: no ledges at all, three nests on the floor (the middle one locks it). Wave 1 a Shieldbearer
 *    and a Squire; wave 2 two War Hawks. The index gate (9 over ♦) waits past the east gate.
 * Secret: the cracked rock behind the landing ('%', 3 hits): the champion's strongbox (an urn).
 *
 * Threat (§6.1, budget 25, rolled): tilt yard 1.5 + 1 + 1 + 1.5 then 4 + 1 · stand 2.5 + 3 + 1 then 2 + 1.5 · melee
 * 3 + 1 then 1.5 + 1.5: 27 per roll. Every enemy is a mob slot; nests are seals and hatchlings are minions (no threat).
 * Props by id (drawn by the biome view, T12).
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** The tilt yard: cols 7–30, rows 0–17; the nest on the rail (18, 13) locks it; gates at cols 6 and 31, rows 13–17. */
const TILT_YARD: ArenaDef = {
  id: 'tilt-yard',
  rect: { x: 7, y: 0, w: 24, h: 18 },
  trigger: 'seal',
  sealAt: { x: 18, y: 13 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 9, y: 17 },
      { enemy: 'mob', role: 'crawler', x: 28, y: 17, delay: 30 },
      { enemy: 'mob', role: 'flitter', x: 18, y: 7, delay: 90 },
    ],
    [
      { enemy: 'mob', role: 'brute', x: 20, y: 17 },
      { enemy: 'mob', role: 'crawler', x: 9, y: 17, delay: 60 },
    ],
  ],
};

/** The royal stand: cols 37–62, rows 0–17; the nest on the lower tier (49, 13) locks it; gates at cols 36 and 63. */
const ROYAL_STAND: ArenaDef = {
  id: 'royal-stand',
  rect: { x: 37, y: 0, w: 26, h: 18 },
  trigger: 'seal',
  sealAt: { x: 49, y: 13 },
  waves: [
    [
      { enemy: 'mob', role: 'warden', x: 44, y: 17 },
      { enemy: 'mob', role: 'crawler', x: 59, y: 17, delay: 40 },
    ],
    [
      { enemy: 'mob', role: 'ranged', x: 53, y: 13 },
      { enemy: 'mob', role: 'flitter', x: 50, y: 6, delay: 60 },
    ],
  ],
};

/** The melee ground: cols 69–90, rows 0–17; the nest at (79, 17) locks it; gates at cols 68 and 91. */
const MELEE_GROUND: ArenaDef = {
  id: 'melee-ground',
  rect: { x: 69, y: 0, w: 22, h: 18 },
  trigger: 'seal',
  sealAt: { x: 79, y: 17 },
  waves: [
    [
      { enemy: 'mob', role: 'warden', x: 88, y: 17 },
      { enemy: 'mob', role: 'crawler', x: 71, y: 17, delay: 30 },
    ],
    [
      { enemy: 'mob', role: 'flitter', x: 75, y: 7 },
      { enemy: 'mob', role: 'flitter', x: 84, y: 7, delay: 50 },
    ],
  ],
};

/** Prop clusters, by id (drawn by the biome view). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-pavilion', x: 3, y: 17 }, // the champion's tent at the landing
  { id: 'weald-tilt-post', x: 18, y: 17 }, // the rail's middle post, under it (decor; the end posts are solid)
  { id: 'weald-lance-rack', x: 27, y: 17 },
  { id: 'weald-royal-banner', x: 49, y: 17 }, // the landmark: the king's banner under the royal stand
  { id: 'weald-throne', x: 58, y: 13 }, // the king's chair on the stand's tier, under the east box
  { id: 'weald-herald-stand', x: 65, y: 17 }, // in the second arch
  { id: 'weald-target', x: 75, y: 17 }, // the melee ground
  { id: 'weald-rosebush', x: 82, y: 17 },
  { id: 'weald-weapon-rack', x: 87, y: 17 },
  { id: 'weald-fallen-knight', x: 1, y: 17 }, // the champion's strongbox (secret)
];

const LEVEL: LevelDef = {
  id: '9D',
  name: 'The Tourney Causeway',
  shape: 'gallery',
  grid: [
    '########::::::::::::::::::::::########::::::::::::::::::::::::########::::::::::::::::::::######', //  0 three lists open to the dusk; the stands' timber towers between them
    '########::::::::::::::::::::::########::::::::::::::::::::::::########::::::::::::::::::::######', //  1
    '########::::::::::::::::::::::########::::::::::::::::::::::::########::::::::::::::::::::######', //  2
    '########::::::::::::::::::::::########::::::::::::::::::::::::########::::::::::::::::::::######', //  3
    '########::::::::::::::::::::::########::::::::::::::::::::::::########::::::::::::::::::::######', //  4
    '#######::::::::::::::::::::::::######::::::::::::::::::::::::::######::::::::::::::::::::::#####', //  5 bay 1 the tilt yard | bay 2 the royal stand | bay 3 the melee ground
    '#######::::::::::::::::::::::::######::::::::::::::::::::::::::######::::::::::::::::::::::#####', //  6
    '#######::::::::::::::::::::::::######::::::::::::::::::::::::::######::::::::::::::::::::::#####', //  7
    '#######:::::::::::::::w::::::::######::::::::::::::::::::::::::######::::::::::::::::::::::#####', //  8 a War Hawk slot over the tilt yard
    '#######::::::::::::::::::::::::######::::N::::::::::::::::s::::######::::::::::::::::::::::#####', //  9 nest on the west royal box | the king's Ballista on the east box
    '#######::::::::::::::::::::::::######::=====::::::::::::=====::######::::::::::::::::::::::#####', // 10 the royal boxes (one-way)
    '#######::::::::::::::::::::::::######::::::::::::::::::::::::::######::::::::::::::::::::::#####', // 11
    '#######::::::::::::::::::::::::######::::::::::::::::::::::::::######::::::::::::::::::::::#####', // 12
    '##::l:!:::::::::::N::::::::::::!::l:!::::::::::::N:::::::::::::!::l:!::::::::::::::::::::::!:l::', // 13 the landing | nest on the rail (lock 1) | the arches (gates both ends) | nest on the stand (lock 2)
    '##::::!:::::==============:::::!::::!:::::::============:::::::!::::!::::::::::::::::::::::!::::', // 14 the tilt barrier's rail (one-way) | the stand's lower tier
    '..%:::!:::::#::::::::::::#:::::!::::!::::::::::::::::::::::::::!::::!::::::::::::::::::::::!::::', // 15 the cracked rock | the rail's end posts (they stop a lance)
    '..%:::!:::::#::::::::::::#:::::!::::!::::::::::::::::::::::::::!::::!::::::::::::::::::::::!::::', // 16
    'u.%:S:!:l:N:#::::::::::::#::N::!::::!:l::N:::::::::::::::::::l:!::::!:l::N:::::N:::::N:::l:!::E:', // 17 the strongbox, 'S' | nests | the middle nest of bay 3 locks it | 'E' the index gate
    '################################################################################################', // 18
    '################################################################################################', // 19
  ],
  legend: {
    N: 'nest',
    w: { id: 'mob', props: { role: 'flitter' } },
    s: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  arenas: [TILT_YARD, ROYAL_STAND, MELEE_GROUND],
  notes:
    "Shape: gallery (the super flat one). Landmark: the royal stand, its two boxes and the king's banner. Signature " +
    'feature: one dead-flat causeway through three lists open to the dusk, joined by low lit arches; every seal a ' +
    'nest, and each list a mini-room lock (its middle nest slams both gates, two waves) while its other nests keep ' +
    "hatching. The tilt yard: the tilt barrier's rail on two end posts (the Lancer Knight's lane). The royal stand: " +
    "two tiers 4 apart, the king's Ballista. The melee ground: no ledges at all. Route: S → the tilt yard (3 nests) → " +
    'arch → the royal stand (3 nests) → arch → the melee ground (3 nests) → the index gate past the east gate. ' +
    'Secret: % behind the landing (an urn). Target 70–100 s.',
};

export default LEVEL;
