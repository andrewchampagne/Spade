/**
 * 8♣ "The Geode Maw": one great geode cracked open in a ruined rune hall of the Skylantern Vault, and the creatures pour
 * out of its crystal. Cut 2026-12-05 to the user's asks (a chamber where monsters keep spawning, like a miniboss room
 * with more enemies, sometimes the Revenant; ladders, not ropes; combat first), then re-cut 2026-12-10 as a CHAMBER in
 * the Jacks' trial look (the user: "i really like the trial chambers and the art style and level making (and the
 * platforms). can you incorporate those type of levels in the higher numbers (8-10) so that they arent as open like
 * that, but they use a lot of those themes"; `../../court/chamberSpec.ts`). Shape: hollow, the open one of the large
 * trials (7♣ is the tall one, 9♣ the flat one). Grid 78×26 (large bucket), 1117 air.
 *
 * The rank-8 setup is played as one long Siege inside a single lock: stepping through the west gate shuts both gates,
 * and the creatures keep coming in four waves, each a trickle (a spawn every ≈ 1–3 s, a summoning circle glowing under
 * every point first) that starts as soon as the last one falls; the gates open after wave 4. Sometimes (35% of runs,
 * rolled from the run seed) the Lantern Revenant steps out of the geode in the last wave.
 *
 * The hall (52×18 inside, walled and roofed, its back open to the Vault's sky and its dome broken):
 * - The floor runs flat wall to wall, carved rune stone: the fight's ground. Two plinths (2 high, hop them) are the
 *   Hulk's stun posts; the open floor between them is where the big ones step out.
 * - The trial's floating rune slabs in four tiers, 4 up then 3 per tier, rising to a single slab under the dome: three
 *   at tier 1 (the long centre bridge between two side floats), two at tier 2, two at tier 3, one at the top. Every
 *   rise is one jump; no ladders, no ropes.
 * - The 8 seals climb the slabs (one on every slab but the bridge, one on the floor under it): breaking them is the
 *   movement of the fight. Rune pillars stand on the floor; stalactites hang from the roof ribs.
 * - The antechamber (S) is outside the lock; the exit hall and the index gate wait behind the east gate.
 * Secret: the cracked '%' wall at the antechamber's west end, an urn in the nook behind it.
 *
 * Threat (§6.1, budget 22, rolled): wave 1 5.5–6 · wave 2 5–6 · wave 3 6.5 · wave 4 3, + the Revenant (8, chance
 * 0.35): 20–21.5 without him, 28–29.5 with him; mean ≈ 23.5. 15 of 16 enemies are mob slots; the Revenant is the set
 * piece (an Elite at rank 8: the user's ask, `allowRoles`). The 2 stalactites are hazards (threat 0); so is the stage
 * manager sealed in the floor (it announces the chamber room).
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** The hall's lock: cols 13–64, rows 5–22; gates at col 12 and col 65 (rows 19–22). */
const MAW: ArenaDef = {
  id: 'maw',
  rect: { x: 13, y: 5, w: 52, h: 18 },
  trigger: 'enter',
  waves: [
    // Wave 1, the cracks open: crawlers on the floor and the slabs, a Wisp in the open air under the dome.
    [
      { enemy: 'mob', role: 'crawler', x: 16, y: 22 },
      { enemy: 'mob', role: 'crawler', x: 61, y: 22, delay: 60 },
      { enemy: 'mob', role: 'flitter', x: 38, y: 7, delay: 150 },
      { enemy: 'mob', role: 'crawler|flitter', x: 26, y: 15, delay: 260 },
      { enemy: 'mob', role: 'crawler', x: 51, y: 15, delay: 360 },
    ],
    // Wave 2, the high ground: the Monk on the east float, then the floor and the top slab fill in behind it.
    [
      { enemy: 'mob', role: 'ranged', x: 59, y: 18 },
      { enemy: 'mob', role: 'crawler|flitter', x: 33, y: 22, delay: 90 },
      { enemy: 'mob', role: 'crawler|flitter', x: 44, y: 22, delay: 200 },
      { enemy: 'mob', role: 'crawler', x: 39, y: 9, delay: 320 },
    ],
    // Wave 3, the Hulk between the plinths (bait its charge into one), escorts a beat later.
    [
      { enemy: 'mob', role: 'brute', x: 40, y: 22 },
      { enemy: 'mob', role: 'crawler', x: 15, y: 22, delay: 150 },
      { enemy: 'mob', role: 'flitter', x: 52, y: 9, delay: 280 },
    ],
    // Wave 4, the last surge; sometimes the Revenant steps out of the geode behind it.
    [
      { enemy: 'mob', role: 'crawler', x: 21, y: 22 },
      { enemy: 'mob', role: 'crawler', x: 56, y: 22, delay: 40 },
      { enemy: 'lantern-revenant', x: 40, y: 22, chance: 0.35, delay: 120 },
      { enemy: 'mob', role: 'crawler', x: 41, y: 18, delay: 200 },
    ],
  ],
};

/** The chamber's rune pillars (painted by the chamber room) and the prop clusters, by id (drawn once Request #10 lands). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'rune-pillar', x: 15, y: 22 },
  { id: 'rune-pillar', x: 31, y: 22, props: { broken: 30 } },
  { id: 'rune-pillar', x: 46, y: 22, props: { broken: 18 } },
  { id: 'rune-pillar', x: 62, y: 22 },
  { id: 'crystal-geode', x: 24, y: 22 },
  { id: 'crystal-geode', x: 53, y: 22 },
  { id: 'candle-shrine', x: 9, y: 22 },
  { id: 'pilgrim-waystone', x: 3, y: 22 },
  { id: 'oil-barrel', x: 68, y: 22 },
  { id: 'court-stage', x: 40, y: 24 },
];

const LEVEL: LevelDef = {
  id: '8C',
  name: 'The Geode Maw',
  shape: 'hollow',
  biome: 'court-chamber-c',
  grid: [
    '###################################::::::::###################################', //  0
    '#################################::::::::::::#################################', //  1
    '###############################::::::::::::::::###############################', //  2
    '#############################::::::::::::::::::::#############################', //  3
    '###########################::::::::::::::::::::::::###########################', //  4
    '################::::::::###::::::::::::::::::::::::###::::::::################', //  5
    '#############.l::::::::::t::::::::::::::::::::::::::t::::::::::l.#############', //  6
    '#############..::::::::::::::::::::::::::::::::::::::::::::::::..#############', //  7
    '#############..::::::::::::::::::::::::::::::::::::::::::::::::..#############', //  8
    '#############..::::..:::::::::::::::::P::::::::::::::::::..::::..#############', //  9
    '#############..::::..:::::::::::::::======:::::::::::::::..::::..#############', // 10
    '#############..::::..::::::::::::::::::::::::::::::::::::..::::..#############', // 11
    '#############..::::..:::::::::::P::::::::::::P:::::::::::..::::..#############', // 12
    '#############....::..:::::::::======::::::======:::::::::..:::...#############', // 13
    '#############........::..::::::::::::::::::::::::::::::::........#############', // 14
    '#############............P::::::::::::::::::::::::::P............#############', // 15
    '#############..........======::::::::::::::::....======..........#############', // 16
    '###...l...###...................:::::::::::::....................###..l...l.##', // 17
    '###.......###.....P..................::::.................P......###........##', // 18
    '###.........!...======............==========............======...!..........##', // 19
    '..%.........!....................................................!..........##', // 20
    '..%.........!...............##..................##...............!..........##', // 21
    'u.%..S......!...............##......P...........##...............!......E...##', // 22
    '##############################################################################', // 23
    '########################################.#####################################', // 24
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
    'Shape: hollow (the open one). Landmark: the Geode Maw, a ruined rune hall of the Skylantern Vault, walled and roofed, ' +
    'its back open to the Vault\'s sky and its dome broken, the creatures pouring out of the crystal. Signature feature: ' +
    'the whole level is one lock (the user: a chamber where monsters keep spawning, like a miniboss room with more ' +
    'enemies): step through the west gate and both gates shut; four waves trickle in on summoning circles; the Hulk in ' +
    'wave 3 between the plinths (its stun posts); sometimes (35%) the Lantern Revenant in wave 4. The trial look (the ' +
    'user, 2026-12-10): carved rune stone, floating rune slabs in four tiers (4 up, then 3 per tier, one jump each, no ' +
    'ladders), rune pillars. The 8 seals climb the slabs, so breaking them is the movement of the fight. Route: S in the ' +
    'antechamber → the hall, any order → the east gate opens after wave 4 → the index gate in the exit hall. Secret: % ' +
    "wall at the antechamber's west end (an urn). Target 60–90 s.",
};

export default LEVEL;
