/**
 * Nil, the Blank (DESIGN_BIBLE §2.1), v2 (P3-AN-T03; the user, 2026-12-06: "give a visual upgrade to nil ... more
 * fluid animations ... smooth attacks"; 2026-12-08: hair was tried, then "make the character hooded instead of having hair, but the hood can flow a bit"). Every
 * frame is painted from his rig (`src/content/core/nilRig.ts`) with the animation kit: a hood with a swept tail (the
 * view's live ribbon, `src/phaser/nilHair.ts`, carries the tail's tip on a little, so it flows a bit), a cracked
 * porcelain half-mask with one ember eye in the dark of the hood, a charcoal cloak with a gilt card-edge lining on its front and hem that
 * flares and trails with his motion, the knot of an ash-crimson scarf (its long tails are live, drawn by the view),
 * dark legs and boots, and the notched black blade with a cool edge. Light from above-front; three cloak steps and a
 * lit rim; a 1-px ink outline; the blade drawn over it unoutlined.
 *
 * 48×60 frames facing right, feet on row 52 (8 px below them hold the down swing's blade); standing, the crown stays
 * ≤ 30 px above the feet (2-tile corridors). Palette `NIL` (16 colours) in its historic order: BAZAAR's `nilkit.ts`
 * lifts the blade by its two colours (indices 15, 16) and redraws other weapons in its place.
 */
import { NIL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { NIL_FRAME, nilHairRoots, nilHeadPx, nilJoints, nilMask, nilPoses, type NilLook, type NilPose } from '../../../src/content/core/nilRig.ts';
import { Canvas, ik, linePoints, sdf, type Lit, type Sdf } from '../animkit.ts';
import { h } from '../gridkit.ts';

const W = NIL_FRAME.w;
const H = NIL_FRAME.h;
/** The rig's ground line (y = 0) in the frame: the soles' outline is the row under it, the feet row. */
const GROUND = NIL_FRAME.ground;
const r = NIL.ramps;
const palette = ['#000000', ...r['outline']!, ...r['cloak']!, ...r['lining']!, ...r['scarf']!, ...r['mask']!, ...r['ember']!, ...r['blade']!];

// Indices (the historic order: o 1 · cloak 2–4 · lining 5–7 · scarf 8–10 · mask 11–12 · ember 13–14 · blade 15–16).
const O = 1;
const C0 = 2;
const C1 = 3;
const C2 = 4;
const G0 = 5;
const G1 = 6;
const G2 = 7;
const R0 = 8;
const R1 = 9;
const R2 = 10;
const M0 = 11;
const M1 = 12;
const E0 = 13;
const E1 = 14;
const K = 15;
const WB = 16;

type Pt = readonly [number, number];
/** Rig → frame coordinates (continuous). */
const X = (x: number): number => W / 2 + x;
const Y = (y: number): number => GROUND - y;
const cp = (p: Pt): [number, number] => [X(p[0]), Y(p[1])];

/** A quadratic Bézier from a through control c to b, n points (frame coordinates). */
function bez(a: Pt, c: Pt, b: Pt, n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
  }
  return out;
}

/** Shades by the light: dark, mid, light, and a lit rim on edges that face it. */
const shade3 = (dark: number, mid: number, light: number, cuts: readonly [number, number] = [0.44, 0.74], rimAt = 0.6) => (l: Lit): number => {
  if (l.rim > rimAt && l.d > -1.05) return light;
  return l.light > cuts[1] ? light : l.light > cuts[0] ? mid : dark;
};

/** A limb: two tapered capsules through an IK joint, in frame coordinates. */
function limb(a: Pt, b: Pt, len1: number, len2: number, bend: 1 | -1, r0: number, r1: number, r2: number): { shape: Sdf; joint: Pt; end: Pt } {
  const k = ik(a[0], a[1], b[0], b[1], len1, len2, bend);
  return {
    shape: sdf.union(sdf.capsule(a[0], a[1], k.jx, k.jy, r0, r1), sdf.capsule(k.jx, k.jy, k.ex, k.ey, r1, r2)),
    joint: [k.jx, k.jy],
    end: [k.ex, k.ey],
  };
}

function legs(cv: Canvas, hip: Pt, foot: Pt, near: boolean): void {
  const a = cp(hip);
  const b: Pt = [X(foot[0]), Y(foot[1]) - 1.1];
  const l = limb(a, b, 4.7, 4.7, -1, 1.35, 1.15, 0.95);
  cv.part(l.shape, near ? shade3(C0, C1, C2, [0.35, 0.82], 0.55) : () => C0, { contour: O, depth: 2 });
  // The boot: a low wedge forward of the ankle.
  const [ex, ey] = l.end;
  const boot = sdf.union(sdf.capsule(ex - 0.6, ey + 0.4, ex + 1.9, ey + 0.6, 1.05, 0.8), sdf.box(ex + 0.4, ey + 0.9, 1.6, 0.6));
  cv.part(boot, near ? (q) => (q.ny < -0.5 && q.d > -1 ? C1 : C0) : () => C0, { contour: O, depth: 2 });
}

function cloak(cv: Canvas, p: NilPose): number {
  const j = nilJoints(p);
  const { up, fwd, neck } = j;
  const at = (o: Pt, f: number, u: number): Pt => [o[0] + fwd[0] * f + up[0] * u, o[1] + fwd[1] * f + up[1] * u];
  const neckF = cp(at(neck, 1.7, 0.4));
  const neckB = cp(at(neck, -1.7, 0.4));
  const shF = cp(at(j.shoulderF, 1.1, -0.1));
  const shB = cp(at(j.shoulderB, -1.1, -0.1));
  const hemF: Pt = [X(p.px + 5.4 + p.cf), Y(p.hf)];
  const hemB: Pt = [X(p.px - 6.1 - p.cb), Y(p.hb)];
  // The front edge hangs from the shoulder with a slight swell at the chest; the back edge falls fuller.
  const front = bez(shF, [Math.max(shF[0], hemF[0]) + 0.8, (shF[1] + hemF[1]) / 2 - 1], hemF, 10);
  const back = bez(hemB, [Math.min(shB[0], hemB[0]) - 1.4, (shB[1] + hemB[1]) / 2 + 1], shB, 10);
  // The hem: a hanging curve with the cloth's wave.
  const hem: [number, number][] = [];
  const n = 14;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = hemF[0] + (hemB[0] - hemF[0]) * t;
    const y = hemF[1] + (hemB[1] - hemF[1]) * t + 0.8 * Math.sin(Math.PI * t) - p.wave * Math.sin(2 * Math.PI * (p.ph + 1.2 * t));
    hem.push([x, y]);
  }
  const shape = sdf.poly([neckF, ...front, ...hem, ...back, neckB]);
  const id = cv.part(shape, shade3(C0, C1, C2, [0.42, 0.72], 0.6), { contour: O, depth: 4 });
  // The gilt card-edge lining, traced on the cloth's own pixels: the lowest pixel of each column along the hem and
  // the foremost pixel of each row down the front edge (continuous 1-px trim, whatever the cloth does).
  const mine = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && cv.own[y * W + x] === id;
  const top = Math.ceil(Math.min(shF[1], neckF[1]) + 3);
  const hemTop = Math.floor(Math.min(hemF[1], hemB[1]) - 3.5);
  const midX = X(p.px);
  for (let x = 0; x < W; x++) {
    let y = H - 1;
    while (y >= hemTop && !mine(x, y)) y--;
    if (y < hemTop || !mine(x, y)) continue;
    cv.set(x, y, x >= hemF[0] - 1.5 ? G2 : x > midX ? G1 : G0);
  }
  for (let y = top; y < H; y++) {
    let x = W - 1;
    while (x >= 0 && !mine(x, y)) x--;
    if (x < 0 || x < midX) continue;
    if (cv.get(x, y) === G0 || cv.get(x, y) === G1 || cv.get(x, y) === G2) continue;
    cv.set(x, y, y < top + 3 ? G2 : G1);
  }
  return id;
}

function scarf(cv: Canvas, p: NilPose): void {
  const j = nilJoints(p);
  const { up, fwd, neck } = j;
  const at = (o: Pt, f: number, u: number): Pt => [o[0] + fwd[0] * f + up[0] * u, o[1] + fwd[1] * f + up[1] * u];
  const a = cp(at(neck, -2.9, -0.3));
  const b = cp(at(neck, 3, -0.9));
  cv.part(sdf.capsule(a[0], a[1], b[0], b[1], 1.8, 1.7), (l) => (l.ny < -0.45 && l.d > -1.05 ? R2 : l.ny > 0.5 && l.d > -1.05 ? R0 : R1), { contour: O, depth: 1.5 });
  // The knot at the back of the neck (the view draws the two live tails from here).
  const k = cp(j.knot);
  cv.part(sdf.circle(k[0], k[1], 1.45), (l) => (l.ny < -0.3 ? R1 : R0), { contour: O, depth: 1.5 });
}

/** The hair's back lock under the light: a dark body, a lit crest on the upper edges, a shadowed underside. */
const hairShade = (l: Lit): number => {
  if (l.ny < -0.4 && l.d > -1.3) return C2;
  if (l.ny > 0.45 && l.d > -1.3) return C0;
  return C1;
};

/**
 * The hair look's head, hand-pixelled (it only ever moves, never turns, so one drawing serves every frame): a sleek
 * black crown with its sheen, a fringe swept forward over the brow to a point, a lock down the cheek behind the eye and
 * one at the face's front edge; the face is the dark between them, with the half-mask in it. `b` hair, `c` its sheen,
 * `a` its shadow, `x` the dark of the face. Origin: 5 px left of the head's pixel, 4 above it.
 */
const SKULL = `
  ...bcccb....
  ..bccbbbcc..
  .bbcbbbbbbc.
  .bbbabxxxc..
  .bbaabxxxb..
  .bbaabxxxb..
  ..baabxxxb..
  ..baabxxxa..
  ...aab......
  .....b......
`;

function head(cv: Canvas, p: NilPose, look: NilLook): void {
  const j = nilJoints(p);
  const [hx, hy] = nilHeadPx(j);
  const r = nilHairRoots(p, look)[0]!;
  if (look === 'hood') {
    // The hood: a round hood with a swept tail (the live ribbon in the view carries the tail's tip on a little further).
    const hood = sdf.smooth(1.2, sdf.circle(hx, hy, 4.75), sdf.capsule(r.a[0], r.a[1], r.b[0], r.b[1], r.ra, r.rb));
    cv.part(hood, shade3(C0, C1, C2, [0.24, 0.54], 0.4), { contour: O, depth: 3.5 });
    // The dark of the hood, and the half-mask in it.
    cv.part(sdf.ellipse(hx + 2.3, hy + 0.6, 2.4, 3), () => O, { onPaint: true });
  } else {
    // The hair: one wide lock off the back of the head (the view's live ribbon carries on from its tip), the crown over it.
    cv.part(sdf.capsule(r.a[0], r.a[1], r.b[0], r.b[1], r.ra, r.rb), hairShade, { depth: 2.4 });
    cv.stamp(Math.floor(hx) - 5, Math.floor(hy) - 4, SKULL, { a: C0, b: C1, c: C2, x: O });
  }
  const m = nilMask(j);
  const eye = p.form < 1 ? M0 : p.eye >= 1.5 ? E1 : p.eye >= 0.75 ? E0 : R0;
  cv.stamp(m[0], m[1], `
    MMm
    eMM
    mMM
    .mm
  `, { M: M1, m: M0, e: eye });
  // The crack: one dark seam across the brow.
  cv.set(m[0] + 2, m[1], O);
}

function arm(cv: Canvas, shoulder: Pt, hand: Pt, bend: number, near: boolean): void {
  const a = cp(shoulder);
  const b = cp(hand);
  const l = limb(a, b, 4.3, 4.3, bend >= 0 ? 1 : -1, 1.45, 1.25, 1.05);
  // The near sleeve catches the light along its top (it must read against the cloak); the far one stays in shadow.
  cv.part(l.shape, near ? (q) => (q.ny < 0.2 && q.d > -1.1 ? C2 : q.light > 0.5 ? C2 : C1) : () => C0, { contour: O, depth: 2 });
  cv.part(sdf.circle(l.end[0], l.end[1], 1.2), () => C0, { contour: O });
}

/**
 * The Edge: a pixel-perfect black spine with its cool edge one pixel to the lit side (an orthogonal step, so the two
 * rows always touch), a notch two-thirds up, a bright tip, a gilt guard and pommel.
 */
function blade(cv: Canvas, p: NilPose): void {
  if (p.bl <= 0) return;
  const [hx, hy] = cp(p.hand);
  const t = (p.blade * Math.PI) / 180;
  const dx = Math.cos(t);
  const dy = -Math.sin(t);
  // The lit side: the perpendicular that points up (or forward when the blade stands upright).
  let nx = -dy;
  let ny = dx;
  if (ny > 0.05 || (Math.abs(ny) <= 0.05 && nx < 0)) {
    nx = -nx;
    ny = -ny;
  }
  const [ox, oy] = Math.abs(nx) > Math.abs(ny) ? [Math.sign(nx), 0] : [0, Math.sign(ny)];
  const L = p.bl;
  const pts = linePoints(Math.floor(hx + dx * 1.8), Math.floor(hy + dy * 1.8), Math.floor(hx + dx * L), Math.floor(hy + dy * L));
  pts.forEach(([x, y], i) => {
    const u = pts.length > 1 ? i / (pts.length - 1) : 1;
    cv.set(x, y, u > 0.97 ? WB : K);
    if (u < 0.12 || u > 0.94) return;
    if (u > 0.52 && u < 0.6) return; // the notch
    if (cv.get(x + ox, y + oy) !== K) cv.set(x + ox, y + oy, WB);
  });
  // Guard and pommel in gilt.
  const g: Pt = [hx + dx * 1.1, hy + dy * 1.1];
  cv.line(g[0] - nx * 1.5, g[1] - ny * 1.5, g[0] + nx * 1.5, g[1] + ny * 1.5, (u) => (u > 0.55 ? G2 : G1));
  cv.set(Math.floor(hx - dx * 1.4), Math.floor(hy - dy * 1.4), G0);
}

/** A potion vial in the far hand: gilt stopper over ember glass. */
function vial(cv: Canvas, hand: Pt): void {
  const [x, y] = cp(hand).map(Math.floor) as [number, number];
  cv.stamp(x - 1, y - 4, `
    .g.
    eEe
    eEe
    .e.
  `, { g: G1, e: E0, E: E1 });
}

/** Partly formed (card dust in, card shards out): pixels drop by a hash, edges glint gilt, motes drift up. */
function dissolve(cv: Canvas, form: number, seed: number): void {
  if (form >= 1) return;
  const src = cv.px.slice();
  cv.px.fill(0);
  const lift = Math.round((1 - form) * 5);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = src[y * W + x]!;
      if (!v) continue;
      const k = h(x, y, seed);
      if (k < form - 0.1) cv.set(x, y, v);
      else if (k < form) cv.set(x, y, (x + y) % 2 ? G2 : M1);
      else if (h(x, y, seed + 7) < 0.2) cv.set(x + (h(x, y, 3) < 0.5 ? -1 : 1), y - lift - Math.floor(h(y, x, 5) * 3), h(x, y, 9) < 0.5 ? G1 : M1);
    }
}

function paint(p: NilPose, seed: number, look: NilLook, bare = false): Canvas {
  const cv = new Canvas(W, H);
  const j = nilJoints(p);
  if (p.off) arm(cv, j.shoulderB, p.oh, -1, false);
  legs(cv, j.hipB, p.fb, false);
  legs(cv, j.hipF, p.ff, true);
  if (!p.front) arm(cv, j.shoulderF, p.hand, p.eb, true);
  cloak(cv, p);
  scarf(cv, p);
  head(cv, p, look);
  if (p.front) arm(cv, j.shoulderF, p.hand, p.eb, true);
  if (p.vial) vial(cv, p.oh);
  cv.tidy({ spurs: false });
  cv.outline(O, { skip: new Set([O]) });
  if (!bare) blade(cv, p);
  dissolve(cv, p.form, seed);
  return cv;
}

const poses = nilPoses();

/**
 * Nil's sheet for a look (`nil` the hood, `nil-hair` the hair; the Settings row picks), and every clip but the
 * dissolving ones (death, drop-in) without the Edge (its blade, guard and pommel): BAZAAR's `nilkit.ts` draws its
 * weapons on these, so a weapon is in his hand when he idles, runs and jumps too.
 */
export function buildNil(look: NilLook): { sheet: GridSheet; bare: Readonly<Record<string, string[][]>> } {
  const clips: Record<string, string[][]> = {};
  let seed = 0;
  for (const [clip, list] of Object.entries(poses)) clips[clip] = list.map((p) => paint(p, ++seed, look).rows());
  const bare = Object.fromEntries(
    (Object.keys(poses) as (keyof typeof poses)[]).filter((c) => c !== 'death' && c !== 'dropin').map((c) => [c, poses[c].map((p) => paint(p, 0, look, true).rows())]),
  );
  return { sheet: { id: look === 'hood' ? 'nil' : 'nil-hair', palette, frameW: W, frameH: H, clips }, bare };
}

const hood = buildNil('hood');
/** The hood look's attack and locomotion frames without the Edge (kept for the older importers). */
export const nilBare: Readonly<Record<string, string[][]>> = hood.bare;

export default hood.sheet;
