/**
 * War Hawk (DESIGN_BIBLE §13.4, S 16×12; the variant table in progress/P3-DIAMONDS.md; P3-DI-T26 re-animated on the
 * kit): a knight's hunting raptor, a barred back and a pale breast, a dark cap over a hooked gold beak and a gold eye,
 * gold talons. 40×32 frames, facing right, the body's centre on (19, 22): the hitbox's bottom is row 27 (the view's
 * `origin.y` 4), so the wings have room to beat above it and below it, and a dying bird to drop.
 *
 * Each frame is painted from a pose (`HawkPose`) with the animation kit, in the body's frame (it pitches about its
 * centre: + nose down): the far wing behind, a shade darker; the tail fan; the talons (tucked, or thrown forward);
 * the body and breast, the head and beak; the near wing over it all, built from its bones (the arm to the wrist, the
 * hand to the tip): barred secondaries along the arm, a fan of dark primaries off the wrist, the lit coverts on the
 * leading edge; `fold` closes it. Then the 1-px ink outline; the eye, the glint and the speed streaks go on top. The
 * wingbeats are driven with the hand lagging the arm (follow-through), folded on the upstroke. Variants (one sheet,
 * camelCase clips):
 *   - `hawk` (base clips): rust-brown plumage barred darker, a cream breast, a dark cap.
 *   - `falcon` (`…Falcon` clips): pale steel-grey plumage under an azure hood (a hooded falconer's bird), plus
 *     `skimFalcon` (level, talons out, the wings half-shut) for its low skim after the stoop.
 * Clips per variant, fitted to the brain (120 Hz; the def's fps): idle 6 (the soaring glide, the wingtips flexing),
 * move 8 (a full wingbeat), windup 8 (it brakes and mantles over Nil: the wings sweep up and spread, the tail fans,
 * the head drops and the talons come forward; the glint on beak and talons on the last frame), attack 4 (the stoop:
 * the wings shut along the back, beak first, the tips shivering, speed streaks), pullout 4 (out of the dive: the wings
 * flare open, the talons swing through), recover 8 (the labouring climb: deep, slow beats, nose up), death 6 (it
 * tumbles, the wings crumpling, and drops), `hurt` 3 (ruffled, knocked back; one for both: under the white flash).
 * 16 colours: `DIAMONDS` bark ×4, steel ×5, azure ×2, herald gold ×2, rose-gold + the universal ink and glint.
 */
import { DIAMONDS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, polar, ramp, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 40;
const H = 32;
const r = DIAMONDS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('bark', 0), c('bark', 1), c('bark', 2), c('bark', 3), c('roseGold', 0),
  c('steel', 0), c('steel', 1), c('steel', 2), c('steel', 3), c('steel', 4), c('azure', 0), c('azure', 1),
  c('heraldGold', 0), c('heraldGold', 1), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const G0 = 14;
const G1 = 15;
const GL = 16;

/** The plumage roles per variant: back (dark → light), breast (shade, lit), head (shade, mid, lit). */
interface Plumage {
  readonly p: readonly [number, number, number, number];
  readonly breast: readonly [number, number];
  readonly head: readonly [number, number, number];
}
const HAWK: Plumage = { p: [2, 3, 4, 5], breast: [5, 6], head: [2, 3, 4] };
const FALCON: Plumage = { p: [7, 8, 9, 10], breast: [10, 11], head: [12, 12, 13] };

export type HawkPose = {
  /** Body offset (px) and pitch (degrees, + nose down) about its centre. */
  dx: number;
  dy: number;
  rot: number;
  /** Near wing: the arm's and the hand's angles (degrees in the body's frame: 0 forward, 90 up, 180 back). */
  w1: number;
  w2: number;
  /** Far wing (behind the body). */
  f1: number;
  f2: number;
  /** 0 spread → 1 shut along the back. */
  fold: number;
  /** The tail's spread (px either side at its tip). */
  tail: number;
  /** 0 tucked → 1 talons thrown forward and down. */
  legs: number;
  /** The head's offset (px, body frame). */
  head: readonly number[];
  /** The eye shut (hurt, death). */
  shut: boolean;
  glint: boolean;
  /** Px of speed streak behind it (the stoop), 0 = none. */
  streak: number;
};

const BASE: HawkPose = { dx: 0, dy: 0, rot: 0, w1: 136, w2: 158, f1: 128, f2: 150, fold: 0, tail: 1.2, legs: 0, head: [0, 0], shut: false, glint: false, streak: 0 };
const C = [19, 22] as const;
const SHOULDER = { near: [19.8, 20.2], far: [20.8, 19.6] } as const;

function frame(p: HawkPose) {
  const a = rad(p.rot);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const ox = C[0] + p.dx;
  const oy = C[1] + p.dy;
  const to = (x: number, y: number): [number, number] => {
    const dx = x - C[0];
    const dy = y - C[1];
    return [ox + dx * ca - dy * sa, oy + dx * sa + dy * ca];
  };
  const from = (x: number, y: number): [number, number] => {
    const dx = x - ox;
    const dy = y - oy;
    return [C[0] + dx * ca + dy * sa, C[1] - dx * sa + dy * ca];
  };
  const inBody = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    return s(u, v);
  };
  return { to, from, inBody };
}

/** The side the trailing edge fans toward from a bone at angle `a` (degrees): always back toward the tail. */
const trail = (a: number): number => (Math.sin(rad(a - 180)) > 0.05 ? -1 : 1);

function paint(p: HawkPose, pl: Plumage): string[] {
  const cv = new Canvas(W, H);
  const { to, from, inBody } = frame(p);
  const [P0, P1, P2, P3] = pl.p;
  /** One wing from its shoulder (body frame), its parts painted back to front. */
  const wing = (sh: readonly [number, number], a1: number, a2: number, near: boolean, scale: number): void => {
    const f = p.fold;
    const [wx, wy] = polar(sh[0], sh[1], a1, 7.2 * scale * (1 - 0.3 * f));
    const hand = 9.4 * scale * (1 - 0.45 * f);
    const s2 = trail(a2);
    const s1 = trail(a1);
    // The secondaries: a row of barred feathers hanging off the arm's trailing edge.
    for (let k = 0; k < 5; k++) {
      const t = 0.3 + k * 0.175;
      const bx = sh[0] + (wx - sh[0]) * t;
      const by = sh[1] + (wy - sh[1]) * t;
      const [ex, ey] = polar(bx, by, a1 + s1 * (70 + 6 * k), 5.4 * scale * (1 - 0.55 * f) * (1 - 0.06 * k));
      const col = near ? (k % 2 ? P1 : P2) : k % 2 ? P0 : P1;
      cv.part(inBody(sdf.capsule(bx, by, ex, ey, 1.25, 0.75)), (l: Lit) => (l.light > 0.7 && near ? P2 : col), { depth: 1 });
    }
    // The primaries: a fan off the wrist, the leading one longest; dark, their leading edges catching the light.
    for (let k = 4; k >= 0; k--) {
      const [bx, by] = polar(wx, wy, a2, hand * 0.12 * k);
      const [ex, ey] = polar(wx, wy, a2 + s2 * (k * (14 - 9 * f)), hand * (1 - 0.1 * k));
      cv.part(inBody(sdf.capsule(bx, by, ex, ey, 1.1, 0.6)), (l: Lit) => (near && k === 0 && l.light > 0.5 ? P1 : P0), { depth: 1 });
    }
    // The coverts: the lit leading edge from the shoulder to the wrist.
    const [hx, hy] = polar(wx, wy, a2, hand * 0.3);
    cv.part(inBody(sdf.smooth(1, sdf.capsule(sh[0], sh[1], wx, wy, 2.3 * scale, 1.6 * scale), sdf.capsule(wx, wy, hx, hy, 1.4 * scale, 1.0))), near ? ramp([P1, P2, P3], { rim: P3, cuts: [0.32, 0.66] }) : ramp([P0, P1], { cuts: [0.6] }), { depth: 1.4, contour: near ? P0 : 0 });
  };

  wing(SHOULDER.far, p.f1, p.f2, false, 0.88);
  // The tail: a fan behind the body, barred near its tip.
  const t = p.tail;
  cv.part(inBody(sdf.poly([[14.8, 20.6], [7.4, 21.4 - t], [6.6, 22.4], [7.4, 23.4 + t * 0.6], [14.6, 23.6]])), (l: Lit) => {
    const [u] = from(l.x + 0.5, l.y + 0.5);
    if (u < 8.2) return P0;
    if (u > 9.6 && u < 10.6) return P0;
    return l.light > 0.55 ? P2 : P1;
  }, { depth: 1.4 });
  // The talons: tucked under the belly, or thrown forward and down to strike.
  const L = p.legs;
  const [kx, ky] = [20.6 + 1.2 * L, 24.6 + 0.6 * L];
  const [fx, fy] = [20.8 + 4.6 * L, 25.6 + 3.2 * L];
  if (L > 0.15) {
    cv.part(inBody(sdf.capsule(19.8, 23.6, kx, ky, 1.4, 1.1)), (l: Lit) => (l.light > 0.55 ? pl.breast[1] : pl.breast[0]), { depth: 1 });
    cv.part(inBody(sdf.capsule(kx, ky, fx, fy, 0.7, 0.6)), () => G0, { depth: 1 });
  }
  // The body: the back, the pale breast under it.
  const bodyS = sdf.smooth(1.4, sdf.ellipse(18.4, 22.1, 6.2, 3.4, rad(-6)), sdf.ellipse(22.0, 22.7, 3.4, 3.0));
  cv.part(inBody(bodyS), (l: Lit) => {
    const [u, v] = from(l.x + 0.5, l.y + 0.5);
    const breast = v > 22.2 + (19 - u) * 0.18 && u > 15.6;
    if (breast) return l.light > 0.5 ? pl.breast[1] : pl.breast[0];
    // The barred back: darker bars across the mantle.
    if (u < 21 && Math.floor(u * 0.62) % 2 === 0 && l.light < 0.8) return P1;
    return l.light > 0.62 ? P3 : P2;
  }, { depth: 2.6 });
  // The head: a round dark cap on a short neck, the hooked gold beak.
  const hx = 25.1 + (p.head[0] ?? 0);
  const hy = 19.6 + (p.head[1] ?? 0);
  const [h0, h1, h2] = pl.head;
  const headId = cv.part(inBody(sdf.smooth(1.2, sdf.circle(hx, hy, 2.7), sdf.capsule(22.6, 21.4, hx - 0.6, hy + 0.8, 2.0, 1.8))), (l: Lit) => {
    const [, v] = from(l.x + 0.5, l.y + 0.5);
    if (v > hy + 1.0) return l.light > 0.5 ? pl.breast[1] : pl.breast[0];
    return l.rim > 0.6 && l.d > -1.1 ? h2 : l.light > 0.55 ? h1 : h0;
  }, { depth: 2, contour: h0 });
  cv.part(inBody(sdf.poly([[hx + 1.8, hy - 1.0], [hx + 4.4, hy - 0.2], [hx + 4.4, hy + 1.6], [hx + 2.0, hy + 1.4]])), (l: Lit) => (l.light > 0.45 ? G1 : G0), { depth: 1 });
  // Tucked talons: a gold glint under the belly.
  if (L <= 0.15) {
    const [ux, uy] = to(20.6, 25.4);
    cv.set(Math.floor(ux), Math.floor(uy), G0);
    cv.set(Math.floor(ux) + 1, Math.floor(uy), G1);
  }
  wing(SHOULDER.near, p.w1, p.w2, true, 1);
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The beak's hook, the talons' points, the eye.
  const [bkx, bky] = to(hx + 4.2, hy + 1.8);
  cv.set(Math.floor(bkx), Math.floor(bky), O);
  if (L > 0.15) {
    const [tx, ty] = to(fx + 0.8, fy + 0.6);
    cv.set(Math.floor(tx), Math.floor(ty), G1).set(Math.floor(tx) + 1, Math.floor(ty), O).set(Math.floor(tx) - 1, Math.floor(ty) + 1, O);
  }
  const [ex, ey] = to(hx + 1.0, hy - 0.4);
  const EX = Math.floor(ex);
  const EY = Math.floor(ey);
  if (cv.own[EY * W + EX] === headId) cv.set(EX, EY, p.shut ? O : G1).set(EX - 1, EY, O);
  if (p.glint) {
    const [gx, gy] = to(hx + 4.6, hy + 0.4);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) cv.set(Math.floor(gx) + dx, Math.floor(gy) + dy, dx === 0 && dy === 0 ? GL : 11);
    if (L > 0.15) {
      const [tx, ty] = to(fx + 1.4, fy + 0.4);
      cv.set(Math.floor(tx), Math.floor(ty), GL);
    }
  }
  // The stoop's streaks: pale lines trailing up and back from its back.
  if (p.streak > 0)
    for (const [ox, oy, k] of [[-1, -3.4, 1], [3, -2.4, 0.7], [-4, 0, 0.8]] as const) {
      const [sx, sy] = to(C[0] + ox, C[1] + oy);
      const ang = rad(180 - p.rot);
      const n = Math.round(p.streak * k);
      for (let i = 2; i < n + 2; i += i > n * 0.6 ? 2 : 1) {
        const X = Math.floor(sx + Math.cos(ang) * i);
        const Y = Math.floor(sy - Math.sin(ang) * i);
        if (cv.get(X, Y) === 0) cv.set(X, Y, i < 4 ? 10 : 9);
      }
    }
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];

/** A wingbeat at phase t (0 top of the upstroke): the arm sweeps, the hand lags it, the wing folds on the way up. */
function beat(t: number, depth = 1, base: HawkPose = BASE): HawkPose {
  const s = Math.sin(TAU * t);
  const arm = 158 - 66 * depth * Math.cos(TAU * t);
  const hand = arm - 26 * s;
  return {
    ...base,
    w1: arm,
    w2: hand,
    f1: arm - 10,
    f2: hand - 12,
    fold: 0.4 * Math.max(0, -s),
    dy: base.dy + Math.round(-1.2 * Math.sin(TAU * (t - 0.12))),
    tail: base.tail + 0.4 * Math.cos(TAU * t),
  };
}

function clipsFor(pl: Plumage, falcon: boolean): Record<string, Clip> {
  const draw = (q: HawkPose): string[] => paint(q, pl);
  const idle = frames(6).map((t) => {
    const s = Math.sin(TAU * t);
    return draw({ ...BASE, w1: 136 + 4 * s, w2: 158 + 7 * Math.sin(TAU * t - 0.6), f1: 128 + 4 * s, f2: 150 + 6 * s, dy: Math.round(0.6 * s), tail: 1.2 + 0.4 * s, rot: -2 * s });
  });
  const move = frames(8).map((t) => draw(beat(t)));

  // The tell: it brakes and mantles over Nil, the wings sweeping up and spreading, the tail fanned, the head dropped,
  // the talons swinging forward; hovering on short beats, the glint on the last frame.
  const MANTLE: Key<HawkPose>[] = [
    { at: 0, pose: {} },
    { at: 0.25, pose: { w1: 100, w2: 112, f1: 96, f2: 106, tail: 2.6, rot: -14, legs: 0.4, head: [0.4, 0.4] }, ease: ease.out },
    { at: 0.55, pose: { w1: 82, w2: 70, f1: 80, f2: 68, tail: 3.2, rot: -18, legs: 0.85, head: [0.6, 0.8] }, ease: ease.inOut },
    { at: 0.8, pose: { w1: 88, w2: 84, f1: 84, f2: 80, tail: 3.0, rot: -16, legs: 1 }, ease: ease.inOut },
    { at: 1, pose: { w1: 78, w2: 66, f1: 76, f2: 64, rot: -18, glint: true } },
  ];
  const windup = sample(BASE, MANTLE, frames(8, true)).map(draw);

  // The stoop: the wings shut along the back, pitched beak-first, the tips shivering, speed streaks behind.
  const STOOP: HawkPose = { ...BASE, rot: 48, w1: 186, w2: 196, f1: 182, f2: 192, fold: 0.85, tail: 0.3, legs: 0, head: [0.4, 0.2] };
  const attack = frames(4).map((t, i) => draw({ ...STOOP, w2: 196 + 4 * Math.sin(TAU * t), f2: 192 - 3 * Math.sin(TAU * t), tail: 0.3 + 0.3 * (i % 2), streak: i % 2 ? 9 : 12 }));

  // Out of the dive: the wings flare open to brake, the talons swing through, the nose comes up.
  const PULL: Key<HawkPose>[] = [
    { at: 0, pose: { ...STOOP, streak: 6 } },
    { at: 0.35, pose: { rot: 10, w1: 120, w2: 128, f1: 114, f2: 122, fold: 0.1, tail: 2.6, legs: 0.9, streak: 0 }, ease: ease.out },
    { at: 1, pose: { rot: -16, w1: 96, w2: 88, f1: 92, f2: 84, fold: 0, tail: 2.2, legs: 0.3 }, ease: ease.inOut },
  ];
  const pullout = sample(BASE, PULL, frames(4, true)).map(draw);
  // The climb (the punish window): deep, labouring beats, nose up, the talons trailing.
  const recover = frames(8).map((t) => draw(beat(t, 1.25, { ...BASE, rot: -14, legs: 0.3, tail: 1.8 })));

  // Death: struck, it tumbles, the wings crumpling, and drops.
  const DEATH: Key<HawkPose>[] = [
    { at: 0, pose: { rot: -24, w1: 100, w2: 128, f1: 92, f2: 118, tail: 2.8, legs: 0.6, shut: true, head: [-0.4, -0.4] } },
    { at: 0.25, pose: { rot: 30, dy: 1, w1: 200, w2: 236, f1: 120, f2: 150, fold: 0.3, tail: 2 }, ease: ease.out },
    { at: 0.5, pose: { rot: 80, dy: 2.4, w1: 140, w2: 112, f1: 210, f2: 240, fold: 0.5 }, ease: ease.inOut },
    { at: 0.75, pose: { rot: 130, dy: 4, w1: 210, w2: 250, f1: 160, f2: 190, fold: 0.7, legs: 1 }, ease: ease.in },
    { at: 1, pose: { rot: 160, dy: 5.4, w1: 190, w2: 214, f1: 176, f2: 196, fold: 0.9, tail: 1 }, ease: ease.in },
  ];
  const death = sample(BASE, DEATH, frames(6, true)).map(draw);
  const out: Record<string, Clip> = { idle, move, windup, attack, pullout, recover, death };
  if (falcon) {
    // The skim: level along the ground at Nil's height, the wings half-shut, the talons out.
    out['skim'] = frames(4).map((t) => draw({ ...BASE, rot: 4, w1: 168 + 3 * Math.sin(TAU * t), w2: 180 + 5 * Math.sin(TAU * t - 0.8), f1: 160, f2: 174, fold: 0.45, tail: 0.6, legs: 1, streak: 7 + (t > 0.4 ? 2 : 0) }));
  }
  return out;
}

const clips: Record<string, Clip> = {};
for (const [k, v] of Object.entries(clipsFor(HAWK, false))) clips[k] = v;
for (const [k, v] of Object.entries(clipsFor(FALCON, true))) clips[`${k}Falcon`] = v;
// Hurt (one for both: the framework plays `hurt`, under the white flash): ruffled, knocked back, the eye shut.
const HURT: Key<HawkPose>[] = [
  { at: 0, pose: { rot: -26, dx: -1, w1: 104, w2: 136, f1: 96, f2: 124, tail: 3, legs: 0.5, shut: true, head: [-0.5, -0.3] } },
  { at: 0.5, pose: { rot: -14, dx: -0.6, w1: 124, w2: 146, f1: 116, f2: 136, tail: 2.2, legs: 0.3, shut: true }, ease: ease.out },
  { at: 1, pose: { rot: -4, dx: 0, w1: 142, w2: 160, f1: 134, f2: 152, tail: 1.4, legs: 0 }, ease: ease.inOut },
];
clips['hurt'] = sample(BASE, HURT, frames(3, true)).map((q) => paint(q, HAWK));

const sheet: GridSheet = { id: 'diamonds-war-hawk', palette, frameW: W, frameH: H, clips };

export default sheet;
