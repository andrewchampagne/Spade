/**
 * 8♦ "The Breached Bailey" (P3-DI-T08; re-cut for combat in T25, the CLUBS T24 rules; was "The Curtain Wall", a
 * gallery of tower rooms joined by rope swings). Shape: hollow, the OPEN one of the large trials: the castle's outer
 * bailey under the dusk sky, one 52×18 courtyard the camera holds, entered through the breach the siege blew in the
 * curtain wall. Grid 80×26 (large bucket), ≈ 1400 air.
 *
 * The rank-8 setup (DESIGN_BIBLE §6.1, The Siege), as one long `enter` lock (CLUBS' 8♣ pattern, the user's ask
 * there: a chamber where the soldiers keep coming): stepping through the breach slams it and the east gate; four
 * trickling waves pour in; the eight seals wait on the hoarding, the siege scaffolds and the floor. New role: the
 * Lancer Knight (brute), whose charge runs the flat floor; the well and the cart stop his lance (stuck 1 s: the
 * punish), the scaffolds and the hoarding are the way over it.
 *
 * Beats:
 * 1. The siege camp outside the breach: 'S', the sappers' fire. Through the breach into the bailey: the lock.
 * 2. Wave 1, the breach floods: Squires on the floor and the scaffolds, a War Hawk in the open air above.
 * 3. Wave 2, the hoarding: an archer on the long hoarding, a Shieldbearer on the floor, a Squire behind.
 * 4. Wave 3, the Lancer Knight between the well and the cart; a Squire and a War Hawk a beat later.
 * 5. Wave 4: a Shieldbearer and a Squire. All the while the castle's Ballista on the hoarding's east end shoots the
 *    length of the bailey (its bolts stick in the curtain wall as ledges for 3 s).
 * 6. The gates open: the postern court under the gatehouse (the landmark: its portcullis and the castle's Ballista
 *    over it), the index gate (8 over ♦), outside the lock.
 * Secret: the camp's west wall is cracked ('%', 3 hits): the sappers' cache (an urn).
 *
 * Threat (§6.1, budget 22, rolled): waves 1 + 1 + 1.5 + 1–1.5 + 1 · 2 + 3 + 1 · 4 + 1 + 1.5 · 3 + 1, the Ballista
 * 2.5: 24.5–25 per roll. Every enemy is a mob slot. Props by id (drawn by the biome view, T12).
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** The bailey: cols 13–64, rows 6–23; stepping in locks it; the breach (col 12) and the east gate (col 65) slam. */
const BAILEY: ArenaDef = {
  id: 'bailey',
  rect: { x: 13, y: 6, w: 52, h: 18 },
  trigger: 'enter',
  waves: [
    // Wave 1, the breach floods: Squires on the floor and the scaffolds, a War Hawk in the open air.
    [
      { enemy: 'mob', role: 'crawler', x: 16, y: 23 },
      { enemy: 'mob', role: 'crawler', x: 61, y: 23, delay: 60 },
      { enemy: 'mob', role: 'flitter', x: 38, y: 10, delay: 150 },
      { enemy: 'mob', role: 'crawler|flitter', x: 22, y: 19, delay: 260 },
      { enemy: 'mob', role: 'crawler', x: 55, y: 19, delay: 360 },
    ],
    // Wave 2, the hoarding: the archer up top, a Shieldbearer holding the floor, a Squire behind.
    [
      { enemy: 'mob', role: 'ranged', x: 44, y: 15 },
      { enemy: 'mob', role: 'warden', x: 40, y: 23, delay: 90 },
      { enemy: 'mob', role: 'crawler', x: 30, y: 15, delay: 200 },
    ],
    // Wave 3, the Lancer Knight between the well and the cart (bait the charge into one), escorts a beat later.
    [
      { enemy: 'mob', role: 'brute', x: 40, y: 23 },
      { enemy: 'mob', role: 'crawler', x: 15, y: 23, delay: 150 },
      { enemy: 'mob', role: 'flitter', x: 52, y: 9, delay: 280 },
    ],
    // Wave 4, the last surge.
    [
      { enemy: 'mob', role: 'warden', x: 24, y: 23 },
      { enemy: 'mob', role: 'crawler', x: 57, y: 23, delay: 60 },
    ],
  ],
};

/** Prop clusters, by id (drawn by the biome view). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-campfire', x: 4, y: 15 }, // the sappers' fire in the siege camp
  { id: 'weald-tent', x: 10, y: 15 },
  { id: 'weald-weapon-rack', x: 21, y: 23 },
  { id: 'weald-banner', x: 40, y: 15 }, // the castle's banner on the hoarding
  { id: 'weald-fallen-knight', x: 35, y: 23 },
  { id: 'weald-rosebush', x: 44, y: 23 },
  { id: 'weald-royal-banner', x: 68, y: 23 }, // the gatehouse's banner in the postern court
  { id: 'weald-armour-stand', x: 77, y: 23 },
  { id: 'weald-fallen-knight', x: 1, y: 15 }, // the cache (secret)
];

const LEVEL: LevelDef = {
  id: '8D',
  name: 'The Breached Bailey',
  shape: 'hollow',
  grid: [
    '###:::::::::#::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  0 the dusk over the siege camp and the bailey
    '###:::::::::#::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  1
    '###::::::::##::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  2 the curtain wall's broken stump
    '###::::::::##::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  3
    '###::::::::##::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  4
    '###::::::::##::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  5
    '###::::::::##::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  6
    '###::::::::##::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  7
    '###::::::::##::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  8
    '###::::::::##::::::::::::::::::::::::::::::::::::::::::::::::::::###############', //  9
    '###::::::::##::::::::::::::::::::::::::::::::::::::::::::::::::::###############', // 10
    '###::::::::##::::::::::::::::::::::::::::::::::::::::::::::::::::###############', // 11
    '###:::::::::!::::::::::::::::::::::::::::::::::::::::::::::::::::###############', // 12 the breach: the west gate (the lock slams it)
    '..%:::::::::!::::::::::::::::::::::::::::::::::::::::::::::::::::###############', // 13 the sappers' cache behind a cracked wall
    '..%:::::::::!::::::::::::::::::::::::::::::::::::::::::::::::::::###############', // 14
    'u.%:::S:l:::!:::P:::::::::::::::::P::::::::::P:::::::::::::::t::P###############', // 15 'S' in the siege camp | seals on the hoarding | the castle's Ballista
    '#############======H:::::::H=======================H:::::::H=====#..............', // 16 the hoarding (one-way), four ladders | the postern court under the gatehouse
    '#############::::::H:::::::H:::::::::::::::::::::::H:::::::H:::::#..............', // 17
    '#############::::::H:::::::H:::::::::::::::::::::::H:::::::H:::::#..............', // 18
    '#############::::::H:::P:::H:::::::::::::::::::::::H::::P::H:::::#..............', // 19 seals on the siege scaffolds
    '#############::::::H======:H:::::::::::::::::::::::H:======H:::::!..............', // 20 the scaffolds (one-way) | the east gate
    '#############::::::H:::::::H:::::::::::::::::::::::H:::::::H:::::!..............', // 21
    '#############::::::H:::::::H:::##::::::::::::::##::H:::::::H:::::!..............', // 22 the well and the cart (they stop a lance)
    '#############:P::::H:::::l:H:::##:::::P::::::::##::Hl::::::H:::::!....l...E.....', // 23 seals on the floor | 'E' the index gate in the postern court
    '################################################################################', // 24
    '################################################################################', // 25
  ],
  legend: {
    t: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [...PROPS],
  arenas: [BAILEY],
  notes:
    "Shape: hollow (the open one). Landmark: the gatehouse over the postern court, its portcullis and the castle's " +
    'Ballista on the hoarding. Signature feature: the siege as one long lock: through the breach, both gates slam and ' +
    'four waves pour into one open bailey the camera holds (two tiers 4 apart: the scaffolds, then the hoarding; four ' +
    "ladders); the Lancer Knight's charge runs the floor between the well and the cart. Seals: four on the hoarding, " +
    'two on the scaffolds, two on the floor. Route: S → the breach (the lock: 4 waves) → seals → the east gate → the ' +
    "index gate in the postern court. Secret: % in the camp's west wall (an urn). Target 70–100 s.",
};

export default LEVEL;
