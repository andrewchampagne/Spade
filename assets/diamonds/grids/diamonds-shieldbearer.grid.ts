/**
 * Shieldbearer (DESIGN_BIBLE §13.4, M 30×38; the variant table in progress/P3-DIAMONDS.md): a man-at-arms in plate
 * under a great helm, a tabard over his mail, advancing behind his shield. 80×44 frames, feet on the bottom row,
 * facing right, the body's centre on column 22 (the view's `origin` puts it on the actor): the room in front is for
 * the pike's thrust.
 * Variants (one sheet, camelCase clips):
 *   - `tower` (base clips): an azure tabard; a tall azure tower shield with a gold rim and a gold lozenge, held from
 *     helm-high to the ankles. The bash: braced back (the lozenge glints), then the shield driven forward.
 *   - `pike` (`…Pike` clips): a gold tabard; a small crimson kite shield with a gold rim (chest to knee only) and a
 *     long pike: held upright, levelled and drawn back (its head glints), then thrust 2.5 tiles out at chest height,
 *     the shield swung aside.
 * Clips per variant: idle 2, move 4, windup 2 (frame 1 the #fff4c8 glint), attack 2, recover 1, block 1 (the shield
 * jolts back, its rim flashing), hurt 1, death 4 (sinks to a knee, falls, crumbles). 14 colours: `DIAMONDS` steel,
 * heraldGold, azure, bark, foliage + ink and the glint. Drawn new.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { art, crumble, line, outlined, Pix, stack, swap } from '../foekit.ts';

const W = 80;
const H = 44;
/** The body's centre column (the def's `origin.x` = W / 2 − CX). */
const CX = 22;
const r = DIAMONDS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('steel', 1), c('steel', 2), c('steel', 3), c('steel', 4), c('heraldGold', 0),
  c('heraldGold', 1), c('azure', 0), c('azure', 1), c('azure', 0), c('azure', 1), c('bark', 2), c('bark', 3),
  UNIVERSAL.ramps['glint']![0]!, c('foliage', 1), c('foliage', 2), c('heraldGold', 1),
];
/**
 * o ink · b c d e steel (dark → bright) · Y G gold · S s shield (shade, lit) · t T tabard (shade, lit) · m W pike
 * shaft · g glint · R r crimson · L belt (its own index: the pikeman's is crimson).
 */
const K = { o: 1, b: 2, c: 3, d: 4, e: 5, Y: 6, G: 7, S: 8, s: 9, t: 10, T: 11, m: 12, W: 13, g: 14, R: 15, r: 16, L: 17 } as const;
const KEY: Record<string, number> = K;

/** The great helm, 12×9: a flat crown, the eye slit and breaths on the face (right). */
const HELM = `
...oooooo...
..ocddeeeo..
.ocddddeeeo.
.obcdddddeo.
.obcdoooooo.
.obcdddddeo.
.obcddodode.
.obbcddddco.
..oobbccoo..`;

/** The torso, 14×13: gorget, pauldrons, the tabard (shade behind, lit in front), the belt. */
const TORSO = `
....oddddo....
..ocddddeeo...
.ocdttTTTTdo..
.octttTTTTTo..
.ottttTTTTTo..
.ottttTTTTTo..
.ottttTTTTTo..
.oLLLLLLLLLo..
.ottttTTTTTo..
.ottttTTTTTTo.
.otttttTTTTTo.
ottttttTTTTTTo
oooooooooooooo`;

/** One armoured leg from the hip (x at row 30) to the foot (x at row 42), a sabaton pointing forward. */
function leg(p: Pix, hip: number, foot: number, near: boolean): void {
  for (let y = 30; y <= 41; y++) {
    const x = Math.round(hip + ((foot - hip) * (y - 30)) / 11);
    p.r(x - 1, y, 4, 1, near ? K.c : K.b).p(x + 2, y, near ? K.d : K.c);
  }
  p.r(foot - 1, 42, 6, 1, near ? K.c : K.b).p(foot + 4, 42, K.d);
  p.r(foot - 1, 37, 4, 1, K.d);
}

/** Leg poses: [far hip, far foot, near hip, near foot] offsets from the centre. */
const LEGS = {
  stand: [-3, -4, 2, 2],
  strideA: [-3, -7, 2, 5],
  strideB: [-3, 0, 2, -2],
  brace: [-3, -7, 2, 4],
  lunge: [-3, -8, 2, 6],
  kneel: [-3, -6, 2, 4],
} as const;

/** The tower shield, 11×31: rounded top, a gold rim, the gold lozenge on its face. */
function tower(p: Pix, x: number, y: number, glint: boolean): void {
  p.r(x + 1, y, 9, 31, K.S).r(x + 5, y, 5, 31, K.s);
  p.r(x, y + 1, 1, 29, K.G).r(x + 10, y + 1, 1, 29, K.Y).r(x + 1, y, 9, 1, K.G).r(x + 1, y + 30, 9, 1, K.Y);
  p.p(x, y, 0).p(x + 10, y, 0);
  const cx = x + 5;
  const cy = y + 14;
  for (let i = 0; i <= 4; i++) {
    p.r(cx - (4 - i), cy - i, 2 * (4 - i) + 1, 1, K.G);
    p.r(cx - (4 - i), cy + i, 2 * (4 - i) + 1, 1, i === 0 ? K.G : K.Y);
  }
  p.p(cx, cy, K.e);
  if (glint) p.p(cx, cy, K.g).p(cx - 1, cy, K.g).p(cx + 1, cy, K.g).p(cx, cy - 1, K.g).p(cx, cy + 1, K.g).p(cx, cy - 2, K.g).p(cx, cy + 2, K.g);
}

/** The kite shield, 9×19: a rounded top, a point below, a gold rim and a gold boss. */
function kite(p: Pix, x: number, y: number): void {
  for (let i = 0; i < 19; i++) {
    const half = i < 11 ? 4 : Math.max(0, Math.round(4 - ((i - 10) * 4) / 8));
    const cx = x + 4;
    p.r(cx - half, y + i, 2 * half + 1, 1, K.R).r(cx, y + i, half + 1, 1, K.r);
    p.p(cx - half, y + i, K.G).p(cx + half, y + i, K.Y);
  }
  p.r(x + 1, y, 7, 1, K.G);
  p.r(x + 3, y + 6, 3, 3, K.G).p(x + 4, y + 7, K.e);
}

/** The pike: a shaft from (x0, y0) to its head at (x1, y1), a steel leaf head; a glint on its point. */
function pike(p: Pix, x0: number, y0: number, x1: number, y1: number, glint: boolean): void {
  const flat = y0 === y1;
  line(p, x0, y0, x1, y1, K.m);
  if (flat) {
    line(p, x0, y0 + 1, x1 - 5, y1 + 1, K.W);
    p.r(x1 - 5, y1 - 1, 4, 3, K.d).r(x1 - 1, y1, 2, 1, K.e).p(x1 + 1, y1, K.e).p(x1 - 5, y1 - 1, K.c).p(x1 - 5, y1 + 1, K.c);
    if (glint) p.p(x1, y1, K.g).p(x1 + 1, y1, K.g).p(x1 + 2, y1, K.g).p(x1, y1 - 1, K.g).p(x1, y1 + 1, K.g).p(x1 - 1, y1, K.g);
  } else {
    line(p, x0 + 1, y0, x1 + 1, y1 + 5, K.W);
    p.r(x1 - 1, y1 + 1, 3, 4, K.d).r(x1, y1 - 1, 1, 2, K.e).p(x1 - 1, y1 + 1, K.c);
  }
}

interface Pose {
  readonly legs: keyof typeof LEGS;
  /** Body shift (lean): x, and y (bob). */
  readonly dx?: number;
  readonly dy?: number;
  /** Shield offset from its rest (x), or 'aside' (the pikeman swings it out of his thrust). */
  readonly shield?: number | 'aside';
  /** The pike's pose. */
  readonly pike?: 'up' | 'back' | 'thrust' | 'half';
  readonly glint?: boolean;
  /** A whole-frame shift (the death fall), and an optional rim flash (block). */
  readonly fx?: number;
  readonly fy?: number;
  readonly flash?: boolean;
}

/** A frame: legs, torso and helm (outlined), the shield over them, the pike in the rear hand. */
function bearer(pikeman: boolean, pose: Pose): Pix {
  const dx = pose.dx ?? 0;
  const dy = pose.dy ?? 0;
  const lg = LEGS[pose.legs];
  const body = new Pix(W, H);
  leg(body, CX + lg[0] + dx, CX + lg[1], false);
  leg(body, CX + lg[2] + dx, CX + lg[3], true);
  const top = stack(W, H, art(W, H, CX - 7 + dx, 17 + dy, TORSO, KEY), art(W, H, CX - 6 + dx, 8 + dy, HELM, KEY));
  const out = outlined(stack(W, H, body, top), K.o);
  // The shield arm's gauntlet reaches to the shield's grip.
  const sh = pose.shield ?? 0;
  if (pikeman) {
    const pk = pose.pike ?? 'up';
    // The pike is held in the rear hand: upright beside the body, or levelled at chest height (row 25).
    const handX = pk === 'thrust' ? CX + 14 : pk === 'half' ? CX + 6 : CX - 2;
    if (pk === 'up') pike(out, CX - 9 + dx, 42, CX - 9 + dx, 1, false);
    else {
      const len = 56;
      const tip = pk === 'thrust' ? CX + 15 + 40 : pk === 'half' ? CX + 15 + 18 : CX + 17;
      pike(out, tip - len, 25 + dy, tip, 25 + dy, pose.glint === true);
    }
    out.r(handX - 1 + dx, 24 + dy, 3, 3, K.c).p(handX + dx, 24 + dy, K.d);
    const ks = new Pix(W, H);
    if (sh === 'aside') kite(ks, CX + 2 + dx, 21 + dy);
    else kite(ks, CX + 6 + dx + sh, 19 + dy);
    const kso = outlined(ks, K.o);
    if (pose.flash) for (let i = 0; i < kso.px.length; i++) if (kso.px[i] === K.G || kso.px[i] === K.Y) kso.px[i] = K.e;
    return stack(W, H, out, kso).shift(pose.fx ?? 0, pose.fy ?? 0);
  }
  const ts = new Pix(W, H);
  // The shield arm, shoulder to grip (it shows when the bash drives the shield out).
  const grip = CX + 6 + dx + (typeof sh === 'number' ? sh : 0);
  ts.r(CX + 3 + dx, 22 + dy, Math.max(1, grip - CX - 3 - dx), 2, K.c).r(CX + 3 + dx, 22 + dy, Math.max(1, grip - CX - 3 - dx), 1, K.d);
  tower(ts, CX + 5 + dx + (typeof sh === 'number' ? sh : 0), 11 + dy, pose.glint === true);
  const tso = outlined(ts, K.o);
  if (pose.flash) for (let i = 0; i < tso.px.length; i++) if (tso.px[i] === K.G || tso.px[i] === K.Y) tso.px[i] = K.e;
  return stack(W, H, out, tso).shift(pose.fx ?? 0, pose.fy ?? 0);
}

function clipsFor(pikeman: boolean): Record<string, Pix[]> {
  const f = (pose: Pose): Pix => bearer(pikeman, pose);
  const idle = [f({ legs: 'stand' }), f({ legs: 'stand', dy: 1 })];
  const windup = pikeman
    ? [f({ legs: 'brace', dx: -1, pike: 'half' }), f({ legs: 'brace', dx: -2, pike: 'back', glint: true })]
    : [f({ legs: 'brace', dx: -1, shield: -1 }), f({ legs: 'brace', dx: -2, shield: -2, glint: true })];
  const attack = pikeman
    ? [f({ legs: 'lunge', dx: 2, pike: 'thrust', shield: 'aside' }), f({ legs: 'lunge', dx: 2, pike: 'thrust', shield: 'aside' })]
    : [f({ legs: 'lunge', dx: 2, shield: 5 }), f({ legs: 'lunge', dx: 2, shield: 6 })];
  return {
    idle,
    move: [f({ legs: 'strideA' }), f({ legs: 'stand', dy: -1 }), f({ legs: 'strideB' }), f({ legs: 'stand', dy: -1 })],
    windup,
    attack,
    recover: [pikeman ? f({ legs: 'brace', pike: 'half', shield: 'aside' }) : f({ legs: 'brace', shield: 2 })],
    block: [f({ legs: 'brace', dx: -1, shield: -2, flash: true })],
    hurt: [f({ legs: 'stand', dx: -1, fx: -1 })],
    death: [
      f({ legs: 'stand', dx: -1, fx: -1 }),
      f({ legs: 'kneel', dy: 3, fy: 0 }),
      crumble(f({ legs: 'kneel', dy: 5, fy: 2 }), 0.6, 1),
      crumble(f({ legs: 'kneel', dy: 6, fy: 4 }), 0.3, 2),
    ],
  };
}

/** The pikeman: a crimson kite shield (drawn so), a gold tabard, a crimson belt. */
const PIKE = { [K.t]: K.Y, [K.T]: K.G, [K.L]: K.R };

const clips: Record<string, string[][]> = {};
for (const [k, v] of Object.entries(clipsFor(false))) clips[k] = v.map((p) => p.rows());
for (const [k, v] of Object.entries(clipsFor(true))) clips[`${k}Pike`] = v.map((p) => swap(p, PIKE).rows());

const sheet: GridSheet = { id: 'diamonds-shieldbearer', palette, frameW: W, frameH: H, clips };

export default sheet;
