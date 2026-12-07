/**
 * 5♦ "The Headsman's Stair" (P3-DI-T05; theme table row 5). Shape: terraces, the keep's broken stair stepping down
 * from the postern (NW) to the headsman's yard (SE). Grid 72×38 (medium bucket), ≈ 890 air. The rank-5 setup
 * (DESIGN_BIBLE §6.1, Trapwork): a gauntlet of the biome's traps. New role: the Ballista (sentinel).
 *
 * Beats:
 * 1. The postern: 'S' drops in by a torch; the first pendulum axe swings from the postern arch over solid floor (learn
 *    its rhythm where a hit costs only a heart).
 * 2. The first break: a pit in the stair, brambles at its bottom; jump down across it to the colonnade.
 * 3. The colonnade: two axes under two drop arches, half a swing apart. Seal 1 sits in the pocket between their
 *    sweeps (stop there, break it, go on the beat). A Squire at the far end.
 * 4. The crumbling flight: two broken steps over a bramble ditch; they give way under Nil (keep moving). The hall's
 *    Ballista fires along the floor beyond: a bolt that misses sticks in the ditch wall as a ledge for 3 s.
 * 5. The ballista hall: the first Ballista on the hall floor (faces west), a Squire and a War Hawk under the fallen
 *    roof; seal 3 on the floor, seal 2 on the perch up the vine. The oubliette (a hole in the floor) drops into the
 *    yard; the vine down its side is the way back up.
 * 6. The headsman's yard: an archer on his ledge, a hawk over the blood bog, a rolled crawler-or-flitter. Seal 4 on
 *    the stone in the bog, under the second Ballista's fire from the scaffold; seal 5 on the scaffold by the
 *    headsman's block, and the index gate (5 over ♦) beside it.
 * Secret: the yard's west wall is cracked ('%', 3 hits); behind it a cache (an urn).
 *
 * Hazards: pendulum axes (`pendulum`, a hazard actor, threat 0; `length` = tiles from the pivot to the blade,
 * `phase` = ticks into the 2.4 s swing), brambles ('^') in the breaks, the blood bog ('~') in the yard. One or two
 * clusters per room, never stacked (§6.1).
 *
 * Threat (§6.1, budget 13, rolled): 2 sentinels (5) + a ranged (2) + 2 crawlers (2) + 2 flitters (3) + a
 * crawler|flitter (1 or 1.5): 13 or 13.5 per roll. Every enemy is a mob slot.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn with the biome kit's props). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-banner', x: 3, y: 7 }, // the keep's banner at the postern
  { id: 'weald-weapon-rack', x: 17, y: 13 }, // the colonnade: the stair guard's rack
  { id: 'weald-fallen-knight', x: 35, y: 13 }, // a knight the axes caught
  { id: 'weald-campfire', x: 56, y: 19 }, // the ballista crew's fire in the hall
  { id: 'weald-banner', x: 47, y: 19 }, // a torn banner in the hall
  { id: 'weald-gibbet', x: 56, y: 25 }, // a gibbet cage hung from the yard's roof step
  { id: 'weald-headsman-block', x: 68, y: 31 }, // the landmark: the block on the scaffold
  { id: 'weald-fallen-knight', x: 42, y: 33 }, // the cache (secret)
];

const LEVEL: LevelDef = {
  id: '5D',
  name: "The Headsman's Stair",
  shape: 'terraces',
  grid: [
    '########################################################################', //  0
    '::::###:::::::::########################################################', //  1 A: the postern, its arch
    '::::###:::::::::########################################################', //  2
    ':::::a::::::::::#################################::::::#################', //  3 axe 1 (length 4)
    '::::::::::::::::#################################::::::#################', //  4 the hall's roof fallen in (sky)
    '::::::::::::::::#################################::::::#################', //  5
    '::::::::::::::::::::::###:::::###::::::::::::::::::::::::::#############', //  6 B: the colonnade, two drop arches
    ':S::::::l:::::::::::::###:::::###::::::::::::::::::::::::::#############', //  7 'S' | a torch
    '###########:::::::::::###:::::###::::::::::::::::::::::::::#############', //  8
    '###########::::::::::::a:::::::d:::::::::::::::::::::::::::#############', //  9 axe 2, axe 3 (half a swing apart)
    '###########:::::::::::::::::::::::::::::::::::::f::::::::::#############', // 10
    '###########:::::::::::::::::::::::::::::::::::::::::::::P:l#############', // 11 seal 2 on the perch
    '###########::::::::::::::::::::::::::::::::::::::::::|##################', // 12 the perch on the east wall
    '###########:::::::l::::::::P::::::l:c::::::::::::::::|##################', // 13 seal 1 in the pocket between the axes | a Squire
    '###########:::::######################:::::::::::::::|:::::#############', // 14
    '###########^^^^^######################:::::::::::::::|:::::#############', // 15 the first break: brambles in the pit | a vine up to the perch
    '######################################:--::::::::::::|:::::#############', // 16 the crumbling flight: broken steps
    '######################################:::::::::::::::|:::::#############', // 17
    '######################################::::--:::::::::|:::::#############', // 18
    '######################################::::::::l::::::c:P::t#############', // 19 seal 3 | the Ballista on the hall floor (faces west)
    '######################################:::::::####|..####################', // 20
    '######################################:::::::####|..####################', // 21 the oubliette, a vine down its west side
    '######################################^^^^^^^####|..####################', // 22 the ditch: brambles
    '#################################################|..####################', // 23
    '#############################################::::::::::###:::::#########', // 24 the headsman's yard
    '#############################################::::::::::::::::::#########', // 25 the yard's roof steps down over the scaffold
    '#############################################::::::::::::::::::#########', // 26
    '#############################################:::::::::::::::f:::::::::::', // 27
    '#############################################:k:::::::::::::::::::::::::', // 28
    '################################################::::::::::::::::::::::::', // 29 the archers' ledge on the west wall
    '################################################::::::::::::::::::::::::', // 30
    '########################################....%:::::::::::::::P::::tlP::E:', // 31 seal 4 on the stone | the Ballista, seal 5 on the scaffold | the index gate
    '########################################....%:::::::::::::::##:::#######', // 32 a stone in the bog | the headsman's scaffold, the gate on it | the cracked wall | the cache
    '########################################.u.l%::::::::r::l:::##:::#######', // 33
    '#########################################################:::##:::#######', // 34
    '#########################################################~~~##~~~#######', // 35 the blood bog
    '#########################################################~~~##~~~#######', // 36
    '########################################################################', // 37
  ],
  legend: {
    a: { id: 'pendulum', props: { ceiling: true, length: 4 } },
    d: { id: 'pendulum', props: { ceiling: true, length: 4, phase: 144 } },
    c: { id: 'mob', props: { role: 'crawler' } },
    f: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    k: { id: 'mob', props: { role: 'ranged', facing: 1 } },
    t: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    "Shape: terraces. Landmark: the keep's broken stair down to the headsman's scaffold and block. Signature feature: " +
    'pendulum axes over the stair\'s landings (the gauntlet\'s rhythm: one to learn on, then two half a swing apart ' +
    'with a seal in the pocket between them), brambles in the breaks, the blood bog at the foot. Route: S → postern ' +
    '(axe) → bramble pit → colonnade (2 axes, seal 1, Squire) → crumbling flight over the bramble ditch → ballista ' +
    'hall (Ballista, Squire, War Hawk; seal 3 on the floor, seal 2 up the vine on the perch) → the oubliette → the ' +
    "headsman's yard (archer, hawk, rolled slot; seal 4 on the bog stone under the scaffold Ballista's fire; seal 5 " +
    'on the scaffold) → the index gate. The oubliette vine climbs back to the hall. Secret: % in the yard\'s west ' +
    'wall (an urn). Target 45–70 s.',
};

export default LEVEL;
