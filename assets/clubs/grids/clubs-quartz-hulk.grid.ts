/**
 * Quartz Hulk (DESIGN_BIBLE §13.2, L 48×44): a hunched slate-stone ape, knuckle-walking on two great fists, a crown
 * of violet quartz grown out of its back and shoulders, one cyan eye under a heavy brow, cyan veins cracking its hide,
 * crystal knuckles. 64×48 frames, feet on the bottom row, facing right; the body is ≈ 48×44.
 * Built from shaded masses (light from above-front, 3 slate steps + a rim, no dithering), internal contours where a
 * near part overlaps a far one, then a 1-px outline in its darkest colour. Clips: idle 2 (breathing), move 4 (a
 * knuckle walk), windup 2 (it rears, then stamps a fist down: the #fff4c8 glint on the crown's tip and the knuckles),
 * attack 3 (the charge: head low, crown forward), recover 1 (the skid), stun 2 (slumped against the wall, the eye
 * dimmed, glint sparks circling), hurt 1, death 4 (the crown splinters, it sinks and crumbles). 11 colours: `CLUBS`
 * void, stone, crystal, biolume + the universal glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const W = 64;
const H = 48;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 1), c('stone', 0), c('stone', 1), c('stone', 2), c('stone', 3), c('crystal', 0), c('crystal', 1),
  c('crystal', 2), c('biolume', 0), c('biolume', 1), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const S0 = 2;
const S1 = 3;
const S2 = 4;
const S3 = 5;
const C0 = 6;
const C1 = 7;
const C2 = 8;
const B0 = 9;
const B1 = 10;
const X = 11;

type Mask = (x: number, y: number) => boolean;
type Shade = (x: number, y: number) => number;

const ellipse = (cx: number, cy: number, rx: number, ry: number): Mask => (x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
const capsule = (x0: number, y0: number, x1: number, y1: number, rad: number): Mask => (x, y) => {
  const px = x + 0.5 - x0;
  const py = y + 0.5 - y0;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
  return (px - t * dx) ** 2 + (py - t * dy) ** 2 <= rad * rad;
};
const union = (...ms: Mask[]): Mask => (x, y) => ms.some((m) => m(x, y));
const clipBelow = (m: Mask, floor: number): Mask => (x, y) => y <= floor && m(x, y);

/** Directional shading over an ellipse's frame: light from above-front (right). `far` drops a step. */
const slate = (cx: number, cy: number, rx: number, ry: number, far = false): Shade => (x, y) => {
  const d = ((x + 0.5 - cx) / rx) * 0.45 - ((y + 0.5 - cy) / ry) * 0.9;
  if (far) return d > 0.45 ? S1 : S0;
  return d > 0.35 ? S2 : d > -0.45 ? S1 : S0;
};

/** A frame under construction: pixels plus which part owns each (for internal contours). */
class Body {
  readonly p = new Pix(W, H);
  private readonly own = new Int16Array(W * H).fill(-1);
  private n = 0;

  /** Paints a part; `contour` draws its edge against earlier parts in the outline colour. */
  part(m: Mask, shade: Shade, contour = true): this {
    const k = this.n++;
    const mine: number[] = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (m(x, y)) {
          this.p.p(x, y, shade(x, y));
          this.own[y * W + x] = k;
          mine.push(x, y);
        }
    if (contour)
      for (let i = 0; i < mine.length; i += 2) {
        const x = mine[i]!;
        const y = mine[i + 1]!;
        const behind = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const nx = x + dx!;
          const ny = y + dy!;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false;
          const o = this.own[ny * W + nx]!;
          return o >= 0 && o !== k && !m(nx, ny);
        });
        if (behind) this.p.p(x, y, O);
      }
    return this;
  }

  /** A quartz shard from its base to its tip: lit face toward the front, shade face behind, deep at the root. */
  shard(bx: number, by: number, tx: number, ty: number, hw: number): this {
    const ax = tx - bx;
    const ay = ty - by;
    const len2 = ax * ax + ay * ay;
    const len = Math.sqrt(len2);
    const m: Mask = (x, y) => {
      const px = x + 0.5 - bx;
      const py = y + 0.5 - by;
      const t = (px * ax + py * ay) / len2;
      if (t < -0.15 || t > 1) return false;
      const d = Math.abs(ax * py - ay * px) / len;
      return d <= hw * (1 - Math.max(0, t)) + 0.35;
    };
    const shade: Shade = (x, y) => {
      const px = x + 0.5 - bx;
      const py = y + 0.5 - by;
      const t = (px * ax + py * ay) / len2;
      if (t < 0.12) return C0;
      return ax * py - ay * px >= 0 ? C2 : C1;
    };
    return this.part(m, shade);
  }

  /** The lit rim: slate pixels open to the sky (and the upper front edge) catch the light. */
  rim(frontFrom: number): this {
    const p = this.p;
    const src = p.clone();
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = src.get(x, y);
        if (v < S0 || v > S2) continue;
        const up = y === 0 || src.get(x, y - 1) === 0;
        const front = x >= frontFrom && (x === W - 1 || src.get(x + 1, y) === 0) && y < 36;
        if (up || front) p.p(x, y, S3);
      }
    return this;
  }
}

interface Pose {
  /** Torso, head and crown offset (lean, bob). */
  bx?: number;
  by?: number;
  /** Extra head offset. */
  hx?: number;
  hy?: number;
  /** Near and far fists (frame px, centre). */
  nf?: readonly [number, number];
  ff?: readonly [number, number];
  /** Near / far leg x offsets. */
  nl?: number;
  fl?: number;
  eye?: 'lit' | 'dim' | 'off';
  /** Which crown shards stand (0 big … 4 small). */
  crown?: readonly number[];
  glint?: boolean;
  /** Dazed sparks (frame 0/1). */
  sparks?: 0 | 1;
}

const NF: readonly [number, number] = [49, 43];
const FF: readonly [number, number] = [39, 44];
const CROWN = [0, 1, 2, 3, 4];

function hulk(o: Pose = {}): Pix {
  const { bx = 0, by = 0, hx = 0, hy = 0, nf = NF, ff = FF, nl = 0, fl = 0, eye = 'lit', crown = CROWN, glint = false, sparks } = o;
  const b = new Body();
  const T = { cx: 30 + bx, cy: 27 + by, rx: 19, ry: 15 };
  // Far side: leg and arm (a step darker).
  b.part(clipBelow(union(ellipse(24 + fl, 41, 4.5, 6), ellipse(24 + fl, 45.5, 5.5, 2.5)), 47), slate(24 + fl, 41, 5, 6, true), false);
  b.part(clipBelow(union(capsule(35 + bx, 25 + by, ff[0] - 1, ff[1] - 3, 4.2), ellipse(ff[0], ff[1], 5, 3.6)), 47), slate(ff[0], 34, 6, 12, true), false);
  // Torso: the haunch and the great shoulder hump.
  b.part(union(ellipse(26 + bx, 31 + by, 15, 10.5), ellipse(33 + bx, 23 + by, 13.5, 11)), slate(T.cx, T.cy, T.rx, T.ry), false);
  // Near leg, a stubby column with a flat foot.
  b.part(clipBelow(union(ellipse(18 + nl, 40, 5, 6.5), ellipse(18 + nl, 45.5, 6.5, 2.5)), 47), slate(18 + nl, 40, 6, 7));
  // Crown: the big shard and its brothers, rooted in the hump.
  const sh: [number, number, number, number, number][] = [
    [30, 15, 25, 0, 4.2],
    [37, 14, 40, 4, 3.4],
    [23, 20, 13, 9, 3.2],
    [43, 18, 48, 12, 2.4],
    [17, 26, 8, 21, 2.2],
  ];
  for (const i of crown) {
    const [x0, y0, x1, y1, w] = sh[i]!;
    b.shard(x0 + bx, y0 + by, x1 + bx, y1 + by, w);
  }
  // Near arm: shoulder to fist, the fist with crystal knuckles.
  const [fx, fy] = nf;
  b.part(clipBelow(capsule(40 + bx, 24 + by, fx - 1, fy - 3, 4.4), 47), slate(42 + bx, 30 + by, 7, 12));
  b.part(clipBelow(ellipse(fx, fy, 5.6, 4.2), 47), slate(fx - 1, fy - 2, 6, 5));
  // Head: low and forward of the shoulder, a heavy brow, in front of the arm.
  const hcx = 50 + bx + hx;
  const hcy = 30 + by + hy;
  b.part(union(ellipse(hcx, hcy, 6.6, 5.4), ellipse(hcx + 2, hcy + 3, 4.6, 3.2)), slate(hcx, hcy - 1, 7, 6));
  b.rim(28 + bx);
  const p = b.p;
  // Brow shadow and the eye.
  const ex = hcx + 2;
  const ey = hcy - 1;
  p.r(ex - 4, ey - 1, 8, 1, S0);
  if (eye !== 'off') {
    const e = eye === 'lit' ? B1 : B0;
    p.r(ex, ey, 3, 1, e).p(ex - 1, ey, B0);
    if (eye === 'lit') p.p(ex + 1, ey + 1, B0);
  } else p.r(ex - 1, ey, 4, 1, O);
  // Crystal underbite.
  p.p(hcx + 4, hcy + 4, C2).p(hcx + 6, hcy + 4, C2).p(hcx + 4, hcy + 3, C1);
  // Cyan veins cracking the hide from the crown's roots.
  const vein: [number, number][] = [[29, 18], [29, 19], [28, 20], [28, 21], [29, 22], [29, 23], [30, 24], [22, 24], [22, 25], [23, 26], [23, 27], [22, 28], [36, 18], [35, 19], [35, 20]];
  for (const [x, y] of vein) if (p.get(x + bx, y + by) >= S0 && p.get(x + bx, y + by) <= S3) p.p(x + bx, y + by, eye === 'off' ? S0 : B0);
  // Crystal knuckles on the near fist.
  p.p(fx + 1, fy - 4, C1).p(fx + 1, fy - 5, C2).p(fx + 1, fy - 6, C2).p(fx + 3, fy - 3, C1).p(fx + 3, fy - 4, C2).p(fx + 4, fy - 5, C2).p(fx + 5, fy - 2, C2).p(fx + 6, fy - 3, C2);
  p.outline(O);
  if (glint) {
    const [, , tx, ty] = sh[0]!;
    p.p(tx + bx, ty + by, X).p(tx + bx - 1, ty + by + 1, X).p(tx + bx + 1, ty + by + 1, X).p(tx + bx, ty + by + 2, X);
    p.p(fx + 3, fy - 5, X).p(fx + 4, fy - 4, X).p(fx + 5, fy - 3, X);
  }
  if (sparks !== undefined) {
    const sx = hcx;
    const sy = hcy - 9;
    const pts = sparks === 0 ? [[-6, 1], [5, -1]] : [[-2, -2], [7, 2]];
    for (const [dx, dy] of pts) p.p(sx + dx!, sy + dy!, X).p(sx + dx! - 1, sy + dy!, B0).p(sx + dx! + 1, sy + dy!, B0).p(sx + dx!, sy + dy! - 1, B0).p(sx + dx!, sy + dy! + 1, B0);
  }
  return p;
}

const idle = [hulk(), hulk({ by: 1, hy: 0 })];
const move = [
  hulk({ nf: [51, 43], ff: [37, 44], nl: -2, fl: 1 }),
  hulk({ by: -1, nf: [52, 40], ff: [38, 44], nl: -1, fl: 1 }),
  hulk({ nf: [47, 43], ff: [42, 44], nl: 1, fl: -2 }),
  hulk({ by: -1, nf: [48, 43], ff: [43, 41], nl: 1, fl: -1 }),
];
/** The stamp: it rears with the near fist high, then slams it down (the glint). */
const windup = [
  hulk({ bx: -2, by: -2, hy: -1, nf: [55, 19], fl: 1, nl: 1 }),
  hulk({ bx: 1, by: 1, nf: [50, 43], glint: true }),
];
/** The charge: head low, crown forward, fists reaching. */
const attack = [
  hulk({ bx: 3, by: 3, hx: 2, hy: 1, nf: [56, 43], ff: [44, 44], nl: -4, fl: -1 }),
  hulk({ bx: 3, by: 2, hx: 2, hy: 1, nf: [53, 40], ff: [48, 43], nl: -2, fl: -4 }),
  hulk({ bx: 3, by: 3, hx: 2, hy: 1, nf: [55, 43], ff: [46, 41], nl: -4, fl: -2 }),
];
const recover = [hulk({ bx: -1, by: 1, nf: [53, 43], ff: [45, 44], nl: 3, fl: 2 })];
/** Stunned against the wall: slumped, the eye dim, sparks circling the head. */
const stun = [
  hulk({ bx: 1, by: 3, hy: 2, nf: [50, 43], ff: [40, 44], eye: 'dim', sparks: 0 }),
  hulk({ bx: 1, by: 3, hy: 2, nf: [50, 43], ff: [40, 44], eye: 'dim', sparks: 1 }),
];
const hurt = [hulk({ bx: -2, by: 0, hx: -1, hy: -1, nf: [47, 43] })];
/** Death: the crown splinters, it sinks to its knees and crumbles. */
const death = [
  hulk({ bx: -2, by: 1, hy: 1, eye: 'dim', crown: [0, 1, 2, 4] }),
  hulk({ bx: -1, by: 4, hy: 2, eye: 'dim', crown: [0, 2], nf: [50, 44] }),
  hulk({ bx: 0, by: 8, hy: 2, eye: 'off', crown: [2], nf: [51, 45], ff: [41, 46] }),
  hulk({ bx: 0, by: 12, hy: 2, eye: 'off', crown: [], nf: [52, 46], ff: [42, 47] }),
];

const rows = (ps: Pix[]): string[][] => ps.map((p) => p.rows());
const sheet: GridSheet = {
  id: 'clubs-quartz-hulk',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    idle: rows(idle),
    move: rows(move),
    windup: rows(windup),
    attack: rows(attack),
    recover: rows(recover),
    stun: rows(stun),
    hurt: rows(hurt),
    death: rows(death),
  },
};

export default sheet;
