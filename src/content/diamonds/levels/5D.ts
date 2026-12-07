/**
 * 5♦ "The Headsman's Stair" (P3-DI-T05; re-cut open in T30, the user: "make it more open, i want to be fighting
 * multiple enemies at once ... an open epic layout"). Shape: terraces, the keep's broken stair down the open hillside
 * NW → SE. Grid 72×27 (medium bucket). The rank-5 setup (DESIGN_BIBLE §6.1, Trapwork): a hazard gauntlet from the
 * Weald's traps. Introduces the Ballista.
 *
 * Beats: A, the keep's upper gate (a Squire) → the west tower → B, the axe walk: three pendulum axes hung from the
 * broken wall-walk (open dusk above it) swing in alternating time over a floor with two bramble breaks, two Squires
 * coming through them, seal 1 under the middle axe → the east tower → C1 under the open sky: a Squire, a War Hawk, an
 * archer, seal 2 → C2: a Squire and the Ballista loosing west along the terrace (jump the bolts; each sticks in C1's
 * riser as a ledge back up), seal 3 → D, the foot: the blood bog (seal 4) and the headsman's dais (seal 5, a Squire,
 * a slot) → the index gate. Every drop of 4 has a step back up. Secret: the gate's floor is cracked ('%'): a cache.
 *
 * Threat (§6.1, budget 13): 6 crawler + flitter + ranged + sentinel + crawler|flitter slots: 13–13.5. All mob slots.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** The axe walk's pendulums: hung from the wall-walk's underside, alternating (phase 144 = half a swing). */
const AXES: readonly EntityPlacement[] = [
  { id: 'pendulum', x: 21, y: 5, props: { ceiling: true, length: 4 } },
  { id: 'pendulum', x: 28, y: 5, props: { ceiling: true, length: 4, phase: 144 } },
  { id: 'pendulum', x: 34, y: 5, props: { ceiling: true, length: 4 } },
];

/** Prop clusters, by id (drawn by the biome view). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-banner', x: 8, y: 8 }, // A: the keep's upper gate
  { id: 'weald-royal-banner', x: 12, y: 8 },
  { id: 'weald-weapon-rack', x: 19, y: 9 }, // B: the axe walk
  { id: 'weald-campfire', x: 43, y: 13 }, // C1
  { id: 'weald-tent', x: 49, y: 13 },
  { id: 'weald-target', x: 53, y: 17 }, // C2
  { id: 'weald-gibbet', x: 64, y: 21 }, // D: the foot
  { id: 'weald-headsman-block', x: 66, y: 19 }, // the dais
  { id: 'weald-fallen-knight', x: 3, y: 11 }, // the cache (secret)
];

const LEVEL: LevelDef = {
  id: '5D',
  name: "The Headsman's Stair",
  shape: 'terraces',
  grid: [
    '::::::::::::::####::::::::::::::::::::####::::::::::::::::::::::::::::::', //  0 A: open dusk | the towers' tops | over the wall-walk: open dusk | C and D: open dusk
    '::::::::::::::####::::::::::::::::::::####::::::::::::::::::::::::::::::', //  1
    '::::::::::::::####::::::::::::::::::::####::::::::::::::::::::::::::::::', //  2
    '::::::::::::::####::::::::::::::::::::####::::::::::::::::::::::::::::::', //  3
    '::::::::::::::############################::::::::::::::::::::::::::::::', //  4 the broken wall-walk: three axes hang from it (entities)
    '::::::::::::::....::::::::::::::::::::....::::::::::::::::::::::::::::::', //  5 the passages
    ':::S::::::::::....::::::::::::::::::::....::::::::::::::::::::::::::::::', //  6 'S'
    '::::::::::::::....::::::::::::::::::::....::::::::::::::::::::::::::::::', //  7
    ':::::l::::c:::..l.::::::::::::::::::::....::::::f:::::::::::::::::::::::', //  8 A: a Squire slot | a War Hawk slot over C1
    '###%##############::c::::::P:::::::c::..l.::::::::::::::::::::::::::::::', //  9 the cracked floor over the cache | the axe walk: two Squire slots, seal 1 under the middle axe
    '#....###################^^#####^^#########::::::::::::::::::::::::::::::', // 10 brambles in two breaks
    '#.u..#####################################::::::::::::::::::::::::::::::', // 11
    '###########################################:::::::::::::::::::::::::::::', // 12
    '###########################################:lc:P::k:::::::::::::::::::::', // 13 C1: a Squire, seal 2, an archer
    '####################################################::::::::::::::::::::', // 14
    '####################################################::::::::::::::::::::', // 15
    '#####################################################:::::::::::::::::::', // 16
    '#####################################################:c:P:l:t:::::::::::', // 17 C2: a Squire, seal 3, the Ballista facing west (its bolts stick in the riser: a stair back up)
    '#############################################################:::r:::::::', // 18 a crawler|flitter slot over the bog
    '#############################################################l:::::cP:E:', // 19 the dais: a Squire slot, seal 5, E the index gate
    '##############################################################::::######', // 20
    '##############################################################P:::######', // 21 D: seal 4 in the bog
    '##############################################################~~~~######', // 22 the blood bog
    '########################################################################', // 23
    '########################################################################', // 24
    '########################################################################', // 25
    '########################################################################', // 26
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    f: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    k: { id: 'mob', props: { role: 'ranged', facing: -1 } },
    t: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...AXES, ...PROPS],
  notes:
    "Shape: terraces, down the open hillside NW → SE. Landmark: the keep's broken stair down to the headsman's block " +
    "on its dais. Signature feature: pendulum axes hung from the broken wall-walk over the axe walk (the gauntlet's " +
    "rhythm, open dusk above), brambles in its breaks, the blood bog at the foot; the Ballista's bolts stick as " +
    'ledges back up the terraces. Route: S → A → the axe walk (seal 1) → C1 (seal 2) → C2 (seal 3) → the bog (seal 4) ' +
    "→ the dais (seal 5) → the index gate. Secret: % in the gate's floor (an urn). Target 45–70 s.",
};

export default LEVEL;
