/**
 * The Void Bishop, Prelate of the Hollow Choir (VOID stream): chamber 1's warded presider. A code-painted sheet (no
 * source PNG): small palette-indexed shapes (polygons, tapered strokes, sleeves shaded across their width), one
 * `paintPose` that draws a pose from parameters, and the clips as lists of poses (`grids/void-bishop.grid.ts`).
 * Deterministic: no randomness but `hash`.
 *
 * The look: a tall, gaunt prelate in black vestments edged in gilt (a long chasuble, a gilt spade on the chest), a tall
 * black mitre with gilt edges and a gold spade, a cracked porcelain mask whose hollow slits glow violet-white, long
 * sleeves and pale bony hands. The near (right) hand holds a gold crozier whose crook is a hollow spade (it fills with
 * light for the Pillars of Judgment); the far hand swings a gold censer breathing violet smoke. The hem frays into dark
 * smoke (he levitates). Faces right; light from the upper right. 96×112 frames, the anchor at the bottom centre (48, 112).
 */
import { UNIVERSAL, VOID } from '../../../src/content/palettes.ts';
import { Canvas, linePoints } from '../../core/animkit.ts';

const V = VOID.ramps;
/** Index 0 transparent; 1–5 the void ramp (1 the ink), 6–8 gold, 9–11 void-fire, 12–14 bone, 15 the glint. */
export const BISHOP_PALETTE: readonly string[] = [
  '#000000', ...V['void']!.slice(0, 5), ...V['goldEdge']!, ...V['voidFire']!, ...V['bone']!, UNIVERSAL.ramps['glint']![0]!,
];

export const W = 96;
export const H = 112;

const INK = 1;
const V1 = 2;
const V2 = 3;
const V3 = 4;
const V4 = 5;
const G0 = 6;
const G1 = 7;
const G2 = 8;
const F0 = 9;
const F1 = 10;
const F2 = 11;
const B0 = 12;
const B1 = 13;
const B2 = 14;
const GLINT = 15;

/** The cloth: what the rim light catches. */
const CLOTH = new Set([V1, V2]);

type Pt = readonly [number, number];
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
const mul = (a: Pt, k: number): Pt => [a[0] * k, a[1] * k];
const dir = (a: number): Pt => [Math.cos(a), Math.sin(a)];
const rnd = (p: Pt): Pt => [Math.round(p[0]), Math.round(p[1])];
const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

/** A deterministic integer hash (the only "randomness" here). */
function hash(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

// ── Drawing helpers on the kit's canvas ────────────────────────────────────────────────────────────────────────

/** Calls `f` on every pixel centre in the box; a non-zero result is painted. */
function each(c: Canvas, x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number) => number): void {
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++)
    for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.ceil(x1)); x++) {
      const v = f(x + 0.5, y + 0.5);
      if (v > 0) c.px[y * W + x] = v;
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

type Fill = number | ((x: number, y: number) => number);

function poly(c: Canvas, pts: readonly Pt[], fill: Fill): void {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  each(c, Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1, (x, y) =>
    inPoly(pts, x, y) ? (typeof fill === 'number' ? fill : fill(x, y)) : 0,
  );
}

/** Distance from (x, y) to segment ab, the parameter t of the nearest point, and the side (cross product). */
function seg(x: number, y: number, a: Pt, b: Pt): [number, number, number] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy || 1;
  const t = clamp01(((x - a[0]) * dx + (y - a[1]) * dy) / l2);
  return [Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy), t, dx * (y - a[1]) - dy * (x - a[0])];
}

/** A tapered stroke along a polyline (radius r0 → r1); `fill` gets (x, y, t along, d / r, side ±1). */
function stroke(c: Canvas, pts: readonly Pt[], r0: number, r1: number, fill: number | ((x: number, y: number, t: number, k: number, s: number) => number)): void {
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i]![0], p[1] - pts[i]![1]));
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  const r = Math.max(r0, r1);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  each(c, Math.min(...xs) - r - 1, Math.min(...ys) - r - 1, Math.max(...xs) + r + 1, Math.max(...ys) + r + 1, (x, y) => {
    let acc = 0;
    let best = Infinity;
    let bestT = 0;
    let bestR = r0;
    let side = 1;
    for (let i = 0; i < lens.length; i++) {
      const [d, t, cr] = seg(x, y, pts[i]!, pts[i + 1]!);
      const tt = (acc + t * lens[i]!) / total;
      const rr = r0 + (r1 - r0) * tt;
      if (d - rr < best - bestR) {
        best = d;
        bestT = tt;
        bestR = rr;
        side = cr >= 0 ? 1 : -1;
      }
      acc += lens[i]!;
    }
    if (best > bestR) return 0;
    return typeof fill === 'number' ? fill : fill(x, y, bestT, best / bestR, side);
  });
}

/** Pastes a small bitmap: one string per row, '.' skipped, other chars base-36 palette indices. */
function stamp(c: Canvas, x: number, y: number, rows: readonly string[]): void {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] !== '.') c.set(Math.round(x) + i, Math.round(y) + j, parseInt(row[i]!, 36));
  });
}

/** A 1-px line coloured along its length. */
function line(c: Canvas, a: Pt, b: Pt, col: (i: number, n: number) => number): void {
  const pts = linePoints(Math.round(a[0]), Math.round(a[1]), Math.round(b[0]), Math.round(b[1]));
  pts.forEach(([x, y], i) => {
    const v = col(i, pts.length);
    if (v > 0) c.set(x, y, v);
  });
}

// ── Small bitmaps ──────────────────────────────────────────────────────────────────────────────────────────────

/** The gilt spade on the chest (7×8). */
const SPADE_CHEST = ['...8...', '..778..', '.77778.', '6777778', '6777777', '.6.7.6.', '...7...', '..666..'];
/** The mitre's gold spade (5×6). */
const SPADE_MITRE = ['..8..', '.778.', '67778', '67777', '..7..', '.666.'];
/** The censer (7×7); `x` its glowing vents. */
const CENSER = ['...8...', '..676..', '.67778.', '6x7x7x7', '6777778', '.67777.', '..666..'];
/** Small black cards edged in gold, fluttering (four turns). */
const CARDS: readonly (readonly string[])[] = [
  ['67777', '71117', '71817', '78887', '71817', '71117', '66667'],
  ['6777', '7117', '7887', '7187', '7117', '6667'],
  ['67', '78', '78', '78', '66'],
  ['6777', '7117', '7887', '7817', '7117', '6667'],
];

// ── The pose ───────────────────────────────────────────────────────────────────────────────────────────────────

/** An arm on the two-joint rig: the upper arm's angle (radians; 0 = right, π/2 = down) and the elbow's bend. */
export interface Arm {
  readonly sa: number;
  readonly ea: number;
}

export interface Pose {
  /** Whole-figure vertical offset (px; negative = up). */
  readonly bob: number;
  /** Shear of the figure about the hem: px at the head's height (+ = forward). */
  readonly lean: number;
  /** The fallen bow (0–1): head and shoulders drop forward, the robe bunches over folded knees. */
  readonly hunch?: number;
  /** Extra head offset (px). */
  readonly head?: Pt;
  readonly near: Arm;
  readonly far: Arm;
  /** The crozier's tilt from upright (radians; + = the crook forward). */
  readonly staff: number;
  /** The censer's pendulum angle (radians; + = toward the front). */
  readonly swing: number;
  /** The smoke, hem and lappet phase (the idle runs 0–12). */
  readonly phase: number;
  /** The eyes: 0 dark, ~0.3 dim, 1 steady, ≥ 1.6 flaring. */
  readonly eyes: number;
  /** The vestments lift (0–1): the hem flares, the lappets rise. */
  readonly lift?: number;
  /** Light gathered in the crook (0–1). */
  readonly light?: number;
  /** The telegraph glint on the crook. */
  readonly glint?: boolean;
  /** The smite's flare at the crook (0–1). */
  readonly flare?: number;
  /** How much censer smoke (0–1; low = guttering). */
  readonly censer?: number;
  /** The ward broken: a shard missing from the mask. */
  readonly shard?: boolean;
  /** The fallen bow (0–1): the mitre tips forward. */
  readonly bow?: number;
  /** The smite's swoosh: the staff angle the crook swept from this frame. */
  readonly smear?: number;
  /** Death: the mask split apart (px); the body unravelled from the hem up (0–1); the cards' flight (0–1). */
  readonly split?: number;
  readonly unravel?: number;
  readonly cards?: number;
}

/** The hem's base line, the head's centre and the arms' lengths. */
const HEM = 101;
const HEAD: Pt = [47, 36];
const SH_N: Pt = [57.5, 48];
const SH_F: Pt = [38.5, 48];
const UPPER = 12;
const FORE = 12;
/** The crozier: hand → finial base, hand → butt, the finial's height. */
const GRIP_UP = 17;
const GRIP_DOWN = 33;
const FINIAL = 12.5;

/** Where a pose's hands are (the grid file aims poses by them). */
export function armJoints(sh: Pt, a: Arm): { el: Pt; wr: Pt; fa: number } {
  const el = add(sh, mul(dir(a.sa), UPPER));
  const fa = a.sa + a.ea;
  return { el, wr: add(el, mul(dir(fa), FORE)), fa };
}

/** The body transform of a pose (bob, lean, the fallen bow). */
function bodyT(p: Pose): (q: Pt) => Pt {
  const hunch = p.hunch ?? 0;
  return (q) => {
    const kh = clamp01((HEM - q[1]) / (HEM - HEAD[1]));
    const kw = clamp01((76 - q[1]) / (76 - HEAD[1]));
    return [q[0] + p.lean * kh + hunch * 5 * kw, q[1] + p.bob + hunch * 3 * kw];
  };
}

/** The crook's geometry for a pose: the staff's up direction, the finial base, its centre and its tip. */
export function crook(p: Pose): { up: Pt; base: Pt; centre: Pt; tip: Pt; hand: Pt } {
  const T = bodyT(p);
  const hand = armJoints(T(SH_N), p.near).wr;
  const up: Pt = [Math.sin(p.staff), -Math.cos(p.staff)];
  const base = add(hand, mul(up, GRIP_UP));
  return { up, base, centre: add(base, mul(up, 5.6)), tip: add(base, mul(up, FINIAL)), hand };
}

/** Paints one pose. */
export function paintPose(p: Pose): Canvas {
  const T = bodyT(p);
  const lift = p.lift ?? 0;
  const hunch = p.hunch ?? 0;
  const ph = (p.phase * 2 * Math.PI) / 12;

  const body = new Canvas(W, H);
  const back = new Canvas(W, H);
  const front = new Canvas(W, H);

  // ── The far arm, its censer and its smoke (behind the body) ──
  const far = armJoints(T(SH_F), p.far);
  const censerAt = add(far.wr, mul([Math.sin(p.swing), Math.cos(p.swing)], 15));
  const smoke = p.censer ?? 1;
  sleeve(body, T(SH_F), p.far, true);
  hand(body, far.wr, true);
  line(body, add(far.wr, [0, 1]), censerAt, (i) => (i % 2 ? G1 : G0));
  const vents = smoke > 0.6 ? F1 : smoke > 0.25 ? (Math.floor(p.phase) % 3 === 0 ? F0 : F1) : Math.floor(p.phase) % 2 ? F0 : INK;
  stamp(body, censerAt[0] - 3, censerAt[1], CENSER.map((r) => r.replaceAll('x', vents.toString(36))));
  censerSmoke(back, add(censerAt, [0, 3]), p.phase, smoke, p.swing);

  // ── The lappet behind the head ──
  const hc = add(rnd(T(HEAD)), p.head ?? [0, 0]);
  lappet(body, hc, ph, lift);

  // ── The chasuble (its own layer, inked where it overlaps the far arm) ──
  const robeL = new Canvas(W, H);
  robe(robeL, back, p, T, ph, lift, hunch);
  overInked(body, robeL);

  // ── The head: the hood, the mask, the mitre (on their own layer, so death can split them) ──
  const head = new Canvas(W, H);
  hood(head, hc);
  mask(head, hc, p);
  mitre(head, hc);
  if (p.bow) {
    // Bowed: the mitre tips forward (sheared above the brow).
    const src = head.px.slice();
    head.px.fill(0);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = src[y * W + x]!;
        if (v) head.set(x + Math.max(0, Math.round(p.bow * (hc[1] - 5 - y) * 0.2)), y, v);
      }
  }

  // ── The crozier, the near sleeve and the gripping hand ──
  const k = crook(p);
  crozier(body, k, p.light ?? 0);
  const armL = new Canvas(W, H);
  sleeve(armL, T(SH_N), p.near, false);
  hand(armL, k.hand, false);
  overInked(body, armL);

  // Head over the body (split for death).
  const split = p.split ?? 0;
  if (split > 0) {
    const cx = hc[0] - 0.5;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = head.px[y * W + x]!;
        if (!v) continue;
        const crackX = cx + Math.sin(y * 1.3) * 1.2;
        const left = x < crackX;
        const nx = Math.round(x + (left ? -split : split * 0.8));
        const ny = Math.round(y + (left ? split * 0.6 : split * 0.35));
        body.set(nx, ny, v);
      }
    // The violet-white light between the halves.
    if (split < 4) for (let y = hc[1] - 7; y <= hc[1] + 7; y++) body.set(Math.round(cx + Math.sin(y * 1.3) * 1.2), y + Math.round(split * 0.5), split < 1.5 ? F2 : F1);
  } else body.over(head);

  // ── Death: the body unravels from the hem up ──
  const unravel = p.unravel ?? 0;
  if (unravel > 0) unravelBody(body, back, front, p, unravel);

  rim(body);
  outline(body);

  // Compose: the hem smoke behind, the censer smoke and sparks in front.
  const out = new Canvas(W, H);
  out.over(back).over(body).over(front);

  if (p.light && p.light > 0) motes(out, k.centre, p.light, p.phase);
  if (p.glint) plus(out, rnd(k.centre), GLINT);
  if (p.smear !== undefined) swoosh(out, k.hand, p.smear, p.staff);
  if (p.flare && p.flare > 0) flareAt(out, k.centre, p.flare);
  if (p.cards !== undefined) cards(out, T([48, 66]), p.cards, unravel);
  return out;
}

// ── Parts ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** A sleeve on the rig: wide, shaded across its width, a gilt cuff; raised, it falls back and bares a bony wrist. */
function sleeve(c: Canvas, sh: Pt, a: Arm, far: boolean): void {
  const { el, wr, fa } = armJoints(sh, a);
  const fd = dir(fa);
  const raised = fd[1] < -0.45;
  const cuffT = raised ? 0.42 : 0.72;
  const cuff = add(el, mul(fd, FORE * cuffT));
  const lit = far ? V1 : V2;
  const dark = far ? INK : V1;
  // The bare forearm (behind the sleeve's cuff), then the hanging drape, then the sleeve itself.
  if (raised) stroke(c, [cuff, wr], 1.3, 1.0, (_x, _y, _t, _k, s) => (s > 0 === fd[0] > 0 ? B1 : B0));
  const hang = raised ? 0 : Math.max(0, Math.cos(fa) * 0.6 + 0.4) * 5.5;
  if (hang > 0.5) poly(c, [add(el, [0, 1]), add(cuff, [0, -1]), add(cuff, [-1.5, hang + 2]), add(el, [-1.5, hang * 0.5 + 2])], dark);
  // Raised, the wide sleeve falls back and hangs from under the upper arm.
  const ud = dir(a.sa);
  if (raised && ud[1] < 0.5) {
    const sag = 4 + 3 * (1 - Math.abs(ud[1]));
    poly(c, [add(sh, [0, 1]), add(el, [0, 0]), add(el, [far ? 1 : -1, sag + 2]), add(sh, [far ? 2 : -2, sag * 0.6 + 2])], dark);
  }
  stroke(c, [sh, el, cuff], 3.4, 4.6, (x, y, t) => {
    // Lit on the side facing up and to the right.
    const [, , cr] = t < 0.55 ? seg(x, y, sh, el) : seg(x, y, el, cuff);
    const dx = t < 0.55 ? el[0] - sh[0] : cuff[0] - el[0];
    const litSide = dx >= 0 ? cr < 0 : cr > 0;
    return litSide ? lit : dark;
  });
  // The gilt cuff: a band across the sleeve's mouth, the mouth's dark inside.
  const perp: Pt = [-fd[1], fd[0]];
  const band = add(cuff, mul(fd, -1.2));
  stroke(c, [add(band, mul(perp, 4.4)), add(band, mul(perp, -4.4))], 0.75, 0.75, far ? G0 : G1);
  stroke(c, [add(cuff, mul(perp, 3.2)), add(cuff, mul(perp, -3.2))], 0.7, 0.7, INK);
}

/** A pale, bony hand: a gripping fist (near) or fingers pinching a chain (far). */
function hand(c: Canvas, at: Pt, far: boolean): void {
  const [x, y] = rnd(at);
  if (far) stamp(c, x - 1, y - 1, ['cd.', 'cdd', 'c.d']);
  else stamp(c, x - 2, y - 2, ['.dd.', 'cdee', 'cd1e', 'cdde', '.cc.']);
}

/** The crozier: a gold staff, a knop, and a hollow spade for a crook (filling with light as it gathers). */
function crozier(c: Canvas, k: ReturnType<typeof crook>, light: number): void {
  const { up, base } = k;
  const right: Pt = [-up[1], up[0]];
  const butt = add(k.hand, mul(up, -GRIP_DOWN));
  stroke(c, [butt, base], 0.95, 1.05, (_x, _y, _t, _k, s) => (s * (up[1] < 0 ? 1 : -1) > 0 ? G0 : G1));
  // The knop under the finial and the butt's ferrule.
  stroke(c, [add(base, mul(up, -2.6)), add(base, mul(up, -1.4))], 1.6, 1.6, (x, y) => ((x - base[0]) * right[0] + (y - base[1]) * right[1] > 0 ? G2 : G1));
  stroke(c, [butt, add(butt, mul(up, 1.5))], 1.4, 1.4, G0);
  // The spade finial in staff-local coordinates (u right, v up): two lobes, a pointed top, the stem.
  const inside = (u: number, v: number): boolean =>
    Math.hypot(u - 2.7, v - 4.3) < 3.1 || Math.hypot(u + 2.7, v - 4.3) < 3.1 || inPoly([[-5.6, 5.0], [5.6, 5.0], [0, FINIAL]], u, v) || (Math.abs(u) < 1.1 && v > -0.5 && v < 2.5);
  const fillLight = light > 0.85 ? F2 : light > 0.55 ? F1 : light > 0.2 ? F0 : INK;
  each(c, base[0] - 15, base[1] - 15, base[0] + 15, base[1] + 15, (x, y) => {
    const dx = x - base[0];
    const dy = y - base[1];
    const u = dx * right[0] + dy * right[1];
    const v = dx * up[0] + dy * up[1];
    if (!inside(u, v)) return 0;
    // The gilt rim of the spade (a neighbour 1.2 px away is outside), lit on the near side and the point.
    const edge = [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(([a, b]) => !inside(u + a!, v + b!));
    if (edge) return v > 8.5 ? G2 : u > 0.6 ? G1 : G0;
    if (Math.abs(u) < 1.1 && v < 2.2) return G1;
    // The hollow, its brightest core where the light gathers.
    if (light > 0.85 && Math.hypot(u, v - 5.6) < 1.6) return GLINT;
    return fillLight;
  });
  // A small volute curling off the back of the finial, as a crozier's hook does.
  const P = (u: number, v: number): Pt => add(base, add(mul(right, u), mul(up, v)));
  stroke(c, [P(5.2, 2.4), P(6.9, 1.2), P(7.1, -0.7), P(5.9, -1.7), P(4.8, -1.0)], 0.8, 0.6, G1);
}

/** The lappet: a black ribbon falling from the mitre behind the head, gilt-fringed, swaying. */
function lappet(c: Canvas, hc: Pt, ph: number, lift: number): void {
  const sway = Math.sin(ph - 0.6) * 1.2 - lift * 3;
  const pts: Pt[] = [add(hc, [-4, -4]), add(hc, [-7 + sway * 0.3, 2 - lift * 2]), add(hc, [-9 + sway * 0.8, 9 - lift * 3]), add(hc, [-10 + sway, 15 - lift * 4])];
  stroke(c, pts, 1.8, 1.5, (_x, _y, t) => (t > 0.88 ? G0 : V1));
}

/** The hood framing the mask: a dark cowl under the mitre, its shoulder folds. */
function hood(c: Canvas, hc: Pt): void {
  poly(c, [add(hc, [-7, -4]), add(hc, [-2, -7]), add(hc, [5, -6]), add(hc, [7.5, -1]), add(hc, [7, 6]), add(hc, [9, 11]), add(hc, [-9, 11]), add(hc, [-8.5, 4])], (x) => (x > hc[0] + 4 ? V2 : x < hc[0] - 4 ? INK : V1));
  // The stiff collar's gilt rim at the throat.
  stroke(c, [add(hc, [-7.5, 10.5]), add(hc, [-1, 8.6]), add(hc, [8.5, 10.4])], 0.6, 0.6, G0);
}

/**
 * The porcelain mask (11×15, centred on the head; its brow under the mitre's band), hand-pixelled: `c d e` bone dark to
 * light, `1` the ink of the hollow sockets, `m` the far eye, `n` the near eye, `k` its hottest core.
 */
const MASK = [
  '...cddde...',
  '..cdddeee..',
  '.cdddeeeee.',
  '.cddeeeeeee',
  'cdddeeeeeee',
  'cd11de1111e',
  'cdmm1d1kkn1',
  'cd1m1de1n1e',
  'cdd1ddeeeee',
  '.cdddddeee.',
  '.ccdddddee.',
  '..cdddddd..',
  '..ccdddd...',
  '...ccdd....',
  '....cc.....',
];

/** The porcelain mask: its sockets glowing by how bright the eyes burn; the cracks; fallen, a shard gone. */
function mask(c: Canvas, hc: Pt, p: Pose): void {
  const e = p.eyes;
  const near = e <= 0.05 ? INK : e < 0.45 ? F0 : e < 0.9 ? F1 : e < 1.55 ? F1 : F2;
  const core = e <= 0.05 ? INK : e < 0.45 ? F0 : e < 0.9 ? F1 : F2;
  const far = e < 0.45 ? INK : e < 0.9 ? F0 : e < 1.55 ? F1 : F2;
  const key: Record<string, number> = { c: B0, d: B1, e: B2, '1': INK, m: far, n: near, k: core };
  MASK.forEach((row, j) => [...row].forEach((ch, i) => ch !== '.' && c.set(hc[0] - 5 + i, hc[1] - 7 + j, key[ch]!)));
  // The cracks: one down the far cheek from the eye, one up the brow.
  for (const [dx, dy] of [[-2, 1], [-2, 2], [-1, 3], [-1, 4], [0, 5], [-3, -3], [-2, -4]] as const) c.set(hc[0] + dx, hc[1] + dy, dy > 3 ? B0 : INK);
  if (p.shard) {
    // A shard gone from the near brow: the void behind it, a faint violet light in it; a fresh crack below.
    for (const [dx, dy] of [[3, -4], [4, -4], [5, -4], [4, -3], [5, -3], [5, -2]] as const) c.set(hc[0] + dx, hc[1] + dy, INK);
    c.set(hc[0] + 4, hc[1] - 4, F0);
    for (const [dx, dy] of [[1, 1], [2, 2], [2, 3], [3, 4]] as const) c.set(hc[0] + dx, hc[1] + dy, INK);
  }
  // Flaring: the light spills out of the near socket.
  if (e >= 1.55) for (const [dx, dy] of [[5, -2], [5, 0], [3, 1]] as const) c.set(hc[0] + dx, hc[1] + dy, F1);
}

/** The mitre: tall and black, gilt edges, a gold band at the brim and a gold spade. */
function mitre(c: Canvas, hc: Pt): void {
  const P = (pts: readonly Pt[]): Pt[] => pts.map((q) => add(hc, q));
  const shape = P([[-6, -5], [-6.6, -11], [-5.6, -17], [-3, -21.5], [0, -25], [3, -21.5], [5.6, -17], [6.6, -11], [6.2, -5]]);
  poly(c, shape, (x) => (x > hc[0] + 2 ? V2 : x < hc[0] - 3 ? INK : V1));
  // The gilt edges: the near edge lit.
  stroke(c, P([[-6, -6], [-6.6, -11], [-5.6, -17], [-3, -21.5], [-0.2, -24.6]]), 0.62, 0.55, G0);
  stroke(c, P([[0.3, -24.4], [3, -21.5], [5.6, -17], [6.6, -11], [6.1, -6]]), 0.62, 0.55, G1);
  // The band at the brim, the line up the front, the spade.
  poly(c, P([[-6.3, -7.4], [6.5, -7.4], [6.3, -4.9], [-6.1, -4.9]]), (x) => (x > hc[0] + 3 ? G2 : x > hc[0] - 3 ? G1 : G0));
  line(c, add(hc, [0, -8]), add(hc, [0, -11]), () => G0);
  stamp(c, hc[0] - 2, hc[1] - 17, SPADE_MITRE);
}

/** The chasuble: a long black vestment flaring to a gilt hem, the chest's spade, the folds; the hem frays into smoke. */
function robe(c: Canvas, back: Canvas, p: Pose, T: (q: Pt) => Pt, ph: number, lift: number, hunch: number): void {
  // Kneeling (the fallen bow): the hem rises and bunches over knees pushed forward.
  const kneel = hunch;
  const hemY = (x: number): number => HEM - kneel * 6 + Math.sin(x * 0.55 - ph) * (0.9 + lift * 0.6) - lift * 2 * Math.abs(x - 48) / 19;
  const knee = (y: number): number => kneel * 4.5 * Math.max(0, 1 - Math.abs(y - 88) / 12);
  const sides = (q: Pt, k: number): Pt => [q[0] + k * lift * 4 * clamp01((q[1] - 70) / 30), q[1]];
  const R = (pts: readonly Pt[]): Pt[] => pts.map((q) => T([q[0] + knee(q[1]), q[1]]));
  const right = R(([[53, 43], [57, 45.5], [60.5, 48], [62, 53], [62.8, 62], [63.6, 74], [64.6, 86], [66, 96]] as Pt[]).map((q) => sides(q, 1)));
  const left = R(([[30.5, 96], [31.8, 86], [32.8, 74], [33.6, 62], [34.4, 53], [36, 48], [39.5, 45.5], [43, 43]] as Pt[]).map((q) => sides(q, -1)));
  const xr = 67 + lift * 4 + knee(HEM - 5);
  const xl = 29 - lift * 4 + kneel * 2;
  const hem: Pt[] = [];
  for (let i = 0; i <= 14; i++) {
    const x = xr - (i * (xr - xl)) / 14;
    hem.push(T([x, hemY(x)]));
  }
  const outlinePts = [...right, ...hem, ...left];
  const front = (y: number): number => T([50 + knee(y), y])[0];
  poly(c, outlinePts, (x, y) => {
    const f = front(y);
    if (x > f + 6) return V2;
    if (x < f - 12) return INK;
    return V1;
  });
  // The folds: from under the arms and the chest down to the hem, swaying a little at the bottom.
  const sway = (k: number): number => Math.sin(ph + k) * 0.8;
  for (const [a, b, k] of [[[41, 58], [36.5, 99], 0.4], [[45, 66], [42.5, 99], 1.6], [[56, 64], [59 + kneel * 3, 99], 2.6], [[60, 74], [63.5 + kneel * 4, 99], 3.4]] as const)
    stroke(c, [T([a[0], a[1]]), T([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), T([b[0] + sway(k), b[1] - kneel * 6])], 0.5, 0.55, (x, y) => (c.get(Math.floor(x), Math.floor(y)) === V2 ? V1 : INK));
  // The gilt hem: two rows along the bottom edge.
  each(c, xl - 6, HEM - 14, xr + 6, HEM + 8 + p.bob, (x, y) => {
    const v = c.get(Math.floor(x), Math.floor(y));
    if (!v) return 0;
    const below = c.get(Math.floor(x), Math.floor(y) + 1);
    const below2 = c.get(Math.floor(x), Math.floor(y) + 2);
    if (below === 0 && y > HEM - 14 + p.bob) return x > front(y) + 4 ? G1 : G0;
    if (below2 === 0 && below !== 0 && y > HEM - 14 + p.bob) return x > front(y) + 4 ? G2 : G1;
    return 0;
  });
  // The pall: a gilt Y from the shoulders to the chest's spade, then an embroidered band (two lines, gold pips) to the hem.
  const onCloth = (col: number) => (x: number, y: number): number => (CLOTH.has(c.get(Math.floor(x), Math.floor(y))) || c.get(Math.floor(x), Math.floor(y)) === INK ? col : 0);
  stroke(c, [T([41, 47.6]), T([47.6, 53.6])], 0.5, 0.5, onCloth(G0));
  stroke(c, [T([57, 47]), T([52.4, 53.2])], 0.5, 0.5, onCloth(G1));
  const bandEnd = HEM - 3 - kneel * 6;
  for (const dx of [-1.6, 1.6]) stroke(c, [T([50 + dx, 61]), T([50 + dx + knee(84), 84]), T([50 + dx + knee(bandEnd), bandEnd])], 0.5, 0.5, onCloth(dx < 0 ? G0 : G1));
  for (let y = 65; y < bandEnd - 1; y += 6) {
    const q = rnd(T([50 + knee(y), y]));
    c.set(q[0], q[1], G1);
  }
  // The chest's spade, ringed in ink so the pall's lines stop short of it.
  const s = rnd(T([50, 53]));
  SPADE_CHEST.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '.') return;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (SPADE_CHEST[j + dy]?.[i + dx] === undefined || SPADE_CHEST[j + dy]![i + dx] === '.') c.set(s[0] - 3 + i + dx, s[1] + j + dy, INK);
  }));
  stamp(c, s[0] - 3, s[1], SPADE_CHEST);
  // The fray: dark tongues of cloth turning to smoke below the hem (behind the body).
  hemSmoke(back, T, xl, xr, hemY, p.phase, lift);
}

/** Dark smoke trailing from the hem down to the bottom row, curling with the phase; a few violet motes. */
function hemSmoke(c: Canvas, T: (q: Pt) => Pt, xl: number, xr: number, hemY: (x: number) => number, phase: number, lift: number): void {
  const n = 8;
  const ph = (phase * 2 * Math.PI) / 12;
  for (let i = 0; i < n; i++) {
    const x = xl + 3 + ((i + 0.5) * (xr - xl - 6)) / n + ((hash(i * 7 + 3) % 3) - 1);
    const y0 = T([x, hemY(x)])[1] - 1;
    const curl = Math.sin(ph * 1 + i * 2.1) * 2.2 * (i % 2 ? 1 : -1);
    const len = 7 + (hash(i * 13) % 3) + Math.round(Math.sin(ph + i * 1.3)) + lift * 2;
    const bx = T([x, hemY(x)])[0];
    const pts: Pt[] = [[bx, y0], [bx + curl * 0.4, y0 + len * 0.4], [bx + curl, y0 + len * 0.75], [bx + curl * 1.6, Math.min(H - 0.5, y0 + len)]];
    stroke(c, pts, 2.6, 0.5, (_x, _y, t, k) => (t < 0.45 && k < 0.6 ? INK : t > 0.8 ? (i % 3 === 0 ? F0 : V1) : V1));
  }
  for (let i = 0; i < 3; i++) {
    const x = Math.round(xl + 4 + (hash(i * 31 + 5) % Math.round(xr - xl - 8)) + Math.sin(phase * 0.5 + i) * 2);
    const y = H - 1 - ((Math.floor(phase) + i * 4) % 12) * 0.5;
    c.set(x, Math.round(y), i === 1 ? V4 : F0);
  }
}

/** Violet smoke breathing from the censer: two wisps curling up, trailing away from the swing; thin when guttering. */
function censerSmoke(c: Canvas, at: Pt, phase: number, amount: number, swing: number): void {
  if (amount <= 0.05) return;
  const ph = (phase * 2 * Math.PI) / 12;
  const n = amount > 0.5 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const h = (10 + i * 5) * Math.min(1, amount + 0.3);
    const lag = -swing * 6;
    const s = Math.sin(ph + i * 2.4);
    const pts: Pt[] = [
      [at[0] - 2 + i * 3, at[1]],
      [at[0] - 3 + i * 2 + lag * 0.4 + s * 1.2, at[1] - h * 0.35],
      [at[0] - 5 + lag * 0.8 - s * 1.5, at[1] - h * 0.7],
      [at[0] - 7 + lag + s * 2 + (i ? -2 : 1), at[1] - h],
    ];
    stroke(c, pts, 1.3 * Math.max(0.6, amount), 0.5, (_x, _y, t, k) => (t < 0.3 && k < 0.5 && amount > 0.5 ? F1 : t > 0.7 ? V4 : F0));
  }
}

/** Death: everything below a jagged line climbing from the hem is gone; its edge burns violet; smoke rises off it. */
function unravelBody(c: Canvas, back: Canvas, front: Canvas, p: Pose, u: number): void {
  const top = -2;
  const bottom = 110;
  const edge = (x: number): number => bottom - u * (bottom - top) + Math.sin(x * 0.7 + u * 6) * 3 + (hash(x * 3 + Math.round(u * 10)) % 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const v = c.px[i]!;
      if (!v) continue;
      const e = edge(x);
      c.px[i] = y > e ? 0 : y > e - 1.5 ? F1 : y > e - 3 ? F0 : v;
    }
  back.px.fill(0);
  // Wisps of smoke rising off the edge.
  for (let i = 0; i < 7; i++) {
    const x = 26 + (hash(i * 53 + 11) % 46);
    const e = Math.min(H - 2, edge(x));
    const len = 6 + (hash(i * 7) % 6) + u * 6;
    const s = Math.sin(u * 9 + i) * 2;
    if (e < 6) continue;
    stroke(front, [[x, e + 2], [x + s, Math.max(2, e - len * 0.5)], [x - s, Math.max(2, e - len)]], 1.8, 0.5, (_x, _y, t) => (t < 0.35 ? F0 : t < 0.7 ? V1 : INK));
  }
  void p;
}

/** Light gathering into the crook: motes spiralling in. */
function motes(c: Canvas, at: Pt, light: number, phase: number): void {
  const r = 12 - light * 9;
  for (let i = 0; i < 5; i++) {
    const a = phase * 0.9 + (i * 2 * Math.PI) / 5;
    const x = Math.round(at[0] + Math.cos(a) * r);
    const y = Math.round(at[1] + Math.sin(a) * r * 0.8);
    if (c.get(x, y) === 0 || c.get(x, y) === INK) c.set(x, y, i % 2 ? F2 : F1);
  }
}

function plus(c: Canvas, at: Pt, col: number): void {
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) c.set(at[0] + dx, at[1] + dy, col);
}

/** The smite's swoosh: a crescent of void-fire behind the crook's arc, from the angle it swept from to where it is. */
function swoosh(c: Canvas, hand: Pt, from: number, to: number): void {
  const r = GRIP_UP + 3;
  const span = to - from;
  each(c, hand[0] - 36, hand[1] - 36, hand[0] + 36, hand[1] + 36, (x, y) => {
    const dx = x - hand[0];
    const dy = y - hand[1];
    const a = Math.atan2(dx, -dy);
    const u = (a - from) / span;
    if (u < 0.08 || u > 0.92 || c.get(Math.floor(x), Math.floor(y)) !== 0) return 0;
    const d = Math.hypot(dx, dy);
    const th = 1 + u * 6;
    if (d < r + 6 - th || d > r + 7) return 0;
    return u > 0.7 && d > r + 4 ? F2 : u > 0.4 ? F1 : F0;
  });
}

/** The smite's flare: a burst of rays from the crook. */
function flareAt(c: Canvas, at: Pt, k: number): void {
  const [x, y] = rnd(at);
  const L = Math.round(2 + k * 5);
  const D = Math.round(1 + k * 3);
  for (const [dx, dy, n] of [[1, 0, L], [-1, 0, L], [0, 1, L], [0, -1, L], [1, 1, D], [-1, 1, D], [1, -1, D], [-1, -1, D]] as const)
    for (let i = 1; i <= n; i++) c.set(x + dx * i, y + dy * i, i <= n * 0.4 ? F2 : F1);
  plus(c, [x, y], GLINT);
  if (k > 0.6) for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) c.set(x + dx, y + dy, F2);
}

/** Death: small black cards edged in gold bursting from the body and drifting up, fluttering. */
function cards(c: Canvas, from: Pt, t: number, u: number): void {
  if (t <= 0) return;
  const n = 7;
  for (let i = 0; i < n; i++) {
    const h1 = hash(i * 97 + 13);
    const a = -Math.PI / 2 + ((h1 % 1000) / 1000 - 0.5) * 3.4;
    const sp = 22 + (hash(h1) % 18);
    const tt = Math.min(1, t * (0.7 + (i % 3) * 0.2));
    const r = sp * (1 - (1 - tt) * (1 - tt));
    const x = from[0] + Math.cos(a) * r;
    const y = from[1] + Math.sin(a) * r * 0.9 - tt * 10 + (i % 2 ? 6 : -4) * tt;
    // The last frame keeps a few cards only.
    if (u >= 1 && i % 3 !== 0) continue;
    const b = CARDS[(i + Math.round(t * 8)) % CARDS.length]!;
    stamp(c, Math.max(1, Math.min(W - 6, x - 2)), Math.max(1, Math.min(H - 8, y - 3)), b);
  }
}

/** Lays `top` over `c` and inks the cloth of `c` bordering it: an internal contour, so overlapping shapes separate. */
function overInked(c: Canvas, top: Canvas): void {
  const src = c.px.slice();
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (top.px[i]) c.px[i] = top.px[i]!;
      else if (CLOTH.has(src[i]!) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => top.get(x + dx!, y + dy!) !== 0)) c.px[i] = INK;
    }
}

/** Rim light from the upper right on the cloth: the near and top edges a step up in violet. */
function rim(c: Canvas): void {
  const src = c.px.slice();
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= W || y >= H ? 0 : src[y * W + x]!);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = at(x, y);
      if (!CLOTH.has(v)) continue;
      if (at(x + 1, y) === 0 || (at(x, y - 1) === 0 && at(x + 1, y - 1) === 0)) c.px[y * W + x] = v === V2 ? V3 : V2;
    }
}

/** A 1-px outline in the ink around the figure (not around the glows). */
function outline(c: Canvas): void {
  const src = c.px.slice();
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= W || y >= H ? 0 : src[y * W + x]!);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (at(x, y)) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const n = at(x + dx, y + dy);
        if (n && n !== F0 && n !== F1 && n !== F2 && n !== V4 && n !== GLINT && n !== INK) {
          c.px[y * W + x] = INK;
          break;
        }
      }
    }
}

/** One frame as base-36 rows. */
export function encode(c: Canvas): string[] {
  return c.rows();
}
