/**
 * BAZAAR's card faces (ARCHITECTURE §4.5 `ViewPack.faces`; DESIGN_BIBLE §4.2, §9.1, §10; P3-BZ-T11), in the table's
 * card style (`src/table/faces.ts`: cream stock, gilt-dark inner frame, bold corner indices, flat suit colours), all
 * drawn at 1× into the 126×176 face (176×126 for the landscape Jokers):
 * - `A*` the Aces: the corner "A" over the pip; a rose-window ring of gilt with eight spokes around one great pip, a
 *   fountain's three falling drops under it, and "Sanctum".
 * - `JK1` the Red Joker, `JK2` the Black Joker, `JK*` Loki's: the Joker star in the corners; Motley's head, a
 *   three-pointed belled hat in harlequin halves over his mask (comedy gold for Red, tragedy silver for Black,
 *   split down the middle for Loki), a ruff; the card's name under him.
 */
import type { CardInfo, FacePainter, Suit } from '../../schema/index.ts';
import { jokerVariant } from '../../sim/cards.ts';
import { FACE_COLORS } from '../../table/art/palette.ts';
import { fillRoundRect, pip, pixelText } from '../../table/cards/pixelDraw.ts';
import { blankFace } from '../../table/faces.ts';
import { SHOP } from '../palettes.ts';
import { fromRows, maskRows, type IconPix } from './icons.ts';

const RED = new Set<Suit>(['H', 'D']);
const suitColor = (s: Suit): string => (RED.has(s) ? FACE_COLORS.red : FACE_COLORS.black);

/** Paints a pixel grid at 1×. */
function paint(g: CanvasRenderingContext2D, icon: IconPix, x0: number, y0: number): void {
  icon.px.forEach((c, i) => {
    if (!c) return;
    g.fillStyle = c;
    g.fillRect(x0 + (i % icon.w), y0 + Math.floor(i / icon.w), 1, 1);
  });
}

/** Fills the pixels where `inside(x, y)` holds with `color(x, y)` over a box. */
function fill(g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, color: (x: number, y: number) => string | null): void {
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      const c = color(x, y);
      if (!c) continue;
      g.fillStyle = c;
      g.fillRect(x, y, 1, 1);
    }
}

// The framework's bold "A" (its 4×7 skeleton on 3-px columns, rows 3·2·3·3·3·2·3), so the index matches number cards.
const A_GLYPH = ['.##.', '#..#', '#..#', '####', '#..#', '#..#', '#..#'];
const A_ROWS = [3, 2, 3, 3, 3, 2, 3];
/** The Jokers' corner star (the framework's mark), in 2-px blocks like its index glyphs. */
const STAR = ['....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.'];

/** The corner indices top-left and turned 180° bottom-right (whole-pixel mirror, no rotation). */
function corners(g: CanvasRenderingContext2D, draw: (put: (x: number, y: number, w: number, h: number) => void) => void, color: string): void {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = color;
  draw((x, y, bw, bh) => {
    g.fillRect(x, y, bw, bh);
    g.fillRect(w - x - bw, h - y - bh, bw, bh);
  });
}

function aceIndex(g: CanvasRenderingContext2D, suit: Suit, color: string): void {
  corners(g, (put) => {
    let y = 8;
    A_GLYPH.forEach((row, r) => {
      [...row].forEach((ch, c) => ch === '#' && put(10 + c * 3, y, 3, A_ROWS[r]!));
      y += A_ROWS[r]!;
    });
  }, color);
  // The small pip under the "A" (and its turned twin).
  const { width: w, height: h } = g.canvas;
  pip(g, suit, 16, 8 + 19 + 3 + 6, 13, color);
  pip(g, suit, w - 1 - 16, h - (8 + 19 + 3 + 6), 13, color, true);
}

/** `A*`: a rose-window ring around the great pip, the fountain's drops, "Sanctum". */
const aceFace: FacePainter = (g, c: CardInfo) => {
  const suit = c.suit ?? 'S';
  const col = suitColor(suit);
  blankFace(g);
  aceIndex(g, suit, col);
  const cx = 63;
  const cy = 80;
  // Rays: thin gilt lines fanning from the ring (every 15°, alternating long and short).
  fill(g, cx - 56, cy - 56, 112, 112, (x, y) => {
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - cy;
    const d = Math.hypot(dx, dy);
    if (d < 41 || d > (Math.round((Math.atan2(dy, dx) / Math.PI) * 12) % 2 ? 48 : 54)) return null;
    const a = (Math.atan2(dy, dx) / Math.PI) * 12;
    return Math.abs(a - Math.round(a)) * d * (Math.PI / 12) < 0.55 ? FACE_COLORS.gilt : null;
  });
  // The ring: a gilt band lit from the top-left, a dark inner line, eight spokes of the window.
  fill(g, cx - 40, cy - 40, 80, 80, (x, y) => {
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - cy;
    const d = Math.hypot(dx, dy);
    if (d > 39.5) return null;
    if (d > 36) return d > 38.6 ? FACE_COLORS.frame : dx + dy < -10 ? FACE_COLORS.bright : FACE_COLORS.gilt;
    if (d > 35) return FACE_COLORS.frame;
    const a = Math.atan2(dy, dx);
    if (d > 27 && Math.abs(Math.sin(a * 4)) * d < 0.8) return FACE_COLORS.frame;
    if (Math.abs(d - 27.5) < 0.6) return FACE_COLORS.frame;
    return null;
  });
  // The great pip with a gilt keyline: drawn a size up in gilt, then the pip over it.
  pip(g, suit, cx, cy, 47, FACE_COLORS.frame);
  pip(g, suit, cx, cy, 43, col);
  // A glint on the pip's upper left.
  g.fillStyle = RED.has(suit) ? '#ff5468' : '#5a5060';
  g.fillRect(cx - 11, cy - 9, 3, 1);
  g.fillRect(cx - 12, cy - 8, 1, 3);
  // The fountain's three drops falling into a little basin line.
  for (const [dx, dy] of [[-6, 0], [0, 4], [6, 0]] as const) {
    const x = cx + dx;
    const y = cy + 47 + dy;
    g.fillStyle = FACE_COLORS.gilt;
    g.fillRect(x, y, 1, 1);
    g.fillRect(x - 1, y + 1, 3, 2);
    g.fillStyle = FACE_COLORS.bright;
    g.fillRect(x - 1, y + 1, 1, 1);
  }
  g.fillStyle = FACE_COLORS.frame;
  g.fillRect(cx - 12, cy + 56, 25, 1);
  pixelText(g, 'Sanctum', cx, 154, FACE_COLORS.frame, { font: 'title', align: 'center' });
};

// ── the Jokers ───────────────────────────────────────────────────────────────────────────────────────────────

const JOKER_INK = {
  red: { hat: [SHOP.ramps['redCanvas']![2]!, SHOP.ramps['redCanvas']![3]!, SHOP.ramps['redCanvas']![4]!], word: FACE_COLORS.red, name: 'The Red Joker' },
  black: { hat: [SHOP.ramps['blackCanvas']![1]!, SHOP.ramps['blackCanvas']![3]!, SHOP.ramps['blackCanvas']![4]!], word: FACE_COLORS.black, name: 'The Black Joker' },
  loki: { hat: [SHOP.ramps['lokiCanvas']![2]!, SHOP.ramps['lokiCanvas']![3]!, SHOP.ramps['lokiCanvas']![4]!], word: SHOP.ramps['lokiCanvas']![1]!, name: "Loki's Joker" },
} as const;

/** Motley's mask for a variant at 2× detail (60×52, drawn at that size): Loki's is split comedy | tragedy. */
function jokerMask(v: 'red' | 'black' | 'loki'): IconPix {
  if (v !== 'loki') return fromRows(maskRows(v === 'red' ? 'comedy' : 'tragedy', 2));
  const a = maskRows('comedy', 2);
  const b = maskRows('tragedy', 2);
  return fromRows(a.map((row, y) => row.slice(0, row.length / 2) + b[y]!.slice(row.length / 2)));
}

/** A filled triangle test. */
const inTri = (px: number, py: number, a: readonly number[], b: readonly number[], c: readonly number[]): boolean => {
  const s = (p: readonly number[], q: readonly number[]): number => (px - q[0]!) * (p[1]! - q[1]!) - (p[0]! - q[0]!) * (py - q[1]!);
  const d1 = s(a, b);
  const d2 = s(b, c);
  const d3 = s(c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};

/** `JK*`: the star corners, Motley's belled head over a ruff, the Joker's name. */
const jokerFace: FacePainter = (g, c: CardInfo) => {
  const v = jokerVariant(c.id) ?? 'loki';
  const ink = JOKER_INK[v];
  blankFace(g);
  const { width: w } = g.canvas;
  corners(g, (put) => STAR.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && put(6 + x * 2, 9 + y * 2, 2, 2))), ink.word);
  const cx = w / 2;
  const mask = jokerMask(v);
  const mx = Math.round(cx - mask.w / 2);
  const my = 44;
  // The ruff: a row of scallops under the chin (the mask covers their tops).
  const ry = my + mask.h - 4;
  fill(g, cx - 40, ry - 6, 80, 13, (x, y) => {
    const k = Math.floor((x - (cx - 40)) / 10);
    const sx = cx - 40 + k * 10 + 5;
    const d = Math.hypot(x + 0.5 - sx, y + 0.5 - ry);
    if (d > 6.5 || Math.abs(x + 0.5 - cx) > 38) return null;
    return d > 5.6 ? FACE_COLORS.frame : y - ry < -2 ? FACE_COLORS.rim : FACE_COLORS.stock;
  });
  paint(g, mask, mx, my);
  // The hat over the brow: three points in harlequin halves (the sides droop, the middle stands), a cap band.
  const points: [number, number][] = [[cx - 56, my + 22], [cx, my - 32], [cx + 56, my + 22]];
  const roots: [number, number, number, number][] = [[cx - 22, my + 13, cx - 10, my - 6], [cx - 12, my + 1, cx + 12, my + 1], [cx + 10, my - 6, cx + 22, my + 13]];
  fill(g, cx - 64, my - 36, 128, 62, (x, y) => {
    if (y >= my - 1 && y < my + 7 && Math.abs(x + 0.5 - cx) < 24) return y === my - 1 ? ink.hat[2]! : y === my + 6 ? ink.hat[0]! : ink.hat[1]!;
    for (let i = 0; i < 3; i++) {
      const [tx, ty] = points[i]!;
      const [ax, ay, bx, by] = roots[i]!;
      const m = [(ax + bx) / 2, (ay + by) / 2];
      if (inTri(x + 0.5, y + 0.5, [ax, ay], m, [tx, ty])) return (i % 2 ? ink.hat[1] : ink.hat[0])!;
      if (inTri(x + 0.5, y + 0.5, m, [bx, by], [tx, ty])) return (i % 2 ? ink.hat[0] : ink.hat[2])!;
    }
    return null;
  });
  // A gilt band on the cap and a bell on each point.
  g.fillStyle = FACE_COLORS.gilt;
  g.fillRect(cx - 22, my + 3, 44, 2);
  for (const [tx, ty] of points) {
    fillRoundRect(g, Math.round(tx - 4), Math.round(ty - 3), 8, 8, 3, FACE_COLORS.frame);
    fillRoundRect(g, Math.round(tx - 3), Math.round(ty - 2), 6, 6, 2, FACE_COLORS.bright);
    g.fillStyle = FACE_COLORS.ink;
    g.fillRect(Math.round(tx - 1), Math.round(ty + 2), 2, 1);
  }
  pixelText(g, ink.name, cx, 116, ink.word, { font: 'title', align: 'center' });
};

export const BAZAAR_FACES: Readonly<Record<string, FacePainter>> = {
  'A*': aceFace,
  JK1: jokerFace,
  JK2: jokerFace,
  'JK*': jokerFace,
};
