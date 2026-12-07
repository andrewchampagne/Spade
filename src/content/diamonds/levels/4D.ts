/**
 * 4♦ "The Archers' Glade" (P3-DI-T04; re-cut open in T30, the user: "make it more open, i want to be fighting multiple
 * enemies at once ... an open epic layout"). Shape: hollow, a deep glade open to the dusk between the forest's wall and
 * the great oak (both full height, so the lock holds against wall jumps). Grid 40×27 (small bucket). The rank-4 setup
 * (DESIGN_BIBLE §6.1, The Ambush): seal 3 at the oak's roots locks the glade for 2 waves. Introduces the Longbow Archer.
 *
 * Beats: the forest trail (a Squire) → the west gate onto the rim → W1 (seal 1) → the open floor: the oak stands as
 * the glade's east side, its boughs reaching out over it. Up its vine, the lower bough, the knot and the upper bough;
 * drop off the bough tip onto the rope, pump west and leap to the high shelf (seal 2: a miss is only a fall to the
 * floor) → the exit trail through the hollow in the oak's foot is open early (seal 4, a Squire) → seal 3 at the roots:
 * the gates slam. Wave 1, three at once: Squires from both sides, an archer on the upper bough. Wave 2, three again:
 * an archer on W1, a slot on the lower bough, a Squire. The floor stays open from wall to oak, so the fight is a crowd.
 * Secret: the west wall's foot is cracked ('%'): an archer's cache (an urn).
 *
 * Threat (§6.1, budget 10): 2 crawler slots + waves (1 + 1 + 2) and (2 + 1–1.5 + 1): 10–10.5. Every enemy is a mob slot.
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** The glade: cols 9–30 (the oak's foot included), rows 0–23; seal 3 locks it; the west (col 8) and east (col 31) gates slam. */
const GLADE: ArenaDef = {
  id: 'glade',
  rect: { x: 9, y: 0, w: 22, h: 24 },
  trigger: 'seal',
  sealAt: { x: 24, y: 23 },
  waves: [
    // Wave 1, the ambush: Squires from both sides at once, an archer loosing from the upper bough.
    [
      { enemy: 'mob', role: 'crawler', x: 10, y: 23 },
      { enemy: 'mob', role: 'crawler', x: 25, y: 23, delay: 30 },
      { enemy: 'mob', role: 'ranged', x: 23, y: 5, delay: 80 },
    ],
    // Wave 2: an archer on W1, a slot on the lower bough, a Squire on the floor.
    [
      { enemy: 'mob', role: 'ranged', x: 10, y: 17 },
      { enemy: 'mob', role: 'crawler|flitter', x: 22, y: 11, delay: 50 },
      { enemy: 'mob', role: 'crawler', x: 15, y: 23, delay: 110 },
    ],
  ],
};

/** Prop clusters, by id (drawn by the biome view). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-banner', x: 4, y: 12 }, // the forest trail
  { id: 'weald-target', x: 12, y: 23 }, // archery butts round the oak's roots
  { id: 'weald-target', x: 24, y: 23 },
  { id: 'weald-weapon-rack', x: 22, y: 23 },
  { id: 'weald-rosebush', x: 10, y: 23 },
  { id: 'weald-royal-banner', x: 35, y: 23 }, // the exit trail
  { id: 'weald-fallen-knight', x: 7, y: 23 }, // the cache (secret)
];

const LEVEL: LevelDef = {
  id: '4D',
  name: "The Archers' Glade",
  shape: 'hollow',
  grid: [
    '#########::::::::::::::::::#############', //  0
    '#########::::::::::::::::::#############', //  1
    '#########::::::::::::::::::#############', //  2
    '#########::::::::::::::::::#############', //  3
    '#########::::::::::::::::::#############', //  4
    '#########:::::::::::::::::l#############', //  5 open dusk over the glade | a torch on the upper bough
    '#########:P::::::#=========#############', //  6 seal 2 on the high shelf | the bough tip (the rope's anchor), the upper bough
    '############:::::::::::::::#############', //  7 the rope hangs from the tip (entities)
    '#########::::::::::::::::::#############', //  8 the knot
    '::::::::!::::::::::::::::==#############', //  9 the forest trail | the west gate
    '::::::::!::::::::::::::::::#############', // 10
    '::S:::::!::::::::::::::::::#############', // 11 'S' | the lower bough
    ':::::lc:!::l::::::::=======#############', // 12 a Squire slot on the trail | the rim
    '#############::::::::|:::::#############', // 13 the vine (x 21)
    '#########::::::::::::|:::::#############', // 14
    '#########::::::::::::|:::::#############', // 15
    '#########::::::::::::|:::::#############', // 16
    '#########:P::::::::::|:::::#############', // 17 seal 1 on W1
    '############:::::::::|:::::#############', // 18
    '#########::::::::::::|:::::#############', // 19
    '#########::::::::::::|:::::....!::::::::', // 20 the hollow through the oak's foot | the east gate | the exit trail
    '######..#::::::::::::|:::::....!::::::::', // 21
    '######..%::::::::::::|:::::....!::::::::', // 22
    '######u.%:::::::l:::::::P::....!:lP:c:E:', // 23 the cache (urn) behind the cracked wall | seal 3 at the roots locks the glade | seal 4, a Squire slot, E
    '########################################', // 24
    '########################################', // 25
    '########################################', // 26
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [{ id: 'rope', x: 17, y: 7, props: { length: 6 } }, ...PROPS],
  arenas: [GLADE],
  notes:
    "Shape: hollow, a deep glade open to the dusk. Landmark: the great dead oak standing as the glade's east side, " +
    "archery butts round its roots. Signature feature: the rope from the bough tip, pumped west to the high shelf's " +
    "seal (safe), and the oak's boughs as the high ground of the fight. Route: S → the trail (a Squire) → the rim → W1 " +
    "(seal 1) → vine, boughs, rope → the shelf (seal 2) → the exit trail (seal 4) → seal 3 locks the glade: two waves " +
    "of three → the index gate. Secret: % at the west wall's foot (an urn). Target 40–60 s.",
};

export default LEVEL;
