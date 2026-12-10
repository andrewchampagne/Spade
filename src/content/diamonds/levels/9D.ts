/**
 * 9♦ "The Tourney Causeway" (P3-DI-T09; re-cut open in T30, the user: "make it more open, i want to be fighting
 * multiple enemies at once ... an open epic layout"; re-cut 2026-12-10 as CHAMBERS in the Jacks' trial look, the user:
 * "i really like the trial chambers and the art style and level making (and the platforms). can you incorporate those
 * type of levels in the higher numbers (8-10) so that they arent as open like that, but they use a lot of those
 * themes"; `../../court/chamberSpec.ts`). Shape: gallery, the tourney's causeway west to east through three lists, each
 * a walled, roofed hall with its roof broken open to the sunset and the curtain wall behind it broken low. Grid 96×27
 * (large bucket), 1457 air. The rank-9 setup (DESIGN_BIBLE §6.1, The Nest): every seal is a nest that hatches Squires
 * (while Nil is within 10 tiles and fewer than 2 of its own live) until broken.
 *
 * Beats: the pavilion (S) → three lists of three nests each, one on the floor at either end and one up on the rune
 * slabs, so two or three nests hatch at once and the band grows while you fight. The causeway's floor runs flat through
 * every list (walkers never climb a step). The trial's slabs in tiers (4 up, then 3 per tier, one jump each, no
 * ladders): list 1 (a Shieldbearer among the nests, an archer in the judges' box up on the east tier) → a crumbling
 * drawbridge over the bog moat in the first gatehouse → list 2 under the royal stand, the trial pyramid four tiers high
 * (an archer and a nest on its lower tier, an archer and the Ballista on its top loosing west, the Lancer Knight
 * charging the floor) → the second gatehouse and drawbridge → list 3 (a Shieldbearer, a Lancer Knight, the heralds'
 * platform, a War Hawk and a slot in the air under the broken roof) → the exit hall and the index gate. No locks: the
 * nests are the pace. Rune pillars stand in each list. Secret: list 1's road is cracked ('%'): a cache (an urn).
 *
 * Threat (§6.1, budget 25): 2 warden + 2 brute + 3 ranged + sentinel + flitter + crawler|flitter slots: 25–25.5
 * (hatchlings don't count). Every enemy is a mob slot; the stage manager sealed in the floor (it announces the chamber
 * room) is not an enemy.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** The chamber's rune pillars (painted by the chamber room), the stage manager's sealed pocket, and the prop clusters by id. */
const PROPS: readonly EntityPlacement[] = [
  { id: 'rune-pillar', x: 21, y: 21, props: { broken: 32 } },
  { id: 'rune-pillar', x: 49, y: 21, props: { broken: 34 } },
  { id: 'rune-pillar', x: 76, y: 21, props: { broken: 32 } },
  { id: 'court-stage', x: 49, y: 25 },
  { id: 'weald-pavilion', x: 4, y: 21 }, // the causeway's west end
  { id: 'weald-tilt-post', x: 17, y: 21 }, // list 1's tilt rail
  { id: 'weald-tilt-post', x: 25, y: 21 },
  { id: 'weald-banner', x: 34, y: 21 }, // the first gatehouse
  { id: 'weald-royal-banner', x: 49, y: 8 }, // the royal stand
  { id: 'weald-throne', x: 49, y: 8 },
  { id: 'weald-lance-rack', x: 55, y: 21 },
  { id: 'weald-tilt-post', x: 71, y: 21 }, // list 3's tilt rail
  { id: 'weald-herald-stand', x: 77, y: 14 }, // the heralds' platform
  { id: 'weald-tilt-post', x: 81, y: 21 },
  { id: 'weald-fallen-knight', x: 17, y: 24 }, // the cache (secret)
];

const LEVEL: LevelDef = {
  id: '9D',
  name: 'The Tourney Causeway',
  shape: 'gallery',
  biome: 'court-chamber-d',
  grid: [
    '###################::::#######################::::::#####################::::::#################', //  0
    '##################::::::#####################::::::::###################::::::::################', //  1
    '#################::::::::###################::::::::::#################::::::::::###############', //  2
    '################::::::::::################::::::::::::::##############::::::::::::##############', //  3
    '###############::::::::::::##############::::::::::::::::############::::::::::::::#############', //  4
    '#############::::::::::::::::###########::::::::::::::::::###########::::::::::::::#############', //  5
    '##########.l::::::::::::::::::l.#####.l::::::::::::::::::::l.#####.l::::::::::::::::l.##########', //  6
    '##########..::::::::::::::::::..#####..::::::::::::::::::::..#####..::::::::::::::::..##########', //  7
    '##########..::::::::::::::::::..#####..::::::::k:::t:::::::..#####..::::::::::::::::..##########', //  8
    '##########..::::::::::::::::::..#####..::::::========::::::..#####..::::::::f:::::::..##########', //  9
    '##########..::::::::::::::::::..#####..::::::::::::::::::::..#####..::::::::::::::::..##########', // 10
    '##########..::::::::::k:::::::..#####..::::::::::::::::::::..#####..::r:::::::::::::..##########', // 11
    '##########..::::::======::::::..#####..======::::::::======..#####..::::::::::::::::..##########', // 12
    '##########..::..::::::::::::::..#####..::::::::::::::::::::..#####..::..::::::::..::..##......##', // 13
    '##......##......:N::::::::......#####..:::::::k::N:::::::::..#####......::l:N:::......##......##', // 14
    '##...l..##......==========......#####......::========::......#####......========......##.l..l.##', // 15
    '##......##........:::::::....................:::::::.....................::::::.......##......##', // 16
    '##...................:::........................::::........................::................##', // 17
    '##..S.......======...::.======..........======..::..======..........======..::======..........##', // 18
    '##............................................................................................##', // 19
    '##............................................................................................##', // 20
    '##............N......w......N...........N......b.........N...........N..b......w...N.......E..##', // 21
    '#################%###############---##########################---###############################', // 22
    '###############....##############~~~##########################~~~###############################', // 23
    '###############u...##############~~~##########################~~~###############################', // 24
    '#################################################.##############################################', // 25
    '################################################################################################', // 26
  ],
  legend: {
    N: 'nest',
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
    "Shape: gallery, the tourney's causeway through three walled lists (re-cut 2026-12-10 as chambers in the trials' " +
    "look, the user's ask). Landmark: the royal stand, the trial pyramid of rune slabs four tiers high under list 2's " +
    'broken roof, the Ballista on its top. Signature feature: three lists of three nests each (floor, slab, floor), so ' +
    'the band grows while you fight; crumbling drawbridges over the bog moats in the gatehouses between them; archers on ' +
    'the stand and the judges\' box, the Ballista and two Lancer Knights on the flat floor. Slabs in tiers (4 up, then 3, ' +
    'one jump each, no ladders). No locks. Route: west to east, nine nests, the index gate in the exit hall. Secret: % ' +
    "in the first list's road (an urn). Target 70–100 s.",
};

export default LEVEL;
