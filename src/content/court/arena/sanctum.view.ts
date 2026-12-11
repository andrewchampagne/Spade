/**
 * The Ace sanctums (AC AS AD AH; DESIGN_BIBLE §10): the fountain hall raised into a cathedral under the suit's trial
 * sky. The user (2026-12-10): "can you alter the aces room so they are truly magnificent? you can use a lot of similar
 * textures that are in some of the later cards or the cards that are the king/queen/jack. make them truly beautiful".
 *
 * BAZAAR keeps the hall's layout, fountain, chest and keeper (`../../bazaar/sanctum/`); its keeper sends the stage
 * manager's beat and the hall biome (`court-sanctum-<s>`, no backdrops) leaves the walls to this (`../sanctumSpec.ts`).
 * Everything is read from the built level: the great arch springs from the balconies' floor (the exit's sill) and
 * spans the pit; the rose window sits in its head with the trial sky's great light behind it, shining through the
 * suit's pip; two lancets open on the sky; a sealed door mirrors the index gate; a gilt cornice, banners, gilt chains
 * over the climbing chains and a cloth on the altar. Every solid cell is the trials' carved ashlar in the suit's stone,
 * darker the deeper into the mass, its faces lit toward the hall's axis, every floor gilt-edged with a band of pip
 * runes. Live: the rose's bloom and god-rays onto the fountain, shafts from the lancets, the water's glow (dimmed once
 * the fountain is drunk), breathing runes and glass, the suit's motes and gold dust in the rays. Backdrop and light
 * only; the sim is only read.
 */
import Phaser from 'phaser';
import type { BuiltLevel } from '../../../sim/level/build.ts';
import { T } from '../../../sim/platformer/tilemap.ts';
import { store } from '../../../ui/store.ts';
import { COURT_FX } from './fx.view.ts';
import { bayer, Pix, shaftTexture } from './paint.view.ts';
import { ease, type RoomBuilder, type RoomEnv } from './room.view.ts';
import { addMotes, addSky, skyFactors, THEMES, type Suit, type Theme } from './sky.view.ts';

const TS = 16;
type Ramp4 = readonly [number, number, number, number];
type Stone = [number, number, number, number, number];

/** Each hall's gilt, glass, cloth and water (dark → bright). */
interface Hall {
  readonly gilt: Ramp4;
  /** The rose's two glasses, alternating light by light. */
  readonly glassA: Ramp4;
  readonly glassB: Ramp4;
  /** Banners and the altar cloth (shadow, body, lit) and the pip worked on them. */
  readonly cloth: readonly [number, number, number];
  readonly emblem: number;
  readonly water: number;
}

const HALLS: Readonly<Record<Suit, Hall>> = {
  // The Lantern Grotto: amber gilt, teal and crystal-violet glass, moss cloth.
  C: { gilt: [0x7a3e12, 0xc26a1e, 0xf0a33a, 0xffd98a], glassA: [0x0f3b3f, 0x17605e, 0x1f8a7f, 0x5fe3d2], glassB: [0x2a1f4a, 0x4b3584, 0x7a5cc8, 0xb48cf0], cloth: [0x0f3b3f, 0x17605e, 0x1f8a7f], emblem: 0xf0a33a, water: 0x5fe3d2 },
  // The Pearl Temple: pale gold, sky-blue and violet glass, violet cloth.
  S: { gilt: [0xa8843f, 0xd9b870, 0xf4e3b5, 0xfff4c8], glassA: [0x121a40, 0x1f3070, 0x34539e, 0x7fa6e0], glassB: [0x2e2350, 0x4a3a86, 0x7d63c4, 0xd9c2ff], cloth: [0x4a4166, 0x6b3fa0, 0x9d6ad8], emblem: 0xf4e3b5, water: 0x8fbcf0 },
  // The Rose Shrine: herald gold, crimson and gold glass, crimson cloth.
  D: { gilt: [0x9c7224, 0xc9a352, 0xe3b440, 0xfff4c8], glassA: [0x3a0d18, 0x7a1f30, 0xa3303f, 0xff8a7a], glassB: [0x5a3a10, 0x9c7224, 0xe3b440, 0xfff4c8], cloth: [0x571424, 0x7a1f30, 0xa3303f], emblem: 0xe3b440, water: 0xffd2a8 },
  // The Sunset Terrace: ember gold, sunset and teal glass, teal cloth.
  H: { gilt: [0xa5543f, 0xe08848, 0xffc04a, 0xffe9d6], glassA: [0x5a1a2a, 0xa5343f, 0xe0684a, 0xffc04a], glassB: [0x123b4a, 0x1f6377, 0x3a98a8, 0x9fe8e0], cloth: [0x123b4a, 0x1f6377, 0x3a98a8], emblem: 0xffc04a, water: 0xffc04a },
};

// ---- Pips.

/** Is (u, v) inside the suit's pip (a unit box round 0, y down)? */
function inPip(suit: Suit, u: number, v: number): boolean {
  const heart = (x: number, y: number): boolean => {
    const a = x * x + y * y - 1;
    return a * a * a - x * x * y * y * y <= 0;
  };
  if (suit === 'D') return Math.abs(u) * 1.3 + Math.abs(v) <= 1;
  if (suit === 'H') return heart(u * 1.15, -v * 1.15 + 0.2);
  if (suit === 'S') return heart(u * 1.25, v * 1.25 + 0.3) || (v > 0.15 && v <= 1 && Math.abs(u) <= (v - 0.15) * 0.55 + 0.05);
  const lobe = (x: number, y: number): boolean => (u - x) ** 2 + (v - y) ** 2 <= 0.36 ** 2;
  return lobe(0, -0.45) || lobe(-0.42, 0.08) || lobe(0.42, 0.08) || (v > 0 && v <= 1 && Math.abs(u) <= v * 0.42 + 0.06);
}

/** 7-px pips for runes and plaques. */
const GLYPH: Readonly<Record<Suit, readonly string[]>> = {
  S: ['...#...', '..###..', '.#####.', '#######', '#######', '##.#.##', '...#...', '..###..'],
  H: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  D: ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'],
  C: ['..###..', '..###..', '##.#.##', '#######', '##.#.##', '...#...', '..###..'],
};

function glyph(p: Pix, suit: Suit, cx: number, cy: number, c: number): void {
  const rows = GLYPH[suit];
  const x0 = Math.round(cx) - 3;
  const y0 = Math.round(cy - rows.length / 2);
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && p.set(x0 + x, y0 + y, c)));
}

/** 11-px pips for banners and the altar cloth. */
const EMBLEM: Readonly<Record<Suit, readonly string[]>> = {
  S: ['.....#.....', '....###....', '...#####...', '..#######..', '.#########.', '###########', '###########', '.####.####.', '..##.#.##..', '.....#.....', '....###....', '...#####...'],
  H: ['.###...###.', '#####.#####', '###########', '###########', '###########', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....'],
  D: ['....#....', '...###...', '...###...', '..#####..', '..#####..', '.#######.', '#########', '.#######.', '..#####..', '..#####..', '...###...', '...###...', '....#....'],
  C: ['....###....', '...#####...', '...#####...', '....###....', '.##..#..##.', '####.#.####', '###########', '####.#.####', '.##..#..##.', '.....#.....', '....###....', '...#####...'],
};

/** The suit's 11-px pip centred on (cx, cy) in `c`, outlined in `rim`. */
function pip(p: Pix, suit: Suit, cx: number, cy: number, c: number, rim: number): void {
  const rows = EMBLEM[suit];
  const w = rows[0]!.length;
  const x0 = Math.round(cx - w / 2);
  const y0 = Math.round(cy - rows.length / 2);
  const on = (x: number, y: number): boolean => rows[y]?.[x] === '#';
  for (let y = -1; y <= rows.length; y++)
    for (let x = -1; x <= w; x++) {
      if (on(x, y)) p.set(x0 + x, y0 + y, c);
      else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) p.set(x0 + x, y0 + y, rim);
    }
}

// ---- Helpers.

const hash = (a: number, b: number, s = 0): number => {
  let h = Math.imul(a * 374761393 + b * 668265263 + s * 2147483647, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Makes a pixel clear (the sky behind shows). */
const clear = (p: Pix, x: number, y: number): void => {
  if (x >= 0 && y >= 0 && x < p.w && y < p.h) p.px[(y * p.w + x) * 4 + 3] = 0;
};

/** `f` in [0, 1] across `ramp`, dithered. */
const dith = (ramp: readonly number[], f: number, x: number, y: number): number => {
  const t = Math.max(0, Math.min(0.9999, f)) * (ramp.length - 1);
  const i = Math.floor(t);
  return t - i > bayer(x, y) ? ramp[i + 1]! : ramp[i]!;
};

const isAir = (level: BuiltLevel, x: number, y: number): boolean => {
  if (x < 0 || y < 0 || x >= level.w || y >= level.h) return false;
  const t = level.map.get(x, y);
  return t !== T.Solid && t !== T.Frame && t !== T.Breakable;
};

// ---- The hall's lines, read from the level.

interface Geo {
  readonly W: number;
  readonly H: number;
  /** The hall's axis. */
  readonly cx: number;
  /** The ceiling over the axis, the balconies' floor (the arch springs from it), the pit's floor. */
  readonly ceil: number;
  readonly spring: number;
  readonly floor: number;
  /** The great arch's inner radius. */
  readonly R: number;
  readonly rose: { readonly y: number; readonly r: number };
  readonly dais: { readonly x0: number; readonly x1: number; readonly y: number } | null;
  /** The sealed door: the exit mirrored across the axis. */
  readonly door: { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number };
  readonly lancets: readonly number[];
  readonly lancet: { readonly hw: number; readonly top: number; readonly sill: number };
  readonly banners: readonly number[];
  /** Per pixel column: the top of its first air cell (the ceiling there), or H. */
  readonly top: Int16Array;
}

function hallGeometry(level: BuiltLevel): Geo {
  const { w, h } = level;
  const air = (x: number, y: number): boolean => isAir(level, x, y);
  const W = w * TS;
  const H = h * TS;
  const ax = Math.floor(w / 2);
  const cx = ax * TS + TS / 2;
  let c0 = 0;
  while (c0 < h - 1 && !air(ax, c0)) c0++;
  let f0 = h - 1;
  while (f0 > c0 && !air(ax, f0)) f0--;
  let d0 = c0;
  while (d0 < f0 && air(ax, d0)) d0++;
  let dais: Geo['dais'] = null;
  if (d0 < f0) {
    let a = ax;
    let b = ax;
    while (a > 0 && !air(a - 1, d0) && air(a - 1, d0 - 1)) a--;
    while (b < w - 1 && !air(b + 1, d0) && air(b + 1, d0 - 1)) b++;
    dais = { x0: a * TS, x1: (b + 1) * TS, y: d0 * TS };
  }
  let p0 = ax;
  while (p0 > 0 && air(p0 - 1, f0)) p0--;
  const e = level.exit;
  const ceil = c0 * TS;
  const spring = (e.y + e.h) * TS;
  const R = Math.max(48, Math.min(cx - p0 * TS - 4, spring - ceil - 12));
  const r = Math.round(R * 0.35);
  const top = new Int16Array(W).fill(H);
  for (let x = 0; x < w; x++) {
    let y = 0;
    while (y < h && !air(x, y)) y++;
    if (y < h) top.fill(y * TS, x * TS, x * TS + TS);
  }
  return {
    W, H, cx, ceil, spring, R,
    floor: (f0 + 1) * TS,
    rose: { y: spring - R + 13 + r, r },
    dais,
    door: { x0: W - (e.x + e.w) * TS, x1: W - e.x * TS, y0: e.y * TS, y1: spring },
    lancets: [cx - R - 36, cx + R + 36],
    lancet: { hw: 12, top: ceil + 24, sill: spring + 16 },
    banners: [cx - R - 72, cx + R + 72],
    top,
  };
}

// ---- The apse: the wall behind the hall (over the framework's backwall), its arch, windows, door and banners.

function paintLancet(p: Pix, glass: Pix, lx: number, l: Geo['lancet'], t: Theme, hall: Hall): void {
  const [o, dark, mid, light] = t.stone as Stone;
  const [g0, g1] = hall.gilt;
  const sy = l.top + Math.round(l.hw * Math.sqrt(3));
  // The opening grown by `grow` px: straight sides, an equilateral pointed head.
  const inside = (x: number, y: number, grow: number): boolean => {
    const px = x + 0.5;
    const py = y + 0.5;
    if (Math.abs(px - lx) > l.hw + grow || py > l.sill) return false;
    if (py >= sy) return true;
    return Math.hypot(px - (lx - l.hw), py - sy) <= 2 * l.hw + grow && Math.hypot(px - (lx + l.hw), py - sy) <= 2 * l.hw + grow;
  };
  for (let y = l.top - 10; y < l.sill; y++)
    for (let x = lx - l.hw - 8; x <= lx + l.hw + 8; x++) {
      if (inside(x, y, 0)) {
        // Tracery: a mullion, two transoms, a roundel in the head; between them harlequin glass, tinted over the sky.
        const ring = Math.hypot(x + 0.5 - lx, y + 0.5 - (sy - 6));
        const mullion = (x === lx - 1 || x === lx) && y >= sy - 1;
        const transom = (y - sy === 26 || y - sy === 27 || y - sy === 52 || y - sy === 53) && y < l.sill - 6;
        if (Math.abs(ring - 4.5) < 0.8 || mullion || transom) {
          p.set(x, y, x < lx ? light : mid);
          continue;
        }
        const u = (x + 0.5 - lx) / 6;
        const v = (y + 0.5 - sy) / 9;
        const a = u + v - Math.floor(u + v);
        const b = v - u - Math.floor(v - u);
        if (a < 0.1 || b < 0.1) p.set(x, y, o);
        else {
          const G = (Math.floor(u + v) + Math.floor(v - u)) & 1 ? hall.glassB : hall.glassA;
          const c = ring < 4 ? G[3] : (a - 0.5) * (b - 0.5) > 0.06 ? G[1] : G[2];
          p.set(x, y, c, 150);
          glass.set(x, y, ring < 4 ? G[2] : G[0]);
        }
      } else if (inside(x, y, 1)) p.set(x, y, g1);
      else if (inside(x, y, 4)) p.set(x, y, x < lx ? light : mid);
      else if (inside(x, y, 5)) p.set(x, y, o);
      else if (y < sy + 2 && inside(x, y, 7)) p.set(x, y, inside(x, y, 6) ? g0 : o);
    }
  [light, mid, mid, dark, o].forEach((c, i) => p.rect(lx - l.hw - 7, l.sill + i, 2 * l.hw + 15, 1, c));
  p.rect(lx - l.hw - 7, l.sill, 1, 5, o);
  p.rect(lx + l.hw + 7, l.sill, 1, 5, o);
}

function paintDoor(p: Pix, d: Geo['door'], t: Theme, hall: Hall, suit: Suit): void {
  const [o, dark, mid, light] = t.stone as Stone;
  const [g0, g1, g2] = hall.gilt;
  const { x0, x1, y0, y1 } = d;
  const half = (x1 - x0 - 8) / 2;
  // Two bronze leaves in sunk panels, a row of studs, a seam, two ring pulls.
  for (let y = y0 + 4; y < y1; y++)
    for (let x = x0 + 4; x < x1 - 4; x++) {
      const u = (x - x0 - 4) % half;
      const v = y - y0 - 4;
      const edge = u === 0 || u === half - 1;
      const inPanel = u >= 3 && u <= half - 4 && ((v >= 5 && v <= 25) || (v >= 31 && v <= y1 - y0 - 10));
      const panelEdge = inPanel && (u === 3 || u === half - 4 || v === 5 || v === 25 || v === 31 || v === y1 - y0 - 10);
      let c = edge ? o : panelEdge ? g0 : inPanel ? (bayer(x, y) < 0.55 ? o : dark) : dark;
      if (!edge && !inPanel && (v === 2 || v === 28) && u % 3 === 1) c = g1;
      p.set(x, y, c);
    }
  for (const rx of [x0 + 4 + half - 4, x0 + 4 + half + 3]) {
    p.rect(rx, y0 + 34, 2, 1, g2);
    p.rect(rx - 1, y0 + 35, 1, 2, g1);
    p.rect(rx + 2, y0 + 35, 1, 2, g1);
    p.rect(rx, y0 + 37, 2, 1, g0);
  }
  // Posts and lintel (the index gate's proportions), bases.
  p.rect(x0, y0, 4, y1 - y0, mid);
  p.rect(x1 - 4, y0, 4, y1 - y0, mid);
  p.rect(x0, y0, x1 - x0, 4, mid);
  p.rect(x0, y0, 1, y1 - y0, light);
  p.rect(x1 - 4, y0, 1, y1 - y0, light);
  p.rect(x0, y0, x1 - x0, 1, light);
  p.rect(x0 + 3, y0 + 4, 1, y1 - y0 - 4, o);
  p.rect(x1 - 1, y0, 1, y1 - y0, o);
  p.rect(x0 + 4, y0 + 3, x1 - x0 - 8, 1, g0);
  p.rect(x0 - 2, y1 - 3, 7, 3, mid);
  p.rect(x1 - 5, y1 - 3, 7, 3, mid);
  // The plaque: the suit's pip in gilt.
  const pxm = Math.round((x0 + x1) / 2);
  p.rect(pxm - 7, y0 - 15, 14, 15, o);
  p.rect(pxm - 6, y0 - 14, 12, 14, mid);
  p.rect(pxm - 6, y0 - 14, 12, 1, light);
  glyph(p, suit, pxm - 0.5, y0 - 7, g2);
}

function paintBanner(p: Pix, bx: number, y0: number, len: number, hall: Hall, suit: Suit): void {
  const [c0, c1, c2] = hall.cloth;
  const [g0, g1, g2] = hall.gilt;
  const hw = 11;
  const bot = y0 + len;
  const cloth = (x: number, y: number): boolean => y >= y0 + 2 && Math.abs(x - bx) <= hw && y < bot - 12 * (1 - Math.abs(x - bx) / hw);
  for (let y = y0 + 2; y < bot; y++)
    for (let x = bx - hw; x <= bx + hw; x++) {
      if (!cloth(x, y)) continue;
      const u = x - bx;
      let c = u <= -hw + 1 ? c2 : u >= hw - 1 ? c0 : (u === -4 || u === 5) && bayer(x, y) < 0.7 ? c0 : u === -3 || u === 6 ? c2 : c1;
      if (y < y0 + 8) c = y === y0 + 2 ? g2 : y === y0 + 7 ? g0 : g1;
      else if (u === -hw + 2 || u === hw - 2 || !cloth(x, y + 1) || !cloth(x, y + 2)) c = g1;
      p.set(x, y, c);
    }
  // The pip in a gilt ring.
  const ey = y0 + 30;
  for (let y = ey - 10; y <= ey + 10; y++)
    for (let x = bx - 10; x <= bx + 10; x++) if (Math.abs(Math.hypot(x - bx, y - ey) - 9.5) < 0.75) p.set(x, y, g1);
  pip(p, suit, bx + 0.5, ey + 0.5, hall.emblem, c0);
  // The rod, its finials, the tassels.
  p.rect(bx - hw - 3, y0, 2 * hw + 7, 2, g0);
  p.rect(bx - hw - 3, y0, 2 * hw + 7, 1, g2);
  p.rect(bx - hw - 5, y0 - 1, 2, 4, g1);
  p.rect(bx + hw + 4, y0 - 1, 2, 4, g1);
  for (const tx of [bx - hw, bx + hw]) {
    p.rect(tx, bot, 1, 4, g1);
    p.rect(tx - 1, bot + 4, 3, 2, g2);
  }
}

function paintApse(t: Theme, hall: Hall, suit: Suit, g: Geo): { wall: Pix; glass: Pix } {
  const { W, H, cx, spring, floor, R, rose } = g;
  const wall = new Pix(W, H);
  const glass = new Pix(W, H);
  const [o, dark, mid, light] = t.stone as Stone;
  const [g0, g1, g2, g3] = hall.gilt;

  // ---- The wall: dark coursed ashlar, washed by the rose's light.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const ly = y & 15;
      const bx = (x + ((y >> 4) & 1) * 16) % 32;
      const lit = Math.max(0, 1 - Math.hypot(x - cx, (y - rose.y) * 1.25) / 280);
      const b = bayer(x, y);
      wall.set(x, y, ly === 0 || bx === 0 ? o : ly === 1 ? (b < 0.3 + lit * 0.6 ? mid : dark) : b < 0.25 * (1 - lit) ? o : b < lit * 0.5 ? mid : dark);
    }
  // ---- A cornice under the ceiling: a gilt fillet, a moulding, dentils; a string course at the balconies' floor.
  for (let x = 0; x < W; x++) {
    const y0 = g.top[x]!;
    if (y0 >= H) continue;
    const den = x % 6 < 3;
    [g1, g2, light, mid, mid, dark, o, den ? light : o, den ? mid : o, den ? dark : o, o].forEach((c, i) => wall.set(x, y0 + i, c));
  }
  [o, g1, light, mid, dark, o].forEach((c, i) => wall.rect(0, spring + i, W, 1, c));

  for (const lx of g.lancets) paintLancet(wall, glass, lx, g.lancet, t, hall);
  paintDoor(wall, g.door, t, hall, suit);
  for (const bx of g.banners) paintBanner(wall, bx, (g.top[bx] ?? g.ceil) + 12, 84, hall, suit);

  // ---- The great arch over the pit: a tympanum rayed round the rose, the archivolt, jambs, a lintel; below the
  // lintel it opens on the sky.
  const ring = (rr: number, along: number): number => {
    if (rr < 1) return o;
    if (rr < 3) return light;
    if (rr < 4) return Math.floor(along) % 2 ? g1 : g2;
    if (rr < 5) return o;
    if (rr < 6) return light;
    if (rr < 10) return ((along % 11) + 11) % 11 < 1 ? dark : mid;
    if (rr < 11) return dark;
    return o;
  };
  const step = Math.PI / 8;
  for (let y = Math.max(0, spring - R - 14); y < floor; y++)
    for (let x = cx - R - 14; x < cx + R + 14; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - spring;
      if (dy < 0) {
        const d = Math.hypot(dx, dy);
        if (d < R) {
          const rd = Math.hypot(dx, y + 0.5 - rose.y);
          if (rd < rose.r + 7) continue;
          const a = (((Math.atan2(y + 0.5 - rose.y, dx) % step) + step) % step);
          const joint = Math.min(a, step - a) * rd < 0.75;
          const f = Math.min(1, (rd - rose.r - 7) / (R - rose.r));
          wall.set(x, y, joint ? (f < 0.35 ? mid : dark) : dith([light, mid, mid, dark], 0.15 + f * 0.85, x, y));
        } else if (d < R + 12) wall.set(x, y, ring(d - R, Math.atan2(-dy, dx) * d));
        continue;
      }
      const ad = Math.abs(dx);
      if (ad >= R && ad < R + 12) wall.set(x, y, ring(ad - R, y));
      else if (ad < R) {
        const ly = y - spring;
        if (ly < 8) wall.set(x, y, [o, g2, g1, mid, mid, dark, g0, o][ly]!);
        else wall.set(x, y, o, Math.round(60 + 110 * ((y - spring - 8) / (floor - spring - 8))));
      }
    }
  // A balustrade across the foot of the opening: a lit rail, turned balusters, a plinth.
  const bal = floor - 22;
  for (let x = cx - R; x < cx + R; x++) {
    [light, mid, mid, o].forEach((c, i) => wall.set(x, bal + i, c));
    [mid, dark, o].forEach((c, i) => wall.set(x, floor - 3 + i, c));
    const u = (((x - cx) % 10) + 10) % 10;
    for (let y = bal + 4; y < floor - 3; y++) {
      const v = y - bal - 4;
      const hw = v < 3 || v > 12 ? 1 : v < 6 || v > 10 ? 2 : 3;
      const du = u - 5;
      if (Math.abs(du + 0.5) <= hw) wall.set(x, y, du + 0.5 < 0 ? light : du + 0.5 < hw - 1 ? mid : dark);
    }
  }
  // A gilt star in every ray of the tympanum.
  for (let k = 0; k < 16; k++) {
    const a = k * step + step / 2;
    const sx = Math.round(cx + Math.cos(a) * (rose.r + 22) - 0.5);
    const sy = Math.round(rose.y + Math.sin(a) * (rose.r + 22) - 0.5);
    if (sy > spring - 4 || Math.hypot(sx - cx, sy - spring) > R - 5) continue;
    wall.rect(sx - 1, sy, 3, 1, g1);
    wall.rect(sx, sy - 1, 1, 3, g1);
    wall.set(sx, sy, g3);
  }
  // Rosettes along the lintel; capitals and bases on the jambs.
  for (let x = cx - R + 8; x < cx + R - 4; x += 16) {
    wall.rect(x - 1, spring + 3, 3, 2, g1);
    wall.set(x, spring + 3, g3);
  }
  for (const s of [-1, 1]) {
    const xa = s < 0 ? cx - R - 15 : cx + R - 3;
    [o, g2, g1, g1, g0, o].forEach((c, i) => wall.rect(xa, spring - 3 + i, 18, 1, c));
    [o, light, mid, mid, dark, o, mid, dark, o].forEach((c, i) => wall.rect(xa, floor - 9 + i, 18, 1, c));
  }
  // The keystone, the suit's pip on it.
  const ky = spring - R;
  wall.poly([[cx - 8, ky + 5], [cx + 8, ky + 5], [cx + 11, ky - 14], [cx - 11, ky - 14]], mid);
  for (let y = ky - 14; y < ky + 5; y++) {
    const hw = 8 + ((ky + 5 - y) / 19) * 3;
    wall.set(Math.round(cx - hw), y, o);
    wall.set(Math.round(cx - hw) + 1, y, light);
    wall.set(Math.round(cx + hw) - 1, y, o);
  }
  wall.rect(cx - 8, ky + 5, 16, 1, o);
  glyph(wall, suit, cx - 0.5, ky - 4, g2);

  // ---- The rose: twelve lights of the suit's two glasses round a gilt medallion; at its heart the pip lies open to
  // the great light behind it.
  const r = rose.r;
  const sec = Math.PI / 6;
  for (let y = Math.floor(rose.y - r - 8); y <= rose.y + r + 8; y++)
    for (let x = cx - r - 8; x <= cx + r + 8; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - rose.y;
      const d = Math.hypot(dx, dy);
      if (d >= r + 7) continue;
      const litSide = dx + dy < 0;
      if (d >= r) {
        const rr = d - r;
        const ang = Math.atan2(dy, dx) + Math.PI;
        const bead = Math.abs((ang % (Math.PI / 12)) - Math.PI / 24) * d < 1.1;
        wall.set(x, y, rr < 1 ? o : rr < 2 ? (litSide ? g2 : g1) : rr < 5 ? (rr >= 3 && rr < 4 && bead ? g3 : litSide ? light : mid) : rr < 6 ? dark : o);
        continue;
      }
      if (d < 13) {
        if (d >= 11) wall.set(x, y, litSide ? g2 : g1);
        else if (inPip(suit, dx / 8.5, dy / 8.5)) {
          clear(wall, x, y);
          glass.set(x, y, 0xffffff);
        } else wall.set(x, y, hall.glassA[0]);
        continue;
      }
      const ang = (((Math.atan2(dy, dx) + Math.PI / 2) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      const a = ang % sec;
      const k = Math.floor(ang / sec);
      const fa = (k + 0.5) * sec - Math.PI / 2;
      const fd = Math.hypot(dx - Math.cos(fa) * 29, dy - Math.sin(fa) * 29);
      if (Math.min(a, sec - a) * d < 1.1 || Math.abs(d - 23.5) < 1.1 || Math.abs(fd - 4) < 0.8) {
        wall.set(x, y, litSide ? light : mid);
        continue;
      }
      const G = k % 2 ? hall.glassB : hall.glassA;
      const c = fd < 4 ? G[3] : dith([G[3], G[2], G[1], G[0]], ((d - 13) / (r - 13)) * 0.72 + 0.26, x, y);
      wall.set(x, y, c);
      glass.set(x, y, c);
    }
  return { wall, glass };
}

// ---- The masonry over every solid cell.

function paintMasonry(t: Theme, hall: Hall, suit: Suit, level: BuiltLevel, axis: number): { stone: Pix; glow: Pix } {
  const { w, h } = level;
  const stone = new Pix(w * TS, h * TS);
  const glow = new Pix(w * TS, h * TS);
  const [o, dark, mid, light, lip] = t.stone as Stone;
  const [g0, g1, g2] = hall.gilt;
  const k = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) k[y * w + x] = isAir(level, x, y) ? 0 : 1;
  const open = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && !k[y * w + x];
  // Distance (cells) from each solid cell to the nearest air, capped at 6.
  const depth = new Uint8Array(w * h).fill(255);
  const q: number[] = [];
  for (let i = 0; i < w * h; i++) if (!k[i]) (depth[i] = 0), q.push(i);
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi]!;
    if (depth[i]! >= 6) continue;
    const x = i % w;
    for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
      if (j < 0 || j >= w * h || depth[j] !== 255) continue;
      depth[j] = depth[i]! + 1;
      q.push(j);
    }
  }
  for (let cy = 0; cy < h; cy++)
    for (let cx = 0; cx < w; cx++) {
      const i = cy * w + cx;
      if (!k[i]) continue;
      const d = Math.min(6, depth[i]!);
      const up = open(cx, cy - 1);
      const down = open(cx, cy + 1);
      const left = open(cx - 1, cy);
      const right = open(cx + 1, cy);
      // The faces turned toward the hall's axis catch its light.
      const leftLit = cx * TS + 8 > axis;
      const off = (cy & 1) * TS;
      const fill = d <= 2 ? mid : dark;
      const hi = d <= 2 ? light : mid;
      const lo = d <= 2 ? dark : o;
      for (let ly = 0; ly < TS; ly++)
        for (let lx = 0; lx < TS; lx++) {
          const px = cx * TS + lx;
          const py = cy * TS + ly;
          const bx = (px + off) % 32;
          let c = ly === 0 || bx === 0 ? o : ly === 1 ? hi : ly === TS - 1 ? lo : fill;
          if (d === 2 && c === fill && bayer(px, py) < 0.3) c = dark;
          if (d >= 4 && c === fill && bayer(px, py) < 0.5) c = o;
          if (up) {
            // The walking edge: a lit lip, a gilt bead line, a dark band, then the block below.
            if (ly <= 1) c = lip;
            else if (ly === 2) c = light;
            else if (ly === 3) c = px % 4 === 3 ? g0 : g1;
            else if (ly === 4) c = dark;
            else if (ly === 5) c = o;
            else if (ly === 6 && bx !== 0) c = light;
          }
          if (down && ly >= TS - 4) c = ly === TS - 4 ? dark : ly === TS - 1 ? o : lx % 4 < 2 ? (ly === TS - 3 ? light : mid) : o;
          if (left && lx <= 1 && !(up && ly <= 3)) c = lx === 0 ? o : leftLit ? light : dark;
          if (right && lx >= TS - 2 && !(up && ly <= 3)) c = lx === TS - 1 ? o : leftLit ? dark : light;
          stone.set(px, py, c);
        }
    }
  // A rune band along every floor of four cells or more: a dotted line, the suit's pip every other glyph.
  for (let cy = 0; cy < h; cy++) {
    let cx = 0;
    while (cx < w) {
      const floorAt = (x: number): boolean => x < w && !!k[cy * w + x] && open(x, cy - 1) && cy + 1 < h && !open(x, cy + 1);
      if (!floorAt(cx)) {
        cx++;
        continue;
      }
      const x0 = cx;
      while (floorAt(cx)) cx++;
      if (cx - x0 < 4) continue;
      const a = x0 * TS + 4;
      const b = cx * TS - 4;
      const ry = cy * TS + 10;
      for (let x = a; x < b; x++) if (x % 3 !== 0) glow.set(x, ry, t.rune);
      for (let gi = 0, x = a + 12; x < b - 8; gi++, x += 24) {
        for (let yy = ry - 5; yy <= ry + 5; yy++) for (let xx = x - 5; xx <= x + 5; xx++) clear(glow, xx, yy);
        if (gi % 2 === 0) glyph(glow, suit, x, ry, g2);
        else glow.poly([[x, ry - 3], [x + 3, ry], [x, ry + 3], [x - 3, ry]], t.rune);
      }
    }
  }
  // Carve the runes into the stone so they read when unlit.
  for (let i = 0; i < glow.px.length; i += 4) if (glow.px[i + 3] && stone.px[i + 3]) stone.px.set([(o >> 16) & 255, (o >> 8) & 255, o & 255, 255], i);
  return { stone, glow };
}

/** The altar cloth over the dais: a gilt band, the pip, a fringe. */
function paintAltar(g: Geo, hall: Hall, suit: Suit): Pix | null {
  if (!g.dais) return null;
  const p = new Pix(g.W, g.H);
  const [c0, c1, c2] = hall.cloth;
  const [g0, g1, g2] = hall.gilt;
  const x0 = g.cx - 40;
  const x1 = g.cx + 40;
  const y0 = g.dais.y + 2;
  const y1 = g.dais.y + 20;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const u = x - x0;
      const v = y - y0;
      let c = u < 2 ? c2 : u >= x1 - x0 - 2 ? c0 : c1;
      if (v === 0) c = g2;
      else if (v <= 2) c = g1;
      else if (v === 3) c = g0;
      else if (y >= y1 - 3) {
        if (u % 2 && y === y1 - 1) continue;
        c = u % 2 ? g1 : g2;
      } else if (u === 3 || u === x1 - x0 - 4) c = g1;
      p.set(x, y, c);
    }
  pip(p, suit, g.cx, (y0 + y1) / 2 + 1, hall.emblem, c0);
  return p;
}

/** Gilt chains over the climbing chains (the framework's vine tiles go clear under them). */
function paintChains(level: BuiltLevel, hall: Hall): { pix: Pix; cells: [number, number][] } {
  const p = new Pix(level.w * TS, level.h * TS);
  const cells: [number, number][] = [];
  const [g0, g1, g2] = hall.gilt;
  for (let x = 0; x < level.w; x++) {
    let y = 0;
    while (y < level.h) {
      if (level.map.get(x, y) !== T.Vine) {
        y++;
        continue;
      }
      const y0 = y;
      while (y < level.h && level.map.get(x, y) === T.Vine) cells.push([x, y++]);
      const px = x * TS + 8;
      const top = y0 * TS;
      const bot = y * TS;
      if (!isAir(level, x, y0 - 1)) {
        p.rect(px - 4, top, 8, 3, g1);
        p.rect(px - 4, top, 8, 1, g2);
        p.rect(px - 4, top + 2, 8, 1, g0);
      }
      for (let ly = top + 3, i = 0; ly < bot - 3; ly += 5, i++) {
        if (i % 2 === 0)
          for (let yy = 0; yy < 7; yy++)
            for (let xx = -2; xx <= 2; xx++) {
              const edge = Math.abs(xx) === 2 ? yy > 0 && yy < 6 : yy === 0 || yy === 6;
              if (edge) p.set(px + xx, ly + yy, xx < 0 ? g2 : xx > 0 ? g0 : g1);
            }
        else {
          p.rect(px - 1, ly - 1, 1, 8, g2);
          p.rect(px, ly - 1, 1, 8, g0);
        }
      }
      p.rect(px - 2, bot - 3, 5, 3, g1);
      p.rect(px - 2, bot - 3, 5, 1, g2);
    }
  }
  return { pix: p, cells };
}

const tileLayers = (scene: Phaser.Scene, name: string): Phaser.Tilemaps.TilemapLayer[] =>
  scene.children.list.filter((o): o is Phaser.Tilemaps.TilemapLayer => o instanceof Phaser.Tilemaps.TilemapLayer && o.layer.name === name);

export function buildSanctum(suit: Suit): RoomBuilder {
  return (env: RoomEnv) => {
    const scene = env.scene;
    const level = env.sim.level;
    const id = level.card.id;
    const g = hallGeometry(level);
    const hall = HALLS[suit];
    const base = THEMES[suit];
    // The trial sky with its great light right behind the rose (layer-local = world − mid + (96, 44), the camera still).
    const t: Theme = { ...base, key: `${base.key}-ace`, sun: { ...base.sun, x: g.cx - env.mid.x + 96, y: g.rose.y - env.mid.y + 44 } };
    const live: Phaser.GameObjects.GameObject[] = [];
    const sky = addSky(env, t, skyFactors(env, true));
    live.push(...sky.live);

    const keys = { wall: `court-ace-${id}-wall`, glass: `court-ace-${id}-glass`, stone: `court-ace-${id}-stone`, glow: `court-ace-${id}-glow`, altar: `court-ace-${id}-altar`, chains: `court-ace-${id}-chains` };
    const apse = paintApse(t, hall, suit, g);
    apse.wall.texture(scene, keys.wall);
    apse.glass.texture(scene, keys.glass);
    const frameBack = tileLayers(scene, 'back');
    frameBack.forEach((l) => l.setVisible(false));
    live.push(scene.add.image(0, 0, keys.wall).setOrigin(0).setDepth(30.5));
    const m = paintMasonry(t, hall, suit, level, g.cx);
    m.stone.texture(scene, keys.stone);
    m.glow.texture(scene, keys.glow);
    live.push(scene.add.image(0, 0, keys.stone).setOrigin(0).setDepth(42.5));
    const altar = paintAltar(g, hall, suit);
    if (altar) live.push(scene.add.image(0, 0, altar.texture(scene, keys.altar)).setOrigin(0).setDepth(42.7));
    const chains = paintChains(level, hall);
    chains.pix.texture(scene, keys.chains);
    live.push(scene.add.image(0, 0, keys.chains).setOrigin(0).setDepth(41.5));
    const mech = tileLayers(scene, 'mech');
    const vines = (a: number): void => chains.cells.forEach(([x, y]) => mech.forEach((l) => l.active && l.getTileAt(x, y)?.setAlpha(a)));
    vines(0);

    const pass = env.pass;
    if (pass) {
      pass.tint = [...t.grade.tint];
      pass.sat = t.grade.sat;
      pass.contrast = t.grade.contrast;
      pass.vig = 0.42;
      pass.bloom = t.grade.bloom + 0.18;
    }
    const teardown = (): void => {
      live.forEach((o) => o.destroy());
      frameBack.forEach((l) => l.active && l.setVisible(true));
      vines(1);
    };
    if (!COURT_FX.lights) return { update: (_t, dt) => sky.scroll(dt, 0.5), destroy: teardown };

    // ---- Light: the glass glows; the rose blooms and pours rays onto the fountain; the lancets slant shafts in.
    const ADD = Phaser.BlendModes.ADD;
    const glassGlow = scene.add.image(0, 0, keys.glass).setOrigin(0).setDepth(30.6).setBlendMode(ADD);
    const runeGlow = scene.add.image(0, 0, keys.glow).setOrigin(0).setDepth(42.6).setBlendMode(ADD);
    const halo = env.light(t.sun.tint, g.R * 3.2, g.cx, g.rose.y, 0.16, 96);
    const core = env.light(0xffffff, g.rose.r * 1.6, g.cx, g.rose.y, 0.14, 96);
    const shaft = shaftTexture(scene, 'court-shaft');
    const rays = [-0.44, -0.22, 0, 0.22, 0.44].map((rot, i) =>
      scene.add.image(g.cx, g.rose.y + g.rose.r + 2, shaft).setOrigin(0.5, 0).setDisplaySize(40 + (2 - Math.abs(i - 2)) * 14, (g.floor - g.rose.y - g.rose.r) / Math.cos(rot) + 4).setRotation(rot).setTint(t.ray).setBlendMode(ADD).setDepth(97),
    );
    const shafts = g.lancets.map((lx) =>
      scene.add.image(lx, g.lancet.top + 20, shaft).setOrigin(0.5, 0).setDisplaySize(30, 200).setRotation(lx < g.cx ? -0.42 : 0.42).setTint(t.ray).setBlendMode(ADD).setDepth(97),
    );
    const panes = g.lancets.map((lx) => env.light(t.sun.tint, 64, lx, g.lancet.top + 48, 0.1, 96).setDisplaySize(44, 120));
    const pool = env.light(t.ray, 100, g.cx, g.floor - 2, 0.14, 97).setDisplaySize(g.R * 2.4, 44);
    const water = env.light(hall.water, 120, g.cx, g.floor - 22, 0.22, 99);
    live.push(glassGlow, runeGlow, halo, core, ...rays, ...shafts, ...panes, pool, water);
    // Gold dust drifting down the rays.
    const reduced = !!store.settings.value.reducedMotion;
    const dust = Array.from({ length: reduced ? 10 : 28 }, (_, i) => ({
      r: scene.add.rectangle(0, 0, 1, 1, i % 3 ? hall.gilt[3] : t.ray).setOrigin(0).setDepth(98).setBlendMode(ADD),
      s: hash(i, 1) - 0.5,
      y: hash(i, 2),
      v: 0.03 + hash(i, 3) * 0.04,
      ph: hash(i, 4) * 6.28,
    }));
    live.push(...dust.map((d) => d.r));
    const motes = addMotes(env, t, { streaks: false });
    live.push(...motes.live);

    let used = 0;
    return {
      update(time, dt, cam) {
        sky.scroll(dt, 0.5);
        const fountain = env.sim.state.interact.list.find((i) => i.kind === 'fountain');
        used = ease(used, fountain?.used ? 1 : 0, 1.5, dt);
        const breath = 0.5 + 0.5 * Math.sin(time * 0.6);
        halo.setAlpha(0.13 + 0.05 * breath);
        core.setAlpha(0.12 + 0.06 * breath);
        glassGlow.setAlpha(0.14 + 0.08 * breath);
        runeGlow.setAlpha(0.5 + 0.15 * Math.sin(time * 1.6));
        rays.forEach((r, i) => r.setAlpha((0.075 + 0.035 * Math.sin(time * 0.4 + i * 1.7)) * (1 - used * 0.3)));
        shafts.forEach((s, i) => s.setAlpha(0.05 + 0.02 * Math.sin(time * 0.5 + i * 2)));
        pool.setAlpha((0.09 + 0.03 * breath) * (1 - used * 0.3));
        water.setAlpha((0.2 + 0.05 * Math.sin(time * 2.1)) * (1 - used * 0.75));
        const span = g.floor - g.rose.y - 20;
        for (const d of dust) {
          d.y = (d.y + d.v * dt) % 1;
          const y = g.rose.y + 20 + d.y * span;
          const x = g.cx + d.s * 2 * (14 + d.y * span * 0.42) + Math.sin(time * 0.8 + d.ph) * 3;
          d.r.setPosition(Math.round(x), Math.round(y)).setAlpha((0.25 + 0.45 * Math.abs(Math.sin(time * 1.3 + d.ph))) * Math.min(1, d.y * 6, (1 - d.y) * 6));
        }
        motes.update(time, dt, cam, 0.35);
      },
      destroy: teardown,
    };
  };
}
