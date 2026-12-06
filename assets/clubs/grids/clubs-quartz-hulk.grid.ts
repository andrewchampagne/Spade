/**
 * Quartz Hulk (DESIGN_BIBLE §13.2, L; P3-AN-T06 re-animated on the kit): a hunched slate-stone ape, knuckle-walking on
 * two great fists, a crown of violet quartz grown out of its back, lichen crusting the hump round the crystals' roots,
 * one cyan eye under a heavy brow, cyan veins cracking its hide, crystal knuckles and a crystal underbite. 64×48
 * frames, feet on the bottom row (their outline), facing right; the body ≈ 48×40.
 *
 * Every frame is painted from a pose (`HulkPose`) with the animation kit: the torso one smooth mass (haunch, chest,
 * hump) shaded on its own bulge with a lit rim and a shadowed belly, its rock seams and lichen fixed to the body (they
 * ride its lean), two-bone IK arms from the shoulders to fists planted on the ground, stubby hind legs, faceted quartz
 * prisms (shade face, lit face, a ridge that catches the light, and the inner light rising with `glow`), internal
 * contours where a near part overlaps a far one, then a 1-px outline in its darkest colour.
 * Clips (the def's fps fit the brain's stages): idle 6 (breath, the crown pulsing), move 8 (a lateral-sequence knuckle
 * walk, the hump rolling), windup 10 (it gathers, rears with a fist high, slams it down, then grinds into a sprinter's
 * crouch as the crown floods with light: the glint on the crown and knuckles), attack 6 (the charge: a rotary gallop,
 * head low, crown forward), recover 6 (the skid: braced back on its fists, then it settles), stun 12 (rocked off the
 * wall, slumped and swaying, the eye dim, then it shakes it off), hurt 3, death 6 (the eye goes out, the crown
 * shatters, it sinks onto its fists and crumbles). 14 colours: `CLUBS` void, stone ×4, crystal ×3, biolume ×2, moss ×2
 * + the universal glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, linePoints, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 64;
const H = 56;
/** Anatomy is laid out on a 48-px-tall stage; the frame adds headroom above for the rear-up. */
const G = H - 48;
const r = CLUBS.ramps;
const c = (rp: string, i: number): string => r[rp]![i]!;
const palette = [
  '#000000', c('void', 1),
  c('stone', 0), c('stone', 1), c('stone', 2), c('stone', 3),
  c('crystal', 0), c('crystal', 1), c('crystal', 2),
  c('biolume', 0), c('biolume', 1),
  c('moss', 1), c('moss', 2),
  UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const S0 = 2;
const S1 = 3;
const S2 = 4;
const S3 = 5;
const C0 = 6;
const C1 = 7;
const C2 = 8;
const B0 = 9;
const B1 = 10;
const M1 = 11;
const M2 = 12;
const X = 13;

const STONE = new Set([S0, S1, S2, S3]);
const HIDE = new Set([S0, S1, S2, S3, M1, M2]);

export type HulkPose = {
  /** Torso offset (px) and lean (degrees, + = nose down) about the hips. */
  bx: number;
  by: number;
  lean: number;
  /** Head offset in the body's frame (px). */
  hx: number;
  hy: number;
  /** Fists: offsets (px) from their planted rest, near then far ([dx, dy], dy − = lifted). */
  nf: readonly number[];
  ff: readonly number[];
  /** Hind feet: [near dx, near lift, far dx, far lift] (px). */
  feet: readonly number[];
  /** Crystal light 0–3 (the crown's inner light, the veins); the eye (≥ 1.5 lit, ≥ 0.5 dim, else out). */
  glow: number;
  eye: number;
  /** Crown shards still standing (5 → 0) and the death's glowing cracks (0–3). */
  crown: number;
  crack: number;
  /** The jaw dropped (px). */
  jaw: number;
  /** The windup's glint on the crown's tip and the knuckles. */
  glint: boolean;
};

const BASE: HulkPose = {
  bx: 0, by: 0, lean: 0, hx: 0, hy: 0, nf: [0, 0], ff: [0, 0], feet: [0, 0, 0, 0], glow: 1, eye: 2, crown: 5, crack: 0, jaw: 0, glint: false,
};

// ---- Anatomy (the body's frame, facing right).
const PIV = [22, 36] as const;
const SHOULDER = { near: [41, 22.5], far: [35.5, 21] } as const;
const HIP = { near: [18.5, 36.5], far: [24.5, 35.5] } as const;
/** Fists' planted centres and the hind feet (stage px). */
const FIST = { near: [53, 42], far: [44, 42.4] } as const;
const FOOT = { near: [17, 44.8], far: [26, 45] } as const;
const ARM = { upper: 10.5, fore: 10.5 };
const LEG = { thigh: 5.6, shin: 5.2 };
const HEAD = [49.5, 28] as const;
/** The torso's shading ellipsoid (body px). */
const BODY = { cx: 31, cy: 26, rx: 21, ry: 15 };
/** Crown shards: root (body px), angle (deg, 90 up), length, half width. Index 0 is the great one (the glint). */
const SHARDS: readonly (readonly [number, number, number, number, number])[] = [
  [32, 14.5, 98, 17, 3.4],
  [39, 14.5, 72, 12, 2.8],
  [25.5, 18, 124, 11.5, 2.6],
  [44.5, 18, 50, 8, 2.2],
  [19.5, 24, 146, 8.5, 2],
];
/** Which shards go first as the crown splinters (death). */
const CROWN_ORDER = [4, 3, 1, 2, 0];

// ---- The light (as the kit's): x right, y down, z to the viewer.
const LV = ((): readonly [number, number, number] => {
  const v = [0.5, -0.72, 0.48];
  const n = Math.hypot(v[0]!, v[1]!, v[2]!);
  return [v[0]! / n, v[1]! / n, v[2]! / n];
})();

interface Xf {
  to(x: number, y: number): [number, number];
  from(x: number, y: number): [number, number];
  s(f: Sdf): Sdf;
  /** A body angle (deg, 90 up) in the frame. */
  ang(deg: number): number;
}

function xform(p: HulkPose): Xf {
  const th = rad(p.lean);
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  const [px, py] = PIV;
  const from = (x: number, y: number): [number, number] => {
    const dx = x - p.bx - px;
    const dy = y - p.by - G - py;
    return [px + cs * dx + sn * dy, py - sn * dx + cs * dy];
  };
  return {
    to: (x, y) => {
      const dx = x - px;
      const dy = y - py;
      return [px + cs * dx - sn * dy + p.bx, py + sn * dx + cs * dy + p.by + G];
    },
    from,
    s: (f) => (x, y) => {
      const [bx, by] = from(x, y);
      return f(bx, by);
    },
    ang: (deg) => deg - p.lean,
  };
}

const tone = (v: number, tones: readonly number[], cuts: readonly number[]): number => {
  let i = 0;
  while (i < cuts.length && v > cuts[i]!) i++;
  return tones[i]!;
};
/** Seeded-free value noise for the lichen (body px). */
const lichen = (x: number, y: number): number => Math.sin(1.9 * x + 0.3) * Math.sin(1.3 * y + 2.1) + 0.55 * Math.sin(3.7 * x - 1.1 * y);

/** Near stone: rim, a shadowed underside, three steps by the bulge. */
const nearStone = (bias = 0) => (l: Lit): number =>
  l.rim > 0.6 && l.d > -1.05 ? S3 : l.ny > 0.68 && l.d > -1.6 ? S0 : tone(l.light + bias, [S0, S1, S2, S3], [0.34, 0.6, 0.86]);
/** Far stone: a step darker, a soft lit edge. */
const farStone = (l: Lit): number => (l.rim > 0.65 && l.d > -1.05 ? S2 : l.ny > 0.5 ? S0 : tone(l.light, [S0, S1], [0.62]));

function paint(p: HulkPose): Canvas {
  const cv = new Canvas(W, H);
  const xf = xform(p);
  const veinTone = p.glow >= 2.5 ? B1 : p.glow >= 0.5 ? B0 : S0;

  const limb = (sh: readonly number[], target: readonly number[], a: number, b: number, bend: 1 | -1) => {
    const [sx, sy] = xf.to(sh[0]!, sh[1]!);
    return { sx, sy, ...ik(sx, sy, target[0]!, target[1]!, a, b, bend) };
  };
  const fistAt = (rest: readonly number[], off: readonly number[]): [number, number] => [rest[0]! + off[0]!, G + Math.min(rest[1]! + off[1]!, 42)];

  // ---- Far side: the far hind leg, the far arm and fist (a step darker).
  const footF: [number, number] = [FOOT.far[0] + p.feet[2]!, G + FOOT.far[1] - p.feet[3]!];
  {
    const [hx, hy] = xf.to(HIP.far[0], HIP.far[1]);
    const k = ik(hx, hy, footF[0], footF[1] - 1.4, LEG.thigh, LEG.shin, -1);
    cv.part(sdf.union(sdf.capsule(hx, hy, k.jx, k.jy, 4.4, 3.8), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 3.8, 3.4), sdf.ellipse(footF[0] + 0.8, footF[1], 5.2, 2.2)), farStone, { contour: O, depth: 2.5 });
  }
  const fF = fistAt(FIST.far, p.ff);
  {
    const a = limb(SHOULDER.far, [fF[0] - 1, fF[1] - 2.2], ARM.upper, ARM.fore, -1);
    cv.part(
      sdf.union(sdf.capsule(a.sx, a.sy, a.jx, a.jy, 4.6, 3.8), sdf.capsule(a.jx, a.jy, a.ex, a.ey, 3.8, 4.4), sdf.box(fF[0], fF[1], 4.9, 3.9, 0, 2.2)),
      farStone,
      { contour: O, depth: 2.5 },
    );
  }

  // ---- The torso: haunch, chest and hump in one smooth mass; seams, lichen and veins fixed to the body.
  const torso = xf.s(
    sdf.smooth(
      3,
      sdf.ellipse(19, 33, 10, 8.5),
      sdf.ellipse(30, 31, 11, 8.5),
      sdf.ellipse(35, 23, 12.5, 11.5, rad(-15)),
    ),
  );
  const th = rad(p.lean);
  const torsoId = cv.part(
    torso,
    (l) => {
      const [bx, by] = xf.from(l.x + 0.5, l.y + 0.5);
      // Lichen on the upward-facing crust of the hump and haunch.
      if (l.ny < -0.35 && l.d > -2.6 && by < 30 && lichen(bx, by) > 0.25) return l.d > -1.2 && lichen(bx, by) > 0.7 ? M2 : M1;
      if (l.rim > 0.6 && l.d > -1.05) return S3;
      if (l.ny > 0.6 && l.d > -1.8) return S0;
      // One great ellipsoid's light over the whole mass (turned with the lean), plus the kit's edge bulge.
      const u = (bx - BODY.cx) / BODY.rx;
      const v = (by - BODY.cy) / BODY.ry;
      const z = Math.sqrt(Math.max(0.05, 1 - u * u - v * v));
      const nx = Math.cos(th) * u - Math.sin(th) * v;
      const ny = Math.sin(th) * u + Math.cos(th) * v;
      const lam = Math.max(0, (nx * LV[0] + ny * LV[1] + z * LV[2]) / Math.hypot(nx, ny, z));
      return tone(0.55 * lam + 0.45 * l.light, [S0, S1, S2, S3], [0.42, 0.66, 0.9]);
    },
    { contour: O, depth: 4 },
  );
  // Rock seams: grooves across the flank and hump (body polylines), on stone only.
  const trace = (pts: readonly (readonly [number, number])[], col: number, only: ReadonlySet<number>, part?: number): void => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = xf.to(pts[i]![0], pts[i]![1]);
      const [bx, by] = xf.to(pts[i + 1]![0], pts[i + 1]![1]);
      for (const [x, y] of linePoints(Math.floor(ax), Math.floor(ay), Math.floor(bx), Math.floor(by)))
        if (only.has(cv.get(x, y)) && (part === undefined || cv.own[y * W + x] === part)) cv.set(x, y, col);
    }
  };
  const SEAMS: readonly (readonly (readonly [number, number])[])[] = [
    [[27, 27], [25.5, 31], [27, 35], [26, 39]],
    [[36.5, 29], [38.5, 33], [37.5, 37.5]],
    [[15, 28.5], [13.5, 32], [14.5, 36]],
    [[43, 21], [45, 24.5]],
  ];
  for (const s of SEAMS) trace(s, S0, STONE, torsoId);
  // Veins: cyan cracks from the crown's roots down the hide.
  const VEINS: readonly (readonly (readonly [number, number])[])[] = [
    [[30, 17.5], [29, 20.5], [30, 23], [29, 26]],
    [[23.5, 21.5], [22, 24], [23, 27], [21.5, 30]],
    [[38, 17], [36.5, 19.5], [37.5, 22]],
  ];
  for (const v of VEINS) trace(v, veinTone, HIDE, torsoId);

  // ---- The crown: faceted quartz prisms rooted in the hump.
  const standing = new Set(CROWN_ORDER.slice(5 - Math.max(0, Math.min(5, Math.round(p.crown)))));
  SHARDS.forEach(([rx, ry, deg, len, hw], i) => {
    if (!standing.has(i)) return;
    const [x0, y0] = xf.to(rx, ry);
    const a = rad(xf.ang(deg));
    const dx = Math.cos(a);
    const dy = -Math.sin(a);
    const qx = -dy;
    const qy = dx;
    const at = (u: number, v: number): [number, number] => [x0 + dx * u + qx * v, y0 + dy * u + qy * v];
    const shape = sdf.poly([at(-2.5, -hw), at(len * 0.7, -hw * 0.92), at(len, 0), at(len * 0.7, hw * 0.92), at(-2.5, hw)]);
    // The side that faces the light is the lit face.
    const litSide = qx * LV[0] + qy * LV[1] > 0 ? 1 : -1;
    const g = p.glow;
    cv.part(
      shape,
      (l) => {
        const px = l.x + 0.5 - x0;
        const py = l.y + 0.5 - y0;
        const u = px * dx + py * dy;
        const v = (px * qx + py * qy) * litSide;
        // Three faces of a hexagonal prism: the shade face, the front face, the lit face (narrowing to the tip).
        const wv = u > len * 0.7 ? hw * 0.92 * (len - u) / (len * 0.3) : hw;
        const f = v / Math.max(0.6, wv);
        if (u < 1) return C0;
        // The ridge between the front and lit faces catches the light; the glow lights it from root to tip.
        const ridge = f > 0.18 && f < 0.18 + 1 / Math.max(1, wv);
        if (ridge && u > 1.5) return g >= 2.4 || u > len * (1.05 - 0.3 * g) ? X : C2;
        if (f > 0.18) return C2;
        // The front face: the inner light climbs it with the glow.
        if (f > -0.42) return u < len * (0.12 + 0.28 * g) ? C2 : C1;
        return g >= 2.6 ? C1 : C0;
      },
      { contour: O, depth: 1.5 },
    );
  });
  // Lichen tufts at the roots, burying them in the crust.
  SHARDS.forEach(([rx, ry, deg], i) => {
    if (!standing.has(i)) return;
    for (const dv of [-2.5, 2.5]) {
      const a = rad(deg);
      const [x, y] = xf.to(rx + Math.sin(a) * dv, ry + Math.cos(a) * dv + 1);
      const X0 = Math.round(x);
      const Y0 = Math.round(y);
      if (HIDE.has(cv.get(X0, Y0))) cv.set(X0, Y0, M2);
    }
  });

  // ---- The near hind leg.
  const footN: [number, number] = [FOOT.near[0] + p.feet[0]!, G + FOOT.near[1] - p.feet[1]!];
  {
    const [hx, hy] = xf.to(HIP.near[0], HIP.near[1]);
    const k = ik(hx, hy, footN[0], footN[1] - 1.4, LEG.thigh, LEG.shin, -1);
    const id = cv.part(
      sdf.union(sdf.capsule(hx, hy, k.jx, k.jy, 5, 4.2), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 4.2, 3.8), sdf.ellipse(footN[0] + 0.8, footN[1], 5.8, 2.3)),
      nearStone(),
      { contour: O, depth: 2.5 },
    );
    // Toes.
    const ty = Math.min(H - 2, Math.round(footN[1] + 0.6));
    for (const tx of [3, 5]) if (cv.own[ty * W + Math.round(footN[0] + tx)] === id) cv.set(Math.round(footN[0] + tx), ty, S0);
  }

  // ---- The near arm: the shoulder, a huge forearm, the fist with crystal knuckles.
  const fN = fistAt(FIST.near, p.nf);
  const a = limb(SHOULDER.near, [fN[0] - 1.2, fN[1] - 2.4], ARM.upper, ARM.fore, -1);
  cv.part(sdf.capsule(a.sx, a.sy, a.jx, a.jy, 5.4, 4.6), nearStone(0.06), { contour: O, depth: 3.5 });
  cv.part(sdf.capsule(a.jx, a.jy, a.ex, a.ey, 4.8, 5.8), nearStone(0.1), { contour: O, depth: 3.5 });
  const fistId = cv.part(sdf.box(fN[0], fN[1], 6, 4.6, 0, 2.4), nearStone(0.12), { contour: O, depth: 2.5 });
  // Knuckle grooves.
  for (const kx of [-1.5, 1.5]) {
    const x = Math.round(fN[0] + kx);
    for (let y = Math.round(fN[1] - 1); y <= Math.round(fN[1] + 2); y++) if (cv.own[y * W + x] === fistId && cv.get(x, y) !== O) cv.set(x, y, S0);
  }
  // Crystal knuckles: three stubby spikes along the fist's top front.
  const knuckles: [number, number][] = [];
  for (const [kx, kh] of [[0.5, 2], [2.8, 3], [4.8, 2]] as const) {
    const x = Math.round(fN[0] + kx);
    const y0 = Math.round(fN[1] - 4.2);
    for (let k = 0; k < kh; k++) cv.set(x, y0 - k, k === kh - 1 ? C2 : C1);
    cv.set(x + 1, y0, C0);
    knuckles.push([x, y0 - kh + 1]);
  }

  // ---- The head: a blunt skull low between the shoulders, a heavy brow, a jaw with a crystal underbite.
  const [hcx, hcy] = xf.to(HEAD[0] + p.hx, HEAD[1] + p.hy);
  const skull = sdf.smooth(
    1.8,
    sdf.ellipse(hcx, hcy, 6.4, 5.2),
    sdf.ellipse(hcx - 1.2, hcy - 2.6, 5.6, 3),
    sdf.ellipse(hcx + 2, hcy + 3.2 + p.jaw, 4.8, 2.8),
  );
  const head = cv.part(skull, nearStone(0.05), { contour: O, depth: 3 });
  const mine = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && cv.own[y * W + x] === head;
  const ex = Math.round(hcx + 2.4);
  const ey = Math.round(hcy - 0.6);
  // The brow: a hard shadow line over the eye socket, its ridge lit above.
  for (let x = ex - 5; x <= ex + 2; x++) {
    if (mine(x, ey - 1) && cv.get(x, ey - 1) !== O) cv.set(x, ey - 1, S0);
    if (mine(x, ey - 2) && cv.get(x, ey - 2) !== O && x > ex - 3) cv.set(x, ey - 2, S3);
  }
  const eye = p.eye >= 1.5 ? 2 : p.eye >= 0.5 ? 1 : 0;
  if (mine(ex, ey)) {
    if (eye === 2) cv.set(ex, ey, B1).set(ex + 1, ey, B1).set(ex - 1, ey, B0);
    else if (eye === 1) cv.set(ex, ey, B0).set(ex + 1, ey, S0);
    else cv.set(ex - 1, ey, O).set(ex, ey, O).set(ex + 1, ey, O);
  }
  // The mouth line and the underbite.
  const my = Math.round(hcy + 2.4 + p.jaw * 0.6);
  for (let x = Math.round(hcx); x <= Math.round(hcx + 5.6); x++) if (mine(x, my) && cv.get(x, my) !== O) cv.set(x, my, O);
  for (const tx of [2, 4.4]) {
    const x = Math.round(hcx + tx);
    if (mine(x, my)) cv.set(x, my, C2);
    if (mine(x, my - 1) && tx > 3) cv.set(x, my - 1, C1);
  }
  // A vein across the cheek.
  for (const [x, y] of linePoints(Math.round(hcx - 3), Math.round(hcy - 1), Math.round(hcx - 1), Math.round(hcy + 2))) if (mine(x, y) && cv.get(x, y) !== O) cv.set(x, y, veinTone);

  // ---- Death: cracks across the hide bleeding the last light.
  const DEATH: readonly (readonly (readonly [number, number])[])[] = [
    [[33, 13], [34.5, 18], [32.5, 22], [34, 27], [32.5, 31]],
    [[20, 24], [22.5, 28], [20.5, 32], [22, 37]],
    [[42, 26], [40.5, 30], [42, 34]],
  ];
  DEATH.forEach((ck, i) => {
    if (p.crack < i + 0.5) return;
    trace(ck, O, HIDE);
    for (let j = 0; j + 1 < ck.length; j++) {
      const [ax, ay] = xf.to(ck[j]![0] - 1, ck[j]![1]);
      const [bx, by] = xf.to(ck[j + 1]![0] - 1, ck[j + 1]![1]);
      for (const [x, y] of linePoints(Math.floor(ax), Math.floor(ay), Math.floor(bx), Math.floor(by))) if (HIDE.has(cv.get(x, y)) && p.glow >= 1) cv.set(x, y, p.glow >= 2 ? C2 : C1);
    }
  });

  // The ground line: row 47 is the feet's outline.
  for (let x = 0; x < W; x++) cv.set(x, H - 1, 0);
  cv.tidy({ spurs: false });
  cv.outline(O);

  if (p.glint) {
    const [rx, ry, deg, len] = SHARDS[0]!;
    const [x0, y0] = xf.to(rx, ry);
    const aa = rad(xf.ang(deg));
    const tx = Math.round(x0 + Math.cos(aa) * (len - 1));
    const ty = Math.round(y0 - Math.sin(aa) * (len - 1));
    cv.set(tx, ty, X).set(tx - 1, ty, X).set(tx + 1, ty, X).set(tx, ty - 1, X).set(tx, ty + 1, X).set(tx, ty - 2, X);
    for (const [kx, ky] of knuckles) cv.set(kx, ky, X).set(kx, ky - 1, X);
  }
  return cv;
}

// ---- Clips. Times run 0–1 over each clip; the def's fps map them onto the brain's ticks.
const TAU = Math.PI * 2;
const poses = (keys: readonly Key<HulkPose>[], n: number, from: Partial<HulkPose> = {}): HulkPose[] => sample({ ...BASE, ...from }, keys, frames(n, true));

/** Breathing: the hump rises and settles, the head lifts a touch, the crown's light pulses. */
const idle: HulkPose[] = frames(6).map((t) => ({
  ...BASE,
  by: 0.6 - 0.6 * Math.cos(TAU * t),
  lean: 0.8 * Math.sin(TAU * t - 0.4),
  hy: 0.5 * Math.sin(TAU * t - 0.9),
  glow: 1.1 + 0.6 * Math.sin(TAU * t),
}));

/** The knuckle walk: a lateral sequence (near foot, near fist, far foot, far fist, a quarter apart), the hump rolling. */
const STRIDE = 11;
const gait = (phase: number, stance: number, stride: number, lift: number): [number, number] => {
  const q = ((phase % 1) + 1) % 1;
  if (q < stance) return [stride / 2 - (stride * q) / stance, 0];
  const u = (q - stance) / (1 - stance);
  return [-stride / 2 + stride * ease.inOut(u), -lift * Math.sin(Math.PI * u)];
};
const move: HulkPose[] = frames(8).map((t) => {
  const nFoot = gait(t, 0.7, STRIDE, 2.4);
  const nFist = gait(t + 0.75, 0.7, STRIDE, 3.4);
  const fFoot = gait(t + 0.5, 0.7, STRIDE, 2.4);
  const fFist = gait(t + 0.25, 0.7, STRIDE, 3.4);
  return {
    ...BASE,
    nf: [nFist[0], nFist[1]],
    ff: [fFist[0], fFist[1]],
    feet: [nFoot[0], -nFoot[1], fFoot[0], -fFoot[1]],
    by: 0.6 + 0.6 * Math.cos(2 * TAU * t),
    lean: 1.2 + 1.4 * Math.sin(TAU * t + 0.6),
    bx: 0.6 * Math.sin(TAU * t),
    hy: 0.6 * Math.sin(2 * TAU * t + 1.2),
    glow: 1.1,
  };
});

/**
 * The windup (84 ticks; 10 frames at 14 fps, the last at tick 77): it settles back and gathers (0–2), rears with the
 * near fist high (2–4), slams it down (frame 5, tick 43: the stomp), then grinds into a sprinter's crouch, weight
 * back, head low, while the crown floods with light (6–9; the glint on the last two).
 */
export const WINDUP_FPS = 14;
export const WINDUP_SLAM_FRAME = 5;
const windup = poses(
  [
    { at: 0, pose: { lean: -1, by: 0.8, bx: -0.6, glow: 1.2 } },
    { at: 0.16, pose: { lean: -5, by: -0.4, bx: -1.6, hy: -0.8, nf: [-3, -12], glow: 1.5 }, ease: ease.inOut },
    { at: 0.36, pose: { lean: -12, by: -2.2, bx: -2.6, hy: -1.4, hx: -0.6, nf: [-8, -33], jaw: 1.4, glow: 1.8 }, ease: ease.out },
    { at: 0.5, pose: { lean: -13, by: -2.6, bx: -2.8, nf: [-8.5, -35], jaw: 1.8, glow: 1.9 }, ease: ease.inOut },
    { at: 0.56, pose: { lean: 5, by: 2, bx: 1.2, hy: 0.6, hx: 1, nf: [2, 0], ff: [-1, 0], jaw: 0.6, glow: 2.3 }, ease: ease.in3 },
    { at: 0.72, pose: { lean: 4.5, by: 2.2, bx: 0, hy: 0.6, hx: 0.8, nf: [0.5, 0], ff: [-2, 0], feet: [-2, 0, -2, 0], jaw: 0, glow: 2.5 }, ease: ease.out },
    { at: 0.88, pose: { lean: 5, by: 2.6, bx: -1.6, hy: 0.8, hx: 1, nf: [-0.5, 0], ff: [-3, 0], feet: [-3, 0, -3, 0], glow: 2.8, glint: true }, ease: ease.inOut },
    { at: 1, pose: { lean: 5.2, by: 2.8, bx: -2, hy: 0.9, hx: 1.2, glow: 3 } },
  ],
  10,
);

/** The charge: a rotary gallop (both fists strike, then the hind feet swing under), head low, crown forward. */
export const ATTACK_FPS = 16;
const attack: HulkPose[] = frames(6).map((t) => {
  const nFist = gait(t, 0.45, 14, 6);
  const fFist = gait(t + 0.9, 0.45, 14, 6);
  const nFoot = gait(t + 0.5, 0.45, 12, 3);
  const fFoot = gait(t + 0.4, 0.45, 12, 3);
  return {
    ...BASE,
    nf: [nFist[0] - 3, nFist[1]],
    ff: [fFist[0] - 1, fFist[1]],
    feet: [nFoot[0] + 1, -nFoot[1], fFoot[0] + 1, -fFoot[1]],
    lean: 4.5 + 2.5 * Math.cos(TAU * t),
    by: 1.8 - 1.5 * Math.sin(TAU * t + 0.6),
    bx: -0.6 + 1.2 * Math.cos(TAU * t),
    hx: 1.2,
    hy: 1.2 + 0.6 * Math.cos(TAU * t + 1),
    glow: 2.6,
    jaw: 0.8,
  };
});

/** The skid (60 ticks; 6 at 12 fps, held): braced back on its fists dug in ahead, then it settles. */
const recover = poses(
  [
    { at: 0, pose: { lean: -6, by: 1.6, bx: -2.6, hx: -1, hy: -0.8, nf: [6, 0], ff: [5, 0], feet: [2, 0, 2, 0], glow: 2.4 } },
    { at: 0.3, pose: { lean: -7.5, by: 2, bx: -3, nf: [6.5, 0], ff: [5.5, 0], glow: 2 }, ease: ease.out },
    { at: 0.7, pose: { lean: -2.5, by: 1.2, bx: -1.2, hx: 0, hy: 0, nf: [2.5, 0], ff: [2, 0], feet: [0.6, 0, 0.6, 0], glow: 1.5 } },
    { at: 1, pose: { lean: 0, by: 0.6, bx: 0, nf: [0, 0], ff: [0, 0], feet: [0, 0, 0, 0], glow: 1.2 } },
  ],
  6,
);

/** The stun (144 ticks; 12 at 10 fps, held): rocked back off the wall, slumped, swaying with the eye dim, then it
 * shakes it off and rises. */
const stun = poses(
  [
    { at: 0, pose: { lean: -9, by: -0.6, bx: -3.4, hx: -2, hy: -2, nf: [-3, -2], ff: [-2, 0], glow: 3, eye: 1, jaw: 1.6 } },
    { at: 0.1, pose: { lean: -4, by: 1.6, bx: -2.4, hx: -1, hy: 0.6, nf: [-2, 0], glow: 2.2, jaw: 1.2 }, ease: ease.out },
    { at: 0.28, pose: { lean: 4, by: 4, bx: -1, hx: 0.6, hy: 3.4, nf: [-1, 0], ff: [-1, 0], glow: 1.4, jaw: 1.6 }, ease: ease.inOut },
    { at: 0.45, pose: { lean: 6, by: 4.4, bx: -0.4, hx: 1.2, hy: 4.2, glow: 1, jaw: 1.4 } },
    { at: 0.6, pose: { lean: 4.5, by: 4.2, bx: -1.2, hx: -0.4, hy: 3.6, glow: 1.2 } },
    { at: 0.74, pose: { lean: 6.5, by: 4.4, bx: -0.2, hx: 1.4, hy: 4.4, glow: 1 } },
    { at: 0.86, pose: { lean: 1, by: 2.4, bx: -0.8, hx: -1.2, hy: 1, glow: 1.3, eye: 2, jaw: 0.4 }, ease: ease.inOut },
    { at: 1, pose: { lean: 0.5, by: 1, bx: 0, hx: 0, hy: 0.2, nf: [0, 0], ff: [0, 0], glow: 1.2, jaw: 0 } },
  ],
  12,
);

/** Hurt (3 at 30 fps, held): the head snaps back, the shoulders flinch, then it holds braced. */
const hurt = poses(
  [
    { at: 0, pose: { lean: -6, bx: -2.4, by: -0.6, hx: -2.6, hy: -1.6, nf: [-2, -1.5], eye: 1, glow: 1.8, jaw: 1 } },
    { at: 0.5, pose: { lean: -7, bx: -2.8, by: -0.4, hx: -3, hy: -1.8, nf: [-2.5, -1] }, ease: ease.out },
    { at: 1, pose: { lean: -4.5, bx: -2, by: 0, hx: -2, hy: -1, nf: [-1.5, 0], jaw: 0.6 } },
  ],
  3,
);

/** Death (40 ticks; 6 at 18 fps): the eye goes out and the crown shatters; it sinks onto its fists and crumbles. */
const death = poses(
  [
    { at: 0, pose: { eye: 0, lean: -5, bx: -1.6, hy: -1, glow: 3, crack: 1, crown: 4, jaw: 1.6 } },
    { at: 0.2, pose: { lean: -2, by: 1.6, hy: 0.6, crack: 2, crown: 3, glow: 2.6 } },
    { at: 0.45, pose: { lean: 6, by: 4.6, bx: 0.6, hy: 3, crack: 3, crown: 1, glow: 2, nf: [2, 0], ff: [3, 0], feet: [-1.5, 0, -1.5, 0] } },
    { at: 0.7, pose: { lean: 10, by: 8, bx: 1.4, hy: 4.6, crown: 0, glow: 1.2, nf: [4, 0], ff: [5, 0], feet: [-2.5, 0, -2.5, 0] } },
    { at: 1, pose: { lean: 12, by: 11, bx: 2, hy: 5.4, glow: 0, nf: [5.5, 0], ff: [6.5, 0], feet: [-3.5, 0, -3.5, 0] } },
  ],
  6,
);

/** The great shard's tip (px from the feet, facing right) in a pose: where the brain's crown effects sit. */
export function crownOf(p: HulkPose): { x: number; y: number } {
  const xf = xform(p);
  const [rx, ry, deg, len] = SHARDS[0]!;
  const [x0, y0] = xf.to(rx, ry);
  const a = rad(xf.ang(deg));
  return { x: x0 + Math.cos(a) * len * 0.6 - W / 2, y: y0 - Math.sin(a) * len * 0.6 - H };
}
export const hulkClips = { idle, move, windup, attack, recover, stun, hurt, death } as const;

const rows = (ps: readonly HulkPose[]): string[][] => ps.map((q) => paint(q).rows());
const sheet: GridSheet = {
  id: 'clubs-quartz-hulk',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    idle: rows(idle),
    move: rows(move),
    windup: rows(windup),
    attack: rows(attack),
    recover: rows(recover),
    stun: rows(stun),
    hurt: rows(hurt),
    death: rows(death),
  },
};

export default sheet;
