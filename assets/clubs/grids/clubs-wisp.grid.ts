/**
 * Wisp (DESIGN_BIBLE §13.2, S 12×12; P3-AN-T06 re-animated on the kit): a little flame of cyan light under a dark cowl,
 * one amber eye in the hood's opening; the flame licks up out of the hood's back in two tongues. 24×26 frames, facing
 * right; the bulb's bottom outline is the frame's bottom row (the body origin), the tongues rise above the hitbox.
 *
 * Each frame is painted from a pose (`WispPose`) with the animation kit: the flame is a bulb and two tapered tongues
 * (a travelling wave runs up them), shaded as light (hottest low in the bulb, cooling to the tips), its heat tweening
 * cyan → embers → doused stone; the cowl is drawn over it (lit by the flame at its hem), the opening dark, the eye on
 * top. Clips (the def's fps set their timing to the brain's): idle 8 (the tongues lick, the bulb breathes, a blink),
 * move 8 (the flame streams back), windup 6 (the douse: the flame gutters down and cools to stone as it coils back, the
 * eye blazing: only the eye shows), attack 4 (the doused dive, a smoke tongue streaming back), recover 8 (it relights
 * in a flare, then hovers dazed, the flame lolling, the eye squinting), hurt 2 (the flame blown back), death 6 (it flares,
 * bursts into tongues and fragments; the empty cowl falls with the eye's ember). 16 colours: `CLUBS` void ×2, stone ×3,
 * moss ×4, biolume ×2, amber ×3 + white.
 */
import { CLUBS } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, rad, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 24;
const H = 26;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 1), c('void', 0),
  c('stone', 0), c('stone', 1), c('stone', 2),
  c('moss', 0), c('moss', 1), c('moss', 2), c('moss', 3),
  c('biolume', 0), c('biolume', 1), '#ffffff',
  c('amber', 1), c('amber', 2), c('amber', 3),
];
const O = 1;
const V0 = 2;
const S0 = 3;
const S1 = 4;
const S2 = 5;
const M0 = 6;
const M1 = 7;
const M2 = 8;
const M3 = 9;
const B0 = 10;
const B1 = 11;
const WH = 12;
const A1 = 13;
const A2 = 14;
const A3 = 15;
/** The flame's tones, doused → white-hot. */
const TONES = [S0, S1, M0, M1, M2, M3, B0, B1, WH] as const;
const LIT = new Set([M2, M3, B0, B1, WH]);
const FLAME = new Set([M0, M1, M2, M3, B0, B1, WH]);

export type WispPose = {
  /** Bulb offset (px), radius and vertical squash. */
  bx: number;
  by: number;
  r: number;
  sy: number;
  /** The tongues: length (1 = full), lean (degrees back from upright), wave phase (rad) and amplitude (px). */
  tail: number;
  lean: number;
  wave: number;
  amp: number;
  /** Heat 1 lit … 0 doused; flare 0–1 pushes it white (relight, hurt, death). */
  heat: number;
  flare: number;
  /** The eye: 3 blazing, 2 open, 1 squint, 0 shut. */
  eye: number;
};

const BASE: WispPose = { bx: 0, by: 0, r: 5.4, sy: 1, tail: 1, lean: 20, wave: 0, amp: 1.8, heat: 1, flare: 0, eye: 2 };

const BULB = { cx: 12, cy: 19.5 };
const TAIL_LEN = 11;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** A tapered tongue from (x, y): `len` px along `lean` (degrees back from up; back = −x), a wave growing to the tip. */
function tongue(x: number, y: number, len: number, lean: number, wave: number, amp: number, r0: number): Sdf {
  const a = rad(lean);
  const dx = -Math.sin(a);
  const dy = -Math.cos(a);
  const pts: [number, number, number][] = [];
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const w = amp * Math.sin(wave + s * 5) * s;
    pts.push([x + dx * len * s + Math.cos(a) * w, y + dy * len * s - Math.sin(a) * w, r0 * (1 - s) ** 1.15 + 0.3]);
  }
  const caps: Sdf[] = [];
  for (let i = 1; i < pts.length; i++) caps.push(sdf.capsule(pts[i - 1]![0], pts[i - 1]![1], pts[i]![0], pts[i]![1], pts[i - 1]![2], pts[i]![2]));
  return sdf.union(...caps);
}

/** The flame's shader: emissive, hottest at a core low in the bulb, cooling with depth to the edges and tips. */
const flameShade = (p: WispPose, core: readonly [number, number]) => (l: Lit): number => {
  const dist = Math.hypot(l.x + 0.5 - core[0], l.y + 0.5 - core[1]);
  const inner = 1 - clamp01(dist / (p.r * 1.3));
  const v = clamp01(0.55 * l.z + 0.45 * inner + p.flare * 0.45);
  if (p.heat < 0.35 && l.rim > 0.6 && l.d > -1.1) return S2;
  const base = Math.round(4 * p.heat);
  const span = 2 + 3 * p.heat;
  const i = Math.min(8, base + Math.floor(v * span * 0.999) + (p.flare > 0.7 ? 1 : 0));
  // White only in a small core (a flare widens it).
  return TONES[i === 8 && dist > 1.8 + p.flare * 6 ? 7 : i]!;
};

/** The cowl: a hood over the bulb's top-front, its point trailing up-back; `opening` is its face. */
function cowl(hx: number, hy: number, rr: number, hem: number): { hood: Sdf; opening: Sdf } {
  const dome = sdf.above(sdf.circle(hx, hy, rr * 0.7), hem);
  const peak = sdf.capsule(hx - 1.0, hy - rr * 0.55, hx - 3.1, hy - rr * 0.98, 1.4, 0.5);
  return { hood: sdf.smooth(1.2, dome, peak), opening: sdf.ellipse(hx + rr * 0.42, hy + 0.4, 1.7, 2.1) };
}

function eyeAt(cv: Canvas, x: number, y: number, eye: number): void {
  const X0 = Math.floor(x);
  const Y0 = Math.floor(y);
  if (eye >= 2.5) {
    cv.set(X0, Y0, A3).set(X0 - 1, Y0, A3).set(X0 - 1, Y0 + 1, A1);
  } else if (eye >= 1.5) cv.set(X0, Y0, A3).set(X0 - 1, Y0, A2);
  else if (eye >= 0.5) cv.set(X0, Y0, A2);
  else cv.set(X0, Y0, A1).set(X0 - 1, Y0, A1);
}

function paint(p: WispPose): string[] {
  const cv = new Canvas(W, H);
  const cx = BULB.cx + p.bx;
  const cy = BULB.cy + p.by;
  const ry = p.r * p.sy;
  const bulb = sdf.ellipse(cx, cy, p.r, ry);
  const L = TAIL_LEN * p.tail;
  const flame = sdf.smooth(
    1.8,
    bulb,
    tongue(cx - 1.8, cy - ry * 0.45, L, p.lean, p.wave, p.amp, p.r * 0.78),
    tongue(cx + 0.2, cy - ry * 0.8, L * 0.55, p.lean + 14, p.wave + 2.1, p.amp * 0.8, p.r * 0.5),
  );
  const core = [cx - 1.0, cy + 1.8] as const;
  cv.part(flame, flameShade(p, core), { depth: 2.6 });
  // The cowl over it: an internal line where it overlaps the flame, its hem lit by the flame below.
  const hx = cx + 1.4;
  const hy = cy - 1.4;
  const { hood, opening } = cowl(hx, hy, p.r, cy + 0.9);
  cv.part(sdf.sub(hood, opening), (l) => (l.rim > 0.6 && l.d > -1.1 ? S2 : l.light > 0.62 ? S1 : S0), { depth: 2.5, contour: O });
  cv.fill(sdf.inter(opening, sdf.union(hood, flame)), V0);
  if (p.heat > 0.4)
    for (let y = 0; y < H - 1; y++)
      for (let x = 0; x < W; x++) {
        const v = cv.get(x, y);
        if ((v === S0 || v === S1 || v === O) && hood(x + 0.5, y + 0.5) < 0 && LIT.has(cv.get(x, y + 1))) cv.set(x, y, M1);
      }
  cv.tidy({ spurs: false });
  cv.outline(O, { pick: (nb) => (FLAME.has(nb) ? M0 : O) });
  eyeAt(cv, hx + p.r * 0.5, hy, p.eye);
  return cv.rows();
}

// ---- Death: it flares, bursts into tongues, scatters in fragments; the empty cowl falls with the eye's ember.
function rag(cv: Canvas, x: number, y: number, tilt: number): void {
  const shape = sdf.smooth(1, sdf.ellipse(x, y, 2.8, 1.6, rad(tilt)), sdf.capsule(x - 1.5, y - 0.8, x - 3.6, y - 2.2, 1.1, 0.5));
  cv.part(shape, (l) => (l.light > 0.62 ? S1 : S0), { depth: 1.5 });
}

function burst(stage: number): string[] {
  const cv = new Canvas(W, H);
  const cx = BULB.cx;
  const cy = BULB.cy - 1;
  const hot: WispPose = { ...BASE, flare: 0.7 - stage * 0.2 };
  const sh = flameShade(hot, [cx, cy]);
  if (stage === 1) {
    const arms: Sdf[] = [sdf.circle(cx, cy, 3.2)];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 - Math.PI / 2 + 0.3;
      const len = i % 2 ? 6.5 : 8.5;
      arms.push(sdf.capsule(cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len * 0.9, 2.1, 0.5));
    }
    cv.part(sdf.smooth(1.2, ...arms), sh, { depth: 3 });
    cv.outline(M0);
    rag(cv, cx - 1, cy - 8.5, -10);
  } else {
    const n = stage === 2 ? 6 : stage === 3 ? 5 : 4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2 + stage * 0.4;
      const d = 4.5 + stage * 1.8;
      const rr = stage === 2 ? 1.7 : stage === 3 ? 1.1 : 0.5;
      const x = cx + Math.cos(a) * d;
      const y = cy + Math.sin(a) * d * 0.85 - (stage - 2);
      if (stage < 4) cv.part(sdf.circle(x, y, rr), (l) => (l.z > 0.5 ? (stage === 2 ? B0 : M3) : stage === 2 ? M3 : M2), { depth: 1.2 });
      else cv.set(Math.floor(x), Math.floor(y), M1);
    }
    cv.outline(M0, { skip: new Set([M1]) });
    rag(cv, cx - 2, cy - 6 + (stage - 2) * 3.5, 15 + stage * 12);
  }
  cv.outline(O, { skip: new Set([M0, M1]) });
  // The eye's ember, dropping.
  const ey = cy - 1 + (stage - 1) * 2.5;
  cv.set(cx + 3, Math.floor(ey), stage < 3 ? A3 : stage < 4 ? A2 : A1);
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
const idle = frames(8).map((t, i) =>
  paint({ ...BASE, r: 5.4 + 0.2 * Math.sin(TAU * t), tail: 1 + 0.07 * Math.sin(TAU * t + 1), lean: 18 + 5 * Math.sin(TAU * t), wave: TAU * t, eye: i === 6 ? 1 : 2 }),
);
const move = frames(8).map((t) => paint({ ...BASE, tail: 1.05, lean: 40 + 4 * Math.sin(TAU * t), wave: TAU * t * 2, amp: 1.0, eye: 2 }));

/** The douse (60 ticks): the flame gutters and cools to stone, shrinking down as it coils back; the eye blazes. */
const WINDUP_KEYS: Key<WispPose>[] = [
  { at: 0, pose: { heat: 0.9, tail: 0.92, lean: 26, eye: 2 } },
  { at: 0.35, pose: { heat: 0.45, tail: 0.55, lean: 12, sy: 0.93, bx: -0.5, eye: 2, wave: 1.4 }, ease: ease.out },
  { at: 0.7, pose: { heat: 0.08, tail: 0.32, lean: 6, sy: 0.88, bx: -1, by: 0.5, eye: 3, wave: 2.6 } },
  { at: 1, pose: { heat: 0, tail: 0.26, lean: 10, sy: 0.86, bx: -1.2, by: 0.5, eye: 3, wave: 3.4 } },
];
const windup = sample(BASE, WINDUP_KEYS, frames(6, true)).map(paint);
/** The dive: doused and leaning in, a smoke tongue streaming back. */
const attack = frames(4).map((t) => paint({ ...BASE, heat: 0, bx: 1, sy: 0.9, tail: 0.5, lean: 64, wave: TAU * t, amp: 0.7, eye: 3 }));
/** The hover (96 ticks): it relights in a flare, then lolls dazed (the punish window), the eye squinting. */
const recover = frames(8).map((t, i) => {
  if (i === 0) return paint({ ...BASE, flare: 0.9, r: 5.8, tail: 1.3, lean: 0, amp: 0.3, eye: 1 });
  const k = ease.out(t);
  const loll = Math.sin(TAU * t * 1.5);
  return paint({ ...BASE, flare: 0.35 * (1 - k), tail: 0.95 + 0.1 * loll, lean: 12 + 22 * loll * (1 - 0.4 * k), wave: TAU * t * 1.5, bx: 0.6 * loll, eye: i === 7 ? 2 : 1 });
});
const hurt = [
  paint({ ...BASE, flare: 0.6, bx: -1, lean: 48, tail: 0.8, eye: 0 }),
  paint({ ...BASE, flare: 0.2, lean: 32, tail: 0.92, eye: 1 }),
];
const death = [paint({ ...BASE, flare: 1, r: 6, tail: 1.3, lean: 0, amp: 0.4, eye: 3 }), burst(1), burst(2), burst(3), burst(4), burst(5)];

const sheet: GridSheet = {
  id: 'clubs-wisp',
  palette,
  frameW: W,
  frameH: H,
  clips: { idle, move, windup, attack, recover, hurt, death },
};

export default sheet;
