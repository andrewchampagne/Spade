/**
 * 7♣ "The Lantern Spire": the ruined chapel spire, climbed hall by hall to its broken belfry under the night. Re-cut
 * 2026-12-05 to the user's asks: no breakaway ledges ("level 7 i dont like the breakaway feature"), "much better for
 * combat and less for puzzle solving", "more wave style attacks (like the mini rooms)", "others can be taller", and no
 * crawling through small caves. Shape: tower, the TALL one of the large trials (8♣ is the open one, 9♣ the flat one).
 * Grid 36×48 (medium bucket), ≈ 1060 air.
 *
 * Four halls stacked up the spire (24×8 each, flat floors), and the belfry on top; short ladder shafts (9 rungs, about
 * a second's climb) zig-zag up its sides: west, east, west, east. Every shaft is a lit chokepoint, never a cave.
 * The rank-7 setup (DESIGN_BIBLE §6.1, The Pursuit): seal 1 in the nave wakes the Rising Dark below; it holds 4 tiles
 * under the lowest unbroken seal, so each hall is safe until its seals are broken and then the dark comes up behind
 * Nil (1.2 tiles/s here, see Decisions), and it holds still while a hall is locked (Request #19).
 *
 * Beats (bottom to top):
 * 1. The nave: 'S' at its east end; seal 1 mid-floor (a crawler slot by it) wakes the dark; the west door, shaft A.
 * 2. The lamp hall (a lock, the mini-room pattern): seal 2 mid-floor slams both doors; wave 1 three on the floor,
 *    wave 2 the Monk on the west shelf; seal 3 on the east shelf. Out the east door: shaft B.
 * 3. The bell loft (open): the fallen great bell hangs mid-hall; a Mossback on the west ledge lobs shells onto the ledges
 *    (fight on the floor under its arcs), a Wisp over the east ledge; seal 4 under the bell. Out west: shaft C.
 * 4. The reliquary (a lock): seal 5 on the central dais slams both doors; wave 1 a Wisp and two on the floor, wave 2
 *    a Monk and a crawler; seal 6 on the east floor. Out east: shaft D.
 * 5. The broken belfry under the night: seal 7, the index gate (7 over ♣), kept by a Candlewarden (set piece).
 * Secret: the cracked '%' wall at the nave's east end (3 hits) opens the bell-ringer's crypt (an urn), best taken
 * before seal 1 wakes the dark.
 *
 * Threat (§6.1, budget 19, rolled): nave 1 · lamp hall 3–3.5 + 3 · bell loft 2.5 + 1.5 · reliquary 3.5 + 3 · the
 * Candlewarden 3: 20.5–21 per roll, mean ≈ 20.75. 12 of 13 enemies are mob slots; the Candlewarden is the set piece.
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';
import { OBJECTIVES } from '../../../sim/tuning.ts';

/** The lamp hall: cols 6–29, rows 28–35; seal 2 (17, 35) locks it; doors at cols 5 and 30, rows 32–35. */
const LAMP_HALL: ArenaDef = {
  id: 'lamp-hall',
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

/** The reliquary: cols 6–29, rows 10–17; seal 5 (17, 13) on the dais locks it; doors at cols 5 and 30, rows 14–17. */
const RELIQUARY: ArenaDef = {
  id: 'reliquary',
  rect: { x: 6, y: 10, w: 24, h: 8 },
  trigger: 'seal',
  sealAt: { x: 17, y: 13 },
  waves: [
    [
      { enemy: 'mob', role: 'flitter', x: 17, y: 11 },
      { enemy: 'mob', role: 'crawler', x: 8, y: 17, delay: 30 },
      { enemy: 'mob', role: 'crawler', x: 25, y: 17, delay: 70 },
    ],
    [
      { enemy: 'mob', role: 'ranged', x: 8, y: 17 },
      { enemy: 'mob', role: 'crawler', x: 24, y: 17, delay: 60 },
    ],
  ],
};

/** Prop clusters, by id (drawn once Request #10 lands). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'pilgrim-waystone', x: 28, y: 44 },
  { id: 'chapel-pew', x: 14, y: 44 },
  { id: 'chapel-pew', x: 20, y: 44 },
  { id: 'spore-drift', x: 8, y: 44 },
  { id: 'candle-shrine', x: 31, y: 44 },
  { id: 'oil-barrel', x: 28, y: 35 },
  { id: 'glowcap-cluster', x: 7, y: 35 },
  { id: 'lantern-chain', x: 13, y: 19 },
  { id: 'glowcap-cluster', x: 28, y: 26 },
  { id: 'crystal-geode', x: 12, y: 17 },
  { id: 'crystal-geode', x: 22, y: 17 },
  { id: 'candle-shrine', x: 24, y: 8 },
];

const LEVEL: LevelDef = {
  id: '7C',
  name: 'The Lantern Spire',
  shape: 'tower',
  grid: [
    '###########::::::::::::::::::#######', //  0
    '###########::::::::::::::::::#######', //  1
    '###########::::::::::::::::::#######', //  2
    '##########....................######', //  3
    '##########....................######', //  4
    '##########.....................l.###', //  5
    '##########.......................###', //  6
    '##########.......................###', //  7
    '##########.l.E...W...P.....l.....###', //  8
    '###############################H####', //  9
    '######...l................l...#H.###', // 10
    '######........................#H.###', // 11
    '######........................#H.###', // 12
    '######...........P............#H.###', // 13
    '###.l!.......==========.......!H.###', // 14
    '###..!........................!H.###', // 15
    '###..!........................!H.###', // 16
    '###..!.....................P..!H.###', // 17
    '####H###############################', // 18
    '###.H#l.........####.........l######', // 19
    '###.H#.........######.....w...######', // 20
    '###.H#........########........######', // 21
    '###.H#..n.....................######', // 22
    '###.H..=====............=====..l.###', // 23
    '###.H............................###', // 24
    '###.H............................###', // 25
    '###.H............P...............###', // 26
    '###############################H####', // 27
    '######l..........l...........l#H.###', // 28
    '######.....::..........::.....#H.###', // 29
    '######.....::..........::.....#H.###', // 30
    '######.....::..........:P.....#H.###', // 31
    '###.l!...=====........=====...!H.###', // 32
    '###..!........................!H.###', // 33
    '###..!........................!H.###', // 34
    '###..!...........P............!H.###', // 35
    '####H###############################', // 36
    '###.H#.l................l.....######', // 37
    '###.H#....::........::........######', // 38
    '###.H#....::........::........######', // 39
    '###.H#....::........::........######', // 40
    '###.H.....::........::........######', // 41
    '###.H.........................%..###', // 42
    '###.H.........................%..###', // 43
    '###.H.......c...P.........S...%.u###', // 44
    '####################################', // 45
    '####################################', // 46
    '####################################', // 47
  ],
  legend: {
    l: 'lantern',
    c: { id: 'mob', props: { role: 'crawler' } },
    w: { id: 'mob', props: { role: 'flitter' } },
    n: { id: 'mob', props: { role: 'sentinel', facing: 1 } },
    W: { id: 'candlewarden', props: { facing: 1, patrol: 2 } },
    u: 'urn',
  },
  entities: [...PROPS],
  arenas: [LAMP_HALL, RELIQUARY],
  // The Rising Dark a little quicker than the suit's 0.9 (Decisions, T24d): the locks hold it, so it must catch up.
  pursuit: { from: 'below', speed: 1.2, graceTicks: OBJECTIVES.threatGrace },
  notes:
    'Shape: tower (the tall one). Landmark: the ruined chapel spire, four halls stacked to its broken belfry under ' +
    'the night, the fallen great bell hanging in the loft. Signature feature: the climb is hall by hall up short lit ' +
    "ladder shafts zig-zagging the spire's sides (fast ladders, no breakaway ledges: the user), with the Rising Dark " +
    "coming up behind once a hall's seals are broken; two halls are mini-room locks (a seal slams both doors, two " +
    'waves), held still against the dark. Route: S (nave, east) → seal 1 wakes the dark → shaft A (west) → the lamp ' +
    'hall: seal 2 locks it, seal 3 on the east shelf → shaft B (east) → the bell loft: a Mossback shelling the ledges, ' +
    'seal 4 under the bell → shaft C (west) → the reliquary: seal 5 on the dais locks it, seal 6 → shaft D (east) → ' +
    "the belfry: seal 7, the Candlewarden, the index gate. Secret: % wall at the nave's east end (the bell-ringer's " +
    'crypt, an urn). Target 60–90 s.',
};

export default LEVEL;
