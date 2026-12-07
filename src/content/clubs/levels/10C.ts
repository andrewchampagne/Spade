/**
 * 10♣ "The Lantern Cathedral": the cathedral's three great chambers, each a trial, the last against the Lantern
 * Revenant under the broken dome of the apse. Re-cut 2026-12-05 to the user's asks: "the ropes … are too slow …
 * something more like a ladder", "much better for combat and less for puzzle solving", "more wave style attacks (like
 * the mini rooms)" and "better level design overall for these larger, trial like rooms" (some flat, some tall, some
 * open; no crawling through small caves). Shape: hollow (three carved chambers on one floor). Grid 96×28 (large
 * bucket), ≈ 1290 air.
 *
 * One cathedral floor (row 24) runs west to east; the three trial rooms rise off it, each its own kind, with a lit
 * crossing between them (6 high, a seal or a crawler, never a cave):
 * - The nave (30×12, WIDE): a flat floor, two low shelves, the rood on a ladder up the middle, tall windows.
 * - The bell tower (16×22, TALL, one screen high): tiers 4 apart, alternating sides, two ladders up its walls (the
 *   west one tops out onto the top tier), the great bell hung under its roof, clear of the top tier. Its lock is
 *   the seal on the top tier, so the fight starts up high and comes down.
 * - The apse (26×16, OPEN): a flat floor under the broken dome, a perch on a ladder at each side.
 * The rank-10 setup (DESIGN_BIBLE §6.1, The Crucible): 3 arena locks, each on its seal (the mini-room pattern: both
 * doors slam, two waves), the last against the Elite. Any order works: each lock's seal starts it, and the index gate
 * waits in its own alcove past the apse, outside every lock (so no lock can be skipped through it; Known bug 3).
 *
 * Beats (west to east):
 * 1. The narthex (S). The nave: seals on the west shelf, mid-floor (the lock) and the rood; a Wisp in the high air,
 *    two stalactites over the shelves. Wave 1 two crawlers and a Wisp, wave 2 the Monk on the east shelf and one more.
 * 2. The crossing (a seal). The bell tower: seals on the west low ledge and the east middle ledge; the top tier's seal
 *    locks it: two Wisps and a Candlewarden on the middle tier, then the Quartz Hulk on the floor (the walls are its
 *    stun posts; the tiers are the dodge).
 * 3. The chancel (a crawler). The apse: seals on both perches; the altar seal mid-floor locks it: two crawlers or
 *    Wisps, then the Lantern Revenant (a flat 26-wide floor, no pits, the perches to breathe).
 * 4. The index gate (10 over ♣) in the alcove past the apse's east door.
 * Secret: the cracked '%' wall at the narthex's west end (3 hits): a nook with an urn.
 *
 * Threat (§6.1, budget 28, rolled): placed 2.5 · nave 3.5 + 3–3.5 · tower 6 + 4 · apse 2–3 + the Revenant 8: 29.5–30.5
 * per roll, mean ≈ 29.75. 13 of 14 enemies are mob slots; the Revenant is the set piece. The 2 stalactites are
 * hazards (threat 0).
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Trial 1, the nave: cols 7–36, rows 12–23; seal (22, 23) locks it; doors at cols 6 and 37, rows 20–23. */
const NAVE: ArenaDef = {
  id: 'nave',
  rect: { x: 7, y: 12, w: 30, h: 12 },
  trigger: 'seal',
  sealAt: { x: 22, y: 23 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 9, y: 23 },
      { enemy: 'mob', role: 'crawler', x: 34, y: 23, delay: 30 },
      { enemy: 'mob', role: 'flitter', x: 22, y: 14, delay: 80 },
    ],
    [
      { enemy: 'mob', role: 'ranged', x: 30, y: 19 },
      { enemy: 'mob', role: 'crawler|flitter', x: 12, y: 23, delay: 50 },
    ],
  ],
};

/** Trial 2, the bell tower: cols 43–58, rows 2–23; the top tier's seal (50, 7) locks it; doors at cols 42 and 59. */
const TOWER: ArenaDef = {
  id: 'tower',
  rect: { x: 43, y: 2, w: 16, h: 22 },
  trigger: 'seal',
  sealAt: { x: 50, y: 7 },
  waves: [
    [
      { enemy: 'mob', role: 'flitter', x: 45, y: 5 },
      { enemy: 'mob', role: 'flitter', x: 56, y: 9, delay: 40 },
      { enemy: 'mob', role: 'warden', x: 51, y: 15, delay: 80 },
    ],
    // The Hulk on the floor: the walls are its stun posts, the tiers the dodge.
    [{ enemy: 'mob', role: 'brute', x: 50, y: 23 }],
  ],
};

/** Trial 3, the apse: cols 65–90, rows 8–23; the altar seal (77, 23) locks it; doors at cols 64 and 91. */
const ALTAR: ArenaDef = {
  id: 'altar',
  rect: { x: 65, y: 8, w: 26, h: 16 },
  trigger: 'seal',
  sealAt: { x: 77, y: 23 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler|flitter', x: 69, y: 23 },
      { enemy: 'mob', role: 'crawler|flitter', x: 86, y: 23, delay: 30 },
    ],
    // The Elite under the broken dome.
    [{ enemy: 'lantern-revenant', x: 80, y: 23, delay: 30 }],
  ],
};

/** Prop clusters, by id (drawn once Request #10 lands). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'pilgrim-waystone', x: 4, y: 23 },
  { id: 'chapel-pew', x: 14, y: 23 },
  { id: 'chapel-pew', x: 26, y: 23 },
  { id: 'chapel-pew', x: 31, y: 23 },
  { id: 'oil-barrel', x: 41, y: 23 },
  { id: 'lantern-chain', x: 47, y: 2 },
  { id: 'crystal-geode', x: 53, y: 23 },
  { id: 'spore-drift', x: 60, y: 23 },
  { id: 'candle-shrine', x: 74, y: 23 },
  { id: 'candle-shrine', x: 80, y: 23 },
  { id: 'glowcap-cluster', x: 89, y: 23 },
];

const LEVEL: LevelDef = {
  id: '10C',
  name: 'The Lantern Cathedral',
  shape: 'hollow',
  grid: [
    '################################################################################################', //  0
    '################################################################################################', //  1
    '###########################################..l...####...l..###############::::::::##############', //  2
    '###########################################......####......###############::::::::##############', //  3
    '###########################################................###############::::::::##############', //  4
    '###########################################................###############::::::::##############', //  5
    '###########################################................###############::::::::##############', //  6
    '###########################################.......P........###############::::::::##############', //  7
    '###########################################H==========.....######.....l..............l.....#####', //  8
    '###########################################H...............######..........................#####', //  9
    '###########################################H...............######..........................#####', // 10
    '###########################################H...........P...######..........................#####', // 11
    '#######..l.::...t..........t...::.l..######H====......====H######..........................#####', // 12
    '#######....::........w.........::....######H..............H######..........................#####', // 13
    '#######....::..................::....######H..............H######..........................#####', // 14
    '#######....::........P.........::....######H..............H######...P..................P...#####', // 15
    '#######..........H========...........######H....======....H######H=====..............=====H#####', // 16
    '#######..........H...................######H..............H######H........................H#####', // 17
    '##..l.#..........H...................#.l..#H..............H#.l..#H........................H#..l.', // 18
    '##....#.....P....H...................#....#H..P...........H#....#H........................H#....', // 19
    '##....!...======.H..........======...!....!H====......====H!....!H........................H!....', // 20
    '.%....!..........H...................!....!H..............H!....!H........................H!....', // 21
    '.%....!..........H...................!....!H..............H!....!H........................H!....', // 22
    'u%.S..!..........H....P..............!..P.!H..............H!..c.!H.......l...P....l.......H!.E..', // 23
    '################################################################################################', // 24
    '################################################################################################', // 25
    '################################################################################################', // 26
    '################################################################################################', // 27
  ],
  legend: {
    l: 'lantern',
    t: { id: 'stalactite', props: { ceiling: true } },
    u: 'urn',
    w: { id: 'mob', props: { role: 'flitter' } },
    c: { id: 'mob', props: { role: 'crawler' } },
  },
  entities: [...PROPS],
  arenas: [NAVE, TOWER, ALTAR],
  notes:
    'Shape: hollow (three carved chambers on one floor). Landmark: the apse under its broken dome, where the Lantern ' +
    'Revenant waits. Signature feature: the Crucible as three trial rooms of three kinds, each a mini-room lock on its ' +
    'seal (both doors slam, two waves): the WIDE nave (shelves, the rood on a ladder), the TALL bell tower (tiers 4 ' +
    'apart, two fast ladders, its lock on the top tier so the fight comes down to the Hulk), the OPEN apse (a flat ' +
    'floor, a perch on a ladder each side, the Revenant last). Lit crossings between, never caves. Route: S → nave ' +
    '(3 seals) → crossing (1) → tower (3) → chancel → apse (3) → the index gate in its alcove past the apse. Any ' +
    'order works. Secret: % wall at the narthex (an urn). Target 90–120 s.',
};

export default LEVEL;
