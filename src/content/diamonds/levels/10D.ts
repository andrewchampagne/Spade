/**
 * 10♦ "The Champion's Lists" (P3-DI-T10; theme table row 10). Shape: hub, the tourney field's heart (the royal stand,
 * the index gate at its foot) with spokes out to three lists. Grid 96×36 (large bucket), ≈ 1400 air. The rank-10
 * setup (DESIGN_BIBLE §6.1, The Crucible): three arena locks, each list closing when its challenge shield (a seal) is
 * struck; the last, the Champion's List, against the Knight-Errant (elite); the other seven seals lie between.
 *
 * Beats:
 * 1. The field: 'S' drops in on its east side, by the Lancers' arch. The royal stand's tiers climb to the royal box;
 *    the index gate (10 over ♦) stands at its west foot, outside every lock. Seals on the stand's second tier.
 * 2. The heralds' galleries: a stormers' rope hangs either side of the royal box (each in the middle of a 7-wide gap,
 *    so both swing both ways) to the galleries on the field's walls (seals); the Ballista on the east gallery turns
 *    on the box and the ropes (its bolts stick in the west wall as ledges for 3 s).
 * 3. The arches (the signature): every list is entered through an arch with a pendulum axe swinging in it, a timed
 *    entry before each trial. A seal waits in each low spoke, clear of the axe.
 * 4. The Squires' List (west, low; arena 1): strike the shield: Squires and a War Hawk, then a Shieldbearer and an
 *    archer on the judges' bench.
 * 5. The Lancers' List (east, low; arena 2): an archer on the dais and a Squire, then the Lancer Knight (the dais
 *    wall stops its lance).
 * 6. The Champion's List (west, high, over the Squires'; arena 3, meant last: the low lists lie by the drop-in, this
 *    one up the ropes): Squires and a War Hawk, then the Knight-Errant.
 * 7. The armoury (east, high): a seal; its back wall is cracked ('%', 3 hits): the champion's purse (an urn).
 * Back on the field: the index gate at the stand's foot.
 *
 * Threat (§6.1, budget 28): the Ballista (2.5) + the Squires' List (2 crawlers, a flitter; a warden, a ranged: 8.5) +
 * the Lancers' List (a ranged, a crawler; a brute: 7) + the Champion's List (2 crawlers, a flitter; the elite: 11.5)
 * = 29.5 every roll. Every enemy is a mob slot; the pendulums are hazards (threat 0).
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn with the biome kit's props). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-royal-banner', x: 47, y: 21 }, // the landmark: the king's banner over the royal box
  { id: 'weald-throne', x: 48, y: 21 },
  { id: 'weald-banner', x: 32, y: 33 }, // the field
  { id: 'weald-banner', x: 63, y: 33 },
  { id: 'weald-weapon-rack', x: 17, y: 33 }, // the Squires' List
  { id: 'weald-lance-rack', x: 93, y: 30 }, // the Lancers' List, on the dais
  { id: 'weald-pavilion', x: 17, y: 21 }, // the Champion's List: the champion's tent
  { id: 'weald-weapon-rack', x: 79, y: 21 }, // the armoury
  { id: 'weald-armour-stand', x: 85, y: 21 },
  { id: 'weald-fallen-knight', x: 90, y: 21 }, // the champion's purse (secret)
];

/** The pendulum axes in the lists' arches (`length`: pivot to blade, the walk row minus the axe's row). */
const AXES: readonly EntityPlacement[] = [
  { id: 'pendulum', x: 25, y: 29, props: { ceiling: true, length: 4 } }, // the Squires' arch
  { id: 'pendulum', x: 25, y: 17, props: { ceiling: true, length: 4, phase: 96 } }, // the Champion's arch
  { id: 'pendulum', x: 69, y: 29, props: { ceiling: true, length: 4, phase: 192 } }, // the Lancers' arch
];

/** Arena 1, the Squires' List: striking its shield closes the arch. */
const SQUIRES: ArenaDef = {
  id: 'squires-list',
  rect: { x: 2, y: 24, w: 18, h: 10 },
  trigger: 'seal',
  sealAt: { x: 10, y: 33 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 5, y: 33 },
      { enemy: 'mob', role: 'crawler', x: 16, y: 33 },
      { enemy: 'mob', role: 'flitter', x: 12, y: 27 },
    ],
    [
      { enemy: 'mob', role: 'warden', x: 15, y: 33 },
      { enemy: 'mob', role: 'ranged', x: 3, y: 29 },
    ],
  ],
};

/** Arena 2, the Lancers' List. */
const LANCERS: ArenaDef = {
  id: 'lancers-list',
  rect: { x: 76, y: 24, w: 18, h: 10 },
  trigger: 'seal',
  sealAt: { x: 84, y: 33 },
  waves: [
    [
      { enemy: 'mob', role: 'ranged', x: 91, y: 30 },
      { enemy: 'mob', role: 'crawler', x: 79, y: 33 },
    ],
    [{ enemy: 'mob', role: 'brute', x: 78, y: 33 }],
  ],
};

/** Arena 3, the Champion's List (the last lock): the Knight-Errant in its last wave. */
const CHAMPION: ArenaDef = {
  id: 'champions-list',
  rect: { x: 2, y: 11, w: 18, h: 11 },
  trigger: 'seal',
  sealAt: { x: 10, y: 21 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 5, y: 21 },
      { enemy: 'mob', role: 'crawler', x: 16, y: 21 },
      { enemy: 'mob', role: 'flitter', x: 12, y: 15 },
    ],
    [{ enemy: 'mob', role: 'elite', x: 6, y: 21 }],
  ],
};

const LEVEL: LevelDef = {
  id: '10D',
  name: "The Champion's Lists",
  shape: 'hub',
  grid: [
    '################################################################################################', //  0
    '################################################################################################', //  1
    '################################################################################################', //  2
    '################################################################################################', //  3
    '################################################################################################', //  4
    '################################################################################################', //  5
    '################################################################################################', //  6
    '################################################################################################', //  7
    '################################################################################################', //  8
    '################################################################################################', //  9
    '################################################################################################', // 10
    '##..................############################################################################', // 11 the Champion's List
    '##..................############################################################################', // 12
    '##..................############################################################################', // 13
    '##..................############................................################################', // 14 the field of the lists (the hub)
    '##..................##..####..##................................################################', // 15
    '##..................##..####..##................................##........##............########', // 16 the armoury
    '##..................!...................................................................########', // 17
    '##====..............!...................................................................########', // 18
    '##..................!...................................................................%....###', // 19 the cracked wall | the champion's purse
    '##..................!...................................................................%....###', // 20
    '##.....l..P...l.....!............P.l.......................s.lP...............l...P...l.%..ul###', // 21
    '################################======.......######.......======################################', // 22 the heralds' galleries (one-way) | the royal box
    '################################.............######.............################################', // 23
    '##..................############............l######l............############..................##', // 24 the Squires' List | the Lancers' List
    '##..................############...........##########...........############..................##', // 25 the royal stand
    '##..................############...........##########...........############..................##', // 26
    '##..................##..####..##.........P.##########.P.........##..####..##..................##', // 27
    '##..................##..####..##.........##############.........##..####..##..................##', // 28 the arches (pendulum axes)
    '##..................!....................##############....................!..................##', // 29
    '##====..............!....................##############....................!..................##', // 30
    '##..................!..................##################..................!..............######', // 31
    '##..................!..................##################..................!..............######', // 32
    '##.....l..P...l.....!........P...l...E.##################.l.S.....P........!....l...P...l.######', // 33 the lists' shields (seals) | the gate at the stand's foot | 'S' | the dais
    '################################################################################################', // 34
    '################################################################################################', // 35
  ],
  legend: {
    s: { id: 'mob', props: { role: 'sentinel', facing: -1 } },
    l: 'lantern',
    u: 'urn',
  },
  entities: [
    { id: 'rope', x: 41, y: 14, props: { length: 6 } }, // the royal box ↔ the west gallery
    { id: 'rope', x: 54, y: 14, props: { length: 6 } }, // the royal box ↔ the east gallery
    ...AXES,
    ...PROPS,
  ],
  arenas: [SQUIRES, LANCERS, CHAMPION],
  notes:
    "Shape: hub. Landmark: the royal stand at the field's heart, the index gate at its foot. Signature " +
    "feature: pendulum axes in the lists' arches, a timed entry before each trial. Route: S → the field → the " +
    "stand (seals) → the Squires' List (arena; Squires, hawk, then a Shieldbearer and an archer) and the Lancers' " +
    'List (arena; archer, Squire, then the Lancer Knight) in either order → the ropes from the royal box to the ' +
    "heralds' galleries (seals; the Ballista) → the armoury (a seal) → the Champion's List (arena, meant last: " +
    "Squires, hawk, then the Knight-Errant) → the index gate at the stand's foot. Secret: % at the armoury's back " +
    '(an urn). Target 90–120 s.',
};

export default LEVEL;
