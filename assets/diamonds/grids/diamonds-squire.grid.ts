/**
 * Squire (DESIGN_BIBLE §13.4, S 14×16; the variant table in progress/P3-DIAMONDS.md): a short knight in a rounded
 * bascinet with a dark visor slit, a heraldic tabard, steel legs, a round oak buckler with a steel boss held forward.
 * 48×26 frames, feet on the bottom row, facing right, the body's centre on column 13 (the view's `origin.x` 11), so a
 * full thrust has room in front. Variants (one sheet, camelCase clips):
 *   - `sword` (base clips): azure tabard with a gold lozenge, an arming sword at guard; the jab reaches 23 px.
 *   - `spear` (`…Spear` clips): gold tabard with a crimson lozenge, a spear carried upright with a crimson pennant;
 *     levelled and thrust, it reaches 34 px.
 * Clips per variant: idle 2, move 4, windup 2 (weapon drawn back; frame 1 the #fff4c8 glint on the point), attack 3
 * (thrust with a streak, held, drawn in), recover 1, block 2 (the buckler takes the first hit: it cracks with a spark,
 * then splits and falls), bare* (the same five clips without the buckler, a bare gauntlet in front), hurt 1, death 4
 * (staggers, kneels, falls, crumbles). 15 colours: `DIAMONDS` steel, azure, heraldGold, bark, one foliage crimson +
 * ink and the glint. Drawn new.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { crumble, disc, line, outlined, Pix, stack, swap } from '../foekit.ts';

const W = 48;
const H = 26;
const r = DIAMONDS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('steel', 0), c('steel', 1), c('steel', 2), c('steel', 3), c('steel', 4),
  c('azure', 0), c('azure', 1), c('heraldGold', 0), c('heraldGold', 1), c('bark', 1), c('bark', 3), c('foliage', 3),
  UNIVERSAL.ramps['glint']![0]!, c('bark', 2), c('heraldGold', 1),
];
/** o ink · a b c d e steel (dark → bright) · T U tabard (shade, lit) · P lozenge · H gold · w m W wood · r crimson · g glint. */
const K: Record<string, number> = { o: 1, a: 2, b: 3, c: 4, d: 5, e: 6, T: 7, U: 8, G: 9, H: 10, w: 11, W: 12, r: 13, g: 14, m: 15, P: 16 };

/** The upper body (helm, tabard, belt): 14×12, drawn at x 6. */
const UPPER = `
.....oooo.....
...oodddeoo...
..odcccddeeo..
..obccccdddo..
..obbcooooooo.
..obbccbbcdo..
...oabbbbbo...
..oTUUUUUUTo..
..oTUUPPUUTo..
..oTUUPPUUTo..
..oTTUUUUTTo..
..oawwHwwwao..`;

/** Legs (14×4 at x 6, y 22): standing, then the walk's two strides (the far leg darker). */
const LEGS = [
  `
...obco..obco.
...obco..obco.
...obcco.obcco
...ooooo.ooooo`,
  `
..oabo....obco
..oabo...obco.
.oabbo..obcco.
.ooooo..ooooo.`,
  `
..obco....oabo
..obco...oabo.
.obcco..oabbo.
.ooooo..ooooo.`,
];

/** Bends a weapon: a gauntlet (2×2) at the hand. */
const hand = (p: Pix, x: number, y: number): Pix => p.r(x, y, 2, 2, K.d!).p(x + 1, y, K.e!);

/** The round buckler: oak, a steel rim and boss (centre cx, cy). */
function buckler(p: Pix, cx: number, cy: number): Pix {
  disc(p, cx, cy, 3.6, K.d!);
  disc(p, cx, cy, 2.6, K.m!);
  p.p(cx - 1, cy - 2, K.W!).p(cx, cy - 2, K.W!).p(cx - 2, cy - 1, K.W!);
  return p.p(cx, cy, K.e!).p(cx + 1, cy, K.c!).p(cx + 2, cy - 2, K.e!);
}

/** An arming sword from the hand toward (tx, ty): grip, a gold crossguard, a bright blade. */
function sword(p: Pix, hx: number, hy: number, tx: number, ty: number, glint = false): Pix {
  const d = Math.hypot(tx - hx, ty - hy) || 1;
  const ux = (tx - hx) / d;
  const uy = (ty - hy) / d;
  line(p, hx - ux * 2, hy - uy * 2, hx, hy, K.w!);
  line(p, hx + ux * 2, hy + uy * 2, tx, ty, K.e!);
  p.p(Math.round(hx + ux * 2 + uy), Math.round(hy + uy * 2 - ux), K.H!);
  p.p(Math.round(hx + ux * 2 - uy), Math.round(hy + uy * 2 + ux), K.H!);
  p.p(Math.round(hx + ux), Math.round(hy + uy), K.H!);
  if (glint) p.p(tx, ty, K.g!).p(tx + 1, ty, K.g!).p(tx, ty - 1, K.g!).p(tx, ty + 1, K.g!);
  return p;
}

/** A spear from the butt (bx, by) to its point (tx, ty): an ash shaft, a leaf head, a crimson pennant under it. */
function spear(p: Pix, bx: number, by: number, tx: number, ty: number, flap: number, glint = false): Pix {
  const d = Math.hypot(tx - bx, ty - by) || 1;
  const ux = (tx - bx) / d;
  const uy = (ty - by) / d;
  const hx = tx - ux * 4;
  const hy = ty - uy * 4;
  line(p, bx, by, hx, hy, K.W!);
  line(p, hx, hy, tx, ty, K.e!);
  p.p(Math.round(hx + ux - uy), Math.round(hy + uy + ux), K.d!).p(Math.round(hx + ux + uy), Math.round(hy + uy - ux), K.d!);
  // The pennant hangs from just below the head, trailing back along the shaft (flap 0–2 shapes it).
  const len = [4, 5, 3][flap]!;
  for (let i = 0; i < len; i++) {
    const px = hx - ux * (1 + i);
    const py = hy - uy * (1 + i);
    // Downward from a level spear; out to the back from an upright one.
    const nx = Math.abs(uy) > 0.7 ? -1 : 0;
    const ny = Math.abs(uy) > 0.7 ? 0 : 1;
    const drop = Math.max(1, Math.round((len - i) * 0.6)) + (flap === 1 && i === len - 1 ? 1 : 0);
    for (let k = 1; k <= drop; k++) p.p(Math.round(px + nx * k), Math.round(py + ny * k), K.r!);
  }
  if (glint) p.p(tx, ty, K.g!).p(tx + 1, ty, K.g!).p(tx, ty - 1, K.g!).p(tx, ty + 1, K.g!).p(tx - 1, ty, K.g!);
  return p;
}

type Weapon = (p: Pix, bob: number, lean: number) => void;

interface Pose {
  readonly bob?: number;
  readonly lean?: number;
  readonly legs?: number;
  /** null = no legs drawn (kneeling, fallen). */
  readonly noLegs?: boolean;
  /** Buckler centre offset (from 19, 18) or false. */
  readonly buckler?: boolean;
  readonly bucklerAt?: readonly [number, number];
  readonly weapon: Weapon;
  /** Draw the weapon under the body (an upright spear behind it). */
  readonly behind?: boolean;
  readonly extra?: (p: Pix) => void;
}

function frame(pose: Pose): Pix {
  const bob = pose.bob ?? 0;
  const lean = pose.lean ?? 0;
  const body = new Pix(W, H);
  if (!pose.noLegs) body.art(6, 22, LEGS[pose.legs ?? 0]!, K);
  body.art(6 + lean, 10 + bob, UPPER, K);
  const weapon = new Pix(W, H);
  pose.weapon(weapon, bob, lean);
  const w = outlined(weapon, K.o!);
  const front = new Pix(W, H);
  if (pose.buckler !== false) {
    const [bx, by] = pose.bucklerAt ?? [19, 18];
    buckler(front, bx + lean, by + bob);
  } else hand(front, 18 + lean, 18 + bob);
  const f = outlined(front, K.o!);
  const out = pose.behind ? stack(W, H, w, body, f) : stack(W, H, body, f, w);
  pose.extra?.(out);
  return out;
}

// ---- The sword's poses (hand, point).
const guard: Weapon = (p, b, l) => void hand(sword(p, 17 + l, 17 + b, 25 + l, 11 + b), 16 + l, 17 + b);
const swordBack = (glint: boolean): Weapon => (p, b, l) => void hand(sword(p, 9 + l, 17 + b, 19 + l, 16 + b, glint), 8 + l, 17 + b);
const swordThrust = (tip: number): Weapon => (p, b, l) => void hand(sword(p, tip - 13 + l, 17 + b, tip + l, 17 + b), tip - 14 + l, 17 + b);
const swordLow: Weapon = (p, b, l) => void hand(sword(p, 17 + l, 19 + b, 25 + l, 23 + b), 16 + l, 19 + b);
const streak = (y: number, x0: number, x1: number) => (p: Pix): void => {
  for (let x = x0; x <= x1; x += 2) if (!p.get(x, y)) p.p(x, y, K.d!);
};

// ---- The spear's poses (butt, point; the pennant's flap).
const upright = (flap: number): Weapon => (p, b) => void hand(spear(p, 7, 25, 7, 0 + b, flap), 6, 18 + b);
const spearBack = (glint: boolean): Weapon => (p, b, l) => void hand(spear(p, 0 + l, 18 + b, 22 + l, 17 + b, 1, glint), 8 + l, 17 + b);
const spearThrust = (tip: number, flap: number): Weapon => (p, b, l) => void hand(spear(p, tip - 33 + l, 17 + b, tip + l, 17 + b, flap), tip - 27 + l, 17 + b);
const spearLow: Weapon = (p, b, l) => void hand(spear(p, 2 + l, 23 + b, 26 + l, 14 + b, 2), 9 + l, 20 + b);

/** The five buckler-dependent clips for one weapon kit. */
function kit(sw: boolean, shield: boolean): Record<string, Pix[]> {
  const B = { buckler: shield } as const;
  const idleW = sw ? [guard, guard] : [upright(0), upright(2)];
  const behind = !sw;
  return {
    idle: [frame({ ...B, weapon: idleW[0]!, behind }), frame({ ...B, bob: 1, weapon: idleW[1]!, behind })],
    move: [0, 1, 2, 3].map((i) =>
      frame({ ...B, legs: [1, 0, 2, 0][i]!, bob: i % 2, weapon: sw ? guard : upright([1, 0, 1, 2][i]!), behind }),
    ),
    windup: [
      frame({ ...B, lean: -1, weapon: sw ? swordBack(false) : spearBack(false), bucklerAt: [20, 19] }),
      frame({ ...B, lean: -1, bob: 1, weapon: sw ? swordBack(true) : spearBack(true), bucklerAt: [20, 19] }),
    ],
    attack: sw
      ? [
          frame({ ...B, lean: 2, legs: 1, weapon: swordThrust(35), extra: streak(16, 22, 32) }),
          frame({ ...B, lean: 2, legs: 1, weapon: swordThrust(35) }),
          frame({ ...B, lean: 1, legs: 1, weapon: swordThrust(31) }),
        ]
      : [
          frame({ ...B, lean: 2, legs: 1, weapon: spearThrust(47, 0), extra: streak(16, 20, 42) }),
          frame({ ...B, lean: 2, legs: 1, weapon: spearThrust(47, 1) }),
          frame({ ...B, lean: 1, legs: 1, weapon: spearThrust(40, 2) }),
        ],
    recover: [frame({ ...B, bob: 1, weapon: sw ? swordLow : spearLow })],
  };
}

/** The buckler breaks: cracked with a spark, then its two halves falling away. */
function block(sw: boolean): Pix[] {
  const weapon = sw ? swordLow : spearLow;
  const crack = frame({
    lean: -1, weapon, bucklerAt: [19, 18],
    extra: (p) => {
      line(p, 18, 14, 19, 18, K.o!);
      line(p, 19, 18, 18, 22, K.o!);
      p.p(21, 15, K.g!).p(22, 14, K.g!).p(23, 15, K.g!).p(22, 16, K.g!).p(23, 13, K.e!);
    },
  });
  const split = frame({
    lean: -1, buckler: false, weapon,
    extra: (p) => {
      const half = new Pix(W, H);
      disc(half, 21, 19, 2.4, K.m!);
      half.r(19, 16, 2, 7, 0);
      half.p(22, 18, K.e!).p(23, 19, K.d!);
      const half2 = new Pix(W, H);
      disc(half2, 24, 22, 2.2, K.m!);
      half2.r(22, 20, 3, 2, 0);
      half2.p(25, 22, K.d!);
      const s = stack(W, H, outlined(half, K.o!), outlined(half2, K.o!));
      for (let i = 0; i < s.px.length; i++) if (s.px[i]) p.px[i] = s.px[i]!;
    },
  });
  return [crack, split];
}

function variant(sw: boolean): Record<string, Pix[]> {
  const full = kit(sw, true);
  const bare = kit(sw, false);
  const weapon = sw ? swordLow : spearLow;
  const fallen: Weapon = (p) => void (sw ? line(p, 22, 24, 33, 24, K.e!) : line(p, 14, 24, 44, 24, K.W!));
  const down = (dy: number, keep: number, salt: number): Pix => {
    const p = frame({ noLegs: true, buckler: false, bob: dy, lean: -1, weapon: fallen });
    return keep < 1 ? crumble(p, keep, salt) : p;
  };
  return {
    idle: full.idle!, move: full.move!, windup: full.windup!, attack: full.attack!, recover: full.recover!,
    block: block(sw),
    bareIdle: bare.idle!, bareMove: bare.move!, bareWindup: bare.windup!, bareAttack: bare.attack!, bareRecover: bare.recover!,
    hurt: [frame({ buckler: false, lean: -2, weapon })],
    death: [frame({ buckler: false, lean: -2, weapon }), down(4, 1, 1), down(7, 0.7, 2), down(9, 0.35, 3)],
  };
}

/** The spear squire's colours: a gold tabard, a crimson lozenge (P is its own index, the same gold as H). */
const GOLD = { [K.T!]: K.G!, [K.U!]: K.H!, [K.P!]: K.r! };

const SWORD = variant(true);
const SPEAR = Object.fromEntries(Object.entries(variant(false)).map(([k, v]) => [k, v.map((p) => swap(p, GOLD))]));

const clips: Record<string, string[][]> = {};
for (const [k, v] of Object.entries(SWORD)) clips[k] = v.map((p) => p.rows());
for (const [k, v] of Object.entries(SPEAR)) clips[`${k}Spear`] = v.map((p) => p.rows());

const sheet: GridSheet = { id: 'diamonds-squire', palette, frameW: W, frameH: H, clips };

export default sheet;
