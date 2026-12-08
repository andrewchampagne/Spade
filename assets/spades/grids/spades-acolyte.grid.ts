/**
 * Scythe Acolyte (P3-SP-T05; redrawn P3-SP-T10, the user: "a little more human, or monstrous archangel type"; ♠ ranged
 * M, 22×30 hurtbox): a levitating mystic, facing right: a hooded ink robe trimmed in pearl at the hem and down its front
 * seam, three faint violet runes stitched on its front that breathe and flare, a gaunt human face in the hood's dark
 * mouth (pale skin lit cream, lilac hollows under the cheekbones, lank dark hair, a long nose jutting out of the hood,
 * dark-ringed sockets with two crimson eye points, a thin mouth; stamped upright so the lean never smears it), bell
 * sleeves with bony pale hands, and a hem that frays into four wisps fading out in a 1-px ordered dither a hand's breadth
 * over the floor (it never touches it). Its crescent scythe: an ink haft with pearl ferrules and a moon-white hooked
 * blade, its cutting edge lined with a pearl glow. The abbess, a nun: a tall peaked ink veil, a white wimple framing her
 * face (no hair) and falling in a bib under the chin, a dark violet veil down her back hemmed in pearl, a bronze belt and
 * a reliquary hanging at her hip.
 *
 * 64×56 frames; its middle on the frame's centre column (32), its floor (the hitbox's bottom) on the bottom row. Each
 * frame is painted from a pose (`AcPose`) with the animation kit (`assets/core/animkit.ts`): the robe and hood a rigid
 * set of signed-distance parts tilted about the waist (`lean`; re-drawn, never rotated pixels), the wisps hung from the
 * hem in frame space, the arms by two-bone IK to the hands, the scythe re-drawn at its angle from the grip (`scythe`,
 * shared with `spades-scythe`); then the outline, the edge-glow, the runes, the eyes, the glint and the dither.
 * Clips per look (the def's fps fit the brain's ticks; the abbess's carry the suffix `Abbess`): `idle` 8 (the float
 * bob, the scythe swaying, the runes breathing), `move` 8 (the glide: the wisps stream back), `windup` 12 (the acolyte
 * draws the scythe back at chest height for a side-arm throw, the abbess swings it low behind her for an underhand
 * lob; the far hand points; the runes flare; the glint on the blade's tip last), `attack` 4 (the throw: the empty hand
 * flung through a pearl arc, then the follow-through), `idleBare` 8 / `moveBare` 8 (the scythe out: a hand held open
 * to call it back), `catch` 4 (it snaps into the hand and is swung back to rest), `recover` 8 (spent: it sinks, the
 * runes dim, then gathers), `death` 8 (it arches, then unravels from the hem up, the face with it, its eyes going
 * out; the soul rises); `hurt` 3 is shared. 16 colours: `SPADES` ink ×4, violet ×2, shadow, cloud ×3, pearl ×2,
 * crimson, bronze ×2 + the glint. Drawn new.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, linePoints, rad, ramp, sample, sdf, type Key, type Sdf } from '../../core/animkit.ts';

const W = 64;
const H = 56;
const CX = 32;
/** The waist (the lean's pivot). */
const CY = 40;
const r = SPADES.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
export const palette = [
  '#000000', c('ink', 0), c('ink', 1), c('ink', 2), c('ink', 3), c('violet', 0), c('violet', 1), c('shadow', 2), c('cloud', 3),
  c('cloud', 4), c('pearl', 1), c('pearl', 2), c('crimson', 1), c('bronze', 0), c('bronze', 1), UNIVERSAL.ramps['glint']![0]!, c('cloud', 1),
];
export const O = 1;
const K1 = 2;
const K2 = 3;
const K3 = 4;
const V0 = 5;
const V1 = 6;
export const S2 = 7;
export const C3 = 8;
export const WH = 9;
export const P1 = 10;
export const P2 = 11;
const CR = 12;
const B0 = 13;
const B1 = 14;
export const GL = 15;
const C1 = 16;

type Pt = [number, number];
type Clip = string[][];

export type AcPose = {
  /** Body offset (px) and lean (degrees, + forward) about the waist. */
  bx: number;
  by: number;
  lean: number;
  /** The wisps: their wave's phase (0–1 a cycle), how far they stream back and how far they hang (px). */
  wave: number;
  trail: number;
  droop: number;
  /** Hand targets (rest-frame px; they lean with the body). */
  nh: readonly number[];
  fh: readonly number[];
  /** The scythe in the near hand (false: bare) at this angle (degrees in the body's frame: 0 forward, −90 up). */
  armed: boolean;
  ang: number;
  /** The runes (0 dim … 1 … 2 flaring) and the eyes (0 out … 1 … 2 flaring). */
  soul: number;
  eye: number;
  /** The throw's arc of light: its strength (0 none … 1) and its sweep (degrees, frame space, from → to). */
  smear: number;
  sweep: readonly number[];
  glint: boolean;
  /** The abbess's look; her veil's flutter phase. */
  abbess: boolean;
  veil: number;
  /** Death: unravelled (0 … 1), the soul risen (px). */
  unravel: number;
  rise: number;
};

export const REST: AcPose = {
  bx: 0, by: 0, lean: 3, wave: 0, trail: 0, droop: 0, nh: [CX + 7, CY - 2], fh: [CX + 3.5, CY - 0.5], armed: true, ang: -76,
  soul: 1, eye: 1, smear: 0, sweep: [180, 0], glint: false, abbess: false, veil: 0, unravel: 0, rise: 0,
};

const NEAR_SH: Pt = [CX + 3.5, CY - 8];
const FAR_SH: Pt = [CX - 3, CY - 8.5];
const ARM = [5.4, 5.2] as const;
/** The face's middle (rest frame). */
const FACE: Pt = [CX + 3.4, CY - 12.8];
/**
 * The gaunt face, facing right (stamped upright at the face's middle, so the lean never smears it): pale skin lit
 * cream from above-front, lilac hollows under the cheekbones and the brow, violet-ringed sockets with the crimson eye
 * points (`E`), a long nose, a thin mouth, a narrow chin. `s` shadow, `m` mid, `L` lit, `r` the rings.
 */
const FACE_ART = ['kkssss.', 'kmLLLL.', 'kmrLrL.', 'krELEm.', 'kmLLLLL', 'kssLLs.', '.ksmrr.', '.k.mLs.', '...ss..'];
/** The hem's lowest line (rest frame): the wisps hang from it. */
const HEM = CY + 9.5;
/** The ordered dither (4×4 Bayer). */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;
export const keepAt = (x: number, y: number, fade: number): boolean => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16 >= fade;

const h01 = (a: number, b: number): number => {
  let x = (a * 374761393 + b * 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

/** The body's frame: rest-frame points to the frame (lean about the waist, then the offset), and shapes likewise. */
function body(p: AcPose) {
  const a = rad(p.lean);
  const cs = Math.cos(a);
  const sn = Math.sin(a);
  const ox = CX + p.bx;
  const oy = CY + p.by;
  return {
    to: (x: number, y: number): Pt => [ox + (x - CX) * cs - (y - CY) * sn, oy + (x - CX) * sn + (y - CY) * cs],
    inBody: (s: Sdf): Sdf => (x, y) => {
      const dx = x - ox;
      const dy = y - oy;
      return s(CX + dx * cs + dy * sn, CY - dx * sn + dy * cs);
    },
  };
}

const chain = (pts: readonly Pt[], r0: number, r1: number): Sdf =>
  sdf.union(...pts.slice(1).map((q, k) => {
    const a = pts[k]!;
    const t0 = k / (pts.length - 1);
    const t1 = (k + 1) / (pts.length - 1);
    return sdf.capsule(a[0], a[1], q[0], q[1], r0 + (r1 - r0) * t0, r0 + (r1 - r0) * t1);
  }));

/** One wisp: points from its root down and back, waving. */
function wisp(root: Pt, down: number, back: number, phase: number, amp: number, n = 6): Pt[] {
  const out: Pt[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    out.push([root[0] - t * back + Math.sin((phase + t * 0.8) * Math.PI * 2) * amp * t, root[1] + t * down]);
  }
  return out;
}

/** The scythe's geometry from its grip (frame px) at `ang` degrees (frame space): the haft, the blade's arc. */
export function scytheGeo(gx: number, gy: number, ang: number) {
  const a = rad(ang);
  const d: Pt = [Math.cos(a), Math.sin(a)];
  // The blade hooks to the haft's right-hand side (forward when the haft points up).
  const n: Pt = [-d[1], d[0]];
  const tip: Pt = [gx + d[0] * 8, gy + d[1] * 8];
  const R = 5.6;
  const cen: Pt = [tip[0] - d[0] * R, tip[1] - d[1] * R];
  const arc: Pt[] = [];
  for (let k = 0; k <= 7; k++) {
    const f = rad((k / 7) * 118);
    arc.push([cen[0] + R * (Math.cos(f) * d[0] + Math.sin(f) * n[0]), cen[1] + R * (Math.cos(f) * d[1] + Math.sin(f) * n[1])]);
  }
  return { d, n, tip, cen, R, arc, butt: [gx - d[0] * 2.5, gy - d[1] * 2.5] as Pt };
}

/** Paints the scythe on `cv` (before the outline): the haft and the blade, shaded by its side of the curve. */
export function scythe(cv: Canvas, gx: number, gy: number, ang: number): ReturnType<typeof scytheGeo> {
  const g = scytheGeo(gx, gy, ang);
  cv.part(sdf.capsule(g.butt[0], g.butt[1], g.tip[0], g.tip[1], 0.85, 0.85), ramp([K2, K3, S2], { cuts: [0.45, 0.8] }), { depth: 1 });
  cv.part(chain(g.arc, 2, 0.35), (l) => {
    const rr = Math.hypot(l.x - g.cen[0], l.y - g.cen[1]);
    return rr < g.R - 0.55 ? WH : rr > g.R + 0.7 ? S2 : C3;
  }, { depth: 1.5 });
  return g;
}

/** After the outline: the pearl ferrules, and the outline along the blade's cutting (inner) edge lit pearl. */
export function scytheGlow(cv: Canvas, g: ReturnType<typeof scytheGeo>): void {
  for (let y = 0; y < cv.h; y++)
    for (let x = 0; x < cv.w; x++) {
      if (cv.get(x, y) !== O) continue;
      if (Math.hypot(x + 0.5 - g.cen[0], y + 0.5 - g.cen[1]) > g.R - 0.2) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => cv.get(x + dx!, y + dy!) === WH)) cv.set(x, y, P2);
    }
  const px = (q: Pt, col: number): void => {
    const X = Math.round(q[0] - 0.5);
    const Y = Math.round(q[1] - 0.5);
    if (cv.get(X, Y) !== 0) cv.set(X, Y, col);
  };
  px(g.tip, P1);
  px(g.butt, P1);
}

/** The glint: a 4-point star of the glint colour (never over the outline's outside past its reach). */
export function star(cv: Canvas, q: Pt): void {
  const X = Math.round(q[0] - 0.5);
  const Y = Math.round(q[1] - 0.5);
  cv.set(X, Y, WH);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) cv.set(X + dx, Y + dy, GL);
  for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) if (!cv.get(X + dx, Y + dy)) cv.set(X + dx, Y + dy, GL);
}

/** The runes (rest frame) and their glyphs (pixel offsets). */
const RUNES: readonly { at: Pt; g: readonly (readonly [number, number])[] }[] = [
  { at: [CX + 2, CY - 3], g: [[0, -1], [-1, 0], [1, 0], [0, 1], [0, 2]] },
  { at: [CX + 4.5, CY + 3.5], g: [[0, -1], [0, 0], [0, 1], [-1, -1], [1, 1]] },
  { at: [CX - 1.5, CY + 5.5], g: [[0, -1], [-1, 1], [0, 1], [1, 1]] },
];

/** Paints one acolyte frame. */
function paint(p: AcPose): string[] {
  const cv = new Canvas(W, H);
  const b = body(p);
  const T = (q: readonly number[]): Pt => b.to(q[0]!, q[1]!);
  const robe = ramp([K1, K2, K3], { cuts: [0.4, 0.74], rim: K3 });
  // The wisps from the hem, in frame space (they hang and trail whatever the lean).
  const roots: Pt[] = [[CX - 8, HEM - 0.8], [CX - 3, HEM], [CX + 2.5, HEM], [CX + 7, HEM - 0.8]];
  const wisps = roots.map((q, i) => wisp(T(q), 4.5 + p.droop + (i % 2) * 1.2, 1 + p.trail * (0.7 + i * 0.12), p.wave + i * 0.27, 0.9 + (i % 2) * 0.4));
  const arm = (sh: Pt, hand: readonly number[], near: boolean): { e: Pt; h: Pt } => {
    const [sx, sy] = T(sh);
    const [tx, ty] = T(hand);
    const k = ik(sx, sy, tx, ty, ARM[0], ARM[1], near ? 1 : -1);
    const tone = near ? ramp([K1, K2, K3], { cuts: [0.45, 0.8] }) : ramp([O, K1], { cuts: [0.6] });
    cv.part(sdf.smooth(0.8, sdf.capsule(sx, sy, k.jx, k.jy, 1.8, 1.6), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.6, 2.1)), tone, { depth: 1.5, contour: near ? O : 0 });
    return { e: [k.jx, k.jy], h: [k.ex, k.ey] };
  };
  const hand = (h: Pt): void => void cv.part(sdf.circle(h[0], h[1], 1.3), ramp([S2, C3], { cuts: [0.55] }), { depth: 1 });
  // The far sleeve and hand, behind the robe.
  const far = arm(FAR_SH, p.fh, false);
  hand(far.h);
  // The abbess's veil down her back (behind the robe), hemmed in pearl.
  if (p.abbess) {
    const wv = Math.sin(p.veil * Math.PI * 2);
    const veil = b.inBody(sdf.smooth(1.2, sdf.poly([[CX - 2, CY - 21], [CX - 5.5, CY - 18], [CX - 8.5 + wv * 0.6, CY - 9], [CX - 9.5 + wv, CY - 1.5], [CX - 6, CY - 1], [CX - 3.5, CY - 9]])));
    cv.part(veil, (l) => (l.ny > 0.55 && -l.d < 1.2 ? P1 : l.light > 0.6 ? V0 : K2), { depth: 2 });
  }
  // The wisps, then the robe: the bell skirt, the shoulders, the hood (the acolyte's with a point that flops back, the
  // abbess's cowl tall and pointed).
  cv.part(sdf.union(...wisps.map((w) => chain(w, 1.5, 0.35))), ramp([O, K1, K2], { cuts: [0.35, 0.8] }), { depth: 1.5 });
  const skirt = sdf.poly([[CX - 5.5, CY - 8], [CX + 5, CY - 8], [CX + 8.5, HEM - 1], [CX + 3, HEM], [CX - 3, HEM], [CX - 9.5, HEM - 1]]);
  const torso = b.inBody(sdf.smooth(2.2, skirt, sdf.ellipse(CX, CY - 6.5, 6.2, 4)));
  cv.part(torso, (l) => (l.ny > 0.6 && -l.d < 1.4 ? (l.nx > -0.1 ? P2 : P1) : robe(l)), { depth: 3 });
  const hood = p.abbess
    ? sdf.smooth(1.6, sdf.ellipse(CX + 0.6, CY - 14.5, 5.8, 7.4), sdf.capsule(CX - 0.2, CY - 20, CX - 2.2, CY - 26.5, 2.4, 0.5))
    : sdf.smooth(1.5, sdf.ellipse(CX + 0.8, CY - 13, 5.6, 5.8), sdf.capsule(CX - 1.5, CY - 17, CX - 5, CY - 19.5, 1.8, 0.4));
  cv.part(b.inBody(hood), robe, { depth: 3, contour: O });
  // The front seam's pearl trim, on the robe only.
  const s0 = T([CX + 4.2, CY - 5.5]);
  const s1 = T([CX + 7.4, HEM - 1.6]);
  for (const [x, y] of linePoints(Math.round(s0[0] - 0.5), Math.round(s0[1] - 0.5), Math.round(s1[0] - 0.5), Math.round(s1[1] - 0.5)))
    if (cv.get(x, y) === K1 || cv.get(x, y) === K2 || cv.get(x, y) === K3) cv.set(x, y, P1);
  // The abbess's bronze belt and the reliquary at her hip on its little chain.
  if (p.abbess) {
    const sway = Math.sin(p.wave * Math.PI * 2) * 0.5;
    const [ax, ay] = T([CX - 5, CY - 2.5]);
    const [bx2, by2] = T([CX + 5.5, CY - 2.5]);
    cv.line(ax, ay, bx2, by2, B0);
    const [rx, ry] = T([CX + 5 + sway, CY + 1.5]);
    cv.line(rx - 0.4, ry - 3.6, rx, ry - 1.6, B0);
    cv.part(sdf.box(rx, ry, 1.6, 2, 0, 0.4), ramp([B0, B1], { cuts: [0.5] }), { depth: 1 });
    cv.set(Math.round(rx - 0.5), Math.round(ry - 0.5), P2);
  }
  // The hood's dark mouth (the abbess's white wimple and bib), the face in it, its eyes alight.
  const [fx, fy] = T(FACE);
  if (p.abbess) {
    const wimple = sdf.smooth(1.4, sdf.ellipse(FACE[0] - 0.4, FACE[1] + 0.4, 4, 4.8), sdf.ellipse(FACE[0] - 1.2, FACE[1] + 5, 4, 2.2));
    cv.part(b.inBody(wimple), ramp([S2, C1, C3], { cuts: [0.2, 0.45] }), { depth: 2, contour: O });
  } else cv.part(b.inBody(sdf.ellipse(FACE[0] - 0.4, FACE[1] + 0.3, 3.8, 4.6)), (l) => (-l.d < 0.9 ? O : K1), { depth: 1 });
  {
    const X = Math.round(fx - 0.5) - 3;
    const Y = Math.round(fy - 0.5) - 4;
    const eye = p.eye <= 0 ? K3 : p.eye >= 1.6 ? WH : CR;
    cv.stamp(X, Y, FACE_ART.join('\n'), { s: S2, m: C1, L: P2, r: V0, E: eye });
    if (p.eye >= 1.6) for (const dx of [2, 4]) cv.set(X + dx, Y + 4, CR);
  }
  // The near sleeve over the robe, its hand, and the scythe in it.
  const near = arm(NEAR_SH, p.nh, true);
  let g: ReturnType<typeof scytheGeo> | null = null;
  if (p.armed && p.unravel === 0) g = scythe(cv, near.h[0], near.h[1], p.ang + p.lean);
  hand(near.h);
  // Death: it unravels from the hem up, its pixels sliding down.
  if (p.unravel > 0) {
    const src = cv.px.slice();
    cv.px.fill(0);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = src[y * W + x]!;
        if (!v) continue;
        const u = h01(x >> 1, 11);
        if (((HEM + p.by - y) / 34) * 0.55 + u * 0.45 < p.unravel * 1.15) continue;
        cv.set(x, y + Math.round(p.unravel * p.unravel * (3 + u * 8)), v);
      }
  }
  cv.tidy({ spurs: false });
  cv.outline(O);
  if (g) scytheGlow(cv, g);
  // The throw's arc of light round the near shoulder (an ellipse: flat for the side-arm throw, round for the lob):
  // pearl at its head, violet down its tail, dithering out; over the body where the arc swings toward us.
  if (p.smear > 0) {
    const [sx, sy] = T(NEAR_SH);
    const [f0, f1] = [p.sweep[0]!, p.sweep[1]!];
    const [rx, ry] = p.abbess ? [10, 10] : [12, 4];
    const n = 40;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const f = rad(f1 + (f0 - f1) * t * p.smear);
      for (const dr of [-0.6, 0.6]) {
        const x = Math.round(sx + Math.cos(f) * (rx + dr) - 0.5);
        const y = Math.round(sy + Math.sin(f) * (ry + dr) - 0.5);
        const front = Math.sin(f) > 0.15;
        if ((cv.get(x, y) !== 0 && !front) || (t > 0.4 && !keepAt(x, y, (t - 0.4) / 0.6))) continue;
        cv.set(x, y, t < 0.2 ? WH : t < 0.45 ? P2 : t < 0.7 ? V1 : V0);
      }
    }
  }
  // The runes, faint violet, flaring with its soul (on the robe only).
  if (p.unravel < 0.3)
    for (const { at, g: glyph } of RUNES) {
      const [qx, qy] = T(at);
      const X = Math.round(qx - 0.5);
      const Y = Math.round(qy - 0.5);
      glyph.forEach(([dx, dy], i) => {
        const v = cv.get(X + dx, Y + dy);
        if (v !== K1 && v !== K2 && v !== K3) return;
        cv.set(X + dx, Y + dy, p.soul >= 1.7 && i === 0 ? P2 : p.soul >= 1 && i < 2 ? V1 : V0);
      });
    }
  // The soul rising free (death): a pearl light in a violet ring.
  if (p.rise > 0) {
    const [hx, hy] = T([CX + 1, CY - 4 - p.rise]);
    const X = Math.round(hx - 0.5);
    const Y = Math.round(hy - 0.5);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) cv.set(X + dx, Y + dy, V1);
    cv.set(X, Y, WH);
  }
  // The wisps fade out downward in the ordered dither: it floats, never touching the floor (and all of it, in death).
  const hemY = HEM + p.by;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = cv.get(x, y);
      if (v !== O && v !== K1 && v !== K2 && v !== K3 && !(p.unravel > 0.5)) continue;
      let fade = y + 0.5 > hemY + 0.6 ? Math.min(1, (y + 0.5 - hemY - 0.6) / (4.6 + p.droop)) : 0;
      if (p.unravel > 0.5) fade = Math.max(fade, (p.unravel - 0.5) * 1.6);
      if (fade > 0 && !keepAt(x, y, fade * 0.95)) cv.set(x, y, 0);
    }
  if (p.glint && g) star(cv, g.arc[g.arc.length - 1]!);
  return cv.rows();
}

function clips(abbess: boolean): Record<string, Clip> {
  const base: AcPose = { ...REST, abbess };
  const loop = (n: number, f: (t: number, i: number) => Partial<AcPose>): Clip => frames(n).map((t, i) => paint({ ...base, ...f(t, i) }));
  const S = (t: number, k = 1): number => Math.sin(t * Math.PI * 2 * k);

  // Idle: the float bob (the hands and the scythe lag it), the wisps waving, the runes breathing.
  const idlePose = (t: number): Partial<AcPose> => ({
    by: -0.6 + S(t) * -1.2, wave: t, veil: t, soul: 1 + 0.4 * S(t), lean: 3 + S(t) * 0.8, ang: -76 + S(t - 0.15) * 3,
    nh: [CX + 7, CY - 2 + S(t - 0.12) * 0.8], fh: [CX + 3.5, CY - 0.5 + S(t - 0.2) * 0.8],
  });
  const idle = loop(8, idlePose);
  // The glide: a quicker bob, the wisps streaming back, the veil lifting.
  const movePose = (t: number): Partial<AcPose> => ({
    by: -0.8 + S(t) * -0.8, lean: 6 + S(t) * 0.8, trail: 3 + S(t, 2) * 0.6, droop: -0.6, wave: 2 * t, veil: 2 * t, ang: -72 + S(t - 0.2) * 2,
    nh: [CX + 6.5, CY - 1.5 + S(t - 0.15) * 0.6], fh: [CX + 3, CY], soul: 1,
  });
  const move = loop(8, movePose);
  // Bare (the scythe out): a hand held open toward it to call it back, the runes alight (it is calling).
  const bareHand = (t: number): Partial<AcPose> => ({ armed: false, nh: [CX + 10, CY - 7 + S(t - 0.1) * 0.6], fh: [CX + 2.5, CY - 3.5 + S(t - 0.2) * 0.5], soul: 1.3 + 0.3 * S(t) });
  const idleBare = loop(8, (t) => ({ ...idlePose(t), ...bareHand(t) }));
  const moveBare = loop(8, (t) => ({ ...movePose(t), ...bareHand(t), lean: 5 + S(t) * 0.8 }));

  // The wind. The acolyte: a coil, then the scythe drawn far back behind it at chest height (a side-arm throw), the
  // far hand pointing. The abbess: she leans in and sinks, the scythe swung low behind her hip (an underhand lob), the
  // far hand raised. The glint on the blade's tip on the last frame (tick 66).
  const WIND: Key<AcPose>[] = abbess
    ? [
      { at: 0, pose: { ...base } },
      { at: 0.3, pose: { lean: 6, by: 0.8, nh: [CX + 3, CY + 1], ang: 120, fh: [CX + 5, CY - 4], soul: 1.3, wave: 0.15, veil: 0.2 }, ease: ease.inOut },
      { at: 0.7, pose: { lean: 7, by: 2, nh: [CX - 6, CY + 4.5], ang: 160, fh: [CX + 8, CY - 10], soul: 1.7, eye: 1.6, droop: -1, wave: 0.3, veil: 0.45 }, ease: ease.out },
      { at: 1, pose: { lean: 8, by: 2.4, nh: [CX - 7.5, CY + 5], ang: 166, fh: [CX + 8.5, CY - 11], soul: 1.9, eye: 2, droop: -1.2, wave: 0.38, veil: 0.55 }, ease: ease.inOut },
    ]
    : [
      { at: 0, pose: { ...base } },
      { at: 0.3, pose: { lean: -3, by: -0.5, nh: [CX + 4, CY - 2.5], ang: 20, fh: [CX + 7, CY - 5], soul: 1.3, wave: 0.15 }, ease: ease.inOut },
      { at: 0.7, pose: { lean: -9, by: -1.5, nh: [CX - 7, CY - 7], ang: 178, fh: [CX + 10, CY - 7.5], soul: 1.7, eye: 1.6, trail: -1.5, wave: 0.3 }, ease: ease.out },
      { at: 1, pose: { lean: -11, by: -1.8, nh: [CX - 8.5, CY - 6.5], ang: 184, fh: [CX + 10.5, CY - 7.5], soul: 1.9, eye: 2, trail: -2, wave: 0.38 }, ease: ease.inOut },
    ];
  const windup = sample(base, WIND, frames(12, true)).map((q, i) => paint({ ...q, glint: i === 11 }));

  // The throw: the empty hand flung through an arc of pearl light, then the follow-through into the bare pose.
  const bare0 = { ...idlePose(0), ...bareHand(0) };
  const THROW: Partial<AcPose>[] = abbess
    ? [
      { armed: false, lean: -8, by: -1.5, nh: [CX + 9, CY - 13], fh: [CX + 1, CY - 2], smear: 1, sweep: [150, -50], soul: 1.8, eye: 2, wave: 0.45, veil: 0.65 },
      { armed: false, lean: -5, by: -1.2, nh: [CX + 10, CY - 11], fh: [CX + 1.5, CY - 2.5], smear: 0.55, sweep: [150, -50], soul: 1.6, eye: 1.6, wave: 0.55, veil: 0.75 },
      { armed: false, lean: 0, by: -0.9, nh: [CX + 10, CY - 8.5], fh: [CX + 2, CY - 3], soul: 1.4, wave: 0.65, veil: 0.85 },
      { ...bare0, wave: 0.75, veil: 0.95 },
    ]
    : [
      { armed: false, lean: 14, by: -1, nh: [CX + 12.5, CY - 7.5], fh: [CX - 1, CY - 5], smear: 1, sweep: [200, -15], soul: 1.8, eye: 2, trail: 3, wave: 0.45 },
      { armed: false, lean: 10, by: -0.8, nh: [CX + 12, CY - 6.5], fh: [CX + 0.5, CY - 4.5], smear: 0.55, sweep: [200, -15], soul: 1.6, eye: 1.6, trail: 2, wave: 0.55 },
      { armed: false, lean: 6, by: -0.7, nh: [CX + 11, CY - 6.5], fh: [CX + 2, CY - 4], soul: 1.4, trail: 1, wave: 0.65 },
      { ...bare0, wave: 0.75 },
    ];
  const attack = THROW.map((q) => paint({ ...base, ...q }));

  // The catch: it snaps into the open hand (the blade bright) and is swung back down to rest.
  const CATCH: Partial<AcPose>[] = [
    { lean: -3, by: -0.6, nh: [CX + 10, CY - 7], ang: -25, fh: [CX + 2.5, CY - 3.5], soul: 1.6, eye: 1.6 },
    { lean: -1, by: 0, nh: [CX + 9, CY - 5], ang: -48, fh: [CX + 3, CY - 2], soul: 1.3 },
    { lean: 2, by: 0.6, nh: [CX + 8, CY - 3], ang: -66, fh: [CX + 3.5, CY - 1], soul: 1 },
    { lean: 4, by: 1, nh: [CX + 7, CY - 1.5], ang: -74, fh: [CX + 3.5, CY], soul: 0.8 },
  ];
  const catchClip = CATCH.map((q, i) => paint({ ...base, ...q, wave: 0.1 * i, veil: 0.1 * i }));

  // Spent (the punish): it sinks low, head bowed, the runes dim and the scythe drooping; then it gathers back to rest.
  const REC: Key<AcPose>[] = [
    { at: 0, pose: { ...base, ...CATCH[3] } },
    { at: 0.45, pose: { lean: 9, by: 2.6, nh: [CX + 7.5, CY + 1], ang: -45, fh: [CX + 4, CY + 1.5], soul: 0.2, eye: 0.8, droop: -1.5, wave: 0.6, veil: 0.6 }, ease: ease.out },
    { at: 1, pose: { ...base, wave: 1, veil: 1 }, ease: ease.inOut },
  ];
  const recover = sample(base, REC, frames(8, true)).map((q) => paint(q));

  // Death: it arches back, the runes flaring; then it unravels from the hem up (the face with it, its eyes out), the soul rises.
  const DIE: Key<AcPose>[] = [
    { at: 0, pose: { ...base, armed: false, lean: -10, by: -1, nh: [CX + 9, CY - 11], fh: [CX - 8, CY - 9], soul: 2, eye: 2 } },
    { at: 0.3, pose: { unravel: 0.26, eye: 1.6, rise: 2, droop: 1.5 }, ease: ease.out },
    { at: 0.62, pose: { unravel: 0.6, eye: 0, rise: 7, droop: 3 }, ease: ease.inOut },
    { at: 1, pose: { unravel: 1, eye: 0, rise: 13, droop: 4 }, ease: ease.in },
  ];
  const death = sample(base, DIE, frames(8, true)).map((q, i) => paint({ ...q, armed: false, wave: i / 8, veil: i / 8, rise: i === 0 ? 0 : q.rise }));

  const out: Record<string, Clip> = { idle, move, windup, attack, idleBare, moveBare, catch: catchClip, recover, death };
  if (abbess) return Object.fromEntries(Object.entries(out).map(([k, v]) => [`${k}Abbess`, v]));
  // Struck (shared by both looks: it shows for a couple of ticks under the hit flash).
  out['hurt'] = [
    paint({ ...base, lean: -12, bx: -1, by: -1, nh: [CX + 3, CY - 4], ang: -100, fh: [CX - 3, CY - 2], eye: 2, soul: 1.6, trail: 2, wave: 0.2 }),
    paint({ ...base, lean: -6, bx: -1, nh: [CX + 5, CY - 3], ang: -88, eye: 1.6, soul: 1.3, trail: 1, wave: 0.3 }),
    paint({ ...base, lean: 0, wave: 0.4 }),
  ];
  return out;
}

const sheet: GridSheet = { id: 'spades-acolyte', palette, frameW: W, frameH: H, clips: { ...clips(false), ...clips(true) } };

export default sheet;
