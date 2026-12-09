/**
 * The Void's skies (VOID stream; §12.6 "starfield parallax", §15.2 "across the table, the silhouette was him"),
 * painted once per scene with `Pix` from the `VOID` ramps. Influences: Hollow Knight's colossal faint silhouettes and
 * Terraria's layered starry skies, Hades' rim light. Three planes per card:
 * - far (scroll 0.04): a dithered nebula river over deep ink and a starfield; for GOD a still of the inferno, the endless
 *   fire (`inferno.view.ts` draws it live with its shader and replaces this plane; this is the fallback without WebGL);
 * - mid (0.12): giant black cards tumbling at the fire's edge, rim-lit by it (GOD; the user, 2026-12-09: the fiery void
 *   "instead of the god in the background"), a drowned cathedral of black cards (V-BISHOP), a ring of blood candles
 *   (V-CULTIST), tentacles and teal eyes (V-HORROR);
 * - near (0.32): drifting black cards edged in gilt;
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
const TEAL = R['eyeTeal']!.map(hex);
const DEALER = R['dealer']!.map(hex);

/** Each card's accent: the nebula's bright edge and the colossus's lights. */
const ACCENT: Readonly<Record<SkyKind, { neb: number[]; light: number; seed: number }>> = {
  god: { neb: [V[2]!, V[3]!, V[4]!, F[1]!], light: DEALER[2]!, seed: 1301 },
  bishop: { neb: [V[2]!, V[3]!, G[0]!, G[1]!], light: G[1]!, seed: 2203 },
  cultist: { neb: [V[2]!, BLOOD[0]!, V[3]!, BLOOD[1]!], light: BLOOD[1]!, seed: 3307 },
  horror: { neb: [V[2]!, TEAL[0]!, V[3]!, TEAL[1]!], light: TEAL[1]!, seed: 4409 },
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
    // A drowned cathedral of black cards: spires and arches, lit windows.
    for (let i = 0; i < 9; i++) {
      const x = Math.round((i + 0.5) * (w / 9) + (r() - 0.5) * 20);
      const sw = 26 + Math.floor(r() * 22);
      const top = Math.round(h * (0.28 + r() * 0.3));
      p.rect(x - sw / 2, top, sw, h - top, V[1]!);
      p.poly([[x - sw / 2, top], [x, top - 40 - r() * 50], [x + sw / 2, top]], V[1]!);
      for (let k = 0; k < 3; k++) {
        const wy = top + 18 + k * 28;
        p.oval(x, wy, 3, 5, G[0]!);
        if (r() < 0.5) lights.push({ x, y: wy, color: G[1]!, size: 18, kind: 'candle' });
      }
    }
    p.rim(V[3]!);
  } else if (kind === 'cultist') {
    // A great ring of candles turning far off, round a black altar card.
    card(p, cx, h * 0.62, 70, 98, 0, V[1]!, BLOOD[0]!, BLOOD[0]!);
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
    // The deep: tentacles rising from below, eyes opening in the dark.
    for (let i = 0; i < 7; i++) {
      const base = Math.round((i + 0.5) * (w / 7));
      const len = h * (0.45 + r() * 0.4);
      const sway = (r() - 0.5) * 2;
      for (let y = 0; y < len; y++) {
        const t = y / len;
        const x = base + Math.sin(t * 5 + i) * 22 * t * sway;
        const half = Math.max(1, Math.round(14 * (1 - t)));
        p.rect(Math.round(x - half), h - 1 - y, half * 2, 1, V[1]!);
      }
    }
    p.rim(V[3]!);
    for (let k = 0; k < 9; k++) {
      const x = 30 + Math.floor(r() * (w - 60));
      const y = 30 + Math.floor(r() * (h * 0.6));
      p.oval(x, y, 4, 2, TEAL[0]!);
      p.rect(x - 1, y, 2, 1, TEAL[1]!);
      lights.push({ x, y, color: TEAL[1]!, size: 22, kind: 'eye' });
    }
  }
  return { pix: p, lights };
}

/** The near plane: drifting black cards with gilt edges. */
export function paintNear(kind: SkyKind, w: number, h: number): Plane {
  const p = new Pix(w, h);
  const r = rng(ACCENT[kind].seed + 41);
  for (let i = 0; i < 9; i++) {
    const s = 18 + Math.floor(r() * 26);
    let x = 30 + r() * (w - 60);
    let y = 30 + r() * (h - 60);
    // GOD: keep the fire's throat clear (a black card there reads as a hole in the sky).
    for (let k = 0; k < 8 && kind === 'god' && ((x - w / 2) / (w * 0.32)) ** 2 + ((y - h / 2) / (h * 0.34)) ** 2 < 1; k++) {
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
  const col = kind === 'god' ? V[3]! : kind === 'bishop' ? G[0]! : kind === 'cultist' ? BLOOD[0]! : TEAL[0]!;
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
