/**
 * The ghast's motion (BOSSES stream): the clips of a floating King (K♠, the King of the Pale Throne), built from the same
 * key poses as `kingArt.ts` but moving like ink in water (the user, 2026-12-11: "more fluid and menacing"):
 * - **The robe ripples:** a wave runs down from the waist and grows toward the hem; the staff, its bell and the crown stay
 *   rigid (per-pose staff lines and the gold colours).
 * - **Smoke:** ink wisps peel off the hem's tatters and drift behind him, thinning as they go.
 * - **Glide:** a slow float (16-frame loops); he rises through a windup, looming, drops into the blow and settles.
 * - **Afterimages:** a strike leaves its windup pose behind as a fading smear; the glide leaves an outline echo.
 * - **Eyes:** two crimson points in every pose that streak behind him when he moves fast; phase 2 they blaze.
 *
 * The clip lengths here are the ones `src/content/court/bosses/pale.ts` plays (`GHAST_ANIMS`): keep the two in step.
 * Deterministic (a hash, no RNG); no colour is added to the sheet's palette.
 */
import type { Frame, PoseName } from './kingArt.ts';
import type { Pose } from './poses.ts';

type Pt = readonly [number, number];

export interface GhastSpec {
  /** The staff per pose (pose px, a polyline): it stays rigid while the robe ripples. */
  readonly staff: Partial<Record<PoseName, readonly Pt[]>>;
  /** Colours that never ripple (the crescent, the bell, the crown). */
  readonly rigid: readonly string[];
  /** The eyes per pose (pose px). */
  readonly eyes: Partial<Record<PoseName, readonly Pt[]>>;
  readonly eye: string;
  /** Smoke, young to old (dark to pale: it fades into the pale kingdom). */
  readonly smoke: readonly [string, string, string];
  /** Afterimages: the smear, its thinning. */
  readonly echo: readonly [string, string];
}

/** What the ghast builder borrows from `buildKingSheet`. */
export interface GhastKit {
  readonly W: number;
  readonly H: number;
  readonly CX: number;
  readonly waist: number;
  readonly palette: readonly string[];
  readonly poses: Record<PoseName, Pose>;
  readonly pulse: readonly (readonly [string, string])[];
  readonly rim: string;
  anchorOf(n: PoseName): number;
  swap(f: Frame, pairs: readonly (readonly [string, string])[]): Frame;
  glint(f: Frame, n: PoseName, big: boolean, o: { dx?: number; lift?: number }): Frame;
  hot(f: Frame): Frame;
  dissolve(f: Frame, t: number): Frame;
}

/** One frame: a pose placed and rippled, and what rides on it. */
interface Shot {
  readonly pose: PoseName;
  readonly dx?: number;
  readonly lift?: number;
  readonly upper?: number;
  /** The wave's phase and amplitude (px at the hem); `drag` pulls the hem back (px at the hem). */
  readonly t: number;
  readonly amp: number;
  readonly drag?: number;
  readonly echo?: { readonly pose: PoseName; readonly dx?: number; readonly lift?: number; readonly style: 'smear' | 'thin' | 'edge' };
  /** The eyes streak opposite this motion: [vx, vy, length]. */
  readonly trail?: readonly [number, number, number];
  readonly pulse?: boolean;
  /** 1 the glint's dot, 2 its star. */
  readonly glint?: 1 | 2;
  /** Wisps born this frame. */
  readonly smoke?: number;
  /** The roar's second half: phase 2 arrives. */
  readonly hot?: boolean;
}

const TAU = Math.PI * 2;
const ease = (u: number): number => 1 - (1 - Math.max(0, Math.min(1, u))) ** 3;
const trem = (i: number): number => [0, 1, 0, -1][i % 4]!;
/** The float: 0–4 px over 16 frames, a slow sine. */
const bob = (i: number): number => Math.round(2 - 2 * Math.cos((TAU * i) / 16));
const breath = (i: number): number => [0, 0, 1, 1, 1, 1, 0, 0][i % 8]!;

function hash(a: number, b: number, c: number): number {
  let x = Math.imul(a + 0x632be5ab, 0x9e3779b1) ^ Math.imul(b + 0x2c1b3c6d, 0x85ebca6b) ^ Math.imul(c + 0x297a2d39, 0xc2b2ae35);
  x ^= x >>> 15;
  x = Math.imul(x, 0x2c1b3c6d);
  x ^= x >>> 12;
  x = Math.imul(x, 0x297a2d39);
  x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}

function segDist(x: number, y: number, a: Pt, c: Pt): number {
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(x - (a[0] + vx * t), y - (a[1] + vy * t));
}

export function ghastClips(k: GhastKit, g: GhastSpec): Record<string, Frame[]> {
  const { W, H, CX, poses } = k;
  const idx = (hex: string): number => {
    const i = k.palette.findIndex((c) => c.toLowerCase() === hex.toLowerCase());
    if (i <= 0) throw new Error(`ghast: ${hex} is not in the sheet's palette`);
    return i;
  };
  const EYE = idx(g.eye);
  const SMOKE = g.smoke.map(idx);
  const ECHO = g.echo.map(idx);
  const RIM = idx(k.rim);
  const rigidColour = new Set(g.rigid.map(idx));
  // The outline family (the two darkest colours): eye trails may cross them.
  const darkest = new Set(k.palette.map((c, i) => ({ c, i })).filter((e) => e.i > 0).sort((a, b) => lum(a.c) - lum(b.c)).slice(0, 2).map((e) => e.i));

  // Rigid pixels per pose: near the staff, or gold.
  const rigid = {} as Record<PoseName, Uint8Array>;
  for (const n of Object.keys(poses) as PoseName[]) {
    const p = poses[n];
    const line = g.staff[n] ?? [];
    const m = new Uint8Array(p.w * p.h);
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) {
        const v = p.px[y * p.w + x]!;
        if (!v) continue;
        let r = rigidColour.has(v);
        for (let s = 0; !r && s + 1 < line.length; s++) r = segDist(x, y, line[s]!, line[s + 1]!) <= 2.3;
        if (r) m[y * p.w + x] = 1;
      }
    rigid[n] = m;
  }

  /** A pose placed (anchor, lift, the breath's `upper`), its robe rippled; `kind` marks robe (1) and rigid (2) pixels. */
  const body = (s: Shot): { f: Frame; kind: Uint8Array; eyes: Pt[] } => {
    const p = poses[s.pose];
    const f = new Uint8Array(W * H);
    const kind = new Uint8Array(W * H);
    const x0 = CX - k.anchorOf(s.pose) + (s.dx ?? 0);
    const y0 = H - p.h - (s.lift ?? 0);
    const split = Math.round(p.h * k.waist);
    const up = s.upper ?? 0;
    const rm = rigid[s.pose];
    for (const pass of [1, 2])
      for (let y = 0; y < p.h; y++) {
        if (y >= split && y < split + up) continue;
        const ty = y < split ? y + up : y;
        const u = y < split ? 0 : (y - split) / Math.max(1, p.h - 1 - split);
        const ox = u > 0 ? Math.round(s.amp * u ** 1.3 * Math.sin(s.t - (y - split) * 0.21) - (s.drag ?? 0) * u ** 1.5) : 0;
        for (let x = 0; x < p.w; x++) {
          const v = p.px[y * p.w + x]!;
          if (!v || (pass === 2) !== (rm[y * p.w + x] === 1)) continue;
          const fx = x0 + x + (pass === 1 ? ox : 0);
          const fy = y0 + ty;
          if (fx < 0 || fx >= W || fy < 0 || fy >= H) continue;
          f[fy * W + fx] = v;
          kind[fy * W + fx] = pass;
        }
      }
    const eyes: Pt[] = [];
    for (const [ex, ey] of g.eyes[s.pose] ?? []) {
      const fx = x0 + ex;
      const fy = y0 + (ey < split ? ey + up : ey);
      if (fx < 0 || fx >= W || fy < 0 || fy >= H) continue;
      f[fy * W + fx] = EYE;
      kind[fy * W + fx] = 2;
      eyes.push([fx, fy]);
    }
    return { f, kind, eyes };
  };

  /** The hem's tatter tips (local low points of the robe in the bottom third). */
  const tips = (s: Shot, kind: Uint8Array): Pt[] => {
    const lo = H - (s.lift ?? 0) - Math.round(poses[s.pose].h * 0.34);
    const yb = new Int16Array(W).fill(-1);
    for (let x = 0; x < W; x++)
      for (let y = H - 1; y >= lo; y--)
        if (kind[y * W + x] === 1) {
          yb[x] = y;
          break;
        }
    const out: Pt[] = [];
    for (let x = 0; x < W; x++) {
      const v = yb[x]!;
      if (v < 0) continue;
      if (v > (x > 0 ? yb[x - 1]! : -1) && v >= (x < W - 1 ? yb[x + 1]! : -1)) out.push([x, v]);
    }
    return out;
  };

  const put = (f: Frame, x: number, y: number, c: number, over?: Set<number>): void => {
    const X = Math.round(x);
    const Y = Math.round(y);
    if (X < 0 || X >= W || Y < 0 || Y >= H) return;
    const v = f[Y * W + X]!;
    if (!v || over?.has(v)) f[Y * W + X] = c;
  };

  /** A clip's frames, phase 1 and phase 2 (the hot look under the smoke, the smoke edged in the rim colour). */
  const clip = (shots: readonly Shot[], o: { loop: boolean; seed: number; back?: number }): { one: Frame[]; two: Frame[] } => {
    const n = shots.length;
    const bodies = shots.map(body);
    // The wisps: born on a tip, drifting back (left: he faces right) and curling, life 5–8 frames.
    const back = o.back ?? 1;
    const tipsOf = shots.map((s, b) => tips(s, bodies[b]!.kind));
    const wisps: { b: number; x: number; y: number; vx: number; vy: number; life: number; ph: number }[] = [];
    shots.forEach((s, b) => {
      const rate = s.smoke ?? 0;
      const count = Math.floor(rate) + (hash(o.seed, b, 99) < rate % 1 ? 1 : 0);
      const tp = tipsOf[b]!;
      for (let j = 0; j < count && tp.length; j++) {
        const r = (m: number): number => hash(o.seed, b * 8 + j, m);
        const tip = tp[Math.floor(r(1) * tp.length)]!;
        wisps.push({ b, x: tip[0], y: tip[1], vx: -(0.35 + 0.65 * r(2)) * back, vy: -0.4 + 0.45 * r(3), life: 5 + Math.floor(r(4) * 4), ph: r(5) * TAU });
      }
    });
    const render = (i: number, two: boolean): Frame => {
      const s = shots[i]!;
      const { f: f0, eyes } = bodies[i]!;
      let f: Frame = f0.slice();
      // The eyes streak opposite the motion (over the hood's dark, never over the robe's lit folds).
      if (s.trail) {
        const [vx, vy, len] = s.trail;
        for (const [ex, ey] of eyes) for (let q = 1; q <= len; q++) put(f, ex - vx * q, ey - vy * q, EYE, darkest);
      }
      if (s.pulse) f = k.swap(f, k.pulse);
      if (two || s.hot) f = k.hot(f);
      // The afterimage, behind him.
      if (s.echo) {
        const e = body({ pose: s.echo.pose, dx: s.echo.dx ?? 0, lift: s.echo.lift ?? 0, t: s.t, amp: s.amp }).f;
        for (let y = 0; y < H; y++)
          for (let x = 0; x < W; x++) {
            const kk = y * W + x;
            if (!e[kk] || f[kk]) continue;
            if (s.echo.style === 'smear') f[kk] = ECHO[0]!;
            else if (s.echo.style === 'thin') {
              if ((x + y) % 2 === 0) f[kk] = ECHO[1]!;
            } else {
              const edge = !e[kk - 1] || !e[kk + 1] || !e[kk - W] || !e[kk + W];
              if (edge) f[kk] = ECHO[1]!;
            }
          }
      }
      // The hem streams: each tatter tip trails a curling ink streak back and down, its length breathing with the wave.
      for (const [tx, ty] of tipsOf[i]!) {
        const len = Math.round(1.6 + 2.4 * Math.sin(s.t * 1.3 + tx * 0.45));
        for (let q = 1; q <= len; q++) put(f, tx - q * 0.9 * back, ty + q * 0.3 + Math.sin(q * 0.9 + s.t) * 0.6, q <= 2 ? SMOKE[0]! : SMOKE[1]!);
      }
      // The smoke.
      for (const w of wisps) {
        let age = i - w.b;
        if (o.loop) age = (age + n) % n;
        if (age < 0 || age >= w.life) continue;
        const a = age / w.life;
        const c = a < 0.34 ? SMOKE[0]! : a < 0.67 ? (two ? RIM : SMOKE[1]!) : SMOKE[2]!;
        const len = a < 0.5 ? 5 : a < 0.8 ? 3 : 2;
        // A continuous streak: its points a pixel apart along the path behind the head.
        const step = 1 / Math.max(0.3, Math.hypot(w.vx, w.vy));
        for (let q = 0; q < len; q++) {
          const tt = (age + 1) * 1.6 - q * step;
          put(f, w.x + w.vx * tt, w.y + w.vy * tt + Math.sin(tt * 0.7 + w.ph) * 0.8, c);
        }
      }
      if (s.glint) f = k.glint(f, s.pose, s.glint === 2, { dx: s.dx ?? 0, lift: s.lift ?? 0 });
      return f;
    };
    return { one: shots.map((_, i) => render(i, false)), two: shots.map((_, i) => render(i, true)) };
  };

  // ---- The shots ----
  const float = (pose: PoseName, amp: number, extra: (i: number) => Partial<Shot> = () => ({})) => (_: unknown, i: number): Shot => ({ pose, lift: bob(i), t: (TAU * i) / 16, amp, ...extra(i) });
  /** A windup: sink, the key pose rising `rise` px (eased; `coil` px back), the hold trembling, the glow, the glint last. */
  const windup = (pose: PoseName, rise: number, coil = 0): Shot[] =>
    Array.from({ length: 24 }, (_, i): Shot => {
      if (i === 0) return { pose: 'idle', t: 0, amp: 1.7, smoke: 0.6 };
      if (i === 1) return { pose: 'idle', upper: 1, t: 0.5, amp: 1.9, smoke: 0.6 };
      const u = ease((i - 2) / 13);
      const hold = i >= 16;
      return {
        pose,
        upper: i === 2 ? 2 : i === 3 ? 1 : 0,
        lift: Math.round(rise * u),
        dx: -Math.round(coil * u) + (hold ? trem(i) : 0),
        t: i * 0.5,
        amp: hold ? 2.4 : 2,
        pulse: i >= 12,
        glint: i === 23 ? 2 : i === 22 ? 1 : undefined,
        smoke: hold ? 1 : 0.7,
      };
    });
  /** A blow: lands compressed (the upper body low), the windup pose left behind as a smear, the eyes streaking; settles. */
  const strike = (pose: PoseName, n: number, o: { from: PoseName; fromLift: number; fromDx?: number; trail: readonly [number, number]; lunge?: number; drag?: number }): Shot[] =>
    Array.from({ length: n }, (_, i): Shot => ({
      pose,
      upper: i === 0 ? 2 : i === 1 ? 1 : 0,
      dx: Math.max(0, (o.lunge ?? 0) - i),
      t: i * 0.6,
      amp: Math.max(1.5, 3.4 - i * 0.2),
      drag: Math.max(0, (o.drag ?? 0) - i * 0.5),
      echo: i < 2 ? { pose: o.from, lift: o.fromLift, dx: o.fromDx ?? 0, style: i === 0 ? 'smear' : 'thin' } : undefined,
      trail: i < 3 ? [o.trail[0], o.trail[1], 4 - i] : undefined,
      smoke: i < 2 ? 2.5 : 0.8,
    }));
  /** Gathered again between two blows: the key pose rising, the glow, the glint last. */
  const regather = (pose: PoseName, n: number, rise: number, coil = 0): Shot[] =>
    Array.from({ length: n }, (_, i): Shot => {
      const u = ease((i + 1) / n);
      return { pose, upper: i === 0 ? 1 : 0, lift: Math.round(rise * u), dx: -Math.round(coil * u), t: i * 0.6, amp: 2.4, pulse: true, glint: i === n - 1 ? 2 : undefined, smoke: 0.8 };
    });

  const SLAM = { from: 'raise' as PoseName, fromLift: 5, trail: [0, 1] as const };
  const CLEAVE = { from: 'draw' as PoseName, fromLift: 3, fromDx: -2, trail: [1, 0] as const, lunge: 3, drag: 2.5 };
  const one: Record<string, { shots: Shot[]; loop: boolean; back?: number }> = {
    idle: { shots: Array.from({ length: 16 }, float('idle', 1.7, (i) => ({ pulse: i >= 5 && i <= 10, smoke: 1 }))), loop: true },
    // The glide: lower, quicker ripple, the hem dragged back, an outline echo behind, the eyes streaking.
    move: {
      shots: Array.from({ length: 16 }, (_, i): Shot => {
        const lift = Math.round(1 + Math.sin((TAU * i) / 8));
        return { pose: 'walk', lift, t: (TAU * i) / 8, amp: 2.4, drag: 1.2, echo: { pose: 'walk', dx: -7, lift, style: 'edge' }, trail: [1, 0, 3], smoke: 1.2 };
      }),
      loop: true,
      back: 1.6,
    },
    slamWindup: { shots: windup('raise', 5), loop: false },
    slam: { shots: strike('slam', 12, SLAM), loop: false },
    // The Double Slam (22 @ 40): the blow, raised again (the glint), the second blow from frame 12 (tick 36).
    reslam: { shots: [...strike('slam', 6, SLAM), ...regather('raise', 6, 4), ...strike('slam', 10, { ...SLAM, fromLift: 4 })], loop: false },
    // Stuck in the floor after the slam (the punish window): the staff planted, the robe heaving.
    recover: { shots: Array.from({ length: 16 }, (_, i): Shot => ({ pose: 'slam', upper: breath(i), t: (TAU * i) / 16, amp: 1.5, smoke: 0.5 })), loop: true },
    cleaveWindup: { shots: windup('draw', 3, 2), loop: false },
    cleave: { shots: strike('sweep', 8, CLEAVE), loop: false },
    // The Backhand (15 @ 30): the arc, drawn back again (the glint), the second arc from frame 8.
    recleave: { shots: [...strike('sweep', 4, CLEAVE), ...regather('draw', 4, 3, 2), ...strike('sweep', 7, CLEAVE)], loop: false },
    rest: { shots: Array.from({ length: 16 }, float('idle', 1.5, () => ({ smoke: 0.8 }))), loop: true },
    decreeWindup: { shots: windup('cast', 5), loop: false },
    // The decree: held aloft, the robe streaming, the eyes and crescent pulsing.
    decree: { shots: Array.from({ length: 12 }, (_, i): Shot => ({ pose: 'cast', lift: 5, t: i * 0.9, amp: 2.8, pulse: i % 4 >= 2, smoke: 1.5 })), loop: true },
    // Spent (guard open): sunk to the floor, heaving.
    spent: { shots: Array.from({ length: 16 }, (_, i): Shot => ({ pose: 'spent', upper: breath(i), t: (TAU * i) / 16, amp: 1.2, smoke: 0.4 })), loop: true },
  };

  const clips: Record<string, Frame[]> = {};
  let seed = 1;
  for (const [name, c] of Object.entries(one)) {
    const r = clip(c.shots, { loop: c.loop, seed: seed++, back: c.back });
    clips[name] = r.one;
    clips[`${name}2`] = r.two;
  }
  // The roar (20 @ 28): he swells, shaking, the robe flaring; phase 2 arrives half way.
  const shake = [0, 0, 2, -2, 1, -1, 2, -2, 1, -1];
  clips['roar'] = clip(
    Array.from({ length: 20 }, (_, i): Shot => ({ pose: 'roar', dx: shake[i % 10]!, lift: Math.round(4 * ease(i / 10)), t: i, amp: 3.5, hot: i >= 10, smoke: 2 })),
    { loop: false, seed: seed++, back: 1.3 },
  ).one;
  // The death: the spent pose, hot, dissolving.
  const last = k.hot(body({ pose: 'spent', t: 0, amp: 1.2 }).f);
  clips['death'] = Array.from({ length: 6 }, (_, i) => k.dissolve(last, (i + 1) / 7));
  return clips;
}

function lum(hex: string): number {
  const n = parseInt(hex.slice(1, 7), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
}
