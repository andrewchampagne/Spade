/**
 * 4♣ "The Ambush", the CLUBS re-cut (P3-CL-T12; theme table row 4) of the slice level (P2-T09, core's
 * `levels/4C.ts`, which this id overrides). Shape: terraces, a stepped descent from the top-left drop-in to the sunken
 * hall at the bottom right and back along the exit corridor. Grid 48×28 (small bucket), ≈ 645 air. The re-cut keeps
 * the route, the arena and its waves; it carves the plain lower-left slab into the root grotto (the secret) under a
 * sky chimney and opens a sky window in the root shaft's wall, and hangs lanterns by the mechanics (2♣'s motif: amber light marks a mechanic). The rank-4 setup (DESIGN_BIBLE §6.1): one seal locks an arena for 2 waves. The level's one new idea is the
 * glowbloom (§12.2): strike it, its '+' bridge lights for 6 s. Taught twice: first over a shallow safe dip, then over
 * black water with a flitter in the air.
 *
 * Beats (terraces, left to right, top to bottom):
 * 1. The drop-in hall: 'S' at the top-left, a lantern overhead. Seal 1 is a few steps away: the first swing pays.
 * 2. Glowbloom A on the shelf's lip, a lantern hung over it; its bridge spans a 2-deep dip (a crawler slot patrols it; fall in and hop out).
 *    Across: seal 2 and the Lantern Monk (a fixed set piece), cornered on the far shelf over the shaft.
 * 3. The root shaft: hop down two root one-ways onto the mid hall's ledge (a crawler-or-flitter slot: pogo it); the
 *    ledge runs west into an alcove under a window in the shaft wall (the far cavern shows through).
 * 4. Glowbloom B at the ledge's lip; its bridge spans 7 tiles of black water (unjumpable; a dunk costs a heart and
 *    respawns on the ledge), an optional flitter in the air above, a lantern hung over the water from the hanging
 *    rock. Across, a lantern, and the chute down.
 * 5. The sunken hall (the arena): the chute drops onto a root ledge above seal 3. Breaking it slams the gates; wave 1
 *    is three crawler slots (one may roll a flitter), wave 2 a ranged slot (the Monk) on the root shelf plus an
 *    optional crawler.
 * 6. The gates open: the exit corridor runs back west past the grotto; seal 4 by the gate is the last; "The way is
 *    open"; the index gate (4 over ♣) stands at the corridor's end.
 * Secret: a cracked '%' wall (3 hits) at the corridor's west end, lit by its lantern, opens the root grotto: a carved
 *    cave in the old slab with a root shelf, an overhang and its lantern, an urn, and a sky window rising into a
 *    chimney (the far cavern shows through).
 *
 * Threat (§6.1, budget 10, rolled): Monk 2, dip crawler 1, ledge 1–1.5, water flitter 0 or 1.5, wave 1 3–3.5,
 * wave 2 2–3: 9–12.5 per roll, mean ≈ 10.75. 8 of 9 enemies are mob slots; the Monk on its perch is the set piece.
 */
import type { ArenaDef, EntityPlacement, LevelDef } from '../../../schema/index.ts';

/** Prop clusters, by id (drawn once Request #10 lands): standing art on the cell's floor. */
const PROPS: readonly EntityPlacement[] = [
  { id: 'pilgrim-waystone', x: 5, y: 5 }, // the drop-in hall
  { id: 'glowcap-cluster', x: 18, y: 5 }, // the far shelf, short of seal 2 and the Monk
  { id: 'oil-barrel', x: 16, y: 8 }, // the dry dip under bridge A
  { id: 'candle-shrine', x: 24, y: 14 }, // the mid hall's alcove under the shaft window
  { id: 'glowcap-cluster', x: 7, y: 27 }, // the root grotto (secret)
  { id: 'spore-drift', x: 10, y: 27 }, // spores rising into the grotto's sky chimney
  { id: 'crystal-geode', x: 31, y: 27 }, // the sunken hall (arena), by its west gate
  { id: 'spore-drift', x: 41, y: 27 }, // the sunken hall, by seal 3
];

/**
 * The ambush arena, grid tiles: cols 29–47, rows 20–27. Trigger: seal 3 at (44, 27).
 * Gates ('!'): the chute's mouth at row 19, cols 45–47 (just above the rect's top edge) and the exit gate at col 28,
 * rows 25–27 (just outside its left edge). They stand open until seal 3 breaks.
 */
const AMBUSH: ArenaDef = {
  id: 'ambush',
  rect: { x: 29, y: 20, w: 19, h: 8 },
  trigger: 'seal',
  sealAt: { x: 44, y: 27 },
  waves: [
    // Wave 1: three crawler slots: two on the floor, one on the root ledge under the chute (it may roll a flitter).
    [
      { enemy: 'mob', role: 'crawler', x: 34, y: 27 },
      { enemy: 'mob', role: 'crawler', x: 40, y: 27 },
      { enemy: 'mob', role: 'crawler|flitter', x: 46, y: 23, delay: 30 },
    ],
    // Wave 2: a ranged slot on the root shelf (the suit's Monk), an optional crawler on the floor a beat later.
    [
      { enemy: 'mob', role: 'ranged', x: 32, y: 23 },
      { enemy: 'mob', role: 'crawler', x: 38, y: 27, chance: 0.5, delay: 60 },
    ],
  ],
};

const LEVEL: LevelDef = {
  id: '4C',
  name: 'The Ambush',
  shape: 'terraces',
  grid: [
    '################################################', //  0 rock ceiling
    '....l.....l..:::::...l###..l....################', //  1 lantern over the start | a lantern by glowbloom A (amber marks the mechanic) | a sky window over the dip | a hanging rock | lantern over the shaft | (T21) a lantern at 21,1
    '..S..........:::::.....#........################', //  2 'S' the drop-in
    '................................################', //  3
    '..........................m.....################', //  4 the Lantern Monk on his perch (a fixed set piece)
    '........P..g.........P..####....################', //  5 seal 1, glowbloom A on the lip | seal 2 | the perch
    '############++++++##########....################', //  6 bridge A over the dip | the far shelf | the shaft mouth
    '############......##########....################', //  7
    '############..c...##########....################', //  8 a crawler slot in the dip (safe floor)
    '############################===.################', //  9 root one-way 1
    '############################...........###.l....', // 10 the mid hall; a hanging rock; lantern over the landing
    '#########################::#.........w.l........', // 11 a window in the shaft wall (sky) | an optional flitter over the water | a lantern hung over the black water
    '#########::#############::::==..................', // 12 the grotto's sky chimney (secret, below) | the window | root one-way 2
    '#########::############.........................', // 13 the window's alcove (the ledge runs into it)
    '#########::############.......r.lg..............', // 14 the alcove | a crawler-or-flitter slot on the ledge, glowbloom B on its lip | (T21) a lantern at 32,14
    '########:::#######################+++++++####...', // 15 bridge B (7 tiles) | the landing | the chute
    '########:::#######################~~~~~~~####...', // 16 black water
    '########:::#######################~~~~~~~####...', // 17
    '########::::#################################...', // 18 the arena ceiling | the chimney opens into the root grotto
    '#######:::::.################################!!!', // 19 arena gate over the chute | the grotto's sky window
    '#####..::::...###############..l................', // 20 the sunken hall (arena), a lantern
    '####...........##############...................', // 21
    '####.........################...................', // 22 the grotto's overhang
    '#####........l..#############...................', // 23 a lantern hung under the overhang
    '###.===..........##l........#=======.......=====', // 24 the exit corridor, a lantern | the root shelf (wave 2) | the root ledge (the chute lands here) | a root shelf in the grotto
    '###..............##.........!...................', // 25 the root grotto | the exit gate
    '####.............%%.........!...................', // 26 the cracked wall (the grotto's mouth)
    '####..........u..%%..E...P.l!...............P.l.', // 27 urn (the grotto) | 'E' the index gate | seal 4 by the gate | seal 3 (locks the arena) | (T21) a lantern at 46,27 | (T21) a lantern at 27,27
  ],
  legend: {
    l: 'lantern',
    g: 'glowbloom',
    c: { id: 'mob', props: { role: 'crawler' } },
    r: { id: 'mob', props: { role: 'crawler|flitter' } },
    w: { id: 'mob', props: { role: 'flitter', chance: 0.5 } },
    m: 'lantern-monk',
    u: 'urn',
  },
  entities: [...PROPS],
  arenas: [AMBUSH],
  notes:
    'Shape: terraces. Landmark: the sunken root hall (the arena under the black water). Signature feature: the ' +
    'glowbloom light-bridge, taught over a safe dip, then over black water with a flitter overhead. Route: S → seal 1 ' +
    '→ bloom A bridge (or the dip) → seal 2 + Monk → root shaft → bloom B bridge over black water → chute → seal 3 ' +
    'locks the arena (2 rolled waves) → seal 4 → the index gate. Lanterns by glowbloom A and over the black water. ' +
    'Secret: % wall at the west end of the corridor (the root grotto under a sky chimney, an urn). Target 40–60 s.',
};

export default LEVEL;
