/**
 * 9♣ "Hatchling Mere" (P3-CL-T18; theme table row 9). Shape: islands, a black mere under a domed cave, the drowned
 * shrine's roof rising from its middle under a sky window. Grid 84×40 (large bucket), ≈ 1360 air. The rank-9 setup
 * (DESIGN_BIBLE §6.1, The Nest): all 9 seals are Glowmite nests (§6.2: within 10 tiles and under 2 live hatchlings
 * they hatch a half-HP Glowmite every 4 s after a 0.6 s wobble; 3 hits break one). The signature feature (§12.2) is
 * the glowbloom relay: the islands are joined only by light, each bloom on the lip Nil leaves from, lit 6 s. Level
 * crossings are 7-tile light-bridges over the water (a flat 7 can't be jumped); climbs are stalks of light (one
 * `+` group each: a stem of one-way cells with 3-wide leaves every 3 rows, so the whole stalk lights from the bloom
 * at its foot; each stem cell is a 3-row hop, a stalk climbs in ≈ 1.1 s). A miss dunks Nil in the mere (a heart,
 * back on the bank). Lanterns stand by every bloom and on the banks (this stream's motif).
 *
 * Beats (west to east; nests are the route):
 * 1. The pilgrims' landing: 'S' drops in on the back bank (a waystone); the front bank below: nest 1, a warden slot
 *    facing the drop (its shove meets the bank's wall; jump it and strike its back), lantern, bloom 1.
 * 2. B1 to I1 (a flitter slot overhead): a crawler-or-flitter slot on the west lip, nest 3 on the knoll, nest 2 on
 *    the east lip by bloom 2. Fair: nests sit back from the lips; the knoll gives room to fight.
 * 3. Stalk L2 up the channel to I2, the spire (9 rows up; a flitter slot over it): nest 4, the Candlewarden (a fixed
 *    set piece, its back to the stalk: strike it from behind), lantern, bloom 3.
 * 4. B3 to the shrine's west eave (a flitter slot overhead), or drop from I2 to the west porch (nest 5, bloom A) and
 *    climb stalk A to the eave. The ridge under the sky window: nests 6 and 7, a ranged slot (the shrine's Monk).
 * 5. The east eave's bloom 4: B4 to the east shore (a flitter slot overhead), or drop to the east porch (nest 8,
 *    bloom B) and climb stalk B. Either way both porches must be visited (their nests).
 * 6. The east shore's cave: nest 9 on the altar stone, a crawler slot and the brute slot by the gate (a
 *    Quartz Hulk charges west into the altar stone: its stun post), a ranged slot on the gate's lintel, a lantern
 *    hung under it; the index gate (9 over ♣).
 * Secret: a cracked '%' wall in the shrine's west face, from the west porch, opens the drowned sanctum (an urn).
 *
 * Threat (§6.1, budget 25, rolled): Candlewarden 3; slots: warden 3, brute 4, 2 ranged 4, 5 flitters 7.5, a
 * crawler 1, a crawler|flitter 1–1.5: 23.5–24 per roll, mean ≈ 23.75. 12 of 13 enemies are mob slots; nests are
 * seals and hatchlings are minions (no threat). Props by id (drawn once Request #10 lands).
 */
import type { LevelDef } from '../../../schema/index.ts';

const LEVEL: LevelDef = {
  id: '9C',
  name: 'Hatchling Mere',
  shape: 'islands',
  grid: [
    '########################################################:::::#######################', //  0 rock; the sky window opens through the dome
    '########################################################:::::#######################', //  1
    '########################################################:::::#######################', //  2
    '###################################################....:::::::######################', //  3 the dome over the mere, its apex over the shrine
    '#################################################......:::::::...###################', //  4
    '##########################################...####......:::::::.....#################', //  5 a hanging rock over B3
    '########################################.....####......:::::::.....#################', //  6
    '########################################......##.......:::::::.....#################', //  7
    '##################################.#####...........................#################', //  8 the sky window's light falls on the ridge
    '################################....###...................w........####.############', //  9 a flitter slot over the ridge | a hanging rock over B4
    '##############################......................................##..............', // 10 the east shore's cave
    '############################........................................................', // 11
    '###########################.........................................................', // 12
    '###########################....................w....................w............m..', // 13 a flitter slot over B3 | a flitter slot over B4 | a ranged slot on the gate's lintel
    '###########################............................N..m..N................######', // 14 the shrine's ridge: nest 6, a ranged slot, nest 7 | the lintel
    '###########################......w.....................#######.............N..l.....', // 15 a flitter slot over L2 | the ridge | nest 9 on the altar stone | a lantern hung under the lintel
    '#####################.#####............................#######.............##.......', // 16 a hanging rock over the knoll | the slopes | the altar stone
    '.....########..........###............................#########............##.......', // 17 the back bank's cave | the shrine's slopes
    '..S..########........................N...W.lg.........#########lg..........##c.B.E..', // 18 'S' the drop-in | nest 4, the Candlewarden (back to the stalk), lantern, bloom 3 | the eaves, lantern, bloom 4 | a crawler slot, the brute slot, 'E' the index gate
    '.....########......................##########+++++++#############+++++++############', // 19 the back bank | I2 | B3 (7 over the water) | the roof | B4 | the east shore's floor
    '...................................##########.......#############.......############', // 20
    '...................................##########....+++.###########.....+++############', // 21 stalk A's top leaf, under the west eave | stalk B's top leaf
    '................w...............+++.########.....+...###..#..###.....+..############', // 22 a flitter slot over B1 | L2's top leaf | the shrine's windows
    '#####............................+..########.....+...###..#..###.....+..############', // 23
    '#####...................N........+...######......+++.###########.....+++############', // 24 nest 3 on the knoll | stalk A's leaf | stalk B's leaf
    '#####.................#####.....+++..######......+...###########.....+..############', // 25 the knoll | L2's leaf
    '#####.................#####......+...######......+...#........##.....+..############', // 26 the drowned sanctum (secret)
    '#####.N...klg........r#####.N.lg.+....####.......+++.#........##.....+++############', // 27 the front bank: nest 1, a warden slot (faces the drop; 5 tiles off the wall so it can't pin Nil as he lands, T22b), lantern, bloom 1 | a crawler-or-flitter slot | nest 2, lantern, bloom 2 | stalk A's leaf | stalk B's leaf
    '#############+++++++############......####.......+...%........##.....+..############', // 28 B1 (7 over the water) | I1 | the cracked wall
    '#############.......############......####.....Ng+l..%......u.##.N.lg+..############', // 29 the west porch: nest 5, bloom A, lantern | the sanctum's urn | the east porch: nest 8, lantern, bloom B
    '#############.......############......####.....######################...############', // 30 the porches' floor
    '#############.......l#########l.......####.....######################...############', // 31 lanterns hung under I1's lips
    '#############.........#######.........####.....######################...############', // 32
    '#############.........#######.........####......####################....############', // 33
    '#############.........#######.........####......####################....############', // 34
    '#############~~~~~~~~~#######~~~~~~~~~####~~~~~~####################~~~~############', // 35 the black mere
    '####################################################################################', // 36 the mere's bed
    '####################################################################################', // 37
    '####################################################################################', // 38
    '####################################################################################', // 39
  ],
  legend: {
    N: 'nest',
    g: 'glowbloom',
    l: 'lantern',
    u: 'urn',
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    c: { id: 'mob', props: { role: 'crawler' } },
    w: { id: 'mob', props: { role: 'flitter' } },
    m: { id: 'mob', props: { role: 'ranged' } },
    k: { id: 'mob', props: { role: 'warden', facing: -1, patrol: 1 } },
    B: { id: 'mob', props: { role: 'brute', facing: -1 } },
    W: { id: 'candlewarden', props: { facing: 1, patrol: 2 } },
  },
  // Props (drawn once Request #10 lands).
  entities: [
    { id: 'pilgrim-waystone', x: 1, y: 22 },
    { id: 'glowcap-cluster', x: 26, y: 24 },
    { id: 'spore-drift', x: 17, y: 33 },
    { id: 'spore-drift', x: 44, y: 31 },
    { id: 'crystal-geode', x: 51, y: 29 },
    { id: 'chapel-pew', x: 55, y: 29 },
    { id: 'candle-shrine', x: 57, y: 29 },
    { id: 'chapel-pew', x: 58, y: 29 },
    { id: 'lantern-chain', x: 46, y: 8 },
    { id: 'lantern-chain', x: 68, y: 11 },
    { id: 'lantern-chain', x: 24, y: 18 },
    { id: 'oil-barrel', x: 83, y: 18 },
  ],
  notes:
    'Shape: islands. Landmark: the drowned shrine\'s roof rising from the middle of a black mere under a dome, a sky ' +
    'window over its ridge. Signature feature: the glowbloom relay: the islands are joined only by light, each bloom ' +
    'on the lip Nil leaves from (lit 6 s): 7-tile light-bridges over the water and stalks of light up the channels; ' +
    'a miss dunks Nil (a heart, back on the bank). The Nest: all 9 seals are Glowmite nests, set back from the lips. ' +
    'Route: S (back bank) → front bank (nest 1, warden slot, bloom 1) → B1 → I1 (nests 2, 3) → stalk L2 → I2 (nest ' +
    '4, Candlewarden) → B3 → the shrine\'s eave and ridge (nests 6, 7, the Monk) → B4 → the east shore; the porches ' +
    'under B3 and B4 (nests 5, 8) are reached by dropping and left by stalks A and B → the east shore\'s cave (nest 9 ' +
    'on the altar stone, the Hulk\'s stun post) → the index gate. Lanterns by every bloom and on the banks. Secret: % ' +
    'wall in the shrine\'s west face from the west porch (the drowned sanctum, an urn). Target 70–100 s.',
};

export default LEVEL;
