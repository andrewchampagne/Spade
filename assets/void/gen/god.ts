/**
 * The God of Spades (VOID stream): the Dealer revealed. A code-painted sheet (no source PNG): a tiny palette-indexed
 * painter (polygons, tapered strokes, discs, rotated cards, a rim pass and an outline pass), one `paintPose` that
 * draws a pose from parameters, and the clips as lists of poses. Deterministic: no randomness but `hash`.
 *
 * The table's silhouette (`src/table/props.ts`, `dealerSilhouette`): a tall brimmed top hat, a narrow head, wide
 * shoulders. Here: a crooked top hat with a gold band and spade, a face of shadow with two ember eyes, a pale-gold
 * high collar, a near-black violet frock coat edged in gold with a spade sigil, fraying into void-fire wisps (he
 * floats), long bone-white hands, a fan of 5 gilt-backed cards in the left hand. Faces right; light from the upper
 * right. 128×144 frames; the hurtbox's foot line is y = 137, centred on x = 64.
 */
import { UNIVERSAL, VOID } from '../../../src/content/palettes.ts';

const V = VOID.ramps;
/** Index 0 transparent; 1–6 the void ramp (1 the ink), 7–9 gold, 10–11 void-fire, 12–14 bone, 15 ember, 16 glint. */
export const GOD_PALETTE: readonly string[] = [
  '#000000', ...V['void']!, ...V['goldEdge']!, V['voidFire']![1]!, V['voidFire']![2]!, ...V['bone']!, V['dealer']![2]!, UNIVERSAL.ramps['glint']![0]!,
];

export const W = 128;
export const H = 144;
const FEET = 137;

const INK = 1;
const V1 = 2;
const V2 = 3;
const V3 = 4;
const V4 = 5;
const V5 = 6;
const G0 = 7;
const G1 = 8;
const G2 = 9;
const F0 = 10;
const F1 = 11;
const B0 = 12;
const B1 = 13;
const B2 = 14;
const EMBER = 15;
const GLINT = 16;

const COAT = new Set([V1, V2, V3]);
const BONE = new Set([B0, B1, B2]);
const FIRE = new Set([F0, F1]);

type Pt = readonly [number, number];

/** A deterministic integer hash (the only "randomness" here). */
function hash(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

class Canvas {
  readonly px = new Uint8Array(W * H);
  get(x: number, y: number): number {
    return x < 0 || y < 0 || x >= W || y >= H ? 0 : this.px[y * W + x]!;
  }
  set(x: number, y: number, c: number): void {
    if (x >= 0 && y >= 0 && x < W && y < H) this.px[y * W + x] = c;
  }
  /** Calls `f` on every pixel centre in the box; a non-zero result is painted. */
  each(x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number) => number): void {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.ceil(x1)); x++) {
        const c = f(x + 0.5, y + 0.5);
        if (c > 0) this.px[y * W + x] = c;
      }
    }
  }
  /** Recolours every pixel by `f` (position, current colour), reading the unchanged canvas. */
  map(f: (x: number, y: number, v: number) => number): void {
    const out = new Uint8Array(this.px);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = f(x, y, this.px[y * W + x]!);
    this.px.set(out);
  }
}

function inPoly(pts: readonly Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!;
    const [xj, yj] = pts[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function bbox(pts: readonly Pt[]): [number, number, number, number] {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1];
}

type Fill = number | ((x: number, y: number) => number);
const colourOf = (f: Fill, x: number, y: number): number => (typeof f === 'number' ? f : f(x, y));

function poly(c: Canvas, pts: readonly Pt[], fill: Fill): void {
  const [x0, y0, x1, y1] = bbox(pts);
  c.each(x0, y0, x1, y1, (x, y) => (inPoly(pts, x, y) ? colourOf(fill, x, y) : 0));
}

/** Distance from (x, y) to segment ab, and the parameter t of the nearest point. */
function seg(x: number, y: number, a: Pt, b: Pt): [number, number] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
  return [Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy), t];
}

/** A tapered stroke along a polyline (radius r0 at the start to r1 at the end); `fill` gets (x, y, t along, d/r). */
function stroke(c: Canvas, pts: readonly Pt[], r0: number, r1: number, fill: number | ((x: number, y: number, t: number, k: number) => number)): void {
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i]![0], p[1] - pts[i]![1]));
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  const r = Math.max(r0, r1);
  const [x0, y0, x1, y1] = bbox(pts);
  c.each(x0 - r, y0 - r, x1 + r, y1 + r, (x, y) => {
    let acc = 0;
    let best = Infinity;
    let bestT = 0;
    let bestR = r0;
    for (let i = 0; i < lens.length; i++) {
      const [d, t] = seg(x, y, pts[i]!, pts[i + 1]!);
      const tt = (acc + t * lens[i]!) / total;
      const rr = r0 + (r1 - r0) * tt;
      if (d - rr < best - bestR) {
        best = d;
        bestT = tt;
        bestR = rr;
      }
      acc += lens[i]!;
    }
    if (best > bestR) return 0;
    return typeof fill === 'number' ? fill : fill(x, y, bestT, best / bestR);
  });
}

function disc(c: Canvas, cx: number, cy: number, r: number, fill: Fill): void {
  c.each(cx - r, cy - r, cx + r, cy + r, (x, y) => (Math.hypot(x - cx, y - cy) <= r ? colourOf(fill, x, y) : 0));
}

/** Pastes a small bitmap: one string per row, '.' skipped, other chars are base-36 palette indices. */
function stamp(c: Canvas, x: number, y: number, rows: readonly string[], flip = false): void {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[flip ? row.length - 1 - i : i]!;
      if (ch !== '.') c.set(Math.round(x) + i, Math.round(y) + j, parseInt(ch, 36));
    }
  });
}

/** A small bitmap turned by `a` about its centre (nearest-pixel lookup), centred at `at`. */
function stampRot(c: Canvas, at: Pt, rows: readonly string[], a: number): void {
  const w = rows[0]!.length;
  const h = rows.length;
  const r = Math.hypot(w, h) / 2 + 1;
  c.each(at[0] - r, at[1] - r, at[0] + r, at[1] + r, (x, y) => {
    const [u, v] = rot([x - at[0], y - at[1]], -a);
    const ch = rows[Math.floor(v + h / 2)]?.[Math.floor(u + w / 2)];
    return ch && ch !== '.' ? parseInt(ch, 36) : 0;
  });
}

const rot = (p: Pt, a: number): Pt => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
const dirOf = (a: number): Pt => [Math.cos(a), Math.sin(a)];

/** A card (w × h) centred at (cx, cy), turned by `a` radians: a gilt border, a black back, a small gold pip. */
function card(c: Canvas, cx: number, cy: number, a: number, w = 9, h = 13, back = V1): void {
  const inside = (x: number, y: number): boolean => {
    const [u, v] = rot([x - cx, y - cy], -a);
    return Math.abs(u) <= w / 2 && Math.abs(v) <= h / 2;
  };
  const r = Math.hypot(w, h) / 2 + 1;
  const mask = new Set<number>();
  c.each(cx - r, cy - r, cx + r, cy + r, (x, y) => {
    if (inside(x, y)) mask.add(Math.floor(y) * W + Math.floor(x));
    return 0;
  });
  const has = (x: number, y: number): boolean => mask.has(y * W + x);
  // A dark seam over whatever card lies behind, so overlapping borders don't merge.
  for (const k of mask) {
    const x = k % W;
    const y = (k - x) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      if (!has(x + dx, y + dy) && c.get(x + dx, y + dy) !== 0) c.set(x + dx, y + dy, INK);
    }
  }
  for (const k of mask) {
    const x = k % W;
    const y = (k - x) / W;
    const edge = !has(x + 1, y) || !has(x - 1, y) || !has(x, y + 1) || !has(x, y - 1);
    const [u, v] = rot([x + 0.5 - cx, y + 0.5 - cy], -a);
    const lit = u - v > 0;
    let col = back;
    if (edge) col = lit ? G1 : G0;
    c.set(x, y, col);
  }
  // The pip: a 2×2 gold dot at the centre (square at any turn).
  if (w >= 8) for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]] as const) c.set(Math.round(cx) + dx, Math.round(cy) + dy, dx === 0 && dy === -1 ? G2 : G1);
}

// ── Small bitmaps ──────────────────────────────────────────────────────────────────────────────────────────────

/** The hat band's spade (5×6). */
const SPADE_S = ['..9..', '.989.', '88899', '88889', '..8..', '.888.'];
/** The chest sigil (9×9). */
const SPADE_L = [
  '....9....',
  '...899...',
  '..88899..',
  '.8888899.',
  '788888889',
  '788888889',
  '.77.8.88.',
  '....8....',
  '..77888..',
];

// ── The pose ───────────────────────────────────────────────────────────────────────────────────────────────────

export type HandKind = 'relaxed' | 'pinch' | 'open' | 'splay' | 'fan';
export type Eyes = 'steady' | 'bright' | 'narrow' | 'blaze' | 'dim' | 'none';

export interface Arm {
  /** Elbow and wrist, relative to the shoulder. */
  readonly el: Pt;
  readonly wr: Pt;
  readonly hand: HandKind;
  /** Direction the fingers point (radians; 0 = right, π/2 = down). */
  readonly ang: number;
}

export interface Pose {
  /** Whole-figure vertical offset (px; negative = up). */
  readonly bob: number;
  /** Shear of the upper body about the foot line: px at the hat's height (+ = forward/right). */
  readonly lean: number;
  /** Head/hat offset (px) and the hat's tilt (radians; negative = tipped back, to the left). */
  readonly head?: Pt;
  readonly tilt?: number;
  readonly eyes: Eyes;
  readonly right: Arm;
  readonly left: Arm;
  /** The fan's card angles (radians from up; negative leans left). */
  readonly fan: readonly number[];
  /** A single card in the right hand (cast), and its glint. */
  readonly pinched?: boolean;
  readonly glint?: boolean;
  /** Extra hem width (px) behind (left) and in front (right). */
  readonly flare?: Pt;
  /** Wisp animation phase (frame) and extra length. */
  readonly wisp: number;
  readonly lift?: number;
  /** Death: void-fire cracks; then how much of him is left. */
  readonly cracks?: boolean;
  readonly part?: 'whole' | 'shards' | 'upper' | 'hat';
}

const SH_R: Pt = [94, 70];
const SH_L: Pt = [34, 70];
/** The brim's centre (the hat's origin), before transforms. */
const HAT: Pt = [66, 50];

/** Paints one pose onto a fresh canvas. */
export function paintPose(p: Pose): Canvas {
  const c = new Canvas();
  const T = (q: Pt): Pt => [q[0] + (p.lean * (FEET - q[1])) / 108, q[1] + p.bob];
  const Ts = (pts: readonly Pt[]): Pt[] => pts.map(T);
  const part = p.part ?? 'whole';
  const [fl, fr] = p.flare ?? [0, 0];
  const head = p.head ?? [0, 0];
  const tilt = p.tilt ?? 0;
  let glintAt: Pt | null = null;

  if (part !== 'hat') {
    // ── Wisps under the hem (the coat overlaps their roots) ──
    if (part === 'whole') wisps(c, T, 26 - fl, 102 + fr, p.wisp, p.lift ?? 0);

    // ── The coat ──
    const hem: Pt[] = [];
    const xl = 27 - fl;
    const xr = 101 + fr;
    const n = 12;
    for (let i = 0; i <= n; i++) {
      const x = xr - ((xr - xl) * i) / n;
      const lift = fl * 0.8 * (i / n) ** 2 + fr * 0.8 * (1 - i / n) ** 2;
      hem.push([x + (i % 2 ? 0 : (hash(i * 5) % 3) - 1), (i % 2 === 0 ? 128 + (hash(i * 11) % 4) : 136 + (hash(i * 3) % 2)) - lift]);
    }
    const body: Pt[] = Ts([
      [56, 64], [44, 63.5], [32, 62], [24, 58.5], [28, 66], [36, 73], [39, 86], [40, 98], [37, 110], [32 - fl * 0.6, 122 - fl * 0.4], [27 - fl, 131 - fl * 0.7],
      ...hem.slice().reverse().slice(1, -1),
      [101 + fr, 131 - fr * 0.7], [96 + fr * 0.6, 122 - fr * 0.4], [91, 110], [88, 98], [89, 86], [92, 73], [100, 66], [104, 58.5], [96, 62], [84, 63.5], [72, 64],
    ]);
    poly(c, body, V2);
    const onCoat = (col: number) => (x: number, y: number): number => (COAT.has(c.get(Math.floor(x), Math.floor(y))) ? col : 0);
    // Shading: the back (left) third in shadow, a lit band down the front (right).
    const opening = Ts([[68, 94], [70, 112], [73, 137]]);
    poly(c, Ts([[18, 58], [47, 64], [45, 90], [43, 110], [45, 140], [18, 140]]), onCoat(V1));
    poly(c, Ts([[83, 62], [112, 60], [112, 140], [91, 140], [86, 122], [82, 104], [82, 84]]), onCoat(V3));
    // Folds in the skirt.
    for (const f of [[[50, 104], [47, 120], [45, 136]], [[58, 106], [58, 122], [60, 136]], [[78, 104], [80, 120], [82, 136]]] as const) {
      stroke(c, Ts(f), 0.4, 0.9, onCoat(V1));
    }
    stroke(c, Ts([[86, 106], [88, 122], [92, 136]]), 0.4, 0.8, (x, y) => (c.get(Math.floor(x), Math.floor(y)) === V3 ? V2 : 0));
    // A dark-gold trim above the hem, broken where the fray climbs; then the hem frays into violet.
    for (let x = 0; x < W; x++) {
      let y = H - 1;
      while (y > 112 && !COAT.has(c.get(x, y))) y--;
      const ty = Math.round(T([x, 124])[1] - (fl * 0.8 * Math.max(0, 1 - (x - 27 + fl) / 74) ** 2 + fr * 0.8 * Math.max(0, (x - 27) / 74) ** 2));
      if (y - ty >= 6 && COAT.has(c.get(x, ty))) c.set(x, ty, x > opening[2]![0] ? G1 : G0);
    }
    fray(c);
    // The front edge, gilt.
    stroke(c, opening, 0.8, 0.9, (x, y) => (COAT.has(c.get(Math.floor(x), Math.floor(y))) ? (x > opening[0]![0] + (y - opening[0]![1]) * 0.16 ? G1 : G0) : 0));
    // The vest in the lapels' V and the sigil.
    const vee = Ts([[57, 64], [79, 64], [68, 96]]);
    poly(c, vee, V1);
    // Lapels: a gilt edge down each side of the V.
    stroke(c, [vee[0]!, vee[2]!], 0.7, 0.7, G0);
    stroke(c, [vee[1]!, vee[2]!], 0.7, 0.7, G1);
    const sig = T([64, 71]);
    stamp(c, sig[0], sig[1], SPADE_L);

    // ── The collar: two pale-gold standing flaps framing the face ──
    const hc: Pt = add(T(HAT), head);
    const collarL: Pt[] = [add(hc, [-9, 15]), add(hc, [-14, 16]), add(hc, [-15, 3]), add(hc, [-12, 5]), add(hc, [-9, 10])];
    const collarR: Pt[] = [add(hc, [9, 15]), add(hc, [16, 16]), add(hc, [17, 2]), add(hc, [13, 5]), add(hc, [10, 10])];
    poly(c, collarL, (x) => (x < hc[0] - 12 ? G0 : G1));
    poly(c, collarR, (x) => (x > hc[0] + 13 ? G2 : G1));

    // ── The head: a narrow shadow under the brim ──
    poly(c, [add(hc, [-8, 2]), add(hc, [9, 2]), add(hc, [9, 9]), add(hc, [5, 15]), add(hc, [-4, 15]), add(hc, [-8, 9])], INK);
    eyes(c, add(hc, [-4, 6]), p.eyes);
  }

  // ── Arms (sleeves, gilt cuffs, bone hands), the far arm first ──
  if (part === 'whole' || part === 'shards') {
    const shL = T(SH_L);
    arm(c, shL, p.left);
    const wrL = add(shL, p.left.wr);
    fanOfCards(c, wrL, p.left.ang, p.fan);
    const shR = T(SH_R);
    arm(c, shR, p.right);
    const wrR = add(shR, p.right.wr);
    hand(c, wrR, p.right.ang, p.right.hand, false);
    if (p.pinched) {
      const d = dirOf(p.right.ang);
      const at = add(wrR, [d[0] * 13, d[1] * 13]);
      card(c, at[0], at[1], p.right.ang + Math.PI / 2 + 0.25);
      if (p.glint) glintAt = add(at, rot([5.5, -7.5], p.right.ang + Math.PI / 2 + 0.25));
    }
  }

  // ── The hat ──
  const hc: Pt = add(T(HAT), head);
  if (part === 'hat') hatAt(c, add(hc, [-2, 58]), -0.5);
  else hatAt(c, hc, tilt);

  // ── Death: cracks, then the coat comes apart ──
  if (p.cracks) cracks(c, T);
  if (part === 'shards') breakBelow(c, (x) => 98 + p.bob + Math.sin(x * 0.7) * 3 + (hash(x) % 4));
  if (part === 'upper') breakBelow(c, (x) => 76 + p.bob + Math.sin(x * 0.9) * 2 + (hash(x * 3) % 3));
  if (part === 'shards') shards(c, 18, 96, 132, 1);
  if (part === 'upper') shards(c, 10, 80, 140, 2);
  if (part === 'hat') {
    for (const [x, y, a] of [[30, 96, -0.7], [92, 112, 0.5], [52, 126, 1.2], [104, 84, -0.3]] as const) card(c, x, y, a);
  }

  rim(c);
  outline(c);
  // The telegraph glint goes on last, unoutlined, so it flashes against the dark.
  if (glintAt) glint(c, glintAt);
  return c;
}

/** Void-fire tongues trailing from the hem: they curl and shift with the frame; a few motes drift free. */
function wisps(c: Canvas, T: (q: Pt) => Pt, x0: number, x1: number, frame: number, lift: number): void {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const xr = x0 + 4 + ((i + 0.5) * (x1 - x0 - 8)) / n + ((hash(i * 7 + 3) % 5) - 2);
    const ph = (frame * Math.PI) / 2 + i * 2.3;
    const len = 5 + (hash(i * 13) % 3) + lift + Math.round(Math.sin(ph) * 1.5);
    const curl = (2.5 + Math.sin(ph + 1.3) * 2.5) * (i % 2 ? 1 : -1);
    const pts = [T([xr, 126]), T([xr - curl * 0.4, 133]), T([xr + curl * 0.3, 136 + len * 0.45]), T([xr + curl, 136 + len * 0.8]), T([xr + curl * 1.5, 136 + len])];
    stroke(c, pts, 2.8, 0.5, (_x, _y, t, k) => (t > 0.82 ? V4 : t < 0.55 && k < 0.45 ? F1 : F0));
  }
  for (let i = 0; i < 4; i++) {
    const x = x0 + 6 + (hash(i * 31 + 7) % Math.round(x1 - x0 - 12));
    const y = 139 - ((frame + i * 2) % 4) * 2 + lift * 0;
    const [mx, my] = T([x + Math.sin(frame + i) * 2, y]);
    if (my < 144) stamp(c, mx, my, i % 2 ? ['a', 'b'] : ['ab']);
  }
}

/** The coat's last pixels in each column, low on the skirt, burn into violet and void-fire. */
function fray(c: Canvas): void {
  for (let x = 0; x < W; x++) {
    let y = H - 1;
    while (y > 112 && !COAT.has(c.get(x, y))) y--;
    if (y <= 112) continue;
    const ramp = [F0, V4, V4, V3];
    for (let k = 0; k < ramp.length && COAT.has(c.get(x, y - k)); k++) c.set(x, y - k, ramp[k]!);
  }
}

function eyes(c: Canvas, at: Pt, kind: Eyes): void {
  const [x, y] = [Math.round(at[0]), Math.round(at[1])];
  const E = EMBER.toString(36);
  const S = {
    steady: [['ff.', 'f9f'], ['.ff', 'f9f']],
    bright: [['ff..', 'f99f', '..ff'], ['..ff', 'f99f', 'ff..']],
    narrow: [['f9f'], ['f9f']],
    blaze: [['fff..', 'f999f', '..fff'], ['..fff', 'f999f', 'fff..']],
    dim: [['ff'], ['ff']],
    none: [[], []],
  } as const;
  const [far, near] = S[kind];
  const off = kind === 'blaze' ? -1 : 0;
  stamp(c, x + off, y + off, far.map((r) => r.replaceAll('f', E)));
  stamp(c, x + 7 + off, y + off, near.map((r) => r.replaceAll('f', E)));
}

function hatAt(c: Canvas, o: Pt, tilt: number): void {
  const P = (pts: readonly Pt[]): Pt[] => pts.map((q) => add(o, rot(q, tilt)));
  const crown = P([[-11, 0], [-12, -13], [-15, -21], [-18, -26], [-10, -28.5], [0, -27], [5, -25.5], [8, -23], [10, -13], [12, 0]]);
  // The crown: black, lit along the right.
  poly(c, crown, (x, y) => {
    const [u] = rot([x - o[0], y - o[1]], -tilt);
    return u > 6 ? V2 : V1;
  });
  // A dent across the bent top.
  stroke(c, P([[-13, -19], [-5, -20], [3, -18.5]]), 0.5, 0.5, (x, y) => (c.get(Math.floor(x), Math.floor(y)) === V1 ? V2 : 0));
  // The gold band and its spade.
  poly(c, crown, (x, y) => {
    const [u, v] = rot([x - o[0], y - o[1]], -tilt);
    if (v < -6 || v > -3) return 0;
    return v < -5 ? (u > 4 ? G2 : G1) : u < -6 ? G0 : G1;
  });
  stampRot(c, add(o, rot([1, -6], tilt)), SPADE_S, tilt);
  // The brim: a lens with upturned tips.
  // The brim: thick in the middle, upturned thin tips (strokes, so it stays 2 px thick at any tilt).
  for (const side of [-1, 1]) {
    const pts = P([[0, 1.6], [side * 12, 1.3], [side * 21, 0.2], [side * 25.5, -1.6], [side * 27, -3.4]]);
    stroke(c, pts, 2.2, 1.0, (x, y) => {
      const [u, v] = rot([x - o[0], y - o[1]], -tilt);
      return v < 0.6 - Math.abs(u) * 0.09 && u > 2 ? V3 : V1;
    });
  }
}

function arm(c: Canvas, sh: Pt, a: Arm): void {
  const el = add(sh, a.el);
  const wr = add(sh, a.wr);
  const len2 = Math.hypot(a.wr[0] - a.el[0], a.wr[1] - a.el[1]);
  stroke(c, [sh, el], 4.6, 3.6, V2);
  stroke(c, [el, wr], 3.6, 3.1, (_x, _y, t) => ((1 - t) * len2 < 2.4 ? G1 : V2));
  // A seam of shadow along the sleeve's under side, a lit band on its upper side.
  const d = [wr[0] - sh[0], wr[1] - sh[1]] as const;
  const nrm: Pt = [d[1], -d[0]];
  const nl = Math.hypot(nrm[0], nrm[1]) || 1;
  const up: Pt = nrm[1] < 0 ? [nrm[0] / nl, nrm[1] / nl] : [-nrm[0] / nl, -nrm[1] / nl];
  stroke(c, [add(sh, [up[0] * 3.4, up[1] * 3.4]), add(el, [up[0] * 2.6, up[1] * 2.6])], 0.7, 0.6, (x, y) => (c.get(Math.floor(x), Math.floor(y)) === V2 ? V3 : 0));
  stroke(c, [add(sh, [-up[0] * 3.6, -up[1] * 3.6]), add(el, [-up[0] * 2.8, -up[1] * 2.8]), add(wr, [-up[0] * 2.2, -up[1] * 2.2])], 0.7, 0.6, (x, y) => (c.get(Math.floor(x), Math.floor(y)) === V2 ? V1 : 0));
}

/** A long-fingered bone hand at the wrist, fingers toward `ang`. */
function hand(c: Canvas, wr: Pt, ang: number, kind: HandKind, far: boolean): void {
  const d = dirOf(ang);
  const n: Pt = [-d[1], d[0]];
  const at = (s: number, t: number): Pt => [wr[0] + d[0] * s + n[0] * t, wr[1] + d[1] * s + n[1] * t];
  const fingers: [number, number, number, number][] = []; // [side offset, angle, length, curl]
  let thumb: [number, number] = [-0.9, 4];
  switch (kind) {
    case 'relaxed':
      fingers.push([-2.1, -0.12, 8, 0.45], [0, -0.04, 9, 0.4], [2.1, 0.06, 8, 0.35]);
      thumb = [-1.1, 4];
      break;
    case 'pinch':
      fingers.push([-0.7, -0.05, 8, 0], [0.9, 0.05, 8, 0], [2, 0.6, 4, 0.8]);
      thumb = [-0.7, 5];
      break;
    case 'open':
      fingers.push([-1.8, -0.35, 7, 0.1], [-0.6, -0.12, 8, 0.1], [0.6, 0.12, 8, 0.1], [1.8, 0.35, 7, 0.15]);
      thumb = [-1.2, 5];
      break;
    case 'splay':
      fingers.push([-1.9, -0.55, 8, 0], [-0.7, -0.18, 9, 0], [0.7, 0.18, 9, 0], [1.9, 0.55, 7, 0]);
      thumb = [-1.6, 6];
      break;
  }
  const palmLen = kind === 'fan' ? 3 : 5;
  stroke(c, [wr, at(palmLen, 0)], 2.8, 2.6, B1);
  for (const [side, a, len, curl] of fingers) {
    const k = at(palmLen, side);
    const fa = ang + a;
    const mid = add(k, [Math.cos(fa) * len * 0.6, Math.sin(fa) * len * 0.6]);
    const fb = fa + curl * (far ? -1 : 1);
    const tip = add(mid, [Math.cos(fb) * len * 0.4, Math.sin(fb) * len * 0.4]);
    stroke(c, [k, mid, tip], 1.05, 0.6, B1);
  }
  const ta = ang + thumb[0] * (far ? -1 : 1);
  const tb = at(1, far ? 2 : -2);
  stroke(c, [tb, add(tb, [Math.cos(ta) * thumb[1], Math.sin(ta) * thumb[1]])], 1.05, 0.7, B1);
  // Light from the upper right: lit edges pale, the under side grey.
  const box: [number, number, number, number] = [wr[0] - 14, wr[1] - 14, wr[0] + 14, wr[1] + 14];
  const lit: [number, number][] = [];
  const dark: [number, number][] = [];
  for (let y = Math.floor(box[1]); y <= box[3]; y++) {
    for (let x = Math.floor(box[0]); x <= box[2]; x++) {
      if (c.get(x, y) !== B1) continue;
      const out = (dx: number, dy: number): boolean => !BONE.has(c.get(x + dx, y + dy));
      if (out(1, -1) || out(0, -1) || out(1, 0)) lit.push([x, y]);
      else if (out(-1, 1) && out(0, 1)) dark.push([x, y]);
    }
  }
  for (const [x, y] of lit) c.set(x, y, far ? B1 : B2);
  for (const [x, y] of dark) c.set(x, y, B0);
}

/** The fan of cards held in the left hand: back to front. */
function fanOfCards(c: Canvas, wr: Pt, ang: number, angles: readonly number[]): void {
  const d = dirOf(ang);
  const pivot = add(wr, [d[0] * 3, d[1] * 3]);
  const mean = angles.reduce((a, b) => a + b, 0) / Math.max(1, angles.length);
  const u = rot([0, -1], mean);
  const r: Pt = [-u[1], u[0]];
  const at = (sr: number, su: number): Pt => [pivot[0] + r[0] * sr + u[0] * su, pivot[1] + r[1] * sr + u[1] * su];
  // The palm behind the fan's foot.
  disc(c, ...at(-1, -2), 2.4, B1);
  for (const a of angles) {
    const ctr = add(pivot, rot([0, -9], a));
    card(c, ctr[0], ctr[1], a, 10, 14);
  }
  // Two long fingers wrapped across the foot of the fan, the knuckles on the left; light from the upper right.
  for (let k = 1; k >= 0; k--) {
    const pts = [at(-5, -1 + k * 2.4), at(-1.5, 0.3 + k * 2.4), at(2.5, -0.2 + k * 2.2), at(4, -2 + k * 2)];
    stroke(c, pts, 1.05, 0.6, (x, y, t) => {
      const [, v] = rot([x - pivot[0], y - pivot[1]], -mean);
      return t > 0.82 ? B0 : v < -(0.3 + k * 2.4) - 0.2 ? B2 : B1;
    });
  }
}

/** The telegraph glint: a 3×3 plus. */
function glint(c: Canvas, at: Pt): void {
  const [x, y] = [Math.round(at[0]), Math.round(at[1])];
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) c.set(x + dx, y + dy, GLINT);
}

/** Jagged void-fire cracks through the coat. */
function cracks(c: Canvas, T: (q: Pt) => Pt): void {
  const lines: Pt[][] = [
    [[66, 80], [60, 90], [63, 100], [55, 112], [58, 124], [52, 134]],
    [[63, 100], [72, 106], [70, 118], [80, 128]],
    [[66, 80], [78, 86], [86, 84], [92, 96]],
    [[60, 90], [48, 92], [42, 104]],
  ];
  for (const l of lines) {
    stroke(c, l.map(T), 1.1, 0.7, (x, y, _t, k) => {
      const v = c.get(Math.floor(x), Math.floor(y));
      if (!COAT.has(v) && v !== V4 && v !== G0 && v !== G1) return 0;
      return k < 0.5 ? F1 : F0;
    });
  }
}

/** Erases everything below a jagged line (the coat coming apart), leaving burning edges. */
function breakBelow(c: Canvas, edge: (x: number) => number): void {
  c.map((x, y, v) => {
    if (!v) return 0;
    const e = edge(x);
    if (y > e) return 0;
    if (y > e - 1.5) return F1;
    if (y > e - 3) return F0;
    return v;
  });
}

/** Card-shaped shards of coat and wisps of fire, scattered below. */
function shards(c: Canvas, count: number, y0: number, y1: number, seed: number): void {
  for (let i = 0; i < count; i++) {
    const h1 = hash(i * 97 + seed * 1013);
    const x = 22 + (h1 % 84);
    const y = y0 + (hash(h1) % (y1 - y0));
    const a = ((hash(h1 + 5) % 628) / 100) - 3.14;
    if (i % 3 === 2) stroke(c, [[x, y], [x + 1, y + 3], [x - 1, y + 6]], 1.5, 0.5, (_x, _y, t) => (t < 0.4 ? F1 : F0));
    else shard(c, x, y, a, i % 4 === 0);
  }
}

/** A small card-shaped shard of him: coat violet with a burning edge, or (gilt) a tiny card. */
function shard(c: Canvas, cx: number, cy: number, a: number, gilt: boolean): void {
  if (gilt) {
    card(c, cx, cy, a, 5, 7);
    return;
  }
  c.each(cx - 5, cy - 5, cx + 5, cy + 5, (x, y) => {
    const [u, v] = rot([x - cx, y - cy], -a);
    if (Math.abs(u) > 2.5 || Math.abs(v) > 3.5) return 0;
    return u > 1.4 || v < -2.4 ? V5 : v > 2.4 ? F0 : V3;
  });
}

/** Rim light from the upper right on the coat, sleeves and hat; the upper-left edges a step up. */
function rim(c: Canvas): void {
  c.map((x, y, v) => {
    if (!COAT.has(v)) return v;
    const right = c.get(x + 1, y) === 0;
    const top = c.get(x, y - 1) === 0;
    if (right && top) return V5;
    if (right || (top && x >= 60)) return V4;
    if (top) return V3;
    return v;
  });
}

/** A 1-px outline in the ink around the figure (not around the fire). */
function outline(c: Canvas): void {
  c.map((x, y, v) => {
    if (v) return v;
    let solid = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const n = c.get(x + dx, y + dy);
      if (n && !FIRE.has(n) && n !== V4 && n !== V5 && n !== GLINT) solid = true;
    }
    return solid ? INK : 0;
  });
}

/** One frame as base-36 rows. */
export function encode(c: Canvas): string[] {
  const rows: string[] = [];
  for (let y = 0; y < H; y++) {
    let s = '';
    for (let x = 0; x < W; x++) s += c.get(x, y).toString(36);
    rows.push(s);
  }
  return rows;
}
