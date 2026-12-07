/**
 * 10♦ "The Champion's Lists" (P3-DI-T10; re-cut open in T30, the user: "make it more open, i want to be fighting
 * multiple enemies at once ... an open epic layout"). Shape: hub, the tourney's open plaza between three trial lists,
 * all under the open dusk. Grid 96×22 (large bucket). The rank-10 setup (DESIGN_BIBLE §6.1, The Crucible): 3 arena
 * locks, the last against the Knight-Errant (the Elite); the other seals lie between.
 *
 * Beats: the champions' camp → A1, the Lancers' List (wide and flat: stepping in locks it; a Lancer Knight's charge
 * with a Squire, then two Squires from both ends; seals 1–2) → the plaza (seals 3–5, the royal box and its archer, a
 * Squire) → A2, the Heralds' Tower (three tiers and ladders: an archer up top and a War Hawk, then a slot; seals 6–7)
 * → the passage → A3, the Champion's List (a Shieldbearer, then the Knight-Errant and a Squire; seals 8–9) → seal 10
 * in the gate court and the index gate. Every list is walled to the grid's top, so the lock holds under the open sky.
 * Secret: the plaza's floor is cracked ('%'): a cache (an urn).
 *
 * Threat (§6.1, budget 28): plaza 1 + 2; A1 1 + 4, 1 + 1; A2 2 + 1.5, 1–1.5; A3 3, 8 + 1: 26.5–27. All mob slots.
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** A1, the Lancers' List: cols 9–30; stepping in locks it; the camp gate (col 8) and the plaza gate (col 31) slam. */
const LANCERS: ArenaDef = {
  id: 'lancers',
  rect: { x: 9, y: 0, w: 22, h: 18 },
  trigger: 'enter',
  waves: [
    [
      { enemy: 'mob', role: 'brute', x: 26, y: 17 },
      { enemy: 'mob', role: 'crawler', x: 29, y: 17, delay: 50 },
    ],
    [
      { enemy: 'mob', role: 'crawler', x: 11, y: 17 },
      { enemy: 'mob', role: 'crawler', x: 28, y: 17, delay: 40 },
    ],
  ],
};

/** A2, the Heralds' Tower: cols 51–64; stepping in locks it (gates at cols 50 and 65). */
const HERALDS: ArenaDef = {
  id: 'heralds',
  rect: { x: 51, y: 0, w: 14, h: 18 },
  trigger: 'enter',
  waves: [
    [
      { enemy: 'mob', role: 'ranged', x: 55, y: 5 },
      { enemy: 'mob', role: 'flitter', x: 60, y: 2, delay: 60 },
    ],
    [{ enemy: 'mob', role: 'crawler|flitter', x: 58, y: 9 }],
  ],
};

/** A3, the Champion's List: cols 69–89; stepping in locks it (gates at cols 68 and 90); the Knight-Errant comes last. */
const CHAMPION: ArenaDef = {
  id: 'champion',
  rect: { x: 69, y: 0, w: 21, h: 18 },
  trigger: 'enter',
  waves: [
    [{ enemy: 'mob', role: 'warden', x: 86, y: 17 }],
    [
      { enemy: 'mob', role: 'elite', x: 80, y: 17 },
      { enemy: 'mob', role: 'crawler', x: 72, y: 17, delay: 120 },
    ],
  ],
};

/** Prop clusters, by id (drawn by the biome view). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-tent', x: 6, y: 17 }, // the champions' camp
  { id: 'weald-tilt-post', x: 17, y: 17 }, // A1's tilt rail
  { id: 'weald-tilt-post', x: 22, y: 17 },
  { id: 'weald-lance-rack', x: 29, y: 17 },
  { id: 'weald-herald-stand', x: 35, y: 17 }, // the plaza
  { id: 'weald-throne', x: 38, y: 11 }, // the royal box
  { id: 'weald-royal-banner', x: 43, y: 11 },
  { id: 'weald-trophy', x: 47, y: 17 },
  { id: 'weald-banner', x: 54, y: 13 }, // A2
  { id: 'weald-target', x: 63, y: 9 },
  { id: 'weald-weapon-rack', x: 71, y: 17 }, // A3
  { id: 'weald-royal-banner', x: 79, y: 17 },
  { id: 'weald-armour-stand', x: 88, y: 17 },
  { id: 'weald-fallen-knight', x: 46, y: 20 }, // the cache (secret)
];

const LEVEL: LevelDef = {
  id: '10D',
  name: "The Champion's Lists",
  shape: 'hub',
  grid: [
    '#########::::::::::::::::::::::#::::::::::::::::::#::::::::::::::####:::::::::::::::::::::######', //  0 A1, the Lancers' List | the plaza | A2, the Heralds' Tower | A3, the Champion's List: all open dusk, walled to the top
    '#########::::::::::::::::::::::#::::::::::::::::::#::::::::::::::####:::::::::::::::::::::######', //  1
    '#########::::::::::::::::::::::#::::::::::::::::::#::::::::::::::####:::::::::::::::::::::######', //  2
    '#########::::::::::::::::::::::#::::::::::::::::::#::::::::::::::####:::::::::::::::::::::######', //  3
    '#########::::::::::::::::::::::#::::::::::::::::::#::::::::::::::####:::::::::::::::::::::######', //  4
    '#########::::::::::::::::::::::#::::::::::::::::::#::P:::::::::::####:::::::::::::::::::::######', //  5 A2's top tier: seal 7
    '#########::::::::::::::::::::::#::::::::::::::::::#========H=::::####:::::::::::::::::::::######', //  6 A2's top tier and its ladder
    '#########::::::::::::::::::::::#::::::::::::::::::#::::::::H:::::####:::::::::::::::::::::######', //  7
    '#########::::::::::::::::::::::#::::::::::::::::::#::::::::H:::::####:::::::::::::::::::::######', //  8
    '#########::::::::::::::::::::::#::::::::::::::::::#::::::::H::P::####:::::::::::::::::::::######', //  9 A2's middle tier: seal 6
    '#########::::::::::::::::::::::#::::::::::::::::::#::::=H========####:::::::::::::::::::::######', // 10 A2's middle tier and its ladder
    '#########::::::::::::::::::::::#::::::::P:k:::::::#:::::H::::::::####:::::::::::::::::::::######', // 11 the royal box: seal 4, an archer slot
    '#########::::::::::::::::::::::#:::::===H====:::::#:::::H::::::::####:::::::::::::::::::::#.....', // 12 the royal box (one-way), its ladder | the gate court
    '#########::::::::::::::::::::::#::::::::H:::::::::#:l:::H::::::::####:::::::::::::::::::::#.....', // 13
    '........!::::::::::::::::::::::!::::::::H:::::::::!=H======::::::!..!:::::::::::::::::::::!.....', // 14 the camp | the gates (x 8, 31, 50, 65, 68, 90) | A2's low tier
    '........!::::::::::::::::::::::!::::::::H:::::::::!:H::::::::::::!..!:::::::::::::::::::::!.....', // 15
    '..S.....!::::::::::::::::::::::!::::::::H:::::::::!:H::::::::::::!..!:::::::::::::::::::::!.....', // 16 'S'
    '....l...!:::::P::::::::::P::::l!:lP:c:::H::::::P:l!:H:::::::::::l!.l!:l::P:::::::::::P:::l!.P.E.', // 17 A1: seals 1, 2 | the plaza: seals 3, 5, a Squire slot | A3: seals 8, 9 | seal 10, E the index gate
    '#############################################%##################################################', // 18 the cracked plaza floor
    '############################################...#################################################', // 19
    '############################################u..#################################################', // 20 the cache (urn)
    '################################################################################################', // 21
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
    "Shape: hub, the open plaza between three trial lists. Landmark: the Champion's List under the open sky, the " +
    "royal box over the plaza. Signature feature: three kinds of trial list, each walled to the sky so its lock holds: " +
    "the WIDE Lancers' List, the TALL Heralds' Tower (three tiers and ladders), the OPEN Champion's List against the " +
    'Knight-Errant; seals 3–5 in the plaza between. Secret: % in the plaza floor (an urn). Target 90–120 s.',
};

export default LEVEL;
