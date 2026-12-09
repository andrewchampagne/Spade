/**
 * Hornowl (P3-HE-T05, ♥ flitter L, 22×22 hurtbox, a wingspan of ≈ 56 px; the user: "mostly beast focused ... not many
 * flyers"): a great horned owl of the Heartwood. A big round head with two tall ear tufts (the horns), a pale face disc
 * ruffed in dark teal with two ember eyes under a scowling brow and a small hooked beak, a barrel of a body with a pale
 * barred bib, short feathered legs and ember-tipped talons (the near foot's: the part that strikes reads), a short fan of a tail, and great broad wings with fingered
 * primaries, their leading edges catching the light in snow. Teal plumage (cool against the warm sunset forest),
 * outlined in the deepest violet. 64×48 frames, facing right, the body's centre on the frame's centre column (32), the
 * talons on row 37: the brain's view sits the frame 10 px low, so the wings beat above and below the body.
 *
 * Each frame is painted from a pose (`OwlPose`) with the animation kit (`assets/core/animkit.ts`): the far wing behind
 * (a shade darker), the tail, the body and the head in body space (pitching about the pivot; the head tilting about the
 * neck), the legs and talons, then the near wing over the body: an arm to the wrist, a broad trailing edge and five
 * primaries fanned from the wrist, each its own feather. Then the 1-px outline, the eyes, the brow, the beak and the
 * glint on top.
 * Clips, fitted to the brain's stages (120 Hz; the def's fps): idle 8 (the glide: slow, deep wingbeats, a bob), move 8
 * (quicker beats), windup 9 (the flare: wings thrown up and wide, the body reared back, the tufts up, the talons
 * forward; the eye glint on the last frame, from tick 57 of 60), attack 4 (the dive, looped: wings swept back, talons
 * thrust forward), recover 8 (the climb, looped: heavy labouring beats, the legs hanging), hurt 2, death 6 (the wings
 * crumple and it tumbles). 11 colours: `HEARTS` teal ×3, violet ×2, snow ×2, ember ×2, the sky's gold + the universal
 * glint. Drawn new.
 */
import { HEARTS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, polar, rad, ramp, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 64;
const H = 48;
const r = HEARTS.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('violet', 0), c('teal', 0), c('teal', 1), c('teal', 2), c('snow', 0), c('snow', 1), c('ember', 0), c('ember', 1),
  c('sky', 5), c('violet', 1), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const T0 = 2;
const T1 = 3;
const T2 = 4;
const S0 = 5;
const S1 = 6;
const E0 = 7;
const E1 = 8;
const SK = 9;
const V1 = 10;
const GL = 11;

/** One wing: its angle from the shoulder (polar degrees, before the body's pitch), length (px), finger fan (degrees). */
export type Wing = readonly number[];

export type OwlPose = {
  /** Whole-body offset (px); the tilt about the pivot (degrees, + head forward and down). */
  bx: number;
  by: number;
  pitch: number;
  /** Near and far wings: [angle, length, fan]. */
  near: Wing;
  far: Wing;
  /** The head's offset (body px) and tilt about the neck (degrees, + chin down). */
  head: readonly number[];
  tilt: number;
  /** The ear tufts raised (0–1). */
  tufts: number;
  /** The talons: [forward, down] from tucked (px, body space). */
  legs: readonly number[];
  /** Talons spread open (0–1). */
  grip: number;
  /** The tail fan's angle (polar degrees) and spread (0–1). */
  tail: number;
  fan: number;
  glint: boolean;
  /** Eyes shut (struck, dead). */
  shut: boolean;
};

const BASE: OwlPose = {
  bx: 0, by: 0, pitch: 0, near: [160, 24, 40], far: [148, 21, 34], head: [0, 0], tilt: 0, tufts: 0.5, legs: [0, 0], grip: 0,
  tail: 196, fan: 0.4, glint: false, shut: false,
};

// ---- The body's frame (body px before the pose).
const PIV = [32, 28] as const;
const NECK = [35, 24] as const;
const SHOULDER = { near: [30.4, 24.6], far: [34.2, 23.2] } as const;
const TAIL = [24.4, 30.6] as const;
const HIP = [32.6, 33.4] as const;

const plume = ramp([O, T0, T1], { cuts: [0.14, 0.42] });
const plumeLit = (l: Lit): number => (l.ny < -0.72 && l.d > -1.1 ? T2 : plume(l));
const flightNear = ramp([O, T0, T1], { cuts: [0.14, 0.5] });
const covertNear = ramp([T0, T1, T2], { cuts: [0.2, 0.5] });
const wingFar = ramp([O, T0], { cuts: [0.42] });
const disc = ramp([T1, T2], { cuts: [0.3] });
const bib = ramp([T2, S0], { cuts: [0.75] });

function frameOf(p: OwlPose) {
  const a = rad(p.pitch);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const ox = PIV[0] + p.bx;
  const oy = PIV[1] + p.by;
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
  const hx = p.head[0] ?? 0;
  const hy = p.head[1] ?? 0;
  const ta = rad(p.tilt);
  const ct = Math.cos(ta);
  const st = Math.sin(ta);
  const headTo = (x: number, y: number): [number, number] => {
    const dx = x - NECK[0];
    const dy = y - NECK[1];
    return to(NECK[0] + hx + dx * ct - dy * st, NECK[1] + hy + dx * st + dy * ct);
  };
  const inHead = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    const dx = u - NECK[0] - hx;
    const dy = v - NECK[1] - hy;
    return s(NECK[0] + dx * ct + dy * st, NECK[1] - dx * st + dy * ct);
  };
  return { to, inBody, inHead, headTo };
}

/**
 * A wing in frame space from its shoulder: the flight feathers (secondaries along the arm, swept back to a scalloped
 * trailing edge; five primaries fanned from the wrist), one part so the edge reads as feather tips; then the coverts
 * along the leading edge on top (lighter, the snow rim, a dark line where they lie over the flight feathers).
 */
function wing(cv: Canvas, root: readonly [number, number], w: Wing, pitch: number, flight: (l: Lit) => number, coverts: ((l: Lit) => number) | null): void {
  const ang = (w[0] ?? 160) - pitch;
  const len = w[1] ?? 24;
  const fan = w[2] ?? 40;
  // The leading edge is the perpendicular that faces up; the feathers sweep the other way.
  const s = Math.cos(rad(ang)) <= 0 ? -1 : 1;
  const lead = ang + s * 90;
  const trail = lead + 180;
  const [rx, ry] = root;
  const wr = polar(rx, ry, ang, len * 0.45);
  const chord = 4.6 + len * 0.22;
  const parts: Sdf[] = [sdf.capsule(rx, ry, wr[0], wr[1], 3.8, 3.2)];
  for (let i = 0; i < 5; i++) {
    const k = i / 4;
    const b = [rx + (wr[0] - rx) * (0.1 + 0.9 * k), ry + (wr[1] - ry) * (0.1 + 0.9 * k)] as const;
    const d = trail + s * (10 + 22 * k);
    const t = polar(b[0], b[1], d, chord * (0.82 + 0.2 * k));
    parts.push(sdf.capsule(b[0], b[1], t[0], t[1], 2.4, 1.7));
  }
  const lens = [1, 0.97, 0.9, 0.8, 0.7];
  for (let k = 0; k < 5; k++) {
    const fa = ang + s * 6 - s * (k / 4) * fan;
    const b = polar(wr[0], wr[1], trail, k * 0.7);
    const t = polar(b[0], b[1], fa, len * 0.56 * lens[k]!);
    parts.push(sdf.capsule(b[0], b[1], t[0], t[1], 2.4, 1.3));
  }
  cv.part(sdf.union(...parts), flight, { depth: 2.2 });
  if (!coverts) return;
  const r1 = polar(rx, ry, lead, 0.8);
  const w1 = polar(wr[0], wr[1], lead, 0.6);
  const h1 = polar(w1[0], w1[1], ang + s * 4, len * 0.2);
  cv.part(sdf.smooth(1.2, sdf.capsule(r1[0], r1[1], w1[0], w1[1], 3.4, 2.8), sdf.capsule(w1[0], w1[1], h1[0], h1[1], 2.6, 1.5)), coverts, { depth: 2, contour: O });
}

function paint(p: OwlPose): string[] {
  const cv = new Canvas(W, H);
  const { to, inBody, inHead, headTo } = frameOf(p);
  // ---- Behind: the far wing, the tail.
  wing(cv, to(SHOULDER.far[0], SHOULDER.far[1]), p.far, p.pitch, wingFar, null);
  {
    const [tx, ty] = to(TAIL[0], TAIL[1]);
    const ang = p.tail - p.pitch;
    const spread = 10 + 16 * p.fan;
    const a = polar(tx, ty, ang - spread, 9);
    const b = polar(tx, ty, ang, 10);
    const d = polar(tx, ty, ang + spread, 9);
    cv.part(sdf.smooth(1, sdf.poly([[tx, ty - 2.4], a, b, d, [tx, ty + 2.4]]), sdf.circle(tx, ty, 2.6)), ramp([O, T0, T1], { cuts: [0.2, 0.6] }), { depth: 1.6 });
  }
  // ---- The body: a barrel, the belly round under it; the far leg behind.
  const legRoot = to(HIP[0], HIP[1]);
  const legEnd = to(HIP[0] + 0.6 + (p.legs[0] ?? 0), HIP[1] + 3.6 + (p.legs[1] ?? 0));
  const talons = (ex: number, ey: number, s: (l: Lit) => number, dx: number): void => {
    cv.part(sdf.capsule(legRoot[0] + dx, legRoot[1], ex + dx, ey, 2.4, 1.8), s, { depth: 1.6 });
    const g = p.grip;
    for (const [k, fa] of [[0, -20 - 30 * g], [1, -70], [2, -130 + 25 * g]] as const) {
      const [fx, fy] = polar(ex + dx, ey + 0.6, fa - p.pitch, 2.2 + 0.6 * g + (k === 1 ? 0.4 : 0));
      cv.part(sdf.capsule(ex + dx, ey + 0.6, fx, fy, 0.9, 0.5), dx === 0 ? ramp([V1, E0], { cuts: [0.45] }) : ramp([O, V1], { cuts: [0.5] }), { depth: 1 });
    }
  };
  talons(legEnd[0], legEnd[1], ramp([O, T0], { cuts: [0.5] }), -2.4);
  const body = sdf.smooth(3, sdf.ellipse(31.4, 28.4, 8.6, 7.6, -0.3), sdf.ellipse(32.4, 31.2, 6.8, 4.8), sdf.capsule(33, 26, NECK[0], NECK[1] - 1, 6, 5.4));
  cv.part(inBody(body), plumeLit, { depth: 4.2 });
  // The pale bib down the chest, barred.
  cv.part(inBody(sdf.ellipse(36.4, 28.6, 3.4, 4.8, -0.35)), bib, { depth: 1.6, onPaint: true });
  for (const [y0, x0, n] of [[27.2, 35.2, 3], [29.8, 34.8, 3], [32.2, 34.6, 2]] as const)
    for (let i = 0; i < n; i++) {
      const [bx, by] = to(x0 + i * 1.2, y0 + i * 0.35);
      if ([T2, S0].includes(cv.get(Math.floor(bx), Math.floor(by)))) cv.set(Math.floor(bx), Math.floor(by), T0);
    }
  // ---- The near leg and its talons.
  talons(legEnd[0], legEnd[1], ramp([O, T0, T1], { cuts: [0.25, 0.6] }), 0);
  // ---- The head: a big round skull, the tufts, the pale face disc.
  const tuft = (rootX: number, tipX: number, tipY: number, w0: number): Sdf => {
    const lift = (p.tufts - 0.5) * 3;
    return sdf.poly([[rootX - w0, 16.4], [rootX + w0, 15.6], [tipX + lift * 0.3, tipY - lift]]);
  };
  cv.part(inHead(tuft(32.6, 29.8, 9.6, 2.2)), ramp([O, T0, T1], { cuts: [0.25, 0.6] }), { depth: 1.4 });
  cv.part(inHead(sdf.circle(36.2, 19.8, 6.8)), plumeLit, { depth: 3.4 });
  cv.part(inHead(tuft(39.6, 41.2, 9.0, 2.0)), ramp([T0, T1, T2], { cuts: [0.3, 0.65] }), { depth: 1.4, contour: O });
  cv.part(inHead(sdf.ellipse(38.4, 20.8, 4.8, 4.6)), disc, { depth: 2, contour: O });
  // ---- In front: the near wing.
  wing(cv, to(SHOULDER.near[0], SHOULDER.near[1]), p.near, p.pitch, flightNear, (l) => (l.rim > 0.5 && l.d > -1.1 ? S0 : covertNear(l)));
  cv.tidy({ spurs: false });
  cv.outline(O);
  // ---- Details: the eyes (ember, or shut), the scowling brow, the beak, the glint.
  const at = (x: number, y: number): [number, number] => {
    const [u, v] = headTo(x, y);
    return [Math.floor(u), Math.floor(v)];
  };
  const eyes = [at(36.4, 19.6), at(40.0, 19.6)];
  for (const [ex, ey] of eyes) {
    if (p.shut) {
      cv.set(ex, ey + 1, O).set(ex + 1, ey + 1, O);
    } else {
      cv.set(ex, ey, E1).set(ex + 1, ey, SK).set(ex, ey + 1, E0).set(ex + 1, ey + 1, E1);
    }
  }
  // The brows: a pale V over the eyes, down to the beak; the beak; the white throat under it.
  const [l0, r0] = eyes as [[number, number], [number, number]];
  const pale = (x: number, y: number, col: number): void => {
    if (cv.get(x, y) !== 0) cv.set(x, y, col);
  };
  pale(l0[0] - 1, l0[1] - 1, S0);
  pale(l0[0], l0[1] - 1, S0);
  pale(l0[0] + 1, l0[1] - 1, S1);
  pale(l0[0] + 2, l0[1], S1);
  pale(r0[0] - 1, r0[1], S1);
  pale(r0[0], r0[1] - 1, S1);
  pale(r0[0] + 1, r0[1] - 1, S0);
  pale(r0[0] + 2, r0[1] - 2, S0);
  const bk = at(38.6, 22.4);
  cv.set(bk[0], bk[1], V1).set(bk[0], bk[1] + 1, V1).set(bk[0] + 1, bk[1] + 1, O);
  for (const [dx, dy] of [[-1, 3], [0, 3], [1, 3], [0, 2], [-1, 2]] as const) pale(bk[0] + dx, bk[1] + dy, S1);
  if (p.glint) {
    const [X, Y] = r0;
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : S1);
  }
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];

/** A wingbeat at phase u (0–1): the wings sweep from `up` to `down` and back, the fan opening on the downstroke. */
function beat(u: number, up: number, down: number, len: number): { near: Wing; far: Wing; by: number } {
  const k = 0.5 - 0.5 * Math.cos(TAU * u);
  const a = up + (down - up) * k;
  const fan = 30 + 22 * Math.sin(Math.PI * k);
  return { near: [a, len, fan], far: [a - 14, len - 3, fan - 6], by: Math.round(-1.4 * Math.sin(TAU * u)) };
}

// The glide: slow, deep beats, a little bob, the tail spread, the head steady.
const idle = frames(8).map((t) => paint({ ...BASE, ...beat(t, 128, 214, 26), head: [0, 0.4 * Math.sin(TAU * t)] }));

// Quicker, shorter beats when it repositions.
const move = frames(8).map((t) => paint({ ...BASE, ...beat(t, 138, 210, 25), pitch: 6, fan: 0.3 }));

// The flare (9 frames): the wings thrown up and wide (near up and back, far up and forward), the body reared back,
// the tufts up, the talons forward and opening; the eye glint on the last frame.
const FLARE: Key<OwlPose>[] = [
  { at: 0, pose: { near: [170, 24, 36], far: [158, 21, 30], pitch: 0 } },
  { at: 0.3, pose: { near: [146, 26, 52], far: [104, 22, 44], pitch: -8, tufts: 0.8, legs: [1.2, 0.4], tail: 206, fan: 0.7, head: [0, -0.6] }, ease: ease.out },
  { at: 0.7, pose: { near: [128, 27, 66], far: [64, 23, 56], pitch: -14, tufts: 1, legs: [2.4, 0.6], grip: 0.8, tail: 214, fan: 1, head: [0.4, -1] }, ease: ease.inOut },
  { at: 1, pose: { near: [124, 27, 70], far: [58, 23, 58], pitch: -15, tufts: 1, legs: [2.6, 0.6], grip: 1, tail: 216, fan: 1, head: [0.4, -1] }, ease: ease.out },
];
const windup = sample(BASE, FLARE, frames(9, true)).map((p, i) => paint({ ...p, glint: i === 8 }));

// The dive (4 frames, looped): wings swept back and half folded, a flutter at their tips, the body pitched forward,
// the talons thrust out ahead and open.
const attack = frames(4).map((t) => {
  const f = Math.sin(TAU * t);
  return paint({ ...BASE, pitch: 14, near: [186 + 4 * f, 22, 22 + 4 * f], far: [176 + 4 * f, 19, 18], tufts: 0.2, legs: [4.4, 1.2], grip: 1, tail: 182, fan: 0.1, head: [0.6, 0.4], tilt: -10 });
});

// The climb (8 frames, looped): big, heavy, labouring beats, the body upright, the legs hanging.
const recover = frames(8).map((t) => paint({ ...BASE, ...beat(t, 112, 214, 26), pitch: -12, legs: [-0.6, 2.2], grip: 0.3, tufts: 0.4, tail: 222, fan: 0.6 }));

// Struck: jolted, the wings flung up, the head back, eyes squeezed; then it steadies.
const hurt = [
  paint({ ...BASE, bx: -1, pitch: -10, near: [120, 24, 50], far: [96, 21, 40], head: [-0.6, -0.4], tilt: 12, tufts: 0.1, shut: true, legs: [0, 1.4] }),
  paint({ ...BASE, pitch: -4, near: [150, 24, 40], far: [130, 21, 34], tufts: 0.3 }),
];

// Death: the wings crumple, it pitches forward and tumbles, eyes shut, the tufts flat.
const DEATH: Key<OwlPose>[] = [
  { at: 0, pose: { pitch: -10, near: [118, 24, 50], far: [92, 21, 40], tilt: 14, tufts: 0, shut: true, legs: [0, 1.4] } },
  { at: 0.35, pose: { pitch: 20, near: [200, 22, 30], far: [70, 20, 36], by: 1, legs: [1, 2], grip: 0.6 }, ease: ease.out },
  { at: 0.7, pose: { pitch: 48, near: [236, 20, 18], far: [40, 18, 24], by: 3, legs: [2, 1], tail: 150, fan: 0.2 }, ease: ease.in },
  { at: 1, pose: { pitch: 72, near: [250, 19, 12], far: [20, 17, 16], by: 4, bx: 2, legs: [2.4, 0.4], grip: 0, tail: 130, fan: 0 }, ease: ease.out },
];
const death = sample(BASE, DEATH, frames(6, true)).map(paint);

const clips: Record<string, Clip> = { idle, move, windup, attack, recover, hurt, death };

const sheet: GridSheet = { id: 'hearts-hornowl', palette, frameW: W, frameH: H, clips };

export default sheet;
