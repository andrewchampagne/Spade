/**
 * 3♦ "The Falconer's Tower" (P3-DI-T03; theme table row 3). Shape: tower, a climb up the outside of the ruined
 * falconers' tower and a fall down its hollow core. Grid 32×36 (small bucket), ≈ 520 air. The rank-3 setup
 * (DESIGN_BIBLE §6.1, The Ascent): a vertical climb past the seals, then a chute to the exit. New role: the War Hawk
 * (flitter).
 *
 * Beats (up the west face, over the top, down the core):
 * 1. The clearing floor: 'S' drops in by a torch and a falconer's perch. Through the mews door the index gate
 *    already shows, dark, in the tower's ground hall (a Squire patrols there): the goal is set before the climb.
 * 2. The climb, in alternating pitches: a vine up the tower face (vine 1, from the floor) → jump west onto ledge L1
 *    on the forest wall (seal 1, a torch) → hop onto corbel L2 → vine 2 → jump west onto L3 (seal 2, a Squire) → hop
 *    onto corbel L4 → vine 3 to the top. No pitch can be skipped by a plain jump (each vine climbs 5+ tiles), and
 *    none is precise: every hop is 3 up and 2 across. War Hawks circle in the open air beside the face; a swoop can
 *    knock Nil off a vine, onto the ledge below, never off the level.
 * 3. The battlements: the jump off vine 3 is caught by the inner parapet, onto the walk where seal 3 waits under
 *    the open sky of the broken roof.
 * 4. The chute: hop the parapet into the hollow core and fall: a perch beam breaks the fall halfway, then the mews
 *    hall and the index gate (3 over ♦), lit by its torch.
 * Secret: the hall's east wall is cracked '%' (3 hits); behind it the falconer's cache (an urn).
 *
 * Threat (§6.1, budget 7, rolled): crawler slots ×3 (3), flitter slots ×2 (3), one crawler|flitter slot (1 or 1.5):
 * 7 or 7.5 per roll. All six enemies are mob slots.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn with the biome kit's props). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-perch', x: 6, y: 32 }, // a falconer's perch with a hooded hawk by the drop-in
  { id: 'weald-banner', x: 10, y: 23 }, // a banner hung under corbel L2
  { id: 'weald-rosebush', x: 2, y: 23 }, // thorn roses on ledge L1
  { id: 'weald-weapon-rack', x: 14, y: 32 }, // inside the mews door
  { id: 'weald-fallen-knight', x: 25, y: 32 }, // the cache (secret), beside the urn
];

const LEVEL: LevelDef = {
  id: '3D',
  name: "The Falconer's Tower",
  shape: 'tower',
  grid: [
    '############:::::::::::#########', //  0
    '###########::::::::::::#########', //  1
    '###########:::::::::::::########', //  2
    '######::::::::::::::::::########', //  3
    '####::::::::::::::::::::########', //  4
    '##::::::::::::#::::::#:#########', //  5
    '##::::::::::lP#::::::#:#########', //  6 seal 3 and a torch on the battlement walk | the core mouth
    '##:::::::::|###......###########', //  7
    '##:::::::::|###......###########', //  8
    '###::::::::|###......###########', //  9
    '###::::::::|###......###########', // 10 vine 3, to the battlements
    '###:::f::::|###......###########', // 11 a War Hawk slot
    '##:::::::::|###......###########', // 12
    '##:::::::::|###......###########', // 13
    '##::::::::::###...===###########', // 14 a perch beam in the core
    '##::::::::::###......###########', // 15
    '##:P::c:l::|###......###########', // 16 seal 2, a Squire slot, a torch on L2
    '#########::|###......###########', // 17 L2: a ledge on the forest wall
    '#########::|###......###########', // 18
    '##:::::::::|###......###########', // 19
    '##:::::::::|###......###########', // 20 vine 2
    '##::::f::::|###===...###########', // 21 a perch beam in the core | a War Hawk slot
    '##:::::::::|###......###########', // 22
    '##::::::::::###......###########', // 23
    '##::::::::::###......###########', // 24
    '##:P::r:l::|###......###########', // 25 seal 1, a crawler-or-flitter slot, a torch on L1
    '#########::|###......###########', // 26 L1: a ledge on the forest wall
    '#########::|###......###########', // 27
    '##:::::::::|###......###########', // 28 vine 1 up the tower face
    '##:::::::::|###........#########', // 29 the core opens into the mews hall
    '##::::::::::...........#....####', // 30
    '##l:::::::::.......l...%....####', // 31 the cracked wall | the cache
    '##:S:::::c::.....c...E.%..u.####', // 32 'S' | a Squire slot | the mews door | a Squire slot | 'E' the index gate | the urn
    '################################', // 33
    '################################', // 34
    '################################', // 35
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
    "Shape: tower. Landmark: the ruined falconers' tower, its mews door, perch beams and broken roof open to the " +
    "dusk. Signature feature: vines up the tower's west face, climbed in pitches between forest-wall ledges and " +
    'corbels while War Hawks circle in the open air beside it; the hollow core is the chute back down. Route: S → see ' +
    'the gate through the mews door → vine 1 → L1 (seal 1) → L2 → vine 2 → L3 (seal 2) → L4 → vine 3 → the battlement ' +
    'walk (seal 3) → over the parapet, down the core (a perch beam) → the mews hall and the index gate. Secret: % in ' +
    "the hall's east wall (the falconer's cache, an urn). Target 30–50 s.",
};

export default LEVEL;
