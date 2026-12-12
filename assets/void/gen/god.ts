/**
 * The God of Spades (VOID stream): the Dealer revealed. A code-painted sheet (no source PNG): a tiny palette-indexed
 * painter (polygons, tapered strokes, limbs with a muscle profile, a rim pass and an outline pass), one `paintPose`
 * that draws a pose from parameters, and the clips as lists of poses (`grids/void-god.grid.ts`). Deterministic: no
 * randomness but `hash`.
 *
 * The look (the user, 2026-12-09: "the god looks too silly … make the god look more skinny, muscular, and
 * menacing"): a gaunt, sinewy demigod. A crown of black spade blades edged in gilt over a long skull-mask face with
 * slanted ember eyes and a jagged grin of void-fire; spiked pauldrons; a narrow, hard torso (pectorals, abdominals,
 * ribs) with a spade burned into the sternum and void-fire veins; long arms on a two-joint rig (shoulder, elbow) with
 * gilt bracers and bone talons; a sash with a spade buckle, then torn rags burning into void-fire (he floats). Faces
 * right; light from the upper right.
 *
 * Higher definition (the user, 2026-12-12: "a higher definition final boss"): 176×200 frames. Every shape is still
 * given in the old 128×144 design units, but the canvas samples them at ×1.375 (`S`), so edges, limbs and talons are
 * drawn with more pixels rather than upscaled; the 1-px passes (rim, outline, glint, the talons' light, the burning
 * edge) and the bitmaps (eyes, sigil, buckle) work in real pixels. The hurtbox's foot line is y = 190 (design 137),
 * centred on x = 88 (design 64).
 */
import { UNIVERSAL, VOID } from '../../../src/content/palettes.ts';

const V = VOID.ramps;
/** Index 0 transparent; 1–6 the void ramp (1 the ink), 7–9 gold, 10–11 void-fire, 12–14 bone, 15 ember, 16 glint. */
export const GOD_PALETTE: readonly string[] = [
  '#000000', ...V['void']!, ...V['goldEdge']!, V['voidFire']![1]!, V['voidFire']![2]!, ...V['bone']!, V['dealer']![2]!, UNIVERSAL.ramps['glint']![0]!,
];

export const W = 176;
export const H = 200;
/** Design units → pixels: x·S, y·S + OY (the design's foot line, 137, lands on pixel row 190). */
const S = 1.375;
const OY = 1.625;
/** The foot line in design units, and in pixels (the sheet's origin: `H − FEET_PX` px above the bottom). */
const FEET = 137;
export const FEET_PX = 190;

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

/** The skin and the dark metal: what the rim light catches. */
const SKIN = new Set([V1, V2, V3]);
const BONE = new Set([B0, B1, B2]);
const FIRE = new Set([F0, F1]);

type Pt = readonly [number, number];

/** A deterministic integer hash (the only "randomness" here). */
function hash(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** A design point's pixel, and a pixel's centre in design units. */
const pxOf = (p: Pt): [number, number] => [Math.floor(p[0] * S), Math.floor(p[1] * S + OY)];
const designOf = (x: number, y: number): Pt => [(x + 0.5) / S, (y + 0.5 - OY) / S];

class Canvas {
  readonly px = new Uint8Array(W * H);
  /** A pixel's colour (pixel coordinates). */
  get(x: number, y: number): number {
    return x < 0 || y < 0 || x >= W || y >= H ? 0 : this.px[y * W + x]!;
  }
  set(x: number, y: number, c: number): void {
    if (x >= 0 && y >= 0 && x < W && y < H) this.px[y * W + x] = c;
  }
  /** The colour under a design point. */
  at(x: number, y: number): number {
    const [px, py] = pxOf([x, y]);
    return this.get(px, py);
  }
  /** Paints the pixel under a design point. */
  dot(p: Pt, c: number): void {
    const [px, py] = pxOf(p);
    this.set(px, py, c);
  }
  /** Calls `f` with the design-unit centre of every pixel in the design box; a non-zero result is painted. */
  each(x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number) => number): void {
    for (let y = Math.max(0, Math.floor(y0 * S + OY)); y <= Math.min(H - 1, Math.ceil(y1 * S + OY)); y++) {
      for (let x = Math.max(0, Math.floor(x0 * S)); x <= Math.min(W - 1, Math.ceil(x1 * S)); x++) {
        const c = f((x + 0.5) / S, (y + 0.5 - OY) / S);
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

/** Distance from (x, y) to segment ab, the parameter t of the nearest point, and the side (cross product sign). */
function seg(x: number, y: number, a: Pt, b: Pt): [number, number, number] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
  const cross = dx * (y - a[1]) - dy * (x - a[0]);
  return [Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy), t, cross];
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

/**
 * A limb from a to b whose radius follows `r(t)`, shaded across its width: the side facing the light (up and right) a
 * step lighter, the far side a step darker. `fill` may override (bracers, veins) by t and the signed width s ∈ [−1, 1].
 */
function limb(c: Canvas, a: Pt, b: Pt, r: (t: number) => number, fill?: (t: number, s: number) => number): void {
  const rm = Math.max(r(0), r(0.5), r(1), r(0.3), r(0.7)) + 1;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  // The lit side: the normal pointing up (and right, for a vertical limb).
  const nx = -(b[1] - a[1]) / len;
  const ny = (b[0] - a[0]) / len;
  const litSign = ny < 0 || (Math.abs(ny) < 0.2 && nx > 0) ? 1 : -1;
  c.each(Math.min(a[0], b[0]) - rm, Math.min(a[1], b[1]) - rm, Math.max(a[0], b[0]) + rm, Math.max(a[1], b[1]) + rm, (x, y) => {
    const [d, t, cross] = seg(x, y, a, b);
    const rr = r(t);
    if (d > rr) return 0;
    const s = (Math.sign(cross) * d) / rr;
    const own = fill?.(t, s * litSign) ?? 0;
    if (own) return own;
    const lit = s * litSign;
    return lit > 0.4 ? V3 : lit < -0.45 ? V1 : V2;
  });
}

/**
 * Pastes a small bitmap at the pixel of design point `at`, offset (dx, dy) pixels: one string per row, '.' skipped,
 * other chars base-36 palette indices.
 */
function stamp(c: Canvas, at: Pt, dx: number, dy: number, rows: readonly string[]): void {
  const [x, y] = pxOf(at);
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[i]!;
      if (ch !== '.') c.set(x + dx + i, y + dy + j, parseInt(ch, 36));
    }
  });
}

const rot = (p: Pt, a: number): Pt => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
const dirOf = (a: number): Pt => [Math.cos(a), Math.sin(a)];

/** A card (w × h) centred at (cx, cy), turned by `a` radians: a gilt border, a black back, a small gold pip. */
function card(c: Canvas, dcx: number, dcy: number, a: number, dw = 9, dh = 13): void {
  // In pixels: the centre and the size scaled by S.
  const cx = dcx * S;
  const cy = dcy * S + OY;
  const w = dw * S;
  const h = dh * S;
  const inside = (x: number, y: number): boolean => {
    const [u, v] = rot([x - cx, y - cy], -a);
    return Math.abs(u) <= w / 2 && Math.abs(v) <= h / 2;
  };
  const r = Math.hypot(w, h) / 2 + 1;
  const mask = new Set<number>();
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, Math.ceil(cy + r)); y++)
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, Math.ceil(cx + r)); x++) if (inside(x + 0.5, y + 0.5)) mask.add(y * W + x);
  const has = (x: number, y: number): boolean => mask.has(y * W + x);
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
    c.set(x, y, edge ? (u - v > 0 ? G1 : G0) : V1);
  }
  // The pip: a little gold spade.
  if (dw >= 8) for (const [dx, dy] of [[0, -2], [-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [0, 1]] as const) c.set(Math.round(cx) + dx, Math.round(cy) + dy, dy === -2 || (dx === 1 && dy === -1) ? G2 : G1);
}

// ── Small bitmaps ──────────────────────────────────────────────────────────────────────────────────────────────

/** The buckle's spade (7×8; anchored 3 px left of its centre). */
const SPADE_S = ['...9...', '..899..', '.88899.', '8888899', '8888889', '.88.88.', '...8...', '.88888.'];
/** The spade burned into the sternum (9×11; 4 px left of centre): `x` its edge, `y` its core (coloured by how hot he burns). */
const SIGIL = ['....x....', '...xyx...', '..xyyyx..', '.xyyyyyx.', 'xyyyyyyyx', 'xyyyyyyyx', 'xyyxyxyyx', '.xx.y.xx.', '....y....', '...xyx...', '..xxxxx..'];

// ── The pose ───────────────────────────────────────────────────────────────────────────────────────────────────

export type HandKind = 'relaxed' | 'claw' | 'open' | 'splay' | 'pinch';
export type Eyes = 'steady' | 'bright' | 'narrow' | 'blaze' | 'dim' | 'none';

/** An arm on the two-joint rig: the upper arm's angle (radians; 0 = right, π/2 = down), the elbow's bend, the hand's. */
export interface Arm {
  readonly sa: number;
  readonly ea: number;
  readonly ha: number;
  readonly hand: HandKind;
}

export interface Pose {
  /** Whole-figure vertical offset (sheet px, so whole numbers move him by whole pixels; negative = up). */
  readonly bob: number;
  /** Shear of the figure about the foot line: design units at the crown's height (+ = forward/right). */
  readonly lean: number;
  /** Head offset (sheet px) and its tilt (radians; negative = tipped back). */
  readonly head?: Pt;
  readonly tilt?: number;
  readonly eyes: Eyes;
  readonly right: Arm;
  readonly left: Arm;
  /** A card in the right hand's talons (the Deal), and its glint. */
  readonly pinched?: boolean;
  readonly glint?: boolean;
  /** The rags' spread behind (left) and in front (right), px. */
  readonly flare?: Pt;
  /** The flame and rag sway phase (frames) and extra flame length. */
  readonly wisp: number;
  readonly lift?: number;
  /** How hot the veins and the sigil burn (0 dim … 1 blazing). */
  readonly vein?: number;
  /** Death: void-fire cracks; then how much of him is left. */
  readonly cracks?: boolean;
  readonly part?: 'whole' | 'shards' | 'upper' | 'crown';
  /**
   * The hood (the user, 2026-12-09: "give the final boss a hood so you cant see his true face until the final
   * stage"): 1 a deep cowl over the head and a capelet on the shoulders, only the ember eyes in its shadow; 0 bare
   * (the skull mask and the crown); between, the unveil: the hood burning away from its peak down (the share left).
   */
  readonly hood?: number;
  /**
   * The blink (the user, 2026-12-12: "more fluid and quick, like fighting a queen assassin"): `squeeze` narrows the
   * whole figure toward its centre line (1 whole … 0.05 a sliver); `ghost` burns it into void-fire and thins it out
   * (0 none … 1 a wisp).
   */
  readonly squeeze?: number;
  readonly ghost?: number;
}

/** The figure's frame: design points shear with `lean` about the foot line and drop with `bob` (sheet px). */
const placeOf = (p: Pose) => (q: Pt): Pt => [q[0] + (p.lean * (FEET - q[1])) / 120, q[1] + p.bob / S];
/** The head's centre in design units (the hood and the unveil's burn line follow it). */
const headOf = (p: Pose): Pt => add(placeOf(p)(HEAD), [(p.head?.[0] ?? 0) / S, (p.head?.[1] ?? 0) / S]);

/** The shoulders (under the pauldrons), the head's centre, and the arm's two lengths. */
const SH_R: Pt = [81, 61];
const SH_L: Pt = [47, 61];
const HEAD: Pt = [64, 43];
const UPPER = 21;
const FORE = 19;

/** The elbow, the wrist and the hand's direction of an arm at shoulder `sh`. */
export function armJoints(sh: Pt, a: Arm): { el: Pt; wr: Pt; fa: number } {
  const el = add(sh, [Math.cos(a.sa) * UPPER, Math.sin(a.sa) * UPPER]);
  const fore = a.sa + a.ea;
  const wr = add(el, [Math.cos(fore) * FORE, Math.sin(fore) * FORE]);
  return { el, wr, fa: fore + a.ha };
}

/** Paints one pose onto a fresh canvas: hooded, bare, or (the unveil) the bare figure above a burning line, the hooded one below it. */
export function paintPose(p: Pose): Canvas {
  const k = Math.max(0, Math.min(1, p.hood ?? 0));
  const bare = k < 1 ? figure(p, false) : null;
  const hooded = k > 0 ? figure(p, true) : null;
  let fig = (bare ?? hooded)!;
  if (bare && hooded) fig = { c: burnAway(bare.c, hooded.c, headOf(p), k), glintAt: bare.glintAt };
  const c = fig.c;
  rim(c);
  outline(c);
  if ((p.squeeze ?? 1) < 1 || (p.ghost ?? 0) > 0) wisp(c, p.squeeze ?? 1, p.ghost ?? 0);
  // The telegraph glint goes on last, unoutlined, so it flashes against the dark.
  if (fig.glintAt) glint(c, fig.glintAt);
  return c;
}

/**
 * The blink: the figure narrowed toward its centre line (columns sampled from further out) and, as `ghost` rises,
 * burnt to void-fire (a white-hot core line, fire at its edges, violet within) and eaten from the hood and the flames
 * toward the chest along a ragged edge, until only a wisp is left. Solid colours, no speckle.
 */
function wisp(c: Canvas, squeeze: number, ghost: number): void {
  const src = new Uint8Array(c.px);
  const cx = W / 2;
  const from = (x: number, y: number): number => {
    const sx = Math.round(cx + (x + 0.5 - cx) / squeeze - 0.5);
    return sx < 0 || sx >= W || y < 0 || y >= H ? 0 : src[y * W + sx]!;
  };
  const mid = 100;
  c.map((x, y) => {
    const v = from(x, y);
    if (!v || ghost <= 0) return v;
    const reach = (1 - ghost * 0.85) * 100 + (hash(x * 13 + Math.round(ghost * 10)) % 6);
    if (Math.abs(y - mid) > reach) return 0;
    if (ghost < 0.3) return v;
    if (Math.abs(x + 0.5 - cx) < 1) return F1;
    const edge = !from(x + 1, y) || !from(x - 1, y) || !from(x, y - 1) || !from(x, y + 1);
    return edge ? F0 : V4;
  });
}

/**
 * The unveil: the hooded figure below a jagged line falling from the hood's peak to the capelet's hem (`k` the share
 * of the hood left), the bare one above it; the hood's cut edge burns (void-fire, then embers), sparks lift off it.
 */
function burnAway(bare: Canvas, hooded: Canvas, hc: Pt, k: number): Canvas {
  // From the rounded crown down to the capelet's hem (design units), as a pixel row per pixel column.
  const top = hc[1] - 23.5;
  const bottom = hc[1] + 20;
  const line = (x: number): number =>
    (top + (1 - k) * (bottom - top)) * S + OY + Math.sin((x / S) * 0.8 + k * 9) * 2.2 + (hash(x * 5 + Math.round(k * 20)) % 3);
  const c = new Canvas();
  c.map((x, y) => {
    const e = line(x);
    const b = bare.get(x, y);
    const h = hooded.get(x, y);
    if (y < e) return b;
    // The cut edge of the cloth (where the hood differs from what it covers) burns.
    if (h !== b && h !== 0 && y < e + 2) return F1;
    if (h !== b && h !== 0 && y < e + 4) return F0;
    return h;
  });
  // Sparks and ash lifting off the burning edge.
  const [hx] = pxOf(hc);
  for (let i = 0; i < 12; i++) {
    const x = Math.round(hx - 18 + (hash(i * 41 + Math.round(k * 50)) % 37));
    const y = Math.round(line(x) - 2 - (hash(i * 17 + 3) % 12));
    if (hooded.get(x, Math.round(line(x)) + 1) !== bare.get(x, Math.round(line(x)) + 1) && c.get(x, y) === 0) c.set(x, y, i % 3 === 0 ? F1 : i % 3 === 1 ? F0 : V4);
  }
  return c;
}

/** The figure (no rim, outline or glint yet) and where its telegraph glint goes. */
function figure(p: Pose, hooded: boolean): { c: Canvas; glintAt: Pt | null } {
  const c = new Canvas();
  const T = placeOf(p);
  const Ts = (pts: readonly Pt[]): Pt[] => pts.map(T);
  const part = p.part ?? 'whole';
  const flare = p.flare ?? [0, 0];
  const heat = Math.max(0, Math.min(1, p.vein ?? 0.3));
  const hc: Pt = headOf(p);
  let glintAt: Pt | null = null;

  if (part !== 'crown') {
    // ── Below the waist: void-fire tongues, then the far arm, then the torn rags ──
    if (part === 'whole') flames(c, T, p.wisp, p.lift ?? 0, flare);
    if (part === 'whole' || part === 'shards') arm(c, T(SH_L), p.left, true, heat);
    if (part === 'whole') rags(c, T, p.wisp, flare);

    // ── The torso: a hard V from the shoulders to a narrow waist ──
    const torso = Ts([
      [57, 54], [50, 56.5], [45, 59], [43.5, 64], [45.5, 72], [48.5, 80], [51.5, 88], [53.5, 95],
      [74.5, 95], [76.5, 88], [79.5, 80], [82.5, 72], [84.5, 64], [83, 59], [78, 56.5], [71, 54],
    ]);
    poly(c, torso, V2);
    const onSkin = (col: number) => (x: number, y: number): number => (SKIN.has(c.at(x, y)) ? col : 0);
    // The far (left) flank in shadow, a lit band down the near (right) flank.
    poly(c, Ts([[40, 56], [52, 58], [55, 72], [56, 96], [40, 96]]), onSkin(V1));
    poly(c, Ts([[76, 60], [90, 58], [90, 96], [74, 96], [75, 84], [78, 72]]), onSkin(V3));
    // Pectorals: their lower edges in shadow, their tops lit.
    stroke(c, Ts([[48, 69], [54, 73.5], [62, 72]]), 0.8, 0.6, onSkin(V1));
    stroke(c, Ts([[66, 72], [73, 74], [80, 69.5]]), 0.8, 0.6, onSkin(V1));
    stroke(c, Ts([[67, 61], [74, 60.5], [80, 63]]), 0.7, 0.6, onSkin(V3));
    // The sternum, then the abdominals: three pairs of blocks, each lit along its top on the near side.
    stroke(c, Ts([[64, 60], [64, 93]]), 0.6, 0.5, onSkin(V1));
    for (const y of [78, 84, 90]) {
      stroke(c, Ts([[58, y], [62.5, y + 0.6]]), 0.6, 0.5, onSkin(V1));
      stroke(c, Ts([[65.5, y + 0.6], [70, y]]), 0.6, 0.5, onSkin(V1));
      stroke(c, Ts([[66, y - 2.2], [69.5, y - 2.6]]), 0.5, 0.5, onSkin(V3));
    }
    // The ribs under the arms (he is gaunt), the collarbones lit.
    for (const k of [0, 1, 2]) {
      stroke(c, Ts([[49 + k, 73 + k * 4], [52.5 + k * 0.6, 75 + k * 4]]), 0.5, 0.5, onSkin(V1));
      stroke(c, Ts([[79 - k, 73 + k * 4], [75.5 - k * 0.6, 75 + k * 4]]), 0.5, 0.5, onSkin(V1));
    }
    stroke(c, Ts([[58, 57.5], [51, 59.5]]), 0.6, 0.5, onSkin(V3));
    stroke(c, Ts([[70, 57.5], [77, 59.5]]), 0.6, 0.5, onSkin(V3));
    // Finer than the old sheet could hold: the serratus notches down the near flank, the obliques' line into the
    // waist, and the lower edge of each abdominal block in shadow.
    for (const k of [0, 1, 2]) stroke(c, Ts([[80.5 - k * 0.7, 66 + k * 4.2], [77.5 - k * 0.6, 67.6 + k * 4.2]]), 0.45, 0.4, onSkin(V2));
    stroke(c, Ts([[74.5, 80], [72.5, 87], [70.5, 92]]), 0.45, 0.4, onSkin(V1));
    stroke(c, Ts([[53.5, 80], [55.5, 87], [57.5, 92]]), 0.45, 0.4, onSkin(V1));
    for (const y of [80.4, 86.4]) stroke(c, Ts([[65.8, y], [69.5, y - 0.3]]), 0.42, 0.4, onSkin(V1));
    // Veins of void-fire from the sigil across the chest and down the belly.
    veins(c, T, heat);
    // The sigil: a spade burned into the sternum.
    const edge = (heat > 0.25 ? F0 : V4).toString(36);
    const core = (heat > 0.55 ? F1 : heat > 0.25 ? F0 : V4).toString(36);
    stamp(c, T([64, 61.5]), -4, 0, SIGIL.map((r) => r.replaceAll('x', edge).replaceAll('y', core)));

    // ── The sash and its spade buckle ──
    poly(c, Ts([[52.5, 93], [75.5, 93], [76.5, 98.5], [51.5, 98.5]]), V1);
    stroke(c, Ts([[52.5, 93.4], [75.5, 93.4]]), 0.5, 0.5, G0);
    stamp(c, T([64, 95.5]), -3, -4, SPADE_S);

    // ── The near arm, in front of the body ──
    if (part === 'whole' || part === 'shards') {
      const sh = T(SH_R);
      const { wr, fa } = arm(c, sh, p.right, false, heat);
      if (p.pinched) {
        const d = dirOf(fa);
        const at = add(wr, [d[0] * 13, d[1] * 13]);
        card(c, at[0], at[1], fa + Math.PI / 2 + 0.25);
        if (p.glint) glintAt = add(at, rot([5.5, -7.5], fa + Math.PI / 2 + 0.25));
      }
    }

    // ── The hood's capelet over the shoulders, under the pauldrons' spikes ──
    if (hooded) capelet(c, T);

    // ── Spiked pauldrons over both shoulders, black edged in gilt ──
    pauldron(c, T, 1);
    pauldron(c, T, -1);

    if (hooded) {
      // ── The hood: a deep cowl peaked like a spade; nothing in its shadow but the eyes ──
      hood(c, hc, p.tilt ?? 0, p.eyes);
    } else {
      // ── The neck and the head: a long skull mask, ember eyes, a jagged grin ──
      poly(c, [add(hc, [-4, 6]), add(hc, [4, 6]), add(hc, [5, 15]), add(hc, [-5, 15])], V2);
      stroke(c, [add(hc, [-3, 9]), add(hc, [-1, 15])], 0.6, 0.6, onSkin(V1));
      stroke(c, [add(hc, [3, 9]), add(hc, [2, 15])], 0.6, 0.6, onSkin(V3));
      face(c, hc, p.eyes);
    }
  }

  // ── The crown of spade blades (under the hood until the unveil) ──
  if (part === 'crown') crown(c, [58, 126], -0.55);
  else if (!hooded) crown(c, hc, p.tilt ?? 0);

  // ── Death: cracks, then he comes apart ──
  if (p.cracks) cracks(c, T);
  const fx = (x: number): number => Math.floor(x * 1.4);
  if (part === 'shards') breakBelow(c, (x) => 97 + p.bob / S + Math.sin(x * 0.7) * 3 + (hash(fx(x)) % 4) * 0.75);
  if (part === 'upper') breakBelow(c, (x) => 74 + p.bob / S + Math.sin(x * 0.9) * 2 + (hash(fx(x) * 3) % 3) * 0.75);
  if (part === 'shards') shards(c, 18, 98, 134, 1);
  if (part === 'upper') shards(c, 12, 80, 140, 2);
  if (part === 'crown') for (const [x, y, a] of [[30, 100], [94, 112], [46, 132], [104, 86]].map(([x, y], i) => [x!, y!, (i - 1.5) * 0.7] as const)) card(c, x, y, a);
  return { c, glintAt };
}

/** The hood's capelet: dark cloth over the shoulders and the throat, folds falling from the neck, a spade clasp. */
function capelet(c: Canvas, T: (q: Pt) => Pt): void {
  const P = (pts: readonly Pt[]): Pt[] => pts.map((q) => T([HEAD[0] + q[0], HEAD[1] + q[1]]));
  poly(c, P([[-10, 9], [10, 9], [15.5, 12.5], [15, 17], [7, 16.5], [0, 18.5], [-7, 16.5], [-15, 17], [-15.5, 12.5]]), (x) => (x > T([HEAD[0] + 5, HEAD[1] + 12])[0] ? V2 : V1));
  // Folds from the throat; the hem lit on the near side.
  for (const [a, b] of [[[2, 11], [5, 16]], [[-2, 11], [-5, 16.5]], [[-6, 11], [-11, 16]]] as const) stroke(c, P([a, b]), 0.55, 0.5, INK);
  stroke(c, P([[7, 16.2], [14.5, 16.6]]), 0.5, 0.5, V3);
  // A lit edge down the near fold, and the clasp.
  stroke(c, P([[3, 11.2], [6, 15.8]]), 0.45, 0.4, V2);
  stamp(c, T([HEAD[0] + 1, HEAD[1] + 11]), -3, -2, SPADE_S);
}

/**
 * The hood: a deep, rounded cowl over the head (the user, 2026-12-12: "his hood isnt as pointy"; it was a spade's
 * point), its crown curving back with a soft lift and a gilt stitch, the near side catching the light; the face
 * opening (toward where he looks) pure shadow edged in gilt, with only the ember eyes burning in it.
 */
function hood(c: Canvas, hc: Pt, tilt: number, eyes: Eyes): void {
  const P = (pts: readonly Pt[]): Pt[] => pts.map((q) => add(hc, rot(q, tilt)));
  const local = (x: number, y: number): Pt => rot([x - hc[0], y - hc[1]], -tilt);
  const shell = P([
    [-4.5, -22.4], [-1.5, -21.6], [1.8, -20.9], [5, -19.4], [7.8, -16.6], [9.9, -12.3], [11.1, -6.8], [11.4, -1.2],
    [10.8, 4], [9.5, 9.5], [10.5, 12],
    [-10.5, 12], [-11.5, 8.5], [-12.8, 1.5], [-13.1, -4.8], [-12.4, -10.8], [-10.6, -15.4], [-8.2, -19], [-6.3, -21.2],
  ]);
  poly(c, shell, (x, y) => {
    const [u, v] = local(x, y);
    // The near (right) side a step lighter, the back in shadow; the brow's fold lit over the opening.
    return u > 6.5 && v < 8 ? V2 : u < -8.5 ? INK : V1;
  });
  // Folds: down the back of the cowl (each with a lit lip), across the crown, and the brow's lip over the opening.
  stroke(c, P([[-4.5, -20.5], [-7.8, -13.5], [-9.2, -2], [-8.4, 8]]), 0.55, 0.5, INK);
  stroke(c, P([[-3.6, -20.2], [-6.9, -13.4], [-8.2, -3]]), 0.42, 0.4, V2);
  stroke(c, P([[0.5, -19.6], [-1.8, -13.6]]), 0.5, 0.5, INK);
  stroke(c, P([[1.4, -19.2], [-0.8, -13.8]]), 0.4, 0.4, V2);
  stroke(c, P([[6.6, -15.6], [8.6, -9.4]]), 0.45, 0.4, V1);
  stroke(c, P([[-3.5, -13.2], [1.5, -14.6], [7, -11.2]]), 0.6, 0.5, V2);
  // The opening: shadow so deep nothing of the face shows.
  const mouth = P([[-4.5, -9], [-0.5, -11.5], [4.2, -10.8], [7.6, -7], [8.6, -1], [7.6, 5], [4.6, 9], [0, 10.6], [-3.6, 8.6], [-5.6, 3], [-6.2, -3]]);
  // Pixel coordinates from here: the opening, then its gilt trim.
  const inMouth = (x: number, y: number): boolean => inPoly(mouth, ...designOf(x, y));
  poly(c, mouth, INK);
  // Gilt trim round the opening: brighter on the near side.
  const [x0, y0] = pxOf(bbox(mouth).slice(0, 2) as unknown as Pt);
  const [x1, y1] = pxOf(bbox(mouth).slice(2, 4) as unknown as Pt);
  const trim: [number, number, number][] = [];
  for (let y = y0 - 1; y <= y1 + 1; y++)
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      if (inMouth(x, y) || c.get(x, y) === 0) continue;
      // The lip of the cowl (brow and sides), not round the chin: a hood, not a visor.
      const [u, v] = local(...designOf(x, y));
      if (v < 5 && (inMouth(x + 1, y) || inMouth(x - 1, y) || inMouth(x, y + 1) || inMouth(x, y - 1))) trim.push([x, y, u > 2 ? G1 : G0]);
    }
  for (const [x, y, col] of trim) c.set(x, y, col);
  // A gilt stitch where the crown lifts.
  c.dot(P([[-4.3, -21.6]])[0]!, G1);
  // The eyes, set back in the dark (a pixel further into the opening than the bare face's).
  hoodEyes(c, [hc[0] + 1, hc[1] - 1], eyes);
}

/** The ember eyes alone, at the bare face's sizes (no grin: the hood hides it). */
function hoodEyes(c: Canvas, at: Pt, eyes: Eyes): void {
  eyePair(c, at, eyes, 1);
}

/** Both eyes about a design point: the far one left of the nose, the near one right (`dx` nudges the far one in). */
function eyePair(c: Canvas, at: Pt, eyes: Eyes, dx = 0): void {
  const [far, near] = EYE_SHAPES[eyes];
  const off = eyes === 'blaze' ? -1 : 0;
  stamp(c, at, -8 + dx, -3 + off, far.map(eyeCol));
  stamp(c, at, eyes === 'bright' || eyes === 'blaze' ? 1 : 2, -3 + off, near.map(eyeCol));
}

/** An arm: the upper arm (deltoid, biceps), the forearm (a gilt bracer at the wrist), the hand. Returns its joints. */
function arm(c: Canvas, sh: Pt, a: Arm, far: boolean, heat: number): { el: Pt; wr: Pt; fa: number } {
  const j = armJoints(sh, a);
  const vein = heat > 0.25 ? (heat > 0.75 ? F1 : F0) : V4;
  // The forearm first (the upper arm's elbow overlaps it): thick below the elbow, thin at the wrist.
  limb(c, j.el, j.wr, (t) => 3.6 + 0.8 * Math.sin(Math.min(1, t * 2.2) * Math.PI) - 1.5 * t, (t, s) => {
    if (t > 0.8 && t < 0.93) return s > 0.1 ? G1 : G0;
    if (!far && t > 0.15 && t < 0.72 && Math.abs(s - 0.1) < 0.18 && heat > 0.15) return vein;
    return 0;
  });
  limb(c, sh, j.el, (t) => 3.7 + 1.3 * (1 - t) ** 2 + 1.2 * Math.sin(t * Math.PI) ** 2, (t, s) => {
    // The cleft between the biceps and the triceps.
    if (t > 0.3 && t < 0.85 && s < -0.2 && s > -0.42) return V1;
    return 0;
  });
  hand(c, j.wr, j.fa, a.hand, far);
  return j;
}

/** Long dark fingers ending in bone talons: [side offset, angle, length, curl] per finger. */
const FINGERS: Readonly<Record<HandKind, readonly (readonly [number, number, number, number])[]>> = {
  relaxed: [[-1.7, -0.16, 9, 0.5], [-0.55, -0.05, 10, 0.45], [0.55, 0.05, 10, 0.4], [1.7, 0.16, 8, 0.35]],
  claw: [[-1.8, -0.25, 9, 1.05], [-0.6, -0.08, 10, 1.0], [0.6, 0.08, 10, 0.95], [1.8, 0.25, 8, 0.9]],
  open: [[-1.9, -0.38, 9, 0.2], [-0.65, -0.13, 10, 0.15], [0.65, 0.13, 10, 0.15], [1.9, 0.38, 8, 0.2]],
  splay: [[-2.0, -0.72, 10, 0.1], [-0.7, -0.25, 11, 0.05], [0.7, 0.25, 11, 0.05], [2.0, 0.72, 9, 0.1]],
  pinch: [[-0.6, -0.04, 10, 0.05], [0.7, 0.05, 10, 0.05], [1.8, 0.7, 6, 0.95], [2.6, 0.9, 5, 0.95]],
};

function hand(c: Canvas, wr: Pt, ang: number, kind: HandKind, far: boolean): void {
  const d = dirOf(ang);
  const n: Pt = [-d[1], d[0]];
  const at = (s: number, t: number): Pt => [wr[0] + d[0] * s + n[0] * t, wr[1] + d[1] * s + n[1] * t];
  stroke(c, [wr, at(4, 0)], 2.6, 2.3, V2);
  const sign = far ? -1 : 1;
  for (const [side, a, len, curl] of FINGERS[kind]) {
    const k = at(4, side);
    const fa = ang + a;
    const mid = add(k, [Math.cos(fa) * len * 0.55, Math.sin(fa) * len * 0.55]);
    const fb = fa + curl * sign;
    const tip = add(mid, [Math.cos(fb) * len * 0.55, Math.sin(fb) * len * 0.55]);
    stroke(c, [k, mid], 1.05, 0.85, V2);
    stroke(c, [mid, tip], 0.85, 0.3, B1);
    // The knuckle catches the light on the near hand.
    if (!far) c.dot(mid, V3);
  }
  // The thumb, toward the body.
  const ta = ang - 0.95 * sign;
  const tb = at(1.5, -2.2 * sign);
  const tm = add(tb, [Math.cos(ta) * 3.5, Math.sin(ta) * 3.5]);
  stroke(c, [tb, tm], 1.0, 0.85, V2);
  stroke(c, [tm, add(tm, [Math.cos(ta + 0.5 * sign) * 3.5, Math.sin(ta + 0.5 * sign) * 3.5])], 0.8, 0.3, B1);
  // The talons lit from the upper right, grey underneath.
  const lit: [number, number][] = [];
  const dark: [number, number][] = [];
  const [wx, wy] = pxOf(wr);
  for (let y = wy - 23; y <= wy + 23; y++) {
    for (let x = wx - 23; x <= wx + 23; x++) {
      if (c.get(x, y) !== B1) continue;
      const out = (dx: number, dy: number): boolean => !BONE.has(c.get(x + dx, y + dy));
      if (out(1, -1) || out(0, -1) || out(1, 0)) lit.push([x, y]);
      else if (out(-1, 1) && out(0, 1)) dark.push([x, y]);
    }
  }
  for (const [x, y] of lit) c.set(x, y, far ? B1 : B2);
  for (const [x, y] of dark) c.set(x, y, B0);
}

/** A spiked pauldron: a black spade blade over the shoulder, its point flaring out and up; gilt along its top. */
function pauldron(c: Canvas, T: (q: Pt) => Pt, side: 1 | -1): void {
  const X = (dx: number): number => 64 + side * dx;
  const pts: Pt[] = ([[X(13), 55.5], [X(21), 53.5], [X(28), 49.5], [X(32.5), 45.5], [X(29.5), 54], [X(26), 61], [X(19), 63], [X(14), 60]] as Pt[]).map(T);
  poly(c, pts, side === 1 ? V2 : V1);
  // The gilt edge along its upper side, brighter on the lit (near) pauldron.
  stroke(c, [pts[0]!, pts[1]!, pts[2]!, pts[3]!], 0.75, 0.55, side === 1 ? G1 : G0);
  c.dot(pts[3]!, side === 1 ? G2 : G1);
  // A ridge down its middle; on the near one, a thin gilt filigree curling under it.
  stroke(c, [T([X(16), 58]), T([X(27), 52])], 0.5, 0.5, side === 1 ? V3 : V2);
  if (side === 1) stroke(c, [T([X(17), 60.5]), T([X(20.5), 59.4]), T([X(23.5), 57.6]), T([X(24.5), 59])], 0.4, 0.35, G0);
}

/** The ember eyes (far, near) by look, slanting down to the nose: `f` ember, `b` a lick of void-fire over a blazing eye. */
const EYE_SHAPES: Readonly<Record<Eyes, readonly [readonly string[], readonly string[]]>> = {
  steady: [['ff....', '.ffff.', '..fff.'], ['....ff', '.ffff.', '.fff..']],
  bright: [['ff.....', 'ffff...', '.fffff.', '..fff..'], ['.....ff', '...ffff', '.fffff.', '..fff..']],
  narrow: [['ff....', '.ffff.'], ['....ff', '.ffff.']],
  blaze: [['b......', 'ff.....', 'ffff...', '.fffff.', '..fff..'], ['......b', '.....ff', '...ffff', '.fffff.', '..fff..']],
  dim: [['ff.', '.ff'], ['.ff', 'ff.']],
  none: [[], []],
};
const eyeCol = (r: string): string => r.replaceAll('f', EMBER.toString(36)).replaceAll('b', F1.toString(36));

/** The head: a long dark skull mask, deep sockets, slanted ember eyes, a jagged grin of void-fire. */
function face(c: Canvas, hc: Pt, eyes: Eyes): void {
  const P = (pts: readonly Pt[]): Pt[] => pts.map((q) => add(hc, q));
  poly(c, P([[-6, -8], [6, -8], [7.2, -3], [6.6, 3], [4.2, 8], [1.2, 11], [-1.2, 11], [-4.2, 8], [-6.6, 3], [-7.2, -3]]), V1);
  // The near cheekbone and brow catch the light.
  stroke(c, P([[3.5, 2.5], [6, 0]]), 0.6, 0.6, V3);
  stroke(c, P([[1, -4.5], [5.5, -5.5]]), 0.55, 0.55, V2);
  // Sockets: angled down to the nose.
  poly(c, P([[-6, -2.6], [-1, -0.6], [-1.2, 2.2], [-5.6, 1.2]]), INK);
  poly(c, P([[1, -0.6], [6, -2.6], [5.6, 1.2], [1.2, 2.2]]), INK);
  eyePair(c, hc, eyes);
  // The grin: a jagged seam of void-fire, wider when he blazes.
  const [x, y] = pxOf(hc);
  if (eyes !== 'none' && eyes !== 'dim') {
    const wide = eyes === 'blaze' ? 1 : 0;
    for (let i = -4 - wide; i <= 4 + wide; i++) c.set(x + i, y + 8 + (Math.abs(i) % 2), i === 0 ? F1 : F0);
    if (wide) for (const i of [-3, -1, 1, 3]) c.set(x + i, y + 10, F0);
  }
}

/** The crown of spade blades on the brow, turned by `tilt` about the head's centre. */
function crown(c: Canvas, o: Pt, tilt: number): void {
  const P = (pts: readonly Pt[]): Pt[] => pts.map((q) => add(o, rot(q, tilt)));
  const blades: Pt[][] = [
    [[-8, -8.5], [-13.5, -15], [-5, -10]],
    [[5, -10], [13.5, -15], [8, -8.5]],
    [[-7, -9.5], [-9, -20], [-2.5, -9.5]],
    [[2.5, -9.5], [9, -20], [7, -9.5]],
    [[-3.3, -9.5], [0, -26], [3.3, -9.5]],
  ];
  for (const b of blades) {
    const pts = P(b);
    const [tip0, br] = [b[1]!, b[2]!];
    poly(c, pts, (x, y) => {
      const [u, v] = rot([x - o[0], y - o[1]], -tilt);
      // Each blade black, lit along its right edge (the last px and a half before it).
      const k = Math.max(0, Math.min(1, (v - tip0[1]) / (br[1] - tip0[1])));
      return u > tip0[0] + (br[0] - tip0[0]) * k - 0.9 ? G1 : V1;
    });
    // The point gilt.
    c.dot(pts[1]!, G2);
  }
  // The band: gilt, an ember set in its middle.
  const band = P([[-7.5, -10.4], [7.5, -10.4], [7.5, -8.2], [-7.5, -8.2]]);
  poly(c, band, (x, y) => {
    const [u, v] = rot([x - o[0], y - o[1]], -tilt);
    return v < -9.4 ? (u > 2 ? G2 : G1) : u < -3 ? G0 : G1;
  });
  const gem = add(o, rot([0, -9.3], tilt));
  c.dot(gem, EMBER);
  c.dot(add(gem, [0.75, 0]), EMBER);
}

/** Void-fire veins from the sigil: across the chest, up the throat, down the belly. Dim violet at rest; burning hot. */
function veins(c: Canvas, T: (q: Pt) => Pt, heat: number): void {
  const col = heat > 0.25 ? F0 : V4;
  const hot = heat > 0.7;
  const lines: Pt[][] = [
    [[62, 63], [58.5, 60.5], [55, 60], [51.5, 58.5]],
    [[66, 63], [70, 60.5], [74.5, 61], [78.5, 59]],
    [[66, 69], [68, 73.5], [67.5, 78]],
    [[64, 61], [63, 58.5]],
  ];
  for (const l of lines) {
    stroke(c, l.map(T), 0.55, 0.45, (x, y, t) => {
      if (!SKIN.has(c.at(x, y))) return 0;
      return hot && t < 0.4 ? F1 : col;
    });
  }
}

/** Torn rags hanging from the sash, swaying with the phase, their tips burning. */
function rags(c: Canvas, T: (q: Pt) => Pt, wisp: number, flare: Pt): void {
  const n = 9;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const x0 = 54 + u * 20;
    const spread = (u - 0.5) * (16 + (u < 0.5 ? flare[0] : flare[1]) * 1.8);
    const len = 25 + (hash(i * 7 + 1) % 9) - Math.abs(u - 0.5) * 8;
    const ph = (wisp * Math.PI) / 2 + i * 1.7;
    const sway = Math.sin(ph) * 1.8;
    const pts = [T([x0, 96]), T([x0 + spread * 0.35 + sway * 0.3, 96 + len * 0.42]), T([x0 + spread * 0.75 + sway, 96 + len * 0.78]), T([x0 + spread + sway * 1.5, 96 + len])];
    stroke(c, pts, 3.1, 0.6, (_x, _y, t) => (t > 0.86 ? F0 : t > 0.78 ? V4 : i % 3 === 1 ? V1 : V2));
    // Frayed: a second, shorter tongue torn off the hem beside the tip.
    const fork = T([x0 + spread * 0.75 + sway + (i % 2 ? 1.6 : -1.6), 96 + len * 0.78]);
    stroke(c, [fork, add(fork, [(i % 2 ? 1.2 : -1.2) + sway * 0.3, len * 0.16])], 1.1, 0.4, (_x, _y, t) => (t > 0.55 ? F0 : V4));
  }
  // The front fall of the sash: a longer strip down the middle, lit on its near edge.
  const sway = Math.sin((wisp * Math.PI) / 2 + 0.6) * 1.2;
  stroke(c, [T([64, 97]), T([64.5 + sway * 0.5, 112]), T([65 + sway, 128])], 3.6, 1.4, (x, _y, t) => (t > 0.9 ? F0 : x > T([65.5, 100])[0] + sway * t ? V3 : V2));
}

/** Void-fire tongues trailing below the rags: they curl and shift with the phase; a few motes drift free. */
function flames(c: Canvas, T: (q: Pt) => Pt, frame: number, lift: number, flare: Pt): void {
  const x0 = 46 - flare[0] * 0.8;
  const x1 = 82 + flare[1] * 0.8;
  const n = 7;
  for (let i = 0; i < n; i++) {
    const xr = x0 + 3 + ((i + 0.5) * (x1 - x0 - 6)) / n + ((hash(i * 7 + 3) % 5) - 2);
    const ph = (frame * Math.PI) / 2 + i * 2.3;
    const len = 6 + (hash(i * 13) % 3) + lift + Math.round(Math.sin(ph) * 1.5);
    const curl = (2.5 + Math.sin(ph + 1.3) * 2.5) * (i % 2 ? 1 : -1);
    const pts = [T([xr, 112]), T([xr - curl * 0.4, 124]), T([xr + curl * 0.3, 132 + len * 0.45]), T([xr + curl, 132 + len * 0.8]), T([xr + curl * 1.5, 132 + len])];
    stroke(c, pts, 3.0, 0.5, (_x, _y, t, k) => (t > 0.7 ? V4 : t < 0.22 && k < 0.35 ? F1 : k < 0.5 ? F0 : V4));
  }
  for (let i = 0; i < 4; i++) {
    const x = x0 + 4 + (hash(i * 31 + 7) % Math.round(x1 - x0 - 8));
    const y = 140 - ((frame + i * 2) % 4) * 2;
    const m = T([x + Math.sin(frame + i) * 2, y]);
    if (m[1] < 144) stamp(c, m, 0, 0, i % 2 ? ['a', 'b'] : ['ab']);
  }
}

/** The telegraph glint: a 5×5 four-point star. */
function glint(c: Canvas, at: Pt): void {
  const [x, y] = pxOf(at);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) c.set(x + dx, y + dy, GLINT);
}

/** Jagged void-fire cracks through the body. */
function cracks(c: Canvas, T: (q: Pt) => Pt): void {
  const lines: Pt[][] = [
    [[64, 64], [59, 72], [62, 80], [56, 88], [58, 96]],
    [[62, 80], [70, 84], [68, 92]],
    [[64, 64], [74, 68], [80, 66]],
    [[59, 72], [50, 74], [47, 80]],
    [[64, 48], [62, 40], [65, 34]],
  ];
  for (const l of lines) {
    stroke(c, l.map(T), 1.1, 0.7, (x, y, _t, k) => {
      const v = c.at(x, y);
      if (!SKIN.has(v) && v !== V4 && v !== G0 && v !== G1) return 0;
      return k < 0.5 ? F1 : F0;
    });
  }
}

/** Erases everything below a jagged line (the body coming apart), leaving burning edges. */
function breakBelow(c: Canvas, edge: (x: number) => number): void {
  c.map((x, y, v) => {
    if (!v) return 0;
    const [dx, dy] = designOf(x, y);
    const e = edge(dx);
    if (dy > e) return 0;
    if (dy > e - 1.1) return F1;
    if (dy > e - 2.2) return F0;
    return v;
  });
}

/** Card-shaped shards of him and wisps of fire, scattered below. */
function shards(c: Canvas, count: number, y0: number, y1: number, seed: number): void {
  for (let i = 0; i < count; i++) {
    const h1 = hash(i * 97 + seed * 1013);
    const x = 28 + (h1 % 72);
    const y = y0 + (hash(h1) % (y1 - y0));
    const a = (hash(h1 + 5) % 628) / 100 - 3.14;
    if (i % 3 === 2) stroke(c, [[x, y], [x + 1, y + 3], [x - 1, y + 6]], 1.5, 0.5, (_x, _y, t) => (t < 0.4 ? F1 : F0));
    else if (i % 4 === 0) card(c, x, y, a, 5, 7);
    else
      c.each(x - 5, y - 5, x + 5, y + 5, (px, py) => {
        const [u, v] = rot([px - x, py - y], -a);
        if (Math.abs(u) > 2.5 || Math.abs(v) > 3.5) return 0;
        return u > 1.4 || v < -2.4 ? V5 : v > 2.4 ? F0 : V3;
      });
  }
}

/**
 * Rim light from the upper right on the skin, the cloth and the dark metal: pale bone on the near edges, so his dark
 * shape reads against the violet void (the user, 2026-12-09: "make sure that the final boss sprite and attacks are
 * distinguishable from the background"); the upper-left edges a step up in violet.
 */
function rim(c: Canvas): void {
  c.map((x, y, v) => {
    if (!SKIN.has(v)) return v;
    const right = c.get(x + 1, y) === 0;
    const top = c.get(x, y - 1) === 0;
    if (right && top) return B2;
    if (right) return y < 100 * S + OY ? B1 : V5;
    if (top && x >= 62 * S) return V5;
    if (top) return V4;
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
