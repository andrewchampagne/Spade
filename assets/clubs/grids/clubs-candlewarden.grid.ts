/**
 * Candlewarden (DESIGN_BIBLE §13.2, M 26×34): a squat lamplighter-warden in slate armour and a moss tabard with a ♣,
 * a candle burning on its helm, cyan eyes in the visor slit, a tall brass lantern-shield held forward with a flame
 * behind its glass. 40×40 frames, feet on the bottom row, facing right.
 * Clips: idle 2 (the flames flicker), move 4 (a heavy step, 1-px bob), windup 2 (the shield drawn back; frame 1 the
 * #fff4c8 glint on its rim), attack 2 (the shield thrust forward, then held out), recover 1 (the shield swung low and
 * wide: the open front), hurt 1, death 4 (it topples back, the shield falls, the flames gutter). `bare*` clips: the
 * same frames with the shield's glass dark and cracked (broken by the Maul). 12 colours: `CLUBS` void, stone, moss,
 * amber, biolume + the universal glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const W = 40;
const H = 40;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 1), c('stone', 1), c('stone', 2), c('stone', 3), c('moss', 0), c('moss', 2), c('amber', 0),
  c('amber', 1), c('amber', 2), c('amber', 3), UNIVERSAL.ramps['glint']![0]!, c('biolume', 0),
];
/** o outline · d m l slate (dark → lit) · g G moss tabard / sigil · a A brass · y Y flame · x glint · e eyes. */
const K: Record<string, number> = { o: 1, d: 2, m: 3, l: 4, g: 5, G: 6, a: 7, A: 8, y: 9, Y: 10, x: 11, e: 12 };

/** Helm with its candle (rows 1–15), at x = 8. */
const HEAD = `
........o
.......oYo
.......oyYo
.......oyYo
........oo
.......ollo
.......olllo
.....oooooooo
....odmmmmmmllo
...odmmmmmmmmllo
...odmmmmmmmmmlo
...odmmmmooeeeeo
...odmmmmmmmmmlo
....odmmmmmmmlo
...ooddmmmmmmloo`;

/** Body (rows 16–35) at x = 8: pauldrons, the tabard with its ♣, a brass belt, the skirt of plates. */
const BODY = `
.oodmmmmmmmmmmmlloo
odmmmmmmmmmmmmmmmllo
odmmgggggggggggmmllo
odmmggggGGggggggmllo
odmmgggGGGGgggggmllo
odmmggggGGggggggmllo
odmmgGGgGGgGGgggmllo
odmmgGGGGGGGGgggmllo
odmmgGGgGGgGGgggmllo
odmmggggGGggggggmllo
odmmgggGGGGgggggmllo
oaaAAAAAAAAAAAAAAAAo
odmmgggggggggggggmlo
odmmmgggggggggggmmlo
.odmmmmgggggggmmmlo
.odmmmmmmmmmmmmmmlo
.odmmmmmmmmmmmmmmlo
..odmmmmmmmmmmmmlo
..oooooooooooooooo`;

/** Boots (rows 35–39) at x = 9, by step phase. */
const FEET = [
  `
..oddmo...oddmo
..odmmo...odmmo
.oddmmo..oddmmo
.oddmmmo.oddmmmo
.oooooo..ooooooo`,
  `
..oddmo....oddmo
..odmmo....odmmo
.oddmmo...oddmmo
.oddmmmo..oddmmmo
.ooooooo..oooooo`,
  `
...oddmo..oddmo
...odmmo..odmmo
..oddmmo.oddmmo
..oddmmmooddmmmo
..oooooooooooooo`,
];

/** The lantern-shield (24 rows × 11 cols): a brass frame, a glass window with a flame (F f) inside, a ♣ boss. */
const SHIELD = `
..ooooooo..
.oaAAAAAAo.
oaAAAAAAAAo
oaAooooooAo
oaAoffFffoA
oaAofFYFfoo
oaAofYxYfoo
oaAofFYFfoA
oaAoffFffoA
oaAoffffooA
oaAooooooAo
oaAAAAAAAAo
oaAAAyAAAAo
oaAAyyyAAAo
oaAAAyAAAAo
oaAAyAyAAAo
oaAAAAAAAAo
oaAAAAAAAAo
oaaAAAAAAao
.oaaAAAAao.
..oaaAaao..
...ooooo...`;
/** Glass lit (flame) or dark and cracked (broken). */
const BRASS = { A: K.a!, a: K.A! };
const LIT = { ...K, ...BRASS, F: K.Y!, f: K.y! };
const DARK = { ...K, ...BRASS, F: K.d!, f: K.o!, Y: K.d!, x: K.m! };

interface Pose {
  /** Body offset (bob, lean). */
  dx?: number;
  dy?: number;
  /** Shield offset from its rest (x 22, y 13). */
  sx?: number;
  sy?: number;
  feet?: number;
  lit?: boolean;
  /** Helm flame flicker phase. */
  flame?: number;
}

function warden(o: Pose = {}): Pix {
  const { dx = 0, dy = 0, sx = 0, sy = 0, feet = 0, lit = true, flame = 0 } = o;
  const p = new Pix(W, H)
    .art(9, 35, FEET[feet]!, K)
    .art(8 + dx, 16 + dy, BODY, K)
    .art(8 + dx, 1 + dy, HEAD, K);
  if (flame === 1) p.p(16 + dx, 1 + dy, 0).p(17 + dx, 2 + dy, K.o!).p(16 + dx, 2 + dy, K.Y!).p(15 + dx, 2 + dy, K.o!);
  p.art(22 + sx, 13 + sy, SHIELD, lit ? LIT : DARK);
  return p;
}
/** The #fff4c8 glint on the shield's top rim and leading edge. */
const glint = (p: Pix, sx: number, sy: number): Pix => p.p(27 + sx, 12 + sy, K.x!).p(26 + sx, 13 + sy, K.x!).p(28 + sx, 13 + sy, K.x!).p(27 + sx, 11 + sy, K.x!).p(32 + sx, 18 + sy, K.x!).p(33 + sx, 18 + sy, K.x!).p(33 + sx, 19 + sy, K.x!);

function clips(lit: boolean): Record<string, Pix[]> {
  return {
    idle: [warden({ lit }), warden({ lit, flame: 1, dy: 0 })],
    move: [warden({ lit, feet: 0 }), warden({ lit, feet: 1, dy: 1, sy: 1, flame: 1 }), warden({ lit, feet: 2 }), warden({ lit, feet: 1, dy: 1, sy: 1, flame: 1 })],
    windup: [warden({ lit, dx: -1, sx: -3, sy: -1 }), glint(warden({ lit, dx: -2, sx: -4, sy: -1, flame: 1 }), -4, -1)],
    attack: [warden({ lit, dx: 1, sx: 4, feet: 2 }), warden({ lit, dx: 1, sx: 3, feet: 2, flame: 1 })],
    recover: [warden({ lit, sx: 2, sy: 4, flame: 1 })],
  };
}

const main = clips(true);
const bare = clips(false);
const hurt = [warden({ dx: -1, sx: -2, flame: 1 }).shift(-1, 0)];
/** Death: it rocks back, the shield drops, it sinks to its knees, the flames gutter into smoke. */
const death = [
  warden({ dx: -2, sx: -1, sy: 2, flame: 1 }),
  warden({ dx: -3, dy: 2, sx: 1, sy: 6, lit: false }),
  warden({ dx: -3, dy: 5, sx: 2, sy: 9, lit: false }).r(0, 0, W, 6, 0).p(17, 4, K.d!).p(16, 2, K.d!),
  warden({ dx: -4, dy: 9, sx: 3, sy: 12, lit: false }).r(0, 0, W, 10, 0).p(15, 6, K.d!).p(17, 3, K.d!),
];

const rows = (ps: Pix[]): string[][] => ps.map((p) => p.rows());
const sheet: GridSheet = {
  id: 'clubs-candlewarden',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    idle: rows(main['idle']!),
    move: rows(main['move']!),
    windup: rows(main['windup']!),
    attack: rows(main['attack']!),
    recover: rows(main['recover']!),
    bareIdle: rows(bare['idle']!),
    bareMove: rows(bare['move']!),
    bareWindup: rows(bare['windup']!),
    bareAttack: rows(bare['attack']!),
    bareRecover: rows(bare['recover']!),
    hurt: rows(hurt),
    death: rows(death),
  },
};

export default sheet;
