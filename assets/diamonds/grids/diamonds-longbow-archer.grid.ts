/**
 * Longbow Archer (DESIGN_BIBLE §13.4, M 20×30; the variant table in progress/P3-DIAMONDS.md): a forest archer, a
 * short cape over a leather jerkin, a quiver at the back. 40×34 frames, feet on the bottom row, facing right, the
 * body's centre on the frame's centre column. Variants (one sheet, camelCase clips):
 *   - `longbow` (base clips): a maroon hood and cape, a tall yew longbow; draws to the cheek.
 *   - `crossbow` (`…Crossbow` clips): a steel kettle helm, a steel brigandine, a crossbow aimed from the shoulder.
 *   - `fire` (`…Fire` clips): an ember-red hood and cape, the longbow with a burning arrow nocked (a flame at its tip).
 * Clips per variant: idle 3, move 4, windup 2 (the draw or the aim; frame 1 the #fff4c8 glint on the arrowhead),
 * attack 2 (the loose: string snapped forward, follow-through), recover 1, duck 2 (crouched behind cover between
 * volleys: reaching to the quiver, or spanning the crossbow), hurt 1, death 4. 16 colours: `DIAMONDS` foliage, bark,
 * roseGold, steel, torch + ink and the glint. Drawn new.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { crumble, line, outlined, Pix, stack, swap } from '../foekit.ts';

const W = 40;
const H = 34;
const r = DIAMONDS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('foliage', 1), c('foliage', 2), c('foliage', 3), c('torch', 0),
  c('bark', 0), c('bark', 1), c('bark', 2), c('bark', 3), c('roseGold', 0), c('steel', 1), c('steel', 2), c('steel', 3),
  c('steel', 4), UNIVERSAL.ramps['glint']![0]!,
  // Role duplicates (same colours, own indices) so the variants can recolour them: cape shade/light, jerkin shade/light.
  c('foliage', 1), c('foliage', 2), c('bark', 1), c('bark', 3),
];
/**
 * o ink · h R hood (shade, lit) · F ember · T torch · k w m W bark (dark → light) · s skin · b c d e steel · g glint ·
 * q Q cape (shade, lit) · j J jerkin (shade, lit).
 */
const K: Record<string, number> = {
  o: 1, h: 2, R: 3, F: 4, T: 5, k: 6, w: 7, m: 8, W: 9, s: 10, b: 11, c: 12, d: 13, e: 14, g: 15, q: 16, Q: 17, j: 18, J: 19,
};

/** The hooded head (20×9 at x 10, y 4). */
const HOOD = `
........ooooo.......
......ooRRRRRoo.....
.....oRRRRRRRRRo....
....ohRRRRRRRRRRo...
....ohRRRhoooosRo...
....ohRRhossssso....
....ohRRhossosso....
....ohhRhossssso....
.....ohhhooooo......`;

/** The crossbowman's kettle helm (a wide brim) over an open face. */
const KETTLE = `
........ooooo.......
......oocdddeoo.....
.....ocddddddeeo....
...oocccddddddeoo...
..obbbbbbbbbbbbbbo..
...oooosssssssoo....
.....obossosso......
.....obossssso......
......obbooooo......`;

/** The torso and cape (20×11 at x 10, y 13). */
const TORSO = `
....oqqQQjjJJo......
...oqqQQjjjJJJo.....
...oqQQjjjjJJJo.....
..oqqQQjjjjJJJJo....
..oqqQQjjjjJJJJo....
..oqqQQkkkkkkkko....
..oqqQQjjjjJJJo.....
..oqqQjjjjjJJJo.....
...oqqjjjjjJJo......
...oqqojjjjJJo......
....oo.oojjoo.......`;

/** Legs (20×10 at x 10, y 24): standing, the two strides, crouched (6 rows, the body lowered 4). */
const LEGS = [
  `
.......okkoowo......
.......okkoowo......
.......okkoowwo.....
.......okkoowwo.....
.......okko.owwo....
.......okko.owwo....
.......owwo.owwo....
.......owwo.owwo....
......okkkoookkko...
......oooooooooo....`,
  `
.......okkoowo......
......okkoo.owwo....
......okko...owwo...
.....okko....owwo...
.....okko.....owwo..
....okko......owwo..
....owwo.......owwo.
....owwo.......owwo.
...okkko......okkko.
...ooooo......ooooo.`,
  `
.......okkoowo......
.......oowwookko....
.......owwo.okko....
......owwo..okko....
......owwo...okko...
.....owwo....okko...
.....owwo....okko...
....owwo.....owwo...
...okkko....okkko...
...ooooo....ooooo...`,
  `
.....ookkkoowwwo....
....okkkkoowwwwwo...
...okko......owwo...
..okko.......owwo...
..okkkko....okkkko..
..oooooo....oooooo..`,
];

type Arm = (p: Pix, dy: number) => void;

/** An arm from the shoulder (sx, sy) to the hand (hx, hy): a jerkin sleeve 2 px thick, a skin hand. */
function arm(p: Pix, sx: number, sy: number, hx: number, hy: number): Pix {
  line(p, sx, sy, hx, hy, K.j!);
  line(p, sx, sy + 1, hx, hy + 1, K.j!);
  return p.r(hx, hy, 2, 2, K.s!);
}

/** The longbow, held at (gx, gy): a tall yew arc bulging forward `bulge` px, its string drawn back to `nx`. */
function longbow(p: Pix, gx: number, gy: number, half: number, bulge: number, nx: number): Pix {
  for (let i = -half; i <= half; i++) {
    const t = i / half;
    const x = Math.round(gx + bulge * (1 - t * t));
    p.p(x, gy + i, Math.abs(t) > 0.85 ? K.k! : t < -0.2 ? K.W! : K.m!);
  }
  line(p, gx, gy - half, nx, gy, K.c!);
  line(p, nx, gy, gx, gy + half, K.c!);
  return p;
}

/** A nocked arrow from (x0, y) to its head at x1 (an ember-tipped one burns). */
function arrow(p: Pix, x0: number, y: number, x1: number, fire: boolean, glint: boolean): Pix {
  line(p, x0, y, x1 - 2, y, K.W!);
  p.p(x0, y - 1, K.F!).p(x0 + 1, y - 1, K.F!).p(x0, y + 1, K.F!);
  p.p(x1 - 1, y, K.d!).p(x1, y, K.e!).p(x1 - 1, y - 1, K.c!).p(x1 - 1, y + 1, K.c!);
  if (fire) p.p(x1 + 1, y, K.T!).p(x1, y - 1, K.T!).p(x1 + 1, y - 1, K.F!).p(x1 + 2, y - 1, K.F!).p(x1, y - 2, K.F!);
  if (glint) p.p(x1, y, K.g!).p(x1 + 1, y, K.g!).p(x1, y - 1, K.g!).p(x1, y + 1, K.g!).p(x1 + 2, y, K.g!);
  return p;
}

/** The crossbow at the shoulder: a stock from (sx, y) forward, a steel prod at the front, a bolt in the groove. */
function crossbow(p: Pix, sx: number, y: number, bolt: boolean, glint: boolean, spanned = true): Pix {
  line(p, sx, y, sx + 11, y, K.m!);
  line(p, sx, y + 1, sx + 3, y + 1, K.w!);
  line(p, sx + 10, y - 4, sx + 10, y + 4, K.c!);
  p.p(sx + 9, y - 4, K.d!).p(sx + 9, y + 4, K.d!);
  if (spanned) {
    line(p, sx + 10, y - 4, sx + 5, y, K.d!);
    line(p, sx + 5, y, sx + 10, y + 4, K.d!);
  } else line(p, sx + 10, y - 4, sx + 10, y + 4, K.d!);
  if (bolt) {
    line(p, sx + 5, y - 1, sx + 12, y - 1, K.b!);
    p.p(sx + 13, y - 1, K.e!);
    if (glint) p.p(sx + 13, y - 1, K.g!).p(sx + 14, y - 1, K.g!).p(sx + 13, y - 2, K.g!).p(sx + 13, y, K.g!).p(sx + 15, y - 1, K.g!);
  }
  return p;
}

type Kind = 'longbow' | 'crossbow' | 'fire';

interface Pose {
  readonly legs?: number;
  readonly dy?: number;
  readonly dx?: number;
  readonly gear: (p: Pix, dy: number) => void;
  readonly noLegs?: boolean;
  /** The fire archer's ember (frame px, before the bob). */
  readonly ember?: readonly [number, number];
}

function frame(kind: Kind, pose: Pose): Pix {
  const dy = pose.dy ?? 0;
  const dx = pose.dx ?? 0;
  const body = new Pix(W, H);
  const crouch = pose.legs === 3;
  if (!pose.noLegs) body.art(10, crouch ? 28 : 24, LEGS[pose.legs ?? 0]!, K);
  const lift = crouch ? 4 : 0;
  body.art(10 + dx, 13 + dy + lift, TORSO, K);
  body.art(10 + dx, 4 + dy + lift, kind === 'crossbow' ? KETTLE : HOOD, K);
  // The quiver on the back (a few fletchings showing over the shoulder); the crossbowman carries bolts at the hip.
  if (kind !== 'crossbow') body.p(12 + dx, 12 + dy + lift, K.F!).p(13 + dx, 11 + dy + lift, K.W!).p(11 + dx, 13 + dy + lift, K.m!);
  const gear = new Pix(W, H);
  pose.gear(gear, dy + lift);
  const out = stack(W, H, body, outlined(gear, K.o!));
  // The fire archer keeps a burning arrow in its bow hand: an ember over the grip.
  if (kind === 'fire' && pose.ember) {
    const [x, y] = pose.ember;
    out.p(x, y + dy + lift, K.T!).p(x + 1, y + dy + lift, K.F!).p(x, y - 1 + dy + lift, K.F!).p(x + 1, y + 1 + dy + lift, K.o!);
  }
  return out;
}

/** The gear of each pose, per kind. `f` = the frame index within the clip. */
function gear(kind: Kind, pose: 'idle' | 'draw' | 'full' | 'loose' | 'follow' | 'low' | 'duck0' | 'duck1' | 'hurt'): Arm {
  const fire = kind === 'fire';
  if (kind === 'crossbow') {
    switch (pose) {
      case 'idle': return (p, d) => void arm(crossbow(p, 19, 24 + d, true, false), 22, 16 + d, 22, 23 + d);
      case 'draw': return (p, d) => void arm(crossbow(p, 21, 19 + d, true, false), 23, 16 + d, 24, 19 + d);
      case 'full': return (p, d) => void arm(crossbow(p, 22, 18 + d, true, true), 23, 16 + d, 25, 18 + d);
      case 'loose': return (p, d) => void arm(crossbow(p, 21, 17 + d, false, false), 23, 16 + d, 24, 17 + d);
      case 'follow': return (p, d) => void arm(crossbow(p, 21, 18 + d, false, false), 23, 16 + d, 24, 18 + d);
      case 'low': return (p, d) => void arm(crossbow(p, 19, 22 + d, false, false), 22, 16 + d, 22, 21 + d);
      // Spanning: the bow's nose on the ground, the string hauled up.
      case 'duck0': return (p, d) => void arm(crossbow(p, 20, 26 + d, false, false, false), 22, 16 + d, 23, 22 + d);
      case 'duck1': return (p, d) => void arm(crossbow(p, 20, 26 + d, false, false, true), 22, 16 + d, 24, 24 + d);
      case 'hurt': return (p, d) => void arm(crossbow(p, 17, 25 + d, false, false), 21, 16 + d, 19, 24 + d);
    }
  }
  switch (pose) {
    case 'idle': return (p, d) => void arm(longbow(p, 26, 19 + d, 12, 3, 26), 23, 16 + d, 25, 19 + d);
    case 'draw': return (p, d) => void arm(arrow(longbow(p, 28, 17 + d, 12, 3, 23), 21, 17 + d, 32, fire, false), 23, 15 + d, 27, 17 + d);
    case 'full': return (p, d) => void arm(arrow(longbow(p, 29, 16 + d, 12, 4, 20), 18, 16 + d, 33, fire, true), 23, 15 + d, 28, 16 + d);
    case 'loose': return (p, d) => void arm(longbow(p, 29, 16 + d, 12, 3, 30), 23, 15 + d, 28, 16 + d);
    case 'follow': return (p, d) => void arm(longbow(p, 28, 17 + d, 12, 3, 28), 23, 15 + d, 27, 17 + d);
    case 'low': return (p, d) => void arm(longbow(p, 26, 20 + d, 12, 3, 26), 23, 16 + d, 25, 20 + d);
    // Reaching back to the quiver, then nocking the next arrow.
    case 'duck0': return (p, d) => void arm(longbow(p, 27, 20 + d, 12, 3, 27), 22, 16 + d, 13, 13 + d);
    case 'duck1': return (p, d) => void arm(arrow(longbow(p, 27, 20 + d, 12, 3, 27), 22, 20 + d, 29, fire, false), 22, 16 + d, 22, 19 + d);
    case 'hurt': return (p, d) => void arm(longbow(p, 24, 21 + d, 12, 3, 24), 22, 16 + d, 23, 21 + d);
  }
}

function variant(kind: Kind): Record<string, Pix[]> {
  const g = (pose: Parameters<typeof gear>[1]) => gear(kind, pose);
  const down = (dy: number, keep: number, salt: number): Pix => {
    const p = frame(kind, { legs: 3, dy, dx: -1, gear: g('hurt') });
    return keep < 1 ? crumble(p, keep, salt) : p;
  };
  // The fire arrow flickers while it waits: its flame alternates frames.
  return {
    idle: [frame(kind, { gear: g('idle'), ember: [25, 17] }), frame(kind, { dy: 1, gear: g('idle'), ember: [26, 17] }), frame(kind, { gear: g('idle'), ember: [25, 16] })],
    move: [1, 0, 2, 0].map((legs, i) => frame(kind, { legs, dy: i % 2 === 1 ? 1 : 0, gear: g('idle'), ember: [25, 17 - (i % 2)] })),
    windup: [frame(kind, { gear: g('draw') }), frame(kind, { dx: -1, gear: g('full') })],
    attack: [frame(kind, { gear: g('loose') }), frame(kind, { dx: 1, gear: g('follow') })],
    recover: [frame(kind, { gear: g('low'), ember: [25, 18] })],
    duck: [frame(kind, { legs: 3, gear: g('duck0') }), frame(kind, { legs: 3, gear: g('duck1') })],
    hurt: [frame(kind, { dx: -2, gear: g('hurt') })],
    death: [frame(kind, { dx: -2, gear: g('hurt') }), down(1, 1, 1), crumble(down(5, 1, 2), 0.65, 2), crumble(down(8, 1, 3), 0.3, 3)],
  };
}

/** The crossbowman: a steel brigandine and a steel cape-less back. */
const CROSSBOW = { [K.q!]: K.b!, [K.Q!]: K.c!, [K.j!]: K.b!, [K.J!]: K.c! };
/** The fire archer: an ember hood (red into torch-orange) and an ember-red cape. */
const FIRE = { [K.h!]: K.F!, [K.R!]: K.T!, [K.q!]: K.R!, [K.Q!]: K.F! };

const clips: Record<string, string[][]> = {};
for (const [k, v] of Object.entries(variant('longbow'))) clips[k] = v.map((p) => p.rows());
for (const [k, v] of Object.entries(variant('crossbow'))) clips[`${k}Crossbow`] = v.map((p) => swap(p, CROSSBOW).rows());
for (const [k, v] of Object.entries(variant('fire'))) clips[`${k}Fire`] = v.map((p) => swap(p, FIRE).rows());

const sheet: GridSheet = { id: 'diamonds-longbow-archer', palette, frameW: W, frameH: H, clips };

export default sheet;
