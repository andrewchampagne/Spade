/**
 * Lantern Revenant (DESIGN_BIBLE §13.2, Elite, L; P3-AN-T06 re-animated on the kit): a tall lamplighter's ghost in a
 * tattered night-blue cloak whose rags burn at the hem with cyan ghost-fire, a ragged mantle and a slate pauldron, a
 * deep hood with a cracked pale mask and **one ember eye**, and a long bronze pole with an iron hook from which its
 * great lantern hangs on a short chain (its weapon and its light).
 *
 * 128×84 frames, feet on the bottom row, facing right, the body centred (x 64); the body ≈ 34×58, its reach with the
 * pole ≈ 50 px ahead. Each frame is painted from a pose (`RevPose`) with the animation kit: the cloak, mantle, hood
 * and sleeves are shaded masses (the upper body leans and crouches over the planted hem; the tatters stream with its
 * motion and burn at their tips), the arms are two-bone reaches, the pole a 2-px bronze line (the near cuff over it),
 * the hook and chain 1-px iron, the lantern a lit cage that swings on its chain (secondary motion) or rides in the
 * hand for the throw.
 *
 * Clips (the def's fps fit them to the brain's stages): idle 8, move 8 (a glide, the tatters trailing), windup 8 +
 * attack 11 (the combo: drawn back over the shoulder, a high sweep, the pole wheeled back overhead, a lower, harder
 * sweep into the floor), slamWindup 10 + slam 4 (raised high in both hands, brought down: the hook bites the floor),
 * throwWindup 9 + throw 6 (the lantern unhooked, swung back low, lobbed over the shoulder; the pole swings down after
 * it), recover 8 (spent, hauling on the pole stuck in the floor, the lantern rekindling at its feet), gutter 12 (the
 * lantern raised to the mask and sputtering out as the eye drinks its light), stalk 8 (the lantern banked to coals, a
 * low predatory glide), lungeWindup 8 (sinking, the hook cocked, the eye flaring) + lunge 9 (the leap: launch, the
 * hook raised at the apex, swung down on the landing), hurt 2, death 6 (the eye flares, the lantern drops and breaks,
 * the cloak empties into a burning heap). Every windup's last frame carries the #fff4c8 glint on the attacking part
 * (the hook, the lantern, or the ember eye in the dark). 15 colours: `CLUBS` void, stone, amber, biolume + glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 128;
const H = 84;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 0), c('void', 1), c('void', 2), c('void', 3), c('stone', 0), c('stone', 1), c('stone', 2),
  c('stone', 3), c('amber', 0), c('amber', 1), c('amber', 2), c('amber', 3), c('biolume', 0), c('biolume', 1),
  UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const V1 = 2;
const V2 = 3;
const V3 = 4;
const S0 = 5;
const S1 = 6;
const S2 = 7;
const S3 = 8;
const A0 = 9;
const A1 = 10;
const A2 = 11;
const A3 = 12;
const B0 = 13;
const B1 = 14;
const X = 15;

export type RevPose = {
  /** Whole-body offset (px; the base 4 centres the body on the frame). */
  bx: number;
  by: number;
  /** The upper body's lean (px at the hood, + forward) and crouch (px of squash over the planted hem; < 0 stretches). */
  lean: number;
  crouch: number;
  /** The hood's extra offset (a nod, a bow). */
  hood: readonly number[];
  /** The pole: the grip point (frame px), its tilt (degrees from upright, + top forward), the grip's distance from the
   * butt (px). `back`: drawn behind the body (held by the far hand). */
  gx: number;
  gy: number;
  pole: number;
  grip: number;
  back: boolean;
  /** The near hand: 0 on the grip, 1 at (hx, hy) (blends). */
  nh: number;
  hx: number;
  hy: number;
  /** The far hand: 0 hanging behind, 1 on the pole `far` px from the grip (− toward the butt). */
  fh: number;
  far: number;
  /** The lantern: present, hung from the hook (0) or the near hand (1), its swing (degrees from hanging straight, +
   * toward the back), the chain (px), the flame (0 out, 0.4 coals, 1 burning, 2 blazing), dropped to the floor (0–1),
   * broken. */
  lamp: boolean;
  held: number;
  swing: number;
  chain: number;
  flame: number;
  fall: number;
  broken: boolean;
  /** The hem: flare at the back and front corners (px), the tatters' drift (px at their tips, + trailing back), their
   * flutter phase (radians), the ghost-fire (0 out → 2 roaring), the hem lifted (px, the leap). */
  hem: readonly number[];
  flow: number;
  phase: number;
  fire: number;
  lift: number;
  /** The ember eye: 0 out, 1 dim, 2 ember, 3 flaring. */
  eye: number;
  /** Where the #fff4c8 glint sits: on the hook, the lantern, the eye, or none. */
  glint: 'none' | 'hook' | 'lamp' | 'eye';
  /** The death's collapse, 0 → 1 (an empty heap). */
  drop: number;
};

const G = 84;
/** The rest pose is laid out around x 60; `BASE.bx` (4) centres it on the 128-px frame. */
const CX = 60;
const POLE = 66;

export const BASE: RevPose = {
  bx: 4, by: 0, lean: 0, crouch: 0, hood: [0, 0], gx: 71, gy: 55, pole: 4, grip: 26, back: false, nh: 0, hx: 71, hy: 55,
  fh: 0, far: -10, lamp: true, held: 0, swing: 0, chain: 3, flame: 1, fall: 0, broken: false, hem: [0, 0], flow: 0,
  phase: 0, fire: 1, lift: 0, eye: 2, glint: 'none', drop: 0,
};

// ---- The body's frame (rest px before the pose).
const TORSO = { cx: 60, cy: 50, rx: 9.5, ry: 9 };
const HUMP = { cx: 54.5, cy: 47.5, r: 6 };
const SKIRT = { top: 50, tl: 51, tr: 69, bl: 43, br: 77 };
const RAGS = 74;
const MANTLE = { cx: 60.5, cy: 45, rx: 13, ry: 7.5, edge: 50 };
const HOOD = { cx: 62.5, cy: 36, r: 8 };
const SHOULDER = { near: [64.5, 43] as const, far: [55, 43.5] as const };
const ARM = [10, 10] as const;
/** Tatters: 5 px wide, how far each reaches toward the floor (0–1 of the rag band). */
const TOOTH = 5;
const TIPS = [0.82, 1, 0.66, 0.94, 0.74, 1, 0.58, 0.9, 0.98, 0.7, 0.88];

const hash = (a: number, b: number): number => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function body(p: RevPose) {
  const sy = (1 - 0.68 * p.drop) * (1 - p.crouch / 60);
  const sx = 1 + 0.3 * p.drop;
  const shear = (yb: number): number => (p.lean * (G - yb)) / (G - 28);
  const to = (x: number, y: number): [number, number] => [CX + (x - CX) * sx + shear(y) + p.bx, G - (G - y) * sy + p.by];
  const from = (x: number, y: number): [number, number] => {
    const yb = G - (G - (y - p.by)) / sy;
    return [CX + (x - p.bx - shear(yb) - CX) / sx, yb];
  };
  const inBody = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    return s(u, v);
  };
  return { to, from, inBody };
}

/** The pole's ends and directions (up: butt → top; f: the hook's forward side). */
function poleOf(p: RevPose) {
  const a = rad(p.pole);
  const ux = Math.sin(a);
  const uy = -Math.cos(a);
  const gx = p.gx + p.bx;
  const gy = p.gy + p.by;
  const butt: [number, number] = [gx - ux * p.grip, gy - uy * p.grip];
  const top: [number, number] = [gx + ux * (POLE - p.grip), gy + uy * (POLE - p.grip)];
  const fx = Math.cos(a);
  const fy = Math.sin(a);
  const at = (k: number, f: number): [number, number] => [top[0] + ux * k + fx * f, top[1] + uy * k + fy * f];
  const hook = [top, at(2.4, 0.8), at(3.2, 3), at(2, 4.8), at(0.2, 5.4)] as const;
  return { butt, top, hook, tip: hook[4], ux, uy };
}

/** The near hand (frame px). */
function nearHand(p: RevPose): [number, number] {
  return [p.gx + p.bx + (p.hx - p.gx) * p.nh, p.gy + p.by + (p.hy - p.gy) * p.nh];
}

/** The lantern's centre (frame px), or null. Exported: the effects ride it. */
export function lampOf(p: RevPose): [number, number] | null {
  if (!p.lamp) return null;
  const { tip } = poleOf(p);
  const hand = nearHand(p);
  const from: [number, number] = [tip[0] + (hand[0] - tip[0]) * p.held, tip[1] + 1 + (hand[1] + 1.5 - tip[1] - 1) * p.held];
  const s = rad(p.swing);
  const d = p.chain * (1 - p.held * 0.6) + 6.5;
  let lx = from[0] - Math.sin(s) * d;
  let ly = from[1] + Math.cos(s) * d;
  const floor = G - 5.5;
  if (p.fall > 0) ly += (floor - ly) * p.fall;
  ly = Math.min(ly, floor);
  return [lx, ly];
}

/** The cloak: void by the light, a stone rim on lit edges, darker creases down the skirt. */
const cloakShade = (from: (x: number, y: number) => [number, number], rag: (u: number, v: number, x: number, y: number) => boolean) => (l: Lit): number => {
  const [u, v] = from(l.x + 0.5, l.y + 0.5);
  if (!rag(u, v, l.x, l.y)) return 0;
  if (l.rim > 0.6 && l.d > -1.1) return S1;
  if (v > SKIRT.top + 4) {
    const k = (v - SKIRT.top) / (G - SKIRT.top);
    for (const f of [53.5, 59.5, 65.5]) if (Math.abs(u - (f + (f - 60) * 0.5 * k)) < 0.5 && k > 0.1) return l.light > 0.66 ? V2 : V1;
  }
  return l.light > 0.64 ? V3 : l.light > 0.34 ? V2 : V1;
};

function paint(p: RevPose): string[] {
  const cv = new Canvas(W, H);
  const { to, from, inBody } = body(p);
  const pole = poleOf(p);
  const tips = new Map<number, [number, number]>();
  // The rag band: tatters drifting with the motion, a flutter, cut to points.
  const rag = (u: number, v: number, x: number, y: number): boolean => {
    const band = RAGS - p.lift;
    if (v <= band) return true;
    const q = (v - band) / (G - band);
    const xs = u - p.flow * q * q - 0.9 * Math.sin(p.phase + u * 0.45) * q;
    const k = Math.floor((xs - 30) / TOOTH);
    const w = (xs - 30) / TOOTH - k;
    const tip = TIPS[((k % TIPS.length) + TIPS.length) % TIPS.length]! * (1 - 0.25 * p.drop);
    if (q > tip) return false;
    const hw = 0.5 * (1 - (q / tip) ** 1.6) + 0.06;
    if (Math.abs(w - 0.5) > hw) return false;
    const t = tips.get(k);
    if (!t || y > t[1] || (y === t[1] && Math.abs(w - 0.5) < 0.2)) tips.set(k, [x, y]);
    return true;
  };

  // The far arm, behind everything (it shows past the body's edge when it reaches for the pole).
  const [fsx, fsy] = to(SHOULDER.far[0], SHOULDER.far[1]);
  const farOn: [number, number] = [p.gx + p.bx + pole.ux * p.far, p.gy + p.by + pole.uy * p.far];
  const farRest: [number, number] = [fsx + 1, fsy + 17];
  const ft: [number, number] = [farRest[0] + (farOn[0] - farRest[0]) * p.fh, farRest[1] + (farOn[1] - farRest[1]) * p.fh];
  const fa = ik(fsx, fsy, ft[0], ft[1], ARM[0], ARM[1], -1);
  cv.part(sdf.smooth(1, sdf.capsule(fsx, fsy, fa.jx, fa.jy, 2.4, 2.1), sdf.capsule(fa.jx, fa.jy, fa.ex, fa.ey, 2.1, 2.6), sdf.circle(fa.ex, fa.ey, 1.8)), (l) => (l.light > 0.7 ? V2 : V1), { depth: 2 });

  // The cloak: a tall bell from the stooped shoulders to the burning hem.
  const skirt = sdf.poly([[SKIRT.tl, SKIRT.top], [SKIRT.tr, SKIRT.top], [SKIRT.br + (p.hem[1] ?? 0), G], [SKIRT.bl - (p.hem[0] ?? 0), G]]);
  const cloak = sdf.smooth(4, sdf.ellipse(TORSO.cx, TORSO.cy, TORSO.rx, TORSO.ry), sdf.circle(HUMP.cx, HUMP.cy, HUMP.r), skirt);
  cv.part(inBody(cloak), cloakShade(from, rag), { depth: 5 });

  // The mantle: a broad ragged cape over the shoulders.
  const mantleRag = (u: number, v: number): boolean => {
    const k = Math.floor((u - 40) / 3.5);
    const len = [1.5, 3.5, 2, 4.5, 1, 3, 4, 2.5, 1.5, 3.5, 2][((k % 11) + 11) % 11]!;
    return v < MANTLE.edge + len - Math.abs(Math.sin(p.phase * 0.7 + k)) * 0.6;
  };
  cv.part(inBody(sdf.ellipse(MANTLE.cx, MANTLE.cy, MANTLE.rx, MANTLE.ry)), (l) => {
    const [u, v] = from(l.x + 0.5, l.y + 0.5);
    if (!mantleRag(u, v)) return 0;
    if (l.rim > 0.55 && l.d > -1.1) return S2;
    return l.light > 0.66 ? S0 : l.light > 0.36 ? V3 : V2;
  }, { depth: 3, contour: V1 });

  // The hood: a deep cowl with a point trailing back, the face's dark, the pale mask.
  const [hcx, hcy] = to(HOOD.cx, HOOD.cy);
  const sq = 1 - 0.35 * p.drop;
  const hx = hcx + (p.hood[0] ?? 0);
  const hy = hcy + (p.hood[1] ?? 0) + p.drop * 4;
  const hood = sdf.smooth(1.5, sdf.ellipse(hx, hy, HOOD.r, HOOD.r * sq), sdf.capsule(hx - 4, hy - 5 * sq, hx - 9.5, hy - 9 * sq, 2.6, 0.7));
  const face = sdf.ellipse(hx + 4, hy + 1.2, 3.9, 5.2 * sq);
  cv.part(sdf.sub(hood, face), (l) => (l.rim > 0.58 && l.d > -1.1 ? S2 : l.light > 0.62 ? S0 : l.light > 0.3 ? V3 : V2), { depth: 3.5, contour: V1 });
  cv.fill(sdf.inter(face, sdf.grow(hood, 0.6)), O);
  const mx = hx + 4.6;
  const my = hy + 1.3;
  if (p.drop < 0.95) {
    const mask = sdf.inter(sdf.ellipse(mx, my, 3, 4.6 * sq), face);
    cv.part(mask, (l) => (l.y + 0.5 > my + 1.8 ? S2 : l.nx > 0.6 && l.d > -1 ? S2 : S3), { depth: 1.5 });
  }

  // The pauldron on the near shoulder.
  const [psx, psy] = to(SHOULDER.near[0], SHOULDER.near[1]);
  cv.part(sdf.ellipse(psx, psy + 0.5, 5.6, 3.7), (l) => (l.rim > 0.5 && l.d > -1 ? S3 : l.light > 0.6 ? S2 : S1), { depth: 2, contour: O });

  // The near arm: shoulder → elbow → the hand, a bell cuff, a gauntlet.
  const [ehx, ehy] = nearHand(p);
  const na = ik(psx - 0.5, psy + 1.5, ehx, ehy, ARM[0], ARM[1], 1);
  const cuffA: [number, number] = [na.jx + (na.ex - na.jx) * 0.45, na.jy + (na.ey - na.jy) * 0.45];
  const sleeve = sdf.smooth(1, sdf.capsule(psx - 0.5, psy + 1.5, na.jx, na.jy, 2.8, 2.3), sdf.capsule(na.jx, na.jy, cuffA[0], cuffA[1], 2.3, 2.4));
  const cuff = sdf.capsule(cuffA[0], cuffA[1], na.ex - (na.ex - na.jx) * 0.12, na.ey - (na.ey - na.jy) * 0.12, 2.4, 3.3);
  const armShade = (l: Lit): number => (l.rim > 0.6 && l.d > -1.1 ? S1 : l.light > 0.62 ? V3 : V2);
  cv.part(sleeve, armShade, { depth: 2.5, contour: V1 });
  cv.part(cuff, armShade, { depth: 2, contour: V1 });
  const hand = sdf.circle(na.ex, na.ey, 1.8);
  cv.part(hand, (l) => (l.light > 0.6 ? S2 : S1), { depth: 1.2 });

  // The lantern: a brass cage (a roof and a ring), its glass lit by the flame, a white-hot core.
  const lc = lampOf(p);
  let cage: Sdf | null = null;
  if (lc) {
    const rot = p.fall > 0.5 ? (p.broken ? rad(78) : 0) : rad(p.swing);
    const ax = Math.sin(rot);
    const ay = -Math.cos(rot);
    const pt = (k: number): [number, number] => [lc[0] + ax * k, lc[1] + ay * k];
    const roof = pt(4.2);
    const ring = pt(6);
    cage = sdf.union(sdf.box(lc[0], lc[1], 3.4, 4.2, rot, 0.8), sdf.box(roof[0], roof[1], 2.2, 1, rot, 0.4), sdf.circle(ring[0], ring[1], 1.1));
    const glass = sdf.box(lc[0], lc[1] + 0.2, 2.2, 3, rot, 0.3);
    const bar = (x: number, y: number): boolean => Math.abs((x - lc[0]) * Math.cos(rot) + (y - lc[1]) * Math.sin(rot)) < 0.5 && p.flame < 1.6;
    cv.part(cage, (l) => {
      const x = l.x + 0.5;
      const y = l.y + 0.5;
      if (glass(x, y) > 0) return l.light > 0.62 ? A1 : A0;
      if (p.broken) return l.light > 0.7 ? V3 : V2;
      if (p.flame < 0.05) return l.light > 0.6 ? V3 : V2;
      const zc = Math.max(0, 1 - Math.hypot(x - lc[0], (y - lc[1] - 0.8) * 0.8) / 2.8);
      const hot = p.flame * (0.45 + 0.85 * zc);
      if (bar(x, y) && zc < 0.55) return A0;
      return hot > 1.7 ? X : hot > 1.1 ? A3 : hot > 0.6 ? A2 : hot > 0.24 ? A1 : A0;
    }, { depth: 1.6 });
  }

  cv.tidy({ spurs: false });
  cv.outline(O);

  // The lantern's warm light on the cloak's edges that face it.
  if (lc && p.flame > 0.8 && !p.broken) {
    const R = 6 + 4 * Math.min(1, p.flame - 0.6);
    const src = cv.px.slice();
    const cloth = new Set([V2, V3, S0, S1, S2]);
    for (let y = Math.max(0, Math.floor(lc[1] - R)); y <= Math.min(H - 1, lc[1] + R); y++)
      for (let x = Math.max(0, Math.floor(lc[0] - R)); x <= Math.min(W - 1, lc[0] + R); x++) {
        const v = src[y * W + x]!;
        if (!cloth.has(v)) continue;
        const dx = lc[0] - (x + 0.5);
        const dy = lc[1] - (y + 0.5);
        const d = Math.hypot(dx, dy);
        if (d > R || d < 1) continue;
        const nx = x + Math.round(dx / d);
        const ny = y + Math.round(dy / d);
        const nv = src[ny * W + nx] ?? 0;
        if (nv !== 0 && nv !== O) continue;
        cv.set(x, y, d < R * 0.55 && p.flame > 1.4 ? A1 : A0);
      }
  }

  // The pole (behind the cuff and the lantern; behind the body when held back), the hook, the chain.
  const covered = (x: number, y: number): boolean =>
    (p.nh < 0.5 && (cuff(x + 0.5, y + 0.5) < 0.2 || hand(x + 0.5, y + 0.5) < 0.3)) || (cage !== null && cage(x + 0.5, y + 0.5) < 0.6);
  const plot = (x: number, y: number, col: number, behind: boolean): void => {
    if (covered(x, y)) return;
    const v = cv.get(x, y);
    if (behind && v !== 0 && v !== O) return;
    cv.set(x, y, col);
  };
  const [b0, b1] = [pole.butt, pole.top];
  const steep = Math.abs(b1[1] - b0[1]) > Math.abs(b1[0] - b0[0]);
  const n = Math.max(1, Math.ceil(Math.hypot(b1[0] - b0[0], b1[1] - b0[1]) * 1.5));
  let last = '';
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = Math.floor(b0[0] + (b1[0] - b0[0]) * t);
    const y = Math.floor(b0[1] + (b1[1] - b0[1]) * t);
    if (`${x},${y}` === last) continue;
    last = `${x},${y}`;
    // 2 px: the core and its lit side (above for a flat pole, in front for a steep one).
    if (steep) plot(x + 1, y, A1, p.back);
    else plot(x, y - 1, A1, p.back);
    plot(x, y, A0, p.back);
  }
  const ln = (a: readonly number[], b: readonly number[], col: number, behind = false): void => {
    const m = Math.max(1, Math.ceil(Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) * 1.5));
    for (let i = 0; i <= m; i++) plot(Math.floor(a[0]! + (b[0]! - a[0]!) * (i / m)), Math.floor(a[1]! + (b[1]! - a[1]!) * (i / m)), col, behind);
  };
  for (let i = 0; i < pole.hook.length - 1; i++) ln(pole.hook[i]!, pole.hook[i + 1]!, i < 2 ? S3 : S2, p.back);
  if (lc && p.held < 0.5 && p.fall < 0.5) {
    const s = rad(p.swing);
    ln(pole.tip, [lc[0] + Math.sin(s) * 6.5, lc[1] - Math.cos(s) * 6.5], S1);
  } else if (!p.lamp && p.drop === 0) {
    // The empty chain swinging off the hook.
    const s = rad(p.swing);
    ln(pole.tip, [pole.tip[0] - Math.sin(s) * 4, pole.tip[1] + Math.cos(s) * 4], S1);
  }

  // Ghost-fire at the tatters' tips: tongues licking up the rags (a hot core at the tip), sparks lifting off them.
  if (p.fire > 0.05) {
    const step = Math.floor(p.phase * 2.2);
    const drift = p.flow > 0.5 ? -1 : p.flow < -0.5 ? 1 : 0;
    for (const [k, [x, y]] of tips) {
      if (y < G - 13) continue;
      const hgt = Math.round(p.fire * (1 + 1.5 * hash(k, step)));
      if (hgt <= 0) continue;
      for (let j = 0; j < hgt; j++) {
        const xx = x + (j >= 2 ? drift : 0) + (j >= 3 && hash(k, step + j) > 0.5 ? (hash(k + 5, step) > 0.5 ? 1 : -1) : 0);
        const v = cv.get(xx, y - j);
        if (j > 0 && v === 0) break;
        cv.set(xx, y - j, j === 0 || (j === 1 && p.fire > 1.3) ? B1 : B0);
        // The tongue is 2 px wide at its base.
        if (j === 1 && p.fire > 0.9 && cv.get(xx - drift - 1, y - j) !== 0) cv.set(xx - (drift || 1), y - j, B0);
      }
      if (hash(k + 3, step) > 0.5 && p.fire > 0.6) {
        const sx = x + (hash(k, step + 9) > 0.5 ? 1 : -1) + drift * 2;
        const syy = y - hgt - 1 - Math.round(hash(k + 1, step) * 3);
        if (cv.get(sx, syy) === 0 || cv.get(sx, syy) === O) cv.set(sx, syy, hash(k + 2, step) > 0.6 ? B1 : B0);
      }
    }
  }

  // The ember eye.
  const ex = Math.floor(mx - 0.6);
  const ey = Math.floor(my - 1.6);
  if (p.drop < 0.95) {
    if (p.eye < 0.5) cv.set(ex, ey, O).set(ex + 1, ey, O);
    else if (p.eye < 1.5) cv.set(ex, ey, A1).set(ex + 1, ey, A0);
    else if (p.eye < 2.5) cv.set(ex, ey, A3).set(ex + 1, ey, A2).set(ex, ey + 1, A1);
    else cv.set(ex, ey, X).set(ex + 1, ey, A3).set(ex, ey + 1, A2).set(ex - 1, ey, A2).set(ex + 2, ey, A1);
    // The mask's crack.
    cv.set(Math.floor(mx + 1.4), Math.floor(my - 3), O).set(Math.floor(mx + 1), Math.floor(my - 2), O).set(Math.floor(mx + 1.6), Math.floor(my + 0.5), O);
  }

  // The glint (plus-shaped, #fff4c8).
  const g = p.glint === 'hook' ? pole.hook[2] : p.glint === 'lamp' && lc ? ([lc[0] + 1, lc[1] - 1] as const) : p.glint === 'eye' ? ([ex + 3, ey] as const) : null;
  if (g) {
    const gx = Math.floor(g[0]);
    const gy = Math.floor(g[1]);
    cv.set(gx, gy, X).set(gx - 1, gy, X).set(gx + 1, gy, X).set(gx, gy - 1, X).set(gx, gy + 1, X);
    if (p.glint !== 'eye') cv.set(gx + 2, gy, X).set(gx, gy - 2, X);
  }
  return cv.rows();
}

// ---- Clips. Frame times are ticks (120 Hz): frame i of a clip at `fps` starts at i × 120 / fps.
const TAU = Math.PI * 2;
const at = (n: number, fps: number): number[] => Array.from({ length: n }, (_, i) => (i * 120) / fps);
const clip = (keys: Key<RevPose>[], n: number, fps: number, base: RevPose = BASE): RevPose[] => sample(base, keys, at(n, fps));

/** Idle (8 @ 8 fps, a 1 s loop): a slow breath, the lantern swaying on its chain, the tatters stirring. */
export const idleP = frames(8).map((t): RevPose => ({
  ...BASE, crouch: 0.6 + 0.6 * Math.sin(TAU * t), hood: [0, 0.5 + 0.5 * Math.sin(TAU * t - 0.6)], gy: 55 + 0.5 * Math.sin(TAU * t),
  swing: 8 * Math.sin(TAU * t + 1.2), flame: 1 + 0.12 * Math.sin(TAU * t * 3), phase: TAU * t, flow: 0.6 * Math.sin(TAU * t),
}));
/** Move (8 @ 10 fps): a glide; the hem flares in turn, the tatters trail, the lantern lags and swings back. */
export const moveP = frames(8).map((t): RevPose => {
  const s = Math.sin(TAU * t);
  return {
    ...BASE, lean: 1.5, by: Math.abs(Math.sin(TAU * t)) > 0.75 ? -1 : 0, crouch: 0.5, gx: 72 + 0.8 * s, pole: 8 + 3 * s, swing: 14 + 9 * Math.cos(TAU * t),
    hem: [1.6 * Math.max(0, s), 1.2 * Math.max(0, -s)], flow: 3.2, phase: TAU * t * 2, flame: 1 + 0.15 * Math.sin(TAU * t * 2),
  };
});
/** Stalk (8 @ 8 fps): the lantern banked to coals, low and forward, the pole carried low like a spear. */
const STALK: RevPose = { ...BASE, lean: 3, crouch: 3, hood: [1, 1], gx: 72, gy: 60, pole: 58, grip: 22, fh: 1, far: -9, swing: -8, flame: 0.22, flow: 1.4, fire: 1.3 };
export const stalkP = frames(8).map((t): RevPose => {
  const s = Math.sin(TAU * t);
  return { ...STALK, by: Math.round(0.6 * Math.sin(TAU * t * 2)), crouch: 3 + 0.5 * s, gx: 72 + 0.8 * s, pole: 58 + 2 * s, swing: -6 + 10 * Math.cos(TAU * t), hem: [1.2 * Math.max(0, s), 1.2 * Math.max(0, -s)], phase: TAU * t * 2, flame: 0.22 + 0.06 * Math.sin(TAU * t * 3) };
});

/** The combo's windup (66 ticks; 8 @ 14 fps, coiled by tick 60): a dip, the pole drawn back over the shoulder in both
 * hands, the lantern lagging on its chain and swelling; the hook glints. */
export const windupP = clip([
  { at: 0, pose: {} },
  { at: 14, pose: { crouch: 1.6, lean: -0.6, gx: 70, gy: 57, pole: 16, swing: -14, flame: 1.1 }, ease: ease.out },
  { at: 42, pose: { crouch: 1.2, lean: -2.4, hood: [-1, 0], gx: 63, gy: 47, pole: -52, grip: 16, fh: 1, far: -9, swing: -40, flame: 1.4, eye: 3, flow: -1 }, ease: ease.inOut },
  { at: 60, pose: { crouch: 2, lean: -3, gx: 61, gy: 47, pole: -62, swing: -22, flame: 1.7, glint: 'hook' }, ease: ease.out },
], 8, 14);
/** The combo (54 ticks; 11 @ 24 fps): a high sweep (hit at 0), the pole wheeled back up over the shoulder, a lower,
 * harder sweep (hit at 30) driving the hook into the floor ahead, held into the recovery. */
const SWEEP: Partial<RevPose> = { fh: 1, far: -9, eye: 3, chain: 5 };
export const attackP = clip([
  { at: 0, pose: { ...SWEEP, lean: 2, crouch: 1, gx: 74, gy: 48, pole: 40, grip: 24, swing: 100, flame: 1.6, flow: 2, glint: 'none' } },
  { at: 5, pose: { lean: 3.6, crouch: 1.5, gx: 78, gy: 50, pole: 92, grip: 30, swing: 180, flame: 1.3, flow: 3 }, ease: ease.outExpo },
  { at: 10, pose: { lean: 3.4, crouch: 2, gx: 78, gy: 55, pole: 112, swing: 262, flame: 1.1 }, ease: ease.out },
  { at: 16, pose: { lean: 2.6, crouch: 1.6, gx: 76, gy: 56, pole: 116, swing: 330 }, ease: ease.out },
  { at: 22, pose: { lean: 0.5, crouch: 0.8, gx: 69, gy: 47, pole: 10, grip: 22, swing: 380, flow: 1, flame: 1.3 }, ease: ease.inOut },
  { at: 27, pose: { lean: -1.2, crouch: 1.4, gx: 64, gy: 46, pole: -40, swing: 400, flame: 1.5 }, ease: ease.out },
  { at: 30, pose: { lean: 2.4, crouch: 1.6, gx: 75, gy: 50, pole: 52, grip: 26, swing: 460, flame: 1.7, flow: 2 }, ease: ease.linear },
  { at: 35, pose: { lean: 4, crouch: 2.8, gx: 80, gy: 58, pole: 116, grip: 31, swing: 570, flame: 1.4, flow: 3 }, ease: ease.outExpo },
  { at: 40, pose: { lean: 4.2, crouch: 3.2, gx: 80, gy: 60, pole: 127, grip: 33, swing: 640, flame: 1.1, chain: 3 }, ease: ease.out },
  { at: 50, pose: { lean: 4, crouch: 3, gx: 80, gy: 60, pole: 128, grip: 33, swing: 720, flame: 0.8, flow: 1.5, eye: 2 }, ease: ease.out },
], 11, 24);

/** Spent (the recovery after every move, a loop: 8 @ 8 fps): bent over the pole stuck in the floor ahead, hauling at
 * it in both hands, breathing hard; the lantern lies by the hook, rekindling. */
const REC: RevPose = { ...BASE, lean: 4, crouch: 3, hood: [1.5, 2], gx: 80, gy: 60, pole: 128, grip: 33, fh: 1, far: -12, swing: 0, flame: 0.6, eye: 1, fire: 0.8, flow: 1 };
export const recoverP = frames(8).map((t): RevPose => {
  const s = Math.sin(TAU * t);
  return { ...REC, crouch: 3 + 0.8 * s, hood: [1.5, 2 + 0.6 * s], lean: 4 - 0.4 * s, pole: 128 - 1.5 * Math.max(0, Math.sin(TAU * t * 2)), flame: 0.55 + 0.15 * Math.sin(TAU * t * 3 + 1), phase: TAU * t, eye: 1 + 0.4 * Math.max(0, s) };
});

/** The slam's windup (84 ticks; 10 @ 14 fps, coiled by tick 77): a dip, then the lantern raised high behind the head
 * in both hands, swinging back on its chain and blazing; it glints. */
export const slamWindupP = clip([
  { at: 0, pose: {} },
  { at: 16, pose: { crouch: 2.4, lean: 0.5, gx: 70, gy: 58, pole: 18, swing: -18, flame: 1.1 }, ease: ease.out },
  { at: 52, pose: { crouch: -1.2, lean: -2, hood: [-1, -0.5], gx: 61, gy: 34, pole: -36, grip: 30, fh: 1, far: -10, swing: 34, flame: 1.6, eye: 3, flow: -1 }, ease: ease.inOut },
  { at: 77, pose: { crouch: -1.6, lean: -3, gx: 59, gy: 33, pole: -48, swing: 12, flame: 2, glint: 'lamp' }, ease: ease.out },
], 10, 14);
/** The slam (16 ticks; 4 @ 30 fps): brought down in a blur, the hook biting the floor ahead, the body dropping after
 * it (the recovery's haul follows). */
export const slamP: RevPose[] = [
  { ...BASE, fh: 1, far: -10, eye: 3, lean: 2.4, crouch: 0, gx: 70, gy: 40, pole: 58, grip: 30, swing: -30, flame: 2.2, flow: 2 },
  { ...BASE, fh: 1, far: -11, eye: 3, lean: 4.6, crouch: 3.6, hood: [1, 1], gx: 80, gy: 60, pole: 127, grip: 33, swing: -10, flame: 2.3, flow: 3 },
  { ...BASE, fh: 1, far: -12, eye: 3, lean: 4.4, crouch: 3.8, hood: [1.5, 2], gx: 80, gy: 61, pole: 128, grip: 33, swing: 6, flame: 1.4, flow: 2.5 },
  { ...BASE, fh: 1, far: -12, eye: 2, lean: 4.2, crouch: 3.3, hood: [1.5, 2], gx: 80, gy: 60, pole: 128, grip: 33, swing: 2, flame: 0.9, flow: 1.6 },
];

/** The throw's windup (72 ticks; 9 @ 14 fps, coiled by tick 69): the near hand takes the lantern off the hook (the far
 * hand holds the pole back), swings it down and back low behind the hip; it glints. */
export const throwWindupP = clip([
  { at: 0, pose: {} },
  { at: 17, pose: { lean: -0.4, crouch: 0.6, nh: 1, hx: 77, hy: 22, swing: -6, gx: 66, gy: 55, pole: 3, back: true, fh: 1, far: 0 }, ease: ease.out },
  { at: 30, pose: { held: 1, hx: 75, hy: 38, swing: 8, flame: 1.2 }, ease: ease.inOut },
  { at: 52, pose: { lean: -2.4, crouch: 1.6, hx: 48, hy: 60, swing: 36, flame: 1.5, eye: 3, flow: -1 }, ease: ease.inOut },
  { at: 69, pose: { lean: -3, crouch: 2, hx: 45, hy: 59, swing: 18, flame: 1.8, glint: 'lamp' }, ease: ease.out },
], 9, 14);
/** The throw (24 ticks; 6 @ 30 fps): the lantern lobbed from over the shoulder (it is the shot now), the arm
 * following through, the pole swung down after it into the recovery's haul. */
export const throwP = clip([
  { at: 0, pose: { lean: 2, crouch: 0.4, nh: 1, hx: 74, hy: 32, held: 1, lamp: false, gx: 66, gy: 55, pole: 6, back: true, fh: 1, far: 0, swing: -50, eye: 3, flow: 2 } },
  { at: 4, pose: { lean: 3.2, crouch: 1, hx: 81, hy: 42, pole: 30, gx: 70, gy: 54, swing: -30 }, ease: ease.outExpo },
  { at: 8, pose: { lean: 3.6, crouch: 1.8, hx: 82, hy: 52, pole: 70, gx: 74, gy: 56, back: false, swing: 10 }, ease: ease.out },
  { at: 12, pose: { lean: 4, crouch: 2.6, nh: 0.5, hx: 81, hy: 58, pole: 108, gx: 78, gy: 59, grip: 30, far: -8, swing: 20 }, ease: ease.out },
  { at: 20, pose: { lean: 4, crouch: 3, nh: 0, pole: 127, gx: 80, gy: 60, grip: 33, far: -12, swing: 4, eye: 2, flow: 1 }, ease: ease.out },
], 6, 30);

/** Lights Out's gutter (96 ticks; 12 @ 14 fps): the lantern raised to the mask, its flame sputtering out while the ember
 * eye drinks the light and the ghost-fire climbs; the last frames: dark, the eye flaring with the glint. */
const GUTTER_FLAME = [1, 1.15, 1.35, 0.7, 1.2, 0.45, 0.95, 0.25, 0.55, 0.1, 0, 0];
export const gutterP = clip([
  { at: 0, pose: {} },
  { at: 22, pose: { lean: 0.6, crouch: 0.8, hood: [1, 0.5], gx: 72, gy: 49, pole: -10, grip: 36, swing: -6, fh: 1, far: -10 }, ease: ease.inOut },
  { at: 60, pose: { lean: 1, crouch: 1.6, hood: [1.5, 1], gx: 71, gy: 50, pole: -12, swing: 4, eye: 3, fire: 1.6 }, ease: ease.inOut },
  { at: 86, pose: { lean: -0.6, crouch: 0.4, hood: [0, 0], gx: 72, gy: 51, pole: -6, swing: -4, fire: 1.9, glint: 'eye' }, ease: ease.out },
], 12, 14).map((q, i) => ({ ...q, flame: GUTTER_FLAME[i]!, phase: i * 0.9 }));
/** The lunge's tell in the dark (66 ticks; 8 @ 14 fps, coiled by tick 60): sinking low, the hook cocked back over the
 * shoulder, the eye flaring with the glint. */
export const lungeWindupP = clip([
  { at: 0, pose: { ...STALK } },
  { at: 22, pose: { crouch: 5, lean: 0.5, hood: [0, 1.5], gx: 67, gy: 56, pole: -24, grip: 22, swing: 20, flow: 0 }, ease: ease.inOut },
  { at: 46, pose: { crouch: 7, lean: -2, hood: [0, 2], gx: 62, gy: 58, pole: -50, swing: 10, eye: 3, fire: 1.8 }, ease: ease.inOut },
  { at: 60, pose: { crouch: 7.5, lean: -2.4, gx: 61, gy: 58, pole: -54, swing: 4, glint: 'eye' }, ease: ease.out },
], 8, 14).map((q, i) => ({ ...q, phase: i * 0.8 }));
/** The lunge (the leap: 72 ticks up and over, 9 @ 12 fps): launched up and forward, the hem lifting and the tatters
 * streaming, the hook raised at the apex, swung over and down onto the landing. */
export const lungeP = clip([
  { at: 0, pose: { ...STALK, crouch: -3, lean: 4, hood: [1, 0], gx: 72, gy: 50, pole: 12, grip: 22, swing: 30, eye: 3, flow: -2, lift: 2, fire: 2 } },
  { at: 12, pose: { crouch: 1, lean: 2.4, gx: 68, gy: 46, pole: -16, swing: 40, flow: -3, lift: 6, hem: [1.5, 1.5] }, ease: ease.out },
  { at: 34, pose: { crouch: 2, lean: 1, gx: 64, gy: 42, pole: -40, swing: 20, flow: -1, lift: 7 }, ease: ease.inOut },
  { at: 50, pose: { crouch: 1, lean: 3, gx: 72, gy: 44, pole: 40, grip: 26, swing: -10, flow: 2, lift: 5 }, ease: ease.inOut },
  { at: 64, pose: { crouch: 2, lean: 4.4, gx: 78, gy: 54, pole: 108, grip: 31, swing: 10, flow: 3, lift: 2, hem: [0.5, 0.5] }, ease: ease.in },
  { at: 80, pose: { crouch: 4, lean: 4, gx: 79, gy: 60, pole: 124, grip: 33, swing: 0, flow: 1.5, lift: 0, hem: [0, 0] }, ease: ease.out },
], 9, 12).map((q, i) => ({ ...q, phase: i * 1.1 }));
/** Hurt (2 @ 10 fps): a recoil, the lantern jolted on its chain, the eye dimmed. */
export const hurtP: RevPose[] = [
  { ...BASE, lean: -2.6, hood: [-1, 0], gx: 69, pole: -2, swing: 28, flame: 1.5, eye: 1, flow: -1.5 },
  { ...BASE, lean: -1.2, hood: [-0.5, 0], gx: 70, pole: 1, swing: 12, flame: 1.2, eye: 2, flow: -0.6, phase: 1 },
];
/** Death (40 ticks; 6 @ 18 fps): the eye flares, the lantern drops from the hook and breaks, the pole topples, the
 * cloak empties into a heap as the ghost-fire flares and gutters out. */
export const deathP = clip([
  { at: 0, pose: { lean: -3, hood: [-1, -1], gx: 69, pole: -6, swing: 34, flame: 2.3, eye: 3, fire: 2, flow: -1.5 } },
  { at: 6.7, pose: { lean: -1.6, drop: 0.18, gx: 70, gy: 58, pole: 22, nh: 0.4, hx: 66, hy: 66, fall: 0.6, flame: 1.4, eye: 1, fire: 2.4, flow: 0 }, ease: ease.in },
  { at: 13.3, pose: { lean: 0, drop: 0.42, gy: 66, pole: 52, nh: 1, hx: 64, hy: 74, fall: 1, broken: true, flame: 0, eye: 0, fire: 2 }, ease: ease.in },
  { at: 20, pose: { lean: 1, drop: 0.68, gx: 72, gy: 74, pole: 80, fire: 1.5 }, ease: ease.inOut },
  { at: 26.7, pose: { lean: 1.4, drop: 0.88, gx: 73, gy: 79, pole: 88, hy: 78, fire: 0.8 }, ease: ease.out },
  { at: 33.3, pose: { lean: 1.5, drop: 1, gx: 73, gy: 81, pole: 90, fire: 0.3 }, ease: ease.out },
], 6, 18).map((q, i) => ({ ...q, phase: i * 1.3 }));

export const revClips = {
  idle: idleP, move: moveP, windup: windupP, attack: attackP, slamWindup: slamWindupP, slam: slamP, throwWindup: throwWindupP,
  throw: throwP, recover: recoverP, gutter: gutterP, stalk: stalkP, lungeWindup: lungeWindupP, lunge: lungeP, hurt: hurtP, death: deathP,
} as const;

const rows = (ps: readonly RevPose[]): string[][] => ps.map(paint);
const sheet: GridSheet = {
  id: 'clubs-lantern-revenant',
  palette,
  frameW: W,
  frameH: H,
  clips: Object.fromEntries(Object.entries(revClips).map(([k, v]) => [k, rows(v)])),
};

export default sheet;
