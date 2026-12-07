/**
 * 3♦ "The Falconer's Tower" (P3-DI-T03; re-cut open in T30, the user: "make it more open, i want to be fighting
 * multiple enemies at once ... an open epic layout"). Shape: tower, a ruined falconers' tower standing in the open
 * dusk over a forest gulf. Grid 32×34 (small bucket). The rank-3 setup (DESIGN_BIBLE §6.1, The Ascent): climb past
 * the seals in the open air, then the chute down the tower's hollow core to the gate. Introduces the War Hawk.
 *
 * Beats: drop onto the forest floor, two Squires on you at once → up the west face: window ledge 1, the low cliff ledge,
 * window ledge 2 (seal 1) while two War Hawks circle the open gulf → the long vine from the roof beam: off it west to
 * the cliff ledge (seal 2) and back, then east through the window into the mews (seal 3, a Squire, a slot over the
 * broken roof) → drop down the chute into the gate hall. The hall's door opens on the gulf floor, so a skipped seal
 * is a climb away, never a softlock.
 * Secret: the cliff's foot is cracked ('%'): the falconer's cache (an urn).
 *
 * Threat (§6.1, budget 7): 3 crawler + 2 flitter + 1 crawler|flitter slots: 7–7.5. Every enemy is a mob slot.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn by the biome view). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-rosebush', x: 8, y: 29 }, // the forest floor
  { id: 'weald-fallen-knight', x: 13, y: 29 },
  { id: 'weald-perch', x: 22, y: 7 }, // the mews: the hawks' perch by the chute
  { id: 'weald-royal-banner', x: 17, y: 7 },
  { id: 'weald-weapon-rack', x: 25, y: 29 }, // the gate hall
  { id: 'weald-banner', x: 27, y: 29 },
];

const LEVEL: LevelDef = {
  id: '3D',
  name: "The Falconer's Tower",
  shape: 'tower',
  grid: [
    '::::::::::::::::::::::::::::::::', //  0
    '::::::::::::::::::::::::::::::::', //  1
    '::::::::::::::::::::::::r:::::::', //  2 a crawler|flitter slot over the broken roof
    '::::::::::::::::::::::::::::::::', //  3
    '::::::::::########:::##::#::::::', //  4 the roof beam out over the gulf | the parapet, broken open
    ':::::::::::|::::.........#::::::', //  5 the vine (x 11) | the west window into the mews
    ':::::::::::|::::.........#######', //  6
    '::::::f::::|::::l.P.c....#######', //  7 a War Hawk circling | the mews: seal 3, a Squire slot
    ':::::::::::|:::######...########', //  8 the chute opens in the mews floor
    ':::::::::::|:::######...########', //  9
    '###::::::::|:::######...########', // 10
    '###::::::::|:::######...########', // 11
    '###:P::::::|:::######...########', // 12 seal 2 on the cliff ledge (jump off the vine)
    '#######::::|:::######...########', // 13
    '###::::::::|:::######...########', // 14
    '###:::::f::|:::######...########', // 15 a War Hawk over the gulf
    '###::::::::|:::######...########', // 16
    '###::::::::|:::######...########', // 17
    '###::::::::|:::######...########', // 18
    '###::::::::::::######...########', // 19
    '###::::::::::Pl######...########', // 20 seal 1 on window ledge 2
    '###::::::::##########...########', // 21
    '###::::::::::::######...########', // 22
    '###::::::::::::######...########', // 23
    '########:::::::######...########', // 24 the low cliff ledge
    '###::::::::::::######...########', // 25
    '###:S:::::::c::#...............#', // 26 'S' | a Squire slot on window ledge 1 | the gate hall
    '###::::::::####................#', // 27
    '..%::::::::::::................#', // 28
    'u.%::l::::c::::....l.........E.#', // 29 the cache (urn) | the forest floor (a Squire slot) | E the index gate
    '################################', // 30
    '################################', // 31
    '################################', // 32
    '################################', // 33
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    f: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    "Shape: tower, standing in the open dusk. Landmark: the ruined falconers' tower, its mews and broken roof open to " +
    "the sky. Signature feature: the tower's west face climbed in the open air (window ledges, cliff ledges, the long " +
    'vine from the roof beam) while War Hawks circle the gulf; the hollow core is the chute down to the gate. Route: S ' +
    '→ two Squires → ledges (seal 1) → the vine, the cliff ledge (seal 2) → the mews (seal 3) → the chute → the gate ' +
    "hall. Secret: % at the cliff's foot (an urn). Target 30–50 s.",
};

export default LEVEL;
