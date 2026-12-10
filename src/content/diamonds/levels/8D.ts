/**
 * 8♦ "The Breached Bailey" (P3-DI-T08; re-cut open in T30, the user: "make it more open, i want to be fighting
 * multiple enemies at once ... an open epic layout"; re-cut 2026-12-10 as a CHAMBER in the Jacks' trial look, the user:
 * "i really like the trial chambers and the art style and level making (and the platforms). can you incorporate those
 * type of levels in the higher numbers (8-10) so that they arent as open like that, but they use a lot of those
 * themes"; `../../court/chamberSpec.ts`). Shape: hollow, the castle's outer bailey as one great walled hall, roofed, its
 * roof broken over the siege tower and the sunset of the Gilded Lists showing over its breached curtain wall. Grid
 * 92×28 (large bucket), 1443 air. The rank-8 setup (DESIGN_BIBLE §6.1, The Siege): Brutes and Wardens guard clusters
 * of seals in fortified places. Introduces the Lancer Knight.
 *
 * Beats: the siege camp (S, a Squire; its floor 4 up) → the breach through the west wall → the bailey hall (58×19
 * inside), one flat carved rune-stone floor wall to wall (no posts or bumps: the warband moves and gangs up freely, the
 * user: "random blocks ... block enemies from moving freely"). Behind the floor fight the curtain wall: full height by
 * the side walls, crenellated where it still stands, breached low in the middle. In front of the sky the trial's rune
 * slabs climb in tiers (4 up, then 3 per tier, one jump each, no ladders) to the siege tower's top under the broken
 * dome: seals 1–2 by the west racks (a Shieldbearer and a Squire; seal 2 on the west float), the Lancer Knight's run
 * across the middle under the long bridge (bait the charge and step aside), the siege tower (seal 3 on its top slab
 * with an archer, another archer on its west shoulder), seals 4–5 by the lance rack (a Shieldbearer; seal 5 on the
 * east float), the hoarding along the gatehouse wall (seal 6, the Ballista loosing west across the hall), a War Hawk
 * under the dome → the gateway into the postern court (seals 7–8, its ledge, two Squires, a slot) → the index gate.
 * No lock: take the clusters in any order; the open hall brings their fire in together, the tokens keep it readable.
 * Rune pillars stand on the floor. Secret: the camp's floor is cracked ('%'): the sappers' cache (an urn).
 *
 * Threat (§6.1, budget 22): 5 crawler + 2 warden + brute + 2 ranged + sentinel + flitter + crawler|flitter slots:
 * 24.25–25.5. Every enemy is a mob slot; the stage manager sealed in the floor (it announces the chamber room) is not
 * an enemy.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** The chamber's rune pillars (painted by the chamber room), the stage manager's sealed pocket, and the prop clusters by id. */
const PROPS: readonly EntityPlacement[] = [
  { id: 'rune-pillar', x: 16, y: 23 },
  { id: 'rune-pillar', x: 35, y: 23, props: { broken: 28 } },
  { id: 'rune-pillar', x: 50, y: 23, props: { broken: 16 } },
  { id: 'rune-pillar', x: 82, y: 23, props: { broken: 40 } },
  { id: 'court-stage', x: 44, y: 26 },
  { id: 'weald-tent', x: 7, y: 19 }, // the siege camp
  { id: 'weald-campfire', x: 2, y: 19 },
  { id: 'weald-weapon-rack', x: 22, y: 23 }, // seals 1–2
  { id: 'weald-fallen-knight', x: 38, y: 23 },
  { id: 'weald-banner', x: 41, y: 10 }, // the siege tower's top
  { id: 'weald-armour-stand', x: 53, y: 23 },
  { id: 'weald-lance-rack', x: 66, y: 23 }, // seals 4–5
  { id: 'weald-royal-banner', x: 68, y: 13 }, // the hoarding
  { id: 'weald-herald-stand', x: 76, y: 23 }, // the postern court
  { id: 'weald-fallen-knight', x: 5, y: 23 }, // the cache (secret)
];

const LEVEL: LevelDef = {
  id: '8D',
  name: 'The Breached Bailey',
  shape: 'hollow',
  biome: 'court-chamber-d',
  grid: [
    '#####################:::###############::::::::#############################################', //  0
    '####################:::::############::::::::::::###########################################', //  1
    '####################:::::##########::::::::::::::::#########################################', //  2
    '###################:::::::#######::::::::::::::::::::#######################################', //  3
    '###################:::::::#####::::::::::::::::::::::::#####################################', //  4
    '#################::::::::::###::::::::::::::::::::::::::###::::::::::#######################', //  5
    '##############.l::::::::::::::::::::::::::::::::::::::::::::::::::::::l.####################', //  6
    '##############..::::::::::::::::::::::::::::::f:::::::::::::::::::::::..####################', //  7
    '##############..::::::::::::::::::::::::::::::::::::::::::::::::::::::..####################', //  8
    '##############..::::::::::::::::::::::::::::::::::::::::::::::::::::::..####################', //  9
    '##############..::::::::::::::::::::::::::P:k:::::::::::::::::::::::::..####################', // 10
    '##############..:::::::::::::::::::::::========:::::::::::::::::::::::..####################', // 11
    '##############..::::::::::::::..::::::::::::::::::::::..::::::::::::::..####################', // 12
    '##############..::::::::::::::..::k:::::::::::::::::::..::::::::::P:::t.####################', // 13
    '############......::..::..::::..=======::::::::=======..::::..:=========###...............##', // 14
    '##.....l...................:::..::::::::::::::::::::::..:::.............###..l.........l..##', // 15
    '##..............................::::::::::::::::::::::..................###...............##', // 16
    '##..S.....................======::::::::::::::::::::::======............###........r......##', // 17
    '##................................::::::::::::::::::::..................###...............##', // 18
    '##.......c...........P.............:::..::::::::::..............P.............P...........##', // 19
    '#######%######....=======...........:============............=======........=====.........##', // 20
    '###......#####............................................................................##', // 21
    '###......#####............................................................................##', // 22
    '###u.....#####....c.....w..P...c.............b...........P...w..................c...P.c.E.##', // 23
    '############################################################################################', // 24
    '############################################################################################', // 25
    '############################################.###############################################', // 26
    '############################################################################################', // 27
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    w: { id: 'mob', props: { role: 'warden', facing: -1 } },
    b: { id: 'mob', props: { role: 'brute', facing: -1 } },
    k: { id: 'mob', props: { role: 'ranged', facing: -1 } },
    t: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    f: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    'Shape: hollow, one great walled bailey hall (re-cut 2026-12-10 as a chamber in the trials\' look, the user\'s ask). ' +
    'Landmark: the siege tower of rune slabs under the broken dome, the hoarding along the gatehouse wall with the ' +
    "castle's Ballista on it. Signature feature: the whole bailey in one hall on one flat floor, the breached curtain " +
    "wall behind it: seal clusters held by Shieldbearers, the Lancer Knight's run under the long bridge, the trial's " +
    'rune slabs in tiers (4 up, then 3, one jump each, no ladders) up the siege tower, the hoarding; take the clusters ' +
    'in any order. Seals: by the racks (floor, west float), the tower top, by the lance rack (floor, east float), the ' +
    "hoarding, the postern court (ledge, floor). Secret: % in the camp's floor (an urn). Target 60–90 s.",
};

export default LEVEL;
