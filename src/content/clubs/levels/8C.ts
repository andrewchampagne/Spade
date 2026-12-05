/**
 * 8♣ "Quartzhold" (P3-CL-T17; theme table row 8). Shape: hub, a crystal-walled keep: the courtyard in the middle and
 * four fortified seal rooms off it (the west and east bastions through tunnels at shelf height, the crown hall above
 * through two murder holes, the geode vault below). Grid 72×44 (large bucket), ≈ 1330 air. The rank-8 setup
 * (DESIGN_BIBLE §6.1, The Siege): Brutes and Wardens guard clusters of seals in fortified rooms. New role: the Quartz
 * Hulk (brute). The signature feature is crystal: two geode pillars in the courtyard are the Hulks' stun posts (solid
 * terrain, so the Hulk's wall check sees them: a charge into one stuns it 1.2 s and throws its shards back into its own
 * pen), and crystal-spike ramparts guard each room's mouth, every one lit by a lantern (this stream's motif).
 *
 * Beats (the order is the player's; the hub reads from the drop-in):
 * 1. The drop-in: 'S' over the hung gallery (a one-way bridge on chains), the whole courtyard below: the index gate
 *    between the two geode pillars under its gatehouse crown (hung between the gallery's chains), a Hulk penned either side, the bastion tunnels at shelf height, both seals of the
 *    crown hall on the floor above.
 * 2. The west bastion: over the rampart (3 crystal spikes under the tunnel's lantern) a Candlewarden faces the mouth,
 *    its seal behind it; the high seal up the fallen merlon (a crawler|flitter slot) onto the ledge.
 * 3. The crown hall: up the west chain through the murder hole, over the rampart; the central tower splits the hall
 *    (it hangs the floor from the roof); a flitter in the west half, the Monk (ranged slot) on its ledge in the east
 *    half lobbing at the seal below; down the east chain to the east shelf. Sky windows over both halves.
 * 4. The east bastion: the rampart, a Candlewarden facing the mouth, its seal behind it, two stalactites round the
 *    lantern over the merlon step and the high seal.
 * 5. The courtyard floor: the gate court between the pillars is safe (the pillars hide Nil from the pens). Seen from
 *    a pillar top or the gallery, a Hulk wakes; drop in front of the pillar and its charge crashes into it.
 * 6. The undercroft: down the west pen's stair chain (past the west Hulk), east along the crawl (a crawler slot) to
 *    the vault's rampart.
 * 7. The geode vault: a Prism Sentinel slot faces east along the floor (come in behind it), a seal in its line, the
 *    other seal on the landing shelf; the chain climbs to the passage behind the cracked wall: break it (the shortcut,
 *    optional) and step out into the east pen (bait the east Hulk into the pillar), then the gate.
 * Secret: the cracked '%' wall between the east pen and the vault's chain (a shortcut both ways; the long way round is
 * the undercroft); an urn under the vault's shelf.
 *
 * Threat (§6.1, budget 22, rolled): 2 brute slots (Hulks) 8, 2 Candlewardens (set pieces) 6, slots: ranged 2, flitter
 * 1.5, sentinel 2.5, crawler 1, crawler|flitter 1–1.5: 22–22.5 per roll, mean 22.25. 7 of 9 enemies are mob slots;
 * the 2 stalactites are hazards (threat 0, outside the mob share).
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn once Request #10 lands): geodes at the pillars' feet, shrines, pews, barrels. */
const PROPS: readonly EntityPlacement[] = [
  { id: 'crystal-geode', x: 28, y: 31 },
  { id: 'crystal-geode', x: 42, y: 31 },
  { id: 'candle-shrine', x: 3, y: 22 },
  { id: 'chapel-pew', x: 29, y: 11 },
  { id: 'chapel-pew', x: 42, y: 11 },
  { id: 'oil-barrel', x: 69, y: 22 },
  { id: 'lantern-chain', x: 24, y: 15 },
  { id: 'lantern-chain', x: 47, y: 15 },
  { id: 'glowcap-cluster', x: 16, y: 41 },
  { id: 'pilgrim-waystone', x: 32, y: 41 },
  { id: 'spore-drift', x: 50, y: 40 },
  { id: 'crystal-geode', x: 52, y: 41 },
];

const LEVEL: LevelDef = {
  id: '8C',
  name: 'Quartzhold',
  shape: 'hub',
  grid: [
    '########################################################################', //  0 rock (the keep's roof)
    '########################################################################', //  1
    '#############################::::######::::#############################', //  2 sky windows broken through the roof over each half of the crown hall
    '#############################::::######::::#############################', //  3
    '#############################::::######::::#############################', //  4
    '####################|.....l.......####.......l.....|####################', //  5 the crown hall: lanterns over the ramparts | the central tower (hangs the hall's floor from the roof)
    '####################|.............####.............|####################', //  6
    '####################|.............####.r...........|####################', //  7 a ranged slot (the Monk) on its ledge
    '####################|.........f...####===..........|####################', //  8 a flitter slot (west half) | the Monk's ledge, grown from the tower
    '####################|.............####.............|####################', //  9
    '####################|.............####.............|####################', // 10
    '####################|....^^^...P.l####..P...^^^....|####################', // 11 the hall's mouths: crystal-spike ramparts inside each murder hole; 2 seals | (T21) a lantern at 33,11
    '####################|.############################.|####################', // 12 the murder holes (west, east), each with its chain down to a shelf
    '##......l.....######|.############################.|######.....l.t..t.##', // 13 the west bastion | the east bastion: its lantern between two stalactites
    '##............######|.############################.|######............##', // 14
    '##............######|......|........l.......|......|######............##', // 15 the courtyard (the hub); the great lamp hung under the hall over the gate
    '##.P..........######|......|................|......|######..........P.##', // 16 the bastions' high ledges and their seals
    '#####.........######|......|................|......|######.........#####', // 17
    '#####...........l...|......|...S............|......|...l...........#####', // 18 'S' over the hung gallery | tunnel lanterns over each rampart
    '##...m..............|......|................|......|..................##', // 19 a crawler|flitter slot on the fallen merlon (the step)
    '##...##.............|......|................|......|.............##...##', // 20
    '##...##.............|......|................|......|.............##...##', // 21
    '##...##lP.w....^^^..|l..========================..l|..^^^....v.Pl##...##', // 22 west bastion: seal, Candlewarden (facing the mouth), the rampart | the gallery | the rampart, Candlewarden, seal | (T21) a lantern at 7,22 | (T21) a lantern at 64,22
    '######################..........|......|..........######################', // 23 the shelves (the tunnels' floors, grown from the walls) | chains under the gallery, climbable from the centre
    '######################..........|......|..........######################', // 24
    '##################.l............|......|..............##################', // 25 a lantern hung under the west shelf over the undercroft stair
    '##################..............|#.##.#|..............##################', // 26 the gatehouse crown (T21): merlons and a lintel hung between the chains over the gate
    '##################..............|######|..............##################', // 27
    '##################..............|......|..............##################', // 28
    '##################........##....|......|....##........%%..##############', // 29 the geode pillars (the Hulks' stun posts) | the cracked wall (the shortcut) and the passage behind it
    '##################........##....|......|....##........%%.|##############', // 30
    '##################.....h..##......l.E.l.....##...h..l.%%.|##############', // 31 the west pen: a brute slot (Quartz Hulk) | the gate court: lanterns, 'E' the index gate | the east pen: a brute slot
    '##################|.#####################################|##############', // 32 the undercroft stair (a chain) | the shaft from the passage to the vault (a chain)
    '##################|.#####################################|##############', // 33
    '##################|.#####################################|##############', // 34
    '##################|.#####################.........l......|##############', // 35 the geode vault and its lantern
    '##################|.#####################................|##############', // 36
    '###############...|.........l.........l...............P..|##############', // 37 the undercroft: lanterns, the rampart's lamp | the shelf seal
    '###############...|...................................====##############', // 38 the landing shelf (grown from the east wall)
    '###############...|.......................................##############', // 39
    '###############...|.......................................##############', // 40
    '###############...........c..........^^^...n...P.l......u.##############', // 41 a crawler slot | the vault's rampart | a sentinel slot (beams east along the floor) | seal | urn | (T21) a lantern at 49,41
    '########################################################################', // 42 rock
    '########################################################################', // 43
  ],
  legend: {
    l: 'lantern',
    // The Hulks: brute slots (the roster's one brute), penned between the walls and the geode pillars.
    h: { id: 'mob', props: { role: 'brute', patrol: 1 } },
    w: { id: 'candlewarden', props: { facing: 1, patrol: 1 } },
    v: { id: 'candlewarden', props: { facing: -1, patrol: 1 } },
    m: { id: 'mob', props: { role: 'crawler|flitter' } },
    r: { id: 'mob', props: { role: 'ranged' } },
    f: { id: 'mob', props: { role: 'flitter' } },
    c: { id: 'mob', props: { role: 'crawler', patrol: 4 } },
    n: { id: 'mob', props: { role: 'sentinel', facing: 1 } },
    t: { id: 'stalactite', props: { ceiling: true } },
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    'Shape: hub. Landmark: Quartzhold, a crystal-walled keep: the courtyard and four fortified seal rooms off it (the ' +
    'west and east bastions, the crown hall above, the geode vault below). Signature feature: crystal: two geode ' +
    "pillars in the courtyard are the Quartz Hulks' stun posts (bait a charge into one: a 1.2 s stun, its shards " +
    "thrown back into its own pen), and lit crystal-spike ramparts guard each room's mouth. The Siege: 2 Hulks (brute " +
    "slots) pen the courtyard floor either side of the gate court; Candlewardens hold the bastions' seals; the Monk " +
    'and a Wisp the crown hall; a Prism Sentinel the vault. Route: S on the hung gallery → west bastion (2 seals) → ' +
    "west chain up to the crown hall (2) → east chain down → east bastion (2) → the west pen's stair → undercroft → " +
    'the vault (2) → its chain up and through the cracked wall (optional shortcut) into the east pen → the index gate ' +
    "between the pillars. Secret: the cracked % wall (the shortcut), an urn under the vault's shelf. Target 60–90 s.",
};

export default LEVEL;
