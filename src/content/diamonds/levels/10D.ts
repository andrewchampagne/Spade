/**
 * 10♦ "The Champion's Lists" (P3-DI-T10; re-cut for combat in T25, the CLUBS T24 rules; was a hub of three lists
 * reached by ropes round the royal stand). Shape: hub, three kinds of trial room on one floor: the WIDE list, the
 * TALL tower, the OPEN list; the index gate in its own alcove past the last, outside every lock. Grid 96×28 (large
 * bucket), ≈ 1450 air. The lists lie open to the dusk; the tower, the arches and the alcoves are under roofs.
 *
 * The rank-10 setup (DESIGN_BIBLE §6.1, The Crucible): three locks, each closing when its challenge shield (a seal)
 * is struck; the last, the Champion's List, against the Knight-Errant (elite). The other seven seals lie between.
 *
 * Beats (west to east, the lists in any order):
 * 1. The landing ('S') under the west stand.
 * 2. The Lancers' List (WIDE, lock 1): two judges' benches 4 up and a high bench 4 above them; seals on both
 *    benches; the shield on the floor. Wave 1 two Squires and a War Hawk; wave 2 the Lancer Knight (the closed gates
 *    stop his lance) and an archer on the west bench.
 * 3. The first arch: a pendulum axe swings in it (a timed crossing, the Weald's signature).
 * 4. The Heralds' Tower (TALL, lock 2, locked from its top tier): tiers 4 apart, a ladder up each wall; seals on the
 *    tiers, the shield on the top tier under the heralds' great drum. Wave 1 a Squire, a War Hawk and a rolled
 *    crawler-or-flitter; wave 2 an archer on a mid tier and a Shieldbearer on the floor.
 * 5. The second arch: its axe swings half a beat behind the first.
 * 6. The Champion's List (OPEN, lock 3, the landmark: the champions' banners under the open sky): side tiers on
 *    ladders with a seal each, the shield mid-floor. Wave 1 two Squires and a War Hawk; wave 2 the Knight-Errant.
 * 7. The alcove past the east gate: the index gate (10 over ♦).
 * Secret: the landing's west wall is cracked ('%', 3 hits): the champion's purse (an urn).
 *
 * Threat (§6.1, budget 28, rolled): the Lancers' List 1 + 1 + 1.5 then 4 + 2 · the tower 1 + 1.5 + 1–1.5 then 2 + 3 ·
 * the Champion's List 1 + 1 + 1.5 then 8: 29.5–30 per roll. Every enemy is a mob slot; the axes are hazards (threat
 * 0). Props by id (drawn by the biome view, T12).
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** The Lancers' List: cols 7–36, rows 4–23; its shield (22, 23) locks it; gates at cols 6 and 37. */
const LANCERS_LIST: ArenaDef = {
  id: 'lancers-list',
  rect: { x: 7, y: 4, w: 30, h: 20 },
  trigger: 'seal',
  sealAt: { x: 22, y: 23 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 9, y: 23 },
      { enemy: 'mob', role: 'crawler', x: 34, y: 23, delay: 30 },
      { enemy: 'mob', role: 'flitter', x: 22, y: 10, delay: 90 },
    ],
    // The Lancer Knight: the closed gates are its stun posts, the benches the way over the charge.
    [
      { enemy: 'mob', role: 'brute', x: 30, y: 23 },
      { enemy: 'mob', role: 'ranged', x: 14, y: 19, delay: 60 },
    ],
  ],
};

/** The Heralds' Tower: cols 43–58, rows 2–23; its shield on the top tier (50, 7) locks it; gates at cols 42 and 59. */
const HERALDS_TOWER: ArenaDef = {
  id: 'heralds-tower',
  rect: { x: 43, y: 2, w: 16, h: 22 },
  trigger: 'seal',
  sealAt: { x: 50, y: 7 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 45, y: 7 },
      { enemy: 'mob', role: 'flitter', x: 50, y: 4, delay: 40 },
      { enemy: 'mob', role: 'crawler|flitter', x: 55, y: 11, delay: 90 },
    ],
    [
      { enemy: 'mob', role: 'ranged', x: 45, y: 11 },
      { enemy: 'mob', role: 'warden', x: 50, y: 23, delay: 60 },
    ],
  ],
};

/** The Champion's List: cols 65–90, rows 2–23; its shield (77, 23) locks it; gates at cols 64 and 91. */
const CHAMPIONS_LIST: ArenaDef = {
  id: 'champions-list',
  rect: { x: 65, y: 2, w: 26, h: 22 },
  trigger: 'seal',
  sealAt: { x: 77, y: 23 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 68, y: 23 },
      { enemy: 'mob', role: 'crawler', x: 87, y: 23, delay: 30 },
      { enemy: 'mob', role: 'flitter', x: 77, y: 10, delay: 90 },
    ],
    // The Knight-Errant, alone under the open sky.
    [{ enemy: 'mob', role: 'elite', x: 82, y: 23 }],
  ],
};

/** The pendulum axes in the arches (`length`: pivot to blade, the walk row minus the axe's row). */
const AXES: readonly EntityPlacement[] = [
  { id: 'pendulum', x: 40, y: 19, props: { ceiling: true, length: 4 } }, // the first arch
  { id: 'pendulum', x: 61, y: 19, props: { ceiling: true, length: 4, phase: 144 } }, // the second, half a swing behind
];

/** Prop clusters, by id (drawn by the biome view). */
const PROPS: readonly EntityPlacement[] = [
  { id: 'weald-lance-rack', x: 17, y: 23 }, // the Lancers' List
  { id: 'weald-banner', x: 27, y: 23 },
  { id: 'weald-target', x: 32, y: 23 },
  { id: 'weald-herald-stand', x: 54, y: 23 }, // the Heralds' Tower
  { id: 'weald-trophy', x: 47, y: 7 },
  { id: 'weald-royal-banner', x: 74, y: 23 }, // the landmark: the champions' banners
  { id: 'weald-royal-banner', x: 80, y: 23 },
  { id: 'weald-armour-stand', x: 86, y: 15 },
  { id: 'weald-rosebush', x: 70, y: 23 },
  { id: 'weald-throne', x: 95, y: 23 }, // the champion's seat in the gate's alcove
  { id: 'weald-fallen-knight', x: 0, y: 22 }, // the champion's purse (secret)
];

const LEVEL: LevelDef = {
  id: '10D',
  name: "The Champion's Lists",
  shape: 'hub',
  grid: [
    '################################################################################################', //  0
    '################################################################################################', //  1
    '###########################################..l....####..l..#######::::::::::::::::::::::::######', //  2 the Heralds' Tower's loft, its great drum | the Champion's List open to the dusk
    '###########################################.......####.....#######::::::::::::::::::::::::######', //  3
    '########::::::::::::::::::::::::::::#######................#######::::::::::::::::::::::::######', //  4 the Lancers' List open to the dusk
    '########::::::::::::::::::::::::::::#######................#######::::::::::::::::::::::::######', //  5
    '########::::::::::::::::::::::::::::#######................#######::::::::::::::::::::::::######', //  6
    '########::::::::::::::::::::::::::::#######.......P........#######::::::::::::::::::::::::######', //  7 seal on the tower's top tier (lock 2)
    '########::::::::::::::::::::::::::::#######H==========.....######::::::::::::::::::::::::::#####', //  8 the tower's top tier | the Champion's List
    '########::::::::::::::::::::::::::::#######H...............######::::::::::::::::::::::::::#####', //  9
    '########::::::::::::::::::::::::::::#######H...............######::::::::::::::::::::::::::#####', // 10
    '########::::::::::::::::::::::::::::#######H............P..######::::::::::::::::::::::::::#####', // 11
    '#######::::::::::::::::::::::::::::::######H====......====H######::::::::::::::::::::::::::#####', // 12 the Lancers' List | the tower's mid tiers
    '#######::::::::::::::::::::::::::::::######H..............H######::::::::::::::::::::::::::#####', // 13
    '#######::::::::::::::::::::::::::::::######H..............H######::::::::::::::::::::::::::#####', // 14
    '#######::::::::::::::::::::::::::::::######H........P.....H######::::P::::::::::::::::::P::#####', // 15 seals on the side tiers
    '#######::::::::::==========::::::::::######H....======....H######H=====::::::::::::::=====H#####', // 16 the high bench (one-way) | the champion's side tiers on ladders
    '#######::::::::::::::::::::::::::::::######H..............H######H::::::::::::::::::::::::H#####', // 17
    '##..l.#::::::::::::::::::::::::::::::######H..............H######H::::::::::::::::::::::::H#..l.', // 18 the landing | the alcove
    '##....#:::::P::::::::::::::::::P:::::!....!H..P...........H!....!H::::::::::::::::::::::::H#....', // 19 seals on the benches | the arches (pendulum axes), gates both ends
    '##....!:::======::::::::::::======:::!....!H====......====H!....!H::::::::::::::::::::::::H!....', // 20 the judges' benches (one-way)
    '.%....!::::::::::::::::::::::::::::::!....!H..............H!....!H::::::::::::::::::::::::H!....', // 21
    '.%....!::::::::::::::::::::::::::::::!....!H..............H!....!H::::::::::::::::::::::::H!....', // 22
    'u%.S..!::l::::::::::::P::::::::::::l:!.l..!H..............H!..l.!H::::::l::::P:::::l::::::H!.E..', // 23 the cache, 'S' | the challenge shields (locks 1 and 3) | 'E' the index gate in its alcove
    '################################################################################################', // 24
    '################################################################################################', // 25
    '################################################################################################', // 26
    '################################################################################################', // 27
  ],
  legend: {
    l: 'lantern',
    u: 'urn',
  },
  entities: [...AXES, ...PROPS],
  arenas: [LANCERS_LIST, HERALDS_TOWER, CHAMPIONS_LIST],
  notes:
    "Shape: hub (three kinds of trial room on one floor). Landmark: the Champion's List under the open sky, the " +
    "champions' banners. Signature feature: three locks, each a different room: the WIDE Lancers' List (benches 4 " +
    "apart, the Lancer Knight), the TALL Heralds' Tower (tiers 4 apart, a ladder up each wall, locked from its top), " +
    "the OPEN Champion's List (the Knight-Errant); pendulum axes swing in the arches between them. Route: S → the " +
    "Lancers' List (3 seals) → arch → the tower (4 seals) → arch → the Champion's List (3 seals) → the index gate in " +
    "its alcove. Secret: % in the landing's west wall (an urn). Target 90–130 s.",
};

export default LEVEL;
