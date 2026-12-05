/**
 * 8♣ "The Geode Maw" (re-cut 2026-12-05, the user's ask: "more of a chamber room where monsters continuously spawn
 * … similar to a miniboss room but with more enemies … include the revenant sometimes … fairly open"). Shape:
 * hollow, one great geode cracked open under a broken dome. Grid 72×34 (large bucket). The rank-8 setup is played as
 * one long Siege inside a single lock: dropping off the entry shelf into the chamber shuts both gates, and the
 * creatures keep pouring out of the crystal in four waves, each a trickle (a spawn every ≈ 1–3 s, every point glowing
 * first) that starts as soon as the last one falls; the gates open after wave 4. Sometimes (35% of runs, rolled from
 * the run seed) the Lantern Revenant steps out of the geode in the last wave.
 *
 * The room (open, so the fight reads and the player picks the line):
 * - The floor: 44 wide, a 20-wide flat run between two geode pillars (the Hulk's stun posts; the Revenant's floor).
 * - Three ledge tiers up each wall (4 apart), a hung float off each, a long bridge across the middle on two chains
 *   that run floor to dome (climbable), and a hung platform high on each side under the dome.
 * - The 8 seals sit round the tiers, so breaking them is the fight's movement: entry shelf, east high shelf, the two
 *   hung platforms, both mid ledges, the bridge, the west floor.
 * - The antechamber (S) is outside the lock; the exit hall and the index gate wait behind the east gate.
 * Secret: the cracked '%' wall at the antechamber's west end, an urn in the nook behind it.
 *
 * Threat (§6.1, budget 22, rolled): wave 1 5–5.5 · wave 2 5–6 · wave 3 6.5 · wave 4 3, + the Revenant (8, chance
 * 0.35): 19.5–21 without him, 27.5–29 with him; mean ≈ 23. 15 of 16 enemies are mob slots; the Revenant is the
 * set piece (an Elite at rank 8: the user's ask, `allowRoles`). The 2 stalactites are hazards (threat 0).
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** The chamber's lock: cols 16–59, rows 3–30; gates at col 15 (rows 7–10) and col 60 (rows 27–30). */
const MAW: ArenaDef = {
  id: 'maw',
  rect: { x: 16, y: 3, w: 44, h: 28 },
  trigger: 'enter',
  waves: [
    // Wave 1, the cracks open: crawlers along the floor and the low ledges, a Wisp in the open air.
    [
      { enemy: 'mob', role: 'crawler', x: 22, y: 30 },
      { enemy: 'mob', role: 'crawler', x: 53, y: 30, delay: 60 },
      { enemy: 'mob', role: 'flitter', x: 37, y: 12, delay: 150 },
      { enemy: 'mob', role: 'crawler|flitter', x: 18, y: 26, delay: 260 },
      { enemy: 'mob', role: 'crawler', x: 57, y: 26, delay: 360 },
    ],
    // Wave 2, the high ground: the Monk on the east mid ledge, then the floor fills in behind it.
    [
      { enemy: 'mob', role: 'ranged', x: 55, y: 18 },
      { enemy: 'mob', role: 'crawler|flitter', x: 30, y: 30, delay: 90 },
      { enemy: 'mob', role: 'crawler|flitter', x: 45, y: 30, delay: 200 },
      { enemy: 'mob', role: 'crawler', x: 20, y: 18, delay: 320 },
    ],
    // Wave 3, the Hulk between the pillars (bait its charge into one), escorts a beat later.
    [
      { enemy: 'mob', role: 'brute', x: 38, y: 30 },
      { enemy: 'mob', role: 'crawler', x: 17, y: 30, delay: 150 },
      { enemy: 'mob', role: 'flitter', x: 45, y: 8, delay: 280 },
    ],
    // Wave 4, the last surge; sometimes the Revenant steps out of the geode behind it.
    [
      { enemy: 'mob', role: 'crawler', x: 22, y: 30 },
      { enemy: 'mob', role: 'crawler', x: 53, y: 30, delay: 40 },
      { enemy: 'lantern-revenant', x: 38, y: 30, chance: 0.35, delay: 120 },
      { enemy: 'mob', role: 'crawler', x: 40, y: 22, delay: 200 },
    ],
  ],
};

/** Prop clusters, by id (drawn once Request #10 lands). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'crystal-geode', x: 28, y: 30 },
  { id: 'crystal-geode', x: 47, y: 30 },
  { id: 'crystal-geode', x: 37, y: 30 },
  { id: 'candle-shrine', x: 9, y: 10 },
  { id: 'lantern-chain', x: 24, y: 6 },
  { id: 'lantern-chain', x: 51, y: 6 },
  { id: 'glowcap-cluster', x: 17, y: 30 },
  { id: 'spore-drift', x: 58, y: 30 },
  { id: 'oil-barrel', x: 63, y: 30 },
  { id: 'pilgrim-waystone', x: 3, y: 6 },
];

const LEVEL: LevelDef = {
  id: '8C',
  name: 'The Geode Maw',
  shape: 'hollow',
  grid: [
    '##################################::::::::##############################', //  0
    '##################################::::::::##############################', //  1
    '##################################::::::::##############################', //  2
    '############################.t..|.::::::::.|..t.########################', //  3
    '########################|.......|l........l|.......|####################', //  4
    '##............######....|.......|..........|.......|....################', //  5
    '##......l.....######....|.......|..........|.......|....################', //  6
    '##.............!........|.......|..........|.......|........############', //  7
    '...............!.l......|.......|..........|.......|......l.############', //  8
    '..%%...........!........|.......|..........|.......|........############', //  9
    'u.%%.S.........!...P....|.......|..........|.......|....P...############', // 10
    '######################..|.......|..........|.......|..======############', // 11
    '######################..|....l..|..........|..l....|........############', // 12
    '################........|.......|..........|.......|........############', // 13
    '################........|P......|..........|......P|........############', // 14
    '################......======....|..........|....======......############', // 15
    '################........|.......|..........|.......|........############', // 16
    '################........|.......|..........|.......|........############', // 17
    '################..P.....|.......|..........|.......|.....P..############', // 18
    '################======..|.......|..........|.......|..======############', // 19
    '################........|.......|..........|.......|........############', // 20
    '################........|.......|..........|.......|........############', // 21
    '################........|.......|....P.....|.......|........############', // 22
    '################......=====....==============....=====......############', // 23
    '################.l..............|..........|..............l.############', // 24
    '################................|..........|................#.........##', // 25
    '################................|...l..l...|................#.l......l##', // 26
    '################======....##....|..........|....##....======!.........##', // 27
    '################..........##....|..........|....##..........!.........##', // 28
    '################..........##....|..........|....##..........!.........##', // 29
    '################....P.....##....|..........|....##..........!.....E...##', // 30
    '########################################################################', // 31
    '########################################################################', // 32
    '########################################################################', // 33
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
    'Shape: hollow. Landmark: the Geode Maw, one great geode cracked open under a broken dome, the creatures pouring ' +
    'out of its crystal. Signature feature: the whole level is one lock (the user: a chamber where monsters keep ' +
    'spawning, like a miniboss room with more enemies, fairly open): drop off the entry shelf and both gates shut; ' +
    'four waves trickle in (a spawn every 1–3 s, each glowing first); the Hulk in wave 3 between the geode pillars ' +
    '(its stun posts); sometimes (35%) the Lantern Revenant in wave 4. The 8 seals ring the tiers (wall ledges 4 ' +
    'apart, hung floats, the chained bridge, the hung platforms under the dome), so breaking them is the movement of ' +
    'the fight. Route: S in the antechamber → the entry shelf (seal 1) → the chamber, any order → the east gate opens ' +
    'after wave 4 → the index gate in the exit hall. Secret: % wall at the antechamber\'s west end (an urn). ' +
    'Target 60–90 s.',
};

export default LEVEL;
