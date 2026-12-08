/**
 * 3♠ "The Tolling Spire" (P3-SP-T07). Shape: tower, the pearl bell tower rising from the cloud sea under the open
 * sky. Grid 30×36 (small bucket). The rank-3 setup (DESIGN_BIBLE §6.1, The Ascent): climb the tower's east face past
 * the seals on updrafts, up the stair core to the belfry, then the long drop down the west face to the gate.
 * Introduces the flitters (the Wraith, the Archangel).
 *
 * Beats: drop into the courtyard (the gate in sight across the tower's foot) → vent A lifts you to balcony A (seal 1)
 * → vent B, rising from the balcony, lifts you to balcony B while flitters drift over the face → the bell hall (seal
 * 2, a crawler at the ladder's foot) → the ladder up through the belfry floor → the belfry (seal 3 under the great
 * bell, a crawler) → out the west arch onto the cornice, and the long fall to the index gate. Every updraft rises from
 * a floor, never a pit; no jump is longer than two tiles or higher than one; no ropes (the user: "make sure theres no
 * ropes anywhere, and no super precise jumps/puzzles"). The west ladder runs from the landing back up to the belfry,
 * so a skipped seal is a climb away, never a softlock. A small bell hangs under balcony A over the courtyard floor
 * (a toy). Secret: from the belfry's east cornice, a two-tile hop to the cumulus bank, its cracked face (`%`) hiding
 * the bell-ringer's niche (an urn, candles).
 *
 * Threat (§6.1, budget 7): two flitter slots (the Wraith 1.5 or the Archangel 2.5) and two crawler slots (the Inkling
 * 1 or the Gravedigger 1.5): mean 6.5, 5–8 per roll. Every enemy is a mob slot.
 */
import type { LevelDef } from '../../../schema/index.ts';

const LEVEL: LevelDef = {
  id: '3S',
  name: 'The Tolling Spire',
  shape: 'tower',
  grid: [
    '####:::::::::####:::::::::####', //  0 the spire | cumulus banked in both top corners
    '####:::::############:::::####', //  1
    '####::##################::####', //  2
    '####::::#.....g......#::::####', //  3 the great bell ('g') under the belfry roof
    '####::::#............#::::%...', //  4
    '##::::::..............::::%...', //  5
    '##::::::..............::::%.ul', //  6 the bell-ringer's niche behind the cracked cloud (%): an urn, candles
    '::::::::.l....P....c..:::#####', //  7 the belfry: seal 3 under the great bell, a crawler; the west arch to the cornice
    ':::::###H###H##########::#####', //  8 the belfry floor and cornices; the ladder (x 12) comes up through it
    '::::::::H###H########::::#####', //  9
    '::::::::H###H########:::::::::', // 10
    '##::::::H##.H......##:::f:::::', // 11 the bell hall (x 11-18); a flitter above balcony B
    '###:::::H##.H........:::::::::', // 12
    '###:::::H##.H........:::::::::', // 13
    '##::::::H##.H.c.P.l..:l::::&&:', // 14 the hall: a crawler at the ladder foot, seal 2, candles | balcony B: candles by the hall door
    '::::::::H#################:&&:', // 15
    '::::::::H#############:::::&&:', // 16
    '::::::::H############::::::&&:', // 17
    '::::::::H############:::f::&&:', // 18 a flitter between the balconies
    '::::::::H############::::::&&:', // 19
    '###:::::H############::::::&&:', // 20 the west ladder (x 8) runs from the landing up to the belfry arch
    '###:::::H############::::::&&:', // 21
    '###:::::H############:&&:P:&&:', // 22 balcony A: seal 1 | vent B rises from it (x 27-28)
    '::::::::H############:&&:#####', // 23
    '::::::::H############:&&:b::::', // 24 a small bell under balcony A
    '::::::::H############:&&::::::', // 25
    '##::::::H############:&&::::::', // 26
    '##::::::H############:&&::::::', // 27
    '::::::::H############:&&::::::', // 28
    '::::::::H############:&&::::::', // 29
    '::::::::H############:&&::::S:', // 30 'S': Nil drops into the courtyard
    ':::E::l:H############:&&::::l:', // 31 the west landing, 'E' the index gate, candles | the courtyard, vent A (x 22-23), candles
    '##############################', // 32
    '##############################', // 33
    '##############################', // 34
    '##############################', // 35
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    f: { id: 'mob', props: { role: 'flitter' } },
    l: 'lantern',
    u: 'urn',
    b: { id: 'bell', props: { ceiling: true, hang: 1 } },
    g: { id: 'bell', props: { ceiling: true, hang: 0 } },
  },
  notes:
    'Shape: tower, standing in the open sky over the cloud sea. Landmark: the pearl bell tower, its great bell hung in ' +
    'the open belfry over seal 3. Signature feature: updrafts lift you balcony to balcony up the east face (each rising ' +
    'from a floor, never a pit) while flitters drift over it; the ladder core climbs to the belfry; the west face is ' +
    'one long fall to the gate. Route: S → vent A → balcony A, seal 1 → vent B → balcony B → the bell hall, seal 2, a ' +
    'crawler → the ladder → the belfry, seal 3, a crawler → the west cornice → the drop → the index gate. Secret: % in ' +
    "the cumulus bank east of the belfry (the bell-ringer's niche: an urn). Target 30–50 s.",
};

export default LEVEL;
