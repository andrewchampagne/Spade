/**
 * 6♣ "The Sump Warrens" (P3-CL-T15; theme table row 6). Shape: warren, the lamplighters' oil cellars: small rooms
 * round a central cistern, joined by half-flooded tunnels. Grid 60×32 (medium bucket), ≈ 950 air. The rank-6 setup
 * (DESIGN_BIBLE §6.1, The Hunt): 3 of the 6 seals ride on fleeing Pip-Bearers (`bearer` mob slots, crawler|flitter:
 * Glowmites and Wisps glow while they run). The signature feature (§12.2) is the black water: sumps split the rooms
 * and tunnels, and root one-ways and glowcaps cross them, so a bearer that flees to the far bank is cornered at the
 * water's edge (a Glowmite) or lost over it (a Wisp) until Nil finds the crossing. Lanterns stand on the banks and by
 * every glowcap (this stream's motif: amber light marks a mechanic or the water's edge).
 *
 * Beats (a ring round the cistern; the order is the player's):
 * 1. The lamplighters' stair: 'S' under a lantern; the stair's seal at its foot.
 * 2. The barrel room: an oil rack on the wall; Pip-Bearer 1 flees east to sump 1 (7 wide): a Glowmite cowers at the
 *    lit edge, a Wisp flies over. The crossing: a root one-way under its strand. A crawler slot on the far step.
 * 3. The oil store: the store's seal; a sentinel slot at the east end (the Mossback) lobs shells west across the floor (keep moving).
 * 4. The east shaft: staggered root steps (3 wide, 4 apart) down past the east room to the low room, and back up.
 * 5. The east room: Pip-Bearer 2 on the far (west) bank of sump 2; the crossing is the glowcap islet between two
 *    lanterns. A Glowmite flees through the door to the cistern's ledge; a Wisp into the vault.
 * 6. The low room (bottom east): a ranged slot and a crawler slot. West, the half-flooded tunnel: sump 3 under a root
 *    one-way (a flitter slot over it), the tunnel's seal, sump 4 (a hop).
 * 7. The overflow room (bottom west): a glowcap in its sump bounces Nil up onto a root catch; or the root steps up
 *    the west side; both reach the side room through the climb's mouth.
 * 8. The side room (mid west): Pip-Bearer 3 flees to the cistern door or back to the west step.
 * 9. The cistern (the landmark): from either door, root steps down over the water to the dais. The Candlewarden (a
 *    fixed set piece) holds the dais before the index gate; its shove sends Nil into the water (a heart): pogo its
 *    helm or strike its back. The great lamp hangs under the vault's pier over the gate, visible from both doors.
 * Secret: a cracked '%' wall in the overflow room's west wall opens the oil cellar (an urn).
 *
 * Threat (§6.1, budget 16, rolled): Candlewarden 3; bearers 3 × 1–1.5; slots: 3 crawlers 3, sentinel 2.5, ranged 2,
 * flitter 1.5: 15–16.5 per roll, mean 15.75. 9 of 10 enemies are mob slots; the Candlewarden is the set piece.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn once Request #10 lands): standing art on the cell's floor, `lantern-chain` hung. */
const PROPS: readonly EntityPlacement[] = [
  { id: 'oil-barrel', x: 3, y: 8 }, // the drop-in cellar: the lamplighters' oil stock
  { id: 'oil-barrel', x: 4, y: 8 },
  { id: 'candle-shrine', x: 7, y: 8 },
  { id: 'glowcap-cluster', x: 36, y: 8 }, // the upper tunnel, east of the first sump
  { id: 'lantern-chain', x: 48, y: 4 }, // the east cellar's roof
  { id: 'lantern-chain', x: 10, y: 14 }, // the cistern hall's roof
  { id: 'oil-barrel', x: 4, y: 17 }, // the cistern hall's west barrel bay
  { id: 'oil-barrel', x: 5, y: 17 },
  { id: 'glowcap-cluster', x: 16, y: 17 },
  { id: 'candle-shrine', x: 39, y: 17 }, // the cistern's east bank
  { id: 'crystal-geode', x: 2, y: 29 }, // the hidden cellar (secret), by the urn
  { id: 'oil-barrel', x: 17, y: 29 }, // the lower tunnel
  { id: 'oil-barrel', x: 18, y: 29 },
  { id: 'spore-drift', x: 30, y: 29 }, // between the lower sumps
  { id: 'candle-shrine', x: 44, y: 29 },
  { id: 'glowcap-cluster', x: 55, y: 29 },
];

const LEVEL: LevelDef = {
  id: '6C',
  name: 'The Sump Warrens',
  shape: 'warren',
  grid: [
    '############################################################', //  0 rock
    '############################################################', //  1
    '############################################################', //  2
    '####.S..l...################################################', //  3 'S' the drop-in (the lamplighters' stair) and its lantern
    '##..........####...###....|....l..####..##...l......########', //  4 hanging rocks over the barrel room and the oil store | the barrel room's lantern | the store's lantern
    '##..........####===.......|.......####..............########', //  5 an oil rack (root one-way, grown from the wall) | the root strand
    '##.......................===..............................##', //  6 the root one-way over sump 1 | the shaft head
    '##..............................c.........................##', //  7 a crawler slot on the far bank
    '##.........P.......b..l........###.........P......n.......##', //  8 the stair's seal | Pip-Bearer (barrel room) | a lantern on the water's edge | the step | the store's seal | a sentinel slot (lobs west)
    '#######################~~~~~~~######################......##', //  9 sump 1 (black water, 7 wide)
    '####################################################===...##', // 10 the shaft's first root step (from the store's floor)
    '##########################################................##', // 11 the east room under the store
    '##########################################................##', // 12
    '####################.......######.......##................##', // 13 the cistern vault and its hanging pier
    '##...l..........####........####........##.............===##', // 14 the side room's lantern | the pier | a root step grown from the shaft's east wall
    '##...........................l............................##', // 15 the cistern's doors (west, east) | the great lamp hung under the pier, over the gate
    '##........................................................##', // 16
    '####........b.............................bl.......l......##', // 17 a step | Pip-Bearer (side room) | Pip-Bearer (east room) on the west bank; lanterns on both banks of sump 2
    '######===##############..............#######~~~*~~~####...##', // 18 the climb's mouth (root one-way) | the cistern well | sump 2 and its glowcap islet | the east room's ledge in the shaft
    '######...##############..............##################...##', // 19
    '######...##############==..........==##################...##', // 20 root steps over the cistern water
    '######...|..|...#######..............##################...##', // 21 root strands from the side room's floor
    '######..===.|...#######...lW...E.l...###############.|.===##', // 22 a root step | lanterns at the dais's edges, the Candlewarden, 'E' the index gate | a root step (shaft)
    '######......|...#######~~~########~~~###############.|....##', // 23 the cistern water either side of the dais
    '######.....===..####################################.|....##', // 24 the glowcap's catch (root one-way)
    '######..........######..|..###################...l...|....##', // 25 the tunnel's vault over sump 3 | the low room's lantern
    '....##===.......####....|.w...################......===...##', // 26 a root step (climb) | a flitter slot over sump 3 | a root step (shaft)
    '....%%..................|.................................##', // 27 the cracked wall (secret)
    '....%%.................====...............................##', // 28 the root one-way over sump 3 (4 wide: the hop up from the east bank under the vault's low ceiling lands, T22b)
    '.u..%%.c.l.....l............l...P.......l......r..c.......##', // 29 urn (the oil cellar) | a crawler slot; lanterns on both banks of the glowcap | a lantern on sump 3's bank | the tunnel's seal | a ranged slot, a crawler slot | (T21) a lantern at 40,29
    '##########~~*~~#######~~~~~~########~~######################', // 30 the glowcap in the overflow room's sump | sump 3 (6 wide: its west cell is bank, so the jump off the one-way lands, T22b) | sump 4 (2 wide: a run-jump clears it under the tunnel's ceiling, T22b)
    '############################################################', // 31
  ],
  legend: {
    l: 'lantern',
    b: { id: 'mob', props: { role: 'crawler|flitter', bearer: true } },
    c: { id: 'mob', props: { role: 'crawler' } },
    n: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    r: { id: 'mob', props: { role: 'ranged' } },
    w: { id: 'mob', props: { role: 'flitter' } },
    W: { id: 'candlewarden', props: { facing: -1, patrol: 2 } },
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    'Shape: warren. Landmark: the lamplighters\' oil cellars: the stair, the barrel room, the oil store, the east ' +
    'room, the low room, the overflow room and the side room round the central cistern, where the index gate stands ' +
    'on a dais between two pools. Signature feature: black water: sumps split the rooms and tunnels; root one-ways ' +
    'and glowcaps cross them, so a Pip-Bearer fleeing to the far bank is cornered at the edge or lost over it. The ' +
    'Hunt: 3 of 6 seals on bearers (crawler|flitter slots). A Candlewarden (set piece) holds the cistern gate and ' +
    'shoves into the water. Route: a ring S → barrel room (bearer, sump 1, root one-way) → oil store (seal, ' +
    'sentinel) → east shaft → east room (bearer, sump 2, glowcap) → low room → flooded tunnel (sump 3, seal) → ' +
    'overflow room (glowcap up) → side room (bearer) → cistern (Candlewarden) → the index gate; the east room\'s ' +
    'door also opens on the cistern. Lanterns on the banks and by every glowcap. Secret: % wall in the overflow ' +
    'room (the oil cellar, an urn). Target 50–80 s.',
};

export default LEVEL;
