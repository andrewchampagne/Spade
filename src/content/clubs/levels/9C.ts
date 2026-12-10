/**
 * 9♣ "The Hatchling Causeway": the pilgrims' causeway across the black mere, running flat through three drowned shrine
 * halls where the Glowmite broods nest. Re-cut 2026-12-05 to the user's asks: "really make some of them super flat",
 * "much better for combat and less for puzzle solving", "more wave style attacks (like the mini rooms)", no crawling
 * through small caves. Re-cut again 2026-12-10 as CHAMBERS in the Jacks' trial look (the user: "i really like the trial
 * chambers and the art style and level making (and the platforms). can you incorporate those type of levels in the
 * higher numbers (8-10) so that they arent as open like that, but they use a lot of those themes";
 * `../../court/chamberSpec.ts`): each bay is a walled rune hall under a broken roof, its back wall fallen low so the
 * Vault's sky and the geode moon show above it, its ledges floating rune slabs. Shape: gallery, the FLAT one of the
 * large trials (7♣ is the tall one, 8♣ the open one). Grid 96×20 (large bucket), 1152 air.
 *
 * One floor, dead flat from the first tile to the last (row 18). Low arches (5 high, walled) join three tall halls (13
 * high, the camera holds the whole height); each arch is a lit breather between two gates. The rank-9 setup
 * (DESIGN_BIBLE §6.1, The Nest): all 9 seals are Glowmite nests (§6.2: within 10 tiles and under 2 live hatchlings each
 * hatches a half-HP Glowmite every 4 s after a 0.6 s wobble; 3 hits break one). Each hall is a mini-room lock: its
 * middle nest slams both its gates and brings two waves, while the hall's other nests keep hatching.
 *
 * Beats (west to east):
 * 1. The landing (S), then hall 1, the pilgrims' arcade: two rune slabs 4 up and one above them between, a nest on each
 *    side slab and one mid-floor (the lock); a Wisp in the high air. Wave 1 two crawlers and a Wisp, wave 2 the Monk
 *    on the east slab and one more.
 * 2. Hall 2, the drowned nave under its broken dome: a Mossback at the west door shells the length of the floor
 *    (strike its back first, or read the marks); the dais slab, two gallery slabs and a top slab under the dome (the
 *    trial's pyramid), two stalactites; nests on the floor, the dais (the lock) and the east gallery. Wave 1 a
 *    Candlewarden and a crawler, wave 2 a Monk and a Wisp.
 * 3. Hall 3, the hatchery: the floor left open (two small side floats only), three nests on it (the middle one locks
 *    it), the Quartz Hulk from the east end (walls are its stun posts), then two Wisps. The index gate (9 over ♣) waits
 *    past the east gate.
 * Secret: the cracked '%' wall behind the landing (3 hits): a nook with an urn.
 *
 * Threat (§6.1, budget 25, rolled): hall 1 1.5 + 3.5 + 3–3.5 · hall 2 2.5 + 4 + 3.5 · hall 3 5 + 3: 26–26.5 per roll,
 * mean ≈ 26.25. Every enemy is a mob slot; nests are seals and hatchlings are minions (no threat); stalactites and the
 * stage manager (sealed in the roof; it announces the chamber room) are hazards.
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Hall 1: cols 7–30, rows 5–17; the nest at (18, 17) locks it; gates at cols 6 and 31, rows 13–17. */
const ARCADE: ArenaDef = {
  id: 'arcade',
  rect: { x: 7, y: 5, w: 24, h: 13 },
  trigger: 'seal',
  sealAt: { x: 18, y: 17 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 9, y: 17 },
      { enemy: 'mob', role: 'crawler', x: 28, y: 17, delay: 30 },
      { enemy: 'mob', role: 'flitter', x: 18, y: 7, delay: 90 },
    ],
    [
      { enemy: 'mob', role: 'ranged', x: 27, y: 13 },
      { enemy: 'mob', role: 'crawler|flitter', x: 12, y: 17, delay: 60 },
    ],
  ],
};

/** Hall 2: cols 37–62, rows 5–17; the nest on the dais (49, 13) locks it; gates at cols 36 and 63, rows 13–17. */
const NAVE: ArenaDef = {
  id: 'nave',
  rect: { x: 37, y: 5, w: 26, h: 13 },
  trigger: 'seal',
  sealAt: { x: 49, y: 13 },
  waves: [
    [
      { enemy: 'mob', role: 'warden', x: 43, y: 17 },
      { enemy: 'mob', role: 'crawler', x: 60, y: 17, delay: 40 },
    ],
    [
      { enemy: 'mob', role: 'ranged', x: 60, y: 10 },
      { enemy: 'mob', role: 'flitter', x: 51, y: 6, delay: 60 },
    ],
  ],
};

/** Hall 3: cols 69–90, rows 5–17; the nest at (79, 17) locks it; gates at cols 68 and 91, rows 13–17. */
const HATCHERY: ArenaDef = {
  id: 'hatchery',
  rect: { x: 69, y: 5, w: 22, h: 13 },
  trigger: 'seal',
  sealAt: { x: 79, y: 17 },
  waves: [
    [
      { enemy: 'mob', role: 'brute', x: 88, y: 17 },
      { enemy: 'mob', role: 'crawler', x: 71, y: 17, delay: 30 },
    ],
    [
      { enemy: 'mob', role: 'flitter', x: 76, y: 8 },
      { enemy: 'mob', role: 'flitter', x: 84, y: 8, delay: 50 },
    ],
  ],
};

/** The halls' rune pillars (painted by the chamber room), the stage manager, and the prop clusters by id. */
const PROPS: readonly EntityPlacement[] = [
  { id: 'rune-pillar', x: 8, y: 17 },
  { id: 'rune-pillar', x: 29, y: 17, props: { broken: 26 } },
  { id: 'rune-pillar', x: 37, y: 17, props: { broken: 12 } },
  { id: 'rune-pillar', x: 62, y: 17 },
  { id: 'rune-pillar', x: 70, y: 17, props: { broken: 34 } },
  { id: 'rune-pillar', x: 89, y: 17, props: { broken: 8 } },
  { id: 'court-stage', x: 33, y: 2 },
  { id: 'pilgrim-waystone', x: 3, y: 17 },
  { id: 'glowcap-cluster', x: 20, y: 17 },
  { id: 'oil-barrel', x: 33, y: 17 },
  { id: 'candle-shrine', x: 50, y: 17 },
  { id: 'oil-barrel', x: 66, y: 17 },
  { id: 'crystal-geode', x: 76, y: 17 },
  { id: 'glowcap-cluster', x: 87, y: 17 },
];

const LEVEL: LevelDef = {
  id: '9C',
  name: 'The Hatchling Causeway',
  shape: 'gallery',
  biome: 'court-chamber-c',
  grid: [
    '#################::::#########################::::::::##########################::::############', //  0
    '################::::::########################::::::::#########################::::::###########', //  1
    '################::::::###########.###########::::::::::########################::::::###########', //  2
    '###############::::::::#####################::::::::::::######################::::::::##########', //  3
    '##############::::::::::###################::::::::::::::####################::::::::::#########', //  4
    '#########l::::::::::::::::::l##########l::t::::::::::::::t::l##########l::::::::::::::::l#######', //  5
    '########.::::::::::::::::::::.########.::::::::::::::::::::::.########.::::::::::::::::::.######', //  6
    '#######..::::::::::::::::::::..######..::::::::::::::::::::::..######..::::::::::::::::::..#####', //  7
    '#######..::::::::::::::::::::..######..::::::::======::::::::..######..::::::::::::::::::..#####', //  8
    '#######..:::::::::w::::::::::..######..:::::::::::::::::::::...######..::::::::::::::::::..#####', //  9
    '#######....::::::::::::::::....######.....:::::::::::::::N.....######....::::::::::::::::..#####', // 10
    '#######......::========::......######..======.:::::::::======..######........:::::::::::...#####', // 11
    '#######......::....::::::......######..........:::::::.........######.........:::::........#####', // 12
    '##..l.!.....N............N.....!..l.!...........:N:............!..l.!............::........!..l.', // 13
    '##....!..======........======..!....!........==========........!....!..=====........=====..!....', // 14
    '..%...!........................!....!..........................!....!......................!....', // 15
    '..%...!........................!....!..........................!....!......................!....', // 16
    'u.%.S.!...........N............!....!.n.N......................!....!....N.....N.....N.....!..E.', // 17
    '################################################################################################', // 18
    '################################################################################################', // 19
  ],
  legend: {
    N: 'nest',
    l: 'lantern',
    u: 'urn',
    t: { id: 'stalactite', props: { ceiling: true } },
    w: { id: 'mob', props: { role: 'flitter' } },
    n: { id: 'mob', props: { role: 'sentinel', facing: 1 } },
  },
  entities: [...PROPS],
  arenas: [ARCADE, NAVE, HATCHERY],
  notes:
    "Shape: gallery (the super flat one). Landmark: the drowned nave's broken dome over the causeway. Signature " +
    'feature: one dead-flat floor end to end through three walled rune halls (the trial look, the user 2026-12-10: ' +
    'low broken back walls under the Vault sky, floating rune slabs, rune pillars) joined by low lit arches; every seal ' +
    'a Glowmite nest, and each hall a mini-room lock (its middle nest slams both gates, two waves) while its other nests ' +
    'keep hatching. Hall 1: two side slabs and one between above. Hall 2: a Mossback shells the length of the floor; ' +
    "the trial's pyramid of slabs under the dome; stalactites. Hall 3: the floor left open, two small floats, the " +
    'Quartz Hulk. Route: S → hall 1 (3 nests) → arch → hall 2 (3 nests) → arch → hall 3 (3 nests) → the index gate ' +
    'past the east gate. Secret: % wall behind the landing (an urn). Target 70–100 s.',
};

export default LEVEL;
