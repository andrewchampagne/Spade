/**
 * 9♠ "The Ink Rookery" (P3-SP-T18). Shape: loop, a ring out along the high cloud road and back through the rookery's
 * cloister below it. Grid 94×26 (large bucket). The rank-9 setup (DESIGN_BIBLE §6.1, §6.2, The Nest): every seal is
 * a nest, an ink pod in its cage, hatching fallen cherubs (the ♠ crawler) until it breaks (3 hits). Combat first (the
 * user, 2026-12-08): two long flat roads, a drop at the rookery tower and a ladder at the watchtower; no jump in the
 * route.
 *
 * Re-cut 2026-12-10 as a CHAMBER in the Jacks' trial look (the user: "i really like the trial chambers and the art
 * style and level making (and the platforms). can you incorporate those type of levels in the higher numbers (8-10)
 * so that they arent as open like that, but they use a lot of those themes"; `../../court/chamberSpec.ts`): the high
 * road is no longer open sky but a roofed colonnade (the roof broken in three places, the cumulus banks now hanging
 * masses of it, piers under them, rune pillars holding it up, a low parapet behind the road, the dawn sky in the band
 * between); the cloister's two bays get arched windows on the sky and a floating rune slab each; every stone is carved
 * rune ashlar. The route is unchanged.
 *
 * Beats: the watchtower (S) → the high road east along the colonnade: four nests, two flitter slots, an acolyte slot,
 * a warden slot → the rookery tower's drop into the cloister → west along the cloister: a nest at the tower's foot,
 * bay L1 (its middle nest slams the gates: two waves), a brute and a sentinel slot by the nest between the bays, bay
 * L2 (the same: two waves, the last a warden), the last nest past a strip of dissolving cloud → the index gate under
 * the watchtower, where the ring began.
 *
 * Threat (§6.1, budget 25; hatchlings don't count): the high road two flitter slots, a ranged and a warden slot; the
 * cloister a brute and a sentinel slot; L1 waves a crawler and a flitter, then a ranged slot; L2 waves two crawlers,
 * then a warden slot. Every enemy is a slot; the stage manager sealed in the floor (it announces the chamber room) is a
 * hazard (threat 0). Secret: the bell-keeper's niche at the cloister's east end (an urn).
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Bay L1: cols 62–77, rows 13–20; its middle nest at (69, 20) locks it; gates at cols 61 and 78 (rows 16–20). */
const BAY_L1: ArenaDef = {
  id: 'bay-l1',
  rect: { x: 62, y: 13, w: 16, h: 8 },
  trigger: 'seal',
  sealAt: { x: 69, y: 20 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 63, y: 20 },
      { enemy: 'mob', role: 'flitter', x: 65, y: 15, delay: 30 },
    ],
    [{ enemy: 'mob', role: 'ranged', x: 63, y: 20 }],
  ],
};

/** Bay L2: cols 24–39, rows 13–20; its middle nest at (31, 20) locks it; gates at cols 23 and 40 (rows 16–20). */
const BAY_L2: ArenaDef = {
  id: 'bay-l2',
  rect: { x: 24, y: 13, w: 16, h: 8 },
  trigger: 'seal',
  sealAt: { x: 31, y: 20 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 25, y: 20 },
      { enemy: 'mob', role: 'crawler', x: 36, y: 20, delay: 40 },
    ],
    [{ enemy: 'mob', role: 'warden', x: 25, y: 20 }],
  ],
};

/** The colonnade's and the bays' rune pillars (painted by the chamber room) and the stage manager. */
const PROPS: readonly EntityPlacement[] = [
  { id: 'rune-pillar', x: 10, y: 9 },
  { id: 'rune-pillar', x: 29, y: 9 },
  { id: 'rune-pillar', x: 36, y: 9, props: { broken: 44 } },
  { id: 'rune-pillar', x: 43, y: 9 },
  { id: 'rune-pillar', x: 57, y: 9 },
  { id: 'rune-pillar', x: 63, y: 9, props: { broken: 52 } },
  { id: 'rune-pillar', x: 69, y: 9 },
  { id: 'rune-pillar', x: 81, y: 9 },
  { id: 'rune-pillar', x: 24, y: 20 },
  { id: 'rune-pillar', x: 39, y: 20 },
  { id: 'rune-pillar', x: 62, y: 20 },
  { id: 'rune-pillar', x: 77, y: 20 },
  { id: 'court-stage', x: 50, y: 24 },
];

const LEVEL: LevelDef = {
  id: '9S',
  name: 'The Ink Rookery',
  shape: 'loop',
  biome: 'court-chamber-s',
  grid: [
    '#############::::::##############::::::::###################:::::::###########################', //  0
    '#############::::::##############::::::::###################:::::::###########################', //  1
    '#############::::::##############::::::::###################:::::::#################.........#', //  2
    '#........::::::::::::######::::::::::::::::::##########::::::::::::::::#####:::::::..........#', //  3
    '#........::::::::::::::..::::::::::::::::::::::######::::::::::::::::::::..::::::::..........#', //  4
    '#.....S..::::::::::::::..::::::::::::::::::::::::..::::::::::::::::::::::..::::::::..........#', //  5
    '#........::::::::::::::..:f::::::::::::::::::::::..:::::::::f::::::::::::..::::::::..........#', //  6
    '#............................................................................................#', //  7
    '#............................................................................................#', //  8
    '#...........l.....N...............N.....l...r.......N...........l.....N.......k.......l...l..#', //  9
    '###H##################################################################################...H####', // 10
    '###H##################################################################################...H####', // 11
    '###H##################################################################################...H####', // 12
    '#..H...................#................#....................#................#..........H####', // 13
    '#..H...................#..::........::..#....................#..::........::..#..........H####', // 14
    '#..H...................#.::::......::::.#....................#.::::......::::.#..........H####', // 15
    '#..H...................!.::::......::::.!....................!.::::......::::.!..........H####', // 16
    '#..H...................!.::::======::::.!....................!.::::======::::.!..........H%..#', // 17
    '#..H...................!.::::......::::.!....................!.::::......::::.!..........H%..#', // 18
    '#..H...................!................!....................!................!..........H%..#', // 19
    '#..H.l..E....N.........!....l..N...l....!.....x....N.....t...!....l..N...l....!.l..N.....H%lu#', // 20
    '#################---##########################################################################', // 21
    '#################~~~##########################################################################', // 22
    '##############################################################################################', // 23
    '##################################################.###########################################', // 24
    '##############################################################################################', // 25
  ],
  legend: {
    N: 'nest',
    f: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'ranged' } },
    k: { id: 'mob', props: { role: 'warden', facing: -1 } },
    x: { id: 'mob', props: { role: 'brute', facing: 1 } },
    t: { id: 'mob', props: { role: 'sentinel', facing: 1 } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  arenas: [BAY_L1, BAY_L2],
  notes:
    'Shape: loop, out along the high cloud road (a roofed sky colonnade in the trial look, the user 2026-12-10) and back ' +
    'through the rookery\'s cloister beneath it (its bays windowed on the sky, a rune slab each). Landmark: the ' +
    'rookery tower at the far end, where the high road drops into the cloister. Signature feature: the ink pods, nine ' +
    'nests hatching fallen cherubs along both roads; the middle nest of each cloister bay slams its gates for two ' +
    'waves. Route: S → the high road east (four nests) → the tower drop → the cloister west (five nests; bays L1 and ' +
    'L2 lock) → the index gate under the watchtower, beside the start. Secret: % at the cloister\'s east end (the ' +
    'bell-keeper\'s niche: an urn). Target 70–100 s.',
};

export default LEVEL;
