/**
 * 8♠ "The Reapers' Nave" (P3-SP-T17). Shape: hollow, the roofless cathedral nave in the sky. Grid 90×30 (large
 * bucket). The rank-8 setup (DESIGN_BIBLE §6.1, The Siege): brutes and wardens hold clusters of seals. Introduces the
 * brute (the Scythebearer). Combat first (the user, 2026-12-08: "make sure the levels are more focused on fighting
 * enemies and less on navigating messy jumps"): one long flat nave floor the camera holds, the vault's ribs hanging
 * overhead (never on the floor), ladders to the galleries and the undercroft; no jump in the route.
 *
 * Re-cut 2026-12-10 as a CHAMBER in the Jacks' trial look (the user: "i really like the trial chambers and the art
 * style and level making (and the platforms). can you incorporate those type of levels in the higher numbers (8-10)
 * so that they arent as open like that, but they use a lot of those themes"; `../../court/chamberSpec.ts`): the nave's
 * back wall has fallen to a stepped low wall with piers under the hanging ribs, so the Cloudspire's dawn sky shows over
 * it the whole length; every stone is carved rune ashlar, the triforium planks are floating rune slabs, rune pillars
 * stand on the floor, and one more slab floats over the crossing, up from the cloud ledges. The route is unchanged.
 *
 * Beats: the narthex (a warden slot holds seal 2; seal 1 on the west triforium) → bay 2 (a sentinel slot) → the
 * crossing under the open sky (the Scythebearer between seals 3 and 4; its sweep cuts away the cloud ledges) → the
 * ladders down to the undercroft (a brute slot and a crawler slot hold seals 5 and 6) → the east triforium (seal 7,
 * an acolyte slot) → the chancel behind the rood screen: seal 8 slams its gates, two waves (the last a warden) → the
 * apse and the index gate.
 *
 * Threat (§6.1, budget 22): a warden slot (3), a sentinel slot (2.5), the Scythebearer (4, set piece), a brute slot
 * (4), a crawler slot, a ranged slot (2), the chancel's waves (a crawler and a flitter slot, then a warden slot). The
 * stage manager sealed in the floor (it announces the chamber room) is a hazard (threat 0).
 * Secret: the ossuary behind the undercroft's west wall (an urn).
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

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

/** The nave's rune pillars (painted by the chamber room) and the stage manager. */
const PROPS: readonly EntityPlacement[] = [
  { id: 'rune-pillar', x: 16, y: 19 },
  { id: 'rune-pillar', x: 24, y: 19, props: { broken: 18 } },
  { id: 'rune-pillar', x: 35, y: 19, props: { broken: 8 } },
  { id: 'rune-pillar', x: 56, y: 19, props: { broken: 8 } },
  { id: 'rune-pillar', x: 62, y: 19, props: { broken: 24 } },
  { id: 'court-stage', x: 20, y: 24 },
];

const LEVEL: LevelDef = {
  id: '8S',
  name: "The Reapers' Nave",
  shape: 'hollow',
  biome: 'court-chamber-s',
  grid: [
    '####################################::::::::::::::::::#####################::::###########', //  0
    '####################################::::::::::::::::::#####################::::###########', //  1
    '####################################::::::::::::::::::#####################::::###########', //  2
    '####################################::::::::::::::::::#####################::::###########', //  3
    '####################################::::::::::::::::::#####################::::###########', //  4
    '############################::::##:::::::::::::::::::::::##:::##########.::::::::.#....###', //  5
    '############################::::##:::::::::::::::::::::::##:::##########.::::::::.#....###', //  6
    '###..:::::::::::::##::::::::::::##:::::::::::::::::::::::##:::::::::::##.::::::::.#....###', //  7
    '###..:::::::::::::##::::::::::::##:::::::::::::::::::::::##:::::::::::##.::::::::.#....###', //  8
    '###..:::::::::::::..::::::::::::..:::::::::::::::::::::::..:::::::::::.#.::::::::.#....###', //  9
    '###..:::::::::::::..::::::::::::..:::::::::::::::::::::::..:::::::::::.#.::::::::.#....###', // 10
    '###.l:::P:::::::::..::::::::::::..:::::::::::::::::::::::..::l::P::r::.#.::::::::.#....###', // 11
    '###==========H::....::::::::::::..:::::::::::::::::::::::.H============#...::::...#....###', // 12
    '###..........H......::::::::::::..:::::::::::::::::::::::.H............#...::::...#....###', // 13
    '###..........H..........::::......::::::::======:::::::::.H............!..........!....###', // 14
    '###..........H.......................::::::::::::::::.....H............!..........!....###', // 15
    '###.S........H............................:::l::..........H............!..........!....###', // 16
    '###..........H.......................----........----.....H............!..........!....###', // 17
    '###..........H............................................H............!..........!....###', // 18
    '###..l.....k.H..P......l..t............P....B.....P.......H............!..l..P..l.!..E.###', // 19
    '##################################H####################H##################################', // 20
    '##################################H####################H##################################', // 21
    '##################################H....................H##################################', // 22
    '##################################H....................H##################################', // 23
    '####################.########....%H....................H##################################', // 24
    '#############################....%H....................H##################################', // 25
    '#############################....%H....................H##################################', // 26
    '#############################.ul.%H....P....lx....P.c..H##################################', // 27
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
  entities: [...PROPS],
  arenas: [CHANCEL],
  notes:
    'Shape: hollow, the roofless cathedral nave in the sky (a chamber in the trial look, the user 2026-12-10: its back ' +
    'wall fallen to a stepped low wall under the dawn sky, rune slabs, rune pillars). Landmark: the crossing open to the ' +
    'sky where the rose window ' +
    'broke. Signature feature: the Scythebearer holds the crossing\'s seals on the widest floor of the suit, its sweep ' +
    'cutting away the cloud ledges it touches. The Siege: four clusters, each held: the narthex (a warden slot), the ' +
    'crossing (the Scythebearer), the undercroft (a brute slot), the chancel (a lock: 2 waves, the last a warden). ' +
    'Route: S → seal 1 (west triforium) → seal 2 → the crossing (seals 3–4) → the undercroft (seals 5–6) → the east ' +
    'triforium (seal 7) → the chancel (seal 8 locks it) → the apse and the index gate. Secret: % at the undercroft\'s ' +
    'west end (the ossuary: an urn). Target 60–90 s.',
};

export default LEVEL;
