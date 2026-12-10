/**
 * The Queen of Lanterns (Q♣), a tall veiled figure of wax and shadow: a deep hood crowned with three wax candles burning
 * cyan, a ragged veil hanging over the void inside it where two cyan flame-eyes float, a tattered cloak of night (its
 * hem in long tatters that stream behind her), wrapped shadow limbs, pale wax hands, and twin lantern-sickles (dark
 * iron crescents edged in biolume, a tiny amber lantern swinging under each). Drawn on the Queens' rig
 * (`../gen/queen.ts`): 96×72 frames, facing right, the soles on the bottom row, the body's centre on column 48.
 * 15 colours: `CLUBS` void ×4, stone ×4, biolume ×2, amber ×3, moss ×2 + the glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ramp, sdf, type Lit } from '../../core/animkit.ts';
import { QH, QW, chain, drawArm, drawLeg, finish, queenSheet, ribbon, rig, tatters, type Grip, type Pt, type QPose } from '../gen/queen.ts';

const r = CLUBS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('void', 0), c('void', 1), c('void', 2), c('void', 3), c('stone', 0), c('stone', 1), c('stone', 2), c('stone', 3), c('biolume', 0),
  c('biolume', 1), c('amber', 1), c('amber', 2), c('amber', 3), UNIVERSAL.ramps['glint']![0]!, c('moss', 0), c('moss', 2),
];
const O = 1;
const V1 = 2;
const V2 = 3;
const V3 = 4;
const T0 = 5;
const T1 = 6;
const T2 = 7;
const T3 = 8;
const B0 = 9;
const B1 = 10;
const A0 = 11;
const A1 = 12;
const A2 = 13;
const GL = 14;
const M0 = 15;
const M2 = 16;

// ---- Shades.
const cloak = ramp([V3, T0, T1, T2], { cuts: [0.25, 0.5, 0.8], rim: T3 });
const cloakBack = ramp([V2, M0, T0], { cuts: [0.35, 0.72], rim: T1 });
const wrap = ramp([V1, V2, V3], { cuts: [0.35, 0.75] });
const wrapFar = ramp([O, V1], { cuts: [0.6] });
const wax = ramp([A1, A2], { cuts: [0.45] });
const waxFar = ramp([A0, A1], { cuts: [0.5] });

/** A lantern-sickle: a short haft, a dark iron crescent edged in biolume, a tiny amber lantern hanging from the heel. */
function sickle(cv: Canvas, g: Grip, far: boolean, glow: number): void {
  const at = (d: number, s = 0): [number, number] => [g.h[0] + g.d[0] * d + g.n[0] * s, g.h[1] + g.d[1] * d + g.n[1] * s];
  const [h0x, h0y] = at(-2.6);
  const [h1x, h1y] = at(4.2);
  cv.part(sdf.capsule(h0x, h0y, h1x, h1y, 0.8), () => (far ? V2 : T1), { depth: 1 });
  // The crescent: from the haft's top it sweeps forward and hooks round toward the edge side.
  const [ox, oy] = at(6.4, 2.6);
  const [ix, iy] = at(7.6, 4.4);
  const blade = sdf.inter(sdf.sub(sdf.circle(ox, oy, 5.6), sdf.circle(ix, iy, 5.2)), sdf.circle(...at(6, 2), 6.4));
  cv.part(blade, (l: Lit) => {
    const dx = l.x + 0.5 - ix;
    const dy = l.y + 0.5 - iy;
    const inner = Math.hypot(dx, dy) < 6.1;
    if (far) return inner ? M0 : V3;
    return inner ? (l.light > 0.5 ? B0 : M2) : l.light > 0.55 ? T2 : T1;
  }, { depth: 1, contour: far ? 0 : O });
  // The lantern swings under the heel on a 2-px chain (always hanging straight down).
  const [lx, ly] = at(3.6, -1);
  cv.line(lx, ly + 1, lx, ly + 2, far ? V3 : T2);
  const X = Math.round(lx);
  const Y = Math.round(ly) + 3;
  const hot = glow > 0.75;
  cv.stamp(X - 1, Y, far ? 'oxo\nxax\noxo' : hot ? 'oxo\nxwx\nxwx\noxo' : 'oxo\nxax\nxwx\noxo', { o: O, x: far ? A0 : A1, a: far ? A1 : A2, w: A2 });
}

function paint(p: QPose): Canvas {
  const cv = new Canvas(QW, QH);
  const R = rig(p);
  const { toB, inB, inH } = R;
  const lit = p.glow;

  // ---- The cloak's back: from the nape and the far shoulder down past the knees, the hem in long streaming tatters.
  {
    const [ix, iy] = toB(-0.4, -15.2);
    const [ox, oy] = toB(-4.6, -12.6);
    const inner = chain(p, ix, iy, 6, 4.5, { stiff: 0.5, offset: 0.3, droop: 10 });
    const outer = chain(p, ox, oy, 6, 5.2, { stiff: 0.5, offset: 1.1, droop: -46 });
    const a = inner[inner.length - 1]!;
    const b = outer[outer.length - 1]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // Tatters cut back toward the shoulders.
    const mx = (a[0] + b[0]) / 2 - ix;
    const my = (a[1] + b[1]) / 2 - iy;
    const ml = Math.hypot(mx, my) || 1;
    cv.part(ribbon(inner, outer, tatters(a, b, Math.max(4, Math.round(l / 2.2)), 4.2, [-mx / ml, -my / ml], 5)), cloakBack, { depth: 3 });
  }

  // ---- The far leg (wrapped shadow), the far arm and its sickle.
  drawLeg(cv, R.leg.f, R.foot.f, wrapFar, wrapFar, wrapFar, { rt: 2.1, rs: 1.6 });
  drawArm(cv, R.arm.f, cloakBack, wrapFar, waxFar, { ru: 2.1, rf: 1.3 });
  sickle(cv, R.grip.f, true, lit);

  // ---- The near leg, then the cloak's body over both thighs (a ragged skirt that flares with the wind).
  drawLeg(cv, R.leg.n, R.foot.n, wrap, wrap, wrap, { contour: O, rt: 2.1, rs: 1.6 });
  {
    const w = p.wind * 3 + p.flare * 2;
    const hem: [number, number][] = [[5.8, 4.6], [4.4, 9.4], [2.6, 6.2], [0.8, 10.6], [-1.2, 6.6], [-3.2, 10.2 - w], [-5.2 - w, 6 - w * 0.6], [-6 - w * 1.4, 2.6 - w]];
    cv.part(inB(sdf.smooth(1.2, sdf.poly([[-4.6, -14.4], [-0.4, -16], [3.8, -14.6], [5, -8.4], [4.4, -3], ...hem]), sdf.ellipse(0.4, -10.6, 4.2, 4.6))), cloak, { depth: 3, contour: O });
    // A clasp of wax at the throat.
    const [kx, ky] = toB(2.4, -14.4);
    cv.part(sdf.circle(kx, ky, 1.1), wax, { depth: 1 });
  }

  // ---- The hood: deep, its brim pulled forward over a void; the ragged veil over the void's lower half; the candles.
  const hood = sdf.smooth(1.4, sdf.ellipse(-0.4, -0.8, 4.9, 5.0), sdf.poly([[-4.8, 0], [-3, -4.4], [-5.6 - p.wind * 2, -3.4 - p.flare], [-6.2 - p.wind * 3, 2.8]]), sdf.ellipse(2.2, -2.6, 3.0, 2.0, 0.3));
  cv.part(inH(hood), cloak, { depth: 2.4, contour: O });
  cv.part(inH(sdf.ellipse(2.3, 0.6, 2.4, 3.0, -0.15)), () => O, { depth: 1 });
  cv.part(inH(sdf.poly([[0.4, 0.8], [4.6, 0.4], [4.4, 3.6], [3.6, 2.6], [3, 5.4], [2.2, 3], [1.4, 4.8], [0.6, 3]])), (l: Lit) => (l.light > 0.5 ? T0 : V3), { depth: 1 });
  for (const [x, y, h] of [[-2.2, -5.2, 2.4], [0, -5.9, 3.2], [2.2, -5.1, 2.2]] as const) {
    cv.part(inH(sdf.box(x, y - h / 2, 0.85, h / 2 + 0.4, 0, 0.3)), wax, { depth: 1, contour: O });
  }

  // ---- The near arm in front: a tattered sleeve, the wrapped forearm, the wax hand, the near sickle.
  {
    const { a, j } = R.arm.n;
    const sweep = 2 + p.wind * 4;
    const tail: Pt = [j[0] - sweep - 1, j[1] + 4 - p.wind * 2];
    const mid: Pt = [(a[0] + j[0]) / 2 - sweep * 0.5, (a[1] + j[1]) / 2 + 3.4];
    if (!p.bare) sickle(cv, R.grip.n, false, lit);
    drawArm(cv, R.arm.n, cloak, wrap, wax, { contour: O, ru: 2.2, rf: 1.35 });
    cv.part(sdf.poly([[a[0] - 1, a[1]], [j[0] + 0.6, j[1] - 0.6], [j[0] - 0.4, j[1] + 2.6], tail, [tail[0] + 1.4, tail[1] - 2.2], mid]), cloak, { depth: 1.6, contour: O });
  }

  finish(cv, R, { O, smear: [B1, B0, M2], glint: GL, glintRim: B1, smoke: [V3, T0], tip: [11, 11] });

  // ---- Light: the eyes (two flames floating in the void), the candle flames.
  if (p.fade < 0.6) {
    const flame = (hx: number, hy: number, tall: number): void => {
      const [x, y] = R.toH(hx, hy);
      const X = Math.floor(x);
      const Y = Math.floor(y);
      cv.set(X, Y, B1);
      for (let k = 1; k <= tall; k++) if (cv.get(X, Y - k) === 0 || cv.get(X, Y - k) === O || cv.get(X, Y - k) === V3) cv.set(X, Y - k, k === tall ? B0 : B1);
    };
    if (!p.shut) {
      flame(3.0, -0.3, lit > 0.8 ? 2 : 1);
      flame(1.4, -0.2, lit > 0.8 ? 2 : 1);
    }
    if (lit > 0.05) for (const [x, y, h] of [[-2.2, -5.2, 2.4], [0, -5.9, 3.2], [2.2, -5.1, 2.2]] as const) flame(x, y - h - 1.2, lit > 0.8 ? 3 : lit > 0.35 ? 2 : 1);
  }
  return cv;
}

const sheet: GridSheet = queenSheet({ id: 'court-queen-lanterns', palette, paint });

export default sheet;
