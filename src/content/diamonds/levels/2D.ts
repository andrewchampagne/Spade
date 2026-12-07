/**
 * 2♦ "The Squires' Road" (P3-DI-T02; re-cut open in T30, the user: "make it more open, i want to be fighting multiple
 * enemies at once ... an open epic layout"). Shape: gallery, the Weald's old road west to east under the open dusk.
 * Grid 48×19 (small bucket). The rank-2 setup (DESIGN_BIBLE §6.1, Pilgrim's Path): the vine (`|`: grab it airborne,
 * W/S climb, Space jumps off), first safely, then once with mild stakes.
 *
 * Beats: drop onto the hill → the hollow way (8 wide, 5 deep, seal 1 on its floor): the vine hanging from the canopy
 * above climbs you out, nothing can hurt there → the road, where two Squires come at you together by their campfire →
 * the bramble ditch (8 wide) with a vine over its middle: a fall costs a heart → the far bank, flat to the gate (the
 * user: no "random blocks" in the way): seal 2 by the fallen knight under the royal banner, two Squires → the gate.
 * Secret: the hollow way's west wall is cracked ('%'): a fallen knight's cache (an urn).
 *
 * Threat (§6.1, budget 4): four crawler slots, two by two. Every enemy is a mob slot.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn by the biome view). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-banner', x: 4, y: 9 }, // the Weald's war banner on the drop-in hill
  { id: 'weald-rosebush', x: 21, y: 11 }, // crimson thorn roses on the road past the hollow way
  { id: 'weald-campfire', x: 26, y: 11 }, // the squires' campfire, between the pair
  { id: 'weald-weapon-rack', x: 20, y: 11 },
  { id: 'weald-royal-banner', x: 42, y: 11 }, // planted by the fallen knight
  { id: 'weald-fallen-knight', x: 43, y: 11 }, // the landmark, on the far bank
  { id: 'weald-fallen-knight', x: 9, y: 16 }, // the cache (secret), beside the urn
];

const LEVEL: LevelDef = {
  id: '2D',
  name: "The Squires' Road",
  shape: 'gallery',
  grid: [
    '::::::::::::::::::|:::::::::::::::|:::::::::::::', //  0 open dusk; the vines hang from the canopy above the frame
    '::::::::::::::::::|:::::::::::::::|:::::::::::::', //  1
    '::::::::::::::::::|:::::::::::::::|:::::::::::::', //  2
    '::::::::::::::::::|:::::::::::::::|:::::::::::::', //  3 the vines: down the hollow way (x 18) | over the ditch (x 34)
    '::::::::::::::::::|:::::::::::::::|:::::::::::::', //  4
    '::::::::::::::::::|:::::::::::::::|:::::::::::::', //  5
    '::::::::::::::::::|:::::::::::::::|:::::::::::::', //  6
    '::::::::::::::::::|:::::::::::::::|:::::::::::::', //  7
    '::S:::::::::::::::|:::::::::::::::|:::::::::::::', //  8 'S' over the drop-in hill
    '::::::l:::::::::::|:::::::::::::::|:::::::::::::', //  9
    '########::::::::::|:::::::::::::::|:::::::::::::', // 10
    '########::::::::::|:::::c:::cl::::|:::l:cP::c:E:', // 11 the road: two Squire slots by the campfire | the far bank: seal 2, two Squire slots, E the index gate
    '###########:::::::|###########::::::::##########', // 12
    '###########:::::::|###########::::::::##########', // 13
    '###########:::::::|###########^^^^^^^^##########', // 14 brambles (8 wide)
    '#######...%:::::::|#############################', // 15
    '#######u..%:l:P::::#############################', // 16 the cache (urn) | seal 1 on the hollow floor, a torch by the vine
    '################################################', // 17
    '################################################', // 18
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    'Shape: gallery, open under the dusk. Landmark: the fallen knight under the royal banner before the gate. ' +
    "Signature feature: the vine, first down the hollow way's east side (a safe climb out: 8 wide, 5 deep, seal 1 on " +
    'its floor), then over an 8-wide bramble ditch (mild stakes), each hanging from the canopy. Route: S → hollow ' +
    'way, seal 1, vine → the road (two Squires at once) → ditch vine → the far bank, seal 2 (two Squires) → the index ' +
    "gate. Secret: % in the hollow way's west wall (an urn). Target 20–40 s.",
};

export default LEVEL;
