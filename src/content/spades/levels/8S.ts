/**
 * 8♠ "The Reapers' Nave" (P3-SP-T17). Shape: hollow, the roofless cathedral nave under the overcast. Grid 90×30
 * (large bucket). The rank-8 setup (DESIGN_BIBLE §6.1, The Siege): brutes and wardens hold clusters of seals.
 * Introduces the brute (the Scythebearer). Combat first (the user, 2026-12-08): one long flat nave floor the camera
 * holds, the vault's ribs hanging overhead (never on the floor), ladders to the galleries and the undercroft; no jump
 * in the route.
 *
 * Beats: the narthex (a warden slot holds seal 2; seal 1 on the west triforium) → bay 2 (a sentinel slot) → the
 * crossing under the open sky (the Scythebearer between seals 3 and 4; its sweep cuts away the cloud ledges) → the
 * ladders down to the undercroft (a brute slot and a crawler slot hold seals 5 and 6) → the east triforium (seal 7,
 * an acolyte slot) → the chancel behind the rood screen: seal 8 slams its gates, two waves (the last a warden) → the
 * apse and the index gate.
 *
 * Threat (§6.1, budget 22): a warden slot (3), a sentinel slot (2.5), the Scythebearer (4, set piece), a brute slot
 * (4), a crawler slot, a ranged slot (2), the chancel's waves (a crawler and a flitter slot, then a warden slot).
 * Secret: the ossuary behind the undercroft's west wall (an urn).
 */
import type { ArenaDef, LevelDef } from '../../../schema/index.ts';

/** The chancel: cols 72–81, rows 5–19; seal 8 at (77, 19); gates at cols 71 and 82 (rows 14–19). */
const CHANCEL: ArenaDef = {
  id: 'chancel',
  rect: { x: 72, y: 5, w: 10, h: 15 },
  trigger: 'seal',
  sealAt: { x: 77, y: 19 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 73, y: 19 },
      { enemy: 'mob', role: 'flitter', x: 80, y: 10, delay: 30 },
    ],
    [{ enemy: 'mob', role: 'warden', x: 80, y: 19 }],
  ],
};

const LEVEL: LevelDef = {
  id: '8S',
  name: "The Reapers' Nave",
  shape: 'hollow',
  grid: [
    '####################################::::::::::::::::::####################################', //  0 the roofless crossing open to the overcast (the rose window's broken ring)
    '####################################::::::::::::::::::####################################', //  1
    '####################################::::::::::::::::::####################################', //  2
    '####################################::::::::::::::::::####################################', //  3
    '####################################::::::::::::::::::####################################', //  4
    '############################::::##:::::::::::::::::::::::##:::##########..........#....###', //  5 the outer bays' lower vault
    '############################::::##:::::::::::::::::::::::##:::##########..........#....###', //  6
    '###...............##........::::##:::::::::::::::::::::::##:::........##..........#....###', //  7 the vault's hanging ribs (x 18, 32, 57, 70): they never reach the floor
    '###...............##........::::##:::::::::::::::::::::::##:::........##..........#....###', //  8
    '###.........................::::::::::::::::::::::::::::::::::.........#..........#....###', //  9
    '###....................................................................#..........#....###', // 10
    '###.l...P....................................................l..P..r...#..........#....###', // 11 the west triforium: candles, seal 1 | the east triforium: candles, seal 7, an acolyte slot
    '###==========H............................................H============#..........#....###', // 12 triforium planks and their ladders (x 13, x 58) | the chancel (x 72-81) and the apse (x 83-86)
    '###..........H............................................H............#..........#....###', // 13
    '###..........H............................................H............!..........!....###', // 14 the rood screens' gates (x 71, x 82)
    '###..........H............................................H............!..........!....###', // 15
    '###.S........H...............................l............H............!..........!....###', // 16 'S': Nil drops into the narthex under the west triforium
    '###..........H.......................----........----.....H............!..........!....###', // 17 cloud ledges in the crossing: the Scythebearer's sweep cuts them away
    '###..........H............................................H............!..........!....###', // 18
    '###..l.....k.H..P......l..t............P....B.....P.......H............!..l..P..l.!..E.###', // 19 the narthex: candles, a warden slot, seal 2 | bay 2: candles, a sentinel slot | the crossing: seal 3, the Scythebearer, seal 4 | the chancel: seal 8 between candles locks it | 'E' the index gate in the apse
    '##################################H####################H##################################', // 20 the nave floor; ladders down to the undercroft (x 34, x 55)
    '##################################H####################H##################################', // 21
    '##################################H....................H##################################', // 22 the undercroft under the crossing
    '##################################H....................H##################################', // 23
    '#############################....%H....................H##################################', // 24 the ossuary behind a cracked wall (%)
    '#############################....%H....................H##################################', // 25
    '#############################....%H....................H##################################', // 26
    '#############################.ul.%H....P....lx....P.c..H##################################', // 27 the ossuary: an urn, candles | the undercroft: seal 5, candles, a brute slot, seal 6, a crawler slot
    '##########################################################################################', // 28
    '##########################################################################################', // 29
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    r: { id: 'mob', props: { role: 'ranged' } },
    t: { id: 'mob', props: { role: 'sentinel' } },
    k: { id: 'mob', props: { role: 'warden', facing: -1 } },
    x: { id: 'mob', props: { role: 'brute' } },
    B: { id: 'scythebearer', props: { role: 'brute', facing: -1, variant: 'reaper' } }, // the reaper's sweep cuts the crossing's cloud ledges (T16 review)
    l: 'lantern',
    u: 'urn',
  },
  arenas: [CHANCEL],
  notes:
    'Shape: hollow, the roofless cathedral nave. Landmark: the crossing open to the overcast where the rose window ' +
    'broke. Signature feature: the Scythebearer holds the crossing\'s seals on the widest floor of the suit, its sweep ' +
    'cutting away the cloud ledges it touches. The Siege: four clusters, each held: the narthex (a warden slot), the ' +
    'crossing (the Scythebearer), the undercroft (a brute slot), the chancel (a lock: 2 waves, the last a warden). ' +
    'Route: S → seal 1 (west triforium) → seal 2 → the crossing (seals 3–4) → the undercroft (seals 5–6) → the east ' +
    'triforium (seal 7) → the chancel (seal 8 locks it) → the apse and the index gate. Secret: % at the undercroft\'s ' +
    'west end (the ossuary: an urn). Target 60–90 s.',
};

export default LEVEL;
