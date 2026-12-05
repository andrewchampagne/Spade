/**
 * Motley's sheets (DESIGN_BIBLE §9.1; P3-BZ-T01, redrawn in T01b): `bazaar-motley-red|black|loki`, 32×48 frames,
 * feet on the last row. A bold jester built to read at 1×: a wide three-pointed hat with big bells (perky in
 * comedy, drooping in tragedy), one big 12×12 mask outlined in ink (comedy gold, a grin and ^ ^ eyes; tragedy
 * silver, a frown, sad brows and a tear) that swivels, a zigzag parchment ruff, a 16-px harlequin doublet in bold
 * lozenges, counterchanged sleeves and tights, curled belled shoes, a marotte (a bauble-headed stick).
 * Clips: idle (comedy, 4: bells sway, a breath), tragedy (4, slumped, hat drooping), swivel (3: the head turns, the
 * split face in the middle), unswivel (the same, reversed), struck (2: rocked back, bells flying, an "O" mouth).
 * Colours: the variant canvas ramp + `SHOP` masks, trim, wood, parchment + ink (15). Outline: the canvas's darkest.
 */
import { SHOP, UNIVERSAL } from '../../src/content/palettes.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import { Pix } from '../core/gridkit.ts';

export type Variant = 'red' | 'black' | 'loki';
const r = SHOP.ramps;
const CANVAS: Readonly<Record<Variant, readonly string[]>> = { red: r['redCanvas']!, black: r['blackCanvas']!, loki: r['lokiCanvas']! };

/**
 * o outline · d dark · c motley dark · b mid · a motley bright · h highlight · G E gold mask + shade · S s silver mask
 * + shade · P parchment · k ink · B bells / trim · w stick · T tear.
 */
const K: Readonly<Record<string, number>> = { o: 1, d: 2, c: 3, b: 4, a: 5, h: 6, G: 7, E: 8, S: 9, s: 10, P: 11, k: 12, B: 13, w: 14, T: 15 };

function palette(v: Variant): string[] {
  const c = CANVAS[v];
  const bell = v === 'black' ? r['silverTrim']![1]! : r['trim']![1]!;
  // The black Joker's motley is ink and steel (a Pierrot's harlequin); red and Loki use their canvas's light step.
  const bright = v === 'black' ? r['silverTrim']![0]! : c[4]!;
  return [
    '#000000', c[0]!, c[1]!, c[2]!, c[3]!, bright, c[5]!, r['masks']![1]!, r['candle']![1]!, r['masks']![0]!,
    r['silverTrim']![0]!, r['inkParch']![1]!, UNIVERSAL.ramps['ink']![0]!, bell, r['wood']![2]!, r['blackCanvas']![5]!,
  ];
}

// Masks: 12×12, outlined in ink so the face pops off the canvas.
const COMEDY = `
...kkkkkk...
.kkGGGGGGkk.
.kGGGGGGGGk.
kGGkkGGkkGGk
kGkGGkkGGkGk
kGGGGGGGGGEk
kGkGGGGGGkEk
kGGkkkkkkGEk
.kGGkkkkGEk.
.kGGGGGGGEk.
..kkGGGEkk..
....kkkk....`;
const TRAGEDY = `
...kkkkkk...
.kkSSSSSSkk.
.kSSSSSSSSk.
kSSSkSSkSSSk
kSkkSSSSkkSk
kSkkSSSSkksk
kSTSSSSSSSsk
kSTSkkkkSSsk
.kSkkkkkkSk.
.kSkSSSSkSk.
..kkSSSskk..
....kkkk....`;
const SURPRISED = `
...kkkkkk...
.kkGGGGGGkk.
.kGGGGGGGGk.
kGkkGGGGkkGk
kGkkGGGGkkEk
kGGGGGGGGGEk
kGGGGkkGGGEk
kGGGkGGkGGEk
.kGGkGGkGEk.
.kGGGkkGGEk.
..kkGGGEkk..
....kkkk....`;
const M = 12;

/** Rows of a letter-art string. */
const rowsOf = (s: string): string[] => s.split('\n').map((l) => l.trim()).filter((l) => l.length);

/** A face, or the head part-way through its turn: `t` 0 = `a` only … 1 = `b` only; the seam is an ink line. */
function face(p: Pix, x: number, y: number, a: string, b: string, t: number): void {
  const A = rowsOf(a);
  const B = rowsOf(b);
  const split = Math.round(M * t);
  for (let yy = 0; yy < M; yy++)
    for (let xx = 0; xx < M; xx++) {
      // `b` slides in from the left as the head turns: columns left of the split show b (shifted), the rest a.
      const ch = xx < split ? B[yy]![xx + M - split] : A[yy]![xx - split];
      if (ch && ch !== '.') p.p(x + xx, y + yy, K[ch]!);
    }
  if (split > 0 && split < M) for (let yy = 1; yy < M - 1; yy++) p.p(x + split, y + yy, K['k']!);
}

interface Pose {
  /** Upper body (above the hips) offset down. */
  slump: number;
  /** Bells sway (px). */
  sway: number;
  /** Lean (px, whole body above the feet). */
  lean: number;
  /** The hat's side points hang down (tragedy). */
  droop: boolean;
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
  // Shoes: curled toes with a bell each, counterchanged.
  p.r(9, 46, 6, 2, k('c')).r(17, 46, 6, 2, k('a'));
  p.p(8, 45, k('c')).p(7, 44, k('c')).p(23, 45, k('a')).p(24, 44, k('a'));
  p.r(6, 42, 2, 2, k('B')).r(24, 42, 2, 2, k('B'));
  // Tights: counterchanged legs (left dark, right bright), a shade line on each.
  p.r(11, 36, 4, 10, k('c')).r(17, 36, 4, 10, k('a'));
  p.r(14, 36, 1, 10, k('d')).r(20, 36, 1, 10, k('b'));
  // The doublet: 16 px of bold harlequin lozenges (8×8), a gold belt, a pointed hem.
  const top = 25 + u;
  for (let y = top; y < 36; y++)
    for (let x = 8; x < 24; x++) {
      const lx = x - 8;
      const ly = y - top;
      const cell = Math.floor((lx + 3.5) / 6 + (ly + 1.5) / 7) + Math.floor((lx + 3.5) / 6 - (ly + 1.5) / 7 + 8);
      p.p(x + L, y, k(cell & 1 ? 'a' : 'c'));
    }
  for (let x = 8; x < 24; x++) if ((x & 3) === 1 || (x & 3) === 2) p.p(x + L, 36, k((x >> 2) & 1 ? 'a' : 'c'));
  const belt = 34;
  p.r(8 + L, belt, 16, 1, k('B')).p(15 + L, belt, k('P')).p(16 + L, belt, k('P'));
  // Arms: counterchanged sleeves, parchment gloves; the left hand holds the marotte.
  p.r(5 + L, top + 1, 3, 8, k('a')).r(24 + L, top + 1, 3, 8, k('c'));
  p.r(5 + L, top + 9, 3, 2, k('P')).r(24 + L, top + 9, 3, 2, k('P'));
  // The marotte: a stick topped with a tiny gold head in a two-point cap.
  p.r(4 + L, 18 + u, 1, 20, k('w'));
  p.r(3 + L, 15 + u, 3, 3, k('G')).p(4 + L, 16 + u, k('k'));
  p.p(2 + L, 14 + u, k('a')).p(3 + L, 14 + u, k('a')).p(5 + L, 14 + u, k('c')).p(6 + L, 14 + u, k('c'));
  p.p(1 + L, 13 + u, k('B')).p(7 + L, 13 + u, k('B'));
  // The ruff: two tiers of parchment points.
  for (let x = 7; x < 25; x++) {
    p.p(x + L, 23 + u, k('P'));
    p.p(x + L, 24 + u, k(x & 1 ? 'P' : 's'));
    if (!(x & 1)) p.p(x + L, 25 + u, k('P'));
  }
  // The head.
  pose.head(p, 10 + L, 11 + u);
  // The hat: three wide points (bright, dark, bright) from a gold band, a bell on each tip. In tragedy the side
  // points flop over and hang beside the mask.
  const hy = 10 + u;
  const dr = pose.droop;
  const pts: [number, number, string, number, number][] = [
    // tip x, tip y, colour, base x0, base x1
    [dr ? 4 : 2, dr ? 14 + u : 3 + u, 'a', 9, 15],
    [16, dr ? 1 + u : u, 'c', 12, 20],
    [dr ? 27 : 29, dr ? 14 + u : 3 + u, 'a', 17, 23],
  ];
  for (const [tx, ty, col, bx0, bx1] of pts) {
    const mid = (bx0 + bx1) / 2;
    const side = tx !== 16;
    // A wedge from the band to the tip, sampled along its length; side points arch up (and over, when drooping).
    for (let i = 0; i <= 32; i++) {
      const f = i / 32;
      const cx = mid + (tx - mid) * f;
      const arch = side ? (dr ? 6 : 2) * Math.sin(Math.PI * f * (dr ? 0.8 : 1)) : 0;
      const cy = hy + (ty - hy) * f - arch;
      const half = Math.max(0.5, ((bx1 - bx0) / 2) * (1 - f) ** 0.9);
      for (let xx = Math.round(cx - half); xx <= Math.round(cx + half) - 1; xx++) p.p(xx + L, Math.round(cy), k(col));
      p.p(Math.round(cx) + L, Math.round(cy), k(col));
    }
    const s = pose.fly ? -2 : 0;
    const bx = tx + (side ? pose.sway * (tx < 16 ? -1 : 1) : 0);
    const by = ty + s - 1;
    p.r(bx - 1 + L, by, 3, 3, k('B')).p(bx + L, by + 2, k('k')).p(bx - 1 + L, by, k('P'));
  }
  p.r(9 + L, hy, 14, 2, k('B'));
  for (let x = 10; x < 22; x += 3) p.p(x + L, hy, k('P'));
  if (v === 'loki') p.p(15 + L, 4 + u, k('h')).p(17 + L, 4 + u, k('h')); // the serpent hat's eyes on the middle point
  p.outline(k('o'));
  return p;
}

export function motleySheet(v: Variant): GridSheet {
  const comedy = (p: Pix, x: number, y: number): void => face(p, x, y, COMEDY, TRAGEDY, 0);
  const tragedy = (p: Pix, x: number, y: number): void => face(p, x, y, COMEDY, TRAGEDY, 1);
  const turn = (t: number) => (p: Pix, x: number, y: number): void => face(p, x, y, COMEDY, TRAGEDY, t);
  const surprised = (p: Pix, x: number, y: number): void => face(p, x, y, SURPRISED, SURPRISED, 0);
  const f = (pose: Partial<Pose>): string[] => body(v, { slump: 0, sway: 0, lean: 0, droop: false, head: comedy, ...pose }).rows();
  const swivel = [f({ head: turn(0.3) }), f({ head: turn(0.5) }), f({ head: turn(0.7), slump: 1, droop: true })];
  return {
    id: `bazaar-motley-${v}`,
    palette: palette(v),
    frameW: 32,
    frameH: 48,
    clips: {
      idle: [f({}), f({ sway: 1 }), f({ slump: 1 }), f({ sway: -1 })],
      tragedy: [
        f({ head: tragedy, slump: 1, droop: true }), f({ head: tragedy, slump: 1, droop: true, sway: -1 }),
        f({ head: tragedy, slump: 2, droop: true }), f({ head: tragedy, slump: 1, droop: true, sway: 1 }),
      ],
      swivel,
      unswivel: [...swivel].reverse(),
      struck: [f({ head: surprised, lean: -1, fly: true }), f({ head: surprised, lean: -1, sway: 1 })],
    },
  };
}
