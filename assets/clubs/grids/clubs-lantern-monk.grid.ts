/**
 * The Lantern Monk, ♣ look (P3-CL-T06; P3-AN-T06 re-animated on the kit; DESIGN_BIBLE §13.6): M 20×30 on 44×44
 * frames, facing right, the hem on the bottom row (feet origin). A hooded monk in crystal robes (a deep back shadow,
 * the pale crystal on the lit edges, folds down the skirt), a dark cowl with two cyan eyes, a moss-green hem band
 * carrying three ♣ sigils, a brass lantern hung on a short chain from the crook of a root-wood staff.
 *
 * Each frame is painted from a pose (`MonkPose`) with the animation kit: the robe, hood and sleeve are shaded masses
 * (the upper body leans and crouches over the planted hem; a death crumples it to a heap), the arm is a two-bone reach
 * to the staff, the staff and chain are 1-px lines (the cuff over the staff), the lantern a little lit cage that
 * swings on its chain. Clips (the def's fps set their timing to the brain's): idle 6 (breath, the lantern swaying, the
 * flame flickering), move 8 (a gliding walk: the hem flaring, the staff swinging, the lantern lagging), windup 8 (72
 * ticks: a dip and a draw back, then the staff sweeps the lantern up overhead, the flame swelling, the glint on the
 * last frame: the orb leaves from there), attack 4 (16 ticks: the flick, the staff whipping forward), recover 6 (the
 * follow-through: hunched, the staff low across it, the spent lantern down by its feet: the punish window; it rises
 * at the end), hurt 2, death 6 (the lantern flares and breaks, the staff falls, the robe crumples to a heap).
 * 16 colours (`CLUBS` + the universal glint).
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 44;
const H = 44;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 1), c('void', 0), c('crystal', 0), c('crystal', 1), c('crystal', 2), c('void', 2),
  c('biolume', 1), c('biolume', 0), c('moss', 1), c('amber', 0), c('amber', 1), c('amber', 2), c('amber', 3),
  UNIVERSAL.ramps['glint']![0]!, c('root', 1), c('root', 2),
];
const O = 1;
const V0 = 2;
const C0 = 3;
const C1 = 4;
const C2 = 5;
const VC = 6;
const E1 = 7;
const E0 = 8;
const MO = 9;
const A0 = 10;
const A1 = 11;
const A2 = 12;
const A3 = 13;
const GL = 14;
const R1 = 15;
const R2 = 16;

export type MonkPose = {
  /** Whole-body offset (px). */
  bx: number;
  by: number;
  /** The upper body's lean (px at the hood, + forward) and crouch (px of squash over the planted hem). */
  lean: number;
  crouch: number;
  /** The hand on the staff (frame px, before the offset), the staff's tilt (degrees from upright, + top forward). */
  hx: number;
  hy: number;
  staff: number;
  /** The lantern's swing on its chain (degrees from hanging straight, + toward the back). */
  swing: number;
  /** The flame: 0 out, 1 burning, 2 blazing; `broken` drops the glass (death). */
  flame: number;
  broken: boolean;
  /** The hem's flare at its back and front corners (px, walking). */
  hem: readonly number[];
  /** The hood's offset (px) over the shoulders. */
  hood: readonly number[];
  /** Eyes: 3 flaring, 2 lit, 1 dim, 0 shut. */
  eye: number;
  glint: boolean;
  /** The death's crumple, 0 → 1 (a heap). */
  drop: number;
};

const BASE: MonkPose = {
  bx: 0, by: 0, lean: 0, crouch: 0, hx: 29.5, hy: 28.5, staff: 4, swing: 0, flame: 1, broken: false, hem: [0, 0],
  hood: [0, 0], eye: 2, glint: false, drop: 0,
};

// ---- The body's frame (frame px before the pose).
const G = 43.5;
const CX = 22;
const TORSO = { cx: 21.5, cy: 25.5, rx: 6, ry: 6.2 };
const HUMP = { cx: 17.6, cy: 24.2, r: 4 };
const SKIRT = { top: 27.5, tl: 15, tr: 27, bl: 11, br: 31.5 };
const HOOD = { cx: 23.2, cy: 17.8, r: 5.5 };
const SHOULDER = [24.2, 23.2] as const;
/** Upper arm, forearm (px); the staff's length and where the hand grips it (from the bottom). */
const ARM = [5.2, 5.6] as const;
const STAFF = 24;
const GRIP = 0.5;
const CHAIN = 3.5;

function body(p: MonkPose) {
  const sy = (1 - 0.66 * p.drop) * (1 - p.crouch / 30);
  const sx = 1 + 0.28 * p.drop;
  const shear = (yb: number): number => (p.lean * (G - yb)) / (G - 12);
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

/** The robe: crystal by the light, the pale rim on lit edges, darker folds down the skirt. */
const robeShade = (from: (x: number, y: number) => [number, number]) => (l: Lit): number => {
  if (l.rim > 0.62 && l.d > -1.1) return C2;
  const [u, v] = from(l.x + 0.5, l.y + 0.5);
  if (v > SKIRT.top + 2) {
    // Folds: three creases fanning out toward the hem.
    const k = (v - SKIRT.top) / (G - SKIRT.top);
    for (const f of [17.8, 21.6, 25.4]) if (Math.abs(u - (f + (f - 21.5) * 0.45 * k)) < 0.5 && k > 0.12) return l.light > 0.7 ? C1 : C0;
  }
  return l.light > 0.74 ? C2 : l.light > 0.4 ? C1 : C0;
};

function paint(p: MonkPose): string[] {
  const cv = new Canvas(W, H);
  const { to, from, inBody } = body(p);
  // The robe: a bell from the shoulders to the hem, a hump of cloth over the back.
  const skirt = sdf.poly([[SKIRT.tl, SKIRT.top], [SKIRT.tr, SKIRT.top], [SKIRT.br + (p.hem[1] ?? 0), G - 1], [SKIRT.bl - (p.hem[0] ?? 0), G - 1]]);
  const robe = sdf.smooth(3, sdf.ellipse(TORSO.cx, TORSO.cy, TORSO.rx, TORSO.ry), sdf.circle(HUMP.cx, HUMP.cy, HUMP.r), skirt);
  cv.part(inBody(robe), robeShade(from), { depth: 4 });
  // The hem band and its sigils.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = cv.get(x, y);
      if (v === 0) continue;
      const [, yb] = from(x + 0.5, y + 0.5);
      if (yb > G - 3.6) cv.set(x, y, MO);
    }
  for (const sx0 of [16.5, 21.5, 26.5]) {
    const [sx, sy] = to(sx0, G - 2.1);
    const X = Math.floor(sx);
    const Y = Math.floor(sy);
    if (cv.get(X, Y) !== MO) continue;
    cv.set(X, Y - 1, E0).set(X - 1, Y, E0).set(X + 1, Y, E0).set(X, Y + 1, MO);
  }
  // The hood: a cowl with a point trailing back, its face opening dark.
  const [hcx, hcy] = to(HOOD.cx, HOOD.cy);
  const hx = hcx + (p.hood[0] ?? 0);
  const hy = hcy + (p.hood[1] ?? 0) + 0.25 * p.drop * HOOD.r;
  const squash = 1 - 0.3 * p.drop;
  const hood = sdf.smooth(1.2, sdf.ellipse(hx, hy, HOOD.r, HOOD.r * squash), sdf.capsule(hx - 3, hy - 4 * squash, hx - 6.6, hy - 6.2 * squash, 2, 0.6));
  const face = sdf.ellipse(hx + 3.2, hy + 1, 2.6, 3.3 * squash);
  cv.part(sdf.sub(hood, face), (l) => (l.rim > 0.6 && l.d > -1.1 ? C2 : l.light > 0.58 ? C1 : C0), { depth: 3, contour: C0 });
  cv.fill(sdf.inter(face, sdf.grow(hood, 0.6)), VC);
  // The arm: shoulder → elbow → the hand on the staff; a wide cuff.
  const [shx, shy] = to(SHOULDER[0], SHOULDER[1]);
  const { jx, jy, ex, ey } = ik(shx, shy, p.hx + p.bx, p.hy + p.by, ARM[0], ARM[1], 1);
  const arm = sdf.smooth(1, sdf.capsule(shx, shy, jx, jy, 2.4, 2), sdf.capsule(jx, jy, ex, ey, 2, 1.7), sdf.circle(ex, ey, 2.1));
  cv.part(arm, (l) => (l.rim > 0.6 && l.d > -1.1 ? C2 : l.light > 0.6 ? C1 : C0), { depth: 2.5, contour: O });
  // The lantern (outlined with the body).
  const a = rad(p.staff);
  const ux = Math.sin(a);
  const uy = -Math.cos(a);
  const top: [number, number] = [ex + ux * STAFF * (1 - GRIP), ey + uy * STAFF * (1 - GRIP)];
  const bot: [number, number] = [ex - ux * STAFF * GRIP, ey - uy * STAFF * GRIP];
  // The crook curls forward off the top; the chain hangs from its tip.
  const ca = a + rad(105);
  const crook: [number, number] = [top[0] + Math.sin(ca) * 2.6, top[1] - Math.cos(ca) * 2.6];
  const sw = rad(p.swing);
  const lc: [number, number] = [crook[0] - Math.sin(sw) * (CHAIN + 3), crook[1] + Math.cos(sw) * (CHAIN + 3)];
  const chainEnd: [number, number] = [crook[0] - Math.sin(sw) * CHAIN, crook[1] + Math.cos(sw) * CHAIN];
  if (p.flame >= 0 && p.drop < 0.6) {
    const cage = sdf.box(lc[0], lc[1], 2.4, 3, -sw * 0.6, 0.6);
    cv.part(cage, (l) => {
      const inner = l.z > 0.45;
      if (!inner) return l.light > 0.6 ? A1 : A0;
      if (p.broken) return V0;
      const hot = p.flame * (0.6 + 0.4 * l.z);
      return hot > 1.5 ? GL : hot > 1.05 ? A3 : hot > 0.55 ? A2 : hot > 0.15 ? A1 : A0;
    }, { depth: 1.6 });
  }
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The eyes.
  const eyeC = p.eye >= 2.5 ? GL : p.eye >= 1.5 ? E1 : p.eye >= 0.5 ? E0 : VC;
  if (p.drop < 0.7)
    for (const dx of [2.2, 4.2]) {
      const X = Math.floor(hx + dx);
      const Y = Math.floor(hy + 0.6);
      if (cv.get(X, Y) === VC) cv.set(X, Y, eyeC);
    }
  // The staff (behind the cuff), its crook, the chain.
  const inArm = (x: number, y: number): boolean => arm(x + 0.5, y + 0.5) < 0;
  const line = (x0: number, y0: number, x1: number, y1: number, col: (t: number) => number, over: boolean): void => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.4));
    let last = '';
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = Math.floor(x0 + (x1 - x0) * t);
      const y = Math.floor(y0 + (y1 - y0) * t);
      if (`${x},${y}` === last) continue;
      last = `${x},${y}`;
      if (inArm(x, y)) continue;
      const v = cv.get(x, y);
      if (!over && v !== 0 && v !== O) continue;
      cv.set(x, y, col(t));
    }
  };
  line(bot[0], bot[1], top[0], top[1], (t) => (t > 0.55 ? R2 : R1), true);
  line(top[0], top[1], crook[0], crook[1], () => R2, true);
  if (p.drop < 0.6) line(crook[0], crook[1], chainEnd[0], chainEnd[1], () => A0, false);
  if (p.glint) cv.set(Math.floor(lc[0] + 2), Math.floor(lc[1] - 4), GL);
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
const FLICK = [1, 1.15, 0.95, 1.1, 1, 0.9];
const idle = frames(6).map((t, i) =>
  paint({ ...BASE, crouch: 0.5 + 0.5 * Math.sin(TAU * t), swing: 7 * Math.sin(TAU * t), flame: FLICK[i]!, hem: [0.3 * Math.sin(TAU * t), 0.3 * Math.sin(TAU * t + 1)] }),
);
const move = frames(8).map((t) => {
  const s = Math.sin(TAU * t);
  return paint({
    ...BASE,
    by: Math.abs(Math.sin(TAU * t)) > 0.7 ? -1 : 0,
    lean: 0.8,
    hx: 29.5 + s,
    staff: 4 + 6 * s,
    swing: -16 * Math.cos(TAU * t),
    hem: [1.3 * Math.max(0, s), 1.3 * Math.max(0, -s)],
    flame: 1 + 0.12 * Math.sin(TAU * t * 2),
  });
});

/** Windup (72 ticks): a dip and a draw back, then the staff sweeps the lantern up overhead, the flame swelling. */
const WINDUP_KEYS: Key<MonkPose>[] = [
  { at: 0, pose: {} },
  { at: 0.25, pose: { crouch: 2, lean: -0.8, hx: 26, hy: 30, staff: 14, swing: -26, flame: 1.25 }, ease: ease.out },
  { at: 0.6, pose: { crouch: 0, lean: -1.6, hx: 25.5, hy: 19.5, staff: -6, swing: 32, flame: 1.6, eye: 3 }, ease: ease.inOut },
  { at: 0.86, pose: { lean: -1.8, hx: 24.8, hy: 15.6, staff: -10, swing: 10, flame: 2 } },
  { at: 1, pose: { lean: -1.6, hx: 24.8, hy: 15.4, staff: -9, swing: 0, flame: 2.1, glint: true }, ease: ease.out },
];
const windup = sample(BASE, WINDUP_KEYS, frames(8, true)).map(paint);
/** The throw (16 ticks): the staff flicks forward from overhead, the lantern whipping; the orb is gone. */
const attack = [
  paint({ ...BASE, lean: 1, hx: 23.5, hy: 14.5, staff: 6, swing: -30, flame: 2.3, eye: 3 }),
  paint({ ...BASE, lean: 2, hx: 29, hy: 21, staff: 44, swing: -30, flame: 0.9, eye: 3 }),
  paint({ ...BASE, lean: 2.3, crouch: 0.6, hx: 29.5, hy: 25, staff: 58, swing: -6, flame: 0.55, eye: 2 }),
  paint({ ...BASE, lean: 2.3, crouch: 1, hx: 29.5, hy: 28, staff: 66, swing: 14, flame: 0.45, eye: 2 }),
];
/** The follow-through (60 ticks): hunched, the staff low across it, the spent lantern down by its feet; it rises. */
const RECOVER_KEYS: Key<MonkPose>[] = [
  { at: 0, pose: { lean: 2.2, crouch: 1.4, hx: 28, hy: 31, staff: 70, swing: 26, flame: 0.35, eye: 1 } },
  { at: 0.3, pose: { lean: 2.4, crouch: 1.8, hx: 27.6, hy: 31.6, staff: 72, swing: -6, flame: 0.3 }, ease: ease.out },
  { at: 0.55, pose: { lean: 2.2, crouch: 1.6, hx: 27.6, hy: 31.4, staff: 70, swing: 4, flame: 0.35 } },
  { at: 1, pose: { lean: 0.3, crouch: 0.2, hx: 28, hy: 28.5, staff: 12, swing: -10, flame: 0.85, eye: 2 }, ease: ease.inOut },
];
const recover = sample(BASE, RECOVER_KEYS, frames(6, true)).map(paint);
const hurt = [
  paint({ ...BASE, lean: -2.2, hood: [-1, 0], hx: 26.5, hy: 26, staff: -10, swing: 34, flame: 1.4, eye: 0 }),
  paint({ ...BASE, lean: -0.8, hx: 27.5, hy: 27.5, staff: 0, swing: 16, flame: 1.1, eye: 1 }),
];
const DEATH_KEYS: Key<MonkPose>[] = [
  { at: 0, pose: { lean: -2.2, hood: [-1, -0.5], hx: 26, hy: 25, staff: -14, swing: 40, flame: 2.6, eye: 3 } },
  { at: 0.2, pose: { lean: -1, hx: 27, hy: 30, staff: 36, swing: 10, flame: 0, broken: true, drop: 0.15, eye: 1 } },
  { at: 0.45, pose: { lean: 1, hx: 27, hy: 34, staff: 66, drop: 0.45, eye: 0 } },
  { at: 0.7, pose: { lean: 2, hx: 27, hy: 38, staff: 86, drop: 0.78 } },
  { at: 1, pose: { lean: 2.2, hx: 27, hy: 40, staff: 90, drop: 1 }, ease: ease.out },
];
const death = sample(BASE, DEATH_KEYS, frames(6, true)).map(paint);

const sheet: GridSheet = {
  id: 'clubs-lantern-monk',
  palette,
  frameW: W,
  frameH: H,
  clips: { idle, move, windup, attack, recover, hurt, death },
};

export default sheet;

