/**
 * The Kings' animation builder (BOSSES stream): SpriteCook key poses (`poses.ts`) turned into every clip a King's fight
 * plays, at build time. Pose to pose, Hollow Knight style: strong held poses carry the read, and small pixel-exact moves
 * carry the life (no rotation, no scaling):
 * - **Breath:** the upper body sinks 1 px over the waist line and rises again; the ghast floats instead (the whole
 *   figure bobs, his hem wavers).
 * - **Windups:** the key pose settles in from a lower crouch, holds, strains (a 1-px tremble), and the last frames carry
 *   the `#fff4c8` glint on the weapon (DESIGN_BIBLE §12.6, the boss law).
 * - **Strikes:** the impact pose lands compressed (the upper body 2 px low) and settles.
 * - **Glow:** a King's accents brighten through a windup and pulse in the idle (a palette swap, not a new colour).
 * - **Phase 2** (every clip again, suffixed `2`): hotter accents and a glowing rim around the silhouette; the roar
 *   carries the change half way through; the death dissolves the damaged look.
 *
 * Frames: feet (or the hem) on the bottom row, facing right, the body's anchor on the frame's centre column. Palette
 * index 0 is transparent. Deterministic.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { ghastClips, type GhastSpec } from './ghast.ts';
import { importPoses, lightness, type Pose } from './poses.ts';

export type PoseName = 'idle' | 'walk' | 'roar' | 'raise' | 'slam' | 'draw' | 'sweep' | 'cast' | 'spent';
/** The SpriteCook sheet's cells, row-major (the prompt's order). */
export const POSE_ORDER: readonly PoseName[] = ['idle', 'walk', 'roar', 'raise', 'slam', 'draw', 'sweep', 'cast', 'spent'];

export const GLINT = '#fff4c8';

export interface KingArtSpec {
  readonly id: string;
  readonly file: string;
  readonly ramps: readonly string[];
  readonly colours: number;
  readonly keep: readonly string[];
  /** The body's centre column per pose (pose px); default the figure's mass centre. */
  readonly anchor?: Partial<Record<PoseName, number>>;
  /** Where the glint sits on the last windup frames (pose px), per windup pose. */
  readonly glint: Partial<Record<PoseName, readonly [number, number]>>;
  /** The breath's split row as a fraction of the pose's height from the top. */
  readonly waist: number;
  /** A ghost: floats (bobs 0–3 px) and his hem wavers, instead of breathing. */
  readonly float?: boolean;
  /** A ghast (K♠): every clip is built by `ghast.ts` instead (the robe ripples, smoke, afterimages, 16- and 24-frame clips). */
  readonly ghast?: GhastSpec;
  /** The glow pulse (idle peak, windup gathering): colour swaps within the palette. */
  readonly pulse: readonly (readonly [string, string])[];
  /** Phase 2's hotter accents: colour swaps within the palette. */
  readonly hot: readonly (readonly [string, string])[];
  /** Phase 2's rim colour (added to the palette if it is not there). */
  readonly rim: string;
  /** Pose fixes after the import (erase a stray prop, paste a weapon back into a hand). */
  fix?(poses: Record<PoseName, Pose>, find: (hex: string) => number): void;
  /** Which pose plays the decree windup and active (the Iron Oak King: the charge's crouch and run). */
  readonly castPose: PoseName;
  /** The Iron Oak King: his decree is the cavalry charge (`chargeWindup`, `charge`) instead of `decreeWindup`, `decree`. */
  readonly charge?: boolean;
}

export type Frame = Uint8Array;

/** The tools a clip is made with. */
export interface Builder {
  readonly W: number;
  readonly H: number;
  pose(name: PoseName): Pose;
  /** A pose placed on its anchor: `dx` right, `lift` px up, `upper` px the upper body sinks (breath, impact). */
  place(name: PoseName, o?: { dx?: number; lift?: number; upper?: number; waver?: number }): Frame;
  /** Colour swaps on a frame (copy). */
  swap(f: Frame, pairs: readonly (readonly [string, string])[]): Frame;
  /** The glint on a frame at a pose point (`big` = the star, else a dot). */
  glint(f: Frame, name: PoseName, big: boolean, o?: { dx?: number; lift?: number }): Frame;
}

const bobF = [0, 1, 2, 3, 3, 2, 1, 0];
const breathF = [0, 0, 1, 1, 1, 1, 0, 0];
const trem = (i: number): number => [0, 1, 0, -1][i % 4]!;

export function buildKingSheet(spec: KingArtSpec): GridSheet {
  const im = importPoses({ file: spec.file, ramps: spec.ramps, colours: spec.colours, keep: spec.keep });
  const palette = [...im.palette];
  const find = (hex: string): number => {
    const i = palette.findIndex((c) => c.toLowerCase() === hex.toLowerCase());
    if (i > 0) return i;
    palette.push(hex);
    return palette.length - 1;
  };
  const poses = Object.fromEntries(POSE_ORDER.map((n, i) => [n, im.poses[i]!])) as Record<PoseName, Pose>;
  spec.fix?.(poses, find);
  const G = find(GLINT);
  const RIM = find(spec.rim);
  // Darkest indices (the outline family) for the rim.
  const dark = new Set(palette.map((c, i) => ({ c, i })).filter((e) => e.i > 0 && e.i !== G && e.i !== RIM).sort((a, b) => lightness(a.c) - lightness(b.c)).slice(0, 3).map((e) => e.i));

  const anchorOf = (n: PoseName): number => {
    const a = spec.anchor?.[n];
    if (a !== undefined) return a;
    const p = poses[n];
    let s = 0;
    let m = 0;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.px[y * p.w + x]) {
      s += x;
      m++;
    }
    return Math.round(s / Math.max(1, m));
  };
  let half = 0;
  let tall = 0;
  for (const n of POSE_ORDER) {
    const a = anchorOf(n);
    half = Math.max(half, a + 4, poses[n].w - a + 4);
    tall = Math.max(tall, poses[n].h);
  }
  const W = half * 2;
  const H = tall + 6;
  const CX = half;

  const b: Builder = {
    W,
    H,
    pose: (n) => poses[n],
    place(n, o = {}) {
      const p = poses[n];
      const f = new Uint8Array(W * H);
      const x0 = CX - anchorOf(n) + (o.dx ?? 0);
      const y0 = H - p.h - (o.lift ?? 0);
      const split = Math.round(p.h * spec.waist);
      const up = o.upper ?? 0;
      for (let y = 0; y < p.h; y++) {
        // The breath: rows above the waist drawn `up` px lower (the waist rows they cover are dropped).
        const ty = y < split ? y + up : y;
        if (y >= split && y < split + up) continue;
        // The hem's waver (a ghost): the bottom fifth sways a pixel, row bands out of phase.
        const sway = o.waver !== undefined && y > p.h * 0.8 ? Math.round(Math.sin(y * 0.55 + o.waver) * 0.9) : 0;
        const robe = anchorOf(n) + 12;
        for (let x = 0; x < p.w; x++) {
          const v = p.px[y * p.w + x]!;
          if (!v) continue;
          // The staff stands in front of the robe: only the robe's side sways.
          const fx = x0 + x + (x < robe ? sway : 0);
          const fy = y0 + ty;
          if (fx >= 0 && fx < W && fy >= 0 && fy < H) f[fy * W + fx] = v;
        }
      }
      return f;
    },
    swap(f, pairs) {
      const m = new Uint8Array(palette.length).map((_, i) => i);
      for (const [a, c] of pairs) m[find(a)] = find(c);
      return f.map((v) => m[v]!);
    },
    glint(f, n, big, o = {}) {
      const pt = spec.glint[n];
      if (!pt) return f;
      const g = f.slice();
      const gx = CX - anchorOf(n) + pt[0] + (o.dx ?? 0);
      const gy = H - poses[n].h - (o.lift ?? 0) + pt[1];
      const dots: [number, number][] = big ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1]] : [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]];
      for (const [dx, dy] of dots) {
        const x = gx + dx;
        const y = gy + dy;
        if (x >= 0 && x < W && y >= 0 && y < H) g[y * W + x] = G;
      }
      return g;
    },
  };

  /** Phase 2's look: hotter accents, a rim on the outline above and to the sides. */
  const hot = (f: Frame): Frame => {
    const g = b.swap(f, spec.hot);
    const out = g.slice();
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const k = y * W + x;
        if (!dark.has(g[k]!)) continue;
        const open = (y > 0 && !g[k - W]) || (x > 0 && !g[k - 1]) || (x < W - 1 && !g[k + 1]);
        if (open) out[k] = RIM;
      }
    return out;
  };
  /** The death: pixels fall away in a scattered order (a seeded hash), top first, the last ones flaring as motes. */
  const dissolve = (f: Frame, t: number): Frame =>
    f.map((v, k) => {
      if (!v) return 0;
      let x = Math.imul(k + 1, 0x9e3779b1);
      x ^= x >>> 15;
      x = Math.imul(x, 0x85ebca6b);
      x ^= x >>> 13;
      x = Math.imul(x, 0xc2b2ae35);
      x ^= x >>> 16;
      const hsh = 0.7 * ((x >>> 0) / 4294967296) + 0.3 * (Math.floor(k / W) / H);
      if (hsh < t) return 0;
      return hsh < t + 0.06 ? G : v;
    });

  if (spec.ghast) {
    const ghost = ghastClips({ W, H, CX, waist: spec.waist, palette, poses, pulse: spec.pulse, rim: spec.rim, anchorOf, swap: b.swap, glint: b.glint, hot, dissolve }, spec.ghast);
    return encode(ghost);
  }

  const live = (n: PoseName, i: number, extra: { dx?: number; upper?: number; lift?: number } = {}): Frame =>
    spec.float
      ? b.place(n, { ...extra, lift: (extra.lift ?? 0) + bobF[i % 8]!, waver: i * 0.8 })
      : b.place(n, { ...extra, upper: (extra.upper ?? 0) + breathF[i % 8]! });
  const liftOf = (i: number): number => (spec.float ? bobF[i % 8]! : 0);

  /** A windup: settle into the key pose, hold, strain, glow gathering, the glint on the last two frames. */
  const windup = (n: PoseName, frames: number): Frame[] =>
    Array.from({ length: frames }, (_, i) => {
      if (i === 0) return live('idle', 0);
      const settle = i === 1 ? 2 : i === 2 ? 1 : 0;
      const dx = i >= frames - 4 ? trem(i) : 0;
      let f = b.place(n, { dx, upper: settle, lift: liftOf(i), ...(spec.float ? { waver: i * 0.8 } : {}) });
      if (i >= Math.floor(frames / 2)) f = b.swap(f, spec.pulse);
      if (i >= frames - 2) f = b.glint(f, n, i === frames - 1, { dx, lift: liftOf(i) });
      return f;
    });
  /** A strike: lands compressed, settles. */
  const strike = (n: PoseName, frames: number, lunge = 0): Frame[] =>
    Array.from({ length: frames }, (_, i) => b.place(n, { upper: i === 0 ? 2 : i === 1 ? 1 : 0, dx: i < 2 ? -lunge * (2 - i) : 0, lift: liftOf(i), ...(spec.float ? { waver: i * 0.8 } : {}) }));
  /** A re-gather between two blows (phase 2's Double Slam, Backhand): the key pose again, the pulse, the glint last. */
  const regather = (n: PoseName, frames: number): Frame[] =>
    Array.from({ length: frames }, (_, i) => {
      const f = b.swap(b.place(n, { upper: i === 0 ? 1 : 0, lift: liftOf(i), ...(spec.float ? { waver: i * 0.8 } : {}) }), spec.pulse);
      return i === frames - 1 ? b.glint(f, n, true, { lift: liftOf(i) }) : f;
    });
  const loop = (n: PoseName, frames: number, pulse = false): Frame[] =>
    Array.from({ length: frames }, (_, i) => {
      const f = live(n, i);
      return pulse && i >= 2 && i <= 5 ? b.swap(f, spec.pulse) : f;
    });

  const walk = (): Frame[] =>
    spec.float
      ? Array.from({ length: 8 }, (_, i) => b.place('walk', { lift: bobF[i]!, waver: i * 1.1 }))
      : Array.from({ length: 8 }, (_, i) => b.place(i < 4 ? 'walk' : 'idle', { upper: i % 4 === 1 ? 1 : 0, lift: i % 4 === 2 ? 1 : 0 }));

  const one: Record<string, Frame[]> = {
    idle: loop('idle', 8, true),
    move: walk(),
    slamWindup: windup('raise', 12),
    slam: strike('slam', 6),
    // The Double Slam (66 ticks @ 20 fps): the blow, raised again (the glint), the second blow from frame 6.
    reslam: [...strike('slam', 3), ...regather('raise', 3), ...strike('slam', 5)],
    // Stuck in the floor after the slam (the punish window): the impact pose, breathing hard.
    recover: Array.from({ length: 8 }, (_, i) => live('slam', i)),
    cleaveWindup: windup('draw', 12),
    cleave: strike('sweep', 8, 1),
    // The Backhand (60 ticks @ 30 fps): the arc, drawn back again (the glint), the second arc from frame 8.
    recleave: [...strike('sweep', 4, 1), ...regather('draw', 4), ...strike('sweep', 7, 1)],
    rest: loop('idle', 8),
    ...(spec.charge
      ? {
          // The charge: the crouch behind the lane glow, then the headlong run (a gallop's bob, 4 frames).
          chargeWindup: windup(spec.castPose, 12),
          charge: [0, 1, 2, 1].map((u, i) => b.place(spec.castPose, { upper: u, dx: i % 2 })),
        }
      : {
          decreeWindup: windup(spec.castPose, 12),
          decree: Array.from({ length: 6 }, (_, i) => (i % 2 ? b.swap(live(spec.castPose, i), spec.pulse) : live(spec.castPose, i))),
        }),
    // Spent after the decree or the charge (the guard is open): slumped, heaving.
    spent: Array.from({ length: 8 }, (_, i) => live('spent', i)),
  };
  const clips: Record<string, Frame[]> = {};
  for (const [k, v] of Object.entries(one)) {
    clips[k] = v;
    clips[`${k}2`] = v.map(hot);
  }
  // The roar: the phase change, shaking, the damaged look arriving half way.
  clips['roar'] = [0, 2, -2, 1, -1, 2, -2, 1, -1, 0].map((dx, i) => (i < 5 ? b.place('roar', { dx, lift: liftOf(i) }) : hot(b.place('roar', { dx, lift: liftOf(i) }))));
  clips['death'] = Array.from({ length: 6 }, (_, i) => dissolve(hot(b.place('spent')), (i + 1) / 7));

  return encode(clips);

  function encode(all: Record<string, Frame[]>): GridSheet {
    const digits = '0123456789abcdefghijklmnopqrstuvwxyz';
    const enc = (f: Frame): string[] => Array.from({ length: H }, (_, y) => Array.from(f.subarray(y * W, (y + 1) * W), (v) => digits[v]!).join(''));
    return { id: spec.id, palette, frameW: W, frameH: H, clips: Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.map(enc)])) };
  }
}

/** Pose edit: clears a pose's pixels where `pred(x, y, v)` holds, then drops pieces smaller than `minPiece`. */
export function erase(p: Pose, pred: (x: number, y: number, v: number) => boolean, minPiece = 8): void {
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.px[y * p.w + x] && pred(x, y, p.px[y * p.w + x]!)) p.px[y * p.w + x] = 0;
  const seen = new Uint8Array(p.w * p.h);
  for (let k0 = 0; k0 < p.px.length; k0++) {
    if (!p.px[k0] || seen[k0]) continue;
    const piece = [k0];
    seen[k0] = 1;
    for (let j = 0; j < piece.length; j++) {
      const k = piece[j]!;
      const x = k % p.w;
      const y = (k - x) / p.w;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= p.w || ny >= p.h) continue;
          const nk = ny * p.w + nx;
          if (p.px[nk] && !seen[nk]) {
            seen[nk] = 1;
            piece.push(nk);
          }
        }
    }
    if (piece.length < minPiece) for (const k of piece) p.px[k] = 0;
  }
}

/** Pose edit: a copy of `p` with transparent margins added (left/top shift its coordinates; right/bottom do not). */
export function grow(p: Pose, left: number, top: number, right: number, bottom: number): Pose {
  const w = p.w + left + right;
  const h = p.h + top + bottom;
  const px = new Uint8Array(w * h);
  for (let y = 0; y < p.h; y++) px.set(p.px.subarray(y * p.w, (y + 1) * p.w), (y + top) * w + left);
  return { w, h, px };
}

/** Pose edit: copies the pixels of `from` that `pred` picks onto `to`, shifted by (dx, dy). */
export function paste(from: Pose, to: Pose, dx: number, dy: number, pred: (x: number, y: number, v: number) => boolean): void {
  for (let y = 0; y < from.h; y++)
    for (let x = 0; x < from.w; x++) {
      const v = from.px[y * from.w + x]!;
      if (!v || !pred(x, y, v)) continue;
      const tx = x + dx;
      const ty = y + dy;
      if (tx >= 0 && ty >= 0 && tx < to.w && ty < to.h) to.px[ty * to.w + tx] = v;
    }
}

/** Distance from (x, y) to the segment a–b (for picking a blade out of a pose). */
export function segDist(x: number, y: number, a: readonly [number, number], c: readonly [number, number]): number {
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(x - (a[0] + vx * t), y - (a[1] + vy * t));
}
