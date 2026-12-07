/**
 * 2♦ "The Squires' Road" (P3-DI-T02; theme table row 2). Shape: gallery, a west-to-east crossing of the Weald's old
 * forest road under the canopy. Grid 48×18 (small bucket), ≈ 420 air. The rank-2 setup (DESIGN_BIBLE §6.1,
 * Pilgrim's Path): show the biome's traversal mechanic safely, then once with mild stakes. Here it is the vine (`|`:
 * grab it airborne, W/S climb, Space jumps off with a full jump and 6 tiles/s sideways).
 *
 * Beats (west to east):
 * 1. The drop-in shelf: 'S' under the canopy by a torch and the Weald's war banner; step down onto the road, where
 *    the first Squire patrols.
 * 2. The hollow way: a sunken stretch of road 8 wide (too far to jump) and 5 deep (too deep to climb), lit by a
 *    rose-gold shaft through the canopy. Seal 1 waits on its floor. A vine hangs down its east wall from the canopy:
 *    hop onto it, climb, and jump off east onto the road. Nothing here can hurt: the safe lesson.
 * 3. The road (a Squire by the squires' campfire) runs to the bramble ditch: 8 tiles of brambles, too wide to jump.
 *    A vine hangs over its middle under a second light shaft: jump to it, jump off to the far side. A fall costs a
 *    heart and respawns on the road: the mild stakes. Torches stand on both lips so the vine reads.
 * 4. The toppled stone knight: a great statue lying across the road, his shield a step up onto him. Seal 2, the last,
 *    sits on his breastplate (a Squire patrols him). "The way is open": the index gate stands just past his helm.
 * 5. Step down off the helm onto the gate dais (a Squire) and through the index gate (2 over ♦).
 * Secret: the hollow way's west wall is a cracked '%' (3 hits, struck from the hollow's floor); behind it a fallen
 * knight's cache (an urn).
 *
 * Threat (§6.1, budget 4, rolled): four crawler slots (chance 1), so every roll is 4. All four are mob slots.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn with the biome kit's props; the framework draws `PropDef`s once that lands). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-banner', x: 5, y: 9 }, // the Weald's war banner at the drop-in: the road starts here
  { id: 'weald-rosebush', x: 21, y: 11 }, // crimson thorn roses on the road past the hollow way
  { id: 'weald-campfire', x: 24, y: 11 }, // the squires' campfire, by Squire 2
  { id: 'weald-fallen-knight', x: 8, y: 16 }, // the cache (secret), beside the urn
  { id: 'weald-weapon-rack', x: 47, y: 10 }, // the gate dais
];

const LEVEL: LevelDef = {
  id: '2D',
  name: "The Squires' Road",
  shape: 'gallery',
  grid: [
    '################################################', //  0 canopy
    '#############:::################::##############', //  1 light shafts: over the hollow way | over the ditch
    '#############:::################::##############', //  2
    '############:::::::|#########:|:::###::::::::::#', //  3 the hollow way's vine (x 19) | the ditch's vine (x 30) | the statue's clearing
    '###########::::::::|::#######:|:::::::::::::::::', //  4
    '##:::::::::::::::::|::::::::::|:::::::::::::::::', //  5
    ':::::::::::::::::::|::::::::::|:::::::::::::::::', //  6
    ':::::::::::::::::::|::::::::::|:::::::::::::::::', //  7
    ':::::::::::::::::::|::::::::::|:::::::P:c:#:::::', //  8 seal 2 on the knight's breastplate, a Squire slot | his helm
    ':l:S:::::::::::::::|::::::::::|::::l:######::::l', //  9 a torch and 'S' on the drop-in shelf | a torch on the shield | a torch by the gate
    '########:::::::::::|::::::::::|::::########c:E::', // 10 the knight's shield and body | a Squire slot, 'E' the index gate
    '########::c::::::::|:::c::l::::::::#############', // 11 the road: Squire slots | a torch on the ditch's west lip | the gate dais
    '############:::::::|#######::::::::#############', // 12 the hollow way opens (8 wide) | the bramble ditch (8 wide)
    '############:::::::|#######^^^^^^^^#############', // 13 brambles
    '############:::::::|############################', // 14
    '########...%:::::::|############################', // 15 the cache behind the cracked wall
    '########.u.%::P::l:#############################', // 16 the urn | seal 1 on the hollow's floor, a torch by the vine's foot
    '################################################', // 17
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    "Shape: gallery. Landmark: the toppled stone knight lying across the road, his shield a step up onto him. " +
    'Signature feature: the vine, first down the hollow way\'s east wall (a safe climb out: 8 wide, 5 deep, seal 1 ' +
    'on its floor), then over an 8-wide bramble ditch (mild stakes), each under a rose-gold light shaft. Route: S → ' +
    'road (Squire) → hollow way, seal 1, vine → road (Squire, campfire) → ditch vine → the knight, seal 2 (Squire) → ' +
    'gate dais (Squire) → the index gate. Secret: % wall in the hollow way\'s west side (a fallen knight\'s cache, an ' +
    'urn). Target 20–40 s.',
};

export default LEVEL;
