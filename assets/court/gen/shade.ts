/**
 * The Shade (`court-shade`, the 7s' boss; the user, 2026-12-12: first "a dude that looks like this", then "more like a
 * shady assassin", then "change the shades character model so he looks similar to nil, but just black and with the
 * white eyes ... he also has an black edge similar to nils edge"): Nil's own shadow. He is painted from Nil's rig and
 * after Nil's painter (`../../core/grids/nil.grid.ts`, `src/content/core/nilRig.ts`) at 1.5× Nil's size: the round hood
 * with its swept tail, the cloak with its trimmed hem, the scarf (its two tails painted into the frame, streaming with
 * his motion), the short legs and boots, the notched blade; but all of it black, with two white eyes in the dark of the
 * hood where Nil wears his half-mask, and the Edge itself black, its cool edge a grey line.
 *
 * 96×64 frames, facing right, the soles on the bottom row, his centre on column 48, standing ≈ 44 px tall. Every clip
 * (but the roar and the death, which the framework plays by name) comes twice: plain for the white limbo of phase 1, and
 * suffixed `2` with a 1-px white outline for phase 2, when the limbo inverts to black (`src/content/court/arena/limbo.view.ts`).
 * The clip lengths are the ones `src/content/court/bosses/shade.ts` plays (`SHADE_ANIMS`): keep the two in step.
 * Black, greys and white only (the limbo has no colour) plus the windup glint. Deterministic: no RNG.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { NIL_BASE, nilJoints, type NilPose } from '../../../src/content/core/nilRig.ts';
import { Canvas, ease, frames, ik, linePoints, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

export const SW = 96;
export const SH = 64;
/** Nil's rig at this scale (rig px → frame px). */
const S = 1.5;
const CX = 48;
/** The rig's ground line (y = 0) in the frame: the soles' outline sits on the bottom row. */
const GROUND = 63;
const R = Math.PI / 180;

/** 1 ink · 2–4 cloth dark, mid, lit · 5 trim, guard · 6 the Edge's edge · 7 white (eyes, phase-2 outline) · 8 glint · 9 smear grey. */
const PALETTE = ['#000000', '#000000', '#0d0d0f', '#1a1a1d', '#2c2c31', '#4a4a51', '#a2a2ac', '#ffffff', '#fff4c8', '#b4b4bc'];
const INK = 1;
const C0 = 2;
const C1 = 3;
const C2 = 4;
const TRIM = 5;
const EDGE = 6;
const WHITE = 7;
const GLINT = 8;
const SMEAR = 9;

type Pt = readonly [number, number];

/** Nil's pose, plus the Shade's own: his eyes, glints, the swing's smear, the scarf's wind, sinking, flaking. */
export type ShadePose = { [K in keyof NilPose]: NilPose[K] } & {
  /** Whole-figure x offset (rig px, + forward): the roar's shudder. */
  bx: number;
  /** The scarf tails streamed back (0–1). */
  wind: number;
  /** 0 shut, 1 open, 2 blazing. */
  eyes: number;
  /** Windup glints: 'n' the Edge's tip, 'e' between the eyes. */
  glint: string;
  /** The swing's smear: the tip's angle about the shoulder where it began (deg), or NaN for none. */
  smear: number;
  /** Sunk into the floor (px) and the shadow pool's half width at the feet (px). */
  sink: number;
  pool: number;
  /** Specks of shadow flaking off (the death). */
  flake: number;
};

const BASE: ShadePose = { ...NIL_BASE, bx: 0, wind: 0.15, eyes: 1, glint: '', smear: NaN, sink: 0, pool: 0, flake: 0 };

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** A hash for the flakes (deterministic). */
const hash = (a: number, b: number): number => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Shades by the light: dark, mid, light, and a lit rim on edges that face it (Nil's `shade3`). */
const shade3 = (dark: number, mid: number, light: number, cuts: readonly [number, number] = [0.44, 0.74], rimAt = 0.6) => (l: Lit): number => {
  if (l.rim > rimAt && l.d > -1.05) return light;
  return l.light > cuts[1] ? light : l.light > cuts[0] ? mid : dark;
};

/** A quadratic Bézier from a through control c to b, n points. */
function bez(a: Pt, c: Pt, b: Pt, n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
  }
  return out;
}

/** Paints one pose; `two` adds phase 2's white outline and whitens the smear. */
export function drawShade(p: ShadePose, two: boolean): Canvas {
  const cv = new Canvas(SW, SH);
  const X = (x: number): number => CX + (x + p.bx) * S;
  const Y = (y: number): number => GROUND - y * S;
  const cp = (q: Pt): [number, number] => [X(q[0]), Y(q[1])];
  const j = nilJoints(p);
  const { up, fwd, neck } = j;
  const at = (o: Pt, f: number, u: number): Pt => [o[0] + fwd[0] * f + up[0] * u, o[1] + fwd[1] * f + up[1] * u];

  /** A limb: two tapered capsules through an IK joint (frame px). */
  const limb = (a: Pt, b: Pt, len: number, bend: 1 | -1, r0: number, r1: number, r2: number): { shape: Sdf; end: Pt } => {
    const k = ik(a[0], a[1], b[0], b[1], len * S, len * S, bend);
    return { shape: sdf.union(sdf.capsule(a[0], a[1], k.jx, k.jy, r0 * S, r1 * S), sdf.capsule(k.jx, k.jy, k.ex, k.ey, r1 * S, r2 * S)), end: [k.ex, k.ey] };
  };

  const leg = (hip: Pt, foot: Pt, near: boolean): void => {
    const l = limb(cp(hip), [X(foot[0]), Y(foot[1]) - 1.1 * S], 4.7, -1, 1.35, 1.15, 0.95);
    cv.part(l.shape, near ? shade3(C0, C1, C2, [0.35, 0.82], 0.55) : () => C0, { contour: INK, depth: 3 });
    const [ex, ey] = l.end;
    const boot = sdf.union(sdf.capsule(ex - 0.6 * S, ey + 0.4 * S, ex + 1.9 * S, ey + 0.6 * S, 1.05 * S, 0.8 * S), sdf.box(ex + 0.4 * S, ey + 0.9 * S, 1.6 * S, 0.6 * S));
    cv.part(boot, near ? (q) => (q.ny < -0.5 && q.d > -1 ? C1 : C0) : () => C0, { contour: INK, depth: 3 });
  };

  const arm = (shoulder: Pt, hand: Pt, bend: number, near: boolean): void => {
    const l = limb(cp(shoulder), cp(hand), 4.3, bend >= 0 ? 1 : -1, 1.45, 1.25, 1.05);
    cv.part(l.shape, near ? (q) => (q.ny < 0.2 && q.d > -1.1 ? C2 : q.light > 0.5 ? C2 : C1) : () => C0, { contour: INK, depth: 3 });
    cv.part(sdf.circle(l.end[0], l.end[1], 1.2 * S), () => C0, { contour: INK });
  };

  // ---- The scarf's two tails (behind everything): off the knot at the back of his neck, hanging when he stands,
  // streaming back when he moves.
  const ribbon = (x0: number, y0: number, n: number, r0: number, ph: number): Sdf => {
    const segs: Sdf[] = [];
    let ax = x0;
    let ay = y0;
    const w = p.wind;
    for (let i = 1; i <= n; i++) {
      const sway = Math.sin(2 * Math.PI * p.ph + ph + i * 0.9) * (0.4 + w) * Math.min(1, i / 3);
      const bx1 = ax - (0.9 + w * 2.6) * S + (w > 0.5 ? 0 : -sway * 0.5);
      const by1 = ay + (2.4 - w * 2.2) * S + (w > 0.5 ? sway : 0);
      segs.push(sdf.capsule(ax, ay, bx1, by1, r0 * (1 - (i - 1) / (n + 2)), r0 * (1 - i / (n + 2))));
      ax = bx1;
      ay = by1;
    }
    return sdf.union(...segs);
  };
  const [kx, ky] = cp(j.knot);
  const tails = sdf.union(ribbon(kx, ky, 5, 1.5 * S, 0), ribbon(kx + 0.5, ky + 1.5, 4, 1.25 * S, 1.9));

  // ---- Back to front, as Nil: the far arm, the legs, the tails, the cloak, the collar, the hood, the near arm.
  if (p.off) arm(j.shoulderB, p.oh, -1, false);
  leg(j.hipB, p.fb, false);
  leg(j.hipF, p.ff, true);
  cv.part(tails, (l) => (l.ny < -0.45 && l.d > -1.05 ? C2 : C1), { contour: INK, depth: 2 });
  if (!p.front) arm(j.shoulderF, p.hand, p.eb, true);

  // ---- The cloak: from the shoulders to a waving hem, its front edge and hem trimmed (Nil's gilt card edge, here a
  // grey line).
  const neckF = cp(at(neck, 1.7, 0.4));
  const neckB = cp(at(neck, -1.7, 0.4));
  const shF = cp(at(j.shoulderF, 1.1, -0.1));
  const shB = cp(at(j.shoulderB, -1.1, -0.1));
  const hemF: Pt = [X(p.px + 5.4 + p.cf), Y(p.hf)];
  const hemB: Pt = [X(p.px - 6.1 - p.cb), Y(p.hb)];
  const front = bez(shF, [Math.max(shF[0], hemF[0]) + 0.8 * S, (shF[1] + hemF[1]) / 2 - S], hemF, 12);
  const back = bez(hemB, [Math.min(shB[0], hemB[0]) - 1.4 * S, (shB[1] + hemB[1]) / 2 + S], shB, 12);
  const hem: [number, number][] = [];
  for (let i = 1; i < 16; i++) {
    const t = i / 16;
    const x = hemF[0] + (hemB[0] - hemF[0]) * t;
    const y = hemF[1] + (hemB[1] - hemF[1]) * t + 0.8 * S * Math.sin(Math.PI * t) - p.wave * S * Math.sin(2 * Math.PI * (p.ph + 1.2 * t));
    hem.push([x, y]);
  }
  const cloak = cv.part(sdf.poly([neckF, ...front, ...hem, ...back, neckB]), shade3(C0, C1, C2, [0.42, 0.72], 0.6), { contour: INK, depth: 5 });
  const mine = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < SW && y < SH && cv.own[y * SW + x] === cloak;
  const hemTop = Math.floor(Math.min(hemF[1], hemB[1]) - 5);
  for (let x = 0; x < SW; x++) {
    let y = SH - 1;
    while (y >= hemTop && !mine(x, y)) y--;
    if (y >= hemTop && mine(x, y)) cv.set(x, y, x >= hemF[0] - 2 ? TRIM : C2);
  }
  const top = Math.ceil(Math.min(shF[1], neckF[1]) + 4);
  for (let y = top; y < SH; y++) {
    let x = SW - 1;
    while (x >= 0 && !mine(x, y)) x--;
    if (x >= X(p.px)) cv.set(x, y, C2);
  }

  // ---- The scarf's collar and knot.
  const sa = cp(at(neck, -2.9, -0.3));
  const sb = cp(at(neck, 3, -0.9));
  cv.part(sdf.capsule(sa[0], sa[1], sb[0], sb[1], 1.8 * S, 1.7 * S), (l) => (l.ny < -0.45 && l.d > -1.05 ? C2 : l.ny > 0.5 && l.d > -1.05 ? C0 : C1), { contour: INK, depth: 2 });
  cv.part(sdf.circle(kx, ky, 1.45 * S), (l) => (l.ny < -0.3 ? C1 : C0), { contour: INK, depth: 2 });

  // ---- The hood: round, its tail swept back (painted long: Nil's live ribbon carries his on); the dark of it, two
  // white eyes in the dark.
  const [hx, hy] = cp(j.head);
  const ha = (p.hood + 2 * Math.sin(2 * Math.PI * p.ph)) * R;
  const ta: Pt = [hx - 2.2 * S, hy - 1.2 * S];
  const tb: Pt = [hx - 1.6 * S - Math.cos(ha) * 6.6 * S, ta[1] + Math.sin(ha) * 6.6 * S];
  const ha2 = ha + (0.35 + 0.25 * Math.sin(2 * Math.PI * p.ph + 1)) * (p.wind > 0.5 ? -0.4 : 1);
  const tc: Pt = [tb[0] - Math.cos(ha2) * 4.6 * S, tb[1] + Math.sin(ha2) * 4.6 * S];
  const hood = sdf.smooth(1.2 * S, sdf.circle(hx, hy, 4.75 * S), sdf.capsule(ta[0], ta[1], tb[0], tb[1], 2.5 * S, 1.6 * S), sdf.capsule(tb[0], tb[1], tc[0], tc[1], 1.6 * S, 0.7 * S));
  cv.part(hood, shade3(C0, C1, C2, [0.24, 0.54], 0.4), { contour: INK, depth: 4 });
  const fx0 = hx + 2.3 * S;
  const fy0 = hy + 0.6 * S;
  cv.part(sdf.ellipse(fx0, fy0, 2.5 * S, 3 * S), () => INK, { onPaint: true });
  const ex = Math.round(fx0);
  const ey = Math.round(fy0 - 1.5);
  if (p.eyes > 0) {
    for (const x of [ex - 3, ex + 1]) {
      for (let dy = 0; dy < 3; dy++) cv.set(x, ey + dy, WHITE).set(x + 1, ey + dy, WHITE);
      if (p.eyes >= 2) cv.set(x, ey - 1, EDGE).set(x + 1, ey - 1, EDGE);
    }
  } else {
    cv.line(ex - 3, ey + 2, ex - 2, ey + 2, TRIM).line(ex + 1, ey + 2, ex + 2, ey + 2, TRIM);
  }
  if (p.glint.includes('e')) {
    const gx = ex;
    const gy = Math.round(hy - 6 * S);
    cv.set(gx, gy, GLINT).set(gx - 1, gy, GLINT).set(gx + 1, gy, GLINT).set(gx, gy - 1, GLINT).set(gx, gy + 1, GLINT);
  }

  if (p.front) arm(j.shoulderF, p.hand, p.eb, true);
  cv.tidy({ spurs: false });
  cv.outline(INK, { skip: new Set([INK]) });

  // ---- The black Edge: a 2-px black spine, its cool edge one pixel to the lit side, a notch two-thirds up, a white
  // tip; a grey guard and pommel.
  const [hx0, hy0] = cp(p.hand);
  const t = (p.blade * Math.PI) / 180;
  const dx = Math.cos(t);
  const dy = -Math.sin(t);
  let nx = -dy;
  let ny = dx;
  if (ny > 0.05 || (Math.abs(ny) <= 0.05 && nx < 0)) {
    nx = -nx;
    ny = -ny;
  }
  const [ox, oy] = Math.abs(nx) > Math.abs(ny) ? [Math.sign(nx), 0] : [0, Math.sign(ny)];
  const L = p.bl * S;
  let tip: Pt | null = null;
  if (L > 0) {
    const pts = linePoints(Math.floor(hx0 + dx * 2.4), Math.floor(hy0 + dy * 2.4), Math.floor(hx0 + dx * L), Math.floor(hy0 + dy * L));
    pts.forEach(([x, y], i) => {
      const u = pts.length > 1 ? i / (pts.length - 1) : 1;
      cv.set(x, y, u > 0.96 ? WHITE : INK);
      if (u < 0.9) cv.set(x - ox, y - oy, INK);
      if (u < 0.1 || u > 0.93) return;
      if (u > 0.52 && u < 0.6) return; // the notch
      cv.set(x + ox, y + oy, EDGE);
    });
    tip = pts.at(-1) ?? null;
    const g: Pt = [hx0 + dx * 1.6, hy0 + dy * 1.6];
    cv.line(g[0] - nx * 2.4, g[1] - ny * 2.4, g[0] + nx * 2.4, g[1] + ny * 2.4, (u) => (u > 0.55 ? TRIM : C2));
    cv.set(Math.floor(hx0 - dx * 2), Math.floor(hy0 - dy * 2), TRIM);
    if (p.glint.includes('n') && tip) {
      const [gx, gy] = [Math.round(tip[0] + dx * 2), Math.round(tip[1] + dy * 2)];
      cv.set(gx, gy, GLINT).set(gx - 1, gy, GLINT).set(gx + 1, gy, GLINT).set(gx, gy - 1, GLINT).set(gx, gy + 1, GLINT);
    }
  }

  // ---- The swing's smear: an arc of streaks about the near shoulder, from where the tip began to where it is.
  if (Number.isFinite(p.smear) && tip) {
    const [sx, sy] = cp(j.shoulderF);
    const r = Math.hypot(tip[0] + 0.5 - sx, sy - (tip[1] + 0.5));
    const a1 = Math.atan2(sy - (tip[1] + 0.5), tip[0] + 0.5 - sx) / R;
    const a0 = p.smear;
    const lo = Math.min(a0, a1);
    const hi = Math.max(a0, a1);
    for (let y = 0; y < SH; y++)
      for (let x = 0; x < SW; x++) {
        const ddx = x + 0.5 - sx;
        const ddy = sy - (y + 0.5);
        const d = Math.hypot(ddx, ddy);
        let a = Math.atan2(ddy, ddx) / R;
        if (a < lo) a += 360;
        if (a < lo || a > hi || d < r - 4 || d > r + 1.2) continue;
        if (cv.get(x, y) !== 0) continue;
        const edge = d > r - 0.4 || d < r - 3;
        cv.set(x, y, two ? (edge ? SMEAR : WHITE) : edge ? C2 : INK);
      }
  }

  let f = cv;
  // ---- Sinking into the floor: the figure slides down and the frame's bottom (the floor) swallows it.
  if (p.sink > 0) {
    const s = new Canvas(SW, SH);
    const k = Math.round(p.sink);
    for (let y = 0; y < SH - k; y++) for (let x = 0; x < SW; x++) s.set(x, y + k, f.get(x, y));
    f = s;
  }
  const cx = X(0);
  if (p.pool > 0)
    for (let y = SH - 3; y < SH; y++) {
      const half = p.pool * Math.sqrt(Math.max(0, 1 - ((SH - 0.5 - y) / 3.2) ** 2));
      for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) f.set(x, y, y === SH - 3 ? C2 : INK);
    }
  if (p.flake > 0)
    for (let i = 0; i < Math.round(p.flake * 30); i++) {
      const x = Math.round(cx - 12 + hash(i, 3) * 24);
      const y = Math.round(SH - 4 - hash(i, 7) * 40 * p.flake);
      f.set(x, y, hash(i, 11) < 0.5 ? C2 : TRIM);
    }
  if (two) f.outline(WHITE, { skip: new Set([GLINT, WHITE]) });
  return f;
}

type Clip = { frames: ShadePose[]; fps: number; loop: boolean };
type K = Key<ShadePose>;

/** The clips (frames, fps, loop): `src/content/court/bosses/shade.ts` mirrors these as `SHADE_ANIMS`. */
export function shadeClips(): Record<string, Clip> {
  /** Keys over 0–1, `n` frames: a loop (wrapping) or a one-shot (first to last key). */
  const loop = (n: number, keys: readonly K[], base: ShadePose = GUARD): ShadePose[] => sample(base, keys, frames(n), { period: 1 });
  const once = (n: number, keys: readonly K[], base: ShadePose = GUARD): ShadePose[] => sample(base, keys, frames(n, true));
  /** Per-frame touches after sampling (eyes, glints, smears: not tweened). */
  const each = (list: ShadePose[], f: (p: ShadePose, i: number, t: number) => Partial<ShadePose>): ShadePose[] =>
    list.map((p, i) => ({ ...p, ...f(p, i, list.length > 1 ? i / (list.length - 1) : 0) }));

  /** His guard: lower and leaner than Nil's, the Edge low and forward, the far hand open behind. */
  const GUARD: ShadePose = {
    ...BASE, py: 8.4, lean: 12, ff: [3.8, 0], fb: [-3.4, 0], hand: [6.2, 10.4], blade: -32, off: 1, oh: [-3, 10.6],
    cf: 0.6, cb: 1.2, hf: 4.2, hb: 3.8, hood: -14, wave: 0.4,
  };
  const RAISED: Partial<ShadePose> = { py: 9.8, lean: -6, hy: 0.3, ff: [5, 0], fb: [-4.6, 0], hand: [1, 24.6], blade: 122, eb: -1, oh: [2.6, 22], cb: 2.2, hb: 6, hf: 5, hood: 18, wave: 0.7 };

  return {
    // His guard, breathing; a blink.
    idle: {
      fps: 8, loop: true,
      frames: each(loop(8, [{ at: 0, pose: {} }, { at: 0.5, pose: { py: 8.1, hy: -0.3, hand: [6.2, 10.1], blade: -35, hood: -18, ph: 0.5, cb: 1.5 } }]), (_p, i) => ({ eyes: i === 6 ? 0 : 1 })),
    },
    // Nil's run, leaner: the Edge trailing, the cloak and the scarf streaming.
    run: {
      fps: 16, loop: true,
      frames: frames(8).map((phi) => {
        const stance = 0.42;
        const foot = (q: number): Pt => {
          const f = ((q % 1) + 1) % 1;
          if (f < stance) return [4.8 - 9.6 * (f / stance), 0];
          const u = (f - stance) / (1 - stance);
          return [-4.8 + 9.6 * ease.inOut(u), 4.8 * Math.sin(Math.PI * u ** 0.8)];
        };
        const s = Math.sin(4 * Math.PI * phi);
        const bob = Math.cos(4 * Math.PI * (phi - 0.12));
        const a = foot(phi);
        const b = foot(phi + 0.5);
        return {
          ...BASE, px: 1, py: 8.5 + 0.7 * bob, lean: 22, hood: 14 + 4 * s, wind: 0.9, eyes: 2,
          cf: -1, cb: 4.4 + 0.7 * s, hf: 5, hb: 7.6 + 0.9 * Math.sin(4 * Math.PI * phi + 1.2), wave: 1, ph: phi * 2,
          ff: [a[0] + 1, a[1]], fb: [b[0] + 1, b[1]], hand: [1 + 0.8 * s, 11 + 0.5 * bob], blade: 200 + 4 * s, off: 0,
        };
      }),
    },
    // Rend's windup: a sprinter's crouch, the Edge drawn back low, its tip glinting.
    crouch: {
      fps: 12, loop: false,
      frames: each(once(6, [{ at: 0, pose: {} }, { at: 1, pose: { py: 5.6, lean: 34, hy: -0.8, ff: [5.4, 0], fb: [-5.4, 0], hand: [-1.6, 8.4], blade: 194, oh: [5, 9], cb: 3, hb: 3, hf: 2, hood: 8, wind: 0.4 }, ease: ease.out3 }]), (_p, _i, t) => ({ eyes: t > 0.4 ? 2 : 1, glint: t > 0.55 ? 'n' : '' })),
    },
    // Rend: flat out along the floor, the Edge forward and low.
    lunge: {
      fps: 20, loop: true,
      frames: [0, 1].map((i) => ({
        ...GUARD, py: 7, lean: 36, ff: [6 - i, 0.8 + i], fb: [-6.6 + i, 2.6 - i], hand: [9.4, 8.4], blade: -6, oh: [-5, 10],
        cf: -1.4, cb: 8, hf: 5, hb: 8.4, wave: 1, ph: i * 0.5, hood: 22, wind: 1, eyes: 2,
      })),
    },
    // The rake: the Edge sweeps up from the floor through his front.
    rake: {
      fps: 36, loop: false,
      frames: each(once(6, [
        { at: 0, pose: { py: 6.4, lean: 26, ff: [6, 0], fb: [-5, 0], hand: [9.4, 4.6], blade: -40, oh: [-4, 9], cb: 3, hb: 6, eyes: 2 } },
        { at: 0.4, pose: { py: 9.4, lean: 8, hand: [9.6, 16.4], blade: 52, hood: 4, ph: 0.3 }, ease: ease.out },
        { at: 1, pose: { py: 10, lean: 2, hy: 0.4, hand: [7.4, 21.6], blade: 82, eb: -1, hood: -10, ph: 0.6 }, ease: ease.out },
      ]), (_p, i) => ({ eyes: 2, smear: i >= 1 && i <= 3 ? -24 : NaN })),
    },
    // Flurry's windup: a fighter's guard, the far hand out in front, the Edge drawn back over the hip, glinting.
    stance: {
      fps: 12, loop: false,
      frames: each(once(6, [{ at: 0, pose: {} }, { at: 1, pose: { py: 8, lean: 8, ff: [5.2, 0], fb: [-4.8, 0], hand: [-2, 12.4], blade: 156, oh: [7, 15.6], cb: 2, hb: 4.6, hood: -4 }, ease: ease.out3 }]), (_p, _i, t) => ({ eyes: t > 0.3 ? 2 : 1, glint: t > 0.5 ? 'n' : '' })),
    },
    // Flurry: a downward cut, high back to low front (Nil's first side cut).
    slashA: {
      fps: 36, loop: false,
      frames: each(once(4, [
        { at: 0, pose: { lean: 12, py: 9.6, ff: [6, 0], fb: [-4, 0], hand: [7.4, 20], blade: 64, oh: [-4, 12], cb: 2, hb: 6 } },
        { at: 0.35, pose: { lean: 22, py: 8.6, hand: [10.4, 13], blade: -30, cb: 3, hb: 7, ph: 0.2 }, ease: ease.out },
        { at: 1, pose: { lean: 24, py: 8.2, hand: [9.6, 10], blade: -70, cb: 3.4, hb: 7.4, ph: 0.4 }, ease: ease.out },
      ]), (_p, i) => ({ eyes: 2, smear: i >= 1 && i <= 2 ? 96 : NaN })),
    },
    // Flurry: a thrust, the Edge driven straight through at Nil's height.
    slashB: {
      fps: 36, loop: false,
      frames: each(once(4, [
        { at: 0, pose: { lean: 8, py: 9, ff: [5, 0], fb: [-4, 0], hand: [3, 12.6], blade: 2, oh: [-5, 12] } },
        { at: 0.4, pose: { lean: 28, py: 8.4, ff: [7.4, 0], fb: [-5.4, 0], hand: [12, 12.6], blade: -2, cb: 4, hb: 7, cf: -1, ph: 0.3 }, ease: ease.out3 },
        { at: 1, pose: { lean: 26, py: 8.4, hand: [11.4, 12.2], blade: -4, ph: 0.5 } },
      ]), () => ({ eyes: 2, wind: 0.6 })),
    },
    // Hands Below, windup: both arms raised (the Edge glinting overhead), then driven down into the floor from a squat.
    graspWindup: {
      fps: 12, loop: false,
      frames: each(once(7, [
        { at: 0, pose: {} },
        { at: 0.5, pose: { py: 10.4, lean: -3, hy: 0.4, hand: [4, 25], blade: 92, eb: -1, oh: [-1.4, 24.6], ff: [4, 0], fb: [-4, 0], hood: -26, cf: 1.4, cb: 2.4, hf: 6, hb: 6, wave: 0.8 }, ease: ease.out },
        { at: 0.66, pose: { py: 9, lean: 10, hand: [7, 18], blade: 10, oh: [2, 16] } },
        { at: 1, pose: { py: 4.6, lean: 34, hy: -1, hand: [8.6, 2.6], blade: -86, eb: 1, oh: [5, 1.4], ff: [5.4, 0], fb: [-5, 0], hood: 10, cf: 2.4, cb: 3, hf: 1.4, hb: 1.4 }, ease: ease.in },
      ]), (_p, i) => ({ eyes: 2, glint: i >= 2 && i <= 3 ? 'n' : '' })),
    },
    // Hands Below: squatting, the Edge and his hand in the floor, the cloak heaving, the eyes pulsing.
    grasp: {
      fps: 10, loop: true,
      frames: [0, 1, 2, 3].map((i) => ({
        ...GUARD, py: 4.6 + (i % 2) * 0.4, lean: 34, hy: -1, hand: [8.6, 2.6], blade: -86, oh: [5, 1.4], ff: [5.4, 0], fb: [-5, 0], hood: 10 + (i % 2) * 6,
        cf: 2.4, cb: 3 + (i % 2), hf: 1.4, hb: 1.6, wave: 0.6, ph: i / 4, eyes: i % 2 ? 1 : 2,
      })),
    },
    // Melting into the floor (Eyes in the Dark): hunched, then down into his own pool.
    sink: {
      fps: 30, loop: false,
      frames: each(once(8, [{ at: 0, pose: {} }, { at: 1, pose: { py: 6, lean: 24, hood: 20, cb: 3, hb: 6, hf: 5 } }]), (_p, _i, t) => ({ sink: Math.round(56 * ease.inOut(t)), pool: lerp(6, 14, 1 - (1 - t) ** 3), eyes: t < 0.6 ? 2 : 1 })),
    },
    // Rising out of the floor, the Edge first.
    rise: {
      fps: 30, loop: false,
      frames: each(once(8, [{ at: 0, pose: { hand: [5, 22], blade: 90, eb: -1, hood: 30 } }, { at: 1, pose: { hand: [5, 22], blade: 90, eb: -1, hood: 0 } }]), (_p, _i, t) => ({ sink: Math.round(56 * (1 - (1 - (1 - t) ** 3))), pool: lerp(14, 0, t), eyes: 2 })),
    },
    // The drop: falling feet first, the Edge raised overhead to slam, the hood's tail and the cloak streaming up.
    dive: {
      fps: 16, loop: true,
      frames: [0, 1].map((i) => ({
        ...GUARD, py: 9.6, lean: 2, ff: [1.8, 1 + i * 0.6], fb: [-1.4, 2 - i * 0.6], hand: [3.6, 24], blade: 96, eb: -1, oh: [-2.4, 23],
        cf: 1.8, cb: 2.8, hf: 9.4 + i * 0.6, hb: 10.4 - i * 0.6, wave: 1.2, ph: i * 0.5, hood: 34, wind: 0, eyes: 2,
      })),
    },
    // The landing: the Edge driven into the floor, a deep crouch rising.
    land: {
      fps: 14, loop: false,
      frames: each(once(5, [
        { at: 0, pose: { py: 4.8, lean: 32, hy: -1, ff: [5.6, 0], fb: [-5.2, 0], hand: [9, 3], blade: -82, oh: [-4, 7], cf: 2.4, cb: 3, hf: 1.4, hb: 1.4, hood: -20 } },
        { at: 1, pose: { py: 7.6, lean: 16, hy: 0, hand: [9.2, 5.6], blade: -78, oh: [-3.6, 9], cf: 1, cb: 1.6, hf: 3.6, hb: 3.4, hood: -14 }, ease: ease.out3 },
      ]), () => ({ eyes: 2 })),
    },
    // Limbo Lines, windup: rising off the floor, the arms opening wide, the cloak lifting, the legs hanging.
    castWindup: {
      fps: 12, loop: false,
      frames: each(once(8, [
        { at: 0, pose: {} },
        { at: 1, pose: { py: 10.4, lean: -4, hy: 0.4, ff: [2, 2.4], fb: [-2, 3.4], hand: [9.4, 19], blade: 40, eb: -1, oh: [-9, 19], cf: 3.6, cb: 5.4, hf: 9, hb: 9.6, wave: 1.2, hood: 30 }, ease: ease.out3 },
      ]), (_p, _i, t) => ({ eyes: t > 0.4 ? 2 : 1, glint: t > 0.7 ? 'e' : '' })),
    },
    // Limbo Lines: hanging in the air, arms spread, the legs loose, the cloak rippling.
    cast: {
      fps: 10, loop: true,
      frames: [0, 1, 2, 3].map((i) => {
        const s = Math.sin((i / 4) * 2 * Math.PI);
        return {
          ...GUARD, py: 10.4, lean: -4, hy: 0.4, ff: [2, 2.4 + 0.5 * s], fb: [-2, 3.4 - 0.5 * s], hand: [9.4, 19 + 0.5 * s], blade: 40, eb: -1, oh: [-9, 19 - 0.5 * s],
          cf: 3.6, cb: 5.4 + 0.5 * s, hf: 9 + 0.6 * s, hb: 9.6 - 0.6 * s, wave: 1.2, ph: i / 4, hood: 30 + 4 * s, eyes: 2,
        };
      }),
    },
    // Spent (the punish window): hunched and heaving, the Edge's tip on the floor.
    recover: {
      fps: 8, loop: false,
      frames: [0, 1, 2, 3, 4, 5].map((i) => ({
        ...GUARD, py: 7.2 + (i % 2) * 0.4, lean: 24 - (i % 2) * 3, hy: -0.6, ff: [4.4, 0], fb: [-3.8, 0], hand: [7.4, 6.4 + (i % 2) * 0.4], blade: -74, oh: [2, 7.4],
        cf: 1.6, cb: 1.6, hf: 3, hb: 2.8, hood: -24 + (i % 2) * 4, ph: i / 6, eyes: 1,
      })),
    },
    // A hop back.
    leap: {
      fps: 14, loop: false,
      frames: once(4, [
        { at: 0, pose: { lean: -8, py: 10, ff: [3, 4], fb: [-2.4, 5], hand: [5, 13], blade: -60, cf: 2, cb: 0, hf: 6, hb: 5.4, hood: 20, wind: 0 } },
        { at: 1, pose: { lean: -2, py: 9.4, ff: [3, 0.6], fb: [-2.6, 1.2], hand: [5.4, 12], blade: -50, cf: 1, hf: 4.6, hb: 4.4, hood: -10 } },
      ]),
    },
    // The roar (phase 2): thrown back, arms flung up, the cloak bursting open.
    roar: {
      fps: 14, loop: false,
      frames: each(once(10, [
        { at: 0, pose: {} },
        { at: 0.45, pose: { lean: -16, py: 10, hy: 0.6, hand: [6, 24.6], blade: 78, eb: -1, oh: [-6, 23.6], ff: [4.6, 0], fb: [-4.6, 0], cf: 4, cb: 6, hf: 10, hb: 10.6, wave: 1.4, hood: 32 }, ease: ease.out3 },
        { at: 1, pose: { ph: 1 } },
      ]), (_p, i) => ({ bx: i % 2 ? 0.6 : -0.6, eyes: 2 })),
    },
    // The death: he buckles to a knee, sinks into his pool and flakes away.
    death: {
      fps: 10, loop: false,
      frames: each(once(10, [
        { at: 0, pose: { lean: -14, hx: -1, hood: 22, ff: [4, 0], fb: [-3, 0.6], cf: 3, cb: -1, hf: 6, hb: 4, hand: [7, 15.4], blade: 42, oh: [-5, 15] } },
        { at: 0.3, pose: { py: 5, lean: 9, hx: 0, hy: -1, hood: -20, ff: [3.6, 0], fb: [-3, 0], cf: 1.4, cb: 1.6, hf: 1.4, hb: 1.2, hand: [5.2, 6.4], blade: -82, oh: [1, 6] } },
        { at: 1, pose: { py: 4.6, lean: 15, hy: -1.6, hood: -28, hand: [5.6, 6] } },
      ]), (_p, i) => ({ eyes: i < 4 ? 2 : i < 6 ? 1 : 0, sink: i >= 4 ? (i - 3) * 9 : 0, pool: i >= 3 ? lerp(13, 3, (i - 3) / 6) : 0, flake: i >= 2 ? Math.min(1, (i - 1) / 5) : 0 })),
    },
    // The Black Edge, windup: the Edge hoisted high behind his head in both hands, its tip glinting.
    edgeWindup: {
      fps: 12, loop: false,
      frames: each(once(8, [
        { at: 0, pose: {} },
        { at: 0.7, pose: RAISED, ease: ease.out3 },
        { at: 1, pose: { hand: [0.6, 25.2], blade: 128, ph: 0.4 } },
      ]), (_p, _i, t) => ({ eyes: t > 0.3 ? 2 : 1, glint: t > 0.5 ? 'n' : '' })),
    },
    // The Black Edge: a great cleave over and down into the floor in front.
    cleave: {
      fps: 30, loop: false,
      frames: each(once(6, [
        { at: 0, pose: { ...RAISED, hand: [0.6, 25.2], blade: 128 } },
        { at: 0.2, pose: { lean: 8, py: 10, hand: [6, 22.6], blade: 64, eb: 1, oh: [4, 18] }, ease: ease.in },
        { at: 0.45, pose: { lean: 26, py: 7.6, ff: [7, 0], fb: [-6, 0], hand: [11, 11.4], blade: -22, oh: [8, 10], cf: 2.4, cb: 4.4, hf: 3, hb: 7.4, hood: -6, ph: 0.3 }, ease: ease.out },
        { at: 1, pose: { lean: 32, py: 6.6, hy: -0.6, hand: [10.6, 5.6], blade: -58, oh: [7.4, 6], cb: 3.6, hb: 5, hf: 2, hood: -18, ph: 0.6 }, ease: ease.out },
      ]), (_p, i) => ({ eyes: 2, smear: i >= 1 && i <= 3 ? 118 : NaN })),
    },
    // The Black Edge, between cleaves: wrenched out of the floor and heaved back up overhead.
    heft: {
      fps: 16, loop: false,
      frames: each(once(4, [
        { at: 0, pose: { lean: 32, py: 6.6, hy: -0.6, ff: [7, 0], fb: [-6, 0], hand: [10.6, 5.6], blade: -58, oh: [7.4, 6], cb: 3.6, hb: 5, hf: 2, hood: -18 } },
        { at: 1, pose: { ...RAISED, hand: [0.6, 25.2], blade: 128 }, ease: ease.inOut },
      ]), (_p, i) => ({ eyes: 2, glint: i >= 2 ? 'n' : '' })),
    },
  };
}

/** Clips the framework plays by name (no phase-2 copy). */
const SINGLE = new Set(['roar', 'death']);

export function buildShadeSheet(): GridSheet {
  const clips: Record<string, string[][]> = {};
  for (const [name, c] of Object.entries(shadeClips())) {
    clips[name] = c.frames.map((p) => drawShade(p, false).rows());
    if (!SINGLE.has(name)) clips[`${name}2`] = c.frames.map((p) => drawShade(p, true).rows());
  }
  return { id: 'court-shade', palette: PALETTE, frameW: SW, frameH: SH, clips };
}
