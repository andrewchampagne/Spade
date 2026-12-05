/**
 * Motley's sheets (DESIGN_BIBLE §9.1; P3-BZ-T01): `bazaar-motley-red|black|loki`, 32×48 frames, feet on the last row.
 * Tall and thin: a belled three-pointed hat, two faces on one head (comedy gold, tragedy silver) that swivel, a
 * parchment ruff, a harlequin doublet in his Joker's canvas, two-tone tights, curled shoes, a bauble on a stick.
 * Clips: idle (comedy, 4: bells sway, a breath), tragedy (4, slumped), swivel (3: the head turns, the split face in
 * the middle), unswivel (the same, reversed), struck (2: rocked back, bells flying, an "O" mouth).
 * Colours: the variant canvas ramp + `SHOP` masks, trim, wood, parchment + ink (14). Outline: the canvas's darkest.
 */
import { SHOP, UNIVERSAL } from '../../src/content/palettes.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import { Pix } from '../core/gridkit.ts';

export type Variant = 'red' | 'black' | 'loki';
const r = SHOP.ramps;
const CANVAS: Readonly<Record<Variant, readonly string[]>> = { red: r['redCanvas']!, black: r['blackCanvas']!, loki: r['lokiCanvas']! };

/** o d c b a h canvas 0–5 · G E gold mask + shade · S s silver mask + shade · P parchment · k ink · B bells · w stick. */
const K: Readonly<Record<string, number>> = { o: 1, d: 2, c: 3, b: 4, a: 5, h: 6, G: 7, E: 8, S: 9, s: 10, P: 11, k: 12, B: 13, w: 14 };

function palette(v: Variant): string[] {
  const c = CANVAS[v];
  const bell = v === 'black' ? r['silverTrim']![1]! : r['trim']![1]!;
  return ['#000000', c[0]!, c[1]!, c[2]!, c[3]!, c[4]!, c[5]!, r['masks']![1]!, r['candle']![1]!, r['masks']![0]!, r['silverTrim']![0]!, r['inkParch']![1]!, UNIVERSAL.ramps['ink']![0]!, bell, r['wood']![2]!];
}

// Faces: 10×10 masks (outline included). Comedy grins with happy slits; tragedy frowns with a tear.
const COMEDY = `
...oooo...
..oGGGGo..
.oGGGGGGo.
oGkkGGkkEo
oGGGGGGGEo
oGkGGGGkEo
oGGkkkkGEo
.oGGkkGEo.
..oGGGEo..
...oooo...`;
const TRAGEDY = `
...oooo...
..oSSSSo..
.oSSSSSSo.
oSSkSSkSso
oSkSSSSkso
oSSSSSSSso
oSSkkkkSso
.oSkSSkso.
..oSSSso..
...oooo...`;
const SURPRISED = `
...oooo...
..oGGGGo..
.oGGGGGGo.
oGkkGGkkEo
oGkkGGkkEo
oGGGGGGGEo
oGGGkkGGEo
.oGGkkGEo.
..oGGGEo..
...oooo...`;

/** Rows of a letter-art string. */
const rowsOf = (s: string): string[] => s.split('\n').map((l) => l.trim()).filter((l) => l.length);

/** A face, or the head part-way through its turn: `t` 0 = `a` only … 1 = `b` only; the seam is a dark line. */
function face(p: Pix, x: number, y: number, a: string, b: string, t: number): void {
  const A = rowsOf(a);
  const B = rowsOf(b);
  const split = Math.round(10 * t);
  for (let yy = 0; yy < 10; yy++)
    for (let xx = 0; xx < 10; xx++) {
      // `b` slides in from the left as the head turns: columns left of the split show b (shifted), the rest a.
      const ch = xx < split ? B[yy]![xx + 10 - split] : A[yy]![xx - split];
      if (ch && ch !== '.') p.p(x + xx, y + yy, K[ch]!);
    }
  if (split > 0 && split < 10) for (let yy = 1; yy < 9; yy++) p.p(x + split, y + yy, K['o']!);
}

interface Pose {
  /** Upper body (above the hips) offset down. */
  slump: number;
  /** Bells sway (px). */
  sway: number;
  /** Lean (px, whole body above the feet). */
  lean: number;
  /** The face. */
  head: (p: Pix, x: number, y: number) => void;
  /** Bells thrown up (struck). */
  fly?: boolean;
}

function body(v: Variant, pose: Pose): Pix {
  const p = new Pix(32, 48);
  const k = (ch: string): number => K[ch]!;
  const u = pose.slump;
  const L = pose.lean;
  // Shoes: curled toes, the canvas's dark step.
  p.r(10, 46, 5, 2, k('d')).r(17, 46, 5, 2, k('d')).p(9, 45, k('d')).p(22, 45, k('d')).p(8, 44, k('B')).p(23, 44, k('B'));
  // Two-tone tights, long and thin.
  p.r(12 + L, 34, 3, 12, k('c')).r(17 + L, 34, 3, 12, k('d'));
  p.r(12 + L, 34, 1, 12, k('b'));
  // The doublet: narrow, one tone of tall harlequin diamonds on a darker ground, a jagged hem, a trim belt.
  const top = 21 + u;
  for (let y = top; y < 33; y++)
    for (let x = 11; x < 21; x++) {
      const dx = Math.abs(((x - 11) % 5) - 2) / 2.5;
      const dy = Math.abs(((y - top) % 8) - 3.5) / 4;
      p.p(x + L, y, k(dx + dy < 0.9 ? 'b' : 'c'));
    }
  for (let x = 11; x < 21; x++) p.p(x + L, 33, k((x & 1) ? 'c' : 'o'));
  p.r(11 + L, 30 + Math.min(u, 1), 10, 1, k('B'));
  // Arms: thin dark sleeves, parchment gloves; the left hand holds the bauble.
  p.r(8 + L, top + 1, 2, 9, k('d')).r(22 + L, top + 1, 2, 9, k('c'));
  p.r(8 + L, top + 10, 2, 2, k('P')).r(22 + L, top + 10, 2, 2, k('P'));
  p.r(7 + L, 15 + u, 1, 20, k('w'));
  p.r(6 + L, 12 + u, 3, 3, k('B')).p(7 + L, 11 + u, k('b')).p(5 + L, 12 + u, k('b')).p(9 + L, 12 + u, k('b'));
  // The ruff.
  for (let x = 9; x < 23; x++) {
    p.p(x + L, 18 + u, k('P')).p(x + L, 19 + u, k((x & 1) ? 'P' : 'd')).p(x + L, 20 + u, k('P'));
  }
  // The head.
  pose.head(p, 11 + L, 9 + u);
  // The hat: a band and three points, alternating canvas tones, a bell on each tip.
  const hy = 8 + u;
  p.r(10 + L, hy, 12, 2, k('B'));
  const pts: [number, number, string][] = [[3, 2, 'b'], [16, 0, 'c'], [28, 2, 'b']];
  for (const [tx, ty, col] of pts) {
    // A wedge from the band to the tip.
    const bx0 = tx < 16 ? 10 : tx > 16 ? 18 : 13;
    const bx1 = bx0 + (tx === 16 ? 6 : 4);
    for (let y = ty + 2; y < hy; y++) {
      const f = (y - ty) / (hy - ty);
      const cx = Math.round(tx + ((bx0 + bx1) / 2 - tx) * f);
      const half = Math.max(1, Math.round(((bx1 - bx0) / 2) * f));
      p.r(cx - half + L, y, half * 2, 1, k(col));
    }
    const s = pose.fly ? -2 : 0;
    const bx = tx + (tx === 16 ? 0 : pose.sway * (tx < 16 ? -1 : 1));
    p.r(bx - 1 + L, ty + s, 3, 3, k('B')).p(bx + L, ty + 2 + s, k('k'));
  }
  if (v === 'loki') p.p(15 + L, 3 + u, k('h')).p(17 + L, 3 + u, k('h')); // the serpent hat's eyes on the middle point
  p.outline(k('o'));
  return p;
}

export function motleySheet(v: Variant): GridSheet {
  const comedy = (p: Pix, x: number, y: number): void => face(p, x, y, COMEDY, TRAGEDY, 0);
  const tragedy = (p: Pix, x: number, y: number): void => face(p, x, y, COMEDY, TRAGEDY, 1);
  const turn = (t: number) => (p: Pix, x: number, y: number): void => face(p, x, y, COMEDY, TRAGEDY, t);
  const surprised = (p: Pix, x: number, y: number): void => face(p, x, y, SURPRISED, SURPRISED, 0);
  const f = (pose: Partial<Pose>): string[] => body(v, { slump: 0, sway: 0, lean: 0, head: comedy, ...pose }).rows();
  const swivel = [f({ head: turn(0.3) }), f({ head: turn(0.5) }), f({ head: turn(0.7), slump: 1 })];
  return {
    id: `bazaar-motley-${v}`,
    palette: palette(v),
    frameW: 32,
    frameH: 48,
    clips: {
      idle: [f({}), f({ sway: 1 }), f({ slump: 1 }), f({ sway: -1 })],
      tragedy: [f({ head: tragedy, slump: 1 }), f({ head: tragedy, slump: 1, sway: -1 }), f({ head: tragedy, slump: 2 }), f({ head: tragedy, slump: 1, sway: 1 })],
      swivel,
      unswivel: [...swivel].reverse(),
      struck: [f({ head: surprised, lean: -1, fly: true }), f({ head: surprised, lean: -1, sway: 1 })],
    },
  };
}
