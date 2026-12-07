/**
 * 9♦ "The Tourney Causeway" (P3-DI-T09; re-cut open in T30, the user: "make it more open, i want to be fighting
 * multiple enemies at once ... an open epic layout"). Shape: gallery, the tourney's long causeway open to the dusk,
 * west to east through three lists. Grid 94×22 (large bucket). The rank-9 setup (DESIGN_BIBLE §6.1, The Nest): every
 * seal is a nest that hatches Squires (while Nil is within 10 tiles and fewer than 2 of its own live) until broken.
 *
 * Beats: three lists of three nests each, so two or three nests hatch at once and the band grows while you fight:
 * list 1 (a Shieldbearer among the nests, an archer in the judges' box) → a crumbling drawbridge over the bog moat →
 * list 2 under the royal stand (archers on both tiers, the Ballista on the top one loosing west down the lane, the
 * Lancer Knight charging it, a nest on the lower tier) → the second drawbridge → list 3 (a Shieldbearer, a Lancer
 * Knight, the heralds' platform, a War Hawk and a slot in the air) → the index gate. No locks: the whole causeway is
 * one battlefield, the nests the pace.
 * Secret: the first list's road is cracked ('%'): a cache (an urn).
 *
 * Threat (§6.1, budget 25): 2 warden + 2 brute + 3 ranged + sentinel + flitter + crawler|flitter slots: 25–25.5
 * (hatchlings don't count). Every enemy is a mob slot.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn by the biome view). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-pavilion', x: 7, y: 15 }, // the causeway's west end
  { id: 'weald-tilt-post', x: 17, y: 15 }, // list 1's tilt rail
  { id: 'weald-tilt-post', x: 26, y: 15 },
  { id: 'weald-banner', x: 34, y: 15 },
  { id: 'weald-royal-banner', x: 52, y: 6 }, // the royal stand
  { id: 'weald-throne', x: 53, y: 6 },
  { id: 'weald-lance-rack', x: 61, y: 15 },
  { id: 'weald-tilt-post', x: 74, y: 15 }, // list 3's tilt rail
  { id: 'weald-herald-stand', x: 78, y: 10 },
  { id: 'weald-tilt-post', x: 86, y: 15 },
  { id: 'weald-fallen-knight', x: 26, y: 18 }, // the cache (secret)
];

const LEVEL: LevelDef = {
  id: '9D',
  name: 'The Tourney Causeway',
  shape: 'gallery',
  grid: [
    '::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::', //  0
    '::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::', //  1
    '::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::', //  2
    '::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::', //  3
    '::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::f:::::::::::::', //  4 a War Hawk slot
    '::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::::', //  5
    ':::::::::::::::::::::::::::::::::::::::::::::::::::::::k:::t::::::::::::::::::::::::::::::::::', //  6 the royal stand's top tier: an archer, the Ballista facing west
    ':::::::::::::::::::::::::::::::::::::::::::::::=H===========::::::::::::::::::::::::::::::::::', //  7 the top tier (one-way), its ladder
    '::::::::::::::::::::::::::::::::::::::::::::::::H::::::::::::::::::::::::r::::::::::::::::::::', //  8 a crawler|flitter slot
    '::::::::::::::::::::::::::::::::::::::::::::::::H:::::::::::::::::::::::::::::::::::::::::::::', //  9
    '::::::::::::::::::::::::::::::::::::::::::::::k:H:::N::::::::::::::::::::::::::::l::::::::::::', // 10 the lower tier: an archer, a nest | the heralds’ platform
    '::::::::::::::::::::::::::::::k:::::::::::::=H==============::::::::::::::::===H===:::::::::::', // 11 the judges' box: an archer | the stand's lower tier | the heralds' platform
    ':::::::::::::::::::::::::::==H==:::::::::::::H:::::::::::::::::::::::::::::::::H::::::::::::::', // 12
    ':::S:::::::::::::::::::::::::H:::::::::::::::H:::::::::::::::::::::::::::::::::H::::::::::::::', // 13 'S'
    ':::::::::::::::::::::::::::::H:::::::::::::::H:::::::::::::::::::::::::::::::::H::::::::::::::', // 14
    ':::::l:::::l::N:::w:::N::::::H:::N:l:::::lN::H::::b:::::::::::Nl::::l::N::::w::HN:::bl::N:::E:', // 15 list 1: three nests, a Shieldbearer | list 2: nests either side of the stand, the Lancer Knight on the lane | list 3: three nests, a Shieldbearer, a Lancer Knight | E
    '#########################%##########----########################----##########################', // 16 the causeway; the crumbling drawbridges (x 36 and 64) | the cracked road
    '########################...#########~~~~########################~~~~##########################', // 17 the blood bog under the drawbridges
    '########################u..#########~~~~########################~~~~##########################', // 18
    '##############################################################################################', // 19
    '##############################################################################################', // 20
    '##############################################################################################', // 21
  ],
  legend: {
    N: 'nest',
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
    "Shape: gallery, the long causeway open to the dusk. Landmark: the royal stand, its two tiers and the king's " +
    'banner. Signature feature: three open lists of three nests each, so the band grows while you fight; crumbling ' +
    'drawbridges over the bog moats between them; archers on the stand and the boxes, the Ballista and a Lancer Knight ' +
    'down the lane. No locks. Route: west to east, nine nests, the index gate at the east end. Secret: % in the first ' +
    "list's road (an urn). Target 70–100 s.",
};

export default LEVEL;
