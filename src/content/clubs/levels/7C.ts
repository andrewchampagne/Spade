/**
 * 7♣ "The Lantern Spire" (P3-CL-T16; theme table row 7). Shape: tower, the ruined chapel spire standing in a cave,
 * climbed inside and out to its broken belfry. Grid 36×48 (medium bucket), ≈ 905 air. The rank-7 setup
 * (DESIGN_BIBLE §6.1, The Pursuit): the first seal, at the spire's foot, wakes the Rising Dark below (BIOME_KIT §6:
 * 8 tiles under Nil after 2 s, 0.9 tiles/s, held 4 tiles under the lowest unbroken seal, gone when the last breaks).
 * The signature feature (§12.2, BIOME_KIT §2) is the crumbling root ledge (`-`, 0.5 s → gone 3 s) as a ratchet:
 * between the stone landings every stair step is a root ledge that crumbles behind Nil, so the climb only goes up.
 * Lanterns light every landing (safe pools; this stream's motif), and every seal stands on one.
 *
 * Beats (bottom to top; each landing is solid stone with a seal and a lantern, each stair 3 up and 2 across):
 * 1. The foot cave (west): 'S' drops in by the pilgrims' waystone; a crawler slot; the west door into the nave.
 * 2. The nave: seal 1 at the foot, by a pew (a crawler-or-flitter slot). Breaking it wakes the dark.
 * 3. The inner stair: a root ledge (crumbles) up to L2 (seal 2); L2's floor runs out the east window.
 * 4. The east cave (outside): a root ledge up to the L3 buttress on the spire's face (seal 3), another up to the
 *    sill of the L4 window; a Lantern Monk slot on its perch across the cave, a Wisp slot in the air.
 * 5. Inside again: L4 (seal 4, a crawler slot), two root ledges (a Wisp slot between) up to L5 (seal 5) at the top
 *    of the hollow spire; its floor runs out the west window onto a buttress.
 * 6. The west cave (outside): a sentinel slot on the far wall beams across the buttress and through the window (jump
 *    it); a root ledge up to the L6 buttress (seal 6), a Lantern Monk slot on the west wall; a last root ledge, then
 *    a jump onto the belfry floor.
 * 7. The broken belfry under the night: seal 7, then the index gate (7 over ♣), kept by a Candlewarden (set piece;
 *    its shove has room on the floor). Falling anywhere lands on the landing or cave floor below (no dead ends).
 * Secret: a cracked '%' wall in the nave's east wall (3 hits) opens the bell-ringer's crypt (a shrine, an urn), best
 * taken before seal 1 wakes the dark.
 *
 * Threat (§6.1, budget 19, rolled): Candlewarden 3; slots: 4 crawlers 4, 3 flitters 4.5, 2 ranged 4, a sentinel 2.5,
 * a crawler|flitter 1–1.5: 19–19.5 per roll, mean ≈ 19.25. 11 of 12 enemies are mob slots.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** More prop clusters, by id (T21; drawn once Request #10 lands): the west cave, the belfry, L4, the east cave floor. */
const PROPS: readonly EntityPlacement[] = [
  { id: 'glowcap-cluster', x: 3, y: 7 }, // on the upper buttress, at the alcove's foot
  { id: 'glowcap-cluster', x: 3, y: 18 }, // the sentinel's shelf foot
  { id: 'candle-shrine', x: 11, y: 6 }, // the belfry: the last shrine under the night
  { id: 'glowcap-cluster', x: 24, y: 39 }, // the east cave floor
  { id: 'oil-barrel', x: 24, y: 27 }, // L4, the lamplighters' landing
];

const LEVEL: LevelDef = {
  id: '7C',
  name: 'The Lantern Spire',
  shape: 'tower',
  grid: [
    '####################################', //  0 rock
    '###:::::::::::::::::::::::::::::::##', //  1 the night over the broken spire (sky)
    '###:::::::::::::::::::##::::::::::##', //  2 the east arch stub
    '###......:::::........##::::########', //  3 the belfry's last back wall | the index gate's doorway (3×4)
    '###......:::::........##############', //  4
    '###......:::::........##############', //  5
    '###......:::::Pl..E.Wl##############', //  6 seal 7 | 'E' the index gate | the Candlewarden keeps it | its lantern | (T21) a lantern at 15,6
    '###......###########################', //  7 the alcove up to the belfry | the belfry floor (the spire's top)
    '####........########################', //  8 (T21) the west wall grows out to the root ledges: a buttress, the monk's niche, a buttress
    '####........############...#########', //  9
    '####---.....############...#########', // 10 west crumble 2 (a root ledge grown from the buttress)
    '##..........############...#########', // 11
    '##m......l.P############...#########', // 12 a ranged slot on the west wall | a lantern and seal 6 on the L6 buttress
    '####.....###############...#########', // 13 the monk's perch | the L6 buttress
    '####........############...#########', // 14 the lower buttress under the monk's perch
    '####........############...#########', // 15
    '####---.........l.....##...#########', // 16 west crumble 1 (grown from the buttress) | the west window | a lantern hung under the spire ceiling over L5
    '##....................##...#########', // 17
    '##n............P......##...#########', // 18 a sentinel slot (beams east, across the buttress and through the window) | seal 5
    '####.....#########....##...#########', // 19 the sentinel shelf | the L5 buttress, the spire wall and L5 (one floor out through the window)
    '##..........##........##..........##', // 20 the east cave's chimney
    '##..d.c.....##........##..........##', // 21 spores rising off the west cave's floor | a crawler slot
    '##########..##.....---##..........##', // 22 inner crumble E
    '##########..##........##........m.##', // 23 a ranged slot on its perch (east wall)
    '##########..##...w....##........####', // 24 a flitter slot in the inner stair
    '##########..##---...............####', // 25 inner crumble W | the L4 window
    '##########..##....................##', // 26
    '##########..##....cP.l......w.....##', // 27 a crawler slot, seal 4 and its lantern on L4 | a flitter slot in the east cave
    '##########..##....#########.......##', // 28 L4 | the spire wall | the sill under the L4 window
    '##########..##....######..........##', // 29
    '##########..##.....z..##..........##', // 30 a lantern chain hung under L4 in the hollow spire
    '##########..#####.....##.....-----##', // 31 the inner stair's collapsed rubble | east crumble 2 (grown from the east wall)
    '##########..#####.....##..........##', // 32
    '####........#####w....##l.P.......##', // 33 the foot cave | a flitter slot in the hollow spire | a lantern and seal 3 on the L3 buttress
    '####........#####.....#####.......##', // 34 the L3 buttress
    '####........#####.....##..........##', // 35
    '####........##........##..........##', // 36
    '##..........##...............-----##', // 37 the L2 window | east crumble 1 (grown from the east wall)
    '##....S.....##....................##', // 38 'S' the drop-in
    '##..........##.....P.l......g..c.l##', // 39 seal 2 and its lantern on L2 | a crystal geode | a crawler slot on the east cave floor | (T21) a lantern at 33,39
    '##.l........##....##################', // 40 a lantern on the pilgrims' shelf | L2, its floor running out the window onto the east cave floor
    '#####.......##........##############', // 41
    '##..........##........##........####', // 42 the bell-ringer's crypt (secret)
    '##............---.....##........####', // 43 inner crumble W (the first step)
    '##....................%%........####', // 44 the west door into the nave | the cracked wall
    '##y.k...c.l....q..P.rl%%...h..u.####', // 45 waystone, glowcaps, a crawler slot, the door lantern | pew, seal 1, a crawler-or-flitter slot, lantern | shrine, urn
    '####################################', // 46 the floor
    '####################################', // 47
  ],
  legend: {
    l: 'lantern',
    c: { id: 'mob', props: { role: 'crawler' } },
    w: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    m: { id: 'mob', props: { role: 'ranged' } },
    n: { id: 'mob', props: { role: 'sentinel', facing: 1 } },
    W: { id: 'candlewarden', props: { facing: -1, patrol: 2 } },
    u: 'urn',
    // Props (drawn once Request #10 lands).
    q: 'chapel-pew',
    h: 'candle-shrine',
    g: 'crystal-geode',
    k: 'glowcap-cluster',
    y: 'pilgrim-waystone',
    z: 'lantern-chain',
    d: 'spore-drift',
  },
  entities: [...PROPS],
  notes:
    'Shape: tower. Landmark: the ruined chapel spire, climbed inside and out to its broken belfry under the night, ' +
    'where the index gate stands. Signature feature: crumbling root ledges as a ratchet: between the stone landings ' +
    'every stair step crumbles behind Nil as the Rising Dark climbs, so the climb only goes up. The Pursuit: seal 1 ' +
    'at the foot wakes the dark. Route: S (foot cave) → nave (seal 1) → inner root step → L2 (seal 2) → east window ' +
    '→ east cave: root step → L3 buttress (seal 3) → root step → L4 window → L4 (seal 4) → two inner root steps → ' +
    'L5 (seal 5) → west window → buttress (sentinel beam) → root step → L6 buttress (seal 6) → root step → belfry ' +
    '(seal 7, Candlewarden) → the index gate. A lantern on every landing. Secret: % wall in the nave (the ' +
    'bell-ringer\'s crypt, an urn). Target 50–80 s.',
};

export default LEVEL;
