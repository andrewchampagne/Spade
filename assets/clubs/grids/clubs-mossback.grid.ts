/**
 * Mossback (P3-AN-T05, in the Prism Sentinel's place; the user, 2026-12-06: "a tanky ranged heavy hitter, but super
 * slow"): an old stone tortoise, its domed shell capped in moss with glowcaps sprouting from it, a cracked geode mortar
 * set in its back (crystal light gathers in the bore), one cyan eye under a mossy brow, four stumpy legs with crystal
 * claws. 64×48 frames, feet on the bottom row (its outline), facing right; the body ≈ 44×30, the mortar to ≈ 37 px.
 *
 * Every frame is painted from a pose (`MossPose`) with the animation kit: shaded masses (a lit dome and moss on the
 * shell's own curvature, a lit cylinder for the barrel), internal contours where a near part overlaps a far one, then a
 * 1-px outline in its darkest colour. The shell tips about the rear hips while the feet stay planted.
 * Clips (the def's fps set their timing to the brain's): idle 6 (breath, the bore pulsing), move 8 (a slow lateral
 * plod: three feet down at a time, the shell rocking, the head nodding with the step), windup 8 (it dips, squats and
 * tips its shell back, the barrel rising as crystal light fills the bore: the glint on the lip), attack 5 (the shot:
 * slammed down by the recoil, the barrel kicked into its collar, easing back out), recover 6 (venting: the barrel sinks
 * back, the head droops and the eye dims as the bore cools), hurt 1, death 6 (the eye goes out, the shell cracks with
 * light, the barrel snaps and topples, the shell slams down). 16 colours: `CLUBS` void, stone ×4, moss ×4, biolume ×2,
 * crystal ×3 + the universal glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, linePoints, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 64;
const H = 48;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 1),
  c('stone', 0), c('stone', 1), c('stone', 2), c('stone', 3),
  c('moss', 0), c('moss', 1), c('moss', 2), c('moss', 3),
  c('biolume', 0), c('biolume', 1),
  c('crystal', 0), c('crystal', 1), c('crystal', 2),
  UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const S0 = 2;
const S1 = 3;
const S2 = 4;
const S3 = 5;
const M0 = 6;
const M1 = 7;
const M2 = 8;
const M3 = 9;
const B0 = 10;
const B1 = 11;
const C0 = 12;
const C1 = 13;
const C2 = 14;
const X = 15;

const STONE = new Set([S0, S1, S2, S3]);
const MOSS = new Set([M0, M1, M2, M3]);

export type MossPose = {
  /** Body offset (px) and tilt (degrees, nose up +) about the rear hips. */
  bx: number;
  by: number;
  tilt: number;
  /** The mortar: angle (degrees in the body's frame: 0 forward, 90 up), length (the recoil shortens it), and the drift
   * of its base once it snaps off (death, px). */
  aim: number;
  len: number;
  off: readonly number[];
  /** Head offset (px: x − retracts into the shell, y + droops). */
  hx: number;
  hy: number;
  /** Foot x offsets and lifts (px): near rear, near front, far rear, far front. */
  fx: readonly number[];
  fy: readonly number[];
  /** Crystal light 0–3 (the bore, the cracks); the eye (≥ 1.5 lit, ≥ 0.5 dim, else shut); death cracks 0–3. */
  glow: number;
  eye: number;
  crack: number;
  /** The shot's flash in the bore; the windup's glint on the lip. */
  flash: boolean;
  glint: boolean;
  /** Which glowcap catches the light. */
  tw: number;
};

const BASE: MossPose = {
  bx: 0, by: 0, tilt: 0, aim: 55, len: 10, off: [0, 0], hx: 0, hy: 0, fx: [0, 0, 0, 0], fy: [0, 0, 0, 0],
  glow: 1, eye: 2, crack: 0, flash: false, glint: false, tw: 0,
};

// ---- The body's frame (frame px before the pose's tilt and offset).
/** The shell tips about the rear hips. The body frame sits `DROP` px lower in the frame (short, stumpy legs). */
const PIV = [21, 37] as const;
const DROP = 2;
const SH = { cx: 31, cy: 31.5, rx: 20.5, ry: 13.5, base: 35.5 };
/** Hips: near rear, near front, far rear, far front. Feet (ground-fixed x). */
const HIPS = [[19, 36.5], [42, 36.5], [23, 35.5], [46, 35.5]] as const;
const FEET = [19.5, 43, 23.5, 47];
/** The mortar's root in the shell. */
const ROOT = [27.5, 21.5] as const;

/** The light (x right, y down, z to the viewer), as the kit's. */
const LV = ((): readonly [number, number, number] => {
  const v = [0.5, -0.72, 0.48];
  const n = Math.hypot(v[0]!, v[1]!, v[2]!);
  return [v[0]! / n, v[1]! / n, v[2]! / n];
})();
const lam = (nx: number, ny: number, nz: number): number => {
  const m = Math.hypot(nx, ny, nz) || 1;
  return Math.max(0, (nx * LV[0] + ny * LV[1] + nz * LV[2]) / m);
};
const tone = (v: number, tones: readonly number[], cuts: readonly number[]): number => {
  let i = 0;
  while (i < cuts.length && v > cuts[i]!) i++;
  return tones[i]!;
};

interface Xf {
  /** Body → frame. */
  to(x: number, y: number): [number, number];
  /** Frame → body. */
  from(x: number, y: number): [number, number];
  /** A body-frame normal turned into the frame. */
  turn(nx: number, ny: number): [number, number];
  /** A body-frame shape in the frame. */
  s(f: Sdf): Sdf;
}

function xform(p: MossPose): Xf {
  const th = rad(p.tilt);
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  const [px, py] = PIV;
  const from = (x: number, y: number): [number, number] => {
    const dx = x - p.bx - px;
    const dy = y - p.by - DROP - py;
    return [px + cs * dx - sn * dy, py + sn * dx + cs * dy];
  };
  return {
    to: (x, y) => {
      const dx = x - px;
      const dy = y - py;
      return [px + cs * dx + sn * dy + p.bx, py - sn * dx + cs * dy + p.by + DROP];
    },
    from,
    turn: (nx, ny) => [cs * nx + sn * ny, -sn * nx + cs * ny],
    s: (f) => (x, y) => {
      const [bx, by] = from(x, y);
      return f(bx, by);
    },
  };
}

/** The moss line on the shell (body x → y): it hangs lower toward the rear, with drips. */
const mossLine = (x: number): number => 25.6 + 1.3 * Math.sin(0.62 * x + 0.7) + 0.7 * Math.sin(1.7 * x) + (x < 24 ? 0.9 : 0);
const DRIPS: readonly (readonly [number, number])[] = [[13, 3], [17, 2], [21, 4], [35, 2], [39, 3], [44, 2]];
/** The moss's lumpy growth over the dome (px). */
const growth = (x: number): number => 1.2 + 0.7 * Math.sin(1.3 * x + 0.4) + 0.35 * Math.sin(2.9 * x);
/** The dome's top (body frame) at x, before the moss. */
const domeTop = (x: number): number => SH.cy - SH.ry * Math.sqrt(Math.max(0, 1 - ((x - SH.cx) / SH.rx) ** 2));

/** Shading by the dome's curvature (an ellipsoid), turned with the body. */
function domeShade(xf: Xf, tones: readonly number[], cuts: readonly number[], grow = 0, clumps = 0) {
  return (l: Lit): number => {
    const [bx, by] = xf.from(l.x + 0.5, l.y + 0.5);
    const u = (bx - SH.cx) / (SH.rx + grow);
    const v = (by - SH.cy) / (SH.ry + grow);
    const z = Math.sqrt(Math.max(0.04, 1 - u * u - v * v));
    const [nx, ny] = xf.turn(u, v);
    const k = clumps * Math.sin(1.75 * bx + 0.6) * Math.sin(2.2 * by + 1.3);
    return tone(lam(nx, ny, z) + k, tones, cuts);
  };
}

/** Pixels along a body-frame polyline, in the frame. */
function trace(xf: Xf, pts: readonly (readonly [number, number])[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = xf.to(pts[i]![0], pts[i]![1]);
    const [bx, by] = xf.to(pts[i + 1]![0], pts[i + 1]![1]);
    const seg = linePoints(Math.floor(ax), Math.floor(ay), Math.floor(bx), Math.floor(by));
    out.push(...(i > 0 ? seg.slice(1) : seg));
  }
  return out;
}

function leg(cv: Canvas, xf: Xf, p: MossPose, i: number, near: boolean): void {
  const [hx, hy] = xf.to(HIPS[i]![0], HIPS[i]![1]);
  const fx = FEET[i]! + p.fx[i]!;
  const fy = 45.8 - p.fy[i]!;
  const r0 = near ? 4.4 : 4;
  const shape = sdf.union(
    sdf.capsule(hx, hy, fx, Math.max(hy, fy - 1.8), r0, r0 - 0.6),
    sdf.ellipse(fx + 0.6, fy - 0.1, near ? 4.9 : 4.4, 1.9),
  );
  const id = cv.part(
    shape,
    near
      ? (l) => (l.rim > 0.62 && l.d > -1.05 ? S3 : l.ny > 0.7 && l.d > -1.2 ? S0 : tone(l.light, [S0, S1, S2], [0.38, 0.74]))
      : (l) => (l.nx > 0.6 && l.d > -1.05 ? S1 : S0),
    { contour: O, depth: 2.5 },
  );
  if (!near) return;
  // A wrinkle across the knee, and crystal claws on the pad's front.
  const ky = Math.round((hy + fy) / 2 + 1);
  for (let x = Math.round(fx - 1); x <= Math.round(fx + 3); x++) if (cv.own[ky * W + x] === id && cv.get(x, ky) !== O) cv.set(x, ky, S0);
  const ty = Math.min(46, Math.round(fy));
  for (const dx of [3, 5]) {
    const x = Math.round(fx + dx);
    if (cv.own[ty * W + x] === id) cv.set(x, ty, C1);
  }
}

function paint(p: MossPose): Canvas {
  const cv = new Canvas(W, H);
  const xf = xform(p);
  const glowTone = (g: number): number => (g >= 2.5 ? C2 : g >= 1.5 ? C1 : C0);

  // Behind: the far legs, the stubby tail, the neck.
  leg(cv, xf, p, 2, false);
  leg(cv, xf, p, 3, false);
  const [t0x, t0y] = xf.to(11.5, 35.5);
  const [t1x, t1y] = xf.to(7.4, 38.4);
  cv.part(sdf.capsule(t0x, t0y, t1x, t1y, 2.4, 1.2), (l) => (l.ny < -0.4 && l.d > -1 ? S2 : S1), { contour: O, depth: 1.5 });
  const [n0x, n0y] = xf.to(43, 34.5);
  const [n1x, n1y] = xf.to(50 + p.hx * 0.7, 32.6 + p.hy * 0.8);
  const neck = cv.part(sdf.capsule(n0x, n0y, n1x, n1y, 4.2, 3.4), (l) => (l.rim > 0.6 && l.d > -1 ? S2 : l.ny > 0.55 ? S0 : S1), { contour: O, depth: 2.5 });
  // Neck folds.
  for (const t of [0.35, 0.68]) {
    const cx = n0x + (n1x - n0x) * t;
    const cy = n0y + (n1y - n0y) * t;
    for (let dy = -2; dy <= 2; dy++) {
      const x = Math.round(cx - 0.4 * dy);
      const y = Math.round(cy + dy);
      if (cv.own[y * W + x] === neck && cv.get(x, y) !== O) cv.set(x, y, S0);
    }
  }

  // The shell: the dome (stone), its moss cap, the plate seams, the marginal skirt.
  const dome = sdf.above(sdf.ellipse(SH.cx, SH.cy, SH.rx, SH.ry), SH.base);
  cv.part(xf.s(dome), domeShade(xf, [S0, S1, S2, S3], [0.3, 0.55, 0.8]), { contour: O, depth: 3 });
  const mossArea: Sdf = (x, y) => {
    let line = mossLine(x);
    for (const [dx, dl] of DRIPS) if (x >= dx && x < dx + 1) line += dl;
    return Math.max(sdf.ellipse(SH.cx, SH.cy, SH.rx, SH.ry)(x, y) - growth(x), y - line, y - SH.base + 0.5);
  };
  cv.part(xf.s(mossArea), domeShade(xf, [M0, M1, M2, M3], [0.4, 0.66, 0.9], 1.2, 0.16), { depth: 3 });
  // The moss's shadow on the stone just under it.
  for (let y = H - 1; y > 0; y--)
    for (let x = 0; x < W; x++) if (STONE.has(cv.get(x, y)) && MOSS.has(cv.get(x, y - 1))) cv.set(x, y, S0);
  // Plate seams: grooves curving with the dome, on the stone only.
  for (const sx of [16.5, 24, 31.5, 39, 45.5]) {
    const top = mossLine(sx) + 1.5;
    const pts = trace(xf, [[sx + (sx - SH.cx) * 0.1, top], [sx + (sx - SH.cx) * 0.2, SH.base]]);
    for (const [x, y] of pts) if (STONE.has(cv.get(x, y)) && cv.get(x, y) !== S0) cv.set(x, y, S0);
  }
  const skirtLow = (x: number): number => 37.8 + 0.6 * Math.cos((2 * Math.PI * (x - SH.cx)) / 5.2);
  const skirt: Sdf = (x, y) => Math.max(sdf.ellipse(SH.cx, SH.cy + 0.4, SH.rx + 1.7, SH.ry + 1.7)(x, y), 33.8 - y, y - skirtLow(x));
  cv.part(
    xf.s(skirt),
    (l) => {
      const [bx, by] = xf.from(l.x + 0.5, l.y + 0.5);
      if (by < 35) return bx > 26 ? S3 : S2;
      const u = (bx - SH.cx) / (SH.rx + 1.7);
      const [nx, ny] = xf.turn(u, 0.4);
      return tone(lam(nx, ny, Math.sqrt(Math.max(0.05, 1 - u * u))), [S0, S1, S2], [0.42, 0.7]);
    },
    { contour: O, depth: 1.5 },
  );
  // Marginal scute seams.
  for (let k = -4; k <= 4; k++) {
    const sx = SH.cx + 2.6 + 5.2 * k;
    for (const [x, y] of trace(xf, [[sx, 35.2], [sx, 38.4]])) if (STONE.has(cv.get(x, y))) cv.set(x, y, S0);
  }

  // The barrel: a stone cylinder rooted in the shell, its flared lip, the collar it sits in, the glowing bore.
  const phi = rad(p.aim + p.tilt);
  const dx = Math.cos(phi);
  const dy = -Math.sin(phi);
  const qx = -dy;
  const qy = dx;
  const [rx0, ry0] = xf.to(ROOT[0], ROOT[1]);
  const bx = rx0 + p.off[0]!;
  const by = ry0 + p.off[1]!;
  const L = p.len;
  const at = (u: number, v: number): [number, number] => [bx + dx * u + qx * v, by + dy * u + qy * v];
  const tube = sdf.poly([at(-3.5, 5.3), at(L - 2.6, 4.7), at(L - 2.6, -4.7), at(-3.5, -5.3)]);
  const cyl = (hw: number, tones: readonly number[], cuts: readonly number[]) => (l: Lit): number => {
    const v = Math.max(-1, Math.min(1, ((l.x + 0.5 - bx) * qx + (l.y + 0.5 - by) * qy) / hw));
    return tone(lam(qx * v, qy * v, Math.sqrt(1 - v * v)) + 0.16, tones, cuts);
  };
  cv.part(tube, cyl(5, [S0, S1, S2, S3], [0.28, 0.52, 0.8]), { contour: O, depth: 2 });
  const lip = sdf.poly([at(L - 2.9, 6.1), at(L, 6.1), at(L, -6.1), at(L - 2.9, -6.1)]);
  cv.part(lip, cyl(6.1, [S1, S2, S3, S3], [0.3, 0.55, 0.85]), { contour: O, depth: 1.5 });
  // Cracks down the barrel, lit from the crystal inside.
  const crackTone = glowTone(p.glow);
  const cracks: readonly (readonly [number, number])[][] = [
    [[L - 3, 2.9], [L - 4.6, 1.8], [L - 6.1, 3], [L - 7.7, 2], [L - 9.2, 2.9]],
    [[0.6, -3], [2.2, -2], [3.4, -3.2]],
  ];
  for (const ck of cracks) {
    const pts: [number, number][] = [];
    for (let i = 0; i + 1 < ck.length; i++) {
      const [ax, ay] = at(ck[i]![0], ck[i]![1]);
      const [ex, ey] = at(ck[i + 1]![0], ck[i + 1]![1]);
      pts.push(...linePoints(Math.floor(ax), Math.floor(ay), Math.floor(ex), Math.floor(ey)));
    }
    for (const [x, y] of pts) if (STONE.has(cv.get(x, y))) cv.set(x, y, crackTone);
  }
  // The bore: an open mouth on the lip, filled with crystal light.
  const [mx, my] = at(L + 0.2, 0);
  const bore = sdf.ellipse(mx, my, 4.3, 1.7, Math.atan2(qy, qx));
  const core = p.glow >= 2.5 ? X : p.glow >= 1.5 ? C2 : p.glow >= 0.5 ? C1 : C0;
  const ring = p.glow >= 1.5 ? C1 : C0;
  cv.part(bore, (l) => (l.d > -0.75 ? ring : core), { contour: O, depth: 1 });
  if (p.off[0] === 0 && p.off[1] === 0)
    for (const [v, hgt, lean] of [[-2.7, 2.2, -0.5], [-0.3, 3.4, 0.3], [2.2, 1.8, 0.7]] as const) {
      const [ax, ay] = at(L + 0.6, v);
      const [tx, ty] = at(L + 0.6 + hgt, v + lean);
      linePoints(Math.round(ax), Math.round(ay), Math.round(tx), Math.round(ty)).forEach(([x, y], i, all) => {
        if (cv.get(x, y) === 0 || cv.get(x, y) === ring || cv.get(x, y) === core) cv.set(x, y, i === all.length - 1 && p.glow >= 2.5 ? X : v > 0 ? C2 : C1);
      });
    }
  // The collar the barrel sits in (it stays on the shell when the barrel snaps off).
  const [cx, cy] = xf.to(ROOT[0], ROOT[1] - 1.6);
  const collar = sdf.ellipse(cx, cy, 6.4, 2.5, -rad(p.tilt));
  cv.part(collar, (l) => (l.ny < -0.3 ? (l.nx > -0.2 ? S3 : S2) : l.ny > 0.5 ? S0 : S1), { contour: O, depth: 1.5 });
  if (p.off[0] !== 0 || p.off[1] !== 0) cv.part(sdf.ellipse(cx, cy - 0.3, 3.6, 1.1, -rad(p.tilt)), () => C0);
  // Crystal veins from the collar into the shell.
  const veins: readonly (readonly [number, number])[][] = [
    [[24.5, 21.5], [22, 24], [20.4, 26.6], [20.8, 28.6]],
    [[31, 21.2], [33.2, 23.6], [35.6, 25.4]],
  ];
  for (const vn of veins) for (const [x, y] of trace(xf, vn)) if (STONE.has(cv.get(x, y)) || MOSS.has(cv.get(x, y))) cv.set(x, y, crackTone);

  // Glowcaps on the moss (stamped upright, whatever the tilt).
  const caps: readonly (readonly [number, string])[] = [
    [15.5, '.bbb.\nbbBbb\n..s..\n..s..'],
    [12.6, 'bBb\n.s.'],
    [41.5, '.bb.\nbBbb\n.s..'],
  ];
  caps.forEach(([gx, art], i) => {
    const [sx, sy] = xf.to(gx, domeTop(gx) - growth(gx) + 0.6);
    const rows = art.split('\n');
    const lit = Math.floor(p.tw) % caps.length === i;
    cv.stamp(Math.round(sx) - (rows[0]!.length >> 1), Math.round(sy) - rows.length + 1, art, { b: B0, B: lit ? B1 : B0, s: S3 });
  });

  // Near legs, in front of the skirt.
  leg(cv, xf, p, 0, true);
  leg(cv, xf, p, 1, true);

  // The head: a blunt skull, a hooked beak, a heavy jaw; the brow, the eye, moss on the crown and a mossy beard.
  const hx = p.hx;
  const hy = p.hy;
  const skull = sdf.smooth(
    1.6,
    xf.s(sdf.ellipse(52.6 + hx, 31.4 + hy, 5.8, 4.6)),
    xf.s(sdf.ellipse(57.2 + hx, 33.1 + hy, 3.9, 3)),
    xf.s(sdf.ellipse(54 + hx, 34.7 + hy, 4.2, 2.1)),
  );
  const head = cv.part(skull, (l) => (l.rim > 0.6 && l.d > -1.05 ? S3 : l.ny > 0.62 && l.d > -1.3 ? S0 : tone(l.light, [S1, S2, S3], [0.5, 0.86])), { contour: O, depth: 2.5 });
  const [ex0, ey0] = xf.to(55.6 + hx, 31.3 + hy);
  const ex = Math.round(ex0);
  const ey = Math.round(ey0);
  const mine = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && cv.own[y * W + x] === head;
  // Moss on the crown: the head's top pixels from behind the eye back.
  for (let x = ex - 6; x <= ex + 1; x++) {
    let y = 0;
    while (y < H && !mine(x, y)) y++;
    if (y >= H || cv.get(x, y) === O) continue;
    cv.set(x, y, (x & 1) === 0 ? M3 : M2);
    if ((x + 1) % 3 === 0 && mine(x, y + 1) && cv.get(x, y + 1) !== O) cv.set(x, y + 1, M1);
  }
  // The brow: a heavy shadow over the eye.
  for (let x = ex - 2; x <= ex + 2; x++) if (mine(x, ey - 1) && cv.get(x, ey - 1) !== O && !MOSS.has(cv.get(x, ey - 1))) cv.set(x, ey - 1, S0);
  const eye = p.eye >= 1.5 ? 2 : p.eye >= 0.5 ? 1 : 0;
  if (eye === 2) cv.set(ex, ey, B1).set(ex + 1, ey, B1).set(ex - 1, ey, B0).set(ex, ey + 1, B0);
  else if (eye === 1) cv.set(ex, ey, B0).set(ex + 1, ey, B0);
  else cv.set(ex - 1, ey, O).set(ex, ey, O).set(ex + 1, ey, O);
  // The beak's line.
  for (const [x, y] of trace(xf, [[59.6 + hx, 34 + hy], [54.4 + hx, 34.5 + hy]])) if (mine(x, y)) cv.set(x, y, O);
  // A mossy beard under the jaw.
  for (const [bdx, n] of [[53.4, 2], [55.6, 3]] as const) {
    const [sx, sy] = xf.to(bdx + hx, 36.6 + hy);
    for (let k = 0; k < n; k++) if (cv.get(Math.round(sx), Math.round(sy) + k) === 0) cv.set(Math.round(sx), Math.round(sy) + k, k === 0 ? M2 : M1);
  }

  // Death: cracks across the shell, bleeding the last of the light.
  const deathCracks: readonly (readonly [number, number])[][] = [
    [[24, 18.5], [25.6, 22], [23.4, 25], [25, 28.5], [23.8, 31.6], [25, 35.4]],
    [[38.4, 20], [36.8, 23.6], [38.4, 27], [37, 31], [38, 35]],
    [[13.5, 25], [16.6, 27.6], [15.8, 31], [17.6, 34.6]],
  ];
  deathCracks.forEach((ck, i) => {
    if (p.crack < i + 0.5) return;
    for (const [x, y] of trace(xf, ck)) {
      const v = cv.get(x, y);
      if (!STONE.has(v) && !MOSS.has(v)) continue;
      cv.set(x, y, O);
      const n = cv.get(x - 1, y);
      if (p.glow >= 1.5 && (STONE.has(n) || MOSS.has(n))) cv.set(x - 1, y, p.glow >= 2.5 ? C2 : C1);
    }
  });

  // The ground line: row 47 is the feet's outline.
  for (let x = 0; x < W; x++) cv.set(x, H - 1, 0);
  cv.tidy({ spurs: false });
  cv.outline(O);

  // Unoutlined light: the shot's flash out of the bore, the windup's glint on the lip.
  if (p.flash) {
    const [fx, fy] = at(L + 2.6, 0);
    const X0 = Math.round(fx);
    const Y0 = Math.round(fy);
    cv.set(X0, Y0, X).set(X0 + 1, Y0, X).set(X0 - 1, Y0, X).set(X0, Y0 - 1, X).set(X0, Y0 + 1, C2);
    cv.set(X0 - 2, Y0, C2).set(X0 + 2, Y0, C2).set(X0, Y0 - 2, C2);
    const [gx, gy] = at(L + 4.8, 0);
    cv.set(Math.round(gx), Math.round(gy), X).set(Math.round(gx - qx * 2.6), Math.round(gy - qy * 2.6), C2).set(Math.round(gx + qx * 2.6), Math.round(gy + qy * 2.6), C2);
  }
  if (p.glint) {
    const [gx, gy] = at(L - 0.6, qx > 0 ? 5.2 : -5.2);
    const X0 = Math.round(gx);
    const Y0 = Math.round(gy);
    cv.set(X0, Y0, X).set(X0 - 1, Y0, X).set(X0 + 1, Y0, X).set(X0, Y0 - 1, X).set(X0, Y0 + 1, X).set(X0, Y0 - 2, X);
  }
  return cv;
}

// ---- Clips. Times run 0–1 over each clip; the def's fps map them onto the brain's ticks.
const TAU = Math.PI * 2;
const poses = (keys: readonly Key<MossPose>[], n: number, from: Partial<MossPose> = {}): MossPose[] => sample({ ...BASE, ...from }, keys, frames(n, true));

/** Breathing: the shell rises and settles, the head nods out and in, the bore pulses. */
const idle: MossPose[] = frames(6).map((t) => ({
  ...BASE,
  by: 0.5 - 0.5 * Math.cos(TAU * t),
  hx: 0.6 * Math.sin(TAU * t),
  hy: 0.4 * Math.sin(TAU * t - 0.6),
  aim: 55 + 1.4 * Math.sin(TAU * t - 1),
  glow: 1 + 0.6 * Math.sin(TAU * t),
  tw: Math.floor(t * 3),
}));

/** The plod: a lateral sequence walk (near rear, near front, far rear, far front, a quarter apart), three feet down. */
const STRIDE = 6.6;
const step = (phase: number): [number, number] => {
  const q = ((phase % 1) + 1) % 1;
  if (q < 0.75) return [STRIDE / 2 - (STRIDE * q) / 0.75, 0];
  const u = (q - 0.75) / 0.25;
  return [-STRIDE / 2 + STRIDE * ease.inOut(u), 2.3 * Math.sin(Math.PI * u)];
};
const move: MossPose[] = frames(8).map((t) => {
  const f = [0, 0.25, 0.5, 0.75].map((o) => step(t + o));
  return {
    ...BASE,
    fx: f.map((v) => v[0]),
    fy: f.map((v) => v[1]),
    by: 0.35 + 0.35 * Math.cos(2 * TAU * t),
    tilt: 1.1 * Math.sin(TAU * t),
    hx: 0.9 + 0.7 * Math.sin(TAU * t + 0.5),
    hy: 0.4 * Math.sin(2 * TAU * t + 1),
    aim: 55 - 2 * Math.sin(TAU * t),
    tw: Math.floor(t * 6),
  };
});

/** The windup: a dip, then it squats and tips its shell back; the barrel rises as the light fills the bore. */
const windup = poses(
  [
    { at: 0, pose: { tilt: -1.2, by: 0.6, hx: -0.8, aim: 53, glow: 1 } },
    { at: 0.22, pose: { tilt: 1.6, by: 1.2, hx: -2.2, hy: 0.3, aim: 64, glow: 1.6 } },
    { at: 0.5, pose: { tilt: 4.6, by: 1.6, hx: -3, aim: 75, glow: 2.2, fx: [-0.6, 0.8, -0.6, 0.8] } },
    { at: 0.8, pose: { tilt: 6, by: 1.9, aim: 80, glow: 2.8 }, ease: ease.out },
    { at: 1, pose: { tilt: 6.4, by: 2, aim: 81, glow: 3, glint: true } },
  ],
  8,
);

/** The shot: slammed down by the recoil, the barrel kicked into its collar; then it eases back out. */
const attack = poses(
  [
    { at: 0, pose: { tilt: 4.2, by: 4, len: 7.6, aim: 82, hx: -3, glow: 3, flash: true, fx: [-1.2, 1.4, -1.2, 1.4] } },
    { at: 0.25, pose: { tilt: 4.6, by: 3.4, len: 8.3, glow: 2.7, flash: false }, ease: ease.out },
    { at: 0.6, pose: { tilt: 5.2, by: 2.6, len: 9.4, glow: 2.3 } },
    { at: 1, pose: { tilt: 5.6, by: 2.1, len: 10, glow: 2, fx: [-0.8, 1, -0.8, 1] } },
  ],
  5,
);

/** Venting (the punish): the barrel sinks back, the head droops and the eye dims as the bore cools. */
const recover = poses(
  [
    { at: 0, pose: { tilt: 5.4, by: 2.1, aim: 81, hx: -2.6, hy: 0.4, glow: 1.9, eye: 1, fx: [-0.8, 1, -0.8, 1] } },
    { at: 0.35, pose: { tilt: 3.6, by: 1.6, aim: 72, hx: -1.6, hy: 1.4, glow: 1.3 } },
    { at: 0.7, pose: { tilt: 1.2, by: 1, aim: 61, hx: -0.6, hy: 1.2, glow: 0.8, fx: [0, 0, 0, 0] } },
    { at: 1, pose: { tilt: 0, by: 0.4, aim: 55, hx: 0, hy: 0.4, glow: 0.6, eye: 2 } },
  ],
  6,
);

const hurt: MossPose[] = [{ ...BASE, bx: -1.4, tilt: -2, hx: -3.2, hy: -0.4, eye: 1, glow: 1.2 }];

/** Death: the eye goes out and the shell cracks with light; the barrel snaps and topples; the shell slams down. */
const death = poses(
  [
    { at: 0, pose: { eye: 0, tilt: -2.4, by: 1.4, hy: 1.8, glow: 3, crack: 1, aim: 58 } },
    { at: 0.2, pose: { tilt: -3.4, by: 3, hy: 3, crack: 2, glow: 2.6, aim: 64 } },
    { at: 0.45, pose: { tilt: -3, by: 5.4, hy: 4.2, crack: 3, glow: 1.8, aim: 108, off: [-2, 1], fx: [-1.5, 1.5, -1.5, 1.5] } },
    { at: 0.7, pose: { tilt: -1.8, by: 7.6, hy: 5, glow: 1, aim: 148, off: [-5, 4], fx: [-2.5, 2.5, -2.5, 2.5] } },
    { at: 1, pose: { tilt: -0.8, by: 9, hy: 5.5, glow: 0, aim: 172, off: [-7.5, 7], fx: [-3, 3, -3, 3] } },
  ],
  6,
);

/** The bore's centre (px from the feet, facing right) in a pose: the brain's muzzle constants come from here. */
export function boreOf(p: MossPose): { x: number; y: number } {
  const xf = xform(p);
  const [rx0, ry0] = xf.to(ROOT[0], ROOT[1]);
  const phi = rad(p.aim + p.tilt);
  return { x: rx0 + p.off[0]! + Math.cos(phi) * (p.len + 0.2) - W / 2, y: ry0 + p.off[1]! - Math.sin(phi) * (p.len + 0.2) - H };
}
export const mossClips = { idle, move, windup, attack, recover, hurt, death } as const;

const rows = (ps: readonly MossPose[]): string[][] => ps.map((p) => paint(p).rows());
const sheet: GridSheet = {
  id: 'clubs-mossback',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    idle: rows(idle),
    move: rows(move),
    windup: rows(windup),
    attack: rows(attack),
    recover: rows(recover),
    hurt: rows(hurt),
    death: rows(death),
  },
};

export default sheet;
