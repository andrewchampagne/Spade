/**
 * 5♠ "The Belfry Stair" (P3-SP-T11). Shape: terraces, a ruined bell stair stepping down the cloud cliff west to east.
 * Grid 70×28 (medium bucket). The rank-5 setup (DESIGN_BIBLE §6.1, Trapwork): the biome's traps worked into fights.
 * Introduces the sentinel (Gloom Totem, Mourning Angel). The user (2026-12-08): "make sure the levels are more focused
 * on fighting enemies and less on navigating messy jumps": four flat landings, each a fight, joined by plain drops
 * (a ladder back up at every step), no jump in the route.
 *
 * Beats: drop into the bell gate (A) → a sentinel slot stands between Nil and seal 1 (the role taught alone) → drop
 * into the great belfry (B): the Mourning Angel by the great bell, a strip of dissolving cloud over a shallow dip
 * before it (no hazard below: its 2.5-tile shove can land you there, a hop out; T12 review), bait its cleave and punish
 * the stuck sword, seal 2 past it → the ladder up to the
 * ringers' gallery (seal 3, an acolyte slot) → drop into the ringers' hall (C): seal 4 slams both gates, two waves →
 * the gate yard under the open sky (D): seal 5, a crawler slot, the index gate.
 *
 * Threat (§6.1, budget 13): a sentinel slot (2.5), the Mourning Angel (2.5, set piece), a ranged slot (2), wave 1 a
 * crawler and a flitter slot, wave 2 a ranged slot and a half-chance crawler, a crawler slot in the yard.
 * Secret: the reliquary niche under the bell gate's floor, its cracked wall facing the belfry ladder (an urn).
 */
import type { ArenaDef, LevelDef } from '../../../schema/index.ts';

/** The ringers' hall (C): cols 39–54, rows 10–19. Seal 4 at (47, 19) locks it; gates at col 38 (rows 10–14) and col 55 (rows 15–19). */
const RINGERS: ArenaDef = {
  id: 'ringers-hall',
  rect: { x: 39, y: 10, w: 16, h: 10 },
  trigger: 'seal',
  sealAt: { x: 47, y: 19 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 41, y: 19 },
      { enemy: 'mob', role: 'flitter', x: 51, y: 13, delay: 30 },
    ],
    [
      { enemy: 'mob', role: 'ranged', x: 52, y: 19 },
      { enemy: 'mob', role: 'crawler', x: 42, y: 19, delay: 40, chance: 0.5 },
    ],
  ],
};

const LEVEL: LevelDef = {
  id: '5S',
  name: 'The Belfry Stair',
  shape: 'terraces',
  grid: [
    '#::::::###############################################################', //  0 a sky window over the drop-in
    '#::::::###############################################################', //  1
    '#::::::###############################################################', //  2
    '::::::::::::::::######################################################', //  3 A, the bell gate: its broken roof open to the sky
    ':::S::::::::::::::::::::::::::::::::::################################', //  4 'S' | B, the great belfry, under its roof (row 3)
    '................::::::::::g:::::::::::################################', //  5 the great bell hung from the belfry roof
    '................::::::::::::::::::::::################################', //  6
    '................::::::::::::::::::::::################################', //  7
    '................:::::::::::::::P:l:r::################################', //  8 the ringers' gallery: seal 3, candles, an acolyte slot
    '.....l...t...P................=======H######::::::####################', //  9 A: candles, a sentinel slot, seal 1 | the gallery planks and their ladder (x 37) | C's broken roof light
    '################H....................H!.....::::::.....###::::::::::::', // 10 the ladder back up to A (x 16) | C's west gate (x 38) | D, the gate yard, open sky
    '################H....................H!................###::::::::::::', // 11
    '############...%H....................H!................###::::::::::::', // 12 the reliquary niche behind the cracked wall (%)
    '############...%H....................H!................###::::::::::::', // 13
    '############lu.%H.l.........m....P...H!................###::::::::::::', // 14 the niche: candles, an urn | B: candles, the Mourning Angel, seal 2
    '###################----################H...............!::::::::::::::', // 15 dissolving cloud before the angel | the ladder back up to B (x 39) | C's east gate (x 55)
    '###################....################H...............!::::::::::::::', // 16 a shallow dip under the cloud (no mire: the angel's shove can land you here)
    '#######################################H...............!::::::::::::::', // 17
    '#######################################H...............!::::::::::::::', // 18
    '#######################################H..l....P....l..!::::::::::::::', // 19 C, the ringers' hall: seal 4 between candles locks it
    '########################################################H:::::::::::::', // 20 the ladder back up to C (x 56)
    '########################################################H:::::::::::::', // 21
    '########################################################H:::::::::::::', // 22
    '########################################################H:::::::::::::', // 23
    '########################################################H:l:P::c::E::l', // 24 D: candles, seal 5, a crawler slot, 'E' the index gate
    '######################################################################', // 25
    '######################################################################', // 26
    '######################################################################', // 27
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    r: { id: 'mob', props: { role: 'ranged' } },
    t: { id: 'mob', props: { role: 'sentinel' } },
    m: { id: 'mourning-angel', props: { role: 'sentinel', facing: -1 } },
    l: 'lantern',
    u: 'urn',
    g: { id: 'bell', props: { ceiling: true, hang: 1 } },
  },
  arenas: [RINGERS],
  notes:
    'Shape: terraces, a ruined bell stair stepping down the cloud cliff. Landmark: the great belfry, its great bell ' +
    'hung by the Mourning Angel. Signature feature: the Mourning Angel guards the belfry floor behind a strip of ' +
    'dissolving cloud over a shallow dip: bait its cleave, punish the stuck sword. Route: S → the ' +
    'bell gate (a sentinel slot, seal 1) → drop → the great belfry (the Mourning Angel, seal 2) → the gallery ladder ' +
    '(seal 3, an acolyte slot) → drop → the ringers\' hall (seal 4 locks it: 2 waves) → drop → the gate yard (seal 5) → ' +
    'the index gate. Four flat landings, plain drops, a ladder back up at every step; no jump in the route. Secret: % ' +
    'in the niche under the bell gate (an urn). Target 45–70 s.',
};

export default LEVEL;
