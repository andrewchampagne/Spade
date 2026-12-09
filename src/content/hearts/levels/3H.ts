/**
 * 3♥ "The Root Stair" (P3-HE-T08; the user, 2026-12-09: "only worry about stages 2-4 for now. i just want to use those
 * to test the enemies ... they move quick and are large, and not many flyers. the terrain is mostly flat"). Shape:
 * terraces, four wide flat root tiers stepping up west to east under the colossal trees, open to the sunset (':' air).
 * Grid 48×22 (small bucket: the camera holds the whole height, so the top bound stays off screen; the floor sits at
 * screen row 260, as in 2♥). The rank-3 setup (DESIGN_BIBLE §6.1, The Ascent): a climb past the seals, then a fall to
 * the exit. Introduces the Hornowl, the Heartwood's one flyer.
 *
 * Beats: drop onto tier 1 (a safe landing: its beast prowls the far end, 12 tiles off, past its 9-tile sight) → up 3
 * onto tier 2 (a beast, seal 1; an owl gliding over it) → up 3 onto tier 3 (a beast, seal 2; an owl over the climb) →
 * up 3 onto the crown and the Elder Stump (seal 3) → the long drop east to the gate (a beast waiting at its foot).
 * Every tier is flat and wide (a fight floor: a charging Tuskboar meets the next tier's face, the Duskwolf leaps the
 * 3-tile steps after you). Two planks up the drop's east side are the way back to the crown, so a drop with seals
 * missing is never a dead end. Secret: tier 2's face is cracked ('%'): a cache in the root (an urn).
 *
 * Threat (§6.1, budget 7): four crawler slots (1–1.25 each) and two flitter slots (the Hornowl). Every enemy is a mob
 * slot.
 */
import type { LevelDef } from '../../../schema/index.ts';

const LEVEL: LevelDef = {
  id: '3H',
  name: 'The Root Stair',
  shape: 'terraces',
  grid: [
    '::::::::::::::::::::::::::::::::::::::::::::::::', //  0 open sunset high in the trees
    '::::::::::::::::::::::::::::::::::::::::::::::::', //  1
    '::::::::::::::::::::::::::::::::::::::::::::::::', //  2
    '::::::::::::::::::::::::::::::::o:::::::::::::::', //  3 a flitter slot over the climb to the crown
    '::::::::::::::::::::::::::::::::::::::P:::::::::', //  4 seal 3 on the Elder Stump
    ':::::::::::::::::::::::::::::::::::::###::::::::', //  5 the Elder Stump
    '::::::::::::::::::::o::::::::::::::::###::::::::', //  6 a flitter slot over tier 2 | the stump
    ':::::::::::::::::::::::::::::::::::#######::::::', //  7 the crown (top tier)
    ':::::::::::::::::::::::::::::::::::#######::::::', //  8
    '::::::::::::::::::::::::::::c::P:::#######::::::', //  9 tier 3: a crawler slot, seal 2
    '::::::::::::::::::::::::::################::==::', // 10 tier 3's floor | the upper plank (the way back up)
    '::::::::::::::::::::::::::################::::::', // 11
    '::S:::::::::::::::c:::P:::################::::::', // 12 'S' | tier 2: a crawler slot, seal 1
    '::::::::::::::::##########################::::==', // 13 tier 2's floor | the lower plank
    '::::::::::::::::%..#######################::::::', // 14 tier 2's cracked face, the cache
    '::::::::::::::c:%u.#######################:E::c:', // 15 tier 1: a crawler slot | the cache's urn | E the index gate at the drop's foot, a crawler slot
    '################################################', // 16 tier 1's floor and the drop's floor
    '################################################', // 17
    '################################################', // 18
    '################################################', // 19
    '################################################', // 20
    '################################################', // 21
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    o: { id: 'mob', props: { role: 'flitter' } },
    u: 'urn',
  },
  notes:
    'Shape: terraces, four wide flat root tiers stepping up west to east. Landmark: the Elder Stump crowning the top ' +
    'tier (seal 3 on it). Signature feature: the root tiers themselves, each a flat fight floor 3 tiles above the last, ' +
    'with Hornowls swooping over them; from the crown, one long drop to the gate (two planks lead back up). Route: S → ' +
    'tier 1 (a beast) → tier 2 (seal 1, a beast, an owl) → tier 3 (seal 2, a beast, an owl) → the crown, seal 3 → the ' +
    "drop → the index gate (a beast). Secret: % in tier 2's face (an urn). Target 30–50 s.",
};

export default LEVEL;
