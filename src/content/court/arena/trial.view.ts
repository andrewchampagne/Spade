/**
 * The Jacks' trial rooms (J♣ J♠ J♦ J♥): one open platform high in a painted world, the user's "very open, epic platform,
 * with almost a genshin impact type feel ... similar bold particles and lighting/shaders as the others" (2026-12-10).
 *
 * One builder, four themes. Each paints, far to near: a sky with its great light (a crystal moon, a dawn sun, a setting
 * sun, the golden hour); a ring of distant floating islands with ruined spires and waterfalls falling into the haze; a
 * sea of cloud (or lights, or fields, or canopy) at the platform's feet; two near islands with broken arches; drifting
 * cloud strips; ruined rune pillars at the platform's ends; and the trial floor itself, carved stone with a band of
 * runes (painted over the terrain's top rows, covering the sealed watch gate and stage pocket).
 * Live: god rays, the great light's halo, wind streaks and the suit's motes (♣ sky-lanterns rising, ♠ feathers of light,
 * ♦ embers and gilt leaves, ♥ petals and fireflies), a summoning circle under every spawn before it lands (read from
 * the arena's own wave clock), the runes flaring when the trial begins and blazing once it is won, a beam from the sky
 * onto the Seal. Everything here is backdrop and light; the sim is only read.
 */
import Phaser from 'phaser';
import { CLUBS, DIAMONDS, HEARTS, SPADES } from '../../palettes.ts';
import { store } from '../../../ui/store.ts';
import { OBJECTIVES } from '../../../sim/tuning.ts';
import { FRAME } from '../arenaSpec.ts';
import { TRIAL } from '../trialSpec.ts';
import { COURT_FX } from './fx.view.ts';
import { fbm, hex, Pix, rng, shaftTexture } from './paint.view.ts';
import type { RoomBuilder, RoomEnv } from './room.view.ts';

type Suit = 'C' | 'S' | 'D' | 'H';
type Motes = 'lanterns' | 'feathers' | 'embers' | 'petals';

interface Theme {
  readonly key: string;
  /** Sky, top → horizon. */
  readonly sky: readonly number[];
  /** The great light: layer-local centre, radius, disc colour, halo ramp (inner → outer), its additive tint. */
  readonly sun: { readonly x: number; readonly y: number; readonly r: number; readonly disc: number; readonly halo: readonly number[]; readonly tint: number };
  readonly stars: number;
  /** Far islands, hazy (dark → light), and the haze they fade into. */
  readonly far: readonly number[];
  /** Near islands: outline, dark, mid, lit edge, the grass/moss lip. */
  readonly near: readonly number[];
  /** The sea at the platform's feet: shadow → light, and its kind. */
  readonly sea: readonly number[];
  readonly seaKind: 'clouds' | 'lights' | 'fields' | 'canopy';
  /** Waterfalls (light), runes (glow, hot). */
  readonly fall: number;
  readonly rune: number;
  readonly runeHot: number;
  /** The floor's stone: outline, dark, mid, light, lip. */
  readonly stone: readonly number[];
  readonly motes: Motes;
  readonly moteColors: readonly number[];
  /** Cloud strip ramps (back, front). */
  readonly strips: readonly (readonly number[])[];
  /** The post pass grade. */
  readonly grade: { readonly tint: readonly [number, number, number]; readonly sat: number; readonly contrast: number; readonly vig: number; readonly bloom: number };
  /** Ray tint and strength. */
  readonly ray: number;
  readonly rayAlpha: number;
}

const c = (ramp: Readonly<Record<string, readonly string[]>>, k: string, i: number): number => hex(ramp[k]![i]!);
const C = CLUBS.ramps;
const S = SPADES.ramps;
const D = DIAMONDS.ramps;
const Hh = HEARTS.ramps;

const THEMES: Readonly<Record<Suit, Theme>> = {
  C: {
    key: 'jc',
    sky: [c(C, 'void', 0), c(C, 'void', 1), c(C, 'void', 2), c(C, 'void', 3), c(C, 'stone', 0), c(C, 'crystal', 0), c(C, 'moss', 0)],
    sun: { x: 210, y: 214, r: 36, disc: c(C, 'crystal', 2), halo: [c(C, 'crystal', 1), c(C, 'crystal', 0), c(C, 'void', 3), c(C, 'void', 2)], tint: 0xb48cf0 },
    stars: 260,
    far: [c(C, 'void', 2), c(C, 'void', 3), c(C, 'stone', 0), c(C, 'stone', 1)],
    near: [c(C, 'void', 0), c(C, 'void', 1), c(C, 'stone', 0), c(C, 'stone', 2), c(C, 'moss', 2)],
    sea: [c(C, 'void', 1), c(C, 'void', 2), c(C, 'moss', 0), c(C, 'moss', 1)],
    seaKind: 'lights',
    fall: c(C, 'biolume', 0),
    rune: c(C, 'biolume', 0),
    runeHot: c(C, 'biolume', 1),
    stone: [c(C, 'void', 0), c(C, 'stone', 0), c(C, 'stone', 1), c(C, 'stone', 2), c(C, 'moss', 2)],
    motes: 'lanterns',
    moteColors: [c(C, 'amber', 2), c(C, 'amber', 3), c(C, 'biolume', 1)],
    strips: [[c(C, 'void', 2), c(C, 'void', 3), c(C, 'stone', 0)], [c(C, 'stone', 0), c(C, 'stone', 1), c(C, 'moss', 0)]],
    grade: { tint: [0.96, 1.0, 1.06], sat: 1.12, contrast: 1.08, vig: 0.4, bloom: 0.42 },
    ray: 0x8fd8ff,
    rayAlpha: 0.05,
  },
  S: {
    key: 'js',
    sky: [c(S, 'shadow', 0), c(S, 'shadow', 1), c(S, 'shadow', 2), c(S, 'sky', 0), c(S, 'sky', 1), c(S, 'sky', 2), c(S, 'pearl', 2)],
    sun: { x: 240, y: 236, r: 26, disc: 0xffffff, halo: [c(S, 'pearl', 2), c(S, 'pearl', 1), c(S, 'sky', 1), c(S, 'sky', 0)], tint: 0xffe8b8 },
    stars: 0,
    far: [c(S, 'cloud', 0), c(S, 'cloud', 1), c(S, 'sky', 0), c(S, 'sky', 1)],
    near: [c(S, 'shadow', 0), c(S, 'shadow', 1), c(S, 'shadow', 2), c(S, 'cloud', 1), c(S, 'cloud', 3)],
    sea: [c(S, 'cloud', 0), c(S, 'cloud', 1), c(S, 'cloud', 2), c(S, 'cloud', 3)],
    seaKind: 'clouds',
    fall: c(S, 'cloud', 3),
    rune: c(S, 'pearl', 1),
    runeHot: c(S, 'pearl', 2),
    stone: [c(S, 'ink', 2), c(S, 'shadow', 1), c(S, 'shadow', 2), c(S, 'cloud', 1), c(S, 'cloud', 3)],
    motes: 'feathers',
    moteColors: [c(S, 'cloud', 4), c(S, 'pearl', 2), c(S, 'sky', 2)],
    strips: [[c(S, 'cloud', 1), c(S, 'cloud', 2), c(S, 'cloud', 3)], [c(S, 'cloud', 2), c(S, 'cloud', 3), 0xffffff]],
    grade: { tint: [0.99, 1.0, 1.04], sat: 1.1, contrast: 1.08, vig: 0.3, bloom: 0.2 },
    ray: 0xfff0c8,
    rayAlpha: 0.07,
  },
  D: {
    key: 'jd',
    sky: [c(D, 'shadow', 2), c(D, 'foliage', 0), c(D, 'foliage', 1), c(D, 'foliage', 2), c(D, 'foliage', 3), c(D, 'roseGold', 0), c(D, 'roseGold', 1)],
    sun: { x: 560, y: 252, r: 40, disc: 0xfff4dc, halo: [c(D, 'roseGold', 1), c(D, 'torch', 0), c(D, 'roseGold', 0), c(D, 'foliage', 3)], tint: 0xffc890 },
    stars: 0,
    far: [c(D, 'foliage', 1), c(D, 'foliage', 2), c(D, 'foliage', 3), c(D, 'roseGold', 0)],
    near: [c(D, 'shadow', 0), c(D, 'shadow', 1), c(D, 'bark', 1), c(D, 'bark', 3), c(D, 'heraldGold', 1)],
    sea: [c(D, 'bark', 2), c(D, 'heraldGold', 0), c(D, 'heraldGold', 1), c(D, 'roseGold', 1)],
    seaKind: 'fields',
    fall: c(D, 'roseGold', 1),
    rune: c(D, 'heraldGold', 1),
    runeHot: c(D, 'roseGold', 1),
    stone: [c(D, 'shadow', 0), c(D, 'bark', 1), c(D, 'bark', 2), c(D, 'bark', 3), c(D, 'heraldGold', 1)],
    motes: 'embers',
    moteColors: [c(D, 'torch', 0), c(D, 'heraldGold', 1), c(D, 'roseGold', 1)],
    strips: [[c(D, 'foliage', 2), c(D, 'foliage', 3), c(D, 'roseGold', 0)], [c(D, 'roseGold', 0), c(D, 'roseGold', 1), c(D, 'roseGold', 2)]],
    grade: { tint: [1.04, 1.0, 0.96], sat: 1.1, contrast: 1.08, vig: 0.36, bloom: 0.3 },
    ray: 0xffd8a0,
    rayAlpha: 0.07,
  },
  H: {
    key: 'jh',
    sky: [c(Hh, 'sky', 0), c(Hh, 'sky', 1), c(Hh, 'sky', 2), c(Hh, 'sky', 3), c(Hh, 'sky', 4), c(Hh, 'sky', 5)],
    sun: { x: 430, y: 252, r: 40, disc: 0xfff6dc, halo: [c(Hh, 'sky', 5), c(Hh, 'sky', 4), c(Hh, 'sky', 3), c(Hh, 'sky', 2)], tint: 0xffc070 },
    stars: 0,
    far: [c(Hh, 'violet', 1), c(Hh, 'rock', 1), c(Hh, 'rock', 2), c(Hh, 'sky', 2)],
    near: [c(Hh, 'violet', 0), c(Hh, 'rock', 0), c(Hh, 'rock', 1), c(Hh, 'rock', 3), c(Hh, 'teal', 2)],
    sea: [c(Hh, 'teal', 0), c(Hh, 'teal', 1), c(Hh, 'teal', 2), c(Hh, 'sky', 4)],
    seaKind: 'canopy',
    fall: c(Hh, 'snow', 1),
    rune: c(Hh, 'ember', 0),
    runeHot: c(Hh, 'ember', 1),
    stone: [c(Hh, 'violet', 0), c(Hh, 'rock', 0), c(Hh, 'rock', 1), c(Hh, 'rock', 2), c(Hh, 'teal', 2)],
    motes: 'petals',
    moteColors: [c(Hh, 'blush', 0), c(Hh, 'snow', 0), c(Hh, 'ember', 1)],
    strips: [[c(Hh, 'sky', 2), c(Hh, 'sky', 3), c(Hh, 'sky', 4)], [c(Hh, 'sky', 3), c(Hh, 'sky', 4), c(Hh, 'snow', 0)]],
    grade: { tint: [1.03, 0.99, 0.97], sat: 1.1, contrast: 1.08, vig: 0.36, bloom: 0.3 },
    ray: 0xffd07a,
    rayAlpha: 0.08,
  },
};

const W = 832;
const H = 448;

// ---- Painters (layer-local px; the floor line sits near y ≈ 326 when Nil stands on it).

function paintSky(t: Theme): Pix {
  const p = new Pix(W, H);
  p.gradV(0, 360, t.sky);
  p.rect(0, 360, W, H - 360, t.sky[t.sky.length - 1]!);
  const rnd = rng(11);
  if (t.stars) p.specks(t.stars, [0xffffff, t.sun.halo[0]!, t.far[3]!], rnd, (x, y) => y < 250 && Math.hypot(x - t.sun.x, y - t.sun.y) > t.sun.r + 50);
  p.glow(t.sun.x, t.sun.y, t.sun.r * 3, t.sun.halo, 1.5);
  p.disc(t.sun.x, t.sun.y, t.sun.r, t.sun.disc);
  if (t.key === 'jc') {
    // The crystal moon is a geode: facets in two tones.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      p.poly([[t.sun.x, t.sun.y], [t.sun.x + Math.cos(a) * t.sun.r, t.sun.y + Math.sin(a) * t.sun.r], [t.sun.x + Math.cos(a + 0.9) * t.sun.r, t.sun.y + Math.sin(a + 0.9) * t.sun.r]], i % 2 ? t.sun.halo[0]! : t.sun.disc);
    }
    p.disc(t.sun.x - 8, t.sun.y - 9, 9, 0xffffff);
  }
  return p;
}

/** A floating island: a ragged top at `top`, the rock tapering to a point `depth` below, with hanging roots. */
function island(p: Pix, cx: number, top: number, w: number, depth: number, body: number, lip: number, seed: number): void {
  const n = fbm(seed, 3);
  const pts: [number, number][] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const x = cx - w / 2 + (w * i) / steps;
    pts.push([x, top - n(i * 0.7) * 4]);
  }
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const x = cx - w / 2 + w * u;
    const sag = Math.sin(u * Math.PI);
    pts.push([x + (n(i * 1.3 + 7) - 0.5) * 6, top + 4 + sag * depth * (0.55 + 0.45 * n(i * 2.1 + 3))]);
  }
  p.poly(pts, body);
  for (let x = Math.round(cx - w / 2 + 2); x < cx + w / 2 - 2; x++) {
    const y = Math.round(top - n((x - cx + w / 2) / (w / steps) * 0.7) * 4);
    p.set(x, y, lip);
    if ((x * 7) % 5 === 0) p.set(x, y - 1, lip);
  }
}

/** A waterfall from (x, y) falling `len` px, thinning and dithering out into the haze. */
function waterfall(p: Pix, x: number, y: number, len: number, w: number, color: number): void {
  for (let yy = 0; yy < len; yy++) {
    const f = yy / len;
    const ww = Math.max(1, Math.round(w * (1 - f * 0.4)));
    for (let xx = 0; xx < ww; xx++) if (f < 0.6 || ((x + xx + yy) % Math.max(2, Math.round(f * 6)) === 0)) p.set(x + xx, y + yy, color);
  }
}

/** A ruined spire or column on an island: a shaft, a cap, sometimes broken. */
function spire(p: Pix, x: number, base: number, h: number, w: number, color: number, cap: number, broken: boolean): void {
  p.rect(x - w / 2, base - h, w, h, color);
  if (broken) p.poly([[x - w / 2, base - h], [x + w / 2, base - h - 3], [x + w / 2, base - h + 4]], color);
  else {
    p.rect(x - w / 2 - 2, base - h - 3, w + 4, 3, cap);
    p.poly([[x - w / 2, base - h - 3], [x, base - h - 3 - w * 1.4], [x + w / 2, base - h - 3]], color);
  }
}

function paintFar(t: Theme): Pix {
  const p = new Pix(W, H);
  const rnd = rng(23);
  // A ring of distant islands, hazy: each a silhouette, a lit lip, ruined spires, a waterfall.
  const isles = [[90, 200, 120, 60], [250, 168, 80, 40], [420, 214, 150, 66], [600, 178, 96, 44], [760, 206, 130, 58]] as const;
  isles.forEach(([x, y, w, d], i) => {
    const tone = t.far[1 + (i % 2)]!;
    island(p, x, y, w, d, tone, t.far[3]!, 40 + i);
    const n = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) spire(p, x - w / 3 + rnd() * (w * 0.66), y, 14 + rnd() * 26, 4 + Math.round(rnd() * 3), tone, t.far[3]!, rnd() < 0.4);
    if (i % 2 === 0) waterfall(p, Math.round(x + w * 0.2), y + 2, 70 + rnd() * 40, 2, t.fall);
  });
  // The sea of haze behind it all, rising to meet them.
  const n = fbm(31, 4);
  p.ridge(H, 300, (x) => 10 + n(x * 0.01) * 26, t.far[0]!);
  return p;
}

/** A filled ellipse. */
function oval(p: Pix, cx: number, cy: number, rx: number, ry: number, col: number): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) p.set(x, y, col);
}

/** Clouds as clusters of flattened puffs shaded from below (`flat` 1 = round). */
function puffs(p: Pix, cx: number, cy: number, w: number, rnd: () => number, ramp: readonly number[], flat = 0.6): void {
  const n = Math.round(w / 9);
  for (let i = 0; i < n; i++) {
    const x = cx + (rnd() - 0.5) * w;
    const y = cy + (rnd() - 0.5) * w * 0.1;
    const rr = 6 + rnd() * 11;
    oval(p, x, y + 3, rr * 1.3, rr * flat, ramp[0]!);
    oval(p, x, y, (rr - 1) * 1.3, (rr - 1) * flat, ramp[1]!);
    oval(p, x - 2, y - 2, Math.max(3, rr - 6) * 1.3, Math.max(2, (rr - 6) * flat), ramp[2]!);
  }
}

function paintSea(t: Theme): Pix {
  const p = new Pix(W, H);
  const rnd = rng(47);
  const n = fbm(53, 4);
  const [s0, s1, s2, s3] = t.sea as [number, number, number, number];
  if (t.seaKind === 'clouds') {
    p.ridge(H, 318, (x) => n(x * 0.015) * 30, s0);
    for (let i = 0; i < 18; i++) puffs(p, i * 50 + rnd() * 30, 314 + rnd() * 26, 110, rnd, [s1, s2, s3], 0.75);
  } else if (t.seaKind === 'lights') {
    // The abyss: a dark floor of mist with a thousand far lantern-lights and cyan glow pools.
    p.ridge(H, 316, (x) => n(x * 0.02) * 18, s0);
    p.ridge(H, 330, (x) => n(x * 0.03 + 5) * 12, s1);
    p.specks(520, [t.moteColors[0]!, t.moteColors[1]!, s3], rnd, (x, y) => y > 322 && p.solid(x, y));
    for (let i = 0; i < 6; i++) p.glow(80 + i * 140 + rnd() * 40, 340, 40, [s3, s2, s1], 1.2);
  } else if (t.seaKind === 'fields') {
    // Golden fields far below in bands, a river of light, a castle on a crag at the left.
    p.ridge(H, 306, (x) => n(x * 0.01) * 14, s0);
    for (let b = 0; b < 4; b++) p.ridge(H, 314 + b * 8, (x) => n(x * 0.02 + b * 3) * 5, [s1, s2, s1, s3][b]!);
    for (let x = 0; x < W; x++) p.set(x, Math.round(330 + Math.sin(x * 0.02) * 4), t.sun.halo[0]!);
    const cx = 140;
    p.poly([[cx - 60, 320], [cx - 30, 260], [cx + 40, 250], [cx + 70, 320]], t.far[0]!);
    for (const [dx, hh, ww] of [[-20, 50, 12], [4, 74, 14], [26, 44, 10]] as const) spire(p, cx + dx, 262, hh, ww, t.far[0]!, t.far[1]!, false);
    for (let i = 0; i < 6; i++) puffs(p, rnd() * W, 300 + rnd() * 20, 90, rnd, [t.strips[0]![0]!, t.strips[0]![1]!, t.strips[0]![2]!]);
  } else {
    // The canopy: the crowns of the colossal trees below, a sea of teal leaves catching the gold.
    p.ridge(H, 318, (x) => n(x * 0.02) * 16, s0);
    for (let i = 0; i < 26; i++) {
      const x = i * 34 + rnd() * 20;
      const y = 300 + rnd() * 24;
      const r0 = 18 + rnd() * 14;
      // A crown: many small leaf clumps, dark under, lit on top, a few gold glints where the sun catches it.
      for (let k = 0; k < 14; k++) {
        const a = rnd() * Math.PI * 2;
        const d = rnd() * r0;
        const cx = x + Math.cos(a) * d;
        const cy = y + Math.sin(a) * d * 0.5;
        const rr = 4 + rnd() * 6;
        p.disc(cx, cy + 2, rr, s0);
        p.disc(cx, cy, rr - 1, cy < y - 2 ? s2 : s1);
      }
      for (let k = 0; k < 8; k++) p.set(Math.round(x - r0 * 0.6 + rnd() * r0 * 1.2), Math.round(y - r0 * 0.45 + rnd() * 6), s3);
    }
  }
  return p;
}

/** The near islands at both sides, with broken arches, hanging roots and a waterfall. */
function paintNear(t: Theme): Pix {
  const p = new Pix(W, H);
  const [o, dark, mid, lit, lip] = t.near as [number, number, number, number, number];
  const rnd = rng(61);
  for (const [cx, top, w, d, seed] of [[56, 104, 124, 86, 3], [792, 88, 136, 96, 9]] as const) {
    island(p, cx, top, w, d, mid, lip, seed);
    // The underside in shadow.
    for (let y = Math.round(top + d * 0.35); y < top + d + 8; y++) for (let x = Math.round(cx - w / 2 - 4); x < cx + w / 2 + 4; x++) if (p.solid(x, y)) p.set(x, y, dark);
    // A broken arch: two columns and the half-ring between them.
    const a0 = cx - w * 0.25;
    const a1 = cx + w * 0.18;
    for (const ax of [a0, a1]) p.rect(ax - 4, top - 40, 8, 40, mid);
    for (let k = 0; k <= 20; k++) {
      const u = k / 20;
      if (u > 0.7) break;
      const ang = Math.PI * (1 - u);
      const x = (a0 + a1) / 2 + Math.cos(ang) * ((a1 - a0) / 2);
      const y = top - 40 - Math.sin(ang) * 16;
      p.rect(x - 3, y - 3, 7, 6, mid);
    }
    // Hanging roots.
    for (let k = 0; k < 6; k++) {
      const rx = Math.round(cx - w * 0.3 + rnd() * w * 0.6);
      const ry = top + d * 0.5 + rnd() * d * 0.3;
      const len = 14 + rnd() * 30;
      for (let j = 0; j < len; j++) p.set(rx + Math.round(Math.sin((ry + j) * 0.15) * 1.5), Math.round(ry + j), o);
    }
    waterfall(p, Math.round(cx + w * 0.28), top, 110, 3, t.fall);
  }
  p.rim(lit, -1, -1);
  p.outline(o);
  return p;
}

/** A translucent strip of cloud puffs that tiles sideways. */
function paintStrip(seed: number, h: number, ramp: readonly number[]): Pix {
  const p = new Pix(W, h);
  const rnd = rng(seed);
  for (let i = 0; i < 9; i++) puffs(p, rnd() * W, 20 + rnd() * (h - 40), 130, rnd, ramp);
  for (let y = 0; y < h; y++) for (let x = 0; x < 100; x++) if (!p.solid(W - 100 + x, y) && p.solid(x, y)) p.px.copyWithin((y * W + W - 100 + x) * 4, (y * W + x) * 4, (y * W + x) * 4 + 4);
  return p;
}

/** The trial floor: the interior floor's 64 × 3 tiles as carved stone, a lit lip, a band of runes (and its glow layer). */
function paintFloor(t: Theme): { stone: Pix; runes: Pix } {
  const w = TRIAL.w * 16;
  const h = (TRIAL.h - TRIAL.floorRow) * 16;
  const p = new Pix(w, h);
  const g = new Pix(w, h);
  const [o, dark, mid, light, lip] = t.stone as [number, number, number, number, number];
  p.rect(0, 0, w, h, dark);
  // Blocks: two courses of ashlar, offset, with a shaded lower edge and a lit upper edge.
  for (let row = 0; row < 2; row++) {
    const y0 = 6 + row * 21;
    const bw = 48;
    for (let x0 = row ? -bw / 2 : 0; x0 < w; x0 += bw) {
      p.rect(x0 + 1, y0 + 1, bw - 2, 19, mid);
      p.rect(x0 + 1, y0 + 1, bw - 2, 1, light);
      p.rect(x0 + 1, y0 + 19, bw - 2, 1, dark);
      p.rect(x0, y0, 1, 21, o);
    }
    p.rect(0, y0, w, 1, o);
  }
  // The lip: the walking surface.
  p.rect(0, 0, w, 2, lip);
  p.rect(0, 2, w, 1, light);
  p.rect(0, 5, w, 1, o);
  // The rune band along the upper course: a glyph every 24 px (a diamond, bars, a ring), joined by a thin line.
  const ry = 16;
  for (let x = 4; x < w - 4; x++) if (x % 3 !== 0) g.set(x, ry, t.rune);
  for (let i = 0; i < w / 24; i++) {
    const x = 12 + i * 24;
    const k = i % 4;
    if (k === 0) g.poly([[x, ry - 5], [x + 4, ry], [x, ry + 5], [x - 4, ry]], t.rune);
    else if (k === 1) for (const dx of [-3, 0, 3]) g.rect(x + dx, ry - 4 + Math.abs(dx), 1, 9 - Math.abs(dx) * 2, t.rune);
    else if (k === 2) {
      for (let a = 0; a < 16; a++) g.set(Math.round(x + Math.cos((a / 16) * Math.PI * 2) * 4), Math.round(ry + Math.sin((a / 16) * Math.PI * 2) * 4), t.rune);
      g.set(x, ry, t.runeHot);
    } else for (const dy of [-3, 3]) g.rect(x - 3, ry + dy, 7, 1, t.rune);
  }
  // Carve the runes into the stone (dark grooves) too, so they read when unlit.
  for (let i = 0; i < g.px.length; i += 4) if (g.px[i + 3]) p.px.set([(o >> 16) & 255, (o >> 8) & 255, o & 255, 255], i);
  return { stone: p, runes: g };
}

/** A ruined rune pillar standing on the floor (its base at the bottom of the Pix). */
function paintPillar(t: Theme, broken: number): { stone: Pix; runes: Pix } {
  const w = 28;
  const h = 128;
  const p = new Pix(w, h);
  const g = new Pix(w, h);
  const [o, dark, mid, light] = t.stone as [number, number, number, number, number];
  const top = h - 112 + broken;
  p.rect(2, h - 10, w - 4, 10, mid);
  p.rect(6, top, w - 12, h - 10 - top, mid);
  p.rect(6, top, 3, h - 10 - top, light);
  p.rect(w - 9, top, 3, h - 10 - top, dark);
  p.poly([[6, top], [w - 6, top - 6], [w - 6, top + 2]], mid);
  p.rect(0, h - 12, w, 3, light);
  for (let y = top + 10; y < h - 16; y += 14) {
    g.poly([[w / 2, y - 4], [w / 2 + 3, y], [w / 2, y + 4], [w / 2 - 3, y]], t.rune);
    g.set(w / 2, y, t.runeHot);
  }
  p.outline(o);
  return { stone: p, runes: g };
}

/** A floating perch slab over a one-way: a lit lip flush with the tile's top, a carved face with a rune line, a tapering underside. */
function paintSlab(t: Theme, tiles: number): { stone: Pix; runes: Pix } {
  const w = tiles * 16;
  const h = 16;
  const p = new Pix(w, h);
  const g = new Pix(w, h);
  const [o, dark, mid, light, lip] = t.stone as [number, number, number, number, number];
  p.rect(0, 0, w, 8, mid);
  p.rect(0, 0, w, 1, lip);
  p.rect(0, 1, w, 1, light);
  p.rect(0, 7, w, 1, dark);
  for (let x = 16; x < w; x += 16) p.rect(x, 2, 1, 5, dark);
  // The underside tapers to the middle in two steps.
  p.rect(3, 8, w - 6, 3, dark);
  p.rect(Math.round(w * 0.22), 11, Math.round(w * 0.56), 2, dark);
  p.rect(Math.round(w * 0.38), 13, Math.round(w * 0.24), 1, dark);
  for (let x = 4; x < w - 4; x++) if (x % 4 !== 1) g.set(x, 4, t.rune);
  for (let x = 8; x < w; x += 16) {
    g.set(x, 3, t.runeHot);
    g.set(x, 4, t.runeHot);
    g.set(x, 5, t.runeHot);
  }
  p.outline(o);
  return { stone: p, runes: g };
}

// ---- Live bits.

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  c: number;
  ph: number;
  far: boolean;
}

interface Circle {
  img: Phaser.GameObjects.Image;
  beam: Phaser.GameObjects.Image;
  wave: number;
  i: number;
}

function ringTexture(scene: Phaser.Scene, key: string, color: number, hot: number): string {
  const w = 56;
  const h = 18;
  const p = new Pix(w, h);
  for (let a = 0; a < 96; a++) {
    const ang = (a / 96) * Math.PI * 2;
    p.set(Math.round(w / 2 + Math.cos(ang) * 26), Math.round(h / 2 + Math.sin(ang) * 7.5), color);
    if (a % 2 === 0) p.set(Math.round(w / 2 + Math.cos(ang) * 19), Math.round(h / 2 + Math.sin(ang) * 5), color);
  }
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * Math.PI * 2;
    const x = Math.round(w / 2 + Math.cos(ang) * 22.5);
    const y = Math.round(h / 2 + Math.sin(ang) * 6.2);
    p.set(x, y, hot);
    p.set(x + 1, y, hot);
    p.set(x, y - 1, color);
  }
  return p.texture(scene, key);
}

export function buildTrial(suit: Suit): RoomBuilder {
  return (env: RoomEnv) => {
    const t = THEMES[suit];
    const scene = env.scene;
    const at = (f: number, lx: number, ly: number): { x: number; y: number } => ({ x: 320 + env.mid.x * f + (lx - 416), y: 180 + env.mid.y * f + (ly - 224) });
    const live: Phaser.GameObjects.GameObject[] = [];
    env.layer(`court-${t.key}-sky`, paintSky(t), 0.03, 6);
    env.layer(`court-${t.key}-far`, paintFar(t), 0.08, 8);
    env.layer(`court-${t.key}-sea`, paintSea(t), 0.12, 9);
    const strips = [
      { key: `court-${t.key}-strip-a`, pix: paintStrip(5, 150, t.strips[0]!), f: 0.16, y: 250, speed: 4, alpha: suit === 'C' ? 0.18 : 0.22 },
      { key: `court-${t.key}-strip-b`, pix: paintStrip(9, 130, t.strips[1]!), f: 0.3, y: 330, speed: 8, alpha: suit === 'C' ? 0.2 : 0.28 },
    ].map((s) => {
      s.pix.texture(scene, s.key);
      const spr = scene.add.tileSprite(320 + env.mid.x * s.f, 0, W, s.key.endsWith('a') ? 150 : 130, s.key).setScrollFactor(s.f).setDepth(s.f < 0.2 ? 9.5 : 11).setAlpha(s.alpha);
      spr.y = 180 + env.mid.y * s.f + (s.y - 224);
      live.push(spr);
      return { spr, speed: s.speed, x: 0 };
    });
    env.layer(`court-${t.key}-near`, paintNear(t), 0.4, 12);
    // The trial floor over the terrain's floor rows, and the pillars at the ring's ends.
    const fx0 = FRAME * 16;
    const fy0 = (FRAME + TRIAL.floorRow) * 16;
    const floor = paintFloor(t);
    floor.stone.texture(scene, `court-${t.key}-floor`);
    floor.runes.texture(scene, `court-${t.key}-floor-runes`);
    live.push(scene.add.image(fx0, fy0, `court-${t.key}-floor`).setOrigin(0).setDepth(41.5));
    const runeGlow = scene.add.image(fx0, fy0, `court-${t.key}-floor-runes`).setOrigin(0).setDepth(41.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.35);
    live.push(runeGlow);
    const pillarGlows: Phaser.GameObjects.Image[] = [];
    TRIAL.perches.forEach(([row, x0, x1], i) => {
      const sl = paintSlab(t, x1 - x0 + 1);
      const k = `court-${t.key}-slab-${i}`;
      sl.stone.texture(scene, k);
      sl.runes.texture(scene, `${k}-runes`);
      const x = (FRAME + x0) * 16;
      const y = (FRAME + row) * 16;
      live.push(scene.add.image(x, y, k).setOrigin(0).setDepth(41.5));
      const gl = scene.add.image(x, y, `${k}-runes`).setOrigin(0).setDepth(41.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.4);
      pillarGlows.push(gl);
      live.push(gl);
    });
    [[TRIAL.ring.x + 1, 0], [TRIAL.ring.x + 13, 30], [TRIAL.w - 12, 18], [TRIAL.w - 7, 4]].forEach(([tx, broken], i) => {
      const pl = paintPillar(t, broken!);
      const k = `court-${t.key}-pillar-${i}`;
      pl.stone.texture(scene, k);
      pl.runes.texture(scene, `${k}-runes`);
      const x = (FRAME + tx!) * 16 + 8;
      live.push(scene.add.image(x, fy0 + 4, k).setOrigin(0.5, 1).setDepth(35));
      const gl = scene.add.image(x, fy0 + 4, `${k}-runes`).setOrigin(0.5, 1).setDepth(35.1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.4);
      pillarGlows.push(gl);
      live.push(gl);
    });
    const pass = env.pass;
    if (pass) {
      pass.tint = [...t.grade.tint];
      pass.sat = t.grade.sat;
      pass.contrast = t.grade.contrast;
      pass.vig = t.grade.vig;
      pass.bloom = t.grade.bloom;
    }
    const scroll = (dt: number, wind: number): void => {
      for (const s of strips) s.spr.tilePositionX = Math.round((s.x += s.speed * wind * dt));
    };
    if (!COURT_FX.lights) return { update: (_t2, dt) => scroll(dt, 1), destroy: () => live.forEach((o) => o.destroy()) };

    // ---- Lights: the great light's halo and rays, the floor's glow, the Seal's halo and its beam.
    const sp = at(0.03, t.sun.x, t.sun.y);
    const halo = env.light(t.sun.tint, t.sun.r * 6, sp.x, sp.y, 0.22).setScrollFactor(0.03).setDepth(98);
    const core = env.light(0xffffff, t.sun.r * 2.6, sp.x, sp.y, 0.12).setScrollFactor(0.03).setDepth(98);
    const rays = [-0.62, -0.36, -0.12, 0.14].map((rot, i) =>
      scene.add.image(sp.x, sp.y, shaftTexture(scene, 'court-shaft')).setOrigin(0.5, 0).setDisplaySize(110 + i * 34, 640).setRotation(rot + (t.sun.x > 416 ? 0.5 : -0.2)).setTint(t.ray).setAlpha(t.rayAlpha).setBlendMode(Phaser.BlendModes.ADD).setScrollFactor(0.03).setDepth(97),
    );
    const mid = { x: (FRAME + TRIAL.w / 2) * 16, y: fy0 };
    const floorLight = env.light(t.rune, 520, mid.x, mid.y + 4, 0.12).setDisplaySize(900, 90).setDepth(99);
    const sealHalo = env.light(t.runeHot, 150, mid.x, mid.y - 200, 0).setDepth(99);
    const beam = scene.add.image(mid.x, 0, shaftTexture(scene, 'court-shaft')).setOrigin(0.5, 0).setDisplaySize(90, 300).setTint(t.runeHot).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD).setDepth(98);
    live.push(halo, core, floorLight, sealHalo, beam, ...rays);

    // ---- Motes: far ones behind the terrain (scroll 0.6), near ones in front (scroll 1, additive), and wind streaks.
    const backG = scene.add.graphics().setScrollFactor(0.6).setDepth(13);
    const frontG = scene.add.graphics().setDepth(95).setBlendMode(Phaser.BlendModes.ADD);
    live.push(backG, frontG);
    const motes: Mote[] = [];
    const streaks: { x: number; y: number; len: number; v: number; a: number }[] = [];
    let seed = 1;
    const rand = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const spawnMote = (far: boolean, init: boolean): void => {
      const cam = scene.cameras.main;
      const f = far ? 0.6 : 1;
      const x0 = cam.scrollX * f - 40 + rand() * 720;
      const kind = t.motes;
      const rising = kind === 'lanterns' || kind === 'embers';
      const y0 = init ? cam.scrollY * f + rand() * 360 : rising ? cam.scrollY * f + 370 : cam.scrollY * f - 10;
      const max = 6 + rand() * 6;
      motes.push({
        x: x0, y: y0, far, life: init ? rand() * max : 0, max, ph: rand() * 6.28,
        vx: kind === 'feathers' ? 8 + rand() * 10 : kind === 'petals' ? 10 + rand() * 12 : (rand() - 0.5) * 6,
        vy: kind === 'lanterns' ? -(5 + rand() * 6) : kind === 'embers' ? -(10 + rand() * 14) : 6 + rand() * 8,
        c: t.moteColors[Math.floor(rand() * t.moteColors.length)]!,
      });
    };
    const cap = store.settings.value.reducedMotion ? 30 : 90;
    for (let i = 0; i < cap; i++) spawnMote(i % 3 === 0, true);
    const lanternLights: Phaser.GameObjects.Image[] = [];
    if (t.motes === 'lanterns') for (let i = 0; i < 10; i++) lanternLights.push(env.light(t.moteColors[0]!, 26, 0, 0, 0).setScrollFactor(0.6).setDepth(13.5));
    live.push(...lanternLights);

    // ---- Summoning circles: under every spawn of the running wave, from shortly before its glow until it lands.
    const ringKey = ringTexture(scene, `court-${t.key}-ring`, t.rune, t.runeHot);
    const circles: Circle[] = [];
    const arena = (): { stage: string; wave: number; t: number; spawned: boolean[]; def: { waves: readonly (readonly { x: number; y: number; delay?: number }[])[] } } | undefined =>
      (env.sim.objectives as unknown as { arenas?: { list: readonly never[] } }).arenas?.list[0];
    const circleFor = (wave: number, i: number): Circle => {
      let cc = circles.find((q) => q.wave === wave && q.i === i);
      if (!cc) {
        cc = {
          wave, i,
          img: scene.add.image(0, 0, ringKey).setBlendMode(Phaser.BlendModes.ADD).setDepth(59),
          beam: scene.add.image(0, 0, shaftTexture(scene, 'court-shaft')).setOrigin(0.5, 1).setFlipY(true).setTint(t.runeHot).setBlendMode(Phaser.BlendModes.ADD).setDepth(59),
        };
        circles.push(cc);
      }
      return cc;
    };
    const LEAD = 40;
    const GLOW = OBJECTIVES.spawnGlowTicks;

    let runeBoost = 0;
    let won = false;
    let beamT = 0;
    let started = false;
    return {
      update(time, dt, cam) {
        const m = env.mood;
        const reduced = store.settings.value.reducedMotion;
        scroll(dt, won ? 0.6 : 1);
        // The great light breathes; the rays sway.
        halo.setAlpha((0.2 + 0.03 * Math.sin(time * 0.5) + m.energy * 0.06) * (1 + m.fallen * 0.4));
        core.setAlpha(0.11 + 0.02 * Math.sin(time * 0.7));
        rays.forEach((r, i) => r.setAlpha(t.rayAlpha * (0.75 + 0.35 * Math.sin(time * 0.35 + i * 1.9)) * (1 + m.fallen)));
        // The runes: a slow pulse; a flare when the trial begins; blazing once it is won.
        runeBoost = Math.max(0, runeBoost - dt * 0.8);
        const base = won ? 0.85 : started ? 0.5 : 0.3;
        const rune = Math.min(1, base + 0.12 * Math.sin(time * 2.2) + runeBoost);
        runeGlow.setAlpha(rune);
        pillarGlows.forEach((g, i) => g.setAlpha(Math.min(1, base + 0.15 * Math.sin(time * 1.7 + i) + runeBoost)));
        floorLight.setAlpha(0.08 + rune * 0.14);
        // The Seal's halo follows it; the beam once won.
        const b = env.boss();
        if (b) {
          sealHalo.setPosition(b.x, b.y - 30).setAlpha((won ? 0.5 : 0.28) + 0.06 * Math.sin(time * 3) + m.energy * 0.2);
          beam.setPosition(b.x, cam.scrollY - 20).setDisplaySize(won ? 70 + 10 * Math.sin(time * 4) : 60, Math.max(40, b.y - cam.scrollY));
        } else sealHalo.setAlpha(Math.max(0, sealHalo.alpha - dt));
        beamT = Math.max(0, beamT - dt * 0.35);
        beam.setAlpha(won && b ? 0.1 + 0.25 * beamT : 0);
        // Motes.
        const wind = (won ? 0.5 : 1) * (1 + m.energy * 0.5);
        backG.clear();
        frontG.clear();
        let li = 0;
        for (let i = motes.length - 1; i >= 0; i--) {
          const q = motes[i]!;
          q.life += dt;
          q.x += (q.vx * wind + Math.sin(time * 1.3 + q.ph) * (t.motes === 'petals' || t.motes === 'feathers' ? 10 : 3)) * dt;
          q.y += q.vy * dt;
          if (q.life >= q.max) {
            motes.splice(i, 1);
            continue;
          }
          const fade = Math.min(1, q.life * 2, (q.max - q.life) * 1.5);
          const g = q.far ? backG : frontG;
          const x = Math.round(q.x);
          const y = Math.round(q.y);
          if (t.motes === 'lanterns') {
            g.fillStyle(q.c, (q.far ? 0.9 : 0.8) * fade).fillRect(x, y, 2, 3);
            g.fillStyle(0xffffff, 0.6 * fade).fillRect(x, y + 1, 1, 1);
            if (q.far && li < lanternLights.length) lanternLights[li++]!.setPosition(x + 1, y + 1).setAlpha(0.35 * fade);
          } else if (t.motes === 'feathers') {
            const tilt = Math.sin(time * 2 + q.ph) > 0 ? 1 : 0;
            g.fillStyle(q.c, 0.7 * fade).fillRect(x, y, 3, 1).fillRect(x + tilt, y + 1, 2, 1);
          } else if (t.motes === 'embers') {
            g.fillStyle(q.c, 0.85 * fade * (0.6 + 0.4 * Math.sin(time * 9 + q.ph))).fillRect(x, y, 1, 1);
            if (!q.far) g.fillStyle(q.c, 0.25 * fade).fillRect(x - 1, y - 1, 3, 3);
          } else {
            const flip = Math.sin(time * 3 + q.ph) > 0;
            g.fillStyle(q.c, 0.8 * fade).fillRect(x, y, flip ? 2 : 1, flip ? 1 : 2);
          }
        }
        for (let li2 = li; li2 < lanternLights.length; li2++) lanternLights[li2]!.setAlpha(0);
        while (motes.length < cap) spawnMote(rand() < 0.4, false);
        // Wind streaks: long faint lines racing across (not under reduced motion).
        if (!reduced && streaks.length < 6 && rand() < dt * 1.5) streaks.push({ x: cam.scrollX - 120, y: cam.scrollY + 30 + rand() * 260, len: 40 + rand() * 80, v: 260 + rand() * 160, a: 0.12 + rand() * 0.1 });
        for (let i = streaks.length - 1; i >= 0; i--) {
          const s = streaks[i]!;
          s.x += s.v * dt;
          if (s.x > cam.scrollX + 760) {
            streaks.splice(i, 1);
            continue;
          }
          frontG.fillStyle(0xffffff, s.a).fillRect(Math.round(s.x), Math.round(s.y + Math.sin(s.x * 0.02) * 3), Math.round(s.len), 1);
        }
        // Summoning circles from the arena's wave clock.
        const a = arena();
        for (const cc of circles) cc.img.setVisible(false), cc.beam.setVisible(false);
        if (a && a.stage === 'locked') {
          started = true;
          const wave = a.def.waves[a.wave] ?? [];
          wave.forEach((spec, i) => {
            const d = spec.delay ?? 0;
            const age = a.t - (d - LEAD);
            if (age < 0 || a.t > d + GLOW + 18) return;
            const cc = circleFor(a.wave, i);
            const x = (spec.x + FRAME + 0.5) * 16;
            const y = (spec.y + FRAME + 1) * 16;
            const k = Math.min(1, age / (LEAD + GLOW));
            const landing = a.t > d + GLOW;
            const s = landing ? 1 + (a.t - d - GLOW) / 9 : 0.4 + 0.6 * k;
            const alpha = landing ? Math.max(0, 1 - (a.t - d - GLOW) / 18) : 0.35 + 0.65 * k;
            cc.img.setVisible(true).setPosition(x, y - 2).setScale(s * (1 + 0.04 * Math.sin(time * 10)), s).setAlpha(alpha).setRotation(0);
            cc.beam.setVisible(!landing).setPosition(x, y).setDisplaySize(26 + 10 * k, 30 + 70 * k).setAlpha(0.18 + 0.3 * k);
          });
        }
        if (a && a.stage === 'done' && !won) runeBoost = Math.max(runeBoost, 0.3);
        // Drop circles from waves gone by.
        for (let i = circles.length - 1; i >= 0; i--) {
          const cc = circles[i]!;
          if (!a || cc.wave < a.wave || a.stage === 'done') {
            cc.img.destroy();
            cc.beam.destroy();
            circles.splice(i, 1);
          }
        }
        if (pass) {
          const k = m.fallen;
          pass.bloom = t.grade.bloom + 0.12 * m.energy + 0.2 * k;
          pass.sat = t.grade.sat + 0.06 * k;
        }
      },
      beat(kind) {
        if (kind === 'decree') {
          started = true;
          runeBoost = 1;
        }
        if (kind === 'beam') {
          won = true;
          beamT = 1;
          runeBoost = 1;
        }
        if (kind === 'tell') runeBoost = Math.max(runeBoost, 0.25);
        if (kind === 'defeat') {
          runeBoost = 1;
          beamT = 1;
        }
      },
      destroy() {
        live.forEach((o) => o.destroy());
        for (const cc of circles) cc.img.destroy(), cc.beam.destroy();
      },
    };
  };
}
