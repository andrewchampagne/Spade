/**
 * 4♠ "The Cloister of Scythes" (P3-SP-T08). Shape: hollow, the roofless pearl cloister open to the overcast sky.
 * Grid 47×25 (small bucket). The rank-4 setup (DESIGN_BIBLE §6.1, The Ambush): seal 3, on the broken saint's plinth in
 * the garth, slams both gates and the cloister fills in two waves. Introduces the ranged foe (the Scythe Acolyte).
 *
 * Beats: drop into the west walk → through the west gate into the arcade → the ladder up to the west gallery (seal 1;
 * the first bell rings just off its edge) → the ladder up to the west high alcove → the acolytes' bridge, pearl planks
 * across the garth with an acolyte on them and three bells over them → the east high alcove (seal 2) → drop through
 * the planks to the plinth (seal 3: the gates slam; wave 1, a crawler and an acolyte at the two ends of the floor; wave
 * 2, a flier under the bridge and another acolyte) → the gates open → the east walk (seal 4) → the index gate. Every
 * climb is a ladder (the galleries x 10 and x 36, the alcoves x 9 and x 37); the only jump is onto the plinth (3 up);
 * no ropes (the user: "make sure theres no ropes anywhere, and no super precise jumps/puzzles"). The plinth splits the
 * floor, so a flat scythe never crosses it: cover. The bells hang from three flat-bottomed cumulus adrift over the
 * bridge, their tops three tiles over the planks: ring them, or pogo off them over an acolyte's scythe; never
 * required. Secret: the west alcove's back wall is cracked (`%`), a reliquary niche behind it (an urn, candles).
 *
 * Threat (§6.1, budget 10, the waves counted): the bridge acolyte (ranged 2) and a crawler slot before the lock; wave
 * 1 a crawler slot and a ranged slot; wave 2 a flitter slot (the Wraith 1.5 or the Archangel 2.5) and a ranged slot:
 * mean 10.5, 9.5–11.5 per roll. Every enemy is a mob slot.
 */
import type { ArenaDef, LevelDef } from '../../../schema/index.ts';

/**
 * The cloister, grid tiles: cols 9–37, rows 0–21. Trigger: seal 3 on the plinth at (23, 18). Gates ('!'): the west
 * doorway at col 8 and the east doorway at col 38 (rows 18–21), just outside the rect. They stand open until seal 3
 * breaks.
 */
const CLOISTER: ArenaDef = {
  id: 'cloister',
  rect: { x: 9, y: 0, w: 29, h: 22 },
  trigger: 'seal',
  sealAt: { x: 23, y: 18 },
  waves: [
    // Wave 1: a crawler slot in the west arcade, an acolyte in the east arcade a beat later (the plinth between them).
    [
      { enemy: 'mob', role: 'crawler', x: 12, y: 21 },
      { enemy: 'mob', role: 'ranged', x: 34, y: 21, delay: 30 },
    ],
    // Wave 2: a flier under the east end of the bridge, an acolyte in the west arcade a beat later.
    [
      { enemy: 'mob', role: 'flitter', x: 29, y: 15 },
      { enemy: 'mob', role: 'ranged', x: 12, y: 21, delay: 30 },
    ],
  ],
};

const LEVEL: LevelDef = {
  id: '4S',
  name: 'The Cloister of Scythes',
  shape: 'hollow',
  grid: [
    '#################:::::::::::::#################', //  0 cumulus over the alcoves; the sky window over the garth
    '#################:::::::::::::#################', //  1
    '################:::::::::::::::################', //  2
    '###############:::::::###:::::::###############', //  3 three flat-bottomed cumulus adrift over the bridge
    '###############:::#::#####::#:::###############', //  4
    '###############::###:#####:###::###############', //  5
    '##############::::b::::b::::b::::##############', //  6 three bells hung from their bellies (hang 3): their tops 3 tiles over the planks
    '##############:::::::::::::::::::##############', //  7
    '#########......:::::::::::::::::......#########', //  8
    '#########......:::::::::::::::::......#########', //  9
    '#####...%......:::::::::::::::::......#########', // 10
    '#####lu.%......::::::::::::r::::.l.P..#########', // 11 the reliquary niche behind the cracked wall (%): an urn, candles | the west high alcove | an acolyte on the bridge | the east high alcove: candles, seal 2
    '#########H#####=================#####H#########', // 12 the alcoves' floors; the acolytes' bridge (one-way planks: drop through to the garth); ladders up from the galleries (x 9, x 37)
    '#########H.....:::::::::::::::::.....H#########', // 13
    '#########H.....:::::::::::::::::.....H#########', // 14
    '#########H.....:::::::::::::::::.....H#########', // 15
    '#########H.l.P.:::::::::::::::::..l..H#########', // 16 the west gallery: candles, seal 1 | the east gallery: candles
    '.......###H####:::::::::::::::::####H###.......', // 17 the galleries' floors; ladders up from the arcades (x 10, x 36)
    '..S.....!.H...#::::::l:P:l::::::#...H.!........', // 18 'S' | the west gate (x 8) | seal 3 on the saint's plinth, between candles: it locks the cloister | the east gate (x 38)
    '........!.H....::::::#####::::::....H.!........', // 19
    '........!.H....::::::#####::::::....H.!........', // 20
    '....l...!.H....::::::#####:::c::....H.!..lP..E.', // 21 the west walk | the arcades and the garth: a crawler | the east walk: seal 4, 'E' the index gate
    '###############################################', // 22
    '###############################################', // 23
    '###############################################', // 24
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    r: { id: 'mob', props: { role: 'ranged' } },
    l: 'lantern',
    u: 'urn',
    b: { id: 'bell', props: { ceiling: true, hang: 3 } },
  },
  arenas: [CLOISTER],
  notes:
    'Shape: hollow, the roofless pearl cloister under the open sky. Landmark: the broken saint\'s plinth in the garth, ' +
    'candles at its corners and seal 3 on it. Signature feature: pogo bells hung from cumulus adrift over the ' +
    'acolytes\' bridge, over solid planks and never required (ring them, or vault an acolyte\'s scythe off them). ' +
    'Route: S → the west gate → the arcade ladder → the west gallery, seal 1 → the alcove ladder → the bridge (an ' +
    'acolyte; the bells) → the east alcove, seal 2 → drop through the planks → the plinth, seal 3 locks the cloister (2 ' +
    'rolled waves; the plinth is cover from the flat scythes) → the east gate → seal 4 → the index gate. Every climb is ' +
    'a ladder. Secret: % at the back of the west alcove (the reliquary niche: an urn). Target 40–60 s.',
};

export default LEVEL;
