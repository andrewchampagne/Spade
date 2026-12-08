/**
 * Nil's live hair (the user, 2026-12-08: "change her hair so its more flowing like mikasa from aot"; "flowing in the wind
 * as one entity, and not in multiple strings"): ONE wide ribbon of hair on a position-based chain, carried on from the
 * lock painted at the back of his head in every frame (`nilHairRoots`, `NIL_HAIR` in the rig). It is pinned along its lock's own axis (the base inside it, the tip at the lock's end) and carries on from the tip:
 * it leaves the lock tangentially, streams opposite his motion in long, smooth curves, lifts when he falls, droops when
 * he stands, and is frozen in hit-stop by the view. Drawn in whole pixels by `rasterHair` as a tapering ribbon lit like
 * the painted lock (a lit upper edge, a shadowed lower one, an ink outline), so the join with the frame is seamless.
 * Nothing here rotates or scales a sprite, and nothing strobes: every motion is a slow curve. Pure maths (no Phaser).
 */
import { NIL_HAIR_SPECS, type NilHairSpec, type NilLook } from '../content/core/nilRig.ts';

export type HairPt = readonly [number, number];

interface Link {
  x: number;
  y: number;
  ox: number;
  oy: number;
}

/** The tones a hair pixel can take (the view maps them to the NIL cloak ramp). */
export const HairTone = { Shadow: 0, Body: 1, Light: 2 } as const;
export type HairTone = (typeof HairTone)[keyof typeof HairTone];

/** The physics step (s) and the most steps one render frame may take. */
const STEP = 1 / 120;
const MAX_STEPS = 8;

/** The chain's physics (per 1/120 s step). */
const DAMP = 0.935;
/** The breath of wind toward the back at rest, and in a run; gravity. */
const WIND_REST = 0.008;
const WIND_RUN = 0.036;
const GRAVITY = 0.02;
/** How strongly each link is asked to carry on in line with the two before it (the sleek, flowing curve). */
const SWEEP = [0.1, 0.06, 0.04, 0.03, 0.02, 0.02, 0.015, 0.015, 0.015, 0.015, 0.015, 0.015];

/** One strand: points 0 and 1 are the lock's own axis (pinned), the rest is the free hair. */
export class HairStrand {
  private pts: Link[] = [];
  /** The wave's clock (turns): it runs with the physics, so it stands still in hit-stop. */
  wave = 0;
  /** How far the wave rides the strand (0 at rest, 1 at a run): eased, so it never snaps. */
  swell = 0;

  constructor(
    readonly spec: NilHairSpec,
    /** A phase (rad) so the three strands never ripple together. */
    private readonly phase: number,
  ) {}

  get points(): readonly Link[] {
    return this.pts;
  }

  /** The two pinned points of a root: one link back along its axis, and its tip. */
  private pinned(base: HairPt, tip: HairPt): [HairPt, HairPt] {
    const dx = tip[0] - base[0];
    const dy = tip[1] - base[1];
    const d = Math.hypot(dx, dy) || 1;
    return [[tip[0] - (dx / d) * this.spec.seg, tip[1] - (dy / d) * this.spec.seg], tip];
  }

  /** Lays the hair out from the root's own direction, drooping toward the back and down (a standing start). */
  reset(base: HairPt, tip: HairPt, back: number, down: number): void {
    const [p0, p1] = this.pinned(base, tip);
    const dx = tip[0] - base[0];
    const dy = tip[1] - base[1];
    const d = Math.hypot(dx, dy) || 1;
    this.pts = [p0, p1].map(([x, y]) => ({ x, y, ox: x, oy: y }));
    let x = p1[0];
    let y = p1[1];
    for (let i = 0; i < this.spec.links; i++) {
      const k = (i + 1) / this.spec.links;
      x += ((dx / d) * (1 - k) + back * 0.5 * k) * this.spec.seg;
      y += ((dy / d) * (1 - k) + down * 0.8 * k) * this.spec.seg;
      this.pts.push({ x, y, ox: x, oy: y });
    }
  }

  /** Holds the pinned points on the lock between steps (drawing only; the chain's motion is untouched). */
  pin(base: HairPt, tip: HairPt): void {
    const [p0, p1] = this.pinned(base, tip);
    const a = this.pts[0];
    const b = this.pts[1];
    if (!a || !b) return;
    [a.x, a.y] = p0;
    [b.x, b.y] = p1;
  }

  /** `back`: −facing (the trail side); `down`: gravity's sign; `speed`: the head's speed (×100 px/s). */
  step(base: HairPt, tip: HairPt, back: number, down: number, t: number, speed: number): void {
    const n = this.pts.length;
    if (n < 3) return;
    const [p0, p1] = this.pinned(base, tip);
    const a = this.pts[0]!;
    const b = this.pts[1]!;
    a.ox = a.x;
    a.oy = a.y;
    [a.x, a.y] = p0;
    b.ox = b.x;
    b.oy = b.y;
    [b.x, b.y] = p1;
    const seg = this.spec.seg;
    const gust = Math.min(1, speed * 0.8);
    this.wave += STEP * (0.55 + 0.5 * gust);
    this.swell += (0.35 + 0.65 * gust - this.swell) * 0.02;
    const wind = (WIND_REST + (WIND_RUN - WIND_REST) * gust) * this.spec.air;
    for (let i = 2; i < n; i++) {
      const p = this.pts[i]!;
      const k = (i - 1) / (n - 2);
      const vx = (p.x - p.ox) * DAMP;
      const vy = (p.y - p.oy) * DAMP;
      p.ox = p.x;
      p.oy = p.y;
      // A slow ripple that grows with speed and along the strand (a long, travelling wave, never a flutter).
      const ripple = Math.sin(t * 5.5 + this.phase + i * 0.55) * 0.014 * k * (0.35 + Math.min(1.4, speed));
      p.x += vx + back * wind * (0.35 + 0.65 * k);
      p.y += vy + down * GRAVITY * this.spec.grav * (0.4 + 0.6 * k) + ripple;
    }
    // Position-based constraints, solved both ways so the tip lags the root (a flexible rod, not a rope): the links
    // keep their length; the sweep asks each link to carry on in line with the two before it (the sleek curve).
    for (let it = 0; it < 6; it++) {
      for (let i = 2; i < n; i++) {
        const q = this.pts[i - 1]!;
        const p = this.pts[i]!;
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const d = Math.hypot(dx, dy) || 1e-6;
        const e = (d - seg) / d;
        if (i - 1 >= 2) {
          q.x += dx * e * 0.5;
          q.y += dy * e * 0.5;
          p.x -= dx * e * 0.5;
          p.y -= dy * e * 0.5;
        } else {
          p.x -= dx * e;
          p.y -= dy * e;
        }
      }
      for (let i = 2; i < n; i++) {
        const o = this.pts[i - 2]!;
        const p = this.pts[i]!;
        const dx = p.x - o.x;
        const dy = p.y - o.y;
        const d = Math.hypot(dx, dy) || 1e-6;
        const e = ((d - 2 * seg * 0.98) / d) * (SWEEP[i - 2] ?? 0.03);
        if (i - 2 >= 2) {
          o.x += dx * e * 0.5;
          o.y += dy * e * 0.5;
          p.x -= dx * e * 0.5;
          p.y -= dy * e * 0.5;
        } else {
          p.x -= dx * e;
          p.y -= dy * e;
        }
      }
    }
  }
}

export interface HairRaster {
  /** Hair pixels by (x, y) key → tone. */
  readonly hair: ReadonlyMap<number, HairTone>;
  /** The ink around them. */
  readonly ink: readonly (readonly [number, number])[];
}

export const hairKey = (x: number, y: number): number => (x + 8192) * 65536 + (y + 8192);
export const hairKeyX = (k: number): number => Math.floor(k / 65536) - 8192;
export const hairKeyY = (k: number): number => (k % 65536) - 8192;

/** The light on a strand: above and toward the front (the kit's, flattened), mirrored by facing and gravity. */
const LX = 0.57;
const LY = -0.82;
/** Samples per link of the smoothed centre line, and the thinnest a strand gets (px radius). */
const SUB = 3;
const R_MIN = 0.7;
/** The wave's reach (px at the tip) and its length (cycles along the strand). */

/** A Catmull-Rom point between b and c (t 0..1) with neighbours a and d. */
function cr(a: number, b: number, c: number, d: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
}

/**
 * The strands as tapering ribbons in whole pixels: a pixel is hair when it lies within the strand's radius of its
 * smoothed centre line, lit on the upper edge and shadowed on the lower one (as the painted locks are). `down`:
 * gravity's sign (+1 down the screen), `fx`: facing (+1 right). The longest lies over the shorter ones; `hidden` tells
 * which pixels lie behind the head. Pixels behind a lock's tip (its own axis) are left to the frame, so the join is the
 * painted lock's end.
 */
export function rasterHair(
  strands: readonly HairStrand[],
  bases: readonly HairPt[],
  tips: readonly HairPt[],
  down: number,
  fx: number,
  hidden: (x: number, y: number) => boolean,
  prev?: ReadonlyMap<number, HairTone>,
): HairRaster {
  const hair = new Map<number, HairTone>();
  const lx = LX * fx;
  const ly = LY * down;
  // The shortest strand first, so the longer ones lie over it.
  const order = strands.map((_, i) => i).sort((a, b) => strands[a]!.spec.links - strands[b]!.spec.links);
  for (const si of order) {
    const st = strands[si]!;
    const pts = st.points;
    if (pts.length < 3) continue;
    const tip = tips[si]!;
    const base = bases[si]!;
    const ax = tip[0] - base[0];
    const ay = tip[1] - base[1];
    const al = Math.hypot(ax, ay) || 1;
    // The smoothed centre line from the tip on.
    const n = pts.length - 1;
    const qx: number[] = [];
    const qy: number[] = [];
    for (let i = 1; i < n; i++) {
      const a = pts[Math.max(0, i - 1)]!;
      const b = pts[i]!;
      const c = pts[i + 1]!;
      const d = pts[Math.min(n, i + 2)]!;
      for (let s = 0; s < SUB; s++) {
        const t = s / SUB;
        qx.push(cr(a.x, b.x, c.x, d.x, t));
        qy.push(cr(a.y, b.y, c.y, d.y, t));
      }
    }
    qx.push(pts[n]!.x);
    qy.push(pts[n]!.y);
    const m = qx.length;
    const cl: number[] = [0];
    for (let j = 1; j < m; j++) cl.push(cl[j - 1]! + Math.hypot(qx[j]! - qx[j - 1]!, qy[j]! - qy[j - 1]!));
    const total = cl[m - 1] || 1;
    // The wave: a slow S down the strand, travelling to the tip (nothing at the lock, so the join stays clean).
    const dispX: number[] = [];
    const dispY: number[] = [];
    for (let j = 0; j < m; j++) {
      const a = Math.max(0, j - 1);
      const b = Math.min(m - 1, j + 1);
      const tx = qx[b]! - qx[a]!;
      const ty = qy[b]! - qy[a]!;
      const tl = Math.hypot(tx, ty) || 1;
      const u = cl[j]! / total;
      const w = st.spec.wave * st.swell * u ** 1.6 * Math.sin(2 * Math.PI * (st.spec.cycles * u - st.wave) + si * 2.1);
      dispX.push((-ty / tl) * w);
      dispY.push((tx / tl) * w);
    }
    for (let j = 0; j < m; j++) {
      qx[j] = qx[j]! + dispX[j]!;
      qy[j] = qy[j]! + dispY[j]!;
    }
    const rb = st.spec.rb;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let j = 0; j < m; j++) {
      x0 = Math.min(x0, qx[j]!);
      y0 = Math.min(y0, qy[j]!);
      x1 = Math.max(x1, qx[j]!);
      y1 = Math.max(y1, qy[j]!);
    }
    const pad = Math.ceil(rb) + 1;
    for (let py = Math.floor(y0) - pad; py <= Math.ceil(y1) + pad; py++)
      for (let px = Math.floor(x0) - pad; px <= Math.ceil(x1) + pad; px++) {
        const cx = px + 0.5;
        const cy = py + 0.5;
        if (((cx - tip[0]) * ax + (cy - tip[1]) * ay) / al < -0.3) continue;
        let best = Infinity;
        let bu = 0;
        let ox = 0;
        let oy = 0;
        for (let j = 0; j < m - 1; j++) {
          const sx = qx[j + 1]! - qx[j]!;
          const sy = qy[j + 1]! - qy[j]!;
          const l2 = sx * sx + sy * sy || 1e-6;
          const t = Math.max(0, Math.min(1, ((cx - qx[j]!) * sx + (cy - qy[j]!) * sy) / l2));
          const ex = cx - (qx[j]! + sx * t);
          const ey = cy - (qy[j]! + sy * t);
          const d = ex * ex + ey * ey;
          if (d < best) {
            best = d;
            bu = (cl[j]! + (cl[j + 1]! - cl[j]!) * t) / total;
            ox = ex;
            oy = ey;
          }
        }
        const d = Math.sqrt(best);
        // A ribbon: the lock's own width at the tip, easing to a thread, then a point.
        // One mass: the root's full width for a stretch, then a long sweep to a point (a leaf, not a thread).
        const tt = Math.min(1, Math.max(0, (bu - 0.14) / 0.86));
        // A little volume in the middle (silky, not flat), then the sweep to a point.
        const r = Math.max(bu > 0.97 ? 0.3 : R_MIN * 0.7, rb * (1 + st.spec.bulge * Math.sin(Math.PI * Math.min(1, tt * 1.2))) * (1 - tt ** 1.35));
        // Hysteresis: a pixel that was hair last frame keeps its place a hair's breadth past the edge, and one that
        // was not needs a hair's breadth inside it, so an edge never blinks on and off as the strand sways past.
        const key = hairKey(px, py);
        const was = prev?.get(key);
        if (d >= r + (was === undefined ? -0.1 : 0.16)) continue;
        if (hidden(px, py)) continue;
        // Across the ribbon (−1 shadowed edge … +1 lit edge): a lit rim, one long sheen band down it, a shadowed underside.
        const across = d > 0.3 ? (ox * lx + oy * ly) / Math.max(r, 0.8) : 0;
        const sheen = st.spec.sheen && bu > 0.1 && bu < 0.9 && Math.abs(across + 0.12) < (was === HairTone.Light ? 0.26 : 0.19);
        const lit = was === HairTone.Light ? 0.42 : 0.55;
        const dark = was === HairTone.Shadow ? -0.48 : -0.6;
        hair.set(key, across > lit || sheen ? HairTone.Light : across < dark ? HairTone.Shadow : HairTone.Body);
      }
  }
  const ink: [number, number][] = [];
  const seen = new Set<number>();
  for (const k of hair.keys()) {
    const x = hairKeyX(k);
    const y = hairKeyY(k);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nk = hairKey(x + dx, y + dy);
      if (hair.has(nk) || seen.has(nk) || hidden(x + dx, y + dy)) continue;
      // The whole mass keeps its ink line, so its silhouette is one shape on any backdrop.
      seen.add(nk);
      ink.push([x + dx, y + dy]);
    }
  }
  return { hair, ink };
}

/** The three strands and their stepping: the roots glide between frames' anchors, so a pose change never flings the hair. */
export class NilHair {
  readonly strands: HairStrand[];

  constructor(readonly look: NilLook = 'hood') {
    this.strands = NIL_HAIR_SPECS[look].map((s, i) => new HairStrand(s, i * 2.1));
  }

  private last: [HairPt, HairPt][] | null = null;
  private acc = 0;
  /** The pixels drawn last frame (the hysteresis that keeps the edges from blinking). */
  private shown: ReadonlyMap<number, HairTone> | undefined;

  /** Forget the hair (a teleport, a respawn): it is laid out again from the roots. */
  clear(): void {
    this.last = null;
    this.shown = undefined;
  }

  /**
   * One render frame. `roots`: each lock's base and tip in screen px (mirrored by facing and gravity already); `back`:
   * −facing; `down`: gravity's sign; `speed`: ×100 px/s; `frozen`: hit-stop (the hair holds, pinned to its locks).
   */
  update(roots: readonly (readonly [HairPt, HairPt])[], back: number, down: number, t: number, dt: number, speed: number, frozen: boolean): void {
    const now = roots.map(([a, b]) => [a, b] as [HairPt, HairPt]);
    if (!this.last) {
      this.strands.forEach((s, i) => s.reset(now[i]![0], now[i]![1], back, down));
      this.last = now;
      this.acc = 0;
    }
    if (!frozen) {
      this.acc = Math.min(this.acc + dt, STEP * MAX_STEPS);
      const steps = Math.floor(this.acc / STEP);
      this.acc -= steps * STEP;
      const from = this.last;
      for (let n = 1; n <= steps; n++) {
        const u = n / steps;
        this.strands.forEach((s, i) => {
          const [fa, fb] = from[i]!;
          const [ta, tb] = now[i]!;
          s.step([fa[0] + (ta[0] - fa[0]) * u, fa[1] + (ta[1] - fa[1]) * u], [fb[0] + (tb[0] - fb[0]) * u, fb[1] + (tb[1] - fb[1]) * u], back, down, t, speed);
        });
      }
      if (steps > 0) this.last = now;
    }
    this.strands.forEach((s, i) => s.pin(now[i]![0], now[i]![1]));
  }

  raster(roots: readonly (readonly [HairPt, HairPt])[], down: number, fx: number, hidden: (x: number, y: number) => boolean): HairRaster {
    const r = rasterHair(this.strands, roots.map((q) => q[0]), roots.map((q) => q[1]), down, fx, hidden, this.shown);
    this.shown = r.hair;
    return r;
  }
}
