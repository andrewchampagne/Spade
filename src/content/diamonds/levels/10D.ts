/**
 * 10♦ "The Champion's Lists" (P3-DI-T10; re-cut open in T30, the user: "make it more open, i want to be fighting
 * multiple enemies at once ... an open epic layout"; re-cut 2026-12-10 as CHAMBERS in the Jacks' trial look, the user:
 * "i really like the trial chambers and the art style and level making (and the platforms). can you incorporate those
 * type of levels in the higher numbers (8-10) so that they arent as open like that, but they use a lot of those
 * themes"; `../../court/chamberSpec.ts`). Shape: hub, the tourney's plaza between three trial lists, each a walled
 * hall, the plaza a hall too; their roofs broken open to the sunset, the curtain wall behind them broken low. Grid
 * 96×27 (large bucket), 1444 air. The rank-10 setup (DESIGN_BIBLE §6.1, The Crucible): 3 arena locks, the last against
 * the Knight-Errant (the Elite); the other seals lie between.
 *
 * Beats: the champions' camp (S) → A1, the Lancers' List (the WIDE one: a flat floor for the charge under two low side
 * slabs and a bridge; stepping in locks it; a Lancer Knight's charge with a Squire, then two Squires from both ends;
 * seals 1–2 on the floor) → the plaza (seals 3 and 5 on the floor, seal 4 on the royal box, the trial slab over the
 * plaza, with its archer; a Squire) → A2, the Heralds' Tower (the TALL one: roofless, its rune slabs zig-zag up the sky
 * five tiers high; an archer on the top slab and a War Hawk, then a slot; seals 6–7 up the tower) → the passage → A3,
 * the Champion's List (the OPEN one, a stepped pyramid of slabs over a long floor: a Shieldbearer, then the
 * Knight-Errant and a Squire; seals 8–9 on the side slabs) → seal 10 in the gate court and the index gate. The slabs
 * climb in the trial's tiers (4 up, then 3 per tier, one jump each, no ladders); rune pillars stand in A1 and A3;
 * summoning circles glow under every wave spawn and the runes flare when a lock shuts.
 * Secret: the plaza's floor is cracked ('%'): a cache (an urn).
 *
 * Threat (§6.1, budget 28): plaza 1 + 2; A1 4 + 1, 1 + 1; A2 2 + 1.5, 1–1.5; A3 3, 8 + 1: 26.5–27. All mob slots; the
 * stage manager sealed in the floor (it announces the chamber room) is not an enemy.
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** A1, the Lancers' List: cols 10–29, rows 5–21; stepping in locks it; the camp gate (col 9) and the plaza gate (col 30) slam. */
const LANCERS: ArenaDef = {
  id: 'lancers',
  rect: { x: 10, y: 5, w: 20, h: 17 },
  trigger: 'enter',
  waves: [
    [
      { enemy: 'mob', role: 'brute', x: 23, y: 21 },
      { enemy: 'mob', role: 'crawler', x: 27, y: 21, delay: 50 },
    ],
    [
      { enemy: 'mob', role: 'crawler', x: 12, y: 21 },
      { enemy: 'mob', role: 'crawler', x: 27, y: 21, delay: 40 },
    ],
  ],
};

/** A2, the Heralds' Tower: cols 52–63, rows 0–21 (roofless); stepping in locks it (gates at cols 51 and 64). */
const HERALDS: ArenaDef = {
  id: 'heralds',
  rect: { x: 52, y: 0, w: 12, h: 22 },
  trigger: 'enter',
  waves: [
    [
      { enemy: 'mob', role: 'ranged', x: 55, y: 5 },
      { enemy: 'mob', role: 'flitter', x: 59, y: 3, delay: 60 },
    ],
    [{ enemy: 'mob', role: 'crawler|flitter', x: 55, y: 11 }],
  ],
};

/** A3, the Champion's List: cols 68–85, rows 5–21; stepping in locks it (gates at cols 67 and 86); the Knight-Errant comes last. */
const CHAMPION: ArenaDef = {
  id: 'champion',
  rect: { x: 68, y: 5, w: 18, h: 17 },
  trigger: 'enter',
  waves: [
    [{ enemy: 'mob', role: 'warden', x: 83, y: 21 }],
    [
      { enemy: 'mob', role: 'elite', x: 77, y: 21 },
      { enemy: 'mob', role: 'crawler', x: 70, y: 21, delay: 120 },
    ],
  ],
};

/** The chamber's rune pillars (painted by the chamber room), the stage manager's sealed pocket, and the prop clusters by id. */
const PROPS: readonly EntityPlacement[] = [
  { id: 'rune-pillar', x: 20, y: 21, props: { broken: 34 } },
  { id: 'rune-pillar', x: 77, y: 21, props: { broken: 30 } },
  { id: 'court-stage', x: 58, y: 25 },
  { id: 'weald-tent', x: 5, y: 21 }, // the champions' camp
  { id: 'weald-tilt-post', x: 16, y: 21 }, // A1's tilt rail
  { id: 'weald-tilt-post', x: 21, y: 21 },
  { id: 'weald-lance-rack', x: 28, y: 21 },
  { id: 'weald-herald-stand', x: 37, y: 21 }, // the plaza
  { id: 'weald-throne', x: 39, y: 14 }, // the royal box
  { id: 'weald-royal-banner', x: 43, y: 14 },
  { id: 'weald-trophy', x: 44, y: 21 },
  { id: 'weald-banner', x: 54, y: 17 }, // A2
  { id: 'weald-target', x: 61, y: 14 },
  { id: 'weald-weapon-rack', x: 71, y: 21 }, // A3
  { id: 'weald-royal-banner', x: 79, y: 14 },
  { id: 'weald-armour-stand', x: 84, y: 21 },
  { id: 'weald-fallen-knight', x: 44, y: 24 }, // the cache (secret)
];

const LEVEL: LevelDef = {
  id: '10D',
  name: "The Champion's Lists",
  shape: 'hub',
  biome: 'court-chamber-d',
  grid: [
    '##################::::#################::::#########.::::::::::.###########::::#################', //  0
    '#################::::::###############::::::########.::::::::::.##########::::::################', //  1
    '################::::::::#############::::::::#######.::::::::::.#########::::::::###############', //  2
    '###############::::::::::###########::::::::::######.::::::::::.########::::::::::##############', //  3
    '##############::::::::::::##########::::::::::######.::::::::::.#######::::::::::::#############', //  4
    '#############::::::::::::::#########::::::::::######.::::::::::.#######::::::::::::#############', //  5
    '##########.l::::::::::::::::l.###.l::::::::::::l.###.======::::.####.l::::::::::::::l.##########', //  6
    '##########..::::::::::::::::..###..::::::::::::..###.::::::::::.####..::::::::::::::..##########', //  7
    '##########..::::::::::::::::..###..::::::::::::..###.::::::P:::.####..::::::::::::::..##########', //  8
    '##########..::::::::::::::::..###..::::::::::::..###.::::======.####..::::::::::::::..##########', //  9
    '##########..::::::::::::::::..###..::::::::::::..###.::::::::::.####..::::::::::::::..##########', // 10
    '##########..::::::::::::::::..###..::::::::::::..###.::::::::::.####..::::::::::::::..##########', // 11
    '##########..::::::::::::::::..###..::::::::::::..###.======:::..####..::::::======::..##########', // 12
    '##########..::..::::::::::::..###..::::::::::::..###..::::::::..####..::..::::::::::..###......#', // 13
    '##########......::::::::......###......:P:k:.....###...:::::P...####......::::::......###......#', // 14
    '##.....###......========......###.....======.....###...::======.####......======......###.l..l.#', // 15
    '##..l..###.......:::::::......###......::::......###.....::.....####.......:::::......###......#', // 16
    '##.....###..........:::.......###................###............####....P.....::.P....###......#', // 17
    '##.S.....!..======..::======..!....=====..=====....!.======.....!..!.======....======.!........#', // 18
    '##.......!....................!....................!............!..!..................!........#', // 19
    '##.......!....................!....................!............!..!..................!........#', // 20
    '##.......!....P..........P....!....P.....c....P....!............!..!..................!..P..E..#', // 21
    '############################################%###################################################', // 22
    '##########################################....##################################################', // 23
    '##########################################u...##################################################', // 24
    '##########################################################.#####################################', // 25
    '################################################################################################', // 26
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    k: { id: 'mob', props: { role: 'ranged', facing: -1 } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  arenas: [LANCERS, HERALDS, CHAMPION],
  notes:
    "Shape: hub, the plaza hall between three walled trial lists (re-cut 2026-12-10 as chambers in the trials' look, " +
    "the user's ask). Landmark: the Champion's List, a stepped pyramid of rune slabs under its broken roof; the royal " +
    "box over the plaza. Signature feature: three kinds of trial list, each a locked hall: the WIDE Lancers' List (a " +
    "flat floor for the charge), the TALL Heralds' Tower (roofless, five tiers of slabs zig-zagging up the sky, no " +
    "ladders), the OPEN Champion's List against the Knight-Errant; seals 3–5 in the plaza between. Secret: % in the " +
    'plaza floor (an urn). Target 90–120 s.',
};

export default LEVEL;
