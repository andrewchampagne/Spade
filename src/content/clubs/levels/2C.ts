/**
 * 2♣ "Glowcap Crossing" (P3-CL-T04; theme table row 2). Shape: gallery, a west-to-east crossing of one long cave.
 * Grid 48×20 (small bucket), ≈ 400 air. The rank-2 setup (DESIGN_BIBLE §6.1, Pilgrim's Path): show the biome's
 * traversal mechanic safely, then once with mild stakes. Here it is the bounce mushroom (`*`, a glowcap: vy 30, about
 * 7 tiles of lift against a 4.2-tile jump).
 *
 * Beats (west to east):
 * 1. The drop-in shelf: 'S' under a hanging lantern; step down into the hall, the first Glowmite on its floor.
 * 2. The dry dip: 8 wide (too far to jump) and 5 deep (too deep to climb). Seal 1 waits on its floor; a glowcap
 *    near the east wall lofts Nil out onto the ledge (or back west). Nothing here can hurt: the safe lesson.
 *    Pilgrims' lanterns stand by both glowcaps: amber light marks a cap (and lights it and the water: mechanic
 *    tiles sit under the darkness layer).
 * 3. The ledge narrows into a low passage (a Glowmite) that opens into the pool's high vault; two steps down to the bank.
 * 4. The pool: a glowcap at the bank's lip, 4 tiles of black water (one row deep: the kit has one liquid frame, so deeper water stripes), then the toppled waystone's face (5 tiles up,
 *    out of jump reach). Walk onto the cap with momentum and it lofts Nil over the water onto the stone; a sky window
 *    opens over the bounce. A dunk costs a heart and respawns on the bank: the mild stakes.
 * 5. The waystone: one lantern still burns on it beside seal 2, the last. "The way is open": the index gate shows
 *    below and east.
 * 6. Drop to the lowland (a Glowmite), step up to the gate ledge (a Glowmite) and the index gate (2 over ♣).
 * Secret: the waystone's east foot is a cracked '%' wall (3 hits); behind it, the pilgrims' cache under the stone
 * (an urn), lit by the waystone's lantern.
 *
 * Threat (§6.1, budget 4, rolled): four crawler slots (chance 1), so every roll is 4. All four are mob slots.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn once Request #10 lands): standing art on the cell's floor, `lantern-chain` hung. */
const PROPS: readonly EntityPlacement[] = [
  { id: 'pilgrim-waystone', x: 1, y: 8 }, // a waymarker on the drop-in shelf: the pilgrims' path starts here
  { id: 'glowcap-cluster', x: 4, y: 11 }, // the hall floor under the shelf
  { id: 'spore-drift', x: 14, y: 16 }, // spores rising out of the dry dip
  { id: 'glowcap-cluster', x: 24, y: 11 }, // the low passage
  { id: 'lantern-chain', x: 27, y: 3 }, // hung from the pool vault's roof, under the sky window
  { id: 'candle-shrine', x: 36, y: 8 }, // the pilgrims' shrine on the toppled waystone, by its lantern and seal 2
  { id: 'oil-barrel', x: 36, y: 15 }, // the pilgrims' cache (secret), beside the urn
  { id: 'glowcap-cluster', x: 39, y: 15 }, // the lowland
];

const LEVEL: LevelDef = {
  id: '2C',
  name: 'Glowcap Crossing',
  shape: 'gallery',
  grid: [
    '################################################', //  0 rock
    '################################################', //  1
    '##############################::::##############', //  2 the sky window over the pool
    '##########################...::::::....#########', //  3
    '#..l....##################..::::::::...#########', //  4 lantern over the drop-in | the hall/dip divide
    '#.......##...##......#####...::::::....#########', //  5 a hanging rock over the dip | the low passage's roof
    '#.S.....##...##......#####.................#####', //  6 'S' the drop-in
    '#.......##.................................#####', //  7
    '#.................................l..P.....l....', //  8 the waystone top: its lantern and seal 2 | lantern over the gate
    '####.............................######.........', //  9 the drop-in shelf's foot | the waystone
    '####.............................######.........', // 10
    '####...c..............c..........######.........', // 11 a Glowmite slot in the hall | in the low passage
    '##########........########.......######.........', // 12 the dip opens (8 wide)
    '##########........########l......##..##......E.c', // 13 a pilgrims' lantern on the bank | the cache | 'E' the gate | a slot
    '##########........#########**~~~~##..%%....#####', // 14 glowcap B at the bank's lip | black water | the cracked wall
    '##########........#################u.%%..c.#####', // 15 the pool's bed | the urn | a Glowmite slot in the lowland
    '##########..P....l##############################', // 16 seal 1 on the dip floor | a pilgrims' lantern by glowcap A
    '###############**###############################', // 17 glowcap A
    '################################################', // 18
    '################################################', // 19
  ],
  legend: {
    l: 'lantern',
    c: { id: 'mob', props: { role: 'crawler' } },
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    'Shape: gallery. Landmark: the toppled pilgrims\' waystone mid-route, one lantern still burning on it. ' +
    'Signature feature: the bounce mushroom (glowcap), first out of a safe dry dip (too wide to jump, too deep to ' +
    'climb), then over a short black-water pool onto the waystone, 5 tiles up its face. Route: S → hall (crawler) → ' +
    'dip, seal 1, glowcap A → ledge (crawler) → bank, glowcap B over the pool → waystone, seal 2 → lowland (crawler) → ' +
    'gate ledge (crawler) → the index gate. Secret: % wall at the waystone\'s east foot (the pilgrims\' cache, an urn). ' +
    'Target 20–40 s.',
};

export default LEVEL;
