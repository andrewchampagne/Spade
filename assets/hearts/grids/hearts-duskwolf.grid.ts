/**
 * Duskwolf (P3-HE-T03, ♥ crawler M, 30×20 hurtbox; the user: "mostly beast focused ... they move quick and are
 * large"): a lean, long-legged wolf of the Heartwood. A deep chest and a tucked waist, pointed ears, a long muzzle, a
 * bushy ruff at the neck and shoulders tipped with snow, a long brush of a tail that streams behind it in the run; teal
 * fur (cool against the warm sunset forest), ember eyes. 64×36 frames, facing right, the paws on the bottom row, the
 * body's centre on the frame's centre column (32): the room either side is the leap's stretch and the tail.
 *
 * Each frame is painted from a pose (`WolfPose`) with the animation kit (`assets/core/animkit.ts`): the torso, neck and
 * head in body space (leaning, crouching and stretching about the pivot), two-bone legs to their paws (the fore legs'
 * elbows back, the hind legs' stifles forward over a hock; the far pair a shade darker, behind), the tail a chain of
 * tapered capsules; then the 1-px outline in the darkest teal, the eye, nose, mouth and the glint on top.
 * Clips, fitted to the brain's stages (120 Hz; the def's fps): idle 6 (breathing, the tail swaying), move 8 (the prowl's
 * trot), run 8 (the lope, a gallop with the tail streaming), windup 9 (the crouch: hackles up, head low; the fang glint
 * on the last frame, from tick 57 of 60), attack 5 (the leap: stretched out, forelegs reaching), recover 6 (the skid on
 * braced forelegs, then on guard), hurt 2, death 6 (it buckles and rolls onto its side). 11 colours: `HEARTS` teal ×4,
 * snow ×2, ember ×2, blush + the universal ink and glint. Drawn new.
 */
import { HEARTS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, polar, rad, ramp, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 64;
const H = 36;
const G = 36;
const r = HEARTS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('teal', 0), c('teal', 1), c('teal', 2), c('teal', 3), c('snow', 0), c('snow', 1), c('ember', 0), c('ember', 1),
  UNIVERSAL.ramps['ink']![0]!, c('blush', 0), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const T1 = 2;
const T2 = 3;
const T3 = 4;
const S0 = 5;
const S1 = 6;
const E0 = 7;
const E1 = 8;
const INK = 9;
const BL = 10;
const GL = 11;

export type WolfPose = {
  /** Whole-body offset (px); the tilt about the pivot (degrees, + front down); the body's drop (px); its stretch (px). */
  bx: number;
  by: number;
  pitch: number;
  crouch: number;
  stretch: number;
  /** The head's offset (body px) and its tilt (degrees, + nose down); the jaw (0 shut → 1 agape); ears (0 up → 1 flat). */
  neck: readonly number[];
  tilt: number;
  jaw: number;
  ears: number;
  /** The ruff raised (0–1). */
  hackles: number;
  /** The tail's first segment (polar degrees: 180 straight back) and the bend per segment. */
  tail: number;
  curl: number;
  /** Paws: [dx from rest, lift] (px): near / far fore, near / far hind. */
  nf: readonly number[];
  ff: readonly number[];
  nh: readonly number[];
  fh: readonly number[];
  glint: boolean;
  tongue: boolean;
  /** Dead: the eye shut. */
  shut: boolean;
};

const BASE: WolfPose = {
  bx: 0, by: 0, pitch: 0, crouch: 0, stretch: 0, neck: [0, 1], tilt: 2, jaw: 0, ears: 0, hackles: 0, tail: 202, curl: -7,
  nf: [0, 0], ff: [0, 0], nh: [0, 0], fh: [0, 0], glint: false, tongue: false, shut: false,
};

// ---- The body's frame (body px before the pose).
const PIV = [31, 22] as const;
/** Where the legs leave the body, and the paws' rest columns. */
const FORE = { near: [40.4, 24.2], far: [38.8, 23.6] } as const;
const HIND = { near: [22.6, 21.4], far: [21.0, 21.0] } as const;
const PAW = { nf: 41.4, ff: 38.2, nh: 20.8, fh: 17.8 } as const;
const FORE_LEG = [5.8, 5.6] as const;
const HIND_LEG = [5.6, 5.8] as const;
/** The hock sits this far behind and above the hind paw. */
const HOCK = [-2.2, -4.4] as const;
/** The head's pivot (body px) and the tail's root. */
const HEAD = [46.6, 14.6] as const;
const TAIL_ROOT = [17.4, 17.6] as const;

const bodyTone = ramp([O, T1, T2], { cuts: [0.2, 0.6] });
/** The fur: three steps, the lit fur along the top line (the white rim is kept for the ruff's crest). */
const bodyLit = (l: Lit): number => (l.ny < -0.72 && l.d > -1.1 ? T2 : bodyTone(l));
const headLit = ramp([O, T1, T2], { cuts: [0.18, 0.56] });
const nearLeg = ramp([O, T1, T2], { cuts: [0.24, 0.66] });
const farLeg = ramp([O, T1], { cuts: [0.5] });

function frameOf(p: WolfPose) {
  const a = rad(p.pitch);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const ox = PIV[0] + p.bx;
  const oy = PIV[1] + p.crouch + p.by;
  /** Body px → frame px. */
  const to = (x: number, y: number): [number, number] => {
    const dx = x - PIV[0];
    const dy = y - PIV[1];
    return [ox + dx * ca - dy * sa, oy + dx * sa + dy * ca];
  };
  const from = (x: number, y: number): [number, number] => {
    const dx = x - ox;
    const dy = y - oy;
    return [PIV[0] + dx * ca + dy * sa, PIV[1] - dx * sa + dy * ca];
  };
  const inBody = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    return s(u, v);
  };
  // The head: tilted about its pivot, moved by `neck` (and half the stretch).
  const hx = (p.neck[0] ?? 0) + p.stretch * 0.5;
  const hy = p.neck[1] ?? 0;
  const ta = rad(p.tilt);
  const ct = Math.cos(ta);
  const st = Math.sin(ta);
  const headTo = (x: number, y: number): [number, number] => {
    const dx = x - HEAD[0];
    const dy = y - HEAD[1];
    return to(HEAD[0] + hx + dx * ct - dy * st, HEAD[1] + hy + dx * st + dy * ct);
  };
  const inHead = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    const dx = u - HEAD[0] - hx;
    const dy = v - HEAD[1] - hy;
    return s(HEAD[0] + dx * ct + dy * st, HEAD[1] - dx * st + dy * ct);
  };
  const headFrom = (x: number, y: number): [number, number] => {
    const [u, v] = from(x, y);
    const dx = u - HEAD[0] - hx;
    const dy = v - HEAD[1] - hy;
    return [HEAD[0] + dx * ct + dy * st, HEAD[1] - dx * st + dy * ct];
  };
  return { to, from, inBody, inHead, headTo, headFrom, hx, hy };
}

function paint(p: WolfPose): string[] {
  const cv = new Canvas(W, H);
  const { to, from, inBody, inHead, headTo, headFrom, hx, hy } = frameOf(p);
  const fwd = p.stretch * 0.5;
  const back = -p.stretch * 0.5;
  // ---- Legs.
  const foreLeg = (root: readonly [number, number], paw: number, f: readonly number[], shade: (l: Lit) => number, thick: number): void => {
    const [rx, ry] = to(root[0] + fwd, root[1]);
    const px = paw + (f[0] ?? 0) + fwd + p.bx;
    const py = G - 1.4 - (f[1] ?? 0);
    const k = ik(rx, ry, px - 0.6, py - 1.2, FORE_LEG[0], FORE_LEG[1], 1);
    cv.part(sdf.smooth(1, sdf.capsule(rx, ry, k.jx, k.jy, 2.3 * thick, 1.5 * thick), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.4 * thick, 1.1 * thick)), shade, { depth: 2 });
    cv.part(sdf.capsule(k.ex, k.ey + 0.2, k.ex + 2.2, k.ey + 0.9, 1.2, 1.0), shade, { depth: 1.2 });
  };
  const hindLeg = (root: readonly [number, number], paw: number, f: readonly number[], shade: (l: Lit) => number, thick: number): void => {
    const [rx, ry] = to(root[0] + back, root[1]);
    const px = paw + (f[0] ?? 0) + back + p.bx;
    const lift = f[1] ?? 0;
    const py = G - 1.4 - lift;
    // The hock folds up and back as the paw lifts.
    const hkx = px + HOCK[0] - lift * 0.35;
    const hky = py + HOCK[1] + lift * 0.15;
    const k = ik(rx, ry, hkx, hky, HIND_LEG[0], HIND_LEG[1], -1);
    cv.part(sdf.smooth(1.2, sdf.capsule(rx, ry, k.jx, k.jy, 3.4 * thick, 2.0 * thick), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.6 * thick, 1.2 * thick), sdf.capsule(k.ex, k.ey, px - 0.6, py - 0.9, 1.15 * thick, 0.95 * thick)), shade, { depth: 2.2 });
    cv.part(sdf.capsule(px - 0.8, py - 0.2, px + 1.4, py + 0.5, 1.15, 0.95), shade, { depth: 1.2 });
  };
  // ---- The tail: a chain of tapered capsules from the rump, the brush thickest past the root, a dark tip.
  const tail = (): void => {
    const [tx0, ty0] = to(TAIL_ROOT[0] + back, TAIL_ROOT[1]);
    let x = tx0;
    let y = ty0;
    let ang = p.tail - p.pitch * 0.6;
    const radii = [1.7, 2.8, 3.2, 2.8, 1.5];
    const lens = [3.4, 3.8, 3.8, 3.4];
    const segs: Sdf[] = [];
    const tips: Sdf[] = [];
    for (let i = 0; i < lens.length; i++) {
      const [nx, ny] = polar(x, y, ang, lens[i]!);
      (i < lens.length - 1 ? segs : tips).push(sdf.capsule(x, y, nx, ny, radii[i]!, radii[i + 1]!));
      x = nx;
      y = ny;
      ang += p.curl;
    }
    cv.part(sdf.smooth(1.2, ...segs), (l: Lit) => (l.ny < -0.7 && l.d > -1.1 ? T2 : l.light > 0.62 ? T2 : l.light > 0.24 ? T1 : O), { depth: 2.6 });
    cv.part(sdf.union(...tips), ramp([O, T1], { cuts: [0.55] }), { depth: 1.6, contour: O });
  };
  // ---- Behind: the far legs, the far ear, the tail.
  hindLeg(HIND.far, PAW.fh, p.fh, farLeg, 0.92);
  foreLeg(FORE.far, PAW.ff, p.ff, farLeg, 0.92);
  const earUp = (1 - p.ears) * 5.8;
  const earBack = p.ears * 4;
  cv.part(inHead(sdf.poly([[44.4, 12.6], [47.4, 11.8], [44.9 - earBack, 11.6 - earUp]])), farLeg, { depth: 1.4 });
  tail();
  // ---- The torso: haunch, loin and the deep chest; the neck to the head.
  const torso = sdf.smooth(
    2.4,
    sdf.ellipse(21.6 + back, 20.0, 5.6, 4.8, -0.08),
    sdf.capsule(24 + back, 19.2, 35.4 + fwd, 20.0, 3.3, 4.3),
    sdf.ellipse(39.2 + fwd, 21.2, 6.2, 5.9, 0.12),
  );
  const neck = sdf.capsule(40.6 + fwd, 19.4, HEAD[0] + hx - 0.4, HEAD[1] + hy + 0.6, 4.3, 3.0);
  cv.part(inBody(sdf.smooth(1.6, torso, neck)), bodyLit, { depth: 3.4, contour: O });
  // The ruff: a shaggy mane over the shoulders and neck (tufts along its crest, raised with the hackles), a pale snow
  // bib down the throat and chest.
  const up = p.hackles * 2;
  const hs = (x: number, y: number, k: number): [number, number] => [x + fwd + hx * k, y + hy * k];
  const ruff = sdf.poly([
    hs(35.8, 16.8, 0), hs(37.4, 13.4 - up * 0.6, 0), hs(38.8, 15.0, 0.1), hs(40.4, 11.8 - up, 0.2), hs(41.6, 13.6, 0.3),
    hs(43.2, 10.4 - up, 0.5), hs(44.4, 12.6, 0.6), hs(45.6, 11.6, 0.8), hs(48.8, 17.4, 0.85), hs(47.8, 19.8, 0.7),
    hs(46.8, 19.2, 0.6), hs(46.2, 22.0, 0.4), hs(45.0, 21.2, 0.3), hs(44.6, 24.4, 0.1), hs(43.2, 22.8, 0), hs(42.4, 25.8, 0),
    hs(40.8, 23.4, 0), hs(38.6, 20.6, 0),
  ]);
  const bib = sdf.capsule(48.2 + fwd + hx * 0.8, 17.4 + hy * 0.8, 43.8 + fwd, 24.8, 3.0, 1.4);
  cv.part(inBody(ruff), (l: Lit) => {
    const [u, v] = from(l.x + 0.5, l.y + 0.5);
    if (bib(u, v) < 0) return l.rim > 0.5 && l.d > -1.2 ? S1 : l.light > 0.26 ? S0 : T1;
    if (l.rim > 0.6 && l.d > -1.2) return l.ny < -0.7 ? (l.rim > 0.97 ? T3 : S0) : T2;
    return l.light > 0.58 ? T2 : l.light > 0.22 ? T1 : O;
  }, { depth: 2.6, contour: O });
  // ---- In front: the near legs (the hind's meaty thigh over the haunch).
  hindLeg(HIND.near, PAW.nh, p.nh, nearLeg, 1);
  foreLeg(FORE.near, PAW.nf, p.nf, nearLeg, 1);
  // ---- The head: the mouth (when open), the jaw, the skull and muzzle, the near ear.
  const jawA = p.jaw * 26;
  const [jpx, jpy] = [49.6, 15.4];
  const jawEnd = polar(jpx, jpy, -8 - jawA, 6);
  if (p.jaw > 0.05) {
    cv.part(inHead(sdf.poly([[jpx - 0.4, jpy - 0.6], [56.4, 14.9], [jawEnd[0] + 0.4, jawEnd[1] - 0.2]])), () => INK, { depth: 1 });
    if (p.tongue) cv.part(inHead(sdf.capsule(jpx + 1.6, jpy + 0.9, jawEnd[0] - 0.2, jawEnd[1] + 1.4, 0.8, 0.9)), () => BL, { depth: 1 });
  }
  cv.part(inHead(sdf.capsule(jpx, jpy, jawEnd[0], jawEnd[1], 1.25, 0.8)), ramp([T1, S0], { cuts: [0.5] }), { depth: 1.2, contour: O });
  const skull = sdf.smooth(1.4, sdf.ellipse(48.2, 12.8, 4.1, 3.3, -0.1), sdf.capsule(50.4, 13.2, 56.8, 14.9, 2.3, 1.35));
  cv.part(inHead(skull), (l: Lit) => {
    // The muzzle's underside and lip in snow; the brow and bridge lit.
    const [u] = headFrom(l.x + 0.5, l.y + 0.5);
    if (u > 50.4 && l.ny > 0.4 && l.d > -1.1) return S0;
    return headLit(l);
  }, { depth: 2.2, contour: O });
  cv.part(inHead(sdf.poly([[46.4, 12.2], [49.9, 11.2], [47.0 - earBack, 10.8 - earUp]])), ramp([T1, T2], { cuts: [0.45], rim: T3 }), { depth: 1.6, contour: O });
  cv.tidy({ spurs: false });
  cv.outline(O);
  // ---- Details: the inner ear, the eye under its brow, an ember mark, the nose, the fang (and its glint).
  const px = (x: number, y: number): [number, number] => {
    const [u, v] = headTo(x, y);
    return [Math.floor(u), Math.floor(v)];
  };
  const set = (pt: [number, number], col: number, only?: readonly number[]): void => {
    if (!only || only.includes(cv.get(pt[0], pt[1]))) cv.set(pt[0], pt[1], col);
  };
  set(px(47.8 - earBack * 0.5, 10.6 - earUp * 0.4), O, [T1, T2, T3]);
  set(px(47.6 - earBack * 0.5, 11.2 - earUp * 0.2), O, [T1, T2, T3]);
  const eye = px(51.0, 12.2);
  if (p.shut) set(eye, O);
  else {
    set(eye, E1);
    set([eye[0] - 1, eye[1]], E0, [T1, T2, O]);
    set([eye[0], eye[1] - 1], O, [T1, T2, T3]);
    set([eye[0] - 1, eye[1] - 1], O, [T1, T2, T3]);
  }
  set(px(57.2, 14.4), INK);
  set(px(57.2, 13.4), INK, [O]);
  if (p.jaw > 0.15) set(px(55.6, 15.8), S1);
  if (p.glint) {
    const [gx, gy] = px(55.6, 16.0);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) cv.set(gx + dx, gy + dy, dx === 0 && dy === 0 ? GL : S1);
  }
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];

/** A trot's paw: on the ground sweeping back over the first half, a lifted swing forward over the second. */
function trotFoot(u0: number, stride: number, lift: number): [number, number] {
  const u = ((u0 % 1) + 1) % 1;
  if (u < 0.5) return [stride - 2 * stride * (u / 0.5), 0];
  const s = (u - 0.5) / 0.5;
  return [-stride + 2 * stride * ease.inOut(s), Math.sin(s * Math.PI) * lift];
}

// Idle: breathing, the head low and steady, the tail swaying.
const idle = frames(6).map((t) => {
  const b = 0.5 - 0.5 * Math.cos(TAU * t);
  return paint({ ...BASE, by: b > 0.5 ? -1 : 0, crouch: 0.4 * (1 - b), neck: [0, 1 + 0.5 * b], tail: 202 + 7 * Math.sin(TAU * t), curl: -7 + 3 * Math.sin(TAU * t + 1), hackles: 0.1 * b });
});

// The prowl's trot: diagonal pairs (near fore with far hind), the head low, the tail out behind.
const move = frames(8).map((t) => {
  const s2 = Math.cos(TAU * t * 2);
  return paint({
    ...BASE, by: s2 > 0.4 ? -1 : 0, neck: [0.6, 1.6], tilt: 4, tail: 194 + 3 * Math.sin(TAU * t), curl: -5,
    nf: trotFoot(t, 4.2, 3), fh: trotFoot(t + 0.02, 4.2, 2.6), ff: trotFoot(t + 0.5, 4.2, 3), nh: trotFoot(t + 0.52, 4.2, 2.6),
  });
});

// The lope: a gallop (extended suspension, fore support, gathered, hind push), the body stretching and gathering, the
// head reaching, the tail streaming flat behind.
const RUN: Key<WolfPose>[] = [
  { at: 0, pose: { stretch: 3.4, by: -1, pitch: 0, nf: [6.4, 3], ff: [7.6, 4.2], nh: [-6.4, 2.6], fh: [-5.2, 1.8], tail: 180, curl: -3, neck: [1.4, 0.6], tilt: 2, ears: 0.5 } },
  { at: 0.25, pose: { stretch: 0.4, by: 0, pitch: 4, nf: [1.4, 0], ff: [3, 0.4], nh: [-1, 4.6], fh: [0.4, 3.6], tail: 176, curl: -2, neck: [1, 1.4], tilt: 5 } },
  { at: 0.5, pose: { stretch: -2.6, by: -1, pitch: -1, nf: [-3.8, 3.8], ff: [-2.6, 3.2], nh: [4.2, 2.6], fh: [5.2, 2], tail: 170, curl: 0, neck: [0.4, 0.8], tilt: 2 } },
  { at: 0.75, pose: { stretch: 0.2, by: 0, pitch: -3, nf: [3, 4.6], ff: [4.4, 4], nh: [-0.6, 0], fh: [0.8, 0], tail: 174, curl: -2, neck: [1, 0.2], tilt: 0 } },
];
const run = sample({ ...BASE, ears: 0.5 }, RUN, frames(8), { period: 1 }).map(paint);

// The crouch (9 frames): down on the forelegs, the hindquarters gathered, the hackles rising, the head low and the lips
// drawn back; the fang glint on the last frame.
const WINDUP: Key<WolfPose>[] = [
  { at: 0, pose: {} },
  { at: 0.35, pose: { crouch: 2.6, pitch: 6, neck: [1, 3.2], tilt: 8, hackles: 0.6, ears: 0.4, jaw: 0.18, tail: 206, curl: -4, nf: [1, 0], nh: [-1.2, 0], fh: [-1.6, 0] }, ease: ease.out },
  { at: 0.75, pose: { crouch: 4.8, pitch: 5, stretch: -1, neck: [0.6, 4.2], tilt: 10, hackles: 1, ears: 0.6, jaw: 0.34, tail: 210, curl: -2, nf: [1.6, 0], ff: [0.6, 0], nh: [1.6, 0], fh: [1.2, 0] }, ease: ease.inOut },
  { at: 1, pose: { crouch: 5.2, pitch: 5, neck: [0.8, 4.4], jaw: 0.42, glint: true }, ease: ease.out },
];
const windup = sample(BASE, WINDUP, frames(9, true)).map(paint);

// The leap (5 frames over the flight): the launch off the hind legs, stretched out at the apex (forelegs reaching, jaws
// agape), coming down with the forelegs reaching for the ground, the touchdown.
const attack = [
  paint({ ...BASE, stretch: 3, pitch: -9, by: -1, nf: [6, 6], ff: [5, 6.6], nh: [-6, 0.6], fh: [-5.4, 0.2], neck: [2, -0.4], tilt: -6, jaw: 0.6, ears: 1, hackles: 0.6, tail: 176, curl: -2 }),
  paint({ ...BASE, stretch: 5, pitch: -2, by: -2, nf: [9, 5.4], ff: [8.2, 6], nh: [-8, 3.2], fh: [-7.4, 2.6], neck: [2.6, 0], tilt: 0, jaw: 0.95, tongue: true, ears: 1, hackles: 0.4, tail: 172, curl: 0 }),
  paint({ ...BASE, stretch: 4.4, pitch: 5, by: -2, nf: [8.4, 2.8], ff: [7.4, 3.4], nh: [-6.4, 4.2], fh: [-5.4, 3.6], neck: [2.6, 1.4], tilt: 6, jaw: 1, tongue: true, ears: 1, hackles: 0.3, tail: 176, curl: -2 }),
  paint({ ...BASE, stretch: 2.4, pitch: 7, by: -1, nf: [6.4, 0.6], ff: [5.4, 1.2], nh: [-3.4, 4], fh: [-2.4, 3.4], neck: [2.2, 2], tilt: 8, jaw: 0.8, ears: 0.9, tail: 182, curl: -3 }),
  paint({ ...BASE, stretch: 0.6, pitch: 6, crouch: 2, nf: [4.4, 0], ff: [3.4, 0], nh: [-1, 2.4], fh: [0, 1.8], neck: [1.6, 2.4], tilt: 8, jaw: 0.5, ears: 0.8, tail: 190, curl: -4 }),
];

// The skid: braced on the forelegs, the rump down, sliding out of the landing; then up on guard, hackles still raised.
const RECOVER: Key<WolfPose>[] = [
  { at: 0, pose: { crouch: 3.6, pitch: 5, nf: [5, 0], ff: [6, 0], nh: [-2, 0], fh: [-1, 0], neck: [0.6, 2], tilt: 4, jaw: 0.3, tail: 188, curl: -3, ears: 0.6, hackles: 0.5 } },
  { at: 0.3, pose: { crouch: 4.2, pitch: -4, nf: [6.4, 0], ff: [7.4, 0], nh: [1.2, 0], fh: [2.2, 0], neck: [-0.8, 0.4], tilt: -4, jaw: 0.15, tail: 196, curl: -4 }, ease: ease.out },
  { at: 0.65, pose: { crouch: 2, pitch: -1, nf: [2.6, 0], ff: [3.2, 0], nh: [0.4, 0], fh: [0.8, 0], neck: [-0.2, 1.2], tilt: 0, jaw: 0, ears: 0.3 }, ease: ease.inOut },
  { at: 1, pose: { crouch: 0.8, pitch: 2, nf: [0.6, 0], ff: [0.4, 0], nh: [0, 0], fh: [0, 0], neck: [0.4, 2], tilt: 4, ears: 0.2, hackles: 0.4, tail: 204, curl: -6 }, ease: ease.inOut },
];
const recover = sample(BASE, RECOVER, frames(6, true)).map(paint);

// Struck: rocked back, ears flat, a yelp; then gathering itself.
const hurt = [
  paint({ ...BASE, bx: -1, pitch: -6, crouch: 1, neck: [-1.6, -0.6], tilt: -10, ears: 1, jaw: 0.5, tail: 214, curl: -9, nf: [1.2, 1.6], ff: [0.4, 0] }),
  paint({ ...BASE, bx: -0.5, pitch: 2, crouch: 1.6, neck: [-0.4, 1.4], tilt: 2, ears: 0.6, jaw: 0.1, tail: 208 }),
];

// Death: it rears from the blow, the legs buckle, it slumps and rolls onto its side, the head down, the eye shut.
const DEATH: Key<WolfPose>[] = [
  { at: 0, pose: { pitch: -8, neck: [-1.6, -1.2], tilt: -14, jaw: 0.6, ears: 1, tail: 214 } },
  { at: 0.3, pose: { crouch: 3.6, pitch: 4, nf: [2, 0], ff: [-1, 0], nh: [-2, 0], fh: [1, 0], neck: [0, 3], tilt: 10, jaw: 0.3 }, ease: ease.out },
  { at: 0.6, pose: { crouch: 6.6, pitch: 2, nf: [4, 1.6], ff: [2, 2], nh: [-4, 1.6], fh: [-2, 1.6], neck: [1.6, 5.4], tilt: 20, tail: 200, curl: -3 }, ease: ease.in },
  { at: 1, pose: { crouch: 8.2, pitch: 0, nf: [7, 2.2], ff: [5, 1.4], nh: [-7, 2], fh: [-5, 1.2], neck: [2.4, 7.6], tilt: 26, jaw: 0.25, tail: 186, curl: -1, shut: true }, ease: ease.out },
];
const death = sample(BASE, DEATH, frames(6, true)).map(paint);

const clips: Record<string, Clip> = { idle, move, run, windup, attack, recover, hurt, death };

const sheet: GridSheet = { id: 'hearts-duskwolf', palette, frameW: W, frameH: H, clips };

export default sheet;
