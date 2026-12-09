/**
 * Inklet, the winged cherub head (P3-SP-T03; redrawn P3-SP-T10; ♠ minion S, 8×7 hurtbox): what a fallen cherub (the
 * Inkling, `spades-inkling.grid.ts`) cracks into. The baroque winged head: a small grey-porcelain baby face (crimson
 * eye points, an ink tear, a hairline crack) between two little ink wings with pearl tips, a spark of tarnished halo
 * over its crown. 16×16 frames, facing right, the chin on the bottom row. The same clips as the Inkling (idle 6,
 * move 4, windup 8 with the eye flare last, attack 4, land 4, hurt 2, death 6); its wings beat on the hops. The
 * Inkling's 12 colours.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, polar, ramp, sample, sdf, type Key, type Sdf } from '../../core/animkit.ts';
import { C, CHERUB_PALETTE, halo } from './spades-inkling.grid.ts';

const { O, K1, S0, S1, S2, P3, C0, C1, GL, G0, G1, VI } = C;
const W = 16;
const H = 16;

type Pose = {
  sx: number;
  sy: number;
  lift: number;
  lean: number;
  /** The wings: degrees raised from rest (negative: beaten down). */
  up: number;
  eye: number;
  glint: boolean;
  /** 0 whole; 1 cracks lit violet. */
  crack: number;
};
const REST: Pose = { sx: 1, sy: 1, lift: 0, lean: 0, up: 0, eye: 1, glint: false, crack: 0 };
const HEAD = { x: 0.4, y: -4.4, rx: 4.1, ry: 3.9 };

/** A little wing: three feathers fanned from the root (`dir` −1 back, +1 the far wing in front, shorter). */
function wing(rx: number, ry: number, lead: number, dir: 1 | -1, len: number): { shape: Sdf; tips: [number, number][] } {
  const parts: Sdf[] = [sdf.circle(rx, ry, 1.5)];
  const tips: [number, number][] = [];
  [0, 26, 50].forEach((spread, i) => {
    const a = dir < 0 ? lead + spread : lead - spread;
    const l = len * [1, 0.85, 0.64][i]!;
    parts.push(sdf.capsule(rx, ry, ...polar(rx, ry, a, l), 1.35, 0.6));
    tips.push(polar(rx, ry, a, l - 0.3));
  });
  return { shape: sdf.smooth(0.6, ...parts), tips };
}

function paint(q: Pose): Canvas {
  const cv = new Canvas(W, H);
  const cx = W / 2;
  const floor = H;
  const at = (x: number, y: number): [number, number] => [cx + x * q.sx + (q.lean * -y) / 8, floor + y * q.sy - q.lift];
  const warp = (s: Sdf): Sdf => (X, Y) => {
    const ry = (Y - floor + q.lift) / q.sy;
    const rx = (X - cx - (q.lean * -ry) / 8) / q.sx;
    return s(rx, ry) * Math.min(q.sx, q.sy);
  };
  const dot = (x: number, y: number, c: number): void => {
    const [X, Y] = at(x, y);
    cv.set(Math.floor(X), Math.floor(Y), c);
  };
  // The far wing (behind the head, toward the front, foreshortened), the near wing behind, the head over both.
  const far = wing(2.6, -3.6, 18 + q.up, 1, 3.6);
  const near = wing(-2.4, -3.6, 162 - q.up, -1, 4.5);
  cv.part(warp(far.shape), ramp([K1, S0], { cuts: [0.85] }), { depth: 1 });
  cv.part(warp(near.shape), ramp([K1, S0], { cuts: [0.62] }), { depth: 1.5 });
  cv.part(warp(sdf.ellipse(HEAD.x, HEAD.y, HEAD.rx, HEAD.ry)), ramp([S1, S2, P3], { cuts: [0.22, 0.5] }), { depth: 3, contour: O });
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The halo spark: a little ring of tarnished gold over the crown.
  {
    const [hx, hy] = at(HEAD.x + 0.5, HEAD.y - HEAD.ry - 2.8);
    halo(cv, hx, hy, 2.4, 1, -0.1);
  }
  for (const [x, y] of [...near.tips, far.tips[0]!]) {
    const [X, Y] = at(x, y);
    const v = cv.get(Math.floor(X), Math.floor(Y));
    if (v === K1 || v === S0) cv.set(Math.floor(X), Math.floor(Y), G1);
  }
  // The face: the brow's crack, the eyes, the tear, the mouth.
  dot(-0.4, -6.9, q.crack ? VI : K1);
  dot(0.1, -6.0, q.crack ? VI : K1);
  if (q.crack) {
    dot(-1.4, -3.2, VI);
    dot(-0.9, -2.2, VI);
  }
  const ey = -5;
  dot(1.6, ey, q.eye <= 0 ? C0 : q.glint ? GL : C1);
  dot(3.4, ey, q.eye <= 0 ? C0 : q.glint ? GL : C1);
  if (q.glint) dot(1.6, ey - 1, C1);
  if (q.eye > 0) dot(1.6, ey + 1, K1);
  dot(2.8, -2.6, K1);
  return cv;
}

/** The break: the head split down a jagged seam, the halves apart, soul-light between them on the first break. */
function breakApart(src: Canvas, s: number, drop: number, glow: boolean): Canvas {
  const out = new Canvas(W, H);
  const seam = (y: number): number => 8 + ((y * 5) % 2);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = src.get(x, y);
      if (!v) continue;
      const left = x < seam(y);
      out.set(x + (left ? -s : s), Math.min(H - 1, y + (left ? drop : Math.round(drop * 0.6))), v);
    }
  if (glow) for (let y = 7; y < H - 1; y += 2) if (!out.get(seam(y), y)) out.set(seam(y), y, VI);
  return out;
}

function shards(w: number): Canvas {
  const cv = new Canvas(W, H);
  const cx = W / 2;
  cv.part(sdf.ellipse(cx, H - 0.6, w, 1.1), ramp([K1, S0], { cuts: [0.75] }), { depth: 1 });
  for (const [x, r] of [[-4, 1.2], [3.5, 1]] as const) if (Math.abs(x) < w + 3) cv.part(sdf.ellipse(cx + x, H - 1.3, r * 1.3, r * 0.8), ramp([S1, S2], { cuts: [0.5] }), { depth: 1 });
  cv.tidy({ spurs: false });
  cv.outline(O);
  cv.set(cx + 1, H - 3, G1).set(cx + 2, H - 3, G0);
  return cv;
}

const TAU = Math.PI * 2;
const draw = (q: Pose): string[] => paint(q).rows();
const idle = frames(6).map((t) => {
  const s = Math.sin(TAU * t);
  return draw({ ...REST, sy: 1 - 0.04 * s, sx: 1 + 0.03 * s, up: 14 * Math.sin(TAU * t + 0.6) });
});
const move = frames(4).map((t) => draw({ ...REST, lean: 0.6, up: [16, -8, 16, -8][Math.round(t * 4)]!, sy: [1, 0.94, 1, 0.94][Math.round(t * 4)]! }));
const SQUASH: Key<Pose>[] = [
  { at: 0, pose: {} },
  { at: 0.45, pose: { sx: 1.1, sy: 0.88, lean: -0.6, up: 18 }, ease: ease.out },
  { at: 0.85, pose: { sx: 1.18, sy: 0.8, lean: -1, up: 30 }, ease: ease.inOut },
  { at: 1, pose: { sx: 1.2, sy: 0.78, lean: -0.8, up: 32, glint: true }, ease: ease.out },
];
const windup = sample(REST, SQUASH, frames(8, true)).map((q, i) => draw({ ...q, sx: q.sx + (i >= 5 && i < 7 ? (i % 2 ? 0.05 : -0.05) : 0) }));
const attack = [
  draw({ ...REST, sx: 0.88, sy: 1.12, lift: 1, lean: 1.2, up: -30 }),
  draw({ ...REST, lift: 2.4, lean: 0.8, up: 34 }),
  draw({ ...REST, lift: 2.8, lean: 0.2, up: -26 }),
  draw({ ...REST, sx: 0.94, sy: 1.06, lift: 1.4, lean: -0.3, up: 24 }),
];
const land = [
  draw({ ...REST, sx: 1.24, sy: 0.76, up: -20 }),
  draw({ ...REST, sx: 0.92, sy: 1.08, up: 20 }),
  draw({ ...REST, sx: 1.05, sy: 0.95, up: -6 }),
  draw({ ...REST }),
];
const hurt = [draw({ ...REST, sx: 0.9, sy: 1.06, lean: -1.4, eye: 0, up: 30 }), draw({ ...REST, sx: 1.04, sy: 0.96, lean: -0.5, eye: 0, up: 10 })];
const cracked = paint({ ...REST, crack: 1, up: 24 });
const death = [draw({ ...REST, crack: 1, up: 24 }), draw({ ...REST, sx: 1.05, sy: 0.96, crack: 1, eye: 0, up: -20 }), breakApart(cracked, 1, 0, true).rows(), breakApart(cracked, 3, 2, false).rows(), shards(4).rows(), shards(2.5).rows()];

const sheet: GridSheet = { id: 'spades-inklet', palette: CHERUB_PALETTE, frameW: W, frameH: H, clips: { idle, move, windup, attack, land, hurt, death } };
export default sheet;
