/**
 * Inkling (P3-SP-T03, ♠ crawler S, 14×12 hurtbox; progress/P3-SPADES.md's roster table): a glossy ink blot on stubby
 * legs, a crimson eye, two little ink horns, a pale violet sheen on its crown. 24×24 frames, facing right, the feet on
 * the bottom row, the blot on the centre column. Drawn new on the animation kit (`assets/core/animkit.ts`): the body is
 * one soft ellipse (squashed and stretched per frame, a lump at the back of the crown and a drip off its rump), the legs
 * and horns tapered capsules, shaded by the kit's light in three inks, then the 1-px outline in the darkest ink, the eye
 * and the sheen on top.
 *
 * Squash and stretch on every hop: idle 6 (a wobble), move 4 (a waddle), windup 8 (a slow squash, low and wide, a
 * quiver, the eye flaring `#fff4c8` on the last frame), attack 4 (the hop: stretched tall off the floor, round at the
 * top, tucked, then reaching down), land 4 (the splat, the rebound, the settle), hurt 2, death 6 (it swells and bursts:
 * blobs flung out, a puddle).
 * The mystic pass (T05 part 5; the user: "i would also like the creatures to be mystical"): a little violet rune on its
 * flank, a forked glyph (ᛉ) that glows and fades through the idle (out, a spark, the glyph, alight, and back), flares
 * through the squash (pearl at its heart with the eye's glint), burns as it swells to burst; and a pearl glint on the
 * drip off its rump. 10 colours: `SPADES` ink ×4 (the outline the darkest), violet ×2, crimson ×2, pearl + the glint.
 *
 * `blotSheet()` paints both blots: the inklet (`spades-inklet.grid.ts`) is the same painter at a smaller scale.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ramp, sample, sdf, type Key } from '../../core/animkit.ts';

const ink = SPADES.ramps['ink']!;
const palette = [
  '#000000', ink[0]!, ink[1]!, ink[2]!, ink[3]!, SPADES.ramps['violet']![1]!, SPADES.ramps['crimson']![0]!, SPADES.ramps['crimson']![1]!, UNIVERSAL.ramps['glint']![0]!,
  SPADES.ramps['violet']![0]!, SPADES.ramps['pearl']![2]!,
];
const O = 1;
const I1 = 2;
const I2 = 3;
const I3 = 4;
const VI = 5;
const C0 = 6;
const C1 = 7;
const GL = 8;
const V0 = 9;
const PL = 10;

export type BlotPose = {
  /** Body radii (px at scale 1), the lift of the body off the floor (px), the lean (px of the top forward). */
  rx: number;
  ry: number;
  lift: number;
  lean: number;
  /** Leg length (px) and splay (px apart at the feet); `tuck` draws them up under the body. */
  leg: number;
  splay: number;
  /** Horn sway (px of the tips back). */
  horn: number;
  /** Eye: 1 open, 0 squeezed shut (a line); `glint` flares it. */
  eye: number;
  glint: boolean;
  /** Death: burst blobs flung out to this distance (px; 0: whole), and the puddle's half width. */
  burst: number;
  puddle: number;
  /** The flank rune: under 0.2 out, then a spark … the glyph … 1 alight … 1.6 flaring. */
  rune: number;
};

const REST: BlotPose = { rx: 7, ry: 5.2, lift: 0, lean: 0, leg: 3.6, splay: 6, horn: 0, eye: 1, glint: false, burst: 0, puddle: 0, rune: 0.5 };

/** The flank rune's glyph (pixel offsets; the heart first, then the stem, then the tines): a forked mark, ᛉ. */
const GLYPH: readonly (readonly [number, number])[] = [[0, 0], [0, 1], [-1, -1], [1, -1]];
/** The inklet's: a spark, two pixels alight. */
const GLYPH_SMALL: readonly (readonly [number, number])[] = [[0, 0], [0, -1]];

function paint(q: BlotPose, W: number, H: number, k: number, big: boolean): string[] {
  const cv = new Canvas(W, H);
  const cx = W / 2;
  const floor = H;
  const rx = q.rx * k;
  const ry = q.ry * k;
  const leg = q.leg * k;
  const cy = floor - leg - ry - q.lift * k + 0.6 * k;
  const bodyShade = ramp([I1, I2, I3], { cuts: [0.42, 0.74] });
  if (q.burst > 0 || q.puddle > 0) {
    // The puddle on the floor and the blobs flung out of the burst.
    if (q.puddle > 0) cv.part(sdf.ellipse(cx, floor - 0.6, q.puddle * k, 1.3 * k), ramp([I1, I2], { cuts: [0.7] }), { depth: 1 });
    if (q.burst > 0) {
      const b = q.burst * k;
      const blobs: [number, number, number][] = [[-1, -0.5, 2.4], [1, -0.7, 2.6], [-0.35, -1.25, 1.8], [0.55, -1.15, 1.6], [0, -0.2, 3.2]];
      for (const [dx, dy, r] of blobs) {
        const gy = Math.min(floor - r * k * 0.8, cy + dy * b + (q.burst / 10) ** 2 * 6 * k);
        cv.part(sdf.circle(cx + dx * b, gy, r * k * (1 - q.burst / 22)), bodyShade, { depth: 1.5 });
      }
    }
    cv.tidy({ spurs: false });
    cv.outline(O);
    return cv.rows();
  }
  // Legs first (behind the body): stubby tapered capsules from the belly to the floor (or tucked up).
  const footY = floor - 1 - q.lift * k;
  for (const [side, shade] of [[-1, I1], [1, I2]] as const) {
    const hx = cx + side * rx * 0.42;
    const fx = cx + side * (q.splay * k) * 0.5 + q.lean * k * 0.15;
    cv.part(sdf.capsule(hx, cy + ry * 0.5, fx, footY - 0.4, 1.4 * k, 1.0 * k), ramp([I1, shade], { cuts: [0.6] }), { depth: 1 });
    cv.part(sdf.ellipse(fx + 0.9 * k, footY - 0.1, 1.8 * k, 1.0 * k), ramp([I1, side > 0 ? I3 : I2], { cuts: [0.5] }), { depth: 1 });
  }
  // Horns, the far one darker, swaying back with the motion.
  const top = cy - ry;
  const lx = q.lean * k;
  for (const [dx, shade] of [[-1.6, ramp([I1, I2], { cuts: [0.7] })], [2.2, ramp([I2, I3], { cuts: [0.6] })]] as const) {
    // A little curved horn: up from the crown, then swept back to a point.
    const bx = cx + dx * k + lx * 0.6;
    const by = top + 1.8 * k;
    const mx = bx + 0.2 * k;
    const my = by - 2.4 * k;
    const tx = bx - (1.6 + q.horn) * k;
    const ty = by - 4.2 * k;
    cv.part(sdf.smooth(0.6 * k, sdf.capsule(bx, by, mx, my, 1.35 * k, 0.9 * k), sdf.capsule(mx, my, tx, ty, 0.9 * k, 0.35 * k)), shade, { depth: 1 });
  }
  // The body: a soft ellipse leaning with the motion, a lump at the back of the crown and a drip off the rump.
  const body = sdf.smooth(
    1.6 * k,
    (x, y) => sdf.ellipse(cx + lx * ((cy - y) / Math.max(1, ry)) * 0.5, cy, rx, ry)(x, y),
    sdf.circle(cx - rx * 0.45 + lx * 0.4, cy - ry * 0.55, Math.min(rx, ry) * 0.5),
    sdf.capsule(cx - rx * 0.7, cy + ry * 0.2, cx - rx * 0.85, cy + ry * 0.75 + 0.8 * k, 1.1 * k, 0.6 * k),
  );
  cv.part(body, bodyShade, { depth: 3 * k, contour: I1 });
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The sheen: a pale violet glint on the crown, front of centre (glossy ink).
  const sx = Math.floor(cx + rx * 0.18 + lx * 0.35);
  const sy = Math.floor(cy - ry * 0.62);
  if (cv.get(sx, sy) >= I1) {
    cv.set(sx, sy, VI);
    if (big) {
      if (cv.get(sx + 1, sy) >= I1) cv.set(sx + 1, sy, VI);
      if (cv.get(sx - 1, sy + 1) >= I1) cv.set(sx - 1, sy + 1, I3);
    }
  }
  // The rune on the flank, behind the eye (on the body's inks only): a spark, the glyph in dark violet, its heart
  // alight, all of it alight, then a pearl heart as it flares.
  if (q.rune >= 0.2) {
    const X = Math.floor(cx - rx * (big ? 0.22 : 0.42) + lx * 0.2);
    const Y = Math.floor(cy + ry * (big ? 0.18 : 0.28));
    const glyph = big ? GLYPH : GLYPH_SMALL;
    const r = q.rune;
    glyph.forEach(([dx, dy], i) => {
      if (i > 0 && r < (big ? 0.45 : 1.1)) return;
      const v = cv.get(X + dx, Y + dy);
      if (v < I1 || v > I3) return;
      const col = r >= 1.6 && i === 0 ? PL : r >= 1.1 || (r >= 0.75 && i === 0) ? VI : V0;
      cv.set(X + dx, Y + dy, col);
    });
  }
  // A pearl glint on the drip off the rump: its lowest inked pixel inside the outline, at the drip's line.
  {
    const dx = Math.floor(cx - rx * 0.85);
    for (let y = Math.min(H - 1, Math.floor(cy + ry * 0.75 + 0.8 * k)); y > cy; y--) {
      const v = cv.get(dx, y);
      if (v >= I1 && v <= I3) {
        cv.set(dx, y, PL);
        break;
      }
    }
  }
  // The eye: crimson on the front of the face (2×2 on the Inkling, one pixel and a lid on the inklet).
  const ex = Math.floor(cx + rx * 0.55 + lx * 0.3);
  const ey = Math.floor(cy - ry * 0.3);
  if (q.eye <= 0) {
    cv.set(ex - 1, ey + 1, C0).set(ex, ey + 1, C0);
  } else if (big) {
    cv.set(ex, ey, C1).set(ex - 1, ey, C1).set(ex - 1, ey + 1, C0).set(ex, ey + 1, C0);
    if (q.glint) cv.set(ex, ey, GL).set(ex - 1, ey, GL).set(ex + 1, ey, C1).set(ex, ey - 1, C1);
  } else {
    cv.set(ex, ey, C1).set(ex, ey + 1, C0);
    if (q.glint) cv.set(ex, ey, GL).set(ex + 1, ey, C1).set(ex - 1, ey, C1);
  }
  return cv.rows();
}

const TAU = Math.PI * 2;

/** Both blots' clips at scale `k` (1: the Inkling; ≈ 0.58: the inklet). */
export function blotSheet(id: string, W: number, H: number, k: number): GridSheet {
  const big = k > 0.8;
  const draw = (q: BlotPose): string[] => paint(q, W, H, k, big);
  // The rune glows and fades over the loop: out, a spark, the glyph, alight, the glyph, a spark.
  const idle = frames(6).map((t) => {
    const s = Math.sin(TAU * t);
    return draw({ ...REST, rx: REST.rx + 0.45 * s, ry: REST.ry - 0.4 * s, horn: 0.6 * Math.sin(TAU * t + 1), lean: 0.4 * Math.sin(TAU * t + 0.6), rune: 1.15 * (0.5 - 0.5 * Math.cos(TAU * t)) });
  });
  const move = frames(4).map((t) => {
    const s = Math.sin(TAU * t);
    return draw({ ...REST, lean: 0.8, splay: REST.splay + 1.6 * s, ry: REST.ry - 0.3 * Math.abs(s), rx: REST.rx + 0.3 * Math.abs(s), horn: 0.4 });
  });
  // The squash: down low and wide, leaning back (anticipation), a quiver, the eye flaring on the last frame.
  const SQUASH: Key<BlotPose>[] = [
    { at: 0, pose: {} },
    { at: 0.45, pose: { rx: 8.2, ry: 4.3, lean: -0.8, leg: 2.6, splay: 7, horn: 0.6, rune: 0.9 }, ease: ease.out },
    { at: 0.85, pose: { rx: 9.1, ry: 3.6, lean: -1.4, leg: 1.8, splay: 8, horn: 1, rune: 1.3 }, ease: ease.inOut },
    { at: 1, pose: { rx: 9.3, ry: 3.6, lean: -1.2, glint: true, rune: 1.7 }, ease: ease.out },
  ];
  const windup = sample(REST, SQUASH, frames(8, true)).map((q, i) => draw({ ...q, rx: q.rx + (i >= 5 && i < 7 ? (i % 2 ? 0.35 : -0.35) : 0) }));
  // The hop: stretched tall off the floor, round at the top, tucked, reaching down for the floor.
  const attack = [
    draw({ ...REST, rx: 5.2, ry: 7.4, lift: 1.5, lean: 1.6, leg: 3.4, splay: 2.6, horn: 1.4 }),
    draw({ ...REST, rx: 6.1, ry: 6.4, lift: 3.2, lean: 1, leg: 2.4, splay: 3.4, horn: 1 }),
    draw({ ...REST, rx: 7, ry: 5.5, lift: 3.6, lean: 0.2, leg: 1.4, splay: 5, horn: 0.2 }),
    draw({ ...REST, rx: 6.2, ry: 6.3, lift: 2, lean: -0.4, leg: 3.2, splay: 4.4, horn: -0.6 }),
  ];
  // The splat, the rebound, the settle.
  const land = [
    draw({ ...REST, rx: 9.8, ry: 3.3, lean: 0.4, leg: 1.2, splay: 7.4, horn: -1.2 }),
    draw({ ...REST, rx: 6.3, ry: 6.2, lean: -0.3, leg: 2.8, splay: 4.4, horn: 0.8 }),
    draw({ ...REST, rx: 7.5, ry: 5.0, leg: 2.4, splay: 5.2, horn: -0.3 }),
    draw({ ...REST }),
  ];
  const hurt = [
    draw({ ...REST, rx: 6.2, ry: 6.1, lean: -1.8, eye: 0, horn: 1.6, splay: 4, rune: 0 }),
    draw({ ...REST, rx: 7.4, ry: 5.1, lean: -0.6, eye: 0, horn: 0.6, rune: 0 }),
  ];
  // Death: it swells, bulges and bursts; blobs flung out and falling; a puddle that shrinks away.
  const death = [
    draw({ ...REST, rx: 8, ry: 6.4, eye: 1, horn: 1.4, splay: 6, rune: 1.2 }),
    draw({ ...REST, rx: 9, ry: 6.8, eye: 0, horn: 2, splay: 7, leg: 1.6, rune: 1.7 }),
    draw({ ...REST, burst: 4, puddle: 4 }),
    draw({ ...REST, burst: 8, puddle: 6 }),
    draw({ ...REST, burst: 11, puddle: 7 }),
    draw({ ...REST, puddle: 5.5 }),
  ];
  return { id, palette, frameW: W, frameH: H, clips: { idle, move, windup, attack, land, hurt, death } };
}

export default blotSheet('spades-inkling', 24, 24, 1);
