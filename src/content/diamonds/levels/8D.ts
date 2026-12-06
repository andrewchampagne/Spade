/**
 * 8♦ "The Curtain Wall" (P3-DI-T08; theme table row 8). Shape: gallery, a west → east crossing of a besieged curtain
 * wall, tower by tower. Grid 96×30 (large bucket), ≈ 1340 air. The rank-8 setup (DESIGN_BIBLE §6.1, The Siege):
 * Brutes and Wardens guard clusters of seals in the three towers (two of them lock as arenas). New role: the Lancer
 * Knight (brute).
 *
 * Beats:
 * 1. The siege camp: 'S' drops in on the field under the dusk sky; a Squire on watch. The broken trebuchet (the
 *    landmark) leans against Tower 1: up its base, axle beam and fallen arm (one-ways) to seal 1 in its sling and
 *    Tower 1's door.
 * 2. Tower 1 (an arena, flat): entering locks both doors; two Squires, then a Shieldbearer. Seals 2 and 3 (one on a
 *    gallery, one on the floor).
 * 3. Breach 1 (the signature): the wall below the hoarding is blown out down to the blood-bog moat. A stormers'
 *    rope hangs from the hoarding in the middle of the gap: swing from Tower 1's door to the wall-walk remnant (and
 *    back: every rope crossing works both ways), a War Hawk diving at the swing. A miss is the moat (a heart, back
 *    on the last ledge).
 * 4. Tower 2, the gatehouse: the Lancer Knight's long hall (its charge runs the floor; a wall stops the lance) and a
 *    Shieldbearer guard three seals; the one-way galleries are the way out of the charge.
 * 5. Breach 2: one rope from the gatehouse to the broken wall-walk ledge against Tower 3, the Ballista on the ledge
 *    firing at the swing (its bolts stick in the gatehouse wall as ledges for 3 s).
 * 6. Tower 3 (an arena): an archer and a Squire, then the second Lancer Knight. Seals 7 and 8.
 * 7. The postern: the index gate (8 over ♦) beyond Tower 3, outside every lock.
 * Secret: the camp's end of Tower 1's foundation is cracked ('%', 3 hits): the sappers' cache (an urn).
 *
 * Threat (§6.1, budget 22): Squire (1) + War Hawk (1.5) + gatehouse brute and warden (7) + Ballista (2.5) + Tower 1
 * waves (2 crawlers, then a warden: 5) + Tower 3 waves (ranged and crawler, then a brute: 7) = 24 every roll.
 * Every enemy is a mob slot.
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn with the biome kit's props). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-tent', x: 10, y: 24 }, // the siege camp
  { id: 'weald-campfire', x: 11, y: 24 },
  { id: 'weald-banner', x: 4, y: 21 }, // the besiegers' banner on the trebuchet's base
  { id: 'weald-weapon-rack', x: 16, y: 14 }, // Tower 1
  { id: 'weald-fallen-knight', x: 40, y: 14 }, // a stormer on the wall-walk remnant
  { id: 'weald-banner', x: 50, y: 10 }, // the gatehouse: the castle's banner on the west gallery
  { id: 'weald-weapon-rack', x: 58, y: 14 },
  { id: 'weald-fallen-knight', x: 71, y: 14 }, // a stormer on the broken wall-walk
  { id: 'weald-rosebush', x: 90, y: 14 }, // the postern garden
  { id: 'weald-fallen-knight', x: 13, y: 24 }, // the sappers' cache (secret)
];

/** Tower 1: entering locks both doors. */
const TOWER_1: ArenaDef = {
  id: 'tower-1',
  rect: { x: 14, y: 5, w: 12, h: 10 },
  trigger: 'enter',
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 17, y: 14 },
      { enemy: 'mob', role: 'crawler', x: 23, y: 14 },
    ],
    [{ enemy: 'mob', role: 'warden', x: 21, y: 14 }],
  ],
};

/** Tower 3: entering locks both doors; the second Lancer Knight comes last. */
const TOWER_3: ArenaDef = {
  id: 'tower-3',
  rect: { x: 77, y: 5, w: 10, h: 10 },
  trigger: 'enter',
  waves: [
    [
      { enemy: 'mob', role: 'ranged', x: 80, y: 10 },
      { enemy: 'mob', role: 'crawler', x: 85, y: 14 },
    ],
    [{ enemy: 'mob', role: 'brute', x: 82, y: 14 }],
  ],
};

const LEVEL: LevelDef = {
  id: '8D',
  name: 'The Curtain Wall',
  shape: 'gallery',
  grid: [
    '::::::::::::################::::::::::::::::##################:::::::::::::#####################', //  0
    '::::::::::::################::::::::::::::::##################:::::::::::::#####################', //  1
    '::::::::::::################::::::::::::::::##################:::::::::::::#####################', //  2
    '::::::::::::################::::::::::::::::##################:::::::::::::#####################', //  3
    '::::::::::::################::::::::::::::::##################:::::::::::::#####################', //  4
    '::::::::::::##............####################..............#################..........#########', //  5 Tower 1 | the hoarding (the ropes hang from it)
    '::::::::::::##............####################..............#################..........##.......', //  6 the dusk sky over the siege lines
    '::::::::::::##............##................##..............##.............##..........##.......', //  7 Tower 3
    '::::::::::::##............!.................##.............................##..........##.......', //  8 the postern
    '::::::::::::##............!.................##.............................##..........##.......', //  9
    '.............!.P..........!....f................P......l.P..................!.....P....!........', // 10 Tower 2: the gatehouse hall
    '.............!====....====!...................=====....=====................!...====...!........', // 11 galleries (one-way)
    '.............!............!.................................................!..........!........', // 12
    '.............!............!.................................................!..........!........', // 13
    '.............!.....l....P.!.........l............w..P.B....l..........l..s..!.P..l.....!...l.E..', // 14 camp | Tower 1 | the remnant | Tower 2: Shieldbearer, Lancer Knight | the Ballista on the ledge | Tower 3 | the gate
    '.....P......################.......###########################.......###########################', // 15
    '....========################.......###########################.......###########################', // 16 the trebuchet's fallen arm, propped against Tower 1
    '.....#......################.......###########################.......###########################', // 17
    '.....#......################.......###########################.......###########################', // 18
    '.========...################.......###########################.......###########################', // 19 the trebuchet: axle beam on its posts
    '...#..#.....################.......###########################.......###########################', // 20
    '...#..#l....################.......###########################.......###########################', // 21
    '..######....%....###########.......###########################.......###########################', // 22
    '..######....%....###########.......###########################.......###########################', // 23 the cracked wall | the sappers' cache
    'lS######.c..%..u.###########.......###########################.......###########################', // 24
    '############################.......###########################.......###########################', // 25 breach 2: the moat
    '############################~~~~~~~###########################~~~~~~~###########################', // 26 breach 1: the blood-bog moat
    '############################~~~~~~~###########################~~~~~~~###########################', // 27
    '################################################################################################', // 28
    '################################################################################################', // 29
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    f: { id: 'mob', props: { role: 'flitter' } },
    w: { id: 'mob', props: { role: 'warden', facing: -1 } },
    B: { id: 'mob', props: { role: 'brute', facing: -1 } },
    s: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [
    { id: 'rope', x: 31, y: 7, props: { length: 6 } }, // breach 1: Tower 1's door ↔ the wall-walk remnant
    { id: 'rope', x: 65, y: 7, props: { length: 6 } }, // breach 2: Tower 2's door ↔ the ledge
    ...PROPS,
  ],
  arenas: [TOWER_1, TOWER_3],
  notes:
    'Shape: gallery. Landmark: the besieged curtain wall and its three towers, the broken trebuchet before it. ' +
    "Signature feature: the stormers' ropes hanging from the hoarding over the blood-bog moat, one in the middle of " +
    'each breach (two-way): Tower 1 ↔ the wall-walk remnant, Tower 2 ↔ the ledge under the Ballista. Route: S → camp (Squire) → trebuchet (seal 1) → Tower 1 ' +
    '(arena: Squires, then a Shieldbearer; seals 2–3) → rope (War Hawk) → the remnant → the gatehouse (Lancer Knight, ' +
    'Shieldbearer; seals 4–6) → rope (Ballista) → Tower 3 (arena: archer and Squire, then a Lancer Knight; seals ' +
    "7–8) → the postern's index gate. Secret: % at the foot of Tower 1 (an urn). Target 60–90 s.",
};

export default LEVEL;
