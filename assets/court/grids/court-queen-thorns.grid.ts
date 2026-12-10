/**
 * The Queen of Thorns (Q♦), a human girl and a blur of rose-gold: one long red braid that whips behind her, a circlet of
 * thorns with a rose at the brow, a short crimson cape, light armour (a steel breastplate and greaves, rose-gold
 * pauldron and belt) over a crimson tunic, and twin rose-gold daggers. Drawn on the Queens' rig (`../gen/queen.ts`):
 * 96×72 frames, facing right, the soles on the bottom row, the body's centre on column 48.
 * 16 colours: `DIAMONDS` shadow ×3, foliage ×4, bark (rose-gold shade), roseGold ×3, steel ×4 + the glint.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ramp, sdf, type Lit, type Sdf } from '../../core/animkit.ts';
import { QH, QW, chain, drawArm, drawLeg, finish, queenSheet, ribbon, rig, type Grip, type Pt, type QPose } from '../gen/queen.ts';

const r = DIAMONDS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('shadow', 0), c('shadow', 1), c('shadow', 2), c('foliage', 0), c('foliage', 1), c('foliage', 2), c('foliage', 3), c('bark', 2),
  c('roseGold', 0), c('roseGold', 1), c('steel', 1), c('steel', 2), c('steel', 3), c('steel', 4), UNIVERSAL.ramps['glint']![0]!, c('roseGold', 2),
];
const O = 1;
const S1 = 2;
const S2 = 3;
const F0 = 4;
const F1 = 5;
const F2 = 6;
const F3 = 7;
const K0 = 8;
const K1 = 9;
const K2 = 10;
const M0 = 11;
const M1 = 12;
const M2 = 13;
const M3 = 14;
const GL = 15;
const PK = 16;

// ---- Shades.
const skin = ramp([K1, K2], { cuts: [0.42] });
const skinFar = ramp([K0, K1], { cuts: [0.5] });
const hair = (l: Lit): number => (l.rim > 0.6 && l.d > -1.1 ? F3 : l.light > 0.5 ? F2 : F1);
const cape = ramp([S1, S2, F0], { cuts: [0.3, 0.7], rim: F1 });
const skirt = ramp([F0, F1, F2], { cuts: [0.3, 0.68], rim: F3 });
const steel = ramp([M0, M1, M2], { cuts: [0.3, 0.66], rim: M3 });
const steelFar = ramp([S2, M0, M1], { cuts: [0.35, 0.75] });
const rose = ramp([K0, K1, K2], { cuts: [0.3, 0.7] });
const legging = ramp([S1, S2, F0], { cuts: [0.3, 0.7] });
const leggingFar = ramp([O, S1, S2], { cuts: [0.3, 0.7] });
const boot = ramp([S1, S2], { cuts: [0.5] });
const sleeve = ramp([F0, F1, F2], { cuts: [0.35, 0.72] });
const sleeveFar = ramp([S2, F0], { cuts: [0.5] });

/** A dagger in a grip: pommel, rose-gold guard, a tapering blade with a bright edge. */
function dagger(cv: Canvas, g: Grip, far: boolean, len = 11): void {
  const at = (d: number, s = 0): [number, number] => [g.h[0] + g.d[0] * d + g.n[0] * s, g.h[1] + g.d[1] * d + g.n[1] * s];
  const [px, py] = at(-2.2);
  cv.part(sdf.circle(px, py, 0.9), () => (far ? S2 : K0), { depth: 1 });
  const [a0x, a0y] = at(1.4, -1.8);
  const [a1x, a1y] = at(1.4, 1.8);
  cv.part(sdf.capsule(a0x, a0y, a1x, a1y, 0.7), far ? skinFar : rose, { depth: 1 });
  const [bx, by] = at(2);
  const [tx, ty] = at(len);
  cv.part(sdf.capsule(bx, by, tx, ty, 1.35, 0.2), (l: Lit) => {
    const s = (l.x + 0.5 - g.h[0]) * g.n[0] + (l.y + 0.5 - g.h[1]) * g.n[1];
    if (far) return s > 0.3 ? K2 : K1;
    return s > 0.35 ? M3 : s > -0.45 ? K2 : K1;
  }, { depth: 1, contour: far ? 0 : O });
}

function paint(p: QPose): Canvas {
  const cv = new Canvas(QW, QH);
  const R = rig(p);
  const { toB, toH, inB, inH } = R;

  // ---- The braid: from the back of the head, beads of hair down the back (streaming with the wind), a rose-gold tie,
  // a flared tuft.
  {
    const [ax, ay] = toH(-3.6, 1.2);
    const pts = chain(p, ax, ay, 8, 2.8, { stiff: 0.1, ripple: 1.3, offset: 0.6, droop: -34 });
    const beads: Sdf[] = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, y0] = pts[i]!;
      const [x1, y1] = pts[i + 1]!;
      const w = 1.95 - i * 0.1;
      beads.push(sdf.ellipse((x0 + x1) / 2, (y0 + y1) / 2, 1.85, w, Math.atan2(y1 - y0, x1 - x0)));
    }
    cv.part(sdf.union(...beads), hair, { depth: 1.4, contour: O });
    const [ex, ey] = pts[pts.length - 1]!;
    const [qx, qy] = pts[pts.length - 2]!;
    const dx = ex - qx;
    const dy = ey - qy;
    const l = Math.hypot(dx, dy) || 1;
    const ux = dx / l;
    const uy = dy / l;
    cv.part(sdf.poly([[ex - uy * 1.1, ey + ux * 1.1], [ex + ux * 4.2 - uy * 2.4, ey + uy * 4.2 + ux * 2.4], [ex + ux * 3.2, ey + uy * 3.2], [ex + ux * 4.2 + uy * 2.4, ey + uy * 4.2 - ux * 2.4], [ex + uy * 1.1, ey - ux * 1.1]]), hair, { depth: 1, contour: O });
    cv.part(sdf.circle(ex, ey, 1.25), () => K1, { depth: 1 });
  }

  // ---- The cape: from the nape and the far shoulder, a short crimson fall to mid-thigh, its hem cut in a shallow V.
  {
    const [ix, iy] = toB(0.2, -14.8);
    const [ox, oy] = toB(-3.8, -12.6);
    const inner = chain(p, ix, iy, 6, 3.2, { stiff: 0.45, offset: 0.2, droop: -8 });
    const outer = chain(p, ox, oy, 6, 4.3, { stiff: 0.45, offset: 0.9, droop: -22 });
    const a = inner[inner.length - 1]!;
    const b = outer[outer.length - 1]!;
    const mid: Pt = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.12, (a[1] + b[1]) / 2 + 1.8];
    cv.part(ribbon(inner, outer, [mid]), cape, { depth: 3 });
    // The clasp at the throat.
    const [kx, ky] = toB(1.6, -14.2);
    cv.part(sdf.circle(kx, ky, 1.1), rose, { depth: 1 });
  }

  // ---- The far leg and arm (a shade darker), the far dagger.
  drawLeg(cv, R.leg.f, R.foot.f, leggingFar, steelFar, ramp([O, S1], { cuts: [0.5] }), { rt: 2.2 });
  drawArm(cv, R.arm.f, sleeveFar, steelFar, skinFar);
  dagger(cv, R.grip.f, true);

  // ---- The tunic's short skirt (flares back with the wind), the near leg (a rose-gold knee cop), the torso.
  cv.part(inB(sdf.poly([[-3.4, -5.4], [3, -5.4], [5.6, 3.4], [3.4, 4.6], [1, 3.6], [-1.4, 5], [-4.4 - p.wind * 2, 4], [-5.6 - p.wind * 2.5, 2.4]])), skirt, { depth: 2.2, contour: O });
  cv.part(inB(sdf.box(0.1, -4.6, 3.6, 0.8, 0, 0.3)), rose, { depth: 1 });
  drawLeg(cv, R.leg.n, R.foot.n, legging, steel, boot, { contour: O, rt: 2.2 });
  {
    const k = R.leg.n.j;
    cv.part(sdf.circle(k[0] + 0.6, k[1], 1.6), rose, { depth: 1, contour: O });
  }
  // The breastplate: ribcage and bust in steel, a rose-gold belt at the waist.
  cv.part(inB(sdf.smooth(1.4, sdf.ellipse(0.4, -10.4, 3.3, 4.1), sdf.ellipse(2.5, -10, 1.8, 1.7), sdf.ellipse(0.2, -6.4, 2.6, 1.6))), steel, { depth: 2.4, contour: O });
  cv.part(inB(sdf.box(0.3, -5.2, 3.2, 0.9, 0, 0.4)), rose, { depth: 1 });
  // Neck and head: the face, the hair (a cap with a fringe over the brow), the thorn circlet.
  {
    const [n0x, n0y] = toB(0.9, -14.4);
    const [n1x, n1y] = toH(-0.4, 3.4);
    cv.part(sdf.capsule(n0x, n0y, n1x, n1y, 1.25), () => K1, { depth: 1 });
  }
  const face: Sdf = sdf.smooth(1, sdf.ellipse(-0.3, -0.6, 3.7, 3.9), sdf.capsule(0.6, 1.2, 2.3, 2.6, 1.4), sdf.circle(3.6, 0.1, 0.8));
  cv.part(inH(face), skin, { depth: 1.6, contour: O });
  // The hair: a cap swept back from a side parting, full at the back of the head down to the nape, a fringe over the
  // brow and a loose lock in front of the ear to the jaw.
  const cap: Sdf = sdf.sub(sdf.ellipse(-0.7, -1.3, 4.4, 4.4), sdf.poly([[1, -1.8], [5, -2.4], [5, 6], [1, 6]]));
  const back = sdf.ellipse(-2.4, 1.6, 2.5, 3.3, -0.2);
  const fringe = sdf.ellipse(1.7, -3.1, 2.3, 1.0, 0.45);
  const lock = sdf.capsule(0.7, -1.6, 0.3, 3.4, 0.9, 0.6);
  cv.part(inH(sdf.smooth(0.8, cap, back, fringe, lock)), hair, { depth: 1.8 });
  // The circlet: a dark band over the hair, thorn spikes rising from it, a pink rose at the brow.
  cv.part(inH(sdf.inter(sdf.sub(sdf.ellipse(-0.5, -1, 4.6, 4.7), sdf.ellipse(-0.5, -0.6, 4.6, 4.7)), sdf.box(0, -3.5, 5, 2.2))), () => K0, { depth: 1 });
  for (const [x, y, ang] of [[-3.4, -4.5, 2.5], [-1.2, -5.4, 1.9], [1.1, -5.1, 1.2]] as const) {
    const ux = Math.cos(ang);
    const uy = -Math.sin(ang);
    cv.part(inH(sdf.poly([[x - 0.9 * uy - 0.4 * ux, y + 0.9 * ux - 0.4 * uy], [x + ux * 2.2, y + uy * 2.2], [x + 0.9 * uy - 0.4 * ux, y - 0.9 * ux - 0.4 * uy]])), () => K0, { depth: 1 });
  }
  cv.part(inH(sdf.circle(2.6, -3.7, 1.15)), () => PK, { depth: 1 });

  // ---- The near arm in front: the rose-gold pauldron, a crimson sleeve, a steel vambrace, the hand; the near dagger.
  if (!p.bare) dagger(cv, R.grip.n, false);
  drawArm(cv, R.arm.n, sleeve, steel, skin, { contour: O });
  {
    const [sx, sy] = R.arm.n.a;
    cv.part(sdf.ellipse(sx + 0.2, sy - 0.2, 2.5, 2.0, (p.lean * Math.PI) / 180), rose, { depth: 1.4, contour: O });
  }

  finish(cv, R, { O, smear: [M3, K2, K1], glint: GL, glintRim: M3, smoke: [S2, F0], tip: [11, 11] });

  // ---- Details: the eye (shut: a lash line), the mouth, the rose's heart.
  if (p.fade < 0.5) {
    const onSkin = (x: number, y: number): boolean => cv.get(x, y) === K1 || cv.get(x, y) === K2;
    const dot = (hx: number, hy: number, col: number): void => {
      const [x, y] = toH(hx, hy);
      if (onSkin(Math.floor(x), Math.floor(y))) cv.set(Math.floor(x), Math.floor(y), col);
    };
    // A tall eye (a girl's, big and dark), a lash flick, a blush on the cheek.
    if (p.shut) dot(2, 0.3, K0);
    else {
      dot(2.1, -0.8, O);
      dot(2.1, 0.2, O);
      dot(2.9, -1.5, K0);
    }
    dot(2.9, 1.3, PK);
    const [rx, ry] = toH(2.6, -3.7);
    if (cv.get(Math.floor(rx), Math.floor(ry)) === PK) cv.set(Math.floor(rx), Math.floor(ry), F2);
  }
  return cv;
}

const sheet: GridSheet = queenSheet({ id: 'court-queen-thorns', palette, paint });

export default sheet;
