/**
 * 10♠ "The Hollow Choir" (P3-SP-T20). Shape: hub, the cathedral crossing under its shattered dome with three trials
 * off it. Grid 94×32 (large bucket). The rank-10 setup (DESIGN_BIBLE §6.1, The Crucible): three locks, the last against
 * the Elite, the Hollow Reaper; the other seals lie between. Combat first (the user, 2026-12-08): three kinds of
 * trial room (the WIDE nave, the TALL bell tower, the OPEN choir), each a flat fighting floor; ladders for every
 * climb; no jump in the route.
 *
 * Beats: drop into the crossing (seals 1–2, a sentinel slot and a flitter slot) → any order: west through the nave
 * passage (seal 3) into the nave, its far seal slams the gate: a brute, then a crawler and an acolyte; up the
 * crossing's ladder to the tower passage (seal 4) and the bell tower, its gallery seal locks it: two fliers, then an
 * acolyte; east into the choir, its far seal locks it: two crawlers, then the Hollow Reaper → back to the crossing
 * and down the ladder to the index gate's alcove (outside every lock).
 *
 * Threat (§6.1, budget 28): the crossing a sentinel and a flitter slot; the nave waves a brute, then a crawler and a
 * ranged slot; the tower waves two flitters, then a ranged slot; the choir waves two crawlers, then the Hollow Reaper
 * (8, the set piece). Secret: the cantor's niche behind the nave's west wall (an urn).
 */
import type { ArenaDef, LevelDef } from '../../../schema/index.ts';

/** The nave (WIDE): cols 4–33, rows 14–23; its far seal (8, 23) locks it; the gate at col 34 (rows 18–23). */
const NAVE: ArenaDef = {
  id: 'nave',
  rect: { x: 4, y: 14, w: 30, h: 10 },
  trigger: 'seal',
  sealAt: { x: 8, y: 23 },
  waves: [
    [{ enemy: 'mob', role: 'brute', x: 29, y: 23 }],
    [
      { enemy: 'mob', role: 'crawler', x: 6, y: 23 },
      { enemy: 'mob', role: 'ranged', x: 30, y: 23, delay: 30 },
    ],
  ],
};

/** The bell tower (TALL): cols 14–32, rows 1–12; the gallery seal (29, 5) locks it; the gate at col 33 (rows 8–12). */
const TOWER: ArenaDef = {
  id: 'tower',
  rect: { x: 14, y: 1, w: 19, h: 12 },
  trigger: 'seal',
  sealAt: { x: 29, y: 5 },
  waves: [
    [
      { enemy: 'mob', role: 'flitter', x: 16, y: 3 },
      { enemy: 'mob', role: 'flitter', x: 31, y: 10, delay: 30 },
    ],
    [{ enemy: 'mob', role: 'ranged', x: 15, y: 12 }],
  ],
};

/** The choir (OPEN): cols 60–91, rows 8–23; its far seal (86, 23) locks it; the gate at col 59 (rows 18–23). The seals stand clear of the Reaper's ink pools (x 61.5, 68.75, 76, 83.25, 90.5; T19). */
const CHOIR: ArenaDef = {
  id: 'choir',
  rect: { x: 60, y: 8, w: 32, h: 16 },
  trigger: 'seal',
  sealAt: { x: 86, y: 23 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 63, y: 23 },
      { enemy: 'mob', role: 'crawler', x: 88, y: 23, delay: 30 },
    ],
    // The Elite among the choir stalls.
    [{ enemy: 'hollow-reaper', role: 'elite', x: 76, y: 23, delay: 30 }],
  ],
};

const LEVEL: LevelDef = {
  id: '10S',
  name: 'The Hollow Choir',
  shape: 'hub',
  grid: [
    '#########################################::::::::::::#########################################', //  0 the shattered dome over the crossing, open to the overcast
    '##############....:::::.....b....########::::::::::::#########################################', //  1 the bell tower (x 14-32): a louvre in its roof, a bell hung under it
    '##############...................########::::::::::::#########################################', //  2
    '##############...................########::::::::::::#########################################', //  3
    '##############...................########::::::::::::#########################################', //  4
    '##############........l......P...########::::::::::::#########################################', //  5 candles, seal 9 on the tower gallery: it locks the tower
    '##############...H===============#####::::::::::::::::::######################################', //  6 the gallery planks and their ladder (x 17)
    '##############...H...............#####::S:::::::::::::::######################################', //  7 'S': Nil drops into the crossing
    '##############...H...............!....::::::::::::::::::####::::::::::::::::::::::::::::::::##', //  8 the tower passage and its gate (x 33) | the choir (x 60-91), roofless
    '##############...H...............!....::::::::::::::::::####::::::::::::::::::::::::::::::::##', //  9
    '##############...H...............!....::::::::::::::::::####::::::::::::::::::::::::::::::::##', // 10
    '##############...H...............!......................####::::::::::::::::::::::::::::::::##', // 11
    '##############...H..P....l.......!.P.l.........f........####::::::::::::::::::::::::::::::::##', // 12 the tower floor: seal 8, candles | the tower passage: seal 4, candles | a flitter slot in the crossing
    '######################################H.................####::::::::::::::::::::::::::::::::##', // 13 the crossing's ladder up to the tower passage (x 38)
    '####..............................####H.................####::::::::::::::::::::::::::::::::##', // 14 the nave (x 4-33)
    '####..............................####H.................####................................##', // 15
    '####..............................####H.................####................................##', // 16
    '####..............................####H.................####................................##', // 17
    '####..............................!...H....................!................................##', // 18 the nave's gate (x 34) | the choir's gate (x 59)
    '####..............................!...H....................!................................##', // 19
    '####..............................!...H....................!................................##', // 20
    '...%..............................!...H....................!................................##', // 21 the cantor's niche behind a cracked wall (%)
    '...%..............................!...H....................!................................##', // 22
    'lu.%.l..P.....l......P.....l......!.P.H..P...l.....t.P.l...!..l...P.........l.........P...l.##', // 23 the niche: candles, an urn | the nave: seal 5 locks it, seal 6 | the nave passage: seal 3 | the crossing: seal 1, candles, a sentinel slot, seal 2 | the choir: seal 7, seal 10 locks it
    '###########################################H##################################################', // 24 the ladder down to the gate's alcove (x 43)
    '###########################################H.......###########################################', // 25
    '###########################################H.......###########################################', // 26
    '###########################################H.......###########################################', // 27
    '###########################################H.......###########################################', // 28
    '###########################################H.l..E..###########################################', // 29 'E' the index gate in its alcove under the crossing
    '##############################################################################################', // 30
    '##############################################################################################', // 31
  ],
  legend: {
    f: { id: 'mob', props: { role: 'flitter' } },
    t: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    l: 'lantern',
    u: 'urn',
    b: { id: 'bell', props: { ceiling: true, hang: 2 } },
  },
  arenas: [NAVE, TOWER, CHOIR],
  notes:
    'Shape: hub, the cathedral crossing under its shattered dome. Landmark: the choir stalls where the Hollow Reaper ' +
    'waits. Signature feature: three kinds of trial room off the crossing, the WIDE nave (a brute), the TALL bell ' +
    'tower (fliers on its two floors), the OPEN roofless choir (the Reaper), each locked by its far seal. Route: S → ' +
    'the crossing (seals 1–2) → the nave passage (seal 3) → the nave (seal 5 locks it, seal 6) → the ladder → the tower ' +
    'passage (seal 4) → the tower (seal 8, seal 9 locks it) → the choir (seal 7, seal 10 locks it: the Hollow Reaper) → ' +
    'the alcove ladder → the index gate. Secret: % at the nave\'s west end (the cantor\'s niche: an urn). ' +
    'Target 90–120 s.',
};

export default LEVEL;
