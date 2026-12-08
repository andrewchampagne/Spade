/**
 * 3♠ "The Tolling Spire" (P3-SP-T07; re-cut P3-SP-T21 for combat, the user: "make sure the levels are more focused on
 * fighting enemies and less on navigating messy jumps"). Shape: tower, the pearl bell tower rising from the cloud sea.
 * Grid 28×34 (small bucket). The rank-3 setup (DESIGN_BIBLE §6.1, The Ascent): climb the tower floor by floor, a fight
 * on every floor, to the belfry, then the long fall down the west face to the gate. Introduces the flitters (the
 * Wraith, the Archangel), who drift through the tower's stone between the floors.
 *
 * Beats: drop into the porch at the tower's foot (a crawler) → the west ladder up into the ringing chamber (seal 1, a
 * flitter) → the east ladder up into the bell hall (seal 2, a crawler and an Inkling) → the west ladder up into the
 * belfry (seal 3 under the great bell, a flitter in the open air) → out the west arch, and the fall to the index gate.
 * Every floor is flat and 6 tiles high (room for the Archangel's dive), every climb a ladder, no jump anywhere; the west
 * ladder runs from the landing back up to the arch, so a skipped seal is a climb away, never a softlock. A small bell
 * hangs in the porch (a toy). Secret: the belfry's cracked east wall (`%`) hides the bell-ringer's niche (an urn, a
 * candle).
 *
 * Threat (§6.1, budget 7): two flitter slots (the Wraith 1.5 or the Archangel 2.5), two crawler slots (the Inkling 1 or
 * the Gravedigger 1.5) and a fixed Inkling (1): mean 7.5, 6–9 per roll; 4 of the 5 enemies are mob slots.
 */
import type { LevelDef } from '../../../schema/index.ts';

const LEVEL: LevelDef = {
  id: '3S',
  name: 'The Tolling Spire',
  shape: 'tower',
  grid: [
    '##:::::################:::::', //  0 the spire's gable under the open sky | a cumulus wisp in the corner
    '##:::#######################', //  1 the belfry roof; the east cumulus bank (x 25-27)
    '##:::#........g.........####', //  2 the great bell ('g') under the roof
    ':::::...................####', //  3
    ':::::..............f....####', //  4 a flitter in the open belfry
    ':::::...................%..#', //  5 the bell-ringer's niche behind the cracked wall (%)
    ':::::...................%..#', //  6
    ':::::....l....P......l..%ul#', //  7 the belfry: seal 3 under the great bell; the west arch (x 5) opens on the west face
    '#:::H##H####################', //  8 the belfry floor: the west ladder's top (x 4) at the arch's sill; the hall-2 ladder (x 7) comes up through it
    '#:::H##H####################', //  9
    '#:::H#.H................####', // 10 hall 2, the bell hall (x 6-23)
    '#:::H#.H................####', // 11
    '#:::H#.H................####', // 12
    '#:::H#.H................####', // 13
    '#:::H#.H................####', // 14
    '#:::H#.H..i...P...c.l...####', // 15 an Inkling, seal 2, a crawler, a candle
    '#:::H#################H#####', // 16 the hall-1 ladder (x 22) comes up through the floor
    '#:::H#################H#####', // 17
    '#:::H#................H.####', // 18 hall 1, the ringing chamber
    '#:::H#................H.####', // 19
    '#:::H#...........f....H.####', // 20 a flitter
    '#:::H#................H.#:::', // 21 | the open sky over the porch's east end
    '#:::H#................H.#:::', // 22
    '#:::H#....l....P......H.#:::', // 23 seal 1, a candle
    '#:::H##H#################:::', // 24 the porch ladder (x 7) comes up through the floor
    '#:::H##H#################:::', // 25
    '#:::H#.H.........b.......:::', // 26 the porch, the tower's foot: a small bell (a toy) under the ceiling
    '#:::H#.H.................:::', // 27
    '#:::H#.H.................:::', // 28
    '#:::H#.H.................:S:', // 29 'S': Nil drops in under the open sky
    '#:::H#.H.................:::', // 30
    '#:E:H#.H.....c.......l...:::', // 31 the landing: 'E' the index gate at the foot of the west ladder | the porch: a crawler, a candle
    '############################', // 32
    '############################', // 33
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    f: { id: 'mob', props: { role: 'flitter' } },
    i: { id: 'inkling' },
    l: 'lantern',
    u: 'urn',
    b: { id: 'bell', props: { ceiling: true, hang: 1 } },
    g: { id: 'bell', props: { ceiling: true, hang: 0 } },
  },
  notes:
    'Shape: tower, standing in the open sky over the cloud sea. Landmark: the pearl bell tower, its great bell hung in ' +
    'the open belfry over seal 3. Signature feature: the tower climbed floor by floor up ladders that zig-zag west, east, ' +
    'west, a fight on every flat floor while the flitters drift through the stone between them; the west face is one ' +
    'long fall to the gate. Route: S → the porch, a crawler → ladder → the ringing chamber, seal 1, a flitter → ladder → ' +
    'the bell hall, seal 2, a crawler, an Inkling → ladder → the belfry, seal 3, a flitter → the west arch → the drop → ' +
    "the index gate. Secret: % in the belfry's east wall (the bell-ringer's niche: an urn). Target 30–50 s.",
};

export default LEVEL;
