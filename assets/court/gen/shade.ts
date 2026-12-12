/**
 * The Shade (`court-shade`, the 7s' boss; the user, 2026-12-12: "boss fight a dude that looks like this ... make him a
 * little more symmetrical and has bigger legs", then "make him more human looking", then "make his character design
 * more like a shady assassin rather than the backwards legs he has right now"): an assassin made of shadow. A peaked
 * hood with a beaked brim over a black eye slit (two square white eyes), the lower face wrapped; a scarf whose two tails
 * stream behind him; a fitted coat, belted with a sash, its long split skirt flaring behind his legs; wrapped forearms
 * and shins, soft boots; a dagger in each hand. Human proportions (the hood about a seventh of his height), the knees
 * bending forward like a man's.
 *
 * 96×64 frames, facing right, the soles on the bottom row, his centre on column 48, standing ≈ 52 px tall. Every clip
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

/** 1 face black · 2 body · 3 folds, scarf, wraps · 4 rim · 5 rim lit, blades · 6 white (eyes, phase-2 outline) · 7 glint · 8 smear grey, blade edge. */
const PALETTE = ['#000000', '#000000', '#1b1b1d', '#38383c', '#5c5c62', '#8c8c94', '#ffffff', '#fff4c8', '#b4b4bc'];
const FACE = 1;
const BODY = 2;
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
  /** The shoulders' and the hood's shift forward over the hips (px): a lean. */
  lean: number;
  /** The hood's own offset [dx, dy]. */
  head: V;
  /** The coat skirt and the scarf lifted out and up (0–1), streamed back (0–1), their ripple phase. */
  flare: number;
  wind: number;
  wave: number;
  /** Feet [dx from the centre column, lift] (px). */
  nf: V;
  ff: V;
  /** Hand targets [dx, dy] from each shoulder (px), or null: the arm hangs at his side. */
  nh: V | null;
  fh: V | null;
  /** Dagger angles (degrees, 0 = forward, 90 = up). */
  nc: number;
  fc: number;
  /** 0 shut, 1 open, 2 blazing. */
  eyes: 0 | 1 | 2;
  /** Windup glints: 'n' near blade, 'f' far blade, 'e' between the eyes. */
  glint: string;
  /** A blade smear swept by the near hand about its shoulder [from°, to°, radius]. */
  smear: readonly number[];
  /** Sunk into the floor (px) and the shadow pool's half width at the feet (px). */
  sink: number;
  pool: number;
  /** Specks of shadow flaking off (the death). */
  flake: number;
}

const BASE: ShadePose = {
  bx: 0, by: 0, lean: 0, head: [0, 0], flare: 0, wind: 0.1, wave: 0, nf: [4, 0], ff: [-4, 0], nh: null, fh: null, nc: -85, fc: -95,
  eyes: 1, glint: '', smear: [], sink: 0, pool: 0, flake: 0,
};

const P = (o: Partial<ShadePose>): ShadePose => ({ ...BASE, ...o });
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const lv = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const ease = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));
const out = (t: number): number => 1 - (1 - t) ** 3;

/** The body shader: a 1-px rim down both sides (lit on top), dark inside. */
const rimmed = (body: number) => (l: Lit): number => {
  if (l.d > -1.05) {
    if (l.ny < -0.72) return LIT;
    if (l.ny < 0.4) return RIM;
  }
  return body;
};
/** The far limbs and the coat's skirt: darker, a rim only where the light falls. */
const farShade = (l: Lit): number => (l.d > -1.05 && l.ny < -0.6 ? RIM : FACE);
/** Cloth (the scarf, the sash): grey, its top edge lit. */
const cloth = (l: Lit): number => (l.d > -1.05 && l.ny < -0.5 ? RIM : FOLD);

/** A hash for the flakes (deterministic). */
const hash = (a: number, b: number): number => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Hanging arms: the hand's target from the shoulder when the pose leaves it null. */
const HANG_N: V = [4, 17];
const HANG_F: V = [-4, 17];
/** Arm and leg segments (px). */
const UPPER = 10;
const FORE = 10;
const THIGH = 12;
const SHIN = 12.4;
/** The daggers: grip behind the fist, blade length (px). */
const BLADE = 7;

/** Paints one pose; `two` adds phase 2's white outline and whitens the smear. */
export function drawShade(p: ShadePose, two: boolean): Canvas {
  const c = new Canvas(SW, SH);
  const cx = CX + p.bx;
  const hipY = 39 + p.by;
  const shY = 24 + p.by;
  // The lean shears everything above the hips: full at the shoulders and the hood.
  const sh = (x: number, y: number): number => x + p.lean * Math.max(0, Math.min(1, (hipY - y) / (hipY - shY)));
  const hx = sh(cx + 0.5, shY) + p.head[0];
  const hy = 16.5 + p.by + p.head[1];
  const shoulderN: V = [sh(cx + 4.5, shY + 1), shY + 1];
  const shoulderF: V = [sh(cx - 4.5, shY + 1), shY + 1];
  const fl = p.flare;
  const w = p.wind;

  // ---- The scarf's two tails (behind everything): off the back of his neck, hanging down his back when he stands,
  // streaming out behind him when he moves, lifting when the void gathers (`flare`).
  const ribbon = (x0: number, y0: number, n: number, r0: number, ph: number): Sdf => {
    const segs: Sdf[] = [];
    let ax = x0;
    let ay = y0;
    for (let i = 1; i <= n; i++) {
      const down = 2.6 - w * 2.2 - fl * 2.5;
      const back = 0.7 + w * 2.5 + fl * 1.2;
      const sway = Math.sin(p.wave + ph + i * 0.9) * (0.3 + w * 0.8) * Math.min(1, i / 3);
      const bx1 = ax - back + (w > 0.5 ? 0 : -sway * 0.5);
      const by1 = ay + down + (w > 0.5 ? sway : 0);
      segs.push(sdf.capsule(ax, ay, bx1, by1, r0 * (1 - (i - 1) / (n + 2)), r0 * (1 - i / (n + 2))));
      ax = bx1;
      ay = by1;
    }
    return sdf.union(...segs);
  };
  const neckX = hx - 3;
  const neckY = hy + 4.5;
  c.part(sdf.union(ribbon(neckX, neckY, 7, 1.6, 0), ribbon(neckX + 0.5, neckY + 1.2, 5, 1.3, 1.9)), cloth, { contour: FACE });

  // ---- The coat's skirt (behind the legs): from the belt to the knees, split up the front, its hem cut ragged; it
  // streams back when he runs and lifts with the void.
  const beltY = hipY - 3.5;
  const front: V = [cx + 2.2 - w * 3 + fl * 1.5, hipY + 13 - w * 4 - fl * 5];
  const back: V = [cx - 7 - w * 11 - fl * 5, hipY + 15 - w * 10 - fl * 8 + Math.sin(p.wave) * (0.5 + w)];
  const hem: V[] = [];
  for (let j = 1; j <= 4; j++) {
    const u = j / 5;
    const [x, y] = lv(front, back, u);
    hem.push([x, y - (j % 2 ? 2.6 : 0)]);
  }
  const skirt = sdf.poly([[cx - 4.6, beltY], [cx + 3.8, beltY], front, ...hem, back]);
  c.part(skirt, (l) => (l.d > -1.05 && l.nx < -0.3 ? FOLD : FACE), { contour: FOLD });

  // ---- Legs (far first): long, the knees bending forward, wrapped shins, soft boots.
  const leg = (side: 1 | -1, foot: V, near: boolean): void => {
    const hip: V = [cx + side * 2.4, hipY];
    const tx = cx + foot[0];
    const ty = GROUND - 1.2 - foot[1];
    const k = ik(hip[0], hip[1], tx, ty, THIGH, SHIN, -1);
    const shape = sdf.smooth(1.2, sdf.capsule(hip[0], hip[1], k.jx, k.jy, 3.1, 2.4), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 2.3, 1.5));
    c.part(shape, near ? rimmed(BODY) : farShade, { contour: FOLD });
    // The wraps: two bands across the shin.
    const sx = k.ex - k.jx;
    const sy = k.ey - k.jy;
    const sl = Math.hypot(sx, sy) || 1;
    for (const u of [0.42, 0.68]) {
      const mx = k.jx + sx * u;
      const my = k.jy + sy * u;
      const px = (-sy / sl) * 2.4;
      const py = (sx / sl) * 2.4;
      c.part(sdf.capsule(mx - px, my - py, mx + px, my + py, 0.45, 0.45), () => (near ? FOLD : BODY), { onPaint: true });
    }
    // The boot: a soft point forward, its toe catching the light.
    const fx = Math.round(k.ex);
    const fy = Math.round(k.ey);
    const ink = near ? BODY : FACE;
    c.set(fx - 1, fy, ink).set(fx, fy, ink).set(fx + 1, fy, ink).set(fx + 2, fy, near ? RIM : FOLD).set(fx, fy - 1, ink).set(fx - 1, fy - 1, ink);
  };
  leg(-1, p.ff, false);

  // ---- Arms: a capsule chain to the fist, a wrap at the wrist, a dagger in the fist.
  const dagger = (hx0: number, hy0: number, deg: number, near: boolean, glint: boolean): void => {
    const ux = Math.cos(deg * R);
    const uy = -Math.sin(deg * R);
    // The guard across the blade's root, the blade, its edge pale at the tip.
    const gx = hx0 + ux * 1.6;
    const gy = hy0 + uy * 1.6;
    c.line(gx - uy * 1.6, gy + ux * 1.6, gx + uy * 1.6, gy - ux * 1.6, near ? FOLD : FACE);
    c.line(hx0 + ux * 2, hy0 + uy * 2, hx0 + ux * (BLADE + 1.5), hy0 + uy * (BLADE + 1.5), (t) => (t > 0.75 ? (near ? SMEAR : LIT) : near ? LIT : RIM));
    // The pommel, past the fist's back.
    c.set(Math.round(hx0 - ux * 1.8), Math.round(hy0 - uy * 1.8), FACE);
    if (glint) {
      const tx = Math.round(hx0 + ux * (BLADE + 2.5));
      const ty = Math.round(hy0 + uy * (BLADE + 2.5));
      c.set(tx, ty, GLINT).set(tx - 1, ty, GLINT).set(tx + 1, ty, GLINT).set(tx, ty - 1, GLINT).set(tx, ty + 1, GLINT);
    }
  };
  const arm = (s: V, h: V, deg: number, near: boolean, glint: boolean): void => {
    const k = ik(s[0], s[1], s[0] + h[0], s[1] + h[1], UPPER, FORE, 1);
    const shape = sdf.smooth(1, sdf.capsule(s[0], s[1], k.jx, k.jy, 2.2, 1.8), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.8, 1.4), sdf.circle(k.ex, k.ey, 1.7));
    c.part(shape, near ? rimmed(BODY) : farShade, { contour: FOLD });
    // The wrist wrap.
    const wx = lerp(k.jx, k.ex, 0.72);
    const wy = lerp(k.jy, k.ey, 0.72);
    const fx = k.ex - k.jx;
    const fy = k.ey - k.jy;
    const fl2 = Math.hypot(fx, fy) || 1;
    c.part(sdf.capsule(wx - (fy / fl2) * 2, wy + (fx / fl2) * 2, wx + (fy / fl2) * 2, wy - (fx / fl2) * 2, 0.45, 0.45), () => (near ? FOLD : BODY), { onPaint: true });
    dagger(k.ex, k.ey, deg, near, glint);
  };
  arm(shoulderF, p.fh ?? HANG_F, p.fc, false, p.glint.includes('f'));

  // ---- Torso and hood: a fitted coat, square shoulders, a lean waist; a peaked hood, its brim beaked over the face,
  // its cowl folding onto the shoulders.
  const torso = sdf.poly([
    [sh(cx - 5.5, shY - 0.5), shY - 0.5],
    [sh(cx + 5.5, shY - 0.5), shY - 0.5],
    [sh(cx + 6.3, shY + 2.5), shY + 2.5],
    [sh(cx + 4.4, shY + 9.5), shY + 9.5],
    [cx + 4.8, hipY + 1],
    [cx - 4.8, hipY + 1],
    [sh(cx - 4.4, shY + 9.5), shY + 9.5],
    [sh(cx - 6.3, shY + 2.5), shY + 2.5],
  ]);
  const hood = sdf.box(hx, hy, 4.8, 5.4, 0, 3.4);
  // The peak: the hood's crown drawn up and back to a point.
  const peak = sdf.poly([[hx + 1.6, hy - 4.9], [hx - 6.2 - w * 1.6 - fl, hy - 7.6 + w * 0.9 - fl], [hx - 4.4, hy - 0.2]]);
  // The brim: drawn forward and down over the eyes.
  const brim = sdf.capsule(hx - 1, hy - 3.6, hx + 4.4, hy - 1.6, 1.6, 1.1);
  const cowl = sdf.capsule(hx - 1.5, hy + 2, sh(cx - 1, shY + 1), shY + 1, 3.6, 4.4);
  const body: Sdf = sdf.smooth(1.4, torso, sdf.smooth(1, hood, peak, brim), cowl);
  c.part(body, rimmed(BODY), { contour: FOLD });

  // ---- The belt: a sash round the waist, knotted at the back, its ends hanging (blown back with the coat).
  c.part(sdf.box(cx, beltY, 6, 0.7, 0, 0), cloth, { onPaint: true, keep: new Set([FACE]) });
  const kx = cx - 4.2;
  const ends = sdf.union(
    sdf.capsule(kx, beltY, kx - 1.5 - w * 5 - fl * 2, beltY + 4.5 - w * 3 - fl * 2, 1, 0.6),
    sdf.capsule(kx, beltY, kx - 0.5 - w * 3.5 - fl, beltY + 3.5 - w * 1.5 - fl * 2 + Math.sin(p.wave + 1) * w, 0.9, 0.5),
  );
  c.part(ends, cloth, { contour: FACE });

  // ---- The face: under the brim, a black slit with two square white eyes; below it the wrap.
  const fc0 = Math.round(hx + 0.4);
  c.part(sdf.box(hx + 0.6, hy + 0.7, 3.4, 1.9, 0, 0.8), () => FACE, { onPaint: true });
  c.part(sdf.box(hx + 0.9, hy + 3.5, 3.6, 1.1, 0, 0.6), (l) => (l.ny < -0.6 && l.d > -1.05 ? RIM : FOLD), { onPaint: true });
  const ey = Math.round(hy);
  if (p.eyes > 0) {
    for (const ex of [fc0 - 3, fc0 + 1]) {
      c.set(ex, ey, WHITE).set(ex + 1, ey, WHITE).set(ex, ey + 1, WHITE).set(ex + 1, ey + 1, WHITE);
      if (p.eyes === 2) c.set(ex - 1, ey, SMEAR).set(ex + 2, ey, SMEAR);
    }
  } else {
    c.line(fc0 - 3, ey + 1, fc0 - 2, ey + 1, FOLD).line(fc0 + 1, ey + 1, fc0 + 2, ey + 1, FOLD);
  }
  if (p.glint.includes('e')) {
    const gx = fc0 - 1;
    const gy = Math.round(hy - 4);
    c.set(gx, gy, GLINT).set(gx - 1, gy, GLINT).set(gx + 1, gy, GLINT).set(gx, gy - 1, GLINT).set(gx, gy + 1, GLINT);
  }

  // ---- The near leg and the near arm, over the body.
  leg(1, p.nf, true);
  arm(shoulderN, p.nh ?? HANG_N, p.nc, true, p.glint.includes('n'));

  // ---- The blade smear: an arc of streaks about the near shoulder.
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
  /** The near hand on a circle about its shoulder (deg, radius) with the dagger trailing the swing by `lag`. */
  const swing = (a: number, r: number, lag: number): Partial<ShadePose> => ({ nh: [Math.cos(a * R) * r, -Math.sin(a * R) * r], nc: a + lag });
  return {
    // An assassin's ready stance: low, feet wide, the near dagger low in front, point up, the far one back; a blink.
    idle: {
      fps: 8, loop: true,
      frames: cyc(8, (ph, i) => ({ by: 4 + (i >= 2 && i <= 5 ? 1 : 0), lean: 4, wave: ph, wind: 0.15 + 0.06 * Math.sin(ph), nf: [8, 0], ff: [-8, 0], nh: [9, 11 + Math.sin(ph) * 0.6], fh: [-7, 12], nc: 12 + 5 * Math.sin(ph), fc: -150, eyes: i === 6 ? 0 : 1 })),
    },
    // A killer's sprint: bent low, the arms streaming straight back, long strides.
    run: {
      fps: 16, loop: true,
      frames: cyc(8, (ph) => ({
        lean: 13, by: 1 + Math.round(Math.abs(Math.sin(ph)) * 1.5), wind: 0.9, wave: ph * 2,
        nf: [3 + 9 * Math.cos(ph), Math.max(0, Math.sin(ph)) * 7], ff: [3 - 9 * Math.cos(ph), Math.max(0, -Math.sin(ph)) * 7],
        nh: [-13, 10], fh: [-15, 8], nc: 195, fc: 190, eyes: 2,
      })),
    },
    // Rend's windup: a sprinter's crouch, the near dagger drawn back and glinting.
    crouch: {
      fps: 12, loop: false,
      frames: seq(6, (t) => ({
        by: lerp(4, 9, out(t)), lean: lerp(4, 11, out(t)), flare: 0.4 * t, wind: 0.3, wave: t * 3, nf: [8 + 3 * t, 0], ff: [-8 - 4 * t, 0],
        nh: lv([9, 11], [-13, 4], out(t)), nc: lerp(12, -10, t), fh: lv([-7, 12], [10, 10], out(t)), fc: lerp(-150, -10, out(t)),
        eyes: t > 0.4 ? 2 : 1, glint: t > 0.55 ? 'n' : '',
      })),
    },
    // Rend: flat out along the floor, the far dagger first.
    lunge: {
      fps: 20, loop: true,
      frames: cyc(2, (ph, i) => ({ by: 12, lean: 16, wind: 1, wave: ph, nf: [12, 2 + i], ff: [-16, 3 - i], nh: [17, 7], nc: 0, fh: [-15, 4], fc: 185, eyes: 2 })),
    },
    // The rake: the near dagger sweeps up from the floor through his front.
    rake: {
      fps: 36, loop: false,
      frames: seq(6, (t, i) => {
        const a = lerp(-50, 80, ease(Math.min(1, t * 1.4)));
        return { by: lerp(9, 2, t), lean: lerp(11, 4, t), wind: 0.6 * (1 - t), wave: t * 4, nf: [10, 0], ff: [-11, 0], ...swing(a, 17, 25), fh: [-9, 11], fc: 200, eyes: 2, smear: i >= 1 && i <= 3 ? [-50, a, 18] : [] };
      }),
    },
    // Flurry's windup: a fighter's guard, feet wide, the far hand up in front, the near drawn back to the hip, glinting.
    stance: {
      fps: 12, loop: false,
      frames: seq(6, (t) => ({
        by: lerp(4, 5, out(t)), lean: 4, wind: 0.25, wave: t * 3, nf: [lerp(8, 10, out(t)), 0], ff: [lerp(-8, -9, out(t)), 0],
        nh: lv([9, 11], [-6, 9], out(t)), nc: lerp(12, 10, t), fh: lv([-7, 12], [13, -3], out(t)), fc: lerp(-150, 60, out(t)),
        eyes: t > 0.3 ? 2 : 1, glint: t > 0.5 ? 'n' : '',
      })),
    },
    // Flurry: a downward cut, high back to low front.
    slashA: {
      fps: 36, loop: false,
      frames: seq(4, (t, i) => {
        const a = lerp(120, -40, ease(Math.min(1, t * 1.5)));
        return { by: 5, lean: lerp(5, 11, t), wind: 0.5, wave: t * 4, nf: [11, 0], ff: [-9, 0], ...swing(a, 17, -30), fh: [-6, 10], fc: 200, eyes: 2, smear: i >= 1 && i <= 2 ? [a, 120, 18] : [] };
      }),
    },
    // Flurry: a thrust, the far hand driven through and down at Nil's height, the near pulled back.
    slashB: {
      fps: 36, loop: false,
      frames: seq(4, (t) => {
        const u = out(Math.min(1, t * 1.6));
        return { by: 6, lean: lerp(6, 14, u), wind: 0.6, wave: t * 4, nf: [lerp(11, 13, u), 0], ff: [-10, 0], fh: [lerp(4, 20, u), lerp(6, 12, u)], fc: -22, nh: [-10, 9], nc: 200, eyes: 2 };
      }),
    },
    // Hands Below, windup: both arms raised (glinting), then driven down into the floor from a squat.
    graspWindup: {
      fps: 12, loop: false,
      frames: seq(7, (t, i) => {
        const up = i < 4;
        const u = up ? i / 3 : (i - 4) / 2;
        return {
          by: up ? -2 * u : lerp(-2, 14, out(u)), lean: up ? 0 : 8 * u, flare: up ? 0.5 * u : 0.5 - 0.3 * u, wave: t * 5,
          nh: up ? lv([3, 17], [5, -17], out(u)) : lv([5, -17], [9, 30], out(u)), nc: up ? 90 : -90,
          fh: up ? lv([-1, 17], [-5, -17], out(u)) : lv([-5, -17], [3, 30], out(u)), fc: up ? 90 : -90,
          eyes: 2, glint: up && i >= 2 ? 'nf' : '',
        };
      }),
    },
    // Hands Below: squatting, his arms in the floor, the cape heaving, the eyes pulsing.
    grasp: { fps: 10, loop: true, frames: cyc(4, (ph, i) => ({ by: 14 + (i % 2), lean: 8, flare: 0.2, wave: ph, nf: [8, 0], ff: [-7, 0], nh: [9, 30], nc: -90, fh: [3, 30], fc: -90, eyes: i % 2 ? 1 : 2 })) },
    // Melting into the floor (Eyes in the Dark): hunched, then down into his own pool.
    sink: { fps: 30, loop: false, frames: seq(8, (t) => ({ by: 5 * t, lean: 3 * t, flare: 0.6 * t, sink: Math.round(60 * ease(t)), pool: lerp(5, 13, out(t)), eyes: t < 0.6 ? 2 : 1 })) },
    // Rising out of the floor, daggers first.
    rise: {
      fps: 30, loop: false,
      frames: seq(8, (t) => ({ by: 4 * (1 - t), flare: 0.6 * (1 - t), sink: Math.round(60 * (1 - out(t))), pool: lerp(13, 0, t), nh: [5, -16], nc: 80, fh: [-5, -16], fc: 100, eyes: 2 })),
    },
    // The drop: falling feet first, legs together and toes down, both arms raised overhead to slam, the hood's tail
    // streaming up.
    dive: {
      fps: 16, loop: true,
      frames: cyc(2, (ph, i) => ({ flare: 1, wind: 0, wave: ph, nf: [2, 1 + i], ff: [-1, 2 - i], nh: [5, -17], nc: 80, fh: [-3, -17], fc: 100, eyes: 2 })),
    },
    // The landing: daggers in the floor, a deep crouch rising.
    land: { fps: 14, loop: false, frames: seq(5, (t) => ({ by: lerp(13, 4, out(t)), lean: 5, flare: lerp(1, 0.2, t), wave: t * 3, nf: [10, 0], ff: [-9, 0], nh: [9, lerp(28, 20, t)], nc: -90, fh: [-4, lerp(28, 20, t)], fc: -90, eyes: 2 })) },
    // Limbo Lines, windup: rising off the floor, the arms opening wide, the cape lifting like wings, the legs hanging.
    castWindup: {
      fps: 12, loop: false,
      frames: seq(8, (t) => {
        const u = out(t);
        return {
          by: -2 * u, flare: u, wave: t * 5, nf: lv([4, 0], [2, 3], u), ff: lv([-4, 0], [-2, 5], u),
          nh: [lerp(3, 17, u), lerp(17, -10, u)], nc: lerp(-70, 30, u), fh: [lerp(-1, -17, u), lerp(17, -10, u)], fc: lerp(250, 150, u),
          eyes: t > 0.4 ? 2 : 1, glint: t > 0.7 ? 'e' : '',
        };
      }),
    },
    // Limbo Lines: hanging in the air, arms spread, the legs loose, the cape rippling.
    cast: {
      fps: 10, loop: true,
      frames: cyc(4, (ph) => ({ by: -2, flare: 1, wave: ph, wind: 0.2, nf: [2, 3 + Math.sin(ph)], ff: [-2, 5 - Math.sin(ph)], nh: [17, -10 + Math.sin(ph)], nc: 30, fh: [-17, -10 - Math.sin(ph)], fc: 150, eyes: 2 })),
    },
    // Spent (the punish window): hunched and heaving, the arms hanging.
    recover: { fps: 8, loop: false, frames: seq(6, (_t, i) => ({ by: 5 + (i % 2), lean: 6 - (i % 2), wave: i, nh: [5, 18], nc: -80, fh: [0, 18], fc: -100, eyes: 1 })) },
    // A hop back.
    leap: { fps: 14, loop: false, frames: seq(4, (t) => ({ lean: -4, flare: 0.5 * (1 - t), wind: -0.3, nf: [4, 7 * (1 - t)], ff: [-6, 9 * (1 - t)], nh: [6, 12], fh: [-8, 12], nc: -40, fc: 220, eyes: 1 })) },
    // The roar (phase 2): thrown back, arms flung up, the cape bursting open.
    roar: {
      fps: 14, loop: false,
      frames: seq(10, (t, i) => {
        const u = out(Math.min(1, t * 2));
        return { bx: i % 2 ? 1 : -1, head: [-2 * u, -1 * u], lean: -5 * u, flare: u, wave: i, nf: [6, 0], ff: [-6, 0], nh: [13 * u + 3, lerp(17, -16, u)], nc: 70, fh: [-13 * u - 3, lerp(17, -16, u)], fc: 110, eyes: 2 };
      }),
    },
    // The death: he buckles, sinks into his pool and flakes away.
    death: {
      fps: 10, loop: false,
      frames: seq(10, (t, i) => ({
        by: Math.min(12, i * 3), lean: -6 * Math.min(1, t * 2), flare: 0.5, wave: i, nh: [5, 18], nc: -90, fh: [-4, 18], fc: -90,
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
