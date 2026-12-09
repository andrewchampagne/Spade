/**
 * 7♠ "The Falling Sky" (P3-SP-T15). Shape: shaft, the cathedral's broken spire descended from its crown. Grid 36×47
 * (medium bucket). The rank-7 setup (DESIGN_BIBLE §6.1, §6.3, The Pursuit): breaking seal 1 in the crown wakes the
 * Collapsing Cloudbank, the cloud ceiling falling in from above; outrun it down to the rest. Combat first (the user,
 * 2026-12-08): four flat halls stacked under the crown, each crossed end to end, joined by plain drops in their
 * vestibules (a ladder back up beside every drop, so no route dead-ends); no jump in the route.
 *
 * Beats: the crown (seal 1 wakes the cloudbank) → drop east → T1, the bell loft (seals 2–3; a flitter, an acolyte
 * and a crawler slot) → drop west → T2, the scriptorium: seal 4 slams its gates, two waves (the cloudbank holds while
 * a hall is locked) → drop east → T3, the reliquary (seals 5–6; a sentinel slot and a warden slot) → drop west → T4,
 * the crypt: seal 7 locks it, two waves → the east vestibule and the index gate. The cloudbank never covers an
 * unbroken seal (it stops 4 tiles short) and recedes when the last one breaks.
 *
 * Threat (§6.1, budget 19): T1 a crawler, a ranged and a flitter slot; T2 waves a crawler and a flitter, then a
 * ranged slot; T3 a sentinel and a warden slot; T4 waves two crawlers, then a flitter slot. Every enemy is a slot.
 * Secret: the bell-ringer's cell in the crown's west wall (an urn).
 */
import type { ArenaDef, LevelDef } from '../../../schema/index.ts';
import { OBJECTIVES } from '../../../sim/tuning.ts';

/** T2, the scriptorium: cols 6–29, rows 18–24; seal 4 at (18, 24); gates at cols 5 and 30 (rows 20–24). */
const SCRIPTORIUM: ArenaDef = {
  id: 'scriptorium',
  rect: { x: 6, y: 18, w: 24, h: 7 },
  trigger: 'seal',
  sealAt: { x: 18, y: 24 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 8, y: 24 },
      { enemy: 'mob', role: 'flitter', x: 27, y: 20, delay: 30 },
    ],
    [{ enemy: 'mob', role: 'ranged', x: 27, y: 24 }],
  ],
};

/** T4, the crypt: cols 6–29, rows 36–42; seal 7 at (18, 42); gates at cols 5 and 30 (rows 38–42). */
const CRYPT: ArenaDef = {
  id: 'crypt',
  rect: { x: 6, y: 36, w: 24, h: 7 },
  trigger: 'seal',
  sealAt: { x: 18, y: 42 },
  waves: [
    [
      { enemy: 'mob', role: 'crawler', x: 8, y: 42 },
      { enemy: 'mob', role: 'crawler', x: 27, y: 42, delay: 30 },
    ],
    [{ enemy: 'mob', role: 'flitter', x: 18, y: 38 }],
  ],
};

const LEVEL: LevelDef = {
  id: '7S',
  name: 'The Falling Sky',
  shape: 'shaft',
  grid: [
    '##########::::::::::::::::##########', //  0 the crown of the broken spire, open to the overcast
    '##########::::::::::::::::##########', //  1
    '##########::::::::::::::::##########', //  2
    '#####::::S:::::::::::::::::::::::::#', //  3 'S': Nil drops into the crown
    '#####::::::::::::::::::::::::::::::#', //  4
    '#..%#::::::::::::::::::::::::::::::#', //  5 the bell-ringer's cell behind a cracked wall (%)
    '#ul%#:::::::l:::::P::::::l:::::::::#', //  6 the cell: an urn, candles | the crown: candles, seal 1 (it wakes the cloudbank)
    '################################..H#', //  7 the crown floor; the drop (x 32-33) and its ladder back up (x 34)
    '################################..H#', //  8
    '#....#####....::::::::....#####...H#', //  9 T1, the bell loft: its broken roof light
    '#....###....................###...H#', // 10
    '#................f................H#', // 11 a flitter slot
    '#.................................H#', // 12
    '#.................................H#', // 13
    '#.................................H#', // 14
    '#.......r.P.....l.....P...c.......H#', // 15 an acolyte slot, seal 2, candles, seal 3, a crawler slot at the east door
    '#H..################################', // 16 the drop (x 2-3), its ladder back up (x 1)
    '#H..################################', // 17
    '#H...#####................#####....#', // 18 T2, the scriptorium (a lock): gates at x 5 and x 30
    '#H...###....................###....#', // 19
    '#H...!........................!....#', // 20
    '#H...!........................!....#', // 21
    '#H...!........................!....#', // 22
    '#H...!........................!....#', // 23
    '#H...!......l.....P.....l.....!....#', // 24 seal 4 between candles locks it
    '################################..H#', // 25 the drop (x 32-33), its ladder (x 34)
    '################################..H#', // 26
    '#....#####..::........::..#####...H#', // 27 T3, the reliquary: two lancets
    '#....###....::........::....###...H#', // 28
    '#...........::........::..........H#', // 29
    '#.................................H#', // 30
    '#.................................H#', // 31
    '#.................................H#', // 32
    '#.........P...t...l...P...k.......H#', // 33 seal 5, a sentinel slot, candles, seal 6, a warden slot
    '#H..################################', // 34 the drop (x 2-3), its ladder (x 1)
    '#H..################################', // 35
    '#H...#####................#####....#', // 36 T4, the crypt (a lock): gates at x 5 and x 30
    '#H...###....................###....#', // 37
    '#H...!........................!....#', // 38
    '#H...!........................!....#', // 39
    '#H...!........................!....#', // 40
    '#H...!........................!....#', // 41
    '#H...!...l........P........l..!..E.#', // 42 seal 7 between candles locks it | 'E' the index gate in the east vestibule
    '####################################', // 43
    '####################################', // 44
    '####################################', // 45
    '####################################', // 46
  ],
  legend: {
    c: { id: 'mob', props: { role: 'crawler' } },
    f: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'ranged' } },
    t: { id: 'mob', props: { role: 'sentinel' } },
    k: { id: 'mob', props: { role: 'warden', facing: -1 } },
    l: 'lantern',
    u: 'urn',
  },
  arenas: [SCRIPTORIUM, CRYPT],
  pursuit: { from: 'above', speed: 0.9, graceTicks: OBJECTIVES.threatGrace },
  notes:
    'Shape: shaft, the broken spire descended from its crown. Landmark: the crown open to the overcast, where seal 1 ' +
    'wakes the Collapsing Cloudbank. Signature feature: the falling sky itself, the cloud ceiling coming down the spire ' +
    'hall by hall while you fight across each one; two halls lock (the cloudbank holds while they do). Route: S → seal 1 ' +
    '(the cloudbank wakes) → drop → the bell loft (seals 2–3) → drop → the scriptorium (seal 4 locks it: 2 waves) → drop ' +
    '→ the reliquary (seals 5–6, a sentinel and a warden slot) → drop → the crypt (seal 7 locks it: 2 waves) → the index ' +
    'gate. A ladder beside every drop. Secret: % in the crown\'s west wall (the bell-ringer\'s cell: an urn). ' +
    'Target 50–80 s.',
};

export default LEVEL;
