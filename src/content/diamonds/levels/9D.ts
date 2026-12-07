/**
 * 9♦ "The Drowned Lists" (P3-DI-T09; theme table row 9). Shape: islands, the flooded tourney ground crossed west →
 * east, island to island over the blood bog under the weald's canopy. Grid 96×30 (large bucket), ≈ 1450 air. The
 * rank-9 setup (DESIGN_BIBLE §6.1, The Nest): every seal is a Squire nest (a seal-pod that hatches Squires while Nil
 * is near; 3 hits break it), one or two on each island.
 *
 * Beats:
 * 1. The champions' pavilions: 'S' drops in by the champion's tent; nest 1 at the island's end.
 * 2. Over the bog (the signature): two banner poles stand in the flood, wrapped in fallen banners (vines): pole to
 *    pole to the lists, a War Hawk diving at the swing. A miss is the bog (a heart, back on the last island).
 * 3. The tilt yard (flooded lists): the Lancer Knight charges the 12-tile lane; the tilt barrier's rail (one-way)
 *    is the way over the charge, and its solid end posts stop the lance (stuck 1 s: the punish). Nests 2 and 3
 *    outside the posts, a Squire in the lane.
 * 4. A third pole to the royal stand (the landmark): up its tiers (archers on two of them) to the royal box, the
 *    king's Ballista turning on the lists below. Nest 4 on the bottom tier, nest 5 in the box.
 * 5. Off the box's back: the long pole down to the islet (a drowned pavilion; nest 6), a War Hawk over the gap, then
 *    the vine hanging from the heralds' booth up its lip.
 * 6. The heralds' booth: a Shieldbearer and the second Ballista (facing the stand; its bolts stick in the stand's
 *    back as ledges for 3 s). Nest 7.
 * 7. A jump to the far pavilions: a Shieldbearer, nests 8 and 9 either side of the index gate (9 over ♦).
 * Every crossing works both ways (the poles and the vine), so a nest left behind is never out of reach.
 * Secret: the rock behind the champion's tent is cracked ('%', 3 hits): the champion's strongbox (an urn).
 *
 * Threat (§6.1, budget 25): Lancer Knight (4) + 2 Shieldbearers (6) + 2 Ballistas (5) + 2 archers (4) + 2 War
 * Hawks (3) + a Squire (1) = 23 every roll; the nests' hatchlings pay no threat. Every enemy is a mob slot.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn with the biome kit's props). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-pavilion', x: 7, y: 16 }, // the champion's tent
  { id: 'weald-weapon-rack', x: 11, y: 16 },
  { id: 'weald-tilt-post', x: 30, y: 18 }, // the tilt barrier's middle post, under its rail (decor; the end posts are solid)
  { id: 'weald-fallen-knight', x: 33, y: 18 }, // a drowned jouster
  { id: 'weald-royal-banner', x: 61, y: 9 }, // the landmark: the king's banner over the royal box
  { id: 'weald-pavilion-wreck', x: 67, y: 21 }, // the islet: a drowned pavilion's roof
  { id: 'weald-herald-stand', x: 79, y: 16 },
  { id: 'weald-rosebush', x: 85, y: 18 },
  { id: 'weald-pavilion', x: 88, y: 18 }, // the far pavilions
  { id: 'weald-fallen-knight', x: 0, y: 16 }, // the champion's strongbox (secret)
];

const LEVEL: LevelDef = {
  id: '9D',
  name: 'The Drowned Lists',
  shape: 'islands',
  grid: [
    '############################::::::#####################################################:::::####', //  0 the canopy, the dusk sky through its holes
    '############################::::::#####################################################:::::####', //  1
    '############################::::::#####################################################:::::####', //  2
    '############################::::::#####################################################:::::####', //  3
    '############################::::::#####################################################:::::####', //  4
    '##########..........#####............#####........####................#######................###', //  5
    '##########...........................#####............................#######................###', //  6
    '.............................................................................................###', //  7
    '................................................................................................', //  8
    '.................f........................................lsn...................................', //  9 the royal box: the king's Ballista, nest 5
    '..........................................................####..|...............................', // 10 I3: the royal stand
    '####......................................................####..|...............................', // 11
    '####...................................................kl.####..|...............................', // 12
    '####...........|...........................|..........########..|...f...........................', // 13 banner poles (vines)
    '...%...........|...|.......................|..........########..|...............................', // 14
    '...%...........|...|.......................|.......kl.########..|...............................', // 15 the cracked rock | the champion's strongbox
    '.u.%.S...l..n..|...|....==============.....|......############..|..........n.lw.s...............', // 16 the tilt barrier's rail (one-way) on its end posts
    '#############..|...|....#............#.....|......############..|.......|########...............', // 17 I1: the champions' pavilions
    '#############..|...|..ln#......B...c.#nl...|...n.l############..|.......|########......n..wl.E.n', // 18 I4: the heralds' booth | I5: the far pavilions
    '#############..|...|..##################...|..################..|.......|########....###########', // 19 I2: the tilt yard
    '#############..|...|..##################...|..################..|.......|########....###########', // 20
    '#############..|...|..##################...|..################..|...n.l.|########....###########', // 21
    '#############..|...|..##################...|..################..|..####.|########....###########', // 22 the islet: a drowned pavilion
    '#############..|...|..##################...|..################..|..####.|########....###########', // 23
    '#############..|...|..##################...|..################..|..####.|########....###########', // 24
    '#############..|...|..##################...|..################..|..####.|########....###########', // 25
    '#############~~~~~~~~~##################~~~~~~################~~~~~####~~########~~~~###########', // 26 the blood bog
    '#############~~~~~~~~~##################~~~~~~################~~~~~####~~########~~~~###########', // 27
    '################################################################################################', // 28
    '################################################################################################', // 29
  ],
  legend: {
    n: 'nest',
    c: { id: 'mob', props: { role: 'crawler' } },
    f: { id: 'mob', props: { role: 'flitter' } },
    k: { id: 'mob', props: { role: 'ranged', facing: -1 } },
    w: { id: 'mob', props: { role: 'warden', facing: -1 } },
    B: { id: 'mob', props: { role: 'brute', facing: -1 } },
    s: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    'Shape: islands. Landmark: the royal stand over the flooded lists, the king\'s banner in its box. Signature ' +
    'feature: banner poles wrapped in fallen banners (vines) stand in the blood bog: pole to pole between broad ' +
    'islands, every crossing two-way. Route: S → the pavilions (nest 1) → two poles (War Hawk) → the tilt yard ' +
    '(Lancer Knight, the tilt rail over its charge, a Squire; nests 2–3) → a pole → the royal stand (archers, the ' +
    "king's Ballista; nests 4–5) → the long pole down to the islet (nest 6, War Hawk) → the heralds' vine → the " +
    "heralds' booth (Shieldbearer, Ballista; nest 7) → the far pavilions (Shieldbearer; nests 8–9) → the index " +
    "gate. Secret: % behind the champion's tent (an urn). Target 70–100 s.",
};

export default LEVEL;
