/**
 * The Jacks' Trial Seals (`court-seal-c|s|d|h`, `src/content/court/bosses/trial.ts`): the Jack's crest, a little
 * playing card with a bold J over the suit's pip, floating inside a halo of runes (an inner ring, an outer ring set with
 * eight diamond nodes, twelve rune ticks between them, four motes orbiting). 64×64 frames, symmetric (the brain never
 * turns it: a mirrored J would read wrong); the halo's bottom sits 3 px above the bottom row (the body origin).
 *
 * Clips: idle 12 (the runes crawl round, the motes orbit, the crest breathes), pulse 8 (the halo swells and rings, the
 * glyphs flash white), awake 12 (won: the halo blazes, the crest white-hot, a second ring of sparks), death 6 (the crest
 * cracks, the halo breaks into arcs flying apart and dims). 14 colours per suit, from the suit's palette.
 */
import { CLUBS, DIAMONDS, HEARTS, SPADES } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, frames, sdf, type Lit, type Sdf } from '../../core/animkit.ts';

export type SealSuit = 'C' | 'S' | 'D' | 'H';

const W = 64;
const H = 64;
const CX = 32;
const CY = 33;
const TAU = Math.PI * 2;

// Palette slots (the same for every suit; the colours differ).
const O = 1;
const R0 = 2;
const R1 = 3;
const R2 = 4;
const R3 = 5;
const C0 = 6;
const C1 = 7;
const C2 = 8;
const G0 = 9;
const G1 = 10;
const WH = 11;
const K0 = 12;
const K1 = 13;

/** Per suit: outline, ring dark → bright (4), crest body (3), glyph (2), core glow (2). */
function paletteFor(suit: SealSuit): string[] {
  if (suit === 'C') {
    const r = CLUBS.ramps;
    return ['#000000', r['void']![0]!, r['moss']![1]!, r['moss']![2]!, r['biolume']![0]!, r['biolume']![1]!, r['stone']![0]!, r['stone']![1]!, r['stone']![2]!, r['amber']![2]!, r['amber']![3]!, '#ffffff', r['moss']![0]!, r['moss']![1]!];
  }
  if (suit === 'S') {
    const r = SPADES.ramps;
    return ['#000000', r['ink']![1]!, r['pearl']![0]!, r['pearl']![1]!, r['pearl']![2]!, r['cloud']![4]!, r['ink']![2]!, r['shadow']![1]!, r['shadow']![2]!, r['violet']![0]!, r['violet']![1]!, '#ffffff', r['sky']![0]!, r['sky']![2]!];
  }
  if (suit === 'D') {
    const r = DIAMONDS.ramps;
    return ['#000000', r['shadow']![0]!, r['heraldGold']![0]!, r['heraldGold']![1]!, r['roseGold']![1]!, r['steel']![4]!, r['foliage']![0]!, r['foliage']![1]!, r['foliage']![2]!, r['foliage']![3]!, r['roseGold']![0]!, '#ffffff', r['torch']![0]!, r['roseGold']![1]!];
  }
  const r = HEARTS.ramps;
  return ['#000000', r['violet']![0]!, r['rock']![3]!, r['ember']![0]!, r['ember']![1]!, r['sky']![5]!, r['teal']![0]!, r['teal']![1]!, r['teal']![2]!, r['sky']![3]!, r['snow']![1]!, '#ffffff', r['sky']![4]!, r['snow']![0]!];
}

/** The suit's pip as pixel art (9 wide, 9 tall; the heart 8), hand-placed so it reads at this size. */
const PIPS: Readonly<Record<SealSuit, readonly string[]>> = {
  C: ['...###...', '..#####..', '..#####..', '.#######.', '#########', '#########', '.##.#.##.', '....#....', '...###...'],
  S: ['....#....', '...###...', '..#####..', '.#######.', '#########', '#########', '.##.#.##.', '....#....', '...###...'],
  D: ['....#....', '...###...', '..#####..', '.#######.', '#########', '.#######.', '..#####..', '...###...', '....#....'],
  H: ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'],
};

/** Stamps the pip with its top-left at (x, y): lit tone, a darker lower-right edge, a highlight. */
function stampPip(cv: Canvas, suit: SealSuit, x: number, y: number, lit: number, dark: number, hi: number): void {
  const art = PIPS[suit];
  const on = (cx: number, cy: number): boolean => art[cy]?.[cx] === '#';
  art.forEach((row, py) => [...row].forEach((ch, px) => {
    if (ch !== '#') return;
    const edge = !on(px + 1, py) || !on(px, py + 1);
    cv.set(x + px, y + py, edge ? dark : lit);
  }));
  const top = art.findIndex((r) => r.includes('#'));
  const first = art[top + 1]!.indexOf('#');
  cv.set(x + first + 1, y + top + 1, hi);
}

/** A bold 2-px J (6 × 9) with its top-left at (x, y). */
const J_ART = ['######', '...##.', '...##.', '...##.', '...##.', '##.##.', '##.##.', '#####.', '.###..'];

export interface SealPose {
  /** Rune crawl and mote orbit (0–1 of a turn's step). */
  spin: number;
  orbit: number;
  /** Halo swell (px) and brightness (0 dim … 1 lit … 2 blazing). */
  swell: number;
  glow: number;
  /** The glyphs flash white (0–1). */
  flash: number;
  /** Death: 0 whole … 1 gone (the halo flies apart in arcs, the crest cracks). */
  burst: number;
}

const ring = (r: number, t: number): Sdf => (x, y) => Math.abs(Math.hypot(x - CX, y - CY) - r) - t;

function paint(suit: SealSuit, p: SealPose): string[] {
  const cv = new Canvas(W, H);
  const lit = p.glow;
  const burst = p.burst;
  const fly = burst * 9;
  // The core glow behind the crest (soft, dithered by distance).
  if (burst < 0.8) {
    const kr = 14 + p.swell + lit * 2;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const d = Math.hypot(x + 0.5 - CX, y + 0.5 - CY) / kr;
        if (d < 1 && ((x + y) % 2 === 0 || d < 0.62)) cv.set(x, y, d < 0.55 && lit > 0.5 ? K1 : K0);
      }
  }
  // The halo: arcs (whole until the burst splits it into 8 arcs flying outward).
  const rOut = 26 + p.swell;
  const rIn = 21 + p.swell * 0.6;
  const arcs = burst > 0 ? 8 : 1;
  for (let a = 0; a < arcs; a++) {
    const mid = ((a + 0.5) / arcs) * TAU;
    const dx = Math.cos(mid) * fly;
    const dy = Math.sin(mid) * fly;
    const keep = (x: number, y: number): boolean => {
      if (arcs === 1) return true;
      const ang = (Math.atan2(y - CY - dy, x - CX - dx) + TAU) % TAU;
      const diff = Math.abs(((ang - mid + TAU * 1.5) % TAU) - Math.PI);
      return diff < (TAU / arcs) * 0.36;
    };
    const outer: Sdf = (x, y) => (keep(x, y) ? ring(rOut, 1.1)(x - dx, y - dy) : 9);
    const inner: Sdf = (x, y) => (keep(x, y) ? ring(rIn, 0.55)(x - dx, y - dy) : 9);
    cv.part(outer, (l: Lit) => (lit >= 1.5 ? (l.rim > 0.4 ? WH : R3) : l.rim > 0.5 ? R3 : lit >= 0.8 ? (l.light > 0.5 ? R2 : R1) : l.light > 0.5 ? R1 : R0), { depth: 1.2 });
    cv.part(inner, () => (lit >= 1.5 ? R3 : lit >= 0.8 ? R2 : R1), { depth: 1 });
  }
  // Eight diamond nodes on the outer ring, and twelve rune ticks crawling round between the rings.
  if (burst < 0.5) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU - Math.PI / 2;
      const nx = CX + Math.cos(a) * rOut;
      const ny = CY + Math.sin(a) * rOut;
      const big = i % 2 === 0 ? 3.2 : 2.3;
      cv.part(sdf.poly([[nx, ny - big], [nx + big, ny], [nx, ny + big], [nx - big, ny]]), (l: Lit) => (l.rim > 0.45 ? (lit >= 1.5 ? WH : R3) : l.light > 0.5 ? R2 : R1), { depth: 1.5, contour: O });
    }
    const rr = (rIn + rOut) / 2;
    for (let i = 0; i < 12; i++) {
      const a = ((i + p.spin) / 12) * TAU;
      const tx = CX + Math.cos(a) * rr;
      const ty = CY + Math.sin(a) * rr;
      const tone = (i + Math.round(p.spin * 3)) % 3 === 0 ? (lit >= 0.8 ? R3 : R2) : lit >= 0.8 ? R2 : R1;
      cv.set(Math.round(tx), Math.round(ty), tone);
      if (i % 3 === 0) cv.set(Math.round(tx + Math.cos(a + Math.PI / 2)), Math.round(ty + Math.sin(a + Math.PI / 2)), tone);
    }
  }
  // The crest: a little card, a bold J over the pip.
  const crack = burst > 0.15;
  const cw = 11;
  const ch = 15;
  const card = sdf.box(CX, CY, cw, ch, 0, 3);
  cv.part(card, (l: Lit) => (l.rim > 0.55 && l.d > -1.1 ? C2 : l.light > 0.55 ? C1 : C0), { depth: 3, contour: O });
  cv.part(sdf.sub(sdf.box(CX, CY, cw - 2, ch - 2, 0, 2), sdf.box(CX, CY, cw - 3, ch - 3, 0, 2)), () => (lit >= 1.5 ? R3 : R2), { depth: 1 });
  const gTone = p.flash > 0.5 || lit >= 1.5 ? WH : G1;
  const gDark = p.flash > 0.5 || lit >= 1.5 ? G1 : G0;
  const jx = CX - 3;
  const jy = CY - 11;
  J_ART.forEach((row, y) => [...row].forEach((ch2, x) => {
    if (ch2 === '#') cv.set(jx + x, jy + y, x >= 4 || y === 0 ? gTone : gDark);
  }));
  stampPip(cv, suit, CX - 4, CY + 2, gTone, gDark, WH);
  if (crack) {
    // A white crack down the crest, widening as it breaks.
    const pts: [number, number][] = [[CX - 1, CY - ch], [CX + 2, CY - 6], [CX - 2, CY], [CX + 1, CY + 7], [CX - 1, CY + ch]];
    for (let i = 1; i < pts.length; i++) cv.line(pts[i - 1]![0], pts[i - 1]![1], pts[i]![0], pts[i]![1], WH);
    if (burst > 0.5) cv.erase(sdf.box(CX, CY, 2 + burst * 8, ch + 2));
  }
  // Four motes orbiting outside the halo (two in front, two behind the halo's line: all drawn, it reads as a spin).
  if (burst < 0.4) {
    for (let i = 0; i < 4; i++) {
      const a = ((i + p.orbit) / 4) * TAU;
      const mx = Math.round(CX + Math.cos(a) * (rOut + 4));
      const my = Math.round(CY + Math.sin(a) * (rOut + 4) * 0.35 - 2);
      cv.set(mx, my, lit >= 1.5 ? WH : R3).set(mx, my - 1, R2).set(mx, my + 1, R2);
    }
  }
  // Won: a second ring of sparks outside the halo.
  if (lit >= 1.5 && burst === 0) {
    for (let i = 0; i < 16; i++) {
      const a = ((i + p.spin * 2) / 16) * TAU;
      const sx = Math.round(CX + Math.cos(a) * 30);
      const sy = Math.round(CY + Math.sin(a) * 30);
      if (sy >= 0 && sy < H - 1) cv.set(sx, sy, i % 2 === 0 ? WH : R3);
    }
  }
  // Death: the whole thing thins out in a dither as it breaks.
  if (burst > 0.55) {
    const keep = 1 - (burst - 0.55) / 0.45;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (((x * 7 + y * 13) % 10) / 10 > keep) cv.set(x, y, 0);
  }
  cv.tidy({ spurs: false });
  cv.outline(O, { skip: new Set([K0, K1, WH, R3]) });
  return cv.rows();
}

const BASE: SealPose = { spin: 0, orbit: 0, swell: 0, glow: 0.6, flash: 0, burst: 0 };

export function sealSheet(suit: SealSuit): GridSheet {
  const idle = frames(12).map((t) => paint(suit, { ...BASE, spin: t, orbit: t, glow: 0.6 + 0.3 * Math.sin(t * TAU) }));
  const pulse = frames(8).map((t) => paint(suit, { ...BASE, spin: t * 0.5, orbit: t, swell: Math.round(3 * Math.sin(t * Math.PI)), glow: 1 + 0.5 * Math.sin(t * Math.PI), flash: t > 0.2 && t < 0.6 ? 1 : 0 }));
  const awake = frames(12).map((t) => paint(suit, { ...BASE, spin: t, orbit: t * 2, swell: Math.round(1 + Math.sin(t * TAU)), glow: 2, flash: 1 }));
  const death = frames(6, true).map((t) => paint(suit, { ...BASE, glow: 2 - t, flash: 1, swell: 2, burst: 0.1 + t * 0.9 }));
  return { id: `court-seal-${suit.toLowerCase()}`, palette: paletteFor(suit), frameW: W, frameH: H, clips: { idle, pulse, awake, death } };
}
