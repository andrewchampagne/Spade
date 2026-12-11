/**
 * The Heartwood King (K♥) sheet (the user, 2026-12-10: "also make the king for hearts"; redrawn 2026-12-11: "make it a
 * mystical spirit like the heart of the forest type thing ... the most spectacular mystical entity ever", "an echoless
 * spirit with that style helmet, one of spiritual awakening in the forest"), drawn with the animation kit
 * (`assets/core/animkit.ts`).
 *
 * A silent spirit of the forest's awakening. Its body is hollow shadow-cloth (the deep violet void: no voice, no face)
 * rimmed in teal spirit-light, and it wears the stag-skull helm (warm bone, a crown of gold leaves) under vast antlers
 * that turn from heartwood into luminous growth, coral blossoms and gold leaves at their tines. A halo turns behind
 * the helm. In its chest a hollow of heartwood holds the waking heart, and the heart's light runs out through the
 * shadow in ember veins. A mantle and a collar of long leaves; slender arms in leaf sleeves, gold cuffs, long pale
 * fingers; below, no legs: veils of shadow-leaf that flow and fray into light at their tips, motes rising off them
 * and circling it. A living staff wound with a teal vine cradles a glowing seed (the burl: the slam's weight). It
 * floats (a slow bob), and its veils trail when it glides. 160×128 frames, facing right, the veil tips on the bottom
 * rows, the body near the centre column.
 *
 * Each frame is painted from a pose (`KPose`): the upper body leaning about the waist, the head tilting about the neck
 * (the antlers and the halo with it), two-bone arms (the far one a shade darker, behind), the staff through the near
 * hand (or pinned by its seed in the floor); the ambient phase `ph` flows the veils, turns the halo and the motes.
 * Then the 1-px outline; behind it the halo and the far motes; then the heart, the veins, the eyes, the blossoms, the
 * glint, the near motes. Phase 2 (`*2` clips, the roar's second half), fully awake: the eyes open in fire, the antlers'
 * growth and the veils' tips kindle ember, the heart blazes white-gold, the motes become embers, an ember rim along
 * its top edges. Clips fit `kingAnims(DECREE_ANIMS)` (frames ÷ fps ≈ the stage's ticks; the glint on the last windup
 * frames). 15 colours: `HEARTS` violet ×2, plum, teal ×4, snow ×2, wood ×2, ember ×2, coral + the glint.
 */
import { HEARTS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, ik, linePoints, rad, ramp, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 160;
const H = 128;
const r = HEARTS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('violet', 0), c('violet', 1), c('sky', 1), c('teal', 0), c('teal', 1), c('teal', 2), c('teal', 3), c('snow', 1), c('snow', 0),
  c('wood', 0), c('wood', 1), c('ember', 0), c('ember', 1), UNIVERSAL.ramps['glint']![0]!, c('sky', 3),
];
const O = 1;
const V1 = 2;
const P1 = 3;
const T0 = 4;
const T1 = 5;
const T2 = 6;
const T3 = 7;
const SN = 8;
const BN = 9;
const W0 = 10;
const W1 = 11;
const E0 = 12;
const E1 = 13;
const GL = 14;
const RM = 15;
const TAU = Math.PI * 2;

export type KPose = {
  /** Whole-body offset (px); the upper body's lean about the waist (degrees, + forward); the body's drop (px). */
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
  /** The staff's angle (degrees, 0 = right, 90 = up: from the near hand toward the seed). */
  staff: number;
  /** When set, the seed is pinned here (frame px) and the near hand is found along the staff from it. */
  pin: readonly number[];
  /** The far hand grips the staff this many px from the near hand (+ toward the seed); 0 = free at `fh`. */
  two: number;
  /** The mantle and the veils swept back (px). */
  cape: number;
  /** The heart's, the veins' and the seed's light (0–1). */
  glow: number;
  glint: '' | 'staff' | 'antler';
  shut: boolean;
  /** Death: the share of pixels dissolved (0–1). */
  fade: number;
  /** The ambient phase (radians): the veils' flow, the halo's turn, the motes' orbit. */
  ph: number;
};

const BASE: KPose = {
  bx: 0, by: 0, lean: 0, crouch: 0, head: [0, 0], tilt: 0, nh: [106, 84], fh: [60, 80], staff: 90, pin: [], two: 0,
  cape: 0, glow: 0.3, glint: '', shut: false, fade: 0, ph: 0,
};

// ---- The skeleton (body px before the pose). The head, the near hand at rest and the staff keep the points the VFX
// reads (`HW` in `fx.heartwood.view.ts`).
const HIP = [80, 84] as const;
const SH_N = [97, 54] as const;
const SH_F = [67, 53] as const;
const NECK = [86, 45] as const;
const ARM = [18, 18] as const;
/** Where the veils hang from (body px row). */
const WAIST = 80;
/** The staff: the seed's centre this far from the near hand, its foot this far behind. */
const BURL = 44;
const FOOT_D = 41;

// ---- The head (head px before the tilt): the antlers' beams and tines, their gold leaves and their blossoms.
type Pt = readonly [number, number];
type Seg = readonly [Pt, Pt];
type Antler = { beam: readonly Pt[]; tines: readonly Seg[]; leaves: readonly (readonly [number, number, number])[]; blooms: readonly Pt[] };
const ANTLER: { near: Antler; far: Antler } = {
  near: {
    beam: [[93, 29], [101, 19], [110, 10], [119, 1]],
    tines: [[[101, 19], [104, 4]], [[110, 10], [125, 7]], [[96, 25], [110, 22]], [[106, 14], [115, 17]]],
    leaves: [[105, 13, 0.6], [114, 5, -0.4], [99, 21, 0.2]],
    blooms: [[104, 5], [124, 7], [110, 22]],
  },
  far: {
    beam: [[87, 28], [79, 18], [70, 10], [62, 1]],
    tines: [[[79, 18], [76, 3]], [[70, 10], [55, 7]], [[84, 24], [72, 21]], [[74, 14], [66, 17]]],
    leaves: [[75, 13, -0.6], [66, 5, 0.4]],
    blooms: [[76, 4], [56, 7]],
  },
};
const tipsOf = (a: Antler): Pt[] => [a.beam[a.beam.length - 1]!, ...a.tines.map((t) => t[1])];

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
  return { to, inBody, headTo, headFrom, inHead };
}

// ---- Shading. The shadow-cloth is the void: deep violet, teal light gathering toward its lit edge, a teal rim.
const shade = (l: Lit): number => (l.rim > 0.72 && l.d > -1.2 ? T2 : l.light > 0.76 ? T1 : l.light > 0.55 ? T0 : l.light > 0.22 ? V1 : O);
const shadeFar = (l: Lit): number => (l.rim > 0.8 && l.d > -1.2 ? T1 : l.light > 0.62 ? T0 : l.light > 0.3 ? V1 : O);
const bone = (l: Lit): number => (l.light > 0.68 ? SN : l.light > 0.3 ? BN : W1);
const boneFar = ramp([BN, SN], { cuts: [0.8] });
const wood = (l: Lit): number => (l.rim > 0.6 && l.d > -1.1 ? BN : l.light > 0.5 ? W1 : W0);
const gold = ramp([E0, E1], { cuts: [0.32] });
const VOID = new Set([O, V1, T0, T1, T2, P1]);

/** A small filled heart stamped at (x, y): 5×4, the centre bright. */
function heart(cv: Canvas, x: number, y: number, fill: number, core: number): void {
  const art = ['.#.#.', '#####', '.###.', '..#..'];
  art.forEach((row, dy) => [...row].forEach((ch, dx) => {
    if (ch === '#') cv.set(Math.round(x) - 2 + dx, Math.round(y) - 1 + dy, dx === 2 && dy === 1 ? core : fill);
  }));
}

/** The waking heart in its hollow (7×7): a bright edge, a hot core. */
function bigHeart(cv: Canvas, x: number, y: number, line: number, core: number, hot: number): void {
  const art = ['.##.##.', '#oo#oo#', '#ooxoo#', '#ooooo#', '.#ooo#.', '..#o#..', '...#...'];
  art.forEach((row, dy) => [...row].forEach((ch, dx) => {
    if (ch !== '.') cv.set(Math.round(x) - 3 + dx, Math.round(y) - 3 + dy, ch === '#' ? line : ch === 'x' ? hot : core);
  }));
}

/** A cheap hash in [0, 1) per pixel (the death's dissolve). */
const hash = (x: number, y: number): number => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** A segment's unit direction and length. */
const unit = (ax: number, ay: number, bx: number, by: number): [number, number, number] => {
  const l = Math.hypot(bx - ax, by - ay) || 1;
  return [(bx - ax) / l, (by - ay) / l, l];
};

/** A pointed leaf (a lens) from its base (ax, ay) to its tip (bx, by), `w` its half-width. */
function lens(ax: number, ay: number, bx: number, by: number, w: number): Sdf {
  const [ux, uy, L] = unit(ax, ay, bx, by);
  const R = (L * L) / 4 / (2 * w) + w / 2;
  const off = R - w;
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  return sdf.inter(sdf.circle(mx - uy * off, my + ux * off, R), sdf.circle(mx + uy * off, my - ux * off, R));
}

function paint(p: KPose, p2: boolean): string[] {
  const cv = new Canvas(W, H);
  const { to, inBody, headTo, headFrom, inHead } = frameOf(p);
  const hot = p2 || p.glow > 0.85;
  /** A 1-px stroke whose colour `pick` chooses from the pixel under it (0 leaves it). */
  const stroke = (x0: number, y0: number, x1: number, y1: number, pick: (v: number, t: number) => number): void => {
    const pts = linePoints(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1));
    pts.forEach(([x, y], i) => {
      const k = pick(cv.get(x, y), pts.length > 1 ? i / (pts.length - 1) : 0);
      if (k > 0) cv.set(x, y, k);
    });
  };
  /** Behind everything painted: only into empty pixels. */
  const behind = (x: number, y: number, k: number): void => {
    const X = Math.round(x);
    const Y = Math.round(y);
    if (cv.get(X, Y) === 0 && X >= 0 && Y >= 0 && X < W && Y < H) cv.set(X, Y, k);
  };
  // The staff: from the near hand (or back from a pinned seed) at its angle.
  const sd = [Math.cos(rad(p.staff)), -Math.sin(rad(p.staff))] as const;
  const sp = [-sd[1], sd[0]] as const;
  const [shnx, shny] = to(SH_N[0], SH_N[1]);
  const want: [number, number] = p.pin.length === 2 ? [p.pin[0]! - sd[0] * BURL + p.bx, p.pin[1]! - sd[1] * BURL] : [p.nh[0]! + p.bx, p.nh[1]!];
  const nk = ik(shnx, shny, want[0], want[1], ARM[0], ARM[1], 1);
  const hx = nk.ex;
  const hy = nk.ey;
  const at = (d: number, s = 0): [number, number] => [hx + sd[0] * d + sp[0] * s, hy + sd[1] * d + sp[1] * s];
  const burl = at(BURL);

  // ---- Behind: the far antler, the mantle, the far arm, the veils.
  const antler = (a: Antler, far: boolean): void => {
    const parts: Sdf[] = [];
    const bm = a.beam;
    for (let i = 0; i + 1 < bm.length; i++) parts.push(sdf.capsule(bm[i]![0], bm[i]![1], bm[i + 1]![0], bm[i + 1]![1], 3.1 - i * 0.6, 2.5 - i * 0.55));
    for (const t of a.tines) parts.push(sdf.capsule(t[0][0], t[0][1], t[1][0], t[1][1], 1.9, 0.8));
    const tips = tipsOf(a);
    // The growth: wood at the skull, waking into light toward every tine's tip (phase 2: kindled).
    cv.part(inHead(sdf.smooth(1.2, ...parts)), (l: Lit) => {
      const [u, v] = headFrom(l.x + 0.5, l.y + 0.5);
      let d = Infinity;
      for (const [tx, ty] of tips) d = Math.min(d, Math.hypot(u - tx, v - ty));
      if (p2) {
        if (d < 3.2) return E1;
        if (d < 7.5) return E0;
        if (d < 10) return T2;
      } else {
        if (d < 2.4) return T3;
        if (d < 5.6) return T2;
        if (d < 8.5) return far ? T0 : T1;
      }
      if (far) return l.light > 0.62 ? W1 : W0;
      return wood(l);
    }, { depth: 1.6, contour: far ? 0 : O });
    const leaves: Sdf[] = [];
    for (const [lx, ly, rot] of a.leaves) leaves.push(sdf.ellipse(lx, ly, 2.4, 1.2, rot), sdf.ellipse(lx + 2, ly + 1.4, 2.0, 1.0, rot + 0.9));
    cv.part(inHead(sdf.union(...leaves)), far ? ramp([W1, E0], { cuts: [0.5] }) : gold, { depth: 1, contour: far ? 0 : O });
  };
  antler(ANTLER.far, true);

  // The mantle: shadow-cloth down its back, its hem frayed into long leaf points, swept back by `cape`.
  {
    const k = p.cape;
    const hem: [number, number][] = [[77, 96], [72 - k * 0.6, 91], [68 - k * 0.7, 104], [63 - k * 0.8, 94], [58 - k, 106], [53.5 - k, 95], [49 - k, 103], [45.5 - k, 92]];
    cv.part(inBody(sdf.poly([[60, 47], [80, 42], [79, 70], ...hem, [47 - k * 0.6, 79], [52, 58]])), shadeFar, { depth: 4 });
  }

  const arm = (sh: readonly [number, number], tx: number, ty: number, front: boolean): void => {
    const [sx, sy] = to(sh[0], sh[1]);
    const k = ik(sx, sy, tx, ty, ARM[0], ARM[1], 1);
    const s = front ? shade : shadeFar;
    const [fx, fy, fl] = unit(k.jx, k.jy, k.ex, k.ey);
    // The slender arm; the leaf-sleeve hanging from the elbow, its point waking into light; the gold cuff; the pale
    // hand and its long fingers (shorter, curled, round the staff).
    cv.part(sdf.smooth(1.2, sdf.capsule(sx, sy, k.jx, k.jy, 4.4, 3.4), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 3.4, 2.4)), s, { depth: 2.4, contour: front ? O : 0 });
    const [s1x, s1y] = [k.jx + fx * fl * 0.75, k.jy + fy * fl * 0.75 + 8];
    cv.part(lens(k.jx - fx, k.jy - fy, s1x, s1y, 3.8), (l: Lit) => (Math.hypot(l.x + 0.5 - s1x, l.y + 0.5 - s1y) < 3.2 ? (p2 ? E0 : front ? T2 : T1) : s(l)), { depth: 2.2, contour: front ? O : 0 });
    if (front) cv.part(sdf.capsule(k.jx + fx * fl * 0.74, k.jy + fy * fl * 0.74, k.jx + fx * fl * 0.9, k.jy + fy * fl * 0.9, 3.4), gold, { depth: 1.2, contour: O });
    const h0x = k.ex + fx * 1.2;
    const h0y = k.ey + fy * 1.2;
    const grip = front && p.pin.length === 0 ? 0.6 : 1;
    const fingers: Sdf[] = [sdf.circle(h0x, h0y, 2.6)];
    for (const da of [-0.55, 0, 0.55]) {
      const a = Math.atan2(fy, fx) + da;
      fingers.push(sdf.capsule(h0x, h0y, h0x + Math.cos(a) * 6.5 * grip, h0y + Math.sin(a) * 6.5 * grip, 1.2, 0.6));
    }
    cv.part(sdf.union(...fingers), front ? bone : boneFar, { depth: 1.2, contour: O });
  };
  {
    const [fx, fy] = p.two !== 0 ? at(p.two) : [p.fh[0]! + p.bx, p.fh[1]!];
    arm(SH_F, fx, fy, false);
  }

  // The veils: strips of shadow-leaf from the waist, flowing (`ph`), trailing (`cape`), fraying into light.
  const [, wy] = to(82, WAIST);
  const veil = (x0: number, len: number, w0: number, j: number, front: boolean): void => {
    const n = 8;
    const pts: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const sway = Math.sin(p.ph + j * 1.7 - u * 2.6) * 3.4 * u ** 1.3 - p.cape * 2.2 * u ** 1.6;
      pts.push([x0 + (x0 - 82) * 0.4 * u + sway, WAIST - 2 + u * len]);
    }
    const segs: Sdf[] = [];
    for (let i = 0; i < n; i++) segs.push(sdf.capsule(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], w0 * (1 - (i / n) * 0.88), w0 * (1 - ((i + 1) / n) * 0.88)));
    const base = front ? shade : shadeFar;
    cv.part(inBody(sdf.union(...segs)), (l: Lit) => {
      const u = (l.y + 0.5 - wy) / len;
      if (u > 0.9) return p2 ? E1 : front ? T3 : T2;
      if (u > 0.76) return p2 ? E0 : front ? T2 : T1;
      if (u > 0.6 && l.light > 0.42) return p2 ? E0 : T1;
      return base(l);
    }, { depth: 2.6, contour: front ? O : 0 });
    // The leaf's midrib, a thread of light down the shadow.
    if (front)
      for (let i = 1; i < 5; i++) {
        const [a0, b0] = to(pts[i]![0], pts[i]![1]);
        const [a1, b1] = to(pts[i + 1]![0], pts[i + 1]![1]);
        stroke(a0, b0, a1, b1, (k) => (k === O || k === V1 || k === T0 ? T1 : 0));
      }
  };
  veil(71, 40, 5, 0, false);
  veil(79, 44, 5.4, 1, false);
  veil(88, 42, 5.2, 2, false);
  veil(95, 37, 4.6, 3, false);
  veil(67, 35, 4.4, 4, true);
  veil(75, 42, 5.4, 5, true);
  veil(84, 45, 5.8, 6, true);
  veil(92, 40, 5, 7, true);

  // ---- The body: shadow-cloth over a slender frame; the chest's hollow of heartwood; the collar of long leaves
  // framing the helm; the leaf pauldrons.
  cv.part(inBody(sdf.smooth(4, sdf.ellipse(82, 61, 14, 12), sdf.capsule(82, 68, 82, WAIST + 2, 10.5, 8))), shade, { depth: 5 });
  cv.part(inBody(sdf.ellipse(84.5, 63, 7.2, 7.8)), wood, { depth: 1.6, contour: O });
  cv.part(inBody(sdf.ellipse(84.5, 63.4, 5, 5.8)), () => O, { depth: 1 });
  cv.part(inBody(sdf.union(lens(80, 52, 64, 33, 3.6), lens(82, 50, 71, 29, 3.4), lens(84, 48, 79, 30, 2.8))), shadeFar, { depth: 2.2, contour: O });
  cv.part(inBody(sdf.union(lens(SH_F[0] + 2, SH_F[1] - 3, 56, 63, 3.6), lens(SH_F[0] + 1, SH_F[1] - 2, 51, 57, 3.2), lens(SH_F[0] + 4, SH_F[1] - 2, 63, 66, 3.2))), shadeFar, { depth: 2.2, contour: O });

  // ---- The head: the stag-skull helm, its brow ridge, the sockets, the crown of gold leaves, the near antler.
  cv.part(inHead(sdf.smooth(2.2, sdf.ellipse(90, 36, 9.4, 8.2), sdf.capsule(96, 38, 107.5, 44.5, 5.2, 2.9))), bone, { depth: 3, contour: O });
  cv.part(inHead(sdf.capsule(90.5, 31.8, 99.5, 33.4, 2.0, 1.4)), bone, { depth: 1.2, contour: O });
  cv.part(inHead(sdf.union(sdf.ellipse(95.5, 35.8, 3.5, 2.8, 0.35), sdf.capsule(104, 41.4, 106, 43.4, 1.0, 0.7))), () => O, { depth: 1 });
  cv.part(inHead(sdf.smooth(0.8, sdf.capsule(82.5, 30, 98, 30.5, 2.1), ...[[83.5, 25.5, -0.4], [88, 23.6, -0.14], [92.5, 23.6, 0.14], [97, 25.5, 0.4]].map(([x, y, rot]) => sdf.ellipse(x!, y!, 1.8, 4.4, rot!)))), gold, { depth: 1.4, contour: O });
  antler(ANTLER.near, false);

  // ---- The staff in front: the shaft, two knots, the cradle of two curling prongs round the seed, two hanging
  // leaves; then the near arm and its pauldron over it.
  {
    const [fx0, fy0] = at(-FOOT_D);
    const [kx0, ky0] = at(BURL - 6);
    const [n1x, n1y] = at(-18, 0.6);
    const [n2x, n2y] = at(16, -0.6);
    cv.part(sdf.smooth(1, sdf.capsule(fx0, fy0, kx0, ky0, 1.9, 2.4), sdf.circle(n1x, n1y, 2.7), sdf.circle(n2x, n2y, 2.5)), wood, { depth: 1.8, contour: O });
    const prong = (s: number): Sdf[] => {
      const pts = [at(BURL - 6), at(BURL - 3, 4.4 * s), at(BURL + 2, 5.6 * s), at(BURL + 6, 3.8 * s), at(BURL + 7.6, 1.3 * s)];
      return pts.slice(1).map((q, i) => sdf.capsule(pts[i]![0], pts[i]![1], q[0], q[1], 1.7 - i * 0.22, 1.5 - i * 0.22));
    };
    cv.part(sdf.union(...prong(1), ...prong(-1)), wood, { depth: 1.4, contour: O });
    cv.part(sdf.circle(burl[0], burl[1], 3.4), (l: Lit) => (l.d > -1 ? E0 : E1), { depth: 1 });
    const [l0x, l0y] = at(BURL - 4, 4.6);
    const [l1x, l1y] = at(BURL - 10, 9);
    const [l2x, l2y] = at(BURL - 4, -4.6);
    const [l3x, l3y] = at(BURL - 11, -8.4);
    cv.part(sdf.union(lens(l0x, l0y, l1x, l1y, 1.5), lens(l2x, l2y, l3x, l3y, 1.4)), gold, { depth: 1, contour: O });
  }
  arm(SH_N, want[0], want[1], true);
  cv.part(inBody(sdf.union(lens(SH_N[0] - 3, SH_N[1] - 3, 104, 64, 3.6), lens(SH_N[0] - 2, SH_N[1] - 3, 109, 59, 3.4), lens(SH_N[0] - 4, SH_N[1] - 2, 98, 67, 3.2))), shade, { depth: 2.2, contour: O });

  cv.tidy({ spurs: false });
  cv.outline(O);

  // ---- Behind the outline: the halo, turning, and the far motes.
  {
    const [cx, cy] = headTo(88, 27);
    const R = 24;
    for (let k = 0; k < 220; k++) {
      const a = (k / 220) * TAU;
      behind(cx + Math.cos(a) * R, cy + Math.sin(a) * R, p2 ? E0 : T2);
    }
    for (let k = 0; k < 8; k++) {
      const a = p.ph / 4 + (k / 8) * TAU;
      const x = cx + Math.cos(a) * R;
      const y = cy + Math.sin(a) * R;
      behind(x, y, p2 ? E1 : T3);
      behind(x + 1, y, p2 ? E1 : T3);
      behind(x - 1, y, p2 ? E1 : T3);
      behind(x, y + 1, p2 ? E0 : T2);
      behind(x, y - 1, p2 ? E0 : T2);
    }
  }
  const [mx0, my0] = to(82, 74);
  const orbit: [number, number, number, number][] = [];
  for (let m = 0; m < 8; m++) {
    const a = p.ph + (m / 8) * TAU;
    orbit.push([mx0 + Math.cos(a) * 46, my0 + Math.sin(a) * 9 - Math.cos(a) * 12, -Math.sin(a), Math.sin(a)]);
  }
  const mote = (x: number, y: number, tx: number, ty: number, back: boolean): void => {
    const lit = p2 ? E1 : T3;
    const tail = p2 ? E0 : T2;
    const put = back ? behind : (X: number, Y: number, k: number): void => void cv.set(Math.round(X), Math.round(Y), k);
    put(x, y, lit);
    put(x + tx, y + ty, tail);
  };
  for (const [x, y, dx, s] of orbit) if (s <= 0) mote(x, y, dx > 0 ? -1 : 1, 0, true);
  // Sparks rising off the veils.
  for (let m = 0; m < 5; m++) {
    const u = (((p.ph / TAU + m / 5) % 1) + 1) % 1;
    mote(mx0 - 20 + m * 10 + Math.sin(p.ph * 2 + m) * 2.5, 124 - u * 70, 0, 1, true);
  }

  // ---- Details: the waking heart and its veins, the seed, the vine on the staff, the eyes, the snout's markings, the
  // blossoms, the glint, the near motes, the phase-2 rim, the dissolve.
  {
    const vein = hot ? E1 : E0;
    const veins: (readonly Pt[])[] = [
      [[84, 70], [83, 77], [80, 84]],
      [[88, 69], [90, 76], [92, 82]],
      [[90, 58], [95, 55]],
      [[79, 58], [73, 55], [70, 52]],
    ];
    for (const v of veins)
      for (let i = 0; i + 1 < v.length; i++) {
        const [a0, b0] = to(v[i]![0], v[i]![1]);
        const [a1, b1] = to(v[i + 1]![0], v[i + 1]![1]);
        stroke(a0, b0, a1, b1, (k) => (VOID.has(k) && k !== O ? vein : 0));
      }
    const [hx1, hy1] = to(84.5, 63.6);
    const beat = p.glow > 0.55 || p2;
    bigHeart(cv, hx1, hy1, beat ? E1 : E0, beat ? (p2 ? GL : E1) : RM, beat ? GL : E1);
  }
  heart(cv, burl[0], burl[1] - 0.5, p.glow > 0.55 || p2 ? E1 : E0, p.glow > 0.55 || p2 ? GL : E1);
  for (let d = -FOOT_D + 4; d < BURL - 8; d += 0.5) {
    const [x, y] = at(d, Math.sin(d * 0.45) * 2.4);
    const X = Math.round(x);
    const Y = Math.round(y);
    if (cv.get(X, Y) === W0 || cv.get(X, Y) === W1) cv.set(X, Y, T2);
  }
  {
    // The eye: a cold spirit-light in the socket (shut: dark); phase 2 it opens in fire.
    const [ex, ey] = headTo(96, 35.6);
    const X = Math.floor(ex);
    const Y = Math.floor(ey);
    if (!p.shut) {
      cv.set(X, Y, p2 ? GL : T3);
      cv.set(X - 1, Y, p2 ? E1 : T2);
      if (p2) {
        cv.set(X, Y - 1, E1);
        cv.set(X + 1, Y, E0);
      }
    }
    const [j0x, j0y] = headTo(97, 42.8);
    const [j1x, j1y] = headTo(105.5, 45.2);
    stroke(j0x, j0y, j1x, j1y, (k) => (k === SN || k === BN ? W1 : 0));
    // The markings: a line of spirit-light down the snout.
    const [m0x, m0y] = headTo(99, 34);
    const [m1x, m1y] = headTo(105.5, 40.5);
    stroke(m0x, m0y, m1x, m1y, (k) => (k === SN || k === BN ? T2 : 0));
  }
  for (const [a, far] of [[ANTLER.far, true], [ANTLER.near, false]] as const)
    for (const [bx0, by0] of a.blooms) {
      const [x, y] = headTo(bx0, by0);
      const X = Math.round(x);
      const Y = Math.round(y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) cv.set(X + dx, Y + dy, p2 ? E0 : far ? P1 : RM);
      cv.set(X, Y, p2 ? GL : E1);
    }
  if (p.glint) {
    const [gx, gy] = p.glint === 'staff' ? at(BURL + 9) : headTo(104, 4);
    const X = Math.floor(gx);
    const Y = Math.floor(gy);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : Math.abs(dx) + Math.abs(dy) === 1 ? SN : E1);
  }
  for (const [x, y, dx, s] of orbit) if (s > 0) mote(x, y, dx > 0 ? -1 : 1, 0, false);
  if (p2) {
    // Fully awake: an ember light along its top edges.
    const src = cv.px.slice();
    const rimmed = new Set([V1, T0, T1, T2, SN, BN, W0, W1]);
    for (let y = 1; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = src[y * W + x]!;
        const up = src[(y - 1) * W + x]!;
        if (rimmed.has(v) && (up === 0 || (up === O && (y < 2 || src[(y - 2) * W + x] === 0)))) cv.set(x, y, E0);
      }
  }
  if (p.fade > 0)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const h = hash(x, y);
        if (h < p.fade) cv.set(x, y, 0);
        else if (h < p.fade + 0.05 && cv.get(x, y) !== 0) cv.set(x, y, p2 ? E1 : T3);
      }
  return cv.rows();
}

// ---- Clips (frames at the def's fps; key times are frame indices). Looping clips run `ph` once round per loop.
type Clip = string[][];
const idx = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const clip = (keys: readonly Key<KPose>[], n: number, p2: boolean, loop?: boolean): Clip =>
  sample(BASE, keys, idx(n), loop ? { period: n } : undefined).map((q, i) => paint({ ...q, ph: loop ? (TAU * i) / n : i * 0.7 }, p2));
/** The float: the body sinks and rises 3 px over a loop. */
const BOB = [0, 1, 2, 3, 3, 2, 1, 0];

// The slam's poses: the staff gathered at the chest, swung back high behind (the seed glinting), then over and down so
// the seed lands 3 tiles ahead (pinned in the floor through the recovery).
const IMPACT: Partial<KPose> = { lean: 14, crouch: 6, tilt: 14, head: [2, 2], pin: [128, 122], staff: -58, two: -14, cape: 3 };
const RAISED: Partial<KPose> = { pin: [], nh: [60, 34], staff: 150, two: -14, lean: -7, crouch: 2, tilt: -8, head: [-1, 0], glow: 0.8, cape: -1 };
const OVER: Partial<KPose> = { pin: [], nh: [104, 40], staff: 40, two: -14, lean: 4, crouch: 2, tilt: 0, glow: 1, cape: 2 };
// The sweep's poses: the head drawn back (the antlers up), then lowered and swept through an arc in front.
const REAR: Partial<KPose> = { tilt: -30, head: [-2, -1], lean: -8, crouch: 2, nh: [92, 88], staff: 112, cape: -1 };
const SWEEP = (tilt: number): Partial<KPose> => ({ tilt, head: [2 + tilt * 0.08, Math.max(0, tilt) * 0.12], lean: -4 + Math.max(0, tilt) * 0.2, crouch: 2 + Math.max(0, tilt) * 0.06, nh: [92, 90], staff: 118, cape: 2 });
// The call of the Wild Hunt: head thrown back, the staff raised high in front, the far arm flung back.
const BELLOW: Partial<KPose> = { tilt: -40, head: [-2, -2], lean: -10, crouch: 1, nh: [108, 54], staff: 64, fh: [52, 58], glow: 1, cape: 3 };

function build(p2: boolean): Record<string, Clip> {
  const out: Record<string, Clip> = {};
  const glow0 = p2 ? 0.7 : 0.3;
  // Idle: it floats (a slow bob), the heart pulsing, the veils flowing, the motes circling.
  out['idle'] = idx(8).map((i) => {
    const ph = (TAU * i) / 8;
    const b = BOB[i]!;
    return paint({ ...BASE, by: b, lean: -2, tilt: 3 + 2 * Math.sin(ph), nh: [106, 84 + b], fh: [60, 80 + b], glow: glow0 + 0.3 * Math.sin(ph) ** 2, cape: Math.sin(ph), ph }, p2);
  });
  // The glide: leaning into it, the staff carried forward, the veils streaming behind.
  out['move'] = idx(8).map((i) => {
    const ph = (TAU * i) / 8;
    const b = BOB[i]!;
    return paint({ ...BASE, by: b, lean: 7, nh: [110, 82 + b], staff: 72, fh: [62, 84 + b], tilt: 6 + Math.sin(ph), glow: glow0, cape: 3.5 + Math.sin(ph), ph }, p2);
  });
  // The slam's windup (12 @ 17 ≈ 84): gather, swing back high, strain (a tremble), the glint on the last two frames.
  out['slamWindup'] = clip([
    { at: 0, pose: { crouch: 1, glow: glow0 } },
    { at: 3, pose: { nh: [100, 66], staff: 70, two: -6, lean: -2, crouch: 2, glow: 0.6 }, ease: ease.out },
    { at: 7, pose: { ...RAISED }, ease: ease.inOut },
    { at: 9, pose: { lean: -8, bx: 1 } },
    { at: 10, pose: { bx: -1, glint: 'staff' } },
    { at: 11, pose: { bx: 0, glint: 'staff' } },
  ], 12, p2);
  // The slam (6 @ 20 = 36): over (frame 0), the impact (frame 1, tick 6–12: the seed lands at tick 8), held, a rebound.
  out['slam'] = clip([
    { at: 0, pose: { ...OVER } },
    { at: 1, pose: { ...IMPACT, crouch: 8, glow: 1 }, ease: ease.outExpo },
    { at: 2, pose: { crouch: 6 } },
    { at: 5, pose: { crouch: 5, glow: 0.6 } },
  ], 6, p2);
  // The Double Slam (11 @ 20 = 66): the blow, the staff wrenched up and round (the turn at 18), raised with a glint,
  // the second blow (from 36, landing at 44 = frame 7), held.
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
  // The recovery (8 @ 5, looped): the seed stuck in the earth; it heaves at the staff (its guard is down).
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
  // After the sweep (8 @ 8, looped): the head low, the antlers swaying, the body heaving.
  out['rest'] = idx(8).map((i) => {
    const ph = (TAU * i) / 8;
    return paint({ ...BASE, ...SWEEP(62 + 6 * Math.sin(ph)), by: [0, 0, 1, 1, 0, 0, 1, 1][i]!, glow: glow0, ph }, p2);
  });
  // The call's windup (12 @ 15 = 96): the head thrown back, the staff raised, the heart swelling; the glint last.
  out['decreeWindup'] = clip([
    { at: 0, pose: { glow: glow0 } },
    { at: 2, pose: { crouch: 3, lean: 6, tilt: 12, nh: [104, 80], staff: 80 }, ease: ease.out },
    { at: 7, pose: { ...BELLOW }, ease: ease.inOut },
    { at: 9, pose: { tilt: -44, bx: 1 } },
    { at: 10, pose: { bx: -1, glint: 'staff' } },
    { at: 11, pose: { bx: 0, glint: 'staff' } },
  ], 12, p2);
  // The call (6 @ 10, looped): it holds the silent call, trembling, the heart blazing.
  out['decree'] = idx(6).map((i) => paint({ ...BASE, ...BELLOW, bx: [0, 1, 0, -1, 0, 1][i]!, by: i % 2, tilt: -40 - (i % 3), cape: 3 + (i % 2), ph: (TAU * i) / 6 }, p2));
  // Spent (8 @ 6, looped): bowed over the planted staff, its light dimmed (its guard is open).
  out['spent'] = idx(8).map((i) => {
    const b = [0, 1, 1, 2, 2, 1, 1, 0][i]!;
    return paint({ ...BASE, lean: 12, crouch: 5 + b * 0.5, by: 0, tilt: 28 + b, head: [2, 3], nh: [106, 80], staff: 90, fh: [70, 92 + b * 0.5], glow: glow0 * 0.5, cape: 0, ph: (TAU * i) / 8 }, p2);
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
// The roar (10 @ 14 ≈ 85): the awakening. It rears, arms flung wide; the antlers kindle half way (phase 2 from frame 5).
const ROAR: Key<KPose>[] = [
  { at: 0, pose: { crouch: 3, lean: 8, tilt: 20, glow: 0.6 } },
  { at: 3, pose: { lean: -14, crouch: 0, tilt: -46, head: [-2, -2], nh: [118, 50], staff: 70, fh: [46, 50], glow: 1, cape: 4 }, ease: ease.out },
  { at: 5, pose: { bx: 1 } },
  { at: 6, pose: { bx: -1 } },
  { at: 7, pose: { bx: 1 } },
  { at: 9, pose: { bx: 0, lean: -8, tilt: -30 } },
];
clips['roar'] = sample(BASE, ROAR, idx(10)).map((q, i) => paint({ ...q, ph: i * 0.7 }, i >= 5));
// The death (6 @ 36): it sinks, the staff falling from its hand, and comes apart into light.
const DEATH: Key<KPose>[] = [
  { at: 0, pose: { tilt: -20, lean: -6, glow: 1 } },
  { at: 2, pose: { crouch: 12, lean: 12, tilt: 30, nh: [110, 92], staff: 40, fade: 0.15 } },
  { at: 5, pose: { crouch: 20, lean: 22, tilt: 46, nh: [114, 104], staff: 12, glow: 0, shut: true, fade: 0.8 } },
];
clips['death'] = sample(BASE, DEATH, idx(6)).map((q, i) => paint({ ...q, ph: i * 0.7 }, true));

const sheet: GridSheet = { id: 'court-king-heartwood', palette, frameW: W, frameH: H, clips };

export default sheet;
