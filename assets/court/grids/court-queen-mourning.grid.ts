/**
 * The Queen of Mourning (Q♠), a human woman in black: a fitted mourning gown with a high collar and a long skirt slit
 * to the knee (it trails behind her when she runs), a long black lace veil streaming from a small jet tiara, pale skin,
 * silver-white hair (a fringe and one long lock over her shoulder), violet eyes and accents, a crimson rose at her
 * throat, and ONE long curved single-edged black blade, its edge violet; she takes it in both hands for the big cuts.
 * Drawn on the Queens' rig (`../gen/queen.ts`): 96×72 frames, facing right, the soles on the bottom row.
 * 16 colours: `SPADES` ink ×4, shadow ×3, cloud ×4, violet ×2, crimson, pearl (ivory skin) + the glint.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ramp, sdf, type Lit, type Sdf } from '../../core/animkit.ts';
import { GROUND, QH, QW, chain, drawArm, drawLeg, finish, queenSheet, ribbon, rig, swapArms, tatters, type Grip, type Pt, type QPose } from '../gen/queen.ts';

const r = SPADES.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('ink', 0), c('ink', 1), c('ink', 2), c('ink', 3), c('shadow', 0), c('shadow', 1), c('shadow', 2), c('cloud', 1), c('cloud', 2),
  c('cloud', 3), c('cloud', 4), c('violet', 0), c('violet', 1), c('crimson', 0), UNIVERSAL.ramps['glint']![0]!, c('pearl', 2),
];
const O = 1;
const N1 = 2;
const N2 = 3;
const N3 = 4;
const S0 = 5;
const S1 = 6;
const S2 = 7;
const C1 = 8;
const C2 = 9;
const C3 = 10;
const WH = 11;
const V0 = 12;
const V1 = 13;
const RD = 14;
const GL = 15;
const SK = 16;

// ---- Shades.
const skin = ramp([C1, SK], { cuts: [0.4] });
const skinFar = ramp([S2, C1], { cuts: [0.5] });
const hair = (l: Lit): number => (l.rim > 0.55 && l.d > -1.1 ? WH : l.light > 0.6 ? C3 : l.light > 0.3 ? C2 : S2);
const gown = ramp([N1, N2, N3], { cuts: [0.32, 0.72], rim: S1 });
const gownFar = ramp([O, N1], { cuts: [0.55] });
const skirt = ramp([O, N1, N2], { cuts: [0.25, 0.66], rim: S0 });
const veil = ramp([N2, N3], { cuts: [0.6], rim: S1 });
const stocking = ramp([N1, N2], { cuts: [0.55] });
const boot = ramp([O, N1], { cuts: [0.6] });
const sleeve = ramp([N1, N2, N3], { cuts: [0.35, 0.75] });

/** The long blade: a wrapped hilt, a violet guard, a black blade curving to its point, its edge a violet line. */
const LEN = 25;
function longBlade(cv: Canvas, g: Grip): void {
  const at = (d: number, s = 0): [number, number] => [g.h[0] + g.d[0] * d + g.n[0] * s, g.h[1] + g.d[1] * d + g.n[1] * s];
  const [h0x, h0y] = at(-5.6);
  const [h1x, h1y] = at(0.4);
  cv.part(sdf.capsule(h0x, h0y, h1x, h1y, 0.95), (l: Lit) => ((Math.round(l.x + l.y) & 1) === 0 ? N3 : N1), { depth: 1 });
  const bend = (t: number): number => -2.4 * t * t;
  const spine: [number, number][] = [];
  const edge: [number, number][] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const d = 1.4 + (LEN - 1.4) * t;
    const w = 1.85 * (1 - 0.8 * t);
    spine.push(at(d, bend(t) - w * 0.5));
    edge.push(at(d, bend(t) + w * 0.5));
  }
  const tip = at(LEN + 1.4, bend(1) - 0.9);
  cv.part(sdf.poly([...spine, tip, ...edge.reverse()]), (l: Lit) => {
    const px = l.x + 0.5 - g.h[0];
    const py = l.y + 0.5 - g.h[1];
    const d = px * g.d[0] + py * g.d[1];
    const s = px * g.n[0] + py * g.n[1] - bend(Math.max(0, Math.min(1, (d - 1.4) / (LEN - 1.4))));
    if (s > 0.25) return d > LEN - 4 ? WH : V1;
    return l.light > 0.62 ? N3 : N2;
  }, { depth: 1, contour: O });
  const [gx, gy] = at(1);
  cv.part(sdf.ellipse(gx, gy, 0.9, 2.0, Math.atan2(g.d[1], g.d[0])), () => V0, { depth: 1 });
}

function paint(p: QPose): Canvas {
  const cv = new Canvas(QW, QH);
  const R = rig(p);
  const { toB, toH, inB, inH } = R;

  // ---- The veil: from the crown and the nape, a long fall of black lace that streams behind her, its hem scalloped.
  {
    const [ax, ay] = toH(-0.8, -4.6);
    const [bx, by] = toH(-3.9, 1.4);
    const top = chain(p, ax, ay, 7, 4.3, { stiff: 0.15, droop: -26, offset: 0.1, ripple: 1.2 });
    const bot = chain(p, bx, by, 7, 4.1, { stiff: 0.25, droop: -6, offset: 0.7, ripple: 1.2 });
    const e0 = top[top.length - 1]!;
    const e1 = bot[bot.length - 1]!;
    // A scalloped hem: its points cut back toward the head.
    const mx = (e0[0] + e1[0]) / 2 - ax;
    const my = (e0[1] + e1[1]) / 2 - ay;
    const ml = Math.hypot(mx, my) || 1;
    cv.part(ribbon(top, bot, tatters(e0, e1, 5, 1.6, [-mx / ml, -my / ml], 3)), veil, { depth: 2.2 });
  }

  // ---- The far leg, the far arm (a pale hand, no blade of its own unless she grips the hilt with it).
  drawLeg(cv, R.leg.f, R.foot.f, ramp([O, N1], { cuts: [0.6] }), ramp([O, N1], { cuts: [0.6] }), boot, { rt: 2.1, rs: 1.7 });
  drawArm(cv, R.arm.f, gownFar, gownFar, skinFar, { ru: 1.5, rf: 1.25 });

  // ---- The skirt: from the waist, its front over the near thigh to the knee (the slit), the back flowing to the hem
  // at the ankles and trailing behind with the wind.
  {
    const wf = toB(3, -4.4);
    const wb = toB(-3.6, -4.2);
    const kn = R.leg.n.j;
    const back = chain(p, ...toB(-4.4, -0.6), 5, 5.3, { stiff: 0.55, droop: -12, offset: 0.4 });
    const end = back[back.length - 1]!;
    const slit: Pt = [kn[0] + 1.8, kn[1] + 2.2];
    const lowY = Math.min(GROUND - 1, Math.max(slit[1], end[1]) + 3);
    const hem: Pt[] = [[slit[0] - 1.5, slit[1] + (lowY - slit[1]) * 0.6], [(slit[0] + end[0]) / 2, lowY], [end[0] + 1.5, (end[1] + lowY) / 2]];
    const shape = sdf.poly([wf, slit, ...hem, ...[...back].reverse(), wb] as [number, number][]);
    cv.part(sdf.above(shape, GROUND - 0.6), skirt, { depth: 2.6 });
  }
  drawLeg(cv, R.leg.n, R.foot.n, stocking, stocking, boot, { contour: O, rt: 2.1, rs: 1.7 });

  // ---- The bodice (a narrow waist, a violet sash), the high collar, the neck and head.
  cv.part(inB(sdf.smooth(1.4, sdf.ellipse(0.4, -10.4, 3.3, 4.1), sdf.ellipse(2.4, -10, 1.8, 1.7), sdf.ellipse(0.2, -5.6, 2.5, 2.2), sdf.ellipse(-0.2, -1.6, 3.6, 2.2))), gown, { depth: 2.6, contour: O });
  cv.part(inB(sdf.box(0.2, -5.2, 3, 0.75, 0, 0.3)), (l: Lit) => (l.light > 0.5 ? V1 : V0), { depth: 1 });
  {
    const [n0x, n0y] = toB(0.9, -14.2);
    const [n1x, n1y] = toH(-0.4, 3.4);
    cv.part(sdf.capsule(n0x, n0y, n1x, n1y, 1.2), () => C1, { depth: 1 });
    const [c0x, c0y] = toB(0.6, -14.2);
    const [c1x, c1y] = toB(1.2, -16.4);
    cv.part(sdf.capsule(c0x, c0y, c1x, c1y, 1.9, 1.5), gown, { depth: 1, contour: O });
  }
  const face: Sdf = sdf.smooth(1, sdf.ellipse(-0.3, -0.6, 3.7, 3.9), sdf.capsule(0.6, 1.2, 2.3, 2.6, 1.4), sdf.circle(3.6, 0.1, 0.8));
  cv.part(inH(face), skin, { depth: 1.6, contour: O });
  // Silver hair: swept to the side under the veil, a fringe at the brow, a long lock falling before the ear.
  const hairCap: Sdf = sdf.sub(sdf.ellipse(-0.5, -1.4, 4.3, 4.3), sdf.poly([[1, -1.9], [5, -2.6], [5, 6], [1, 6]]));
  cv.part(inH(sdf.smooth(0.8, hairCap, sdf.ellipse(1.7, -3.1, 2.4, 1.05, 0.42), sdf.capsule(0.6, -1.5, 0.2, 3.6, 0.95, 0.7))), hair, { depth: 1.8 });
  // The veil's hood over the crown and the back of the head; the jet tiara with its violet stone.
  // The veil falls from the back of the crown (the hair shows on top); a silver tiara with a violet stone.
  cv.part(inH(sdf.sub(sdf.ellipse(-2.3, -0.9, 3.5, 4.6), sdf.poly([[-1.3, -8], [6, -8], [6, 6], [-0.6, 6]]))), veil, { depth: 1.6, contour: O });
  cv.part(inH(sdf.union(sdf.capsule(-1.4, -4.7, 1.9, -4.3, 0.7), ...[[-0.8, -6.2], [0.6, -7.1], [1.9, -5.9]].map(([x, y]) => sdf.poly([[x! - 0.8, -4.5], [x!, y!], [x! + 0.8, -4.5]])))), (l: Lit) => (l.light > 0.5 ? C3 : C1), { depth: 1, contour: O });

  // ---- The long lock over the shoulder (in front), the near arm and the blade.
  {
    const [lx, ly] = toH(0.4, 2.6);
    const lock = chain(p, lx, ly, 4, 3.0, { stiff: 0.2, droop: 16, ripple: 0.6 });
    cv.part(sdf.union(...lock.slice(1).map((q, i) => sdf.capsule(lock[i]![0], lock[i]![1], q[0], q[1], 1.35 - i * 0.2, 1.15 - i * 0.2))), hair, { depth: 1.2, contour: O });
  }
  if (!p.bare) longBlade(cv, R.grip.n);
  drawArm(cv, R.arm.n, sleeve, sleeve, skin, { contour: O, ru: 1.6, rf: 1.3 });
  if (p.two > 0.5) {
    const [hx, hy] = R.arm.f.e;
    cv.part(sdf.circle(hx, hy, 1.5), skin, { depth: 1, contour: O });
  }

  finish(cv, R, { O, smear: [WH, C3, S2], glint: GL, glintRim: V1, smoke: [N2, S0], tip: [LEN, 0] });

  // ---- Details: the violet eye, the crimson lips, the rose at the throat, the tiara's stone.
  if (p.fade < 0.5) {
    const onSkin = (x: number, y: number): boolean => [C1, SK].includes(cv.get(x, y));
    const dot = (hx: number, hy: number, col: number, need = onSkin): void => {
      const [x, y] = toH(hx, hy);
      if (need(Math.floor(x), Math.floor(y))) cv.set(Math.floor(x), Math.floor(y), col);
    };
    if (p.shut) dot(2, 0.3, S1);
    else {
      dot(2.1, -0.8, O);
      dot(2.1, 0.2, p.glow > 0.8 ? V1 : V0);
      dot(2.9, -1.5, S1);
    }
    dot(3.1, 1.8, RD);
    dot(0.6, -5.5, p.glow > 0.8 ? WH : V1, (x, y) => cv.get(x, y) !== 0);
    const [rx, ry] = toB(1.9, -13.6);
    const X = Math.floor(rx);
    const Y = Math.floor(ry);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) if (cv.get(X + dx, Y + dy) !== 0) cv.set(X + dx, Y + dy, dx + dy === 0 ? WH : RD);
    cv.set(X, Y, RD);
  }
  return cv;
}

/** One blade: the far arm's cuts go to the near arm; the big moves take the hilt in both hands. */
function over(name: string, i: number, p: QPose): QPose {
  let q = p;
  if (name === 'flurry' && i >= 3 && i <= 5) q = { ...swapArms(p), fh: [-3, 6], fb: -150 };
  if (name === 'throw') q = { ...q, bare: false, nb: i >= 2 && i <= 4 ? -150 : q.nb, nh: i >= 2 && i <= 4 ? [-4, 8] : q.nh, fh: i >= 2 && i <= 4 ? p.nh : q.fh };
  // The long blade is held back over the head where a dagger would point up (it must stay inside the frame).
  if ((name === 'castWindup' && i >= 3) || name === 'cast') q = { ...q, nh: [6, -11], nb: 150 };
  if (name === 'leap' && i >= 1) q = { ...q, nb: 165, fh: [4, -10] };
  if (name === 'flurry' && i === 8) q = { ...q, nb: 105 };
  const both: Record<string, readonly number[]> = { dashWindup: [3, 4, 5], dash: [0, 1, 2, 3], castWindup: [3, 4, 5, 6, 7], cast: [0, 1, 2, 3], dive: [0, 1], land: [0, 1], leap: [2, 3], slash: [0] };
  if (both[name]?.includes(i)) q = { ...q, two: 1 };
  return q;
}

const sheet: GridSheet = queenSheet({ id: 'court-queen-mourning', palette, paint, over });

export default sheet;
