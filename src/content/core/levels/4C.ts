/**
 * 4♣ "The Ambush" (P2-T09), the slice level: rank 4 = 23×32 tiles, interior 19×28 (DESIGN_BIBLE §5.1). The rank-4
 * setup (§6.1): one seal locks an arena for 2 waves. The level's one new idea is the glowbloom (§12.2): strike it,
 * its '+' bridge lights for 6 s. Taught twice: first over a shallow safe dip, then over black water.
 *
 * Beats, top to bottom:
 * 1. Drop-in nook (top-left), a lantern overhead. Seal 1 is two steps away: the first swing pays.
 * 2. Glowbloom A on the shelf's lip; its bridge spans a 2-deep dip (a Glowmite patrols it; fall in and hop out).
 *    Across: seal 2 and the first Lantern Monk, cornered on the far shelf over the shaft.
 * 3. The root shaft: hop down two root one-ways onto a ledge with a Glowmite (pogo it).
 * 4. Glowbloom B at the ledge's lip; its bridge spans 7 tiles of black water (unjumpable; a dunk costs a heart and
 *    respawns on the ledge). Across, a lantern, and the chute down into the arena.
 * 5. The arena (the big chamber, back-wall windows): the chute drops onto a root ledge above seal 3. Breaking it
 *    slams the gates; wave 1 is three Glowmites, wave 2 a Monk on the hanging root ledge plus a Glowmite.
 * 6. The gates open: seal 4 by the exit gate is the last; "The way is open"; step into the exit nook.
 * Secret: a cracked '%' wall at the right end of the high root ledge (arena, upper right) hides an urn.
 *
 * Threat (§6.1, budget 10 ± 15%): Monk 2 + two Glowmites 2 on the route, waves 3 + 3 = 10.
 */
import type { ArenaDef, LevelDef } from '../../../schema/index.ts';

/**
 * The ambush arena, interior tiles: cols 0–14, rows 17–25. Trigger: seal 3 at (4, 25).
 * Gates ('!', T08b): the chute's mouth at row 16, cols 0–2 (the rect's top edge − 1) and the exit gate at col 15,
 * rows 24–25 (the rect's right edge). They are '.' in the grid until the arena lock lands, so the level plays now.
 */
const AMBUSH: ArenaDef = {
  id: 'ambush',
  rect: { x: 0, y: 17, w: 15, h: 9 },
  trigger: 'seal',
  sealAt: { x: 4, y: 25 },
  waves: [
    // Wave 1: three Glowmites (crawlers): two on the floor, one on the left root ledge under the chute.
    [
      { enemy: 'glowmite', role: 'crawler', x: 8, y: 25 },
      { enemy: 'glowmite', role: 'crawler', x: 12, y: 25 },
      { enemy: 'glowmite', role: 'crawler', x: 1, y: 22, delay: 30 },
    ],
    // Wave 2: the Monk on the hanging root ledge, a Glowmite on the floor a beat later.
    [
      { enemy: 'lantern-monk', x: 7, y: 20 },
      { enemy: 'glowmite', role: 'crawler', x: 11, y: 25, delay: 60 },
    ],
  ],
};

const LEVEL: LevelDef = {
  id: '4C',
  name: 'The Ambush',
  grid: [
    '...################', //  0 drop-in nook | rock ceiling
    '....l..:::##...l###', //  1 lantern over the start; a window over the dip; lantern over the shaft
    '.......:::.........', //  2
    '...P.g......P.m....', //  3 seal 1, glowbloom A | seal 2, the Monk on the far shelf
    '######+++++####....', //  4 bridge A over the dip; the shaft opens on the right
    '######..c..####....', //  5 a Glowmite in the dip (safe floor)
    '###############==..', //  6 root one-way 1
    '###############....', //  7
    '...l.....##........', //  8 lantern over the far landing; a stalactite over the water
    '.................==', //  9 root one-way 2
    '...................', // 10
    '.............g.c...', // 11 glowbloom B on the lip | a Glowmite on the landing
    '...###+++++++######', // 12 the chute | bridge B (7 tiles) | the landing
    '...###~~~~~~~######', // 13 black water
    '...###~~~~~~~######', // 14
    '...################', // 15 the chute
    '...################', // 16 arena gate (T08b: '!!!' at cols 0–2)
    '...l.|...|::::l#...', // 17 arena: lanterns, roots holding the high ledge, a window | secret pocket
    '.....|...|::::.%...', // 18 the lantern lights the cracked wall
    '.....|...|::::.%.u.', // 19 urn in the pocket
    '.....|...|..===####', // 20 right root ledge (to the secret)
    '.....=====.....####', // 21 the hanging root ledge (wave 2 Monk)
    '...............####', // 22
    '====...........####', // 23 left root ledge (the chute lands here)
    '...................', // 24 exit gate (T08b: '!' at col 15) | exit nook
    '....P.........P....', // 25 seal 3 (locks the arena) | seal 4 by the gate
    '################...', // 26
    '################...', // 27
  ],
  legend: {
    l: 'lantern',
    g: 'glowbloom',
    c: { id: 'glowmite', props: { role: 'crawler' } },
    m: 'lantern-monk',
    u: 'urn',
  },
  arenas: [AMBUSH],
  notes:
    'Route: nook → seal 1 → bloom A bridge (or the dip) → seal 2 + Monk → root shaft → bloom B bridge over black ' +
    'water → chute → seal 3 locks the arena (2 waves) → seal 4 → exit. Secret: % wall off the high right root ledge ' +
    '(urn). Target 40–60 s.',
};

export default LEVEL;
