/**
 * Lancer Knight (DESIGN_BIBLE §13.4, L 56×52; the variant table in progress/P3-DIAMONDS.md): a knight on a grey
 * destrier, the horse under a long caparison with a gold hem, a steel chanfron on its head; the rider in plate under a
 * plumed great helm, his lance upright at rest and couched for the charge. 96×60 frames, feet on the bottom row,
 * facing right, the body's centre on the frame's centre column; the couched lance's point reaches 46 px forward, at
 * 26 px over the hooves (the brain's `LANCER.lance`).
 * Variants (one sheet, camelCase clips):
 *   - `lancer` (base clips): an azure caparison and tabard, a white plume.
 *   - `jouster` (`…Jouster` clips): crimson-and-gold barding and tabard, a gold plume.
 * Clips per variant: idle 2, move 4 (a walk), windup 2 (the lance lowers; frame 1 the #fff4c8 glint on its point),
 * attack 2 (the gallop, the lance couched), stuck 2 (the point driven into a wall: the horse braced and straining),
 * wheel 2 (the horse rears and turns, the lance half-raised; frame 1 the glint), recover 1, hurt 1, death 4. Steel
 * coat and plate so the silhouette reads against the maroon dusk. 15 colours: `DIAMONDS` steel, bark, heraldGold,
 * azure, foliage + ink and the glint. Drawn new.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { crumble, line, outlined, Pix, stack, swap } from '../foekit.ts';

const W = 96;
const H = 60;
const CX = 48;
const r = DIAMONDS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('steel', 1), c('steel', 2), c('steel', 3), c('steel', 4), c('bark', 1),
  c('bark', 2), c('bark', 3), c('heraldGold', 0), c('heraldGold', 1), c('azure', 0), c('azure', 1), c('steel', 4),
  UNIVERSAL.ramps['glint']![0]!, c('foliage', 1), c('foliage', 2), c('steel', 3),
];
/** o ink · b c d e steel · k mane · m W lance · Y G gold · A Z caparison (shade, lit) · P p plume · g glint · R r crimson. */
const K = { o: 1, b: 2, c: 3, d: 4, e: 5, k: 6, m: 7, W: 8, Y: 9, G: 10, A: 11, Z: 12, P: 13, g: 14, R: 15, r: 16, p: 17 } as const;

/** A filled ellipse. */
function oval(p: Pix, cx: number, cy: number, rx: number, ry: number, col: number): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.02) p.p(x, y, col);
}

/** A thick line (width w) from a to b. */
function thick(p: Pix, x0: number, y0: number, x1: number, y1: number, w: number, col: number): void {
  for (let i = 0; i < w; i++) line(p, x0 + i, y0, x1 + i, y1, col);
}

/** One leg from the shoulder (x, 44) to the hoof at (fx, fy); far legs darker. */
function leg(p: Pix, x: number, fx: number, fy: number, far: boolean): void {
  const kx = Math.round((x + fx) / 2 + (fx > x ? -1 : 1));
  const ky = Math.round((44 + fy) / 2);
  thick(p, x, 44, kx, ky, 3, far ? K.b : K.c);
  thick(p, kx, ky, fx, fy - 2, 2, far ? K.b : K.d);
  p.r(fx - 1, fy - 1, 4, 2, K.k);
}

/** Leg poses (shoulder x offsets and hoof positions, from the centre): far fore, near fore, far hind, near hind. */
type Legs = readonly (readonly [number, number, number])[];
const LEGS: Record<string, Legs> = {
  stand: [[14, 15, 59], [18, 19, 59], [-14, -15, 59], [-10, -10, 59]],
  walkA: [[14, 19, 59], [18, 15, 59], [-14, -18, 59], [-10, -7, 59]],
  walkB: [[14, 13, 59], [18, 22, 58], [-14, -12, 59], [-10, -14, 59]],
  gallopA: [[14, 26, 55], [18, 30, 57], [-14, -26, 57], [-10, -22, 59]],
  gallopB: [[14, 12, 54], [18, 16, 56], [-14, -6, 58], [-10, -2, 56]],
  brace: [[14, 22, 59], [18, 26, 59], [-14, -18, 59], [-10, -13, 59]],
  rear: [[14, 24, 44], [18, 28, 46], [-14, -10, 59], [-10, -6, 59]],
  fallen: [[14, 22, 59], [18, 26, 59], [-14, -22, 59], [-10, -18, 59]],
};

interface Pose {
  readonly legs: keyof typeof LEGS;
  /** Body bob (y) and lean (x). */
  readonly dy?: number;
  readonly dx?: number;
  /** Head lift (rear, strain). */
  readonly head?: number;
  readonly lance: 'up' | 'half' | 'couched' | 'none';
  readonly glint?: boolean;
  /** A whole-frame shift (shake, fall). */
  readonly fx?: number;
  readonly fy?: number;
  /** Speed streaks behind (the gallop). */
  readonly streak?: boolean;
}

/** The horse: tail, legs, barrel under the caparison, neck, chanfroned head. */
function horse(p: Pix, pose: Pose): void {
  const dx = pose.dx ?? 0;
  const dy = pose.dy ?? 0;
  const hd = pose.head ?? 0;
  const lg = LEGS[pose.legs]!;
  // Far legs first, then the body over their tops.
  leg(p, CX + lg[0]![0] + dx, CX + lg[0]![1], lg[0]![2], true);
  leg(p, CX + lg[2]![0] + dx, CX + lg[2]![1], lg[2]![2], true);
  // Tail.
  thick(p, CX - 25 + dx, 33 + dy, CX - 30 + dx, 47 + dy, 3, K.k);
  // Neck and head (rising forward), mane along the neck's top.
  thick(p, CX + 16 + dx, 38 + dy, CX + 24 + dx, 22 + dy - hd, 8, K.c);
  line(p, CX + 16 + dx, 31 + dy, CX + 23 + dx, 20 + dy - hd, K.k);
  line(p, CX + 17 + dx, 31 + dy, CX + 24 + dx, 20 + dy - hd, K.k);
  oval(p, CX + 31 + dx, 23 + dy - hd, 6, 4, K.c);
  thick(p, CX + 33 + dx, 24 + dy - hd, CX + 37 + dx, 28 + dy - hd, 3, K.c);
  // Chanfron (steel face plate) with a gold spike, an ear, the eye.
  p.r(CX + 28 + dx, 20 + dy - hd, 8, 3, K.d).r(CX + 28 + dx, 20 + dy - hd, 8, 1, K.e).p(CX + 30 + dx, 19 + dy - hd, K.G).p(CX + 30 + dx, 18 + dy - hd, K.G);
  p.p(CX + 26 + dx, 18 + dy - hd, K.c).p(CX + 26 + dx, 17 + dy - hd, K.c).p(CX + 27 + dx, 18 + dy - hd, K.d);
  p.p(CX + 32 + dx, 23 + dy - hd, K.o);
  // Barrel.
  oval(p, CX + dx, 38 + dy, 25, 8, K.c);
  // Near legs.
  leg(p, CX + lg[1]![0] + dx, CX + lg[1]![1], lg[1]![2], false);
  leg(p, CX + lg[3]![0] + dx, CX + lg[3]![1], lg[3]![2], false);
  // The caparison over barrel and leg tops: lit along the top, a scalloped gold hem, a gold lozenge on the flank.
  for (let x = -26; x <= 24; x++) {
    const top = 31 + dy + Math.round(Math.abs(x) > 18 ? (Math.abs(x) - 18) * 0.6 : 0);
    const hem = 47 + dy + (((x + 40) >> 2) % 2 === 0 ? 1 : 0);
    p.r(CX + x + dx, top, 1, hem - top, K.A);
    p.r(CX + x + dx, top, 1, 3, K.Z);
    p.p(CX + x + dx, hem, K.G).p(CX + x + dx, hem - 1, K.Y);
  }
  const lx = CX - 8 + dx;
  const ly = 39 + dy;
  for (let i = 0; i <= 3; i++) {
    p.r(lx - (3 - i), ly - i, 2 * (3 - i) + 1, 1, K.G);
    p.r(lx - (3 - i), ly + i, 2 * (3 - i) + 1, 1, K.G);
  }
}

/** The rider: plumed great helm, plate, the tabard, the near leg in the stirrup. */
function rider(p: Pix, pose: Pose): void {
  const x = CX + 1 + (pose.dx ?? 0);
  const y = (pose.dy ?? 0) - (pose.legs === 'rear' ? 2 : 0);
  // Leg and stirrup.
  p.r(x - 3, 28 + y, 7, 3, K.c).r(x - 3, 28 + y, 7, 1, K.d).r(x + 2, 31 + y, 3, 6, K.c).r(x + 4, 31 + y, 1, 6, K.d).r(x + 2, 37 + y, 5, 2, K.d);
  // Torso: a tabard over plate.
  p.r(x - 6, 15 + y, 11, 15, K.A).r(x - 1, 15 + y, 6, 15, K.Z).r(x - 6, 22 + y, 11, 1, K.G);
  p.r(x - 7, 14 + y, 4, 4, K.d).r(x + 3, 14 + y, 4, 4, K.e);
  // Great helm.
  p.r(x - 4, 5 + y, 9, 9, K.d).r(x - 4, 5 + y, 3, 9, K.c).r(x + 2, 5 + y, 3, 9, K.e).r(x - 1, 9 + y, 6, 1, K.o).p(x + 3, 11 + y, K.o);
  // Plume: a curling crest swept back from the crown.
  p.r(x - 3, 3 + y, 6, 2, K.P).r(x - 6, 2 + y, 5, 2, K.P).r(x - 8, 3 + y, 3, 3, K.p).p(x - 9, 5 + y, K.p).r(x - 2, 2 + y, 3, 1, K.P);
}

/** The lance, held in the near hand at (hx, hy): upright, half-lowered or couched (to the point at CX + 46). */
function lance(p: Pix, pose: Pose): void {
  const dx = pose.dx ?? 0;
  const hy = 26 + (pose.dy ?? 0);
  const hx = CX + 5 + dx;
  const g = pose.glint === true;
  if (pose.lance === 'up') {
    line(p, hx, 1, hx, 46, K.m).p(hx, 0, K.e);
    line(p, hx + 1, 3, hx + 1, 46, K.W);
    p.r(hx - 1, 1, 3, 3, K.d).p(hx, 0, K.e);
    p.r(hx - 2, 20, 6, 3, K.d).r(hx - 1, 19, 4, 1, K.e);
  } else if (pose.lance === 'half') {
    const tx = CX + 38 + dx;
    const ty = 6 + (pose.dy ?? 0);
    thick(p, hx - 12, hy + 6, tx, ty, 2, K.m);
    p.r(tx, ty - 1, 3, 3, K.d).p(tx + 2, ty - 2, K.e);
    p.r(hx - 2, hy - 3, 5, 5, K.d);
    if (g) p.p(tx + 2, ty - 2, K.g).p(tx + 3, ty - 3, K.g).p(tx + 1, ty - 2, K.g).p(tx + 3, ty - 1, K.g).p(tx + 2, ty - 4, K.g).p(tx + 4, ty - 2, K.g);
  } else if (pose.lance === 'couched') {
    const tip = CX + 46 + dx;
    line(p, CX - 14 + dx, hy, tip - 4, hy, K.m);
    line(p, CX - 14 + dx, hy + 1, tip - 6, hy + 1, K.W);
    p.r(tip - 4, hy - 1, 3, 3, K.d).r(tip - 1, hy, 2, 1, K.e).p(tip + 1, hy, K.e);
    // The vamplate (the cone guarding the hand).
    p.r(hx + 1, hy - 3, 2, 7, K.d).r(hx + 3, hy - 2, 1, 5, K.e);
    if (g) p.p(tip, hy, K.g).p(tip + 1, hy, K.g).p(tip + 2, hy, K.g).p(tip, hy - 1, K.g).p(tip, hy + 1, K.g).p(tip - 1, hy, K.g).p(tip, hy - 2, K.g).p(tip, hy + 2, K.g);
  }
}

function knight(pose: Pose): Pix {
  const hp = new Pix(W, H);
  horse(hp, pose);
  const rp = new Pix(W, H);
  rider(rp, pose);
  const body = outlined(stack(W, H, hp, rp), K.o);
  if (pose.lance !== 'none') {
    const lp = new Pix(W, H);
    lance(lp, pose);
    // Outline the lance only where it crosses open air (the shaft reads as one dark-edged line on the backdrop).
    const lo = outlined(lp, K.o);
    for (let i = 0; i < lo.px.length; i++) if (lo.px[i] === K.o && body.px[i]) lo.px[i] = 0;
    const out = stack(W, H, body, lo);
    if (pose.streak) for (const yy of [30, 40, 50]) line(out, 2, yy + (pose.dy ?? 0), 10, yy + (pose.dy ?? 0), K.d);
    return out.shift(pose.fx ?? 0, pose.fy ?? 0);
  }
  return body.shift(pose.fx ?? 0, pose.fy ?? 0);
}

function clipsFor(): Record<string, Pix[]> {
  return {
    idle: [knight({ legs: 'stand', lance: 'up' }), knight({ legs: 'stand', lance: 'up', dy: 1, head: -1 })],
    move: [
      knight({ legs: 'walkA', lance: 'up' }),
      knight({ legs: 'stand', lance: 'up', dy: -1 }),
      knight({ legs: 'walkB', lance: 'up' }),
      knight({ legs: 'stand', lance: 'up', dy: -1 }),
    ],
    windup: [knight({ legs: 'brace', lance: 'half', dx: -1 }), knight({ legs: 'brace', lance: 'couched', dx: -2, glint: true })],
    attack: [knight({ legs: 'gallopA', lance: 'couched', dy: 1, streak: true }), knight({ legs: 'gallopB', lance: 'couched', dy: -1, head: 1 })],
    stuck: [knight({ legs: 'brace', lance: 'couched', dx: -1, head: 3 }), knight({ legs: 'brace', lance: 'couched', dx: -2, head: 2, fx: 1 })],
    wheel: [knight({ legs: 'rear', lance: 'half', dy: -2, head: 5 }), knight({ legs: 'rear', lance: 'half', dy: -2, head: 5, glint: true })],
    recover: [knight({ legs: 'stand', lance: 'half', head: 2 })],
    hurt: [knight({ legs: 'stand', lance: 'up', dx: -1, fx: -1 })],
    death: [
      knight({ legs: 'stand', lance: 'none', dx: -1, fx: -1 }),
      knight({ legs: 'fallen', lance: 'none', dy: 3, head: -3 }),
      crumble(knight({ legs: 'fallen', lance: 'none', dy: 5, head: -4 }), 0.6, 1),
      crumble(knight({ legs: 'fallen', lance: 'none', dy: 6, head: -5 }), 0.3, 2),
    ],
  };
}

/** The jouster: crimson barding and tabard (the gold hem stays), a gold plume. */
const JOUSTER = { [K.A]: K.R, [K.Z]: K.r, [K.P]: K.G, [K.p]: K.Y };

const base = clipsFor();
const clips: Record<string, string[][]> = {};
for (const [k, v] of Object.entries(base)) clips[k] = v.map((p) => p.rows());
for (const [k, v] of Object.entries(base)) clips[`${k}Jouster`] = v.map((p) => swap(p, JOUSTER).rows());

const sheet: GridSheet = { id: 'diamonds-lancer-knight', palette, frameW: W, frameH: H, clips };

export default sheet;
