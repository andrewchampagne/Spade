/**
 * Knight-Errant (DESIGN_BIBLE §13.4, the ♦ elite, L 28×52; P3-DI-T28 redrawn as a man and re-animated on the kit, the
 * user: "change the knights so theyre more human"): a wandering champion, bare-headed (dark hair and a short beard, a
 * gold circlet on his brow, rose-gold skin with a bark shade, an eye under a dark brow, a nose), in steel plate
 * under a crimson surcoat with a gold lozenge, a torn crimson half-cape from his shoulders, a heater shield on his
 * far arm (crimson field, steel rim, a gold lozenge) and an arming sword. 112×68 frames, the soles on the bottom
 * row, facing right, the body's centre on column 44 (the def's `origin.x` = W / 2 − 44 = 12): the room in front is the
 * slashes' and the thrusts'. One look (the Elite stays unique).
 *
 * Each frame is painted from a pose (`KePose`) with the animation kit (`assets/core/animkit.ts`), as the Squire and the
 * Shieldbearer are: the cape behind, two-bone legs and arms (the far ones a shade darker), the shield on the far hand,
 * the surcoat, gorget, face, hair and circlet leaning and crouching over the hips; the sword on its own layer under the
 * near hand; then the 1-px outline (pale blue on the parry's flash frames), the eye, the slash smears and the glints.
 * Clips, fitted to the brain's stages (120 Hz ticks; the def's fps): idle 6 (breath, the cape stirring), move 8 (a
 * walk, guard up), windup 6 (the combo's draw: the sword taken back low behind him, the glint on its point on the last
 * frame, from tick 55 of 60), slash1 3 (the rising cut), slashBack 3 (wound up over the shoulder), slash2 3 (the cross
 * cut), slashBack2 3 (raised overhead), slash3 3 (the overhead, a lunge), each slash's smear on its first two frames
 * (10 live ticks, 16 between); parry 4 (the blue stance: his steel turned azure, the blade upright before his face, a
 * pale-blue flash on frames 1 and 3), parried 2 (the blade swept aside by the clang, still blue), thrust 3 (the lunge:
 * the riposte and the Oath's dashes), brace 6 (the shield charge's windup: the shield up, the lozenge's glint on the
 * last frame, from tick 67 of 72), charge 6 (a run behind the shield), reel 6 (thrown back off a wall, dazed; within
 * 120), oath 6 (the Oath: the blade raised in salute, then chambered at the hip, the point's glint from tick 50 of 54),
 * recover 5 (winded, the point low, the guard back up: within the shortest of its stages, 36 ticks), kneel 4 (down on
 * one knee, the sword planted), hurt 2, death 6 (struck, to his knees, the sword falling, face down; within 40).
 * `attack` (the required clip) is the cross cut. 16 colours: `DIAMONDS` steel ×4, crimson ×2, rose-gold (the skin),
 * herald gold (circlet, lozenges, hilt), bark ×3 (hair and beard, the grip, the skin's and the gold's shade), azure ×2
 * + the pale blue of the parry (`TABLE` room light), ink and the glint.
 */
import { DIAMONDS, TABLE, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, ramp, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 112;
const H = 68;
const G = 68;
const r = DIAMONDS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('steel', 1), c('steel', 2), c('steel', 3), c('steel', 4),
  c('foliage', 1), c('foliage', 2), c('roseGold', 0), c('heraldGold', 1), c('bark', 1), c('bark', 2),
  c('bark', 3), c('azure', 0), c('azure', 1), TABLE.ramps['room']![2]!, UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const S1 = 2;
const S2 = 3;
const S3 = 4;
const S4 = 5;
const CD = 6;
const CR = 7;
const SK = 8;
const RG = 9;
const B1 = 10;
const B2 = 11;
const B3 = 12;
const A0 = 13;
const A1 = 14;
const PB = 15;
const GL = 16;

export type KePose = {
  /** Whole-body offset (px); the upper body's lean about the hips (degrees, + forward) and the hips' drop (px). */
  bx: number;
  by: number;
  lean: number;
  crouch: number;
  head: readonly number[];
  /** Near and far foot: [dx from rest, lift] (px). */
  nf: readonly number[];
  ff: readonly number[];
  /** The far (shield) hand's target and the near (sword) hand's (frame px, moved with the body), the sword's angle (0 forward, 90 up). */
  sh: readonly number[];
  wh: readonly number[];
  wa: number;
  /** A slash's smear: the arc swept from this angle to `wa` (degrees); [] = none. A thrust's streak behind the point (px). */
  arc: readonly number[];
  streak: number;
  /** Glints: on the sword's point, on the shield's lozenge. */
  glint: boolean;
  sglint: boolean;
  /** The parry: steel turned azure; the pale-blue flash round him. */
  blue: boolean;
  flash: boolean;
  /** The cape blown back (0–1) and its sway (px). */
  flow: number;
  sway: number;
  /** A dropped sword [hilt x, hilt y, angle]; [] = held. */
  loose: readonly number[];
};

const BASE: KePose = {
  bx: 0, by: 0, lean: 3, crouch: 0, head: [0, 0], nf: [0, 0], ff: [0, 0], sh: [50.6, 37.4], wh: [50.8, 41.6], wa: 62,
  arc: [], streak: 0, glint: false, sglint: false, blue: false, flash: false, flow: 0, sway: 0, loose: [],
};

// ---- The body's frame (frame px before the pose).
const HIP = [44, 44] as const;
const HIPS = { near: [45.4, 44.4], far: [42.6, 44.2] } as const;
const FEET = { near: 47.5, far: 40.5 } as const;
const LEG = [11.6, 11.6] as const;
const ARM = [7.4, 7.2] as const;
const SHOULDER = { near: [42.6, 28.6], far: [46.2, 28.0] } as const;
const FACE = { cx: 46.4, cy: 20.6 };
/** The sword: the blade's length past the guard; the hand on the grip this far behind the guard. */
const BLADE = 22;
const GUARD = 2.6;

const steelNear = ramp([S2, S3], { rim: S4, cuts: [0.5] });
const steelFar = ramp([S1, S2], { cuts: [0.72] });
const cape = ramp([CD, CR], { cuts: [0.66] });

function body(p: KePose) {
  const a = rad(p.lean);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const ox = HIP[0] + p.bx;
  const oy = HIP[1] + p.crouch + p.by;
  const to = (x: number, y: number): [number, number] => {
    const dx = x - HIP[0];
    const dy = y - HIP[1];
    return [ox + dx * ca - dy * sa, oy + dx * sa + dy * ca];
  };
  const from = (x: number, y: number): [number, number] => {
    const dx = x - ox;
    const dy = y - oy;
    return [HIP[0] + dx * ca + dy * sa, HIP[1] - dx * sa + dy * ca];
  };
  const inBody = (s: Sdf): Sdf => (x, y) => s(...from(x, y));
  return { to, from, inBody };
}

/** The sword on its own layer, the hand on the grip at (hx, hy), the blade along `ang`. */
function swordLayer(hx: number, hy: number, ang: number): { cv: Canvas; tip: [number, number]; ux: number; uy: number } {
  const cv = new Canvas(W, H);
  const ux = Math.cos(rad(ang));
  const uy = -Math.sin(rad(ang));
  const sx = -uy;
  const sy = ux;
  const at = (t: number): [number, number] => [hx + ux * t, hy + uy * t];
  const g = at(GUARD);
  const tip = at(GUARD + BLADE);
  const near = at(GUARD + BLADE - 3);
  cv.part(sdf.capsule(...at(-3.2), ...at(GUARD - 0.6), 0.9, 0.9), (l: Lit) => (l.light > 0.5 ? B3 : B2), { depth: 0.8 });
  cv.part(sdf.smooth(0.5, sdf.capsule(...g, ...near, 1.25, 1.0), sdf.poly([[near[0] + sx * 1.1, near[1] + sy * 1.1], [tip[0], tip[1]], [near[0] - sx * 1.1, near[1] - sy * 1.1]])), (l: Lit) => (l.rim > 0.45 || l.light > 0.62 ? S4 : S3), { depth: 1 });
  cv.line(g[0] + sx * 0.4, g[1] + sy * 0.4, tip[0], tip[1], S4);
  cv.part(sdf.capsule(g[0] + sx * 3, g[1] + sy * 3, g[0] - sx * 3, g[1] - sy * 3, 0.95, 0.95), (l: Lit) => (l.light > 0.5 ? RG : B3), { depth: 1 });
  const pm = at(-3.8);
  cv.part(sdf.circle(pm[0], pm[1], 1.4), (l: Lit) => (l.light > 0.5 ? RG : B3), { depth: 1 });
  return { cv, tip, ux, uy };
}

/** The heater shield centred at (cx, cy): its shape and its lozenge's centre. */
function shield(cv: Canvas, cx: number, cy: number): [number, number] {
  const s = sdf.smooth(1, sdf.box(cx, cy - 4.4, 5.2, 3.6, 0, 1.4), sdf.poly([[cx - 5.2, cy - 2], [cx + 5.2, cy - 2], [cx, cy + 9.6]]));
  cv.part(s, (l: Lit) => {
    if (l.d > -1.05) return l.rim > 0.5 || l.light > 0.62 ? S4 : S3;
    const q = Math.abs(l.x + 0.5 - cx) / 2.4 + Math.abs(l.y + 0.5 - (cy - 1.4)) / 3.6;
    if (q < 1) return l.x + 0.5 - cx - (l.y + 0.5 - cy + 1.4) * 0.4 > -0.2 ? RG : B3;
    return l.light > 0.56 ? CR : CD;
  }, { depth: 3.2, contour: O });
  return [cx, cy - 1.4];
}

function paint(p: KePose): string[] {
  const cv = new Canvas(W, H);
  const { to, from, inBody } = body(p);
  const lift = (x: number, y: number): [number, number] => [x + p.bx, y + p.by + p.crouch];
  const leg = (hip: readonly [number, number], foot: number, f: readonly number[], shade: (l: Lit) => number, contour?: number): void => {
    const [hx, hy] = to(hip[0], hip[1]);
    const ax = foot + (f[0] ?? 0) + p.bx * 0.5;
    const ay = G - 2 - (f[1] ?? 0);
    const k = ik(hx, hy, ax, ay, LEG[0], LEG[1], -1);
    cv.part(sdf.smooth(1.2, sdf.capsule(hx, hy, k.jx, k.jy, 3.0, 2.4), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 2.4, 1.8), sdf.circle(k.jx + 0.3, k.jy, 2.4)), shade, { depth: 2.4, ...(contour ? { contour } : {}) });
    cv.part(sdf.capsule(k.ex - 1.2, k.ey + 0.6, k.ex + 3.6, k.ey + 1.1 - (f[1] ?? 0) * 0.15, 1.6, 1.0), shade, { depth: 1.4 });
  };
  const arm = (sh: readonly [number, number], hand: readonly number[]): ReturnType<typeof ik> & { sx: number; sy: number } => {
    const [sx, sy] = to(sh[0], sh[1]);
    const [hx, hy] = lift(hand[0] ?? 0, hand[1] ?? 0);
    return { ...ik(sx, sy, hx, hy, ARM[0], ARM[1], 1), sx, sy };
  };
  const paintArm = (k: ReturnType<typeof arm>, shade: (l: Lit) => number, contour?: number): void => {
    cv.part(sdf.smooth(1, sdf.capsule(k.sx, k.sy, k.jx, k.jy, 2.4, 2.0), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 2.0, 1.7), sdf.circle(k.ex, k.ey, 2.0)), shade, { depth: 2, ...(contour ? { contour } : {}) });
  };
  // ---- Behind: the cape, the far leg, the far arm and the shield on it.
  {
    const f = p.flow;
    const w = p.sway;
    const capeShape = sdf.smooth(1.4, sdf.poly([[39.6, 26.2], [45.2, 26.4], [44.6, 31], [40.4 - 6 * f + w, 49 - 9 * f], [33.6 - 9 * f + w * 1.4, 47.6 - 8 * f]]));
    // Torn: two notches out of its hem.
    const torn = sdf.union(sdf.circle(37.4 - 7.6 * f + w * 1.2, 48.8 - 8.6 * f, 1.4), sdf.circle(35 - 8.6 * f + w * 1.3, 47.6 - 8 * f, 1.0));
    cv.part(inBody(sdf.sub(capeShape, torn)), cape, { depth: 2.4 });
  }
  leg(HIPS.far, FEET.far, p.ff, steelFar);
  const fk = arm(SHOULDER.far, p.sh);
  paintArm(fk, steelFar);
  const lz = shield(cv, fk.ex + 1.8, fk.ey + 1.2);
  // ---- In front: the near leg, the surcoat, the gorget, the face, hair and circlet.
  leg(HIPS.near, FEET.near, p.nf, steelNear, O);
  const coat = sdf.smooth(1.6, sdf.box(44.4, 33.6, 5.4, 6.8, 0, 3), sdf.poly([[38.8, 38], [50, 38], [51.8, 50], [37.2, 49.4]]));
  cv.part(inBody(coat), (l: Lit) => {
    const [u, w] = from(l.x + 0.5, l.y + 0.5);
    if (w > 40.4 && w < 41.9) return u > 47.2 && u < 49 ? RG : B1;
    const q = Math.abs(u - 44.6) / 2.6 + Math.abs(w - 33.4) / 3.4;
    if (q < 1) return u > 44.5 ? RG : B3;
    if (w > 47.6) return l.light > 0.4 ? CR : CD;
    return l.light > 0.5 || (l.rim > 0.7 && l.d > -1.1) ? CR : CD;
  }, { depth: 3.6, contour: O });
  const hx = p.head[0] ?? 0;
  const hy = p.head[1] ?? 0;
  const fx = FACE.cx + hx;
  const fy = FACE.cy + hy;
  // The gorget and pauldron line under the jaw.
  cv.part(inBody(sdf.smooth(1, sdf.box(44.2 + hx * 0.4, 26.4 + hy * 0.4, 3.4, 1.9, 0, 1.2), sdf.capsule(40.8, 28.4, 47.8, 27.6, 1.6, 1.4))), steelNear, { depth: 1.6, contour: S1 });
  cv.part(inBody(sdf.smooth(0.7, sdf.ellipse(fx, fy, 3.4, 3.9), sdf.capsule(fx + 2.9, fy - 0.4, fx + 4.2, fy + 0.6, 0.8, 0.6))), (l: Lit) => {
    const [u, w] = from(l.x + 0.5, l.y + 0.5);
    if (w > fy + 1.5 && u < fx + 3.4 && !(w < fy + 2.6 && u > fx + 1.6)) return l.light > 0.45 ? B2 : B1;
    return l.light > 0.3 || w < fy ? SK : B3;
  }, { depth: 2.2 });
  // The hair: over the crown and down the back of the head to the nape; the circlet across the brow.
  cv.part(inBody(sdf.sub(sdf.smooth(0.8, sdf.ellipse(fx - 1.0, fy - 1.8, 4.2, 3.8), sdf.capsule(fx - 3.2, fy - 1, fx - 3.4, fy + 3.2, 1.8, 1.4)), sdf.box(fx + 3.4, fy + 1.8, 4.4, 3.6))), (l: Lit) => (l.light > 0.62 ? B3 : l.light > 0.4 ? B2 : B1), { depth: 2 });
  {
    const [ax, ay] = to(fx - 4.8, fy - 2.0);
    const [bx2, by2] = to(fx + 3.0, fy - 3.0);
    cv.line(ax, ay, bx2, by2, RG);
  }
  // The sword arm's reach for the grip (painted after the blade, over it).
  const nk = arm(SHOULDER.near, p.wh);
  cv.tidy({ spurs: false });
  // ---- The sword (behind the near arm; a dropped one lies over everything), then the near arm and its pauldron.
  const loose = p.loose.length === 3;
  const sw = loose ? swordLayer(p.loose[0]!, p.loose[1]!, p.loose[2]!) : swordLayer(nk.ex, nk.ey, p.wa);
  for (let i = 0; i < W * H; i++) {
    const v = sw.cv.px[i]!;
    if (!v) continue;
    cv.px[i] = v;
    cv.own[i] = -1;
  }
  paintArm(nk, steelNear, S1);
  const [psx, psy] = to(SHOULDER.near[0], SHOULDER.near[1]);
  cv.part(sdf.circle(psx + 0.3, psy - 0.1, 3.1), steelNear, { depth: 2.2, contour: S1 });
  // The parry: steel turned azure (the tell), the flash a pale-blue outline.
  if (p.blue)
    for (let i = 0; i < W * H; i++) {
      const v = cv.px[i]!;
      if (v === S1 || v === S2) cv.px[i] = A0;
      else if (v === S3) cv.px[i] = A1;
      else if (v === S4) cv.px[i] = PB;
    }
  cv.outline(p.flash ? PB : O);
  // The eye under a dark brow.
  {
    const [ex, ey] = to(fx + 1.9, fy - 0.4);
    const X = Math.floor(ex);
    const Y = Math.floor(ey);
    if ([SK, B3].includes(cv.get(X, Y))) cv.set(X, Y, O);
    if ([SK, B3].includes(cv.get(X - 1, Y - 1))) cv.set(X - 1, Y - 1, B1);
    if ([SK, B3].includes(cv.get(X, Y - 1))) cv.set(X, Y - 1, B1);
  }
  // A slash's smear: the arc the blade swept, thinning and breaking toward where it began.
  if (!loose && p.arc.length === 1) {
    const a0 = p.arc[0]!;
    const a1 = p.wa;
    const lo = Math.min(a0, a1);
    const hi = Math.max(a0, a1);
    const r0 = GUARD + 5;
    const r1 = GUARD + BLADE + 1;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (cv.get(x, y) !== 0) continue;
        const dx = x + 0.5 - nk.ex;
        const dy = y + 0.5 - nk.ey;
        const rr = Math.hypot(dx, dy);
        if (rr < r0 || rr > r1) continue;
        let ang = (Math.atan2(-dy, dx) * 180) / Math.PI;
        while (ang < lo - 180) ang += 360;
        while (ang > lo + 180) ang -= 360;
        if (ang < lo || ang > hi) continue;
        const age = Math.abs(ang - a1) / Math.max(1, hi - lo);
        const inner = (rr - r0) / (r1 - r0);
        if (inner < age * 0.8) continue;
        if (age > 0.55 && (x + y) % 2) continue;
        cv.set(x, y, inner > 0.7 && age < 0.5 ? S4 : age < 0.7 ? S3 : S2);
      }
  }
  // A thrust's streak: pale lines behind the point along the blade.
  if (!loose && p.streak > 0) {
    const n = Math.round(p.streak);
    for (const side of [-1, 1]) {
      const ox = -sw.uy * side * 2;
      const oy = sw.ux * side * 2;
      for (let k = 3; k <= n; k++) {
        if (k > n * 0.5 && (k + (side > 0 ? 1 : 0)) % 2) continue;
        const x = Math.floor(sw.tip[0] - sw.ux * k + ox);
        const y = Math.floor(sw.tip[1] - sw.uy * k + oy);
        if (cv.get(x, y) === 0 || cv.get(x, y) === O) cv.set(x, y, k < n * 0.4 ? S4 : S3);
      }
    }
  }
  const star = (X: number, Y: number): void => {
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : S4);
  };
  if (p.glint && !loose) star(Math.floor(sw.tip[0]), Math.floor(sw.tip[1]));
  if (p.sglint) star(Math.floor(lz[0]), Math.floor(lz[1]));
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];
const draw = (q: KePose): string[] => paint(q);
const SH = BASE.sh;
const WH = BASE.wh;

/** A foot through a stride: planted and sliding back for `duty`, then lifted and swung forward. */
function stride(u0: number, len: number, lift: number, duty = 0.5): [number, number] {
  const u = ((u0 % 1) + 1) % 1;
  if (u < duty) return [len - 2 * len * (u / duty), 0];
  const s = (u - duty) / (1 - duty);
  return [-len + 2 * len * ease.inOut(s), Math.sin(s * Math.PI) * lift];
}

const idle = frames(6).map((t) => {
  const s = Math.sin(TAU * t);
  const b = 0.5 - 0.5 * Math.cos(TAU * t);
  return draw({ ...BASE, crouch: Math.round(b * 0.8), head: [0, b > 0.6 ? 0.4 : 0], wa: 62 + 1.5 * s, sh: [SH[0]!, SH[1]! + 0.4 * b], sway: 1.2 * s });
});

const move = frames(8).map((t) => {
  const s2 = Math.cos(TAU * t * 2);
  return draw({
    ...BASE,
    lean: 6,
    by: s2 > 0.3 ? 0 : -1,
    nf: stride(t, 4, 3),
    ff: stride(t + 0.5, 4, 3),
    sh: [SH[0]! + 0.6 * Math.sin(TAU * t), SH[1]!],
    wh: [WH[0]! - 0.8 * Math.sin(TAU * t), WH[1]! + (s2 > 0.3 ? 0 : -0.5)],
    wa: 58 - 3 * Math.sin(TAU * t),
    flow: 0.35,
    sway: 1.5 * Math.sin(TAU * t),
  });
});

// The combo's draw (6 frames over 60 ticks): a step back, the sword taken back low behind him; the glint at the end.
const windup = sample(BASE, [
  { at: 0, pose: {} },
  { at: 0.35, pose: { lean: -2, crouch: 1.4, ff: [-2.6, 0], wh: [44, 40], wa: 150, sh: [52, 36], sway: -1 }, ease: ease.out },
  { at: 0.75, pose: { lean: -6, crouch: 3, ff: [-3.4, 0], nf: [1.2, 0], wh: [37.6, 45.6], wa: -152, sh: [53, 35.4], sway: -2, head: [-0.4, 0.6] }, ease: ease.inOut },
  { at: 1, pose: { lean: -7, crouch: 3.2, wh: [37.2, 46], wa: -150, glint: true, sway: -1.5 }, ease: ease.out },
] as Key<KePose>[], frames(6, true)).map(draw);

const lunge = { bx: 2.6, nf: [4.6, 0], ff: [-1, 0], crouch: 2 };
// The rising cut (3 frames over its 10 live ticks): low-behind up through the front to high; the smear, the follow-through.
const slash1 = [
  draw({ ...BASE, ...lunge, lean: 6, wh: [52, 42], wa: -40, arc: [-150], sh: [49, 37.6], flow: 0.5 }),
  draw({ ...BASE, ...lunge, lean: 9, wh: [55, 33], wa: 64, arc: [-40], sh: [48, 38], flow: 0.6, head: [0.4, -0.2] }),
  draw({ ...BASE, ...lunge, lean: 8, wh: [54.6, 31], wa: 80, sh: [48, 38], flow: 0.5 }),
];
// Wound up over the shoulder for the cross cut (16 ticks).
const slashBack = sample(BASE, [
  { at: 0, pose: { ...lunge, lean: 7, wh: [54.4, 31.4], wa: 84, sh: [48, 38], flow: 0.4 } },
  { at: 0.5, pose: { bx: 1.4, nf: [2.6, 0], crouch: 1.4, lean: 1, wh: [46, 27.6], wa: 140, sh: [50, 37.4], flow: 0.2 }, ease: ease.out },
  { at: 1, pose: { bx: 1, nf: [2, 0], crouch: 1.4, lean: -1, wh: [43.4, 27.6], wa: 158, sh: [51, 37], flow: 0.1 }, ease: ease.inOut },
] as Key<KePose>[], frames(3, true)).map(draw);
// The cross cut: from over the shoulder across the front, down.
const slash2 = [
  draw({ ...BASE, ...lunge, lean: 7, wh: [52, 31], wa: 60, arc: [158], sh: [48.4, 38], flow: 0.5 }),
  draw({ ...BASE, ...lunge, lean: 11, wh: [56, 38.6], wa: -24, arc: [60], sh: [47.6, 38.6], flow: 0.6, head: [0.4, 0.2] }),
  draw({ ...BASE, ...lunge, lean: 10, wh: [55.6, 40], wa: -34, sh: [47.6, 38.6], flow: 0.5 }),
];
// Raised overhead for the last (16 ticks).
const slashBack2 = sample(BASE, [
  { at: 0, pose: { ...lunge, lean: 9, wh: [55.4, 40], wa: -36, sh: [47.6, 38.6], flow: 0.4 } },
  { at: 0.5, pose: { bx: 1.4, nf: [2.6, 0], crouch: 1, lean: 0, wh: [48, 24], wa: 80, sh: [50, 36], flow: 0.2, head: [0, -0.4] }, ease: ease.out },
  { at: 1, pose: { bx: 1, nf: [2.2, 0], crouch: 0.4, lean: -4, wh: [44.6, 20.6], wa: 112, sh: [51, 35], flow: 0.1, head: [-0.2, -0.6] }, ease: ease.inOut },
] as Key<KePose>[], frames(3, true)).map(draw);
// The overhead: a long arc from over the head down in front, a deep lunge.
const bigLunge = { bx: 4, nf: [6.4, 0], ff: [-1.6, 0], crouch: 3.4 };
const slash3 = [
  draw({ ...BASE, ...bigLunge, lean: 8, wh: [53, 22], wa: 50, arc: [116], sh: [48, 37], flow: 0.6 }),
  draw({ ...BASE, ...bigLunge, lean: 16, wh: [58, 41], wa: -52, arc: [50], sh: [47, 40], flow: 0.8, head: [0.6, 0.4] }),
  draw({ ...BASE, ...bigLunge, lean: 15, wh: [57.6, 43], wa: -62, sh: [47, 40], flow: 0.6, head: [0.5, 0.4] }),
];
// Recover (5 frames within 36 ticks): winded, the point low, then the guard back up.
const recover = sample(BASE, [
  { at: 0, pose: { ...lunge, lean: 12, wh: [55, 44], wa: -60, sh: [47, 41], head: [0.4, 0.8], flow: 0.3 } },
  { at: 0.35, pose: { bx: 1.6, nf: [3, 0], crouch: 2.6, lean: 10, wh: [53, 46], wa: -70, sh: [47, 42], head: [0.4, 1.1], flow: 0.1 }, ease: ease.out },
  { at: 1, pose: { bx: 0, nf: [0, 0], ff: [0, 0], crouch: 0, lean: 3, wh: [...WH], wa: 62, sh: [...SH], head: [0, 0], flow: 0 }, ease: ease.inOut },
] as Key<KePose>[], frames(5, true)).map(draw);

// The parry stance (the tell, a loop): the blade upright before his face, the shield raised, his steel azure; flashes.
const PARRY: KePose = { ...BASE, lean: -2, crouch: 1.6, ff: [-2.4, 0], nf: [1, 0], wh: [51.6, 32.4], wa: 96, sh: [52.6, 34], blue: true };
const parry = frames(4).map((t, i) => draw({ ...PARRY, crouch: 1.6 + (i % 2 ? 0.4 : 0), flash: i % 2 === 1, sway: Math.sin(TAU * t) }));
// Parried: the blade swept aside by the clang, then steadied for the riposte.
const parried = [
  draw({ ...PARRY, lean: -6, wh: [49, 31], wa: 140, sh: [51, 33.4], flash: true, head: [-0.4, 0] }),
  draw({ ...PARRY, lean: -3, wh: [48, 36.6], wa: 166, sh: [51.6, 34.6] }),
];
// The thrust (the riposte and the Oath's dashes): a full lunge, the blade level at chest height, the streak.
const thrust = [
  draw({ ...BASE, ...bigLunge, lean: 12, wh: [60.4, 41.6], wa: 1, streak: 18, sh: [44, 41], flow: 0.9 }),
  draw({ ...BASE, ...bigLunge, lean: 14, wh: [61.6, 42], wa: 0, streak: 8, sh: [43.4, 41.4], flow: 1 }),
  draw({ ...BASE, ...bigLunge, lean: 14, wh: [61.8, 42.2], wa: -1, sh: [43.4, 41.6], flow: 0.9 }),
];
// The shield charge's brace (6 frames over 72 ticks): the shield brought up before him, the sword back, set low; the
// lozenge's glint at the end.
const brace = sample(BASE, [
  { at: 0, pose: {} },
  { at: 0.4, pose: { lean: 4, crouch: 2, ff: [-2.6, 0], sh: [54, 34.4], wh: [42, 40], wa: 170, sway: -1 }, ease: ease.out },
  { at: 0.8, pose: { lean: 10, crouch: 3.6, ff: [-4, 0], nf: [1.6, 0], sh: [55.6, 33.6], wh: [38.6, 42], wa: -168, sway: -2, head: [0.3, 0.6] }, ease: ease.inOut },
  { at: 1, pose: { lean: 11, crouch: 3.8, sh: [55.8, 33.6], sglint: true }, ease: ease.out },
] as Key<KePose>[], frames(6, true)).map(draw);
// The charge: a run behind the shield, the cape streaming.
const charge = frames(6).map((t) => {
  const s2 = Math.cos(TAU * t * 2);
  return draw({ ...BASE, lean: 14, crouch: 2, by: s2 > 0.3 ? 0 : -1.4, nf: stride(t, 6, 4.6, 0.42), ff: stride(t + 0.5, 6, 4.6, 0.42), sh: [57.4, 34.6 + (s2 > 0.3 ? 0.4 : 0)], wh: [39.6, 42], wa: -166, flow: 1, sway: Math.sin(TAU * t * 2) });
});
// Reel (6 frames, then held, within 120 ticks): thrown back off the wall, the shield flung wide, a stumble, dazed; set again.
const reel = sample(BASE, [
  { at: 0, pose: { bx: -2, lean: -16, crouch: 1, head: [-1, -0.4], ff: [-3, 0], nf: [2, 2], sh: [54, 28], wh: [40, 36], wa: 128, flow: 0.6 } },
  { at: 0.25, pose: { bx: -3, lean: -10, crouch: 2.4, head: [-0.6, 0.4], ff: [-4.6, 0], nf: [-1, 0], sh: [50, 40], wh: [42, 42], wa: -100, flow: 0.3 }, ease: ease.out },
  { at: 0.5, pose: { bx: -3, lean: 8, crouch: 3, head: [0.6, 1.2], sh: [49, 43], wh: [48, 46], wa: -80, sway: 1.4 }, ease: ease.inOut },
  { at: 0.75, pose: { lean: 4, crouch: 2.4, head: [-0.4, 0.8], sway: -1.2 }, ease: ease.inOut },
  { at: 1, pose: { bx: -1.6, ff: [-2, 0], nf: [0, 0], lean: 3, crouch: 0.6, head: [0, 0], sh: [...SH], wh: [...WH], wa: 62, sway: 0 }, ease: ease.inOut },
] as Key<KePose>[], frames(6, true)).map(draw);
// The Oath (6 frames over 54 ticks): the blade raised before his face in salute, then chambered at the hip, the point
// forward; the glint at the end.
const oath = sample(BASE, [
  { at: 0, pose: { ...lunge, lean: 6, wh: [57, 42], wa: 2, sh: [46, 40] } },
  { at: 0.35, pose: { bx: 0.6, nf: [1, 0], crouch: 0.4, lean: 0, wh: [49.6, 27], wa: 92, sh: [50.6, 36.6], head: [0, -0.3] }, ease: ease.out },
  { at: 0.75, pose: { bx: -0.6, nf: [2.4, 0], ff: [-3, 0], crouch: 3.4, lean: 4, wh: [41.6, 42.4], wa: 4, sh: [52.6, 35], head: [0.2, 0.4], sway: -1.4 }, ease: ease.inOut },
  { at: 1, pose: { bx: -0.8, crouch: 3.6, lean: 5, wh: [41, 42.6], wa: 2, glint: true, sway: -1 }, ease: ease.out },
] as Key<KePose>[], frames(6, true)).map(draw);
// The kneel after the Oath (4 frames, then held): down on one knee, the sword's point planted before him, the head bowed.
const KNEEL = { crouch: 11, lean: 10, nf: [4.6, 0], ff: [-6.4, 4.6], wh: [53.4, 46], wa: -88, sh: [46, 50], head: [0.6, 1.4] };
const kneel = sample(BASE, [
  { at: 0, pose: { ...bigLunge, lean: 14, wh: [61.6, 42], wa: 0, sh: [43.4, 41.4], flow: 0.6 } },
  { at: 0.4, pose: { ...KNEEL, crouch: 8, lean: 14, head: [0.6, 1.6], flow: 0.3 }, ease: ease.out },
  { at: 1, pose: { ...KNEEL, bx: 2.6, flow: 0 }, ease: ease.inOut },
] as Key<KePose>[], frames(4, true)).map((q, i) => draw({ ...q, crouch: q.crouch + (i === 3 ? 0.4 : 0) }));
const hurt = sample(BASE, [
  { at: 0, pose: { lean: -12, crouch: 1, head: [-0.8, -0.2], ff: [-2, 0], sh: [52, 30], wh: [46, 34], wa: 110 } },
  { at: 1, pose: { lean: -4, crouch: 0.6, head: [-0.2, 0], ff: [-0.8, 0], sh: [51, 35], wh: [49, 39], wa: 76 }, ease: ease.out },
] as Key<KePose>[], frames(2, true)).map(draw);
// Death (6 frames within 40 ticks): struck back, down to his knees, the sword falling from his hand, face down.
const death = sample(BASE, [
  { at: 0, pose: { lean: -14, crouch: 1, head: [-0.8, -0.4], ff: [-2.4, 0], sh: [53, 29], wh: [45, 32], wa: 124, flow: 0.4 } },
  { at: 0.25, pose: { lean: 6, crouch: 8, nf: [3, 0], ff: [-3.6, 3.4], head: [0.4, 1], sh: [48, 46], wh: [53, 47], loose: [55, 52, 70], flow: 0.2 }, ease: ease.out },
  { at: 0.5, pose: { lean: 20, crouch: 13, nf: [2, 1], ff: [-5, 5], head: [0.6, 1.4], sh: [50, 54], wh: [55, 55], loose: [56, 64, 20] }, ease: ease.in },
  { at: 0.75, pose: { lean: 52, crouch: 17, nf: [-2, 2], ff: [-7, 4], sh: [56, 62], wh: [60, 62], loose: [56, 66.6, 2] }, ease: ease.in },
  { at: 1, pose: { lean: 80, crouch: 20, nf: [-6, 2], ff: [-10, 2], sh: [62, 64], wh: [66, 65], loose: [56, 66.6, 0], sway: 2 }, ease: ease.out },
] as Key<KePose>[], frames(6, true)).map(draw);

const clips: Record<string, Clip> = {
  idle, move, windup, attack: slash2, slash1, slashBack, slash2, slashBack2, slash3, parry, parried, thrust, brace, charge,
  reel, oath, recover, kneel, hurt, death,
};

const sheet: GridSheet = { id: 'diamonds-knight-errant', palette, frameW: W, frameH: H, clips };

export default sheet;
