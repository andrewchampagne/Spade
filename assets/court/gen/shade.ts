/**
 * The Shade (`court-shade`, the 7s' boss; the user, 2026-12-12: "boss fight a dude that looks like this ... make him a
 * little more symmetrical and has bigger legs"): a tall hooded figure of pure shadow, the hood a deep rounded cowl over a
 * black face with two square white eyes, a long cloak that hides two long arms (they come out as clawed hands for his
 * attacks), and long thick legs on pointed feet below the hem. Symmetrical about his centre line: the rim light runs
 * down both sides of the hood and cloak, the arms hang as two seams, the legs stand apart evenly.
 *
 * 96×64 frames, facing right, the soles on the bottom row, his centre on column 48, standing ≈ 55 px tall. Every clip
 * (but the roar and the death, which the framework plays by name) comes twice: plain for the white limbo of phase 1, and
 * suffixed `2` with a 1-px white outline for phase 2, when the limbo inverts to black (`src/content/court/arena/limbo.view.ts`).
 * The clip lengths are the ones `src/content/court/bosses/shade.ts` plays (`SHADE_ANIMS`): keep the two in step.
 * Black, greys and white only (the limbo has no colour) plus the windup glint. Deterministic: no RNG.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ik, sdf, type Lit, type Sdf } from '../../core/animkit.ts';

export const SW = 96;
export const SH = 64;
const CX = 48;
const GROUND = 64;
const TAU = Math.PI * 2;
const R = Math.PI / 180;

/** 1 face black · 2 cloak · 3 folds · 4 rim · 5 rim lit, toes · 6 white (eyes, phase-2 outline) · 7 glint · 8 smear grey. */
const PALETTE = ['#000000', '#000000', '#1b1b1d', '#38383c', '#5c5c62', '#8c8c94', '#ffffff', '#fff4c8', '#b4b4bc'];
const FACE = 1;
const CLOAK = 2;
const FOLD = 3;
const RIM = 4;
const LIT = 5;
const WHITE = 6;
const GLINT = 7;
const SMEAR = 8;

type V = readonly [number, number];

export interface ShadePose {
  /** Whole-figure x offset (px, + forward). */
  bx: number;
  /** Body drop (px, + lower): a crouch; the legs fold to keep the feet down. */
  by: number;
  /** The hood's shift forward over the hips (px): a lean. */
  lean: number;
  /** The hood's own offset [dx, dy]. */
  head: V;
  /** Cloak hem flared out and up (0–1), streamed back (0–1), its ripple phase. */
  flare: number;
  wind: number;
  wave: number;
  /** Feet [dx from the centre column, lift] (px). */
  nf: V;
  ff: V;
  /** Hand targets [dx, dy] from each shoulder (px), or null: the arm stays folded inside the cloak (a seam). */
  nh: V | null;
  fh: V | null;
  /** Talon angles (degrees, 0 = forward, 90 = up). */
  nc: number;
  fc: number;
  /** 0 shut, 1 open, 2 blazing. */
  eyes: 0 | 1 | 2;
  /** Windup glints: 'n' near talons, 'f' far talons, 'e' between the eyes. */
  glint: string;
  /** A talon smear swept by the near hand about its shoulder [from°, to°, radius]. */
  smear: readonly number[];
  /** Sunk into the floor (px) and the shadow pool's half width at the feet (px). */
  sink: number;
  pool: number;
  /** Specks of shadow flaking off (the death). */
  flake: number;
}

const BASE: ShadePose = {
  bx: 0, by: 0, lean: 0, head: [0, 0], flare: 0, wind: 0.1, wave: 0, nf: [5, 0], ff: [-5, 0], nh: null, fh: null, nc: 0, fc: 0,
  eyes: 1, glint: '', smear: [], sink: 0, pool: 0, flake: 0,
};

const P = (o: Partial<ShadePose>): ShadePose => ({ ...BASE, ...o });
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lv = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const ease = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));
const out = (t: number): number => 1 - (1 - t) ** 3;

/** The body shader: a 1-px rim down both sides (lit on top), cloak dark inside. Symmetric on purpose. */
const rimmed = (body: number) => (l: Lit): number => {
  if (l.d > -1.05) {
    if (l.ny < -0.72) return LIT;
    if (l.ny < 0.4) return RIM;
  }
  return body;
};

/** A hash for the flakes and the hem's tatters (deterministic). */
const hash = (a: number, b: number): number => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Paints one pose; `two` adds phase 2's white outline and whitens the smear. */
export function drawShade(p: ShadePose, two: boolean): Canvas {
  const c = new Canvas(SW, SH);
  const cx = CX + p.bx;
  const hipY = 43 + p.by;
  // The lean shears everything above the hips: full at the hood.
  const sh = (x: number, y: number): number => x + p.lean * Math.max(0, Math.min(1, (hipY - y) / (hipY - 10)));
  const hx = sh(cx + 1, 18 + p.by) + p.head[0];
  const hy = 18 + p.by + p.head[1];

  // ---- Legs (far first): long and thick, the knees bending forward, pointed feet.
  const leg = (side: 1 | -1, foot: V, near: boolean): void => {
    const hip: V = [cx + side * 3.5, hipY];
    const tx = cx + foot[0];
    const ty = GROUND - 1.2 - foot[1];
    const k = ik(hip[0], hip[1], tx, ty, 10.2, 10.6, 1);
    const shape = sdf.smooth(1.4, sdf.capsule(hip[0], hip[1], k.jx, k.jy, 3.3, 2.8), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 2.7, 1.5));
    c.part(shape, near ? rimmed(FACE) : (l) => (l.d > -1.05 && l.ny < -0.6 ? RIM : FACE), { contour: near ? FOLD : 0 });
    // The foot: a short point forward, its tip pale (the reference's grey toes).
    const fx = Math.round(k.ex);
    const fy = Math.round(k.ey);
    c.set(fx, fy, FACE).set(fx + 1, fy, FACE).set(fx + 2, fy, LIT).set(fx, fy - 1, FACE);
  };
  leg(-1, p.ff, false);

  // ---- The far arm (behind the cloak).
  const shoulderN: V = [sh(cx + 5, 30 + p.by), 30 + p.by];
  const shoulderF: V = [sh(cx - 5, 30 + p.by), 30 + p.by];
  const talons = (hx0: number, hy0: number, deg: number, glint: boolean): void => {
    for (const off of [-22, 0, 22]) {
      const a = (deg + off) * R;
      const len = off === 0 ? 7 : 6;
      const ex = hx0 + Math.cos(a) * len;
      const ey = hy0 - Math.sin(a) * len;
      c.line(hx0, hy0, ex, ey, (t) => (t > 0.75 ? LIT : FACE));
    }
    if (glint) {
      const gx = Math.round(hx0 + Math.cos(deg * R) * 8);
      const gy = Math.round(hy0 - Math.sin(deg * R) * 8);
      c.set(gx, gy, GLINT).set(gx - 1, gy, GLINT).set(gx + 1, gy, GLINT).set(gx, gy - 1, GLINT).set(gx, gy + 1, GLINT);
    }
  };
  const arm = (s: V, h: V, deg: number, near: boolean, glint: boolean): void => {
    const k = ik(s[0], s[1], s[0] + h[0], s[1] + h[1], 9, 10, near ? 1 : -1);
    const shape = sdf.smooth(1, sdf.capsule(s[0], s[1], k.jx, k.jy, 2.2, 1.9), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.9, 1.3));
    c.part(shape, rimmed(near ? CLOAK : FACE), { contour: FOLD });
    talons(k.ex, k.ey, deg, glint);
  };
  if (p.fh) arm(shoulderF, p.fh, p.fc, false, p.glint.includes('f'));

  // ---- The cloak and hood: one rounded shape, the hem ragged and streaming.
  const fl = p.flare;
  const hemY = 45 + p.by - fl * 4;
  const hemW = 9 + fl * 5;
  const back = -p.wind * 7;
  const hem: V[] = [];
  const N = 6;
  for (let i = 0; i <= N; i++) {
    const u = i / N; // 0 = front (right), 1 = back (left)
    const x = cx + hemW - u * hemW * 2 + back * u * u;
    const tat = i % 2 === 1 ? 2.5 : 0;
    const y = hemY + tat + Math.sin(p.wave + i * 1.3) * (0.6 + p.wind) - p.wind * 3 * u;
    hem.push([x, y]);
  }
  const cloak = sdf.poly([
    [sh(cx - 5, 25 + p.by), 25 + p.by],
    [sh(cx + 5, 25 + p.by), 25 + p.by],
    [sh(cx + 8.5, 31 + p.by), 31 + p.by],
    ...hem,
    [sh(cx - 8.5, 31 + p.by), 31 + p.by],
  ]);
  // A deep cowl: a rounded box, flat on top like the reference's hood.
  const hood = sdf.box(hx, hy + 1, 8.2, 8.2, 0, 5.5);
  const body: Sdf = sdf.smooth(2.6, cloak, hood);
  c.part(body, rimmed(CLOAK), { contour: FOLD });

  // The arms folded inside: two seams, mirror images.
  if (!p.nh) c.line(sh(cx + 4, 32 + p.by), 32 + p.by, cx + 5 - p.wind * 2, hemY - 1, FOLD);
  if (!p.fh) c.line(sh(cx - 4, 32 + p.by), 32 + p.by, cx - 5 - p.wind * 3, hemY - 1, FOLD);

  // ---- The face: a black hollow in the cowl, two square white eyes.
  c.part(sdf.box(hx + 1, hy + 2, 5.2, 5.4, 0, 3), () => FACE, { onPaint: true });
  if (p.eyes > 0) {
    const ey = Math.round(hy + 1);
    for (const ex of [Math.round(hx - 2), Math.round(hx + 2)]) {
      c.set(ex, ey, WHITE).set(ex + 1, ey, WHITE).set(ex, ey + 1, WHITE).set(ex + 1, ey + 1, WHITE);
      if (p.eyes === 2) c.set(ex - 1, ey, SMEAR).set(ex + 2, ey, SMEAR).set(ex, ey - 1, SMEAR).set(ex + 1, ey - 1, SMEAR);
    }
  } else {
    const ey = Math.round(hy + 2);
    c.line(Math.round(hx - 2), ey, Math.round(hx - 1), ey, FOLD).line(Math.round(hx + 2), ey, Math.round(hx + 3), ey, FOLD);
  }
  if (p.glint.includes('e')) {
    const gx = Math.round(hx + 1);
    const gy = Math.round(hy - 2);
    c.set(gx, gy, GLINT).set(gx - 1, gy, GLINT).set(gx + 1, gy, GLINT).set(gx, gy - 1, GLINT).set(gx, gy + 1, GLINT);
  }

  // ---- The near leg (over the hem) and the near arm (over the cloak).
  leg(1, p.nf, true);
  if (p.nh) arm(shoulderN, p.nh, p.nc, true, p.glint.includes('n'));

  // ---- The talon smear: an arc of streaks about the near shoulder.
  if (p.smear.length === 3) {
    const [a0, a1, r] = p.smear as [number, number, number];
    const lo = Math.min(a0, a1);
    const hi = Math.max(a0, a1);
    for (let y = 0; y < SH; y++)
      for (let x = 0; x < SW; x++) {
        const dx = x + 0.5 - shoulderN[0];
        const dy = shoulderN[1] - (y + 0.5);
        const d = Math.hypot(dx, dy);
        const a = Math.atan2(dy, dx) / R;
        if (a < lo || a > hi || d < r - 3 || d > r + 1.5) continue;
        if (c.get(x, y) !== 0) continue;
        const edge = d > r || d < r - 2;
        c.set(x, y, two ? (edge ? SMEAR : WHITE) : edge ? FOLD : FACE);
      }
  }

  c.tidy({ notches: true });
  let f = c;
  // ---- Sinking into the floor: the figure slides down and the frame's bottom (the floor) swallows it.
  if (p.sink > 0) {
    const s = new Canvas(SW, SH);
    for (let y = 0; y < SH - Math.round(p.sink); y++) for (let x = 0; x < SW; x++) s.set(x, y + Math.round(p.sink), f.get(x, y));
    f = s;
  }
  // The shadow pool on the floor.
  if (p.pool > 0) for (let y = GROUND - 3; y < GROUND; y++) {
    const half = p.pool * Math.sqrt(1 - ((GROUND - 0.5 - y) / 3.2) ** 2);
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) f.set(x, y, y === GROUND - 3 ? FOLD : FACE);
  }
  // Flakes of shadow rising off him.
  if (p.flake > 0)
    for (let i = 0; i < Math.round(p.flake * 26); i++) {
      const x = Math.round(cx - 12 + hash(i, 3) * 24);
      const y = Math.round(GROUND - 4 - hash(i, 7) * 40 * p.flake);
      f.set(x, y, hash(i, 11) < 0.5 ? FOLD : RIM);
    }
  if (two) f.outline(WHITE, { skip: new Set([GLINT]) });
  return f;
}

type Clip = { frames: ShadePose[]; fps: number; loop: boolean };

/** The clips (frames, fps, loop): `src/content/court/bosses/shade.ts` mirrors these as `SHADE_ANIMS`. */
export function shadeClips(): Record<string, Clip> {
  const seq = (n: number, f: (t: number, i: number) => Partial<ShadePose>): ShadePose[] =>
    Array.from({ length: n }, (_, i) => P(f(n > 1 ? i / (n - 1) : 0, i)));
  const cyc = (n: number, f: (ph: number, i: number) => Partial<ShadePose>): ShadePose[] =>
    Array.from({ length: n }, (_, i) => P(f((TAU * i) / n, i)));
  return {
    // Standing still, swaying a little; a blink.
    idle: { fps: 8, loop: true, frames: cyc(8, (ph, i) => ({ by: i >= 2 && i <= 5 ? 1 : 0, wave: ph, wind: 0.12 + 0.06 * Math.sin(ph), eyes: i === 6 ? 0 : 1 })) },
    // A predator's sprint: leaning hard, the talons trailing low, long strides.
    run: {
      fps: 16, loop: true,
      frames: cyc(8, (ph) => ({
        lean: 8, by: 2 + Math.round(Math.abs(Math.sin(ph)) * 1.5), wind: 0.9, wave: ph * 2,
        nf: [3 + 8 * Math.cos(ph), Math.max(0, Math.sin(ph)) * 6], ff: [3 - 8 * Math.cos(ph), Math.max(0, -Math.sin(ph)) * 6],
        nh: [-9, 13], fh: [-12, 11], nc: 200, fc: 195, eyes: 2,
      })),
    },
    // Rend's windup: he sinks into a spider crouch, the near talons drawn back and glinting.
    crouch: {
      fps: 12, loop: false,
      frames: seq(6, (t) => ({
        by: 9 * out(t), lean: 10 * out(t), flare: 0.4 * t, wind: 0.3, wave: t * 3, nf: [7 + 3 * t, 0], ff: [-7 - 4 * t, 0],
        nh: lv([3, 14], [-13, 3], out(t)), nc: lerp(-40, -10, t), fh: lv([-3, 14], [9, 12], out(t)), fc: -20,
        eyes: t > 0.4 ? 2 : 1, glint: t > 0.55 ? 'n' : '',
      })),
    },
    // Rend: flat out along the floor, talons first.
    lunge: {
      fps: 20, loop: true,
      frames: cyc(2, (ph, i) => ({ by: 10, lean: 15, wind: 1, wave: ph, nf: [11, 2 + i], ff: [-15, 3 - i], nh: [15, 9], nc: 0, fh: [-13, 6], fc: 185, eyes: 2 })),
    },
    // The rake: the talons sweep up from the floor through his front.
    rake: {
      fps: 24, loop: false,
      frames: seq(6, (t, i) => {
        const a = lerp(-50, 80, ease(Math.min(1, t * 1.4)));
        return {
          by: lerp(9, 2, t), lean: lerp(11, 4, t), wind: 0.6 * (1 - t), wave: t * 4, nf: [9, 0], ff: [-11, 0],
          nh: [Math.cos(a * R) * 17, -Math.sin(a * R) * 17], nc: a + 25, fh: [-8, 12], fc: 200, eyes: 2,
          smear: i >= 1 && i <= 3 ? [-50, a, 18] : [],
        };
      }),
    },
    // Hands Below, windup: both arms raised (glinting), then plunged into the floor.
    graspWindup: {
      fps: 12, loop: false,
      frames: seq(7, (t, i) => {
        const up = i < 4;
        const u = up ? i / 3 : (i - 4) / 2;
        return {
          by: up ? -2 * u : lerp(-2, 7, out(u)), lean: up ? 0 : 6 * u, flare: up ? 0.5 * u : 0.5 - 0.3 * u, wave: t * 5,
          nh: up ? lv([4, 12], [6, -16], out(u)) : lv([6, -16], [11, 34], out(u)), nc: up ? 90 : -90,
          fh: up ? lv([-4, 12], [-6, -16], out(u)) : lv([-6, -16], [5, 34], out(u)), fc: up ? 90 : -90,
          eyes: 2, glint: up && i >= 2 ? 'nf' : '',
        };
      }),
    },
    // Hands Below: his arms in the floor, the cloak heaving, the eyes pulsing.
    grasp: { fps: 10, loop: true, frames: cyc(4, (ph, i) => ({ by: 7 + (i % 2), lean: 6, flare: 0.2, wave: ph, nh: [11, 34], nc: -90, fh: [5, 34], fc: -90, eyes: i % 2 ? 1 : 2 })) },
    // Melting into the floor (Eyes in the Dark): hunched, then down into his own pool.
    sink: { fps: 30, loop: false, frames: seq(8, (t) => ({ by: 4 * t, lean: 3 * t, flare: 0.6 * t, sink: Math.round(60 * ease(t)), pool: lerp(5, 13, out(t)), eyes: t < 0.6 ? 2 : 1 })) },
    // Rising out of the floor, talons first.
    rise: {
      fps: 30, loop: false,
      frames: seq(8, (t) => ({ by: 4 * (1 - t), flare: 0.6 * (1 - t), sink: Math.round(60 * (1 - out(t))), pool: lerp(13, 0, t), nh: [6, -14], nc: 80, fh: [-6, -14], fc: 100, eyes: 2 })),
    },
    // The drop: plunging talons-down, the cloak billowing up, the knees drawn in.
    dive: {
      fps: 16, loop: true,
      frames: cyc(2, (ph, i) => ({ flare: 1, wind: 0, wave: ph, nf: [4, 7 + i], ff: [-4, 9 - i], nh: [5, 26], nc: -90, fh: [-3, 26], fc: -90, eyes: 2 })),
    },
    // The landing: talons in the floor, a deep crouch rising.
    land: { fps: 14, loop: false, frames: seq(5, (t) => ({ by: lerp(11, 4, out(t)), lean: 4, flare: lerp(1, 0.2, t), wave: t * 3, nf: [9, 0], ff: [-9, 0], nh: [10, 33], nc: -90, fh: [-6, 33], fc: -90, eyes: 2 })) },
    // Limbo Lines, windup: arms spread wide and rising, the cloak opening like wings.
    castWindup: {
      fps: 10, loop: false,
      frames: seq(8, (t) => {
        const u = out(t);
        return { by: -2 * u, flare: u, wave: t * 5, nh: [lerp(4, 17, u), lerp(12, -12, u)], nc: lerp(-60, 30, u), fh: [lerp(-4, -17, u), lerp(12, -12, u)], fc: lerp(240, 150, u), eyes: t > 0.4 ? 2 : 1, glint: t > 0.7 ? 'e' : '' };
      }),
    },
    cast: { fps: 10, loop: true, frames: cyc(4, (ph) => ({ by: -2, flare: 1, wave: ph, wind: 0.2, nh: [17, -12 + Math.sin(ph)], nc: 30, fh: [-17, -12 - Math.sin(ph)], fc: 150, eyes: 2 })) },
    // Spent (the punish window): hunched and heaving, the talons hanging.
    recover: { fps: 8, loop: false, frames: seq(6, (_t, i) => ({ by: 5 + (i % 2), lean: 5 - (i % 2), wave: i, nh: [4, 21], nc: -80, fh: [-3, 21], fc: -100, eyes: 1 })) },
    // A hop back.
    leap: { fps: 14, loop: false, frames: seq(4, (t) => ({ lean: -4, flare: 0.5 * (1 - t), wind: -0.3, nf: [4, 6 * (1 - t)], ff: [-6, 8 * (1 - t)], eyes: 1 })) },
    // The roar (phase 2): thrown back, arms flung up, the cloak bursting open.
    roar: {
      fps: 14, loop: false,
      frames: seq(10, (t, i) => {
        const u = out(Math.min(1, t * 2));
        return { bx: i % 2 ? 1 : -1, head: [-2 * u, -2 * u], lean: -5 * u, flare: u, wave: i, nh: [14 * u + 3, lerp(12, -17, u)], nc: 70, fh: [-14 * u - 3, lerp(12, -17, u)], fc: 110, eyes: 2 };
      }),
    },
    // The death: he buckles, sinks into his pool and flakes away.
    death: {
      fps: 10, loop: false,
      frames: seq(10, (t, i) => ({
        by: Math.min(12, i * 3), lean: -6 * Math.min(1, t * 2), flare: 0.5, wave: i, nh: [5, 22], nc: -90, fh: [-5, 22], fc: -90,
        eyes: i < 4 ? 2 : i < 6 ? 1 : 0, sink: i >= 4 ? (i - 3) * 11 : 0, pool: i >= 3 ? lerp(12, 3, (i - 3) / 6) : 0, flake: i >= 2 ? Math.min(1, (i - 1) / 5) : 0,
      })),
    },
  };
}

/** Clips the framework plays by name (no phase-2 copy). */
const SINGLE = new Set(['roar', 'death']);

export function buildShadeSheet(): GridSheet {
  const clips: Record<string, string[][]> = {};
  for (const [name, c] of Object.entries(shadeClips())) {
    clips[name] = c.frames.map((p) => drawShade(p, false).rows());
    if (!SINGLE.has(name)) clips[`${name}2`] = c.frames.map((p) => drawShade(p, true).rows());
  }
  return { id: 'court-shade', palette: PALETTE, frameW: SW, frameH: SH, clips };
}
