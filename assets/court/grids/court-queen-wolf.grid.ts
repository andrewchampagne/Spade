/**
 * The Wolf Queen (Q♥), a humanoid wolf huntress: teal fur, a snow-white mane that pours from her head down her back,
 * tall wolf ears, a long muzzle, ember eyes and ember markings (stripes on her limbs), a bone crown on her brow, a
 * leather harness and a skirt of leather strips, digitigrade legs (knee, hock, paw), a great bushy tail with a snow
 * tip, and twin claw-blades: curved iron blades strapped along her forearms, their edges ember-hot.
 * Drawn on the Queens' rig (`../gen/queen.ts`): 96×72 frames, facing right, the soles on the bottom row.
 * 14 colours: `HEARTS` violet ×2, teal ×4, snow ×2, ember ×2, rock ×3 + the glint.
 */
import { HEARTS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ramp, sdf, type Lit, type Sdf } from '../../core/animkit.ts';
import { GROUND, QH, QW, chain, drawArm, finish, queenSheet, rig, type Foot, type Grip, type Limb, type QPose, type Shade } from '../gen/queen.ts';

const r = HEARTS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('violet', 0), c('violet', 1), c('teal', 0), c('teal', 1), c('teal', 2), c('teal', 3), c('snow', 0), c('snow', 1), c('ember', 0),
  c('ember', 1), c('rock', 1), c('rock', 2), c('rock', 3), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const P1 = 2;
const T0 = 3;
const T1 = 4;
const T2 = 5;
const T3 = 6;
const S0 = 7;
const S1 = 8;
const E0 = 9;
const E1 = 10;
const R1 = 11;
const R2 = 12;
const R3 = 13;
const GL = 14;

// ---- Shades.
const fur = ramp([T0, T1, T2], { cuts: [0.3, 0.7], rim: T3 });
const furFar = ramp([P1, T0], { cuts: [0.5] });
const mane = (l: Lit): number => (l.rim > 0.55 && l.d > -1.1 ? T3 : l.light > 0.45 ? S1 : S0);
const leather = ramp([R1, R2, R3], { cuts: [0.35, 0.75] });
const bone = ramp([R3, S0, S1], { cuts: [0.3, 0.65] });

/** A digitigrade leg: thigh to the (rig's) knee, the shin back down to a raised hock, the long foot to the paw. */
function wolfLeg(cv: Canvas, l: Limb, ft: Foot, shade: Shade, paw: Shade, contour: number): void {
  const hk: [number, number] = [ft.ankle[0] - 2.6, ft.ankle[1] - 3.6];
  const ax = ft.ankle[0] + 0.6;
  const ay = ft.ankle[1] + 0.6;
  cv.part(sdf.smooth(1, sdf.capsule(l.a[0], l.a[1], l.j[0], l.j[1], 2.9, 2.1), sdf.capsule(l.j[0], l.j[1], hk[0], hk[1], 2.0, 1.4), sdf.capsule(hk[0], hk[1], ax, ay, 1.4, 1.2)), shade, { depth: 2, contour });
  const sole = ft.planted ? sdf.box(ft.toe[0] - 0.8, GROUND - 1.2, 2.4, 1.2, 0, 0.6) : null;
  const toe = sdf.capsule(ax, ay, ft.toe[0], ft.toe[1], 1.6, 1.4);
  cv.part(sole ? sdf.smooth(0.8, toe, sole) : toe, paw, { depth: 1.2, contour });
}

/** A claw-blade strapped to the forearm: a leather cuff, two curved iron blades sweeping past the fist. */
function claw(cv: Canvas, g: Grip, fore: Limb, far: boolean): void {
  const at = (d: number, s = 0): [number, number] => [g.h[0] + g.d[0] * d + g.n[0] * s, g.h[1] + g.d[1] * d + g.n[1] * s];
  const bend = (t: number): number => -2.6 * t * t;
  for (const [off, len, w] of [[0, 10.5, 1.5], [1.6, 7, 1.0]] as const) {
    const spine: [number, number][] = [];
    const edge: [number, number][] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const d = -2 + (len + 2) * t;
      const ww = w * (1 - 0.85 * t);
      spine.push(at(d, off + bend(t) - ww * 0.5));
      edge.push(at(d, off + bend(t) + ww * 0.5));
    }
    cv.part(sdf.poly([...spine, at(len + 1.2, off + bend(1) - 0.8), ...edge.reverse()]), (l: Lit) => {
      const px = l.x + 0.5 - g.h[0];
      const py = l.y + 0.5 - g.h[1];
      const d = px * g.d[0] + py * g.d[1];
      const s = px * g.n[0] + py * g.n[1] - off - bend(Math.max(0, Math.min(1, (d + 2) / (len + 2))));
      if (far) return s > 0.2 ? E0 : R2;
      return s > 0.25 ? E1 : l.light > 0.5 ? R3 : R2;
    }, { depth: 1, contour: far ? 0 : O });
  }
  const mx = fore.j[0] * 0.4 + fore.e[0] * 0.6;
  const my = fore.j[1] * 0.4 + fore.e[1] * 0.6;
  cv.part(sdf.capsule(mx, my, fore.e[0], fore.e[1], 1.7), far ? ramp([O, R1], { cuts: [0.5] }) : leather, { depth: 1, contour: far ? 0 : O });
}

/** Ember stripes across a limb (two short marks, perpendicular to it) where fur shows. */
function stripes(cv: Canvas, a: readonly number[], b: readonly number[], col: number): void {
  for (const t of [0.42, 0.62]) {
    const x = a[0]! + (b[0]! - a[0]!) * t;
    const y = a[1]! + (b[1]! - a[1]!) * t;
    const l = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) || 1;
    const nx = -(b[1]! - a[1]!) / l;
    const ny = (b[0]! - a[0]!) / l;
    for (const k of [-0.6, 0.4]) {
      const X = Math.floor(x + nx * k);
      const Y = Math.floor(y + ny * k);
      if ([T0, T1, T2].includes(cv.get(X, Y))) cv.set(X, Y, col);
    }
  }
}

function paint(p: QPose): Canvas {
  const cv = new Canvas(QW, QH);
  const R = rig(p);
  const { toB, toH, inB, inH } = R;
  const hot = p.glow > 0.8;

  // ---- The tail: from the base of the spine, raised and bushy, streaming behind; the tip snow-white.
  {
    const [ax, ay] = toB(-3.4, -1);
    const pts = chain(p, ax, ay, 6, 3.3, { stiff: 0.1, droop: -55, ripple: 1.4, offset: 0.2 });
    const beads: Sdf[] = [];
    const tip: Sdf[] = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, y0] = pts[i]!;
      const [x1, y1] = pts[i + 1]!;
      const w = [1.5, 2.3, 2.9, 3.0, 2.6, 1.9][i]!;
      const e = sdf.ellipse((x0 + x1) / 2, (y0 + y1) / 2, 2.6, w, Math.atan2(y1 - y0, x1 - x0));
      (i >= 4 ? tip : beads).push(e);
    }
    cv.part(sdf.smooth(1, ...beads), fur, { depth: 2.4 });
    cv.part(sdf.smooth(1, ...tip), mane, { depth: 2, contour: T0 });
  }
  // ---- The mane's fall down her back (behind the body), streaming with the wind.
  const maneFall = (): void => {
    const [ax, ay] = toH(-3.2, 1.4);
    const pts = chain(p, ax, ay, 4, 3.0, { stiff: 0.2, droop: -24, ripple: 1.2, offset: 1 });
    const blobs: Sdf[] = pts.slice(1).map((q, i) => sdf.capsule(pts[i]![0], pts[i]![1], q[0], q[1], 2.4 - i * 0.4, 1.9 - i * 0.4));
    const [ex, ey] = pts[pts.length - 1]!;
    const [qx, qy] = pts[pts.length - 2]!;
    blobs.push(sdf.poly([[ex - 1, ey - 0.8], [ex + (ex - qx) * 0.9, ey + (ey - qy) * 0.9], [ex + 1, ey + 0.8]]));
    cv.part(sdf.smooth(1, ...blobs), mane, { depth: 2.2 });
  };
  maneFall();

  // ---- The far leg and arm (a shade darker), the far claw.
  wolfLeg(cv, R.leg.f, R.foot.f, furFar, ramp([O, P1], { cuts: [0.5] }), 0);
  drawArm(cv, R.arm.f, furFar, furFar, ramp([O, P1], { cuts: [0.5] }), { ru: 1.8, rf: 1.5, rh: 1.7 });
  claw(cv, R.grip.f, R.arm.f, true);

  // ---- The skirt of leather strips, the near leg, the torso (a snow-furred chest, the harness).
  const w = p.wind * 2.4;
  cv.part(inB(sdf.poly([[-4, -4.6], [3.6, -4.6], [5, 4.4], [3.6, 2.6], [2.4, 6.4], [0.8, 3], [-0.8, 6.8], [-2.4, 3.2], [-4.2 - w, 6.2 - w * 0.5], [-5 - w, 2.2]])), leather, { depth: 2, contour: O });
  wolfLeg(cv, R.leg.n, R.foot.n, fur, ramp([T0, T1], { cuts: [0.5] }), O);
  cv.part(inB(sdf.smooth(1.5, sdf.ellipse(0.2, -10.4, 3.6, 4.3), sdf.ellipse(0.1, -5.6, 2.8, 2.2))), fur, { depth: 2.6, contour: O });
  cv.part(inB(sdf.smooth(1, sdf.ellipse(2.4, -11, 2.0, 3.0, 0.15), sdf.poly([[1.2, -8.6], [3.8, -8.4], [2.2, -6.2]]))), mane, { depth: 1.4 });
  cv.part(inB(sdf.union(sdf.capsule(-2.8, -13, 3.4, -6.2, 0.6), sdf.box(0, -4.8, 3.2, 0.7, 0, 0.3))), leather, { depth: 1 });

  // ---- The mane's ruff round the neck and shoulders, the head: ears, skull, muzzle, the bone crown.
  cv.part(inB(sdf.smooth(1.6, sdf.ellipse(-0.4, -14.8, 4.0, 2.8, -0.2), ...[-3.2, -0.8, 1.4].map((x) => sdf.poly([[x - 1.2, -13.4], [x + 1.2, -13.4], [x - 0.5, -10.6 + Math.abs(x) * 0.3]])))), mane, { depth: 2.2, contour: S0 });
  cv.part(inH(sdf.poly([[-3.2, -1.8], [-3.6, -8.2], [-0.8, -2.8]])), furFar, { depth: 1.4 });
  const head: Sdf = sdf.smooth(1.2, sdf.ellipse(-0.4, -0.6, 3.6, 3.4), sdf.capsule(1.6, 0.5, 6.0, 1.5, 1.9, 1.15), sdf.capsule(1.4, 2.0, 4.8, 2.7, 1.3, 0.8));
  cv.part(inH(head), fur, { depth: 2, contour: O });
  cv.part(inH(sdf.poly([[-1.4, -2.2], [-0.6, -8.8], [1.8, -2.6]])), fur, { depth: 1.4, contour: O });
  cv.part(inH(sdf.poly([[-0.8, -3.4], [-0.5, -6.6], [0.6, -3.4]])), () => P1, { depth: 1, onPaint: true });
  // Snow on the cheek and jaw.
  cv.part(inH(sdf.ellipse(-0.6, 1.6, 2.4, 1.6, 0.3)), mane, { depth: 1 });
  // The bone crown: a band across the brow, three tines.
  cv.part(inH(sdf.union(sdf.capsule(-3.0, -2.6, 2.6, -2.4, 0.65), ...[[-2.4, -5.2], [1.0, -5.6], [2.6, -4.2]].map(([x, y]) => sdf.poly([[x! - 0.9, -2.6], [x!, y!], [x! + 0.8, -2.6]])))), bone, { depth: 1, contour: O });

  // ---- The near arm in front: fur, the claw-blade along the forearm.
  drawArm(cv, R.arm.n, fur, fur, ramp([T1, T2], { cuts: [0.5] }), { contour: O, ru: 1.8, rf: 1.55, rh: 1.7 });
  if (!p.bare) claw(cv, R.grip.n, R.arm.n, false);

  finish(cv, R, { O, smear: [S1, E1, E0], glint: GL, glintRim: E1, smoke: [P1, R1], tip: [10.5, 10.5] });

  // ---- Details: ember stripes on the limbs, the nose, the ember eye, the crown's jewel.
  if (p.fade < 0.6) {
    const mark = hot ? E1 : E0;
    stripes(cv, R.leg.n.a, R.leg.n.j, mark);
    stripes(cv, R.arm.n.a, R.arm.n.j, mark);
    stripes(cv, R.leg.f.a, R.leg.f.j, E0);
    const dot = (hx: number, hy: number, col: number, ok: (v: number) => boolean = (v) => v !== 0): void => {
      const [x, y] = toH(hx, hy);
      if (ok(cv.get(Math.floor(x), Math.floor(y)))) cv.set(Math.floor(x), Math.floor(y), col);
    };
    dot(6.6, 1.0, O);
    if (p.shut) dot(1.8, -0.8, O);
    else {
      dot(1.9, -0.9, hot ? GL : E1);
      dot(1.0, -0.8, E0);
      if (hot) dot(2.7, -1.2, E1, (v) => v === 0 || v === O);
    }
    dot(4.2, 2.6, O, (v) => v === T1 || v === T2 || v === S0 || v === S1);
    dot(1.0, -3.0, hot ? E1 : E0, (v) => v !== 0);
  }
  return cv;
}

const sheet: GridSheet = queenSheet({ id: 'court-queen-wolf', palette, paint });

export default sheet;
