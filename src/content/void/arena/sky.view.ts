/**
 * The Void's skies (VOID stream; §12.6 "starfield parallax", §15.2 "across the table, the silhouette was him"),
 * painted once per scene with `Pix` from the `VOID` ramps. Influences: Hollow Knight's colossal faint silhouettes and
 * Terraria's layered starry skies, Hades' rim light. Three planes per card:
 * - far (scroll 0.04): a dithered nebula river over deep ink and a starfield; for GOD a still of the inferno, the endless
 *   fire. Both are fallbacks without WebGL: the inferno (`inferno.view.ts`) and the chambers' cosmos (`cosmos.view.ts`)
 *   replace this plane live;
 * - mid (0.12): giant black cards tumbling at the fire's edge, rim-lit by it (GOD; the user, 2026-12-09: the fiery void
 *   "instead of the god in the background"), floating temple ruins rim-lit by the galaxy (V-BISHOP), a ring of blood
 *   candles (V-CULTIST), gaunt arms reaching up and pale violet eyes (V-HORROR);
 * - near (0.32): a few drifting black cards edged in gilt (the deck's last trace);
 * plus light shafts (additive). Each plane returns its glowing points (eyes, candles, stars) for the room's lights.
 */
import { VOID } from '../../palettes.ts';
import { INFERNO, INFERNO_FIRE, INFERNO_VIOLET } from './inferno.view.ts';
import { bayer, fbm2, hex, noise2, Pix, rng } from './paint.view.ts';

export type SkyKind = 'god' | 'bishop' | 'cultist' | 'horror';

const R = VOID.ramps;
const V = R['void']!.map(hex);
const G = R['goldEdge']!.map(hex);
const F = R['voidFire']!.map(hex);
const BONE = R['bone']!.map(hex);
const BLOOD = R['blood']!.map(hex);
const DEALER = R['dealer']!.map(hex);

/** Each card's accent: the nebula's bright edge and the colossus's lights. */
const ACCENT: Readonly<Record<SkyKind, { neb: number[]; light: number; seed: number }>> = {
  god: { neb: [V[2]!, V[3]!, V[4]!, F[1]!], light: DEALER[2]!, seed: 1301 },
  bishop: { neb: [V[2]!, V[3]!, G[0]!, G[1]!], light: G[1]!, seed: 2203 },
  cultist: { neb: [V[2]!, BLOOD[0]!, V[3]!, BLOOD[1]!], light: BLOOD[1]!, seed: 3307 },
  horror: { neb: [V[2]!, F[0]!, V[3]!, F[1]!], light: F[2]!, seed: 4409 },
};

/** A glowing point on a plane (px in the plane's texture), for the room to light. */
export interface SkyLight {
  readonly x: number;
  readonly y: number;
  readonly color: number;
  readonly size: number;
  /** Blinks (eyes) or flickers (candles). */
  readonly kind: 'eye' | 'candle' | 'star';
}

export interface Plane {
  readonly pix: Pix;
  readonly lights: SkyLight[];
}

/** Dithers between palette steps: `v` in [0, 1] across `ramp`. */
function step(ramp: readonly number[], v: number, x: number, y: number): number {
  const t = Math.max(0, Math.min(0.9999, v)) * (ramp.length - 1);
  const i = Math.floor(t);
  return t - i > bayer(x, y) ? ramp[Math.min(ramp.length - 1, i + 1)]! : ramp[i]!;
}

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * GOD's far plane: a still of the inferno (the shader's tunnel at time 0): violet flames and rings rushing out of a
 * burning heart a little above the view's centre, their hottest crests licking crimson and orange, the corners falling
 * away into violet-black. Two-fold round the tunnel, the noise wrapping every 32 cells, so there is no seam.
 */
function paintInferno(w: number, h: number): Plane {
  const p = new Pix(w, h);
  const f1 = fbm2(1301, 4, 32);
  const f2 = fbm2(1319, 3, 32);
  const cx = w / 2;
  const cy = h / 2 - 30;
  const I = INFERNO;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const r = Math.hypot(dx * 0.82, dy) + 0.5;
      const z = 96 / r;
      const twist = (Math.atan2(dy, dx) / (Math.PI * 2)) * 2 + z * 0.09;
      const flame = f1(twist * 16, z * 1.25) * 0.65 + f2(twist * 16 + 3, z * 3) * 0.35;
      const ring = 0.5 + 0.5 * Math.sin(z * Math.PI + flame * 5);
      const fade = 1 - 0.6 * smooth(170, 380, r);
      const walls = smooth(0.3, 0.68, flame) * (0.5 + 0.5 * ring) * (0.4 + 0.6 * Math.exp(-r / 240));
      const lick = smooth(I.lick[0], I.lick[1], flame) * (0.3 + 0.7 * ring) * (0.4 + 0.6 * Math.exp(-r / 200));
      const heat = Math.max(lick * I.lickGain, Math.exp(-r / I.coreR) * I.coreGain) * fade;
      const hf = Math.max(0, heat - I.heatCut) * I.heatScale;
      const fi = Math.floor(hf) + (hf - Math.floor(hf) > bayer(x, y) ? 1 : 0);
      if (fi >= 1) p.set(x, y, INFERNO_FIRE[Math.min(5, fi)]!);
      else p.set(x, y, step(INFERNO_VIOLET.slice(0, 5), (I.wallFloor + walls * I.wallGain) * fade, x, y));
    }
  return { pix: p, lights: [] };
}

/** Lights every edge pixel that faces (cx, cy): silhouettes rim-lit by a fire behind and between them. */
function rimToward(p: Pix, c: number, cx: number, cy: number): void {
  const hits: number[] = [];
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) if (p.solid(x, y) && !p.solid(x + Math.sign(Math.round(cx - x)), y + Math.sign(Math.round(cy - y)))) hits.push(x, y);
  for (let i = 0; i < hits.length; i += 2) p.set(hits[i]!, hits[i + 1]!, c);
}

/** The far plane: ink deepening down, a diagonal nebula river, stars (GOD: the inferno). */
export function paintFar(kind: SkyKind, w: number, h: number): Plane {
  if (kind === 'god') return paintInferno(w, h);
  const a = ACCENT[kind];
  const p = new Pix(w, h);
  const neb = fbm2(a.seed, 5, 48);
  const wisp = noise2(a.seed + 5, 32);
  const sky = [V[0]!, V[0]!, V[1]!, V[1]!, V[2]!];
  const cx = w / 2;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let c = step(sky, (y / h) * 0.55 + 0.05, x, y);
      // The river: a broad band falling left to right, its density from the noise.
      const band = Math.exp(-(((y - h * 0.3 - (x - cx) * 0.22) / (h * 0.24)) ** 2));
      const n = neb(x / 70, y / 55) * 0.85 + wisp(x / 18, y / 14) * 0.15;
      const d = Math.max(0, (n - 0.42) * 2.6) * band;
      if (d > 0.08) c = step(a.neb, d * 0.95, x, y);
      p.set(x, y, c);
    }
  const r = rng(a.seed + 11);
  const lights: SkyLight[] = [];
  for (let i = 0; i < (w * h) / 420; i++) {
    const x = Math.floor(r() * w);
    const y = Math.floor(r() * h);
    const pick = r();
    p.set(x, y, pick < 0.55 ? V[3]! : pick < 0.85 ? V[5]! : pick < 0.96 ? BONE[2]! : G[1]!);
  }
  // Bright stars: a cross with a white core; some twinkle in the room view.
  for (let i = 0; i < 26; i++) {
    const x = 4 + Math.floor(r() * (w - 8));
    const y = 4 + Math.floor(r() * (h - 8));
    const col = r() < 0.6 ? BONE[2]! : r() < 0.5 ? F[2]! : G[2]!;
    p.set(x - 1, y, V[5]!);
    p.set(x + 1, y, V[5]!);
    p.set(x, y - 1, V[5]!);
    p.set(x, y + 1, V[5]!);
    p.set(x, y, col);
    if (i < 14) lights.push({ x, y, color: col, size: 10 + Math.floor(r() * 8), kind: 'star' });
  }
  return { pix: p, lights };
}

/** A card outline rotated by `ang` (radians) at (cx, cy), w×h px: corners for `Pix.poly`. */
function cardPts(cx: number, cy: number, w: number, h: number, ang: number): [number, number][] {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x! * c - y! * s, cy + x! * s + y! * c]);
}

/** A black card with a gilt edge and a pip, rotated (painted once: the sprite never rotates at runtime). */
function card(p: Pix, cx: number, cy: number, w: number, h: number, ang: number, body: number, edge: number, pip: number): void {
  p.poly(cardPts(cx, cy, w + 2, h + 2, ang), edge);
  p.poly(cardPts(cx, cy, w, h, ang), body);
  p.poly(cardPts(cx, cy - h * 0.06, w * 0.28, w * 0.28, ang + Math.PI / 4), pip);
}

/** The mid plane: the card's colossus. */
export function paintMid(kind: SkyKind, w: number, h: number): Plane {
  const p = new Pix(w, h);
  const lights: SkyLight[] = [];
  const r = rng(ACCENT[kind].seed + 23);
  const cx = Math.round(w / 2);
  if (kind === 'god') {
    // Giant black cards tumbling at the fire's edge, edged in dark crimson, their fire-facing edges lit bright.
    for (const [x, y, s, ang] of [[0.1, 0.25, 50, -0.35], [0.9, 0.21, 56, 0.4], [0.13, 0.8, 42, 0.25], [0.87, 0.78, 46, -0.2]] as const)
      card(p, w * x, h * y, s, s * 1.4, ang, V[0]!, BLOOD[0]!, V[1]!);
    rimToward(p, BLOOD[1]!, cx, h / 2 - 30);
  } else if (kind === 'bishop') {
    // Floating temple ruins far off under the galaxy (the user, 2026-12-12: "god like"): islands of dark stone hung in
    // the void, colonnades and broken columns on them, a pediment or two, debris drifting; their edges facing the
    // galaxy's core (`cosmos.view.ts`, a little right of the view's middle, high up) catch its gold.
    const isles: readonly (readonly [number, number, number, number, boolean])[] = [
      [96, 322, 92, 5, false], [262, 268, 70, 4, true], [548, 334, 116, 6, true], [690, 250, 64, 3, false],
    ];
    for (const [x0, y0, w0, n, roof] of isles) {
      // The island: a flat slab and a jagged root of rock tapering under it.
      p.rect(x0, y0, w0, 6, V[1]!);
      const root: [number, number][] = [[x0 + 2, y0 + 6]];
      for (let k = 1; k < 6; k++) root.push([x0 + (w0 * k) / 6, y0 + 10 + r() * 26 * Math.sin((k / 6) * Math.PI)]);
      root.push([x0 + w0 - 2, y0 + 6]);
      p.poly(root, V[1]!);
      // The colonnade: n columns, some whole (a capital, a base), some broken short with a jagged top.
      const gap = (w0 - 12) / Math.max(1, n - 1);
      const tall = 30 + Math.floor(r() * 14);
      let whole = 0;
      for (let k = 0; k < n; k++) {
        const cx = Math.round(x0 + 6 + k * gap);
        const broken = !roof && r() < 0.5;
        const ht = broken ? Math.round(tall * (0.35 + r() * 0.4)) : tall;
        p.rect(cx - 3, y0 - ht, 6, ht, V[1]!);
        p.rect(cx - 4, y0 - 3, 8, 3, V[1]!);
        if (!broken) {
          p.rect(cx - 5, y0 - ht - 3, 10, 3, V[1]!);
          whole++;
        } else for (let j = -3; j < 3; j++) if (r() < 0.5) p.set(cx + j, y0 - ht - 1, 0, 0);
      }
      if (roof && whole) {
        // An entablature and a pediment over the colonnade.
        p.rect(x0 + 1, y0 - tall - 7, w0 - 2, 4, V[1]!);
        p.poly([[x0 - 1, y0 - tall - 7], [x0 + w0 / 2, y0 - tall - 7 - Math.round(w0 * 0.22)], [x0 + w0 + 1, y0 - tall - 7]], V[1]!);
        lights.push({ x: Math.round(x0 + w0 / 2), y: y0 - tall - 12, color: G[1]!, size: 16, kind: 'candle' });
      }
      // Debris drifting round it.
      for (let k = 0; k < 5; k++) {
        const dx = x0 + r() * w0;
        const dy = y0 - 10 - r() * 60;
        p.rect(dx, dy, 2 + Math.floor(r() * 5), 2 + Math.floor(r() * 4), V[1]!);
      }
    }
    rimToward(p, G[0]!, 408, 150);
    p.rim(V[3]!);
  } else if (kind === 'cultist') {
    // A great ring of candles turning far off round the eclipse.
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(a) * 240);
      const y = Math.round(h * 0.6 + Math.sin(a) * 58);
      p.rect(x - 2, y, 4, 12, BONE[0]!);
      p.rect(x - 1, y - 4, 2, 4, BLOOD[1]!);
      lights.push({ x, y: y - 3, color: BLOOD[1]!, size: 20, kind: 'candle' });
    }
    p.rim(V[3]!);
  } else {
    // The deep under the black hole: long gaunt arms reaching up out of the dark, splayed fingers, and pale violet eyes
    // opening between them (the Horror is a humanoid now, the user 2026-12-12).
    for (let i = 0; i < 6; i++) {
      const base = Math.round((i + 0.5) * (w / 6) + (r() - 0.5) * 40);
      const reach = h * (0.38 + r() * 0.3);
      const lean = (r() - 0.5) * 0.7;
      const elbow = 0.45 + r() * 0.2;
      let x = base;
      let y = h - 1;
      const bend = (r() < 0.5 ? -1 : 1) * (0.25 + r() * 0.25);
      for (let k = 0; k < reach; k++) {
        const t = k / reach;
        const ang = lean + (t > elbow ? bend : 0);
        x += Math.sin(ang);
        y -= Math.cos(ang);
        const half = t < elbow ? 3.5 - t * 1.5 : 2;
        p.rect(Math.round(x - half), Math.round(y), Math.max(2, Math.round(half * 2)), 1, V[1]!);
      }
      // The hand: a palm and four long fingers splayed upward.
      p.oval(Math.round(x), Math.round(y), 3, 3, V[1]!);
      for (let f = 0; f < 4; f++) {
        const fa = lean + bend - 0.75 + f * 0.5;
        const len = 10 + r() * 6;
        for (let k = 0; k < len; k++) p.set(Math.round(x + Math.sin(fa) * k), Math.round(y - 2 - Math.cos(fa) * k), V[1]!);
      }
    }
    p.rim(V[3]!);
    for (let k = 0; k < 9; k++) {
      const x = 30 + Math.floor(r() * (w - 60));
      const y = 30 + Math.floor(r() * (h * 0.6));
      p.rect(x - 3, y, 7, 1, F[0]!);
      p.rect(x - 1, y, 3, 1, F[2]!);
      p.set(x, y - 1, F[1]!);
      p.set(x, y + 1, F[1]!);
      lights.push({ x, y, color: F[2]!, size: 20, kind: 'eye' });
    }
  }
  return { pix: p, lights };
}

/** The near plane: drifting black cards with gilt edges. */
export function paintNear(kind: SkyKind, w: number, h: number): Plane {
  const p = new Pix(w, h);
  const r = rng(ACCENT[kind].seed + 41);
  for (let i = 0; i < 5; i++) {
    const s = 18 + Math.floor(r() * 26);
    let x = 30 + r() * (w - 60);
    let y = 30 + r() * (h - 60);
    // Keep the sky's heart clear (a black card there reads as a hole in it): the fire's throat (GOD), the galaxy's
    // core, the eclipse, the black hole (the chambers' cosmos sits a little right of the middle, high up).
    const hx = kind === 'god' ? w / 2 : w / 2 + 40;
    const hy = kind === 'god' ? h / 2 : h / 2 - 74;
    const [rx, ry] = kind === 'god' ? [0.32, 0.34] : [0.26, 0.24];
    for (let k = 0; k < 12 && ((x - hx) / (w * rx)) ** 2 + ((y - hy) / (h * ry)) ** 2 < 1; k++) {
      x = 30 + r() * (w - 60);
      y = 30 + r() * (h - 60);
    }
    card(p, x, y, s, Math.round(s * 1.4), (r() - 0.5) * 1.4, V[0]!, r() < 0.5 ? G[0]! : V[3]!, V[2]!);
  }
  // GOD: the fire behind lights their edges that face it.
  if (kind === 'god') rimToward(p, BLOOD[1]!, w / 2, h / 2 - 30);
  return { pix: p, lights: [] };
}

/** Light shafts falling from the top (additive): dithered bands that thin out downward. */
export function paintRays(kind: SkyKind, w: number, h: number): Pix {
  const p = new Pix(w, h);
  const r = rng(ACCENT[kind].seed + 59);
  const col = kind === 'god' || kind === 'horror' ? V[3]! : kind === 'bishop' ? G[0]! : BLOOD[0]!;
  for (let k = 0; k < 6; k++) {
    const x0 = r() * w;
    const width = 14 + r() * 30;
    const slope = 0.25 + r() * 0.15;
    for (let y = 0; y < h; y++) {
      const fade = 1 - y / h;
      const xc = x0 + y * slope;
      for (let x = Math.floor(xc - width / 2); x < xc + width / 2; x++) if (bayer(x, y) < fade * 0.5) p.set(x, y, col);
    }
  }
  return p;
}
