/**
 * 8♦ "The Breached Bailey" (P3-DI-T08; re-cut open in T30, the user: "make it more open, i want to be fighting
 * multiple enemies at once ... an open epic layout"). Shape: hollow, the castle's outer bailey as one huge courtyard
 * open to the dusk (62 across). Grid 92×21 (large bucket). The rank-8 setup (DESIGN_BIBLE §6.1, The Siege): Brutes and
 * Wardens guard clusters of seals in fortified places. Introduces the Lancer Knight.
 *
 * Beats: the siege camp (a Squire, another below it) → down through the breach → the bailey, one flat floor end to end, all of it in
 * view (no posts, no well, no cart: the warband moves and gangs up freely, the user: "random blocks ... block enemies
 * from moving freely"): seals 1–2 by the armourers' racks (a Shieldbearer), the Lancer Knight's run across the
 * middle (bait the charge and step aside), the siege tower (seal 3 on its top, two archers on its floors, its
 * ladder), seals 4–5 by the lance rack (a Shieldbearer), the hoarding along the gatehouse (seal 6, the Ballista
 * loosing west, its ladder), a War Hawk over it all → the gateway into the postern court (seals 7–8, two Squires, a
 * slot) → the index gate. No lock: take the clusters in any order; the open field brings their fire in together,
 * the tokens keep it readable.
 * Secret: the camp's floor is cracked ('%'): the sappers' cache (an urn).
 *
 * Threat (§6.1, budget 22): 5 crawler + 2 warden + brute + 2 ranged + sentinel + flitter + crawler|flitter slots:
 * 24–24.5. Every enemy is a mob slot.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn by the biome view). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-tent', x: 8, y: 15 }, // the siege camp
  { id: 'weald-campfire', x: 4, y: 15 },
  { id: 'weald-weapon-rack', x: 22, y: 17 }, // seals 1–2
  { id: 'weald-fallen-knight', x: 35, y: 17 },
  { id: 'weald-banner', x: 40, y: 13 }, // the siege tower
  { id: 'weald-armour-stand', x: 55, y: 17 },
  { id: 'weald-lance-rack', x: 63, y: 17 }, // seals 4–5
  { id: 'weald-royal-banner', x: 72, y: 10 }, // the hoarding
  { id: 'weald-herald-stand', x: 86, y: 17 }, // the postern court
  { id: 'weald-fallen-knight', x: 3, y: 18 }, // the cache (secret)
];

const LEVEL: LevelDef = {
  id: '8D',
  name: 'The Breached Bailey',
  shape: 'hollow',
  grid: [
    ':::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  0
    ':::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  1
    ':::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  2
    '::::::::::::::::::::::::::::::::::::::::::::::::f::::::::::::::::::::::::::::###############', //  3 a War Hawk slot in the open air
    ':::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  4
    ':::::::::::::::::::::::::::::::::::::::P:::k:::::::::::::::::::::::::::::::::###############', //  5 the siege tower's top: seal 3, an archer
    '::::::::::::::::::::::::::::::::::::::===H===::::::::::::::::::::::::::::::::###############', //  6 the siege tower's floors
    ':::::::::::::::::::::::::::::::::::::::::H:::::::::::::::::::::::::::::::::::###############', //  7
    ':::::::::::::::::::::::::::::::::::::::::H:::::::::::::::::::::::::::::::::::###############', //  8
    ':::::::::::::::::::::::::::::::::::::::::H:k:::::::::::::::::::::::::::::::::###############', //  9 an archer on the middle floor
    '::::::::::::::::::::::::::::::::::::::===H===::::::::::::::::::::::P:::::::tl####...........', // 10 the hoarding: seal 6, the Ballista facing west | the postern court
    ':::::::::::::::::::::::::::::::::::::::::H::::::::::::::::::::::======H======####...........', // 11
    ':::::::::::::::::::::::::::::::::::::::::H::::::::::::::::::::::::::::H::::::####...r.......', // 12 a slot in the court
    ':::S:::::::::::::::::::::::::::::::::::::H::::::::::::::::::::::::::::H::::::####...........', // 13 'S'
    '::::::::::::::::::::::::::::::::::::::===H===:::::::::::::::::::::::::H::::::...............', // 14
    ':::::l:::::c:l:::::::::::::::::::::::::::H::::::::::::::::::::::::::::H::::::...............', // 15 the camp: a Squire slot (clear of the drop-in), the breach's torch
    '##%############::::::::::::::::::::::::::H::::::::::::::::::::::::::::H::::::...............', // 16 the cracked camp floor
    '#...###########:lc::P::w:P:::cl::::::l:::H::::b::l:::::::l::P:w::P::l:H::::::..l..lP.c.cP.E.', // 17 a Squire slot under the camp | seals 1 and 2, a Shieldbearer | the Lancer Knight mid-bailey | seals 4 and 5, a Shieldbearer | the court: seals 7 and 8, two Squires, E
    '#u..########################################################################################', // 18 the cache (urn)
    '############################################################################################', // 19
    '############################################################################################', // 20
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    w: { id: 'mob', props: { role: 'warden', facing: -1 } },
    b: { id: 'mob', props: { role: 'brute', facing: -1 } },
    k: { id: 'mob', props: { role: 'ranged', facing: -1 } },
    t: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    f: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    'Shape: hollow, one huge bailey open to the dusk. Landmark: the gatehouse and its hoarding over the postern court, ' +
    "the castle's Ballista on it. Signature feature: the whole bailey in view at once on one flat floor: seal " +
    "clusters held by Shieldbearers in the open, the Lancer Knight's run across the middle, the siege tower's floors " +
    'and ladder, the hoarding; take the clusters in any order. Seals: by the racks (2), the tower top, by the lance ' +
    "rack (2), the hoarding, the postern court (2). Secret: % in the camp's floor (an urn). Target 60–90 s.",
};

export default LEVEL;
