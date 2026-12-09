/**
 * 2♥ "The Wolf Run" (P3-HE-T07; the user, 2026-12-09: "only worry about stages 2-4 for now. i just want to use those
 * to test the enemies ... the terrain is mostly flat and trees are in the background"). Shape: gallery, a flat forest
 * road west to east under the colossal trees, open to the sunset (':' air, so the Heartwood's planes show). Grid 46×17
 * (small bucket, 624 air cells): the floor sits near screen row 252, where the trunks' feet meet it. The rank-2 setup
 * (DESIGN_BIBLE §6.1, Pilgrim's Path): the rotten log (`-`, crumbling), first safely, then once with mild stakes.
 *
 * Beats: drop onto the hill → rotten logs over the root hollow (a 2-deep dip, seal 1 on its floor, its east end open
 * so you can always climb out) → the open road: two beasts come at you together (the Duskwolf's pounce, the
 * Tuskboar's charge) → the Fallen Giant, a long rotten trunk across the bramble ditch: run it before it gives way, or
 * fall to the brambles (a heart) → the far bank, flat to the gate: seal 2, two more beasts. Secret: the hollow's west
 * wall is cracked ('%'): a cache in the hill (an urn).
 *
 * Threat (§6.1, budget 4): four crawler slots, two by two (each a Duskwolf 1 or a Tuskboar 1.25). Every enemy is a mob
 * slot.
 */
import type { LevelDef } from '../../../schema/index.ts';

const LEVEL: LevelDef = {
  id: '2H',
  name: 'The Wolf Run',
  shape: 'gallery',
  grid: [
    '::::::::::::::::::::::::::::::::::::::::::::::', //  0 open sunset under the canopy
    '::::::::::::::::::::::::::::::::::::::::::::::', //  1
    '::::::::::::::::::::::::::::::::::::::::::::::', //  2
    '::::::::::::::::::::::::::::::::::::::::::::::', //  3
    '::::::::::::::::::::::::::::::::::::::::::::::', //  4
    '::::::::::::::::::::::::::::::::::::::::::::::', //  5
    '::::::::::::::::::::::::::::::::::::::::::::::', //  6
    '::S:::::::::::::::::::::::::::::::::::::::::::', //  7 'S' over the hill
    '::::::::::::::::::::::::::::::::::::::::::::::', //  8
    '::::::::::::::::::::::::::::::::::::::::::::::', //  9
    '::::::::::::::::::::::::::::::::::::::::::::::', // 10
    '#########:::::::::::::::::::::::::::::::::::::', // 11 the drop-in hill
    '#########::::::::::c::::c:::::::::::c:P:c::E::', // 12 the road: two crawler slots | the far bank: a slot, seal 2, a slot, E the index gate
    '##########------::########--------############', // 13 the rotten logs over the hollow (its east end open) | the Fallen Giant over the ditch
    '#######..%::::::::########^^^^^^^^############', // 14 the cache behind the cracked wall | the hollow | the brambles
    '#######u.%:::P::::############################', // 15 the urn | seal 1 on the hollow floor
    '##############################################', // 16
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    u: 'urn',
  },
  notes:
    'Shape: gallery, a flat forest road open to the sunset. Landmark: the Fallen Giant, a colossal rotten trunk lying ' +
    'across the bramble ditch. Signature feature: the rotten log, first over the root hollow (a safe 2-deep dip with ' +
    'seal 1 on its floor and an open east end), then as the Fallen Giant over the brambles (run it before it gives ' +
    'way: a fall costs a heart). Route: S → the hill → the logs, the hollow, seal 1 → the road (two beasts at once) → ' +
    'the Fallen Giant → the far bank, seal 2 (two beasts) → the index gate. Secret: % in the hollow\'s west wall (an ' +
    'urn). Target 20–40 s.',
};

export default LEVEL;
