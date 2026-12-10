/**
 * The Heartwood King (K♥) sheet (the user, 2026-12-10: "also make the king for hearts"), drawn new with the animation
 * kit (`assets/core/animkit.ts`), like the Heartwood beasts. A towering antlered forest king: a stag-skull helm (warm
 * bone) with ember eyes in dark sockets, colossal antlers like burning boughs (ember tips, gold leaves), a crown of gold
 * leaves on the brow, dark plum bark armour with glowing ember markings (a heart sigil, cracks), a teal fur mantle with
 * snow-lit edges (his cool mass against the warm forest, like the ♥ beasts), a gnarled heartwood staff whose burl holds
 * an ember heart-knot. 160×128 frames, facing right, the boots on the bottom row, the body near the centre column.
 *
 * Each frame is painted from a pose (`KPose`): the upper body leaning about the hips, two-bone legs and arms (the far
 * ones a shade darker, behind), the head tilting about the neck (the antlers with it), the staff through the near hand
 * (or pinned by its burl in the floor), the far hand free or on the staff; then the 1-px outline, the eyes, the heart
 * sigil and knot, the glint. Phase 2 (`*2` clips, the roar's second half): the antlers alight (longer ember tips), the
 * eyes blaze, the markings and the knot burn hot, an ember rim along the top edges.
 * Clips fit `kingAnims(DECREE_ANIMS)` (frames ÷ fps ≈ the stage's ticks; the glint on the last windup frames).
 * 15 colours: `HEARTS` violet ×2, sky ×3 (plum, rose, coral rim), teal ×3, snow ×2, wood ×2, ember ×2 + the glint.
 */
import { HEARTS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, ik, rad, ramp, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 160;
const H = 128;
const G = 128;
const r = HEARTS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('violet', 0), c('violet', 1), c('sky', 1), c('sky', 2), c('teal', 0), c('teal', 1), c('teal', 2), c('snow', 1), c('snow', 0),
  c('wood', 0), c('wood', 1), c('ember', 0), c('ember', 1), UNIVERSAL.ramps['glint']![0]!, c('sky', 3),
];
const O = 1;
const B0 = 2;
const B1 = 3;
const B2 = 4;
const T0 = 5;
const T1 = 6;
const T2 = 7;
const SN = 8;
const BN = 9;
const W0 = 10;
const W1 = 11;
const E0 = 12;
const E1 = 13;
const GL = 14;
const RM = 15;

export type KPose = {
  /** Whole-body offset (px); the upper body's lean about the hips (degrees, + forward); the hips' drop (px). */
  bx: number;
  by: number;
  lean: number;
  crouch: number;
  /** The head's offset (body px) and its tilt about the neck (degrees, + down and forward); the antlers turn with it. */
  head: readonly number[];
  tilt: number;
  /** The near and far hands' targets (frame px, before `bx`). */
  nh: readonly number[];
  fh: readonly number[];
  /** The staff's angle (degrees, 0 = right, 90 = up: from the near hand toward the burl). */
  staff: number;
  /** When set, the burl is pinned here (frame px) and the near hand is found along the staff from it. */
  pin: readonly number[];
  /** The far hand grips the staff this many px from the near hand (+ toward the burl); 0 = free at `fh`. */
  two: number;
  /** Feet: [dx from rest, lift] (px). */
  nf: readonly number[];
  ff: readonly number[];
  /** The cape's hem swept back (px). */
  cape: number;
  /** The markings' and the heart-knot's heat (0–1). */
  glow: number;
  glint: '' | 'staff' | 'antler';
  shut: boolean;
  /** Death: the share of pixels dissolved (0–1). */
  fade: number;
};

const BASE: KPose = {
  bx: 0, by: 0, lean: 0, crouch: 0, head: [0, 0], tilt: 0, nh: [106, 86], fh: [72, 90], staff: 90, pin: [], two: 0,
  nf: [0, 0], ff: [0, 0], cape: 0, glow: 0.3, glint: '', shut: false, fade: 0,
};

// ---- The skeleton (body px before the pose).
const HIP = [78, 84] as const;
const SH_N = [93, 50] as const;
const SH_F = [67, 49] as const;
const NECK = [86, 45] as const;
const HIP_N = [85, 86] as const;
const HIP_F = [71, 85] as const;
const FOOT = { n: 97, f: 61 } as const;
const LEG = [22, 21] as const;
const ARM = [19, 19] as const;
/** The staff: the burl's centre this far from the near hand, its foot this far behind. */
const BURL = 44;
const FOOT_D = 41;

// ---- The head (head px before the tilt): the antlers' beams and tines; the leaf clusters on them.
type Seg = readonly [readonly [number, number], readonly [number, number]];
const ANTLER = {
  near: { beam: [[93, 29], [100, 19], [109, 11], [115, 2]] as const, tines: [[[100, 19], [103, 5]], [[109, 11], [122, 8]], [[96, 25], [107, 22]]] as readonly Seg[], leaves: [[104, 15, 0.6], [112, 6, -0.4], [97, 21, 0.2]] as const },
  far: { beam: [[87, 28], [80, 18], [71, 11], [65, 2]] as const, tines: [[[80, 18], [77, 4]], [[71, 11], [58, 8]], [[84, 24], [74, 21]]] as readonly Seg[], leaves: [[76, 14, -0.6], [68, 6, 0.4]] as const },
} as const;
const tipsOf = (a: (typeof ANTLER)['near'] | (typeof ANTLER)['far']): [number, number][] => [a.beam[a.beam.length - 1]! as unknown as [number, number], ...a.tines.map((t) => [t[1][0], t[1][1]] as [number, number])];

function frameOf(p: KPose) {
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
  const inBody = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    return s(u, v);
  };
  const hx = p.head[0] ?? 0;
  const hy = p.head[1] ?? 0;
  const ta = rad(p.tilt);
  const ct = Math.cos(ta);
  const st = Math.sin(ta);
  const headTo = (x: number, y: number): [number, number] => {
    const dx = x - NECK[0];
    const dy = y - NECK[1];
    return to(NECK[0] + hx + dx * ct - dy * st, NECK[1] + hy + dx * st + dy * ct);
  };
  const headFrom = (x: number, y: number): [number, number] => {
    const [u, v] = from(x, y);
    const dx = u - NECK[0] - hx;
    const dy = v - NECK[1] - hy;
    return [NECK[0] + dx * ct + dy * st, NECK[1] - dx * st + dy * ct];
  };
  const inHead = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = headFrom(x, y);
    return s(u, v);
  };
  return { to, from, inBody, headTo, headFrom, inHead };
}

// ---- Shading.
const bark = ramp([B0, B1, B2], { cuts: [0.3, 0.74] });
const barkFar = ramp([O, B0, B1], { cuts: [0.22, 0.7] });
const fur = (l: Lit): number => (l.ny < -0.55 && l.d > -1.3 ? SN : l.light > 0.64 ? T2 : l.light > 0.3 ? T1 : T0);
const furBack = ramp([T0, T1], { cuts: [0.62] });
const bone = (l: Lit): number => (l.light > 0.7 ? SN : l.light > 0.3 ? BN : W1);
const wood = (l: Lit): number => (l.rim > 0.6 && l.d > -1.1 ? BN : l.light > 0.5 ? W1 : W0);
const gold = ramp([E0, E1], { cuts: [0.32] });
const boot = ramp([O, B0], { cuts: [0.5] });
const hand = ramp([B0, B1], { cuts: [0.55] });

/** A small filled heart (the suit's sigil) stamped at (x, y): 5×4, the centre bright. */
function heart(cv: Canvas, x: number, y: number, fill: number, core: number, ok: (v: number) => boolean = () => true): void {
  const art = ['.#.#.', '#####', '.###.', '..#..'];
  art.forEach((row, dy) => [...row].forEach((ch, dx) => {
    const X = Math.round(x) - 2 + dx;
    const Y = Math.round(y) - 1 + dy;
    if (ch === '#' && ok(cv.get(X, Y))) cv.set(X, Y, dx === 2 && dy === 1 ? core : fill);
  }));
}

/** The big heart sigil burned into his breastplate (9×8): an ember outline, a hot core. */
function bigHeart(cv: Canvas, x: number, y: number, line: number, core: number, ok: (v: number) => boolean): void {
  const art = ['.##...##.', '#oo#.#oo#', '#ooo#ooo#', '#ooooooo#', '.#ooooo#.', '..#ooo#..', '...#o#...', '....#....'];
  art.forEach((row, dy) => [...row].forEach((ch, dx) => {
    const X = Math.round(x) - 4 + dx;
    const Y = Math.round(y) - 3 + dy;
    if (ch !== '.' && ok(cv.get(X, Y))) cv.set(X, Y, ch === '#' ? line : core);
  }));
}

/** A cheap hash in [0, 1) per pixel (the death's dissolve). */
const hash = (x: number, y: number): number => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function paint(p: KPose, p2: boolean): string[] {
  const cv = new Canvas(W, H);
  const { to, from, inBody, headTo, headFrom, inHead } = frameOf(p);
  const hot = p2 || p.glow > 0.85;
  // The staff: from the near hand (or back from a pinned burl) at its angle.
  const sd = [Math.cos(rad(p.staff)), -Math.sin(rad(p.staff))] as const;
  const sp = [-sd[1], sd[0]] as const;
  const [shnx, shny] = to(SH_N[0], SH_N[1]);
  const want: [number, number] = p.pin.length === 2 ? [p.pin[0]! - sd[0] * BURL + p.bx, p.pin[1]! - sd[1] * BURL] : [p.nh[0]! + p.bx, p.nh[1]!];
  const nk = ik(shnx, shny, want[0], want[1], ARM[0], ARM[1], 1);
  const hx = nk.ex;
  const hy = nk.ey;
  const at = (d: number, s = 0): [number, number] => [hx + sd[0] * d + sp[0] * s, hy + sd[1] * d + sp[1] * s];
  const burl = at(BURL);

  // ---- Behind: the far antler, the cape, the far leg, the far arm.
  const antler = (a: (typeof ANTLER)['near'] | (typeof ANTLER)['far'], far: boolean): void => {
    const parts: Sdf[] = [];
    const bm = a.beam;
    for (let i = 0; i + 1 < bm.length; i++) parts.push(sdf.capsule(bm[i]![0], bm[i]![1], bm[i + 1]![0], bm[i + 1]![1], 2.9 - i * 0.5, 2.4 - i * 0.5));
    for (const t of a.tines) parts.push(sdf.capsule(t[0][0], t[0][1], t[1][0], t[1][1], 1.9, 0.9));
    const tips = tipsOf(a);
    const heat = p2 ? 7.5 : 3.6;
    cv.part(inHead(sdf.smooth(1.2, ...parts)), (l: Lit) => {
      const [u, v] = headFrom(l.x + 0.5, l.y + 0.5);
      let d = Infinity;
      for (const [tx, ty] of tips) d = Math.min(d, Math.hypot(u - tx, v - ty));
      if (d < heat * 0.45) return E1;
      if (d < heat) return E0;
      if (far) return l.light > 0.62 ? W1 : W0;
      return wood(l);
    }, { depth: 1.6, contour: far ? 0 : O });
    // Gold leaves in pairs along the beam.
    const leaves: Sdf[] = [];
    for (const [lx, ly, rot] of a.leaves) leaves.push(sdf.ellipse(lx, ly, 2.4, 1.2, rot), sdf.ellipse(lx + 2, ly + 1.4, 2.0, 1.0, rot + 0.9));
    cv.part(inHead(sdf.union(...leaves)), far ? ramp([W1, E0], { cuts: [0.5] }) : gold, { depth: 1, contour: far ? 0 : O });
  };
  antler(ANTLER.far, true);

  // The cape: the mantle's fall down his back to the calves, a ragged fur hem swept back by `cape`.
  {
    const k = p.cape;
    const hem: [number, number][] = [[73, 100], [69 - k * 0.6, 96.5], [65 - k * 0.7, 105], [61 - k * 0.8, 98.5], [56.5 - k, 106], [52.5 - k, 98.5], [48 - k, 104], [46 - k, 97]];
    cv.part(inBody(sdf.poly([[60, 44], [78, 42], [76, 70], ...hem, [48 - k * 0.6, 86], [52, 62]])), furBack, { depth: 4 });
  }
  const leg = (hip: readonly [number, number], foot: number, f: readonly number[], shade: (l: Lit) => number): void => {
    const hx0 = hip[0] + p.bx;
    const hy0 = hip[1] + p.crouch + p.by;
    const ax = foot + (f[0] ?? 0) + p.bx;
    const ay = G - 5 - (f[1] ?? 0);
    const k = ik(hx0, hy0, ax, ay, LEG[0], LEG[1], -1);
    cv.part(sdf.smooth(1.4, sdf.capsule(hx0, hy0, k.jx, k.jy, 6.8, 5.4), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 5.4, 4.2)), shade, { depth: 3 });
    // A bark knee-guard and the boot (a root-toed wedge, its sole on the bottom row when planted).
    cv.part(sdf.circle(k.jx + 1, k.jy, 5), shade, { depth: 2, contour: O });
    cv.part(sdf.smooth(1, sdf.box(k.ex + 2.6, k.ey + 2.4, 6.4, 2.6, 0, 1.2), sdf.capsule(k.ex, k.ey - 1, k.ex + 1, k.ey + 2, 4.6, 4)), boot, { depth: 1.5 });
  };
  leg(HIP_F, FOOT.f, p.ff, barkFar);
  const arm = (sh: readonly [number, number], tx: number, ty: number, shade: (l: Lit) => number, front: boolean): { ex: number; ey: number } => {
    const [sx, sy] = to(sh[0], sh[1]);
    const k = ik(sx, sy, tx, ty, ARM[0], ARM[1], 1);
    cv.part(sdf.smooth(1.4, sdf.capsule(sx, sy, k.jx, k.jy, 6.2, 5.2), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 5.4, 5)), shade, { depth: 2.6, contour: front ? O : 0 });
    cv.part(sdf.circle(k.ex, k.ey, 5.2), front ? hand : ramp([O, B0], { cuts: [0.5] }), { depth: 1.6, contour: front ? O : 0 });
    return k;
  };
  {
    const [fx, fy] = p.two !== 0 ? at(p.two) : [p.fh[0]! + p.bx, p.fh[1]!];
    arm(SH_F, fx, fy, barkFar, false);
  }

  // ---- The near leg, the torso (bark plates, a jagged skirt of plates), the mantle's ruff and pauldrons.
  leg(HIP_N, FOOT.n, p.nf, bark);
  cv.part(inBody(sdf.poly([[63, 74], [95, 74], [98, 94], [94, 91], [89, 96], [84, 92], [79, 97], [74, 92], [69, 96], [65, 92], [61, 94]])), bark, { depth: 3, contour: B0 });
  cv.part(inBody(sdf.smooth(4, sdf.ellipse(80, 61, 18, 17), sdf.box(79, 76, 14, 7, 0, 5))), bark, { depth: 5 });
  // Plate seams across the chest and belly.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = cv.get(x, y);
      if (v !== B1 && v !== B2) continue;
      const [u, w] = from(x + 0.5, y + 0.5);
      if (u > 63 && u < 98 && ((w > 69 && w < 70) || (w > 76.4 && w < 77.4))) cv.set(x, y, B0);
    }
  // The ruff round his neck and over his shoulders; tufts along its hem; the pauldrons.
  const tufts: Sdf[] = [];
  for (let x = 61; x <= 100; x += 5) tufts.push(sdf.poly([[x - 2.6, 50], [x + 2.6, 50], [x + 0.6, 56 + (x % 3)]]));
  cv.part(inBody(sdf.smooth(3, sdf.ellipse(80, 47, 22, 8), sdf.ellipse(88, 45, 10, 6.5), ...tufts)), fur, { depth: 4, contour: T0 });
  cv.part(inBody(sdf.ellipse(SH_N[0] + 1, SH_N[1] - 0.5, 10.5, 7.5, 0.2)), fur, { depth: 3, contour: T0 });

  // ---- The head: the stag skull, the crown of gold leaves, the near antler.
  cv.part(inHead(sdf.smooth(2.2, sdf.ellipse(90, 36, 10, 8.6), sdf.capsule(96, 38, 107, 46, 6.4, 4))), bone, { depth: 3, contour: O });
  cv.part(inHead(sdf.union(sdf.ellipse(95.5, 35.5, 3.4, 2.9, 0.3), sdf.capsule(103.2, 41.6, 106, 44.6, 1.2, 0.9))), () => O, { depth: 1 });
  cv.part(inHead(sdf.smooth(0.8, sdf.capsule(82.5, 30, 98, 30.5, 2.1), ...[[83.5, 25.5, -0.4], [88, 23.6, -0.14], [92.5, 23.6, 0.14], [97, 25.5, 0.4]].map(([x, y, rot]) => sdf.ellipse(x!, y!, 1.8, 4.4, rot!)))), gold, { depth: 1.4, contour: O });
  antler(ANTLER.near, false);

  // ---- The staff in front: the gnarled shaft, two knots, the burl and its twigs; then the near arm over it.
  {
    const [fx0, fy0] = at(-FOOT_D);
    const [kx0, ky0] = at(BURL - 4);
    const [n1x, n1y] = at(-20, 1);
    const [n2x, n2y] = at(18, -1);
    cv.part(sdf.smooth(1.2, sdf.capsule(fx0, fy0, kx0, ky0, 2.2, 2.7), sdf.circle(n1x, n1y, 3.0), sdf.circle(n2x, n2y, 2.8)), wood, { depth: 2, contour: O });
    const [ax, ay] = at(BURL + 4, 3.4);
    const [bx2, by2] = at(BURL + 1.5, -3.2);
    const [t1x, t1y] = at(BURL + 9, 5);
    const [t2x, t2y] = at(BURL + 7, -6);
    cv.part(sdf.smooth(1.6, sdf.circle(burl[0], burl[1], 6.2), sdf.circle(ax, ay, 3.6), sdf.circle(bx2, by2, 3.4), sdf.capsule(ax, ay, t1x, t1y, 1.6, 0.8), sdf.capsule(bx2, by2, t2x, t2y, 1.5, 0.8)), wood, { depth: 2.4, contour: O });
    cv.part(sdf.union(sdf.ellipse(t1x + sd[0] * 1.5, t1y + sd[1] * 1.5, 2.2, 1.1, -rad(p.staff) + 0.5), sdf.ellipse(t2x, t2y, 2.0, 1.0, -rad(p.staff) - 0.6)), gold, { depth: 1, contour: O });
  }
  arm(SH_N, want[0], want[1], bark, true);
  // The near pauldron again over the arm's root.
  cv.part(inBody(sdf.ellipse(SH_N[0] + 1, SH_N[1] - 1, 9.5, 6.5, 0.2)), fur, { depth: 3, contour: T0 });

  cv.tidy({ spurs: false });
  cv.outline(O);

  // ---- Details: the ember markings and heart sigil, the knot, the eyes, the glint, the phase-2 rim, the dissolve.
  const isBark = (v: number): boolean => v === B0 || v === B1 || v === B2;
  const mark = hot ? E1 : E0;
  {
    const [sx, sy] = to(84, 62);
    bigHeart(cv, sx, sy, mark, hot ? E1 : B2, isBark);
    if (hot) cv.set(Math.round(sx) - 2, Math.round(sy) - 1, GL);
  }
  // The heart-knot in the burl.
  heart(cv, burl[0], burl[1] - 0.5, p.glow > 0.55 || p2 ? E1 : E0, p.glow > 0.55 || p2 ? GL : E1);
  // The eye: an ember spark in the socket (shut: a dark slit); phase 2 it blazes.
  {
    const [ex, ey] = headTo(96, 35.6);
    const X = Math.floor(ex);
    const Y = Math.floor(ey);
    if (!p.shut) {
      cv.set(X, Y, p2 ? GL : E1);
      cv.set(X - 1, Y, E0);
      if (p2) {
        cv.set(X, Y - 1, E1);
        cv.set(X + 1, Y, E1);
      }
    }
    const [nx, ny] = headTo(105.2, 43.4);
    if (cv.get(Math.floor(nx), Math.floor(ny)) !== 0) cv.set(Math.floor(nx), Math.floor(ny), O);
    const [jx0, jy0] = headTo(98.5, 44.2);
    const [jx1, jy1] = headTo(105, 47);
    cv.line(jx0, jy0, jx1, jy1, (t) => ([SN, BN].includes(cv.get(Math.round(jx0 + (jx1 - jx0) * t), Math.round(jy0 + (jy1 - jy0) * t))) ? W1 : 0));
  }
  if (p.glint) {
    const [gx, gy] = p.glint === 'staff' ? at(BURL + 7) : headTo(103, 5);
    const X = Math.floor(gx);
    const Y = Math.floor(gy);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : Math.abs(dx) + Math.abs(dy) === 1 ? SN : E1);
  }
  if (p2) {
    const src = cv.px.slice();
    const rimmed = new Set([B0, B1, B2, T0, T1, T2, SN, W0, W1]);
    for (let y = 1; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = src[y * W + x]!;
        const up = src[(y - 1) * W + x]!;
        if (rimmed.has(v) && (up === O || up === 0)) cv.set(x, y, RM);
      }
  }
  if (p.fade > 0) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (hash(x, y) < p.fade) cv.set(x, y, 0);
  return cv.rows();
}

// ---- Clips (frames at the def's fps; key times are frame indices).
type Clip = string[][];
const idx = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const clip = (keys: readonly Key<KPose>[], n: number, p2: boolean, loop?: boolean): Clip => sample(BASE, keys, idx(n), loop ? { period: n } : undefined).map((q) => paint(q, p2));
const TAU = Math.PI * 2;

/** A stride's foot: planted and sweeping back over the first half, lifted and swung forward over the second. */
function step(u0: number, stride: number, lift: number): [number, number] {
  const u = ((u0 % 1) + 1) % 1;
  if (u < 0.5) return [stride - 2 * stride * (u / 0.5), 0];
  const s = (u - 0.5) / 0.5;
  return [-stride + 2 * stride * ease.inOut(s), Math.sin(s * Math.PI) * lift];
}

// The slam's poses: the staff gathered at the chest, swung back high behind him (the burl glinting), then over and down
// so the burl lands 3 tiles ahead (pinned in the floor through the recovery).
const IMPACT: Partial<KPose> = { lean: 14, crouch: 6, tilt: 14, head: [2, 2], pin: [128, 122], staff: -58, two: -14, cape: 3 };
const RAISED: Partial<KPose> = { pin: [], nh: [60, 34], staff: 150, two: -14, lean: -7, crouch: 2, tilt: -8, head: [-1, 0], glow: 0.8, cape: -1 };
const OVER: Partial<KPose> = { pin: [], nh: [104, 40], staff: 40, two: -14, lean: 4, crouch: 2, tilt: 0, glow: 1, cape: 2 };
// The sweep's poses: the head drawn back (the antlers up), then lowered and swept through an arc in front of him.
const REAR: Partial<KPose> = { tilt: -30, head: [-2, -1], lean: -8, crouch: 2, nh: [92, 88], staff: 112, cape: -1 };
const SWEEP = (tilt: number): Partial<KPose> => ({ tilt, head: [2 + tilt * 0.08, Math.max(0, tilt) * 0.12], lean: -4 + Math.max(0, tilt) * 0.2, crouch: 2 + Math.max(0, tilt) * 0.06, nh: [92, 90], staff: 118, cape: 2 });
// The horn-call: head thrown back, the staff raised high in front, the far arm flung back.
const BELLOW: Partial<KPose> = { tilt: -40, head: [-2, -2], lean: -10, crouch: 1, nh: [108, 54], staff: 64, fh: [54, 60], glow: 1, cape: 3 };

function build(p2: boolean): Record<string, Clip> {
  const out: Record<string, Clip> = {};
  const glow0 = p2 ? 0.7 : 0.3;
  // Idle: breathing (the body sinks 1 px), the staff planted, the markings pulsing, the cape stirring.
  out['idle'] = idx(8).map((i) => {
    const t = i / 8;
    const b = [0, 0, 1, 1, 1, 1, 0, 0][i]!;
    return paint({ ...BASE, by: b, tilt: 2 * Math.sin(TAU * t), nh: [106, 86 + b], glow: glow0 + 0.3 * Math.sin(TAU * t) ** 2, cape: Math.sin(TAU * t) }, p2);
  });
  // The walk: long slow strides, the staff carried tilted forward, a bob.
  out['move'] = idx(8).map((i) => {
    const t = i / 8;
    const s2 = Math.cos(TAU * t * 2);
    const nf = step(t, 9, 5);
    const ff = step(t + 0.5, 9, 5);
    return paint({ ...BASE, by: s2 > 0.3 ? 1 : 0, lean: 3, nf, ff, nh: [108 + nf[0] * 0.4, 84 + (s2 > 0.3 ? 1 : 0)], staff: 78, fh: [70 - nf[0] * 0.5, 88], tilt: 3 + Math.sin(TAU * t * 2), glow: glow0, cape: 2 + Math.sin(TAU * t * 2) }, p2);
  });
  // The slam's windup (12 @ 17 ≈ 84): gather, swing back high, strain (a tremble), the glint on the last two frames.
  out['slamWindup'] = clip([
    { at: 0, pose: { crouch: 1, glow: glow0 } },
    { at: 3, pose: { nh: [100, 66], staff: 70, two: -14, lean: -2, crouch: 2, glow: 0.6 }, ease: ease.out },
    { at: 7, pose: { ...RAISED }, ease: ease.inOut },
    { at: 9, pose: { lean: -8, bx: 1 } },
    { at: 10, pose: { bx: -1, glint: 'staff' } },
    { at: 11, pose: { bx: 0, glint: 'staff' } },
  ], 12, p2);
  // The slam (6 @ 20 = 36): over (frame 0), the impact (frame 1, tick 6–12: the burl lands at tick 8), held, a rebound.
  out['slam'] = clip([
    { at: 0, pose: { ...OVER } },
    { at: 1, pose: { ...IMPACT, crouch: 8, glow: 1 }, ease: ease.outExpo },
    { at: 2, pose: { crouch: 6 } },
    { at: 5, pose: { crouch: 5, glow: 0.6 } },
  ], 6, p2);
  // The Double Slam (11 @ 20 = 66): the blow, the burl wrenched up and round (the turn at 18), raised with a glint, the
  // second blow (from 36, landing at 44 = frame 7), held.
  out['reslam'] = clip([
    { at: 0, pose: { ...OVER } },
    { at: 1, pose: { ...IMPACT, crouch: 8, glow: 1 }, ease: ease.outExpo },
    { at: 2, pose: { crouch: 6 } },
    { at: 4, pose: { ...RAISED, glint: '' }, ease: ease.out },
    { at: 5, pose: { glint: 'staff' } },
    { at: 6, pose: { ...OVER, glint: '' }, ease: ease.in },
    { at: 7, pose: { ...IMPACT, crouch: 8, glow: 1 }, ease: ease.outExpo },
    { at: 8, pose: { crouch: 6 } },
    { at: 10, pose: { crouch: 5, glow: 0.6 } },
  ], 11, p2);
  // The recovery (8 @ 5, looped): the burl stuck in the earth; he heaves at it (his guard is down).
  out['recover'] = clip([
    { at: 0, pose: { ...IMPACT, glow: glow0 } },
    { at: 2, pose: { staff: -64, lean: 8, crouch: 4, tilt: 6, by: 0 } },
    { at: 4, pose: { staff: -60, lean: 12, crouch: 6, tilt: 12, by: 1 } },
    { at: 6, pose: { staff: -66, lean: 6, crouch: 3, tilt: 4, by: 0 } },
  ], 8, p2, true);
  // The sweep's windup (12 @ 18 ≈ 78): the head drawn back, the antlers raised, braced; the antler glint last.
  out['cleaveWindup'] = clip([
    { at: 0, pose: { glow: glow0 } },
    { at: 5, pose: { ...REAR }, ease: ease.out },
    { at: 9, pose: { tilt: -34, lean: -10, crouch: 3, bx: 1 } },
    { at: 10, pose: { bx: -1, glint: 'antler' } },
    { at: 11, pose: { bx: 0, glint: 'antler' } },
  ], 12, p2);
  // The Antler Sweep (8 @ 36 ≈ 26): the head swung down through the arc (the hit from tick 8 to 20 = frames 2.4–6).
  out['cleave'] = clip([
    { at: 0, pose: { ...REAR } },
    { at: 1, pose: SWEEP(-5), ease: ease.in },
    { at: 2, pose: SWEEP(22) },
    { at: 3, pose: SWEEP(48) },
    { at: 4, pose: SWEEP(68) },
    { at: 5, pose: SWEEP(84) },
    { at: 6, pose: SWEEP(90), ease: ease.out },
    { at: 7, pose: SWEEP(86) },
  ], 8, p2);
  // The Backhand (15 @ 30 = 60): the sweep, the head swung back up with the turn (16) and a glint, the second sweep
  // from 32 (frame 8).
  out['recleave'] = clip([
    { at: 0, pose: { ...REAR } },
    { at: 1, pose: SWEEP(-5), ease: ease.in },
    { at: 2, pose: SWEEP(25) },
    { at: 3, pose: SWEEP(55) },
    { at: 4, pose: SWEEP(80) },
    { at: 5, pose: SWEEP(86) },
    { at: 6, pose: SWEEP(40), ease: ease.out },
    { at: 7, pose: { ...REAR, glint: 'antler' }, ease: ease.out },
    { at: 8, pose: { ...REAR, glint: '' } },
    { at: 9, pose: SWEEP(-5), ease: ease.in },
    { at: 10, pose: SWEEP(25) },
    { at: 11, pose: SWEEP(55) },
    { at: 12, pose: SWEEP(80) },
    { at: 13, pose: SWEEP(88) },
    { at: 14, pose: SWEEP(84) },
  ], 15, p2);
  // After the sweep (8 @ 8, looped): the head low, shaking the antlers, the body heaving.
  out['rest'] = idx(8).map((i) => {
    const t = i / 8;
    return paint({ ...BASE, ...SWEEP(62 + 6 * Math.sin(TAU * t)), by: [0, 0, 1, 1, 0, 0, 1, 1][i]!, glow: glow0 }, p2);
  });
  // The horn-call's windup (12 @ 15 = 96): the head thrown back, the staff raised, the chest out; the glint last.
  out['decreeWindup'] = clip([
    { at: 0, pose: { glow: glow0 } },
    { at: 2, pose: { crouch: 3, lean: 6, tilt: 12, nh: [104, 80], staff: 80 }, ease: ease.out },
    { at: 7, pose: { ...BELLOW }, ease: ease.inOut },
    { at: 9, pose: { tilt: -44, bx: 1 } },
    { at: 10, pose: { bx: -1, glint: 'staff' } },
    { at: 11, pose: { bx: 0, glint: 'staff' } },
  ], 12, p2);
  // The bellow (6 @ 10, looped): he holds the call, trembling, the knot blazing.
  out['decree'] = idx(6).map((i) => paint({ ...BASE, ...BELLOW, bx: [0, 1, 0, -1, 0, 1][i]!, by: i % 2, tilt: -40 - (i % 3), cape: 3 + (i % 2) }, p2));
  // Spent (8 @ 6, looped): hunched on the planted staff, panting (his guard is open).
  out['spent'] = idx(8).map((i) => {
    const b = [0, 1, 1, 2, 2, 1, 1, 0][i]!;
    return paint({ ...BASE, lean: 12, crouch: 5 + b * 0.5, by: 0, tilt: 28 + b, head: [2, 3], nh: [106, 80], staff: 90, two: 9, glow: glow0 * 0.7, cape: 0 }, p2);
  });
  return out;
}

const one = build(false);
const two = build(true);
const clips: Record<string, Clip> = {};
for (const [k, v] of Object.entries(one)) {
  clips[k] = v;
  clips[`${k}2`] = two[k]!;
}
// The roar (10 @ 14 ≈ 85): he rears, arms flung wide, the antlers catching fire half way (the phase-2 look from frame 5).
const ROAR: Key<KPose>[] = [
  { at: 0, pose: { crouch: 3, lean: 8, tilt: 20, glow: 0.6 } },
  { at: 3, pose: { lean: -14, crouch: 0, tilt: -46, head: [-2, -2], nh: [118, 50], staff: 70, fh: [46, 50], glow: 1, cape: 4 }, ease: ease.out },
  { at: 5, pose: { bx: 1 } },
  { at: 6, pose: { bx: -1 } },
  { at: 7, pose: { bx: 1 } },
  { at: 9, pose: { bx: 0, lean: -8, tilt: -30 } },
];
clips['roar'] = sample(BASE, ROAR, idx(10)).map((q, i) => paint(q, i >= 5));
// The death (6 @ 36): he sinks to his knees, the staff falling from his hand, and dissolves.
const DEATH: Key<KPose>[] = [
  { at: 0, pose: { tilt: -20, lean: -6, glow: 1 } },
  { at: 2, pose: { crouch: 12, lean: 12, tilt: 30, nh: [110, 92], staff: 40, nf: [4, 0], ff: [-4, 0], fade: 0.15 } },
  { at: 5, pose: { crouch: 20, lean: 22, tilt: 46, nh: [114, 104], staff: 12, glow: 0, shut: true, fade: 0.8 } },
];
clips['death'] = sample(BASE, DEATH, idx(6)).map((q) => paint(q, true));

const sheet: GridSheet = { id: 'court-king-heartwood', palette, frameW: W, frameH: H, clips };

export default sheet;
