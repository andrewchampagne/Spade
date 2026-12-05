/**
 * 3♣ "The Rootwell" (P3-CL-T11; theme table row 3). Shape: shaft, a tall narrow well split down its middle by the
 * great taproot. Grid 26×36 (small bucket), ≈ 546 air. The rank-3 setup (DESIGN_BIBLE §6.1, The Ascent): a vertical
 * climb past the seals, then a chute to the exit. New role: the Wisp (flitter).
 *
 * Beats (bottom-west, up, over, and down the east side):
 * 1. The well floor: 'S' drops in by a standing lantern; a Glowmite slot patrols the floor to the root's tip.
 * 2. The west climb: a zigzag of rock ledges grown from the well wall and root shelves (one-ways) grown from the
 *    taproot, each jump 3 up and 2–3 across, no precise jumps. Lanterns are the climb's beacons: each hangs or
 *    stands on the root beside a lit ledge (a safe pool, a seal in it); the gaps between are dark, and a Wisp hangs
 *    in each, only its amber eye showing once it douses to dive (§13.2).
 *    Seal 1 on the third ledge (lantern on the root shelf) → dark gap (Wisp) → seal 2 under a lantern hung from the
 *    root shelf above → dark gap (Wisp) → seal 3 on the top ledge.
 * 3. The root's crown: a jump onto a root branch grown off the taproot's knotted top, under the well mouth (a sky
 *    window); a root strand climbs from it into the light, a lantern stands on it and a Glowmite slot patrols it.
 * 4. The chute: step off the crown's east end and drop down the east side, past a lantern ledge on the wall (a slot:
 *    a Glowmite on it or a Wisp in the air), onto a root shelf, then the floor and the index gate (3 over ♣), lit by
 *    its lantern. The gate is seen, locked, from the well floor at the start: the goal is set before the climb.
 * Secret: a cracked '%' knot in the taproot beside the fifth ledge (3 hits) opens a hollow in the root (an urn).
 *
 * Threat (§6.1, budget 7, rolled): crawler slots ×3 (3), flitter slots ×2 (3), one crawler|flitter slot (1 or 1.5):
 * 7 or 7.5 per roll, mean ≈ 7.25. All six enemies are mob slots.
 */
import type { EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn once Request #10 lands): standing art on the cell's floor, `lantern-chain` hung. */
const PROPS: readonly EntityPlacement[] = [
  { id: 'glowcap-cluster', x: 6, y: 33 }, // the well floor, by the drop-in's lantern
  { id: 'glowcap-cluster', x: 5, y: 15 }, // seal 2's ledge
  { id: 'crystal-geode', x: 14, y: 18 }, // the hollow in the root (secret), beside the urn
  { id: 'spore-drift', x: 17, y: 6 }, // spores rising off the root's crown into the well mouth
  { id: 'lantern-chain', x: 22, y: 2 }, // hung over the chute's mouth
  { id: 'pilgrim-waystone', x: 16, y: 33 }, // the east floor: a waymarker on the way to the gate
];


const LEVEL: LevelDef = {
  id: '3C',
  name: 'The Rootwell',
  shape: 'shaft',
  grid: [
    '##########################', //  0 rock
    '##########::::|:::::######', //  1 the well mouth (sky) and the root strand climbing out of it
    '##........::::|:::::....##', //  2
    '##.........:::|::::.....##', //  3
    '##............|.........##', //  4
    '##............|.........##', //  5
    '##...........l|.c.......##', //  6 a lantern on the crown | a Glowmite slot on the crown
    '##......===########.....##', //  7 a root branch off the crown | the taproot's crown (8 wide) | the chute's mouth
    '##.........########.....##', //  8
    '##lP........######......##', //  9 seal 3 on the top ledge | (T21) a lantern at 2,9
    '######......######......##', // 10 the top ledge
    '######.w....#######.....##', // 11 a Wisp slot in the dark gap | a knot on the root's east face
    '##..........#######.....##', // 12
    '##......====######....rl##', // 13 root shelf 7 | a Glowmite-or-Wisp slot and a lantern on the chute's wall ledge
    '##......l...######...#####', // 14 a lantern hung from root shelf 7 | the wall ledge
    '##.P........######...#####', // 15 seal 2 in its pool
    '######......######......##', // 16 ledge 6
    '######......%%..##......##', // 17 the cracked knot | the hollow in the root
    '##..........%%.u##......##', // 18 the urn
    '##......====######......##', // 19 root shelf 5
    '##.....w....######......##', // 20 a Wisp slot in the dark gap
    '##...........####.......##', // 21 the root narrows
    '######.......####===....##', // 22 ledge 4 | the chute's root shelf
    '######.......####.......##', // 23
    '##.......P..l####.......##', // 24 seal 1 | a lantern on root shelf 3
    '##......=====####.......##', // 25 root shelf 3
    '##...........####.......##', // 26
    '##...........#####......##', // 27 a knot
    '######.......#####......##', // 28 ledge 2
    '######........##........##', // 29 the root's tip
    '##............##........##', // 30
    '##.S.....=====##........##', // 31 'S' the drop-in | root shelf 1
    '##............##........##', // 32
    '##l.......c...##..c..E.l##', // 33 lantern | a Glowmite slot | a Glowmite slot | 'E' the index gate | its lantern
    '##########################', // 34 the well floor
    '##########################', // 35
  ],
  legend: {
    l: 'lantern',
    c: { id: 'mob', props: { role: 'crawler' } },
    w: { id: 'mob', props: { role: 'flitter' } },
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    u: 'urn',
  },
  entities: [...PROPS],
  notes:
    'Shape: shaft. Landmark: the great taproot hanging down the well\'s centre, lanterns strung on it, its crown ' +
    'under the well mouth. Signature feature: lanterns as the climb\'s beacons: each lit ledge is a safe pool with a ' +
    'seal, the gaps between are dark, where a Wisp hangs and douses to dive (only its eye glints). Route: S (well ' +
    'floor, crawler) → west climb (3 up and 2–3 across each, rock ledges and root shelves) → seal 1 → Wisp gap ' +
    '→ seal 2 → Wisp gap → seal 3 → over the root\'s crown (crawler) → the east chute (wall ledge: crawler or Wisp) → root shelf → floor ' +
    '(crawler) → the index gate. Secret: % knot in the taproot by root shelf 5 (an urn in the hollow). Target 30–50 s.',
};

export default LEVEL;
