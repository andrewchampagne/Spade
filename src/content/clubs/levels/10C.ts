/**
 * 10♣ "The Lantern Cathedral" (P3-CL-T19; theme table row 10). Shape: hollow, the cathedral nave: one great chamber
 * (27 wide, 36 tall, a pointed vault broken open to the sky), ledges and alcoves round it, with the west tower (the
 * bell loft over the gallery over the aisle) and the apse off it. Grid 90×44 (large bucket), ≈ 1665 air. The rank-10
 * setup (DESIGN_BIBLE §6.1, The Crucible): 3 arena locks, each on its seal, the last against the suit's Elite, the
 * Lantern Revenant, who waits under the great chandelier; the other 7 seals lie between. The signature feature is the
 * lantern as each arena's clock: every lock's room is lit only by its own lanterns (the aisle's two, the gallery's
 * two, the great chandelier's four hung low on its chain from the apse dome, two on the dome and two altar lanterns
 * on its floor), so the light marks the fight; the Revenant's Lights Out snuffs the room for 4 s.
 * Today `lightsOut` drops actor lights and shrinks Nil's pool but leaves lantern pools lit (Request #9): the
 * chandelier stays lit and the fight reads by its ember eye either way (the lunge tell is a glint + cue, not a light).
 *
 * Beats (the suggested order; the nave lets the player pick):
 * 1. The bell loft: 'S' under the broken tower roof; seal 1 at its mouth; out onto the clerestory walkway (a
 *    one-way hung across the nave): the whole nave below, two crystal teeth in the vault over its ends (they drop as
 *    Nil passes: keep moving), a sentinel slot at the east end beaming west along it (jump it, or drop through);
 *    seal 2 under the sky window.
 * 2. Down into the nave: chains hang from the walkway in each bay and carry the rood loft (seal 7); the west bay's
 *    steps (wall one-ways and the pier's ledges) pass seal 3 by the cracked wall (lit by a lantern) to the floor.
 * 3. The west aisle (arena 1): seal 5 locks it (the gate in its arch); 2 waves (2 crawler slots; a ranged slot on
 *    the shelf and a crawler|flitter slot).
 * 4. Back up the west bay to the gallery ledge: the gallery (arena 2): seal 4 locks it; a flitter and a crawler, then
 *    a brute slot (the Quartz Hulk): the gallery's end wall and the shut gate are its stun posts, the balcony shelf
 *    (4 up) a dodge.
 * 5. Up the west chain to the walkway, or across the capitals: the east bay (a crawler|flitter slot on the east
 *    ledge, seal 8 in the side chapel, seal 9 on the east step), the nave floor (seal 6, a crawler slot, pews).
 * 6. The chancel arch: two crystal teeth round its lantern (they drop as Nil runs in), the gate, the apse: seal 10 on
 *    the altar under the chandelier locks it: two crawler|flitter slots, then the Lantern Revenant (a 16-wide flat
 *    floor, no pits; the gate stays in view). The index gate stands in the chancel arch under its lantern, just
 *    outside the altar's lock, lit once the last seal breaks: when seal 10 is the last, the lock holds Nil in the apse
 *    until the Revenant falls (P3-CL-T22b; Request #15 is the framework fix).
 * Secret: the cracked '%' wall in the west bay (by seal 3) opens the reliquary between the gallery and the aisle: an
 *    urn, spores.
 *
 * Threat (§6.1, budget 28, rolled): nave slots sentinel 2.5, flitter 1.5, crawler 1, crawler|flitter 1–1.5; aisle
 * 2 + 3–3.5; gallery 2.5 + 4; apse 2–3 + the Revenant 8: 27.5–29.5 per roll. 13 of 14 enemies are mob slots; the
 * Revenant is the set piece. The 4 stalactites are hazards (threat 0, outside the mob share).
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Arena 1, the west aisle (cols 4–20, rows 32–39; gate col 21, rows 36–39). Seal 5 at (12, 39) locks it. */
const AISLE: ArenaDef = {
  id: 'aisle',
  rect: { x: 4, y: 32, w: 17, h: 8 },
  trigger: 'seal',
  sealAt: { x: 12, y: 39 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 6, y: 39 },
      { enemy: 'mob', role: 'crawler', x: 18, y: 39, delay: 20 },
    ],
    [
      { enemy: 'mob', role: 'ranged', x: 5, y: 35 },
      { enemy: 'mob', role: 'crawler|flitter', x: 16, y: 35, delay: 40 },
    ],
  ],
};

/** Arena 2, the gallery (cols 4–19, rows 15–21; gate col 20, rows 18–21). Seal 4 at (12, 21) locks it. */
const GALLERY: ArenaDef = {
  id: 'gallery',
  rect: { x: 4, y: 15, w: 16, h: 7 },
  trigger: 'seal',
  sealAt: { x: 12, y: 21 },
  waves: [
    [
      { enemy: 'mob', role: 'flitter', x: 8, y: 17 },
      { enemy: 'mob', role: 'crawler', x: 17, y: 21, delay: 20 },
    ],
    // The Hulk: the gallery's end wall and the shut gate are its stun posts; the balcony shelf is the dodge.
    [{ enemy: 'mob', role: 'brute', x: 6, y: 21 }],
  ],
};

/** Arena 3, the altar (the apse: cols 69–84, rows 24–39; gate col 68, rows 34–39). Seal 10 at (77, 39) locks it. */
const ALTAR: ArenaDef = {
  id: 'altar',
  rect: { x: 69, y: 24, w: 16, h: 16 },
  trigger: 'seal',
  sealAt: { x: 77, y: 39 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler|flitter', x: 72, y: 39 },
      { enemy: 'mob', role: 'crawler|flitter', x: 82, y: 32, delay: 30 },
    ],
    // The Elite under the chandelier.
    [{ enemy: 'lantern-revenant', x: 80, y: 39, delay: 30 }],
  ],
};

/** Prop clusters, by id (drawn once Request #10 lands): pews in the nave, shrines at the altar and the chapel. */
const PROPS: readonly EntityPlacement[] = [
  { id: 'chapel-pew', x: 41, y: 39 },
  { id: 'chapel-pew', x: 48, y: 39 },
  { id: 'chapel-pew', x: 33, y: 39 },
  { id: 'chapel-pew', x: 55, y: 39 },
  { id: 'candle-shrine', x: 74, y: 39 },
  { id: 'candle-shrine', x: 80, y: 39 },
  { id: 'candle-shrine', x: 60, y: 21 },
  { id: 'lantern-chain', x: 37, y: 12 },
  { id: 'lantern-chain', x: 51, y: 12 },
  { id: 'glowcap-cluster', x: 24, y: 10 },
  { id: 'oil-barrel', x: 18, y: 21 },
  { id: 'crystal-geode', x: 19, y: 39 },
  { id: 'spore-drift', x: 19, y: 28 },
];

const LEVEL: LevelDef = {
  id: '10C',
  name: 'The Lantern Cathedral',
  shape: 'hollow',
  grid: [
    '##########################################################################################', //  0
    '##########################################################################################', //  1
    '##########################################################################################', //  2
    '#################:::::#####################:::############################################', //  3 the broken tower roof over the bell loft (sky window) | the broken vault over the nave (sky window)
    '#################:::::#####################:::############################################', //  4
    '#################:::::#####################:::############################################', //  5
    '#################:::::##################.........#########################################', //  6 the nave's pointed vault
    '###############.......l.....########.t.............t.#####################################', //  7 the bell loft, its lantern | crystal teeth (stalactites) in the vault over the walkway ends
    '###############.S.................l...................l.##################################', //  8 'S' the drop-in | vault lanterns over each end of the walkway
    '###############...........................................################################', //  9
    '###############...........P.................P...........n.################################', // 10 seal 1 at the loft's mouth | seal 2 on the walkway under the sky window | a sentinel slot beaming west along it
    '###############################===========================################################', // 11 the clerestory walkway (one-way, hung across the nave)
    '###############################..|......|...l...|......|..################################', // 12 chains under the walkway: west bay, the rood loft's two, east bay | a lantern hung over the rood loft
    '###############################..|......|.......|......|..################################', // 13
    '###############################..|......|.......|......|..################################', // 14
    '####....l.......l...###########..|......|.......|......|..################################', // 15 the gallery (arena 2): its two lanterns
    '####................###########..|......|.......|......|..##################||############', // 16 the chandelier's chain (out of reach)
    '####................###########..|......|....P..|......|..##################||############', // 17 seal 7 on the rood loft
    '####====............!....l.......|......=========......|..##################||############', // 18 the gallery's balcony shelf | gallery gate (!), a lantern in its arch | the rood loft (one-way, on its chains)
    '####................!............|.....................|...l.###############||############', // 19 the side chapel and its lantern
    '####................!............|.....................|.....###############||############', // 20
    '####........P.......!............|...................r.|...P.##############.||.###########', // 21 seal 4 (locks the gallery) | a crawler|flitter slot on the east ledge | seal 8 in the side chapel
    '###############################=====.................=====###############.l.||.l.#########', // 22 the gallery ledge (west) and the east ledge (one-ways grown from the walls) | the chandelier: lanterns hung from the dome's steps
    '###############################.............f.............#############.....||.....#######', // 23 a flitter slot in the nave's open air | the chandelier's outer lanterns
    '###############################...........................###########.......||.......#####', // 24
    '###############################.....l...............l.....###########.......||.......#####', // 25 lanterns on the pier capitals | (T21) the chandelier chain runs on down
    '#############..........########.l..======.......======....#############.....||.....#######', // 26 the reliquary (secret) | a lantern by the cracked wall | the pier capitals (one-ways) | the apse corbels
    '#############................%%......##...........##......#############.....||.....#######', // 27 the cracked wall (%) | the piers (the lower arcade)
    '#############...u............%%.P....##...........##....P.############......||......######', // 28 the reliquary's urn | seal 3 by the cracked wall | seal 9 on the east step
    '###############################===...##==.......==##...===###########.......||.......#####', // 29 wall steps (one-ways)
    '###############################......##...........##......###########....========....#####', // 30 | the great chandelier's crown (one-way, 9 up: out of reach)
    '###############################....l.##...........##.l....###########....l.l..l.l....#####', // 31 lanterns on the piers' mid ledges | its four lanterns hung low over the altar
    '####...l........l....##########...===##===.....===##===...###########................#####', // 32 the west aisle (arena 1): its two lanterns | the piers' mid ledges
    '####.................##########......##...........##......###########................#####', // 33
    '####.................##########......##...........##.........t.l..t.!................#####', // 34 the chancel arch: two crystal teeth round its lantern | the apse gate (!)
    '####.................##########......##...........##................!................#####', // 35
    '####====.............!...l........===##==.......==##===.............!................#####', // 36 the aisle shelf | aisle gate (!), a lantern in its arch | pier steps
    '####.................!...............##...........##................!................#####', // 37
    '####.................!...............##...........##................!................#####', // 38
    '####........P.l......!...............##.l...P.c..l##...........E....!..l.....P.l.....#####', // 39 seal 5 (locks the aisle) | seal 6 on the nave floor between lanterns, a crawler slot | 'E' the index gate in the chancel arch under its lantern, outside the altar's lock (T22b: the Revenant can't be skipped) | seal 10 on the altar between its two lanterns (locks the apse) | (T21) a lantern by seal 5
    '##########################################################################################', // 40
    '##########################################################################################', // 41
    '##########################################################################################', // 42
    '##########################################################################################', // 43
  ],
  legend: {
    l: 'lantern',
    t: { id: 'stalactite', props: { ceiling: true } },
    n: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    f: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    c: { id: 'mob', props: { role: 'crawler', patrol: 3 } },
    u: 'urn',
  },
  entities: [...PROPS],
  arenas: [AISLE, GALLERY, ALTAR],
  notes:
    'Shape: hollow. Landmark: the cathedral nave, one great chamber under a broken pointed vault, ledges and alcoves ' +
    'round it, the great chandelier of lanterns over the altar in the apse where the Lantern Revenant waits. ' +
    "Signature feature: lanterns as the arenas' clock: each lock's room is lit only by its own lanterns, and the " +
    "Revenant's Lights Out snuffs the room for 4 s (lantern pools stay lit until Request #9). The Crucible: arena 1 " +
    'the west aisle (seal 5), arena 2 the gallery (seal 4; a Hulk wave, the end wall its stun post), arena 3 the ' +
    'altar (seal 10; the Revenant in the last wave). Route: S in the bell loft → seal 1 → the clerestory walkway ' +
    '(seal 2; crystal teeth, a sentinel beam) → down the west bay (seal 3) → the aisle → back up to the gallery → ' +
    'the rood loft (seal 7) by its chains → the east bay (seals 8, 9) → the nave floor (seal 6) → the chancel arch ' +
    '(crystal teeth) → the altar → back out to the index gate in the arch. Secret: % wall by seal 3 (the reliquary, an urn). ' +
    'Target 90–120 s.',
};

export default LEVEL;
