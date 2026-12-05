/**
 * 5♣ "The Dripping Cloister" (P3-CL-T14; theme table row 5). Shape: loop, a ring round the crystal font: east along
 * the upper cloister, down the far stair, back west along the lower cloister under the stalactite rows, and up the
 * west shaft to the index gate, which stands beside the drop-in. Grid 56×28 (medium bucket), ≈ 795 air. The rank-5
 * setup (DESIGN_BIBLE §6.1, Trapwork): a gauntlet of the biome's traps. New role: the Prism Sentinel (sentinel).
 *
 * Beats (clockwise):
 * 1. The drop-in: 'S' under a sky window in the cloister roof; the gate (5 over ♣) stands six tiles west, dark and
 *    locked: the goal is set before the ring.
 * 2. The upper cloister: one stalactite under a lantern teaches the rhythm (it shakes as Nil passes, then drops
 *    behind him: keep moving); seal 1 and a flitter slot past it; row B, three stalactites round a lantern with a
 *    crawler slot under them (a fight under a row is the stakes).
 * 3. The beam corridor: the roof drops; Prism Sentinel 1 (fixed, facing west) stands on its plinth past the far
 *    stair's mouth, its line running the corridor's floor. Seal 2 lies in the line: break it in the quiet, or hop up
 *    onto a broken-arch shelf (above the line) while the beam runs. Then drop into the stair, in front of the lens.
 * 4. The far stair: shelf A or the ledge by the cracked wall (the secret), shelf B with seal 3 and a ranged slot
 *    (the Monk's perch, lobbing at the stair), the floor; a column stump climbs back to shelf B.
 * 5. Row A: three stalactites round a lantern over the lower floor, a crawler slot under them (patrol capped well
 *    short of the trench, so a bump never knocks Nil into the spikes).
 * 6. The trench: four tiles of crystal spikes before the font, the landing a step lower; three stalactites over it
 *    under a lantern wake together as Nil runs in under row A (`reach`), shake and fall about when he reaches the
 *    lip, then regrow 4 s later: stop and cross in the gap, or leap at once and pogo off a falling crystal. A spike
 *    fall respawns at the lip.
 * 7. The crystal font: a stepped dais under a sky window, its lantern and seal 4 on top.
 * 8. The west hall: Prism Sentinel 2 (fixed, facing east) guards the west shaft's mouth; its line runs the floor to
 *    the dais. Two chain-hung shelves above the line are the cover; a crawler-or-flitter slot walks the line.
 * 9. The west shaft: root one-ways and rock ledges up (3 at a time), seal 5 on a ledge (a flitter slot above), out
 *    through the cap onto the cloister floor by the gate.
 * Secret: a cracked '%' wall off the ledge in the far stair (3 hits) opens the reliquary under the plinth (an urn).
 *
 * Light (the stalactite rows must read before they fall): every row hangs round a lantern (6-tile pools): the lone
 * one and row B in the upper cloister, row A, and the trench row under the vault's lantern, with the font's lantern
 * and its sky window below.
 *
 * Threat (§6.1, budget 13, rolled): 2 sentinels (5, the set pieces), crawler slots ×2 (2), flitter slots ×2 (3), a
 * ranged slot (2), a crawler|flitter slot (1 or 1.5): 13 or 13.5 per roll, mean ≈ 13.25. 6 of 8 enemies are mob
 * slots; the 10 stalactites are hazards (threat 0, outside the mob share).
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/**
 * The trench row: two crystals over the 4-wide trench and one over the landing (x 27–30, a step down). They wake
 * together as Nil runs in under row A (≈ 6 tiles short of the east lip, x 35), shake 0.5 s and fall about when he
 * reaches the lip: stop and they fall in front of him (the trench is then clear for 4 s); leap at once and they fall
 * on him mid-leap (pogo one, or take the heart and respawn at the lip).
 */
const TRENCH: readonly EntityPlacement[] = [
  { id: 'stalactite', x: 29, y: 14, props: { ceiling: true, reach: 11.5 } },
  { id: 'stalactite', x: 31, y: 14, props: { ceiling: true, reach: 9.5 } },
  { id: 'stalactite', x: 33, y: 14, props: { ceiling: true, reach: 7.5 } },
];

/** Prop clusters, by id (drawn once Request #10 lands). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'chapel-pew', x: 18, y: 8 },
  { id: 'candle-shrine', x: 21, y: 8 },
  { id: 'lantern-chain', x: 46, y: 5 },
  { id: 'oil-barrel', x: 53, y: 12 },
  { id: 'pilgrim-waystone', x: 45, y: 23 },
  { id: 'spore-drift', x: 28, y: 24 },
  { id: 'crystal-geode', x: 23, y: 20 },
  { id: 'glowcap-cluster', x: 3, y: 23 },
];

const LEVEL: LevelDef = {
  id: '5C',
  name: 'The Dripping Cloister',
  shape: 'loop',
  grid: [
    '########################################################', //  0 rock
    '############:::::#######################################', //  1 a sky window broken through the cloister roof over the drop-in
    '############:::::#######################################', //  2
    '##..........:::::.l.t....#.t.tl.t.######################', //  3 lantern | the lone stalactite (it teaches) | an arch stub | row B: three stalactites round a lantern | the corridor roof
    '##..........:::S:........#........######################', //  4 'S' the drop-in under the sky window
    '##...................................#....#...........##', //  5 the arch stubs over the corridor
    '##......................w...........===..===..........##', //  6 a flitter slot past seal 1 | two broken-arch shelves (one-ways) above the beam line
    '##.......................................l............##', //  7 the upper cloister | (T21) a lantern at 41,7
    '##.......E.............P.l..c...........P.........h...##', //  8 'E' the index gate (dark until the ring is run) | seal 1 | a crawler slot under row B | seal 2 in the beam's line | Prism Sentinel 1 on its plinth, facing west | (T21) a lantern at 25,8
    '##=====#####################################......######', //  9 the shaft cap (root one-ways) | the cloister floor | the far stair's mouth | the plinth
    '##.....#####################################......######', // 10
    '##..w..###############::::##################......%...##', // 11 a flitter slot in the west shaft | the font's sky window | the cracked wall (secret)
    '##...#################::::####################....%.u.##', // 12 a rock ledge | shelf A | the reliquary and its urn
    '##.....###############::::##################....########', // 13 the ledge under the secret
    '##.....##############...............l#######......######', // 14 the font vault | a lantern hung over the trench (3 stalactites hang beside it: `entities`)
    '##===..##############................#######..........##', // 15 a root one-way
    '##.....#......|...|...................t.lt.t..........##', // 16 chains hold the cover shelves | row A: stalactites round a lantern
    '##...Pl#......|...|..............................P.lr.##', // 17 seal 5 on the rock ledge | seal 3 and a ranged slot (the Monk perch) on shelf B | (T21) a lantern at 6,17 | (T21) a lantern at 51,17
    '##...###......|...|.............................########', // 18 the ledge | shelf B
    '##............|...|...................................##', // 19 the shaft opens into the west hall
    '##............|...|.....Pl............................##', // 20 seal 4 on the font dais and its lantern (the crystal font)
    '##===........===.===..####.........................#####', // 21 a root one-way | the cover shelves (one-ways, above the beam) | the dais | a broken column stump
    '##...................######........................#####', // 22
    '##.........k....m....######.........l.......q......#####', // 23 Prism Sentinel 2 facing east | a crawler-or-flitter slot in its line | a crawler slot under row A (patrol 3) | (T21) a lantern at 36,23
    '###########################........#####################', // 24 the lower floor | the font kerb, a step down (the landing) | the crystal-spike trench (4 wide)
    '###############################^^^^#####################', // 25 crystal spikes
    '########################################################', // 26
    '########################################################', // 27
  ],
  legend: {
    l: 'lantern',
    t: { id: 'stalactite', props: { ceiling: true } },
    h: { id: 'prism-sentinel', props: { facing: -1 } },
    k: { id: 'prism-sentinel', props: { facing: 1 } },
    c: { id: 'mob', props: { role: 'crawler', patrol: 4 } },
    // Row A's crawler keeps 6+ tiles off the trench lip, so its bump never knocks Nil into the spikes.
    q: { id: 'mob', props: { role: 'crawler', patrol: 3 } },
    w: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'ranged' } },
    m: { id: 'mob', props: { role: 'crawler|flitter' } },
    u: 'urn',
  },
  entities: [...TRENCH, ...PROPS],
  notes:
    'Shape: loop. Landmark: a ruined colonnade ringing the crystal font (a stepped dais under a sky window, its ' +
    'lantern and a seal on top); the index gate stands beside the drop-in, dark until the ring is run. Signature ' +
    'feature: falling stalactites as the gauntlet\'s rhythm: a lone one teaches (keep moving and it drops behind you), ' +
    'rows B and A drop as Nil passes (a crawler under each), and over the crystal-spike trench a row wakes as Nil ' +
    'runs in and falls about when he reaches the lip: wait for it to fall and cross in the 4 s gap, or leap and pogo off a falling crystal. Every row hangs ' +
    'round a lantern. Prism Sentinels on fixed lines: the beam corridor (seal 2 in the line, broken-arch shelves above ' +
    'it) and the west hall (chain-hung shelves). Route: S → lone stalactite → seal 1 → row B → beam corridor, seal 2 → ' +
    'far stair, seal 3 → row A → trench → font, seal 4 → west hall (sentinel 2) → west shaft, seal 5 → the index ' +
    'gate. Secret: % wall off the stair ledge (the reliquary under the plinth, an urn). Target 45–70 s.',
};

export default LEVEL;
