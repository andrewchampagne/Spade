/**
 * The animation kit (P3-AN-T02; the user, 2026-12-06: "more fluid animations ... smooth attacks specifically ... not
 * too much where it looks goofy"): build-time helpers for procedurally drawn sprites (`assets/<pack>/grids/*.grid.ts`).
 *
 * - **Timing:** easing curves and keyframed poses sampled into frames (`sample`), so a clip can have as many in-betweens
 *   as it needs, eased in and out, with a small settle (never a rubbery bounce).
 * - **Drawing:** a palette-indexed `Canvas` painted with signed-distance shapes (`sdf.*`: circles, ellipses, tapered
 *   capsules, polygons, unions). Each part is shaded by its own normal against one light (above-front, BIBLE §1.3), gets
 *   an internal contour where it overlaps a part behind it, and may catch a lit rim; then `tidy` drops stray pixels and
 *   `outline` adds the 1-px selective outline in the sprite's darkest colour.
 *
 * Coordinates: frame pixels, x right, y down; a pixel's centre is (x + 0.5, y + 0.5). Deterministic (no randomness;
 * use `h()` from gridkit for seeded variation). Pure TS, build time only.
 */
import { Pix } from './gridkit.ts';

// ---------------------------------------------------------------------------------------------------------------
// Timing.

export type Ease = (t: number) => number;

const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

export const ease = {
  linear: (t: number): number => t,
  in: (t: number): number => t * t,
  out: (t: number): number => 1 - (1 - t) * (1 - t),
  inOut: (t: number): number => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
  in3: (t: number): number => t * t * t,
  out3: (t: number): number => 1 - (1 - t) ** 3,
  inOut3: (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - 4 * (1 - t) ** 3),
  /** A strike: most of the travel in the first frames, then a long, soft arrival. */
  outExpo: (t: number): number => (t >= 1 ? 1 : 1 - 2 ** (-9 * t)),
  /** Arrives with a small settle past the target and back (`s` 1 ≈ 4% over): weight, not rubber. */
  outBack: (t: number): number => {
    const s = 1;
    const u = t - 1;
    return 1 + (s + 1) * u * u * u + s * u * u;
  },
  /** Holds the start value until the end of the segment. */
  step: (t: number): number => (t < 1 ? 0 : 1),
} as const;

/** A pose: named numbers and number tuples (tweened), and flags or names (held from the earlier key). */
export type PoseLike = { readonly [k: string]: number | readonly number[] | boolean | string | undefined };

export interface Key<P extends PoseLike> {
  /** When (in the clip's own time units: 0–1, ticks, whatever the frame times use). */
  readonly at: number;
  /** The values that change from the base pose (or the clip's running pose). */
  readonly pose: Partial<P>;
  /** How the segment that arrives at this key moves (default `inOut`). */
  readonly ease?: Ease;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

function mixValue(a: unknown, b: unknown, t: number): unknown {
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, t);
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.map((v, i) => lerp(v as number, b[i] as number, t));
  return t >= 1 ? b : a;
}

/** Blends two poses (numbers and tuples lerp; flags and names switch at t = 1). */
export function mix<P extends PoseLike>(a: P, b: P, t: number): P {
  const out: Record<string, unknown> = { ...a };
  for (const k of Object.keys(b)) out[k] = k in a ? mixValue(a[k], b[k], t) : b[k];
  return out as P;
}

/**
 * Samples keyed poses at the given times. Each key's pose is laid over the base (keys accumulate: a key changes only
 * what it names, the rest carries over from the key before). `loop`: the clip wraps from its last key to its first over
 * the span `period` (times are taken modulo it).
 */
export function sample<P extends PoseLike>(base: P, keys: readonly Key<P>[], times: readonly number[], loop?: { period: number }): P[] {
  if (keys.length === 0) return times.map(() => ({ ...base }));
  const sorted = [...keys].sort((a, b) => a.at - b.at);
  // Resolve each key into a full pose (accumulated).
  const full: P[] = [];
  let run: P = { ...base };
  for (const k of sorted) {
    run = { ...run, ...k.pose } as P;
    full.push(run);
  }
  return times.map((t0) => {
    const t = loop ? ((t0 % loop.period) + loop.period) % loop.period : t0;
    let i = -1;
    for (let j = 0; j < sorted.length; j++) if (sorted[j]!.at <= t) i = j;
    if (i < 0) {
      if (!loop) return { ...full[0]! };
      // Before the first key in a loop: blend from the last key, wrapped.
      const a = sorted[sorted.length - 1]!;
      const b = sorted[0]!;
      const span = b.at + loop.period - a.at;
      const u = span > 0 ? (t + loop.period - a.at) / span : 1;
      return mix(full[full.length - 1]!, full[0]!, (b.ease ?? ease.inOut)(clamp01(u)));
    }
    if (i === sorted.length - 1) {
      if (!loop) return { ...full[i]! };
      const a = sorted[i]!;
      const b = sorted[0]!;
      const span = b.at + loop.period - a.at;
      const u = span > 0 ? (t - a.at) / span : 1;
      return mix(full[i]!, full[0]!, (b.ease ?? ease.inOut)(clamp01(u)));
    }
    const a = sorted[i]!;
    const b = sorted[i + 1]!;
    const u = b.at > a.at ? (t - a.at) / (b.at - a.at) : 1;
    return mix(full[i]!, full[i + 1]!, (b.ease ?? ease.inOut)(clamp01(u)));
  });
}

/** `n` evenly spaced times over [0, 1) (a loop) or [0, 1] (`closed`). */
export const frames = (n: number, closed = false): number[] => Array.from({ length: n }, (_, i) => (closed ? (n > 1 ? i / (n - 1) : 0) : i / n));

// ---------------------------------------------------------------------------------------------------------------
// Shapes: signed distance in px (negative inside).

export type Sdf = (x: number, y: number) => number;

const len = (x: number, y: number): number => Math.sqrt(x * x + y * y);

export const sdf = {
  circle: (cx: number, cy: number, r: number): Sdf => (x, y) => len(x - cx, y - cy) - r,
  /** An ellipse (radii rx, ry), turned by `rot` radians; the distance is approximate but smooth. */
  ellipse: (cx: number, cy: number, rx: number, ry: number, rot = 0): Sdf => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const m = Math.min(rx, ry);
    return (x, y) => {
      const dx = x - cx;
      const dy = y - cy;
      const u = (dx * c + dy * s) / rx;
      const v = (-dx * s + dy * c) / ry;
      return (len(u, v) - 1) * m;
    };
  },
  /** A tapered capsule from (ax, ay) radius ra to (bx, by) radius rb. */
  capsule: (ax: number, ay: number, bx: number, by: number, ra: number, rb = ra): Sdf => {
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1e-6;
    return (x, y) => {
      const px = x - ax;
      const py = y - ay;
      const t = clamp01((px * dx + py * dy) / l2);
      return len(px - dx * t, py - dy * t) - lerp(ra, rb, t);
    };
  },
  /** A box centred at (cx, cy), half sizes hw, hh, corner radius `round`, turned by `rot`. */
  box: (cx: number, cy: number, hw: number, hh: number, rot = 0, round = 0): Sdf => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    return (x, y) => {
      const dx = x - cx;
      const dy = y - cy;
      const u = Math.abs(dx * c + dy * s) - (hw - round);
      const v = Math.abs(-dx * s + dy * c) - (hh - round);
      return len(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - round;
    };
  },
  /** A polygon (any simple outline, either winding). */
  poly: (pts: readonly (readonly [number, number])[]): Sdf => (x, y) => {
    let d = Infinity;
    let sgn = 1;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]!;
      const [xj, yj] = pts[j]!;
      const ex = xj - xi;
      const ey = yj - yi;
      const wx = x - xi;
      const wy = y - yi;
      const t = clamp01((wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-6));
      d = Math.min(d, len(wx - ex * t, wy - ey * t));
      const c1 = y >= yi;
      const c2 = y < yj;
      const c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) sgn = -sgn;
    }
    return sgn * d;
  },
  union: (...s: Sdf[]): Sdf => (x, y) => Math.min(...s.map((f) => f(x, y))),
  /** A smooth union (blend radius k px): organic joints. */
  smooth: (k: number, ...s: Sdf[]): Sdf => (x, y) => {
    let d = s[0]!(x, y);
    for (let i = 1; i < s.length; i++) {
      const e = s[i]!(x, y);
      const h = clamp01(0.5 + (0.5 * (e - d)) / k);
      d = lerp(e, d, h) - k * h * (1 - h);
    }
    return d;
  },
  sub: (a: Sdf, b: Sdf): Sdf => (x, y) => Math.max(a(x, y), -b(x, y)),
  inter: (a: Sdf, b: Sdf): Sdf => (x, y) => Math.max(a(x, y), b(x, y)),
  /** Grows (d > 0) or shrinks a shape. */
  grow: (a: Sdf, d: number): Sdf => (x, y) => a(x, y) - d,
  /** Only what lies above (y <) a line, e.g. clipping a leg at the hem. */
  above: (a: Sdf, yMax: number): Sdf => (x, y) => Math.max(a(x, y), y - yMax),
  below: (a: Sdf, yMin: number): Sdf => (x, y) => Math.max(a(x, y), yMin - y),
  /** Moves a shape. */
  at: (a: Sdf, dx: number, dy: number): Sdf => (x, y) => a(x - dx, y - dy),
} as const;

// ---------------------------------------------------------------------------------------------------------------
// Light.

/** The light: above and in front (x right, y down, z toward the viewer), normalised. */
const L = ((): readonly [number, number, number] => {
  const v = [0.5, -0.72, 0.48];
  const n = Math.hypot(v[0]!, v[1]!, v[2]!);
  return [v[0]! / n, v[1]! / n, v[2]! / n];
})();

/** What a shader sees at a pixel of a part. */
export interface Lit {
  readonly x: number;
  readonly y: number;
  /** Signed distance (negative inside). */
  readonly d: number;
  /** 0 at the edge → 1 at `depth` px inside. */
  readonly z: number;
  /** The outward 2D normal. */
  readonly nx: number;
  readonly ny: number;
  /** Lambert term 0–1 for a bulging part under the kit's light. */
  readonly light: number;
  /** The edge faces the light (0–1): rim candidates. */
  readonly rim: number;
}

/** Shades with a ramp (dark → light) by the light term: `bias` lifts, `cuts` sets the steps (one fewer than tones). */
export function ramp(tones: readonly number[], opts: { bias?: number; cuts?: readonly number[]; rim?: number } = {}): (l: Lit) => number {
  const n = tones.length;
  const cuts = opts.cuts ?? Array.from({ length: n - 1 }, (_, i) => (i + 1) / n);
  const bias = opts.bias ?? 0;
  return (l) => {
    if (opts.rim !== undefined && l.rim > 0.55 && l.d > -1.1) return opts.rim;
    const v = l.light + bias;
    let i = 0;
    while (i < cuts.length && v > cuts[i]!) i++;
    return tones[Math.min(n - 1, i)]!;
  };
}

/** One colour. */
export const flat = (c: number) => (): number => c;

// ---------------------------------------------------------------------------------------------------------------
// The canvas.

export interface PartOpts {
  /** Px over which the part bulges from its edge to full depth (default 3). */
  depth?: number;
  /**
   * Internal contour colour where this part overlaps an earlier, different part (0 = none). Default: none. The
   * contour runs on this part's own edge pixels, so the near part keeps its silhouette.
   */
  contour?: number;
  /** Only where the canvas already has paint (a decal, a lining on the cloak). */
  onPaint?: boolean;
  /** Never over these colours (e.g. keep the mask clear of the hood's contour). */
  keep?: ReadonlySet<number>;
}

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export class Canvas {
  readonly px: Uint8Array;
  /** Which part owns each pixel (−1 = none). */
  readonly own: Int16Array;
  private parts = 0;

  constructor(readonly w: number, readonly h: number) {
    this.px = new Uint8Array(w * h);
    this.own = new Int16Array(w * h).fill(-1);
  }

  get(x: number, y: number): number {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.px[y * this.w + x]! : 0;
  }

  set(x: number, y: number, c: number, part = -2): this {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    const i = y * this.w + x;
    this.px[i] = c;
    if (part !== -2) this.own[i] = part;
    return this;
  }

  /** Paints a shape, shaded per pixel. Returns the part's id. */
  part(shape: Sdf, shade: (l: Lit) => number, o: PartOpts = {}): number {
    const k = this.parts++;
    const depth = o.depth ?? 3;
    const mine: number[] = [];
    const e = 0.5;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const cx = x + 0.5;
        const cy = y + 0.5;
        const d = shape(cx, cy);
        if (d >= 0) continue;
        const i = y * this.w + x;
        if (o.onPaint && this.px[i] === 0) continue;
        if (o.keep && o.keep.has(this.px[i]!)) continue;
        // The outward normal by central differences.
        let nx = shape(cx + e, cy) - shape(cx - e, cy);
        let ny = shape(cx, cy + e) - shape(cx, cy - e);
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl;
        ny /= nl;
        const z = clamp01(-d / depth);
        // A bulge: flat-on in the middle, turned to the edge normal at the rim.
        const zz = Math.sqrt(1 - (1 - z) * (1 - z));
        const sx = nx * (1 - zz);
        const sy = ny * (1 - zz);
        const nz = zz;
        const m = Math.hypot(sx, sy, nz) || 1;
        const light = clamp01((sx * L[0] + sy * L[1] + nz * L[2]) / m);
        const rim = clamp01((nx * L[0] + ny * L[1]) / Math.hypot(L[0], L[1]));
        const c = shade({ x, y, d, z, nx, ny, light, rim });
        if (c <= 0) continue;
        this.px[i] = c;
        this.own[i] = k;
        mine.push(x, y);
      }
    if (o.contour)
      for (let j = 0; j < mine.length; j += 2) {
        const x = mine[j]!;
        const y = mine[j + 1]!;
        const behind = N4.some(([dx, dy]) => {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) return false;
          const n = ny * this.w + nx;
          const ow = this.own[n]!;
          return ow >= 0 && ow !== k && this.px[n] !== 0;
        });
        if (behind) this.px[y * this.w + x] = o.contour;
      }
    return k;
  }

  /** Paints a shape in one colour (no shading). */
  fill(shape: Sdf, c: number, o: PartOpts = {}): number {
    return this.part(shape, flat(c), o);
  }

  /** A 1-px line, pixel-perfect (no doubled corners). `skip` leaves gaps (e.g. a notched blade). */
  line(x0: number, y0: number, x1: number, y1: number, c: number | ((t: number) => number), skip?: (t: number) => boolean): this {
    const pts = linePoints(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1));
    pts.forEach(([x, y], i) => {
      const t = pts.length > 1 ? i / (pts.length - 1) : 0;
      if (skip?.(t)) return;
      const col = typeof c === 'number' ? c : c(t);
      if (col > 0) this.set(x, y, col);
    });
    return this;
  }

  /** Letter art at (x, y): each character maps through `key`; '.' and ' ' leave the canvas as is. */
  stamp(x: number, y: number, art: string, key: Readonly<Record<string, number>>): this {
    art
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length)
      .forEach((line, dy) => [...line].forEach((ch, dx) => ch !== '.' && ch !== ' ' && this.set(x + dx, y + dy, key[ch] ?? 0)));
    return this;
  }

  /**
   * Cleans the silhouette: drops lone pixels and one-pixel spurs (a pixel with a single 4-neighbour, when `spurs`), and
   * fills one-pixel notches (an empty pixel with three or four painted 4-neighbours) with the neighbours' colour.
   */
  tidy(o: { spurs?: boolean; notches?: boolean } = {}): this {
    const { w, h } = this;
    const src = this.px.slice();
    const at = (x: number, y: number): number => (x >= 0 && y >= 0 && x < w && y < h ? src[y * w + x]! : 0);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = at(x, y);
        const n = N4.map(([dx, dy]) => at(x + dx, y + dy));
        const filled = n.filter((c) => c !== 0);
        if (v !== 0 && (filled.length === 0 || (o.spurs !== false && filled.length === 1))) {
          const diag = [at(x - 1, y - 1), at(x + 1, y - 1), at(x - 1, y + 1), at(x + 1, y + 1)].filter((c) => c !== 0).length;
          if (filled.length === 0 || diag === 0) this.px[y * w + x] = 0;
        } else if (v === 0 && o.notches !== false && filled.length >= 3) {
          // The most common neighbour colour.
          const count = new Map<number, number>();
          for (const c of filled) count.set(c, (count.get(c) ?? 0) + 1);
          this.px[y * w + x] = [...count.entries()].sort((a, b) => b[1] - a[1])[0]![0];
        }
      }
    return this;
  }

  /**
   * The 1-px outline on transparent pixels next to paint (4-neighbours). `pick` may choose the outline colour from
   * the neighbour it borders (selective outline: lit edges keep a softer line). `skip` colours never get outlined.
   */
  outline(c: number, o: { pick?: (neighbour: number, x: number, y: number) => number; skip?: ReadonlySet<number> } = {}): this {
    const { w, h } = this;
    const src = this.px.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (src[y * w + x] !== 0) continue;
        let nb = 0;
        for (const [dx, dy] of N4) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const v = src[ny * w + nx]!;
          if (v !== 0 && v !== c && !o.skip?.has(v)) {
            nb = v;
            break;
          }
        }
        if (nb) this.px[y * w + x] = o.pick ? o.pick(nb, x, y) : c;
      }
    return this;
  }

  /** Recolours: every pixel of colour `from` becomes `to` where `where` holds. */
  recolor(from: number, to: number, where: (x: number, y: number) => boolean = () => true): this {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.px[y * this.w + x] === from && where(x, y)) this.px[y * this.w + x] = to;
    return this;
  }

  /** Erases inside a shape. */
  erase(shape: Sdf): this {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (shape(x + 0.5, y + 0.5) < 0) this.px[y * this.w + x] = 0;
    return this;
  }

  /** Draws another canvas over this one at (dx, dy) (index 0 is transparent). */
  over(o: Canvas | Pix, dx = 0, dy = 0): this {
    for (let y = 0; y < o.h; y++)
      for (let x = 0; x < o.w; x++) {
        const v = o.px[y * o.w + x]!;
        if (v) this.set(x + dx, y + dy, v);
      }
    return this;
  }

  /** Mirrors left ↔ right. */
  flipX(): Canvas {
    const o = new Canvas(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) o.px[y * this.w + x] = this.px[y * this.w + this.w - 1 - x]!;
    return o;
  }

  /** Is anything painted? */
  empty(): boolean {
    return this.px.every((v) => v === 0);
  }

  /** The grid format's base-36 rows. */
  rows(): string[] {
    const out: string[] = [];
    for (let y = 0; y < this.h; y++) out.push([...this.px.subarray(y * this.w, (y + 1) * this.w)].map((c) => c.toString(36)).join(''));
    return out;
  }
}

/** Bresenham points from (x0, y0) to (x1, y1), with L-corners removed (pixel-perfect). */
export function linePoints(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const pts: [number, number][] = [];
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    pts.push([x, y]);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
  // Pixel-perfect: drop a point whose neighbours meet at a right angle around it.
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const a = out[out.length - 1];
    const b = pts[i + 1];
    if (a && b && (a[0] === p[0] || a[1] === p[1]) && (b[0] === p[0] || b[1] === p[1]) && a[0] !== b[0] && a[1] !== b[1]) continue;
    out.push(p);
  }
  return out;
}

/** Degrees → radians. */
export const rad = (deg: number): number => (deg * Math.PI) / 180;

/** A point at angle `deg` (0 = right, 90 = up: screen y is flipped) and distance `r` from (x, y). */
export const polar = (x: number, y: number, deg: number, r: number): [number, number] => [x + Math.cos(rad(deg)) * r, y - Math.sin(rad(deg)) * r];

/**
 * Two-bone IK: from a root to a target with bone lengths a, b; `bend` +1 or −1 picks the elbow side (in screen
 * space, +1 bends the joint clockwise of root → target). Returns the joint and the reached end point.
 */
export function ik(rx: number, ry: number, tx: number, ty: number, a: number, b: number, bend: 1 | -1): { jx: number; jy: number; ex: number; ey: number } {
  let dx = tx - rx;
  let dy = ty - ry;
  let d = Math.hypot(dx, dy) || 1e-6;
  const max = a + b - 0.01;
  if (d > max) {
    dx = (dx / d) * max;
    dy = (dy / d) * max;
    d = max;
  }
  const cos = clamp01Signed((a * a + d * d - b * b) / (2 * a * d));
  const ang = Math.atan2(dy, dx) + bend * Math.acos(cos);
  return { jx: rx + Math.cos(ang) * a, jy: ry + Math.sin(ang) * a, ex: rx + dx, ey: ry + dy };
}

const clamp01Signed = (v: number): number => (v < -1 ? -1 : v > 1 ? 1 : v);
