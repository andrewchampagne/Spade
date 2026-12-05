/**
 * Card faces (ARCHITECTURE §4.5, a contract file frozen at the `slice` tag; `FacePainter` in src/schema/pack.ts).
 * Every face is 126×176 px pixel art (DESIGN_BIBLE §4.2). Lookup: the card's own id → its template
 * (`J*` `Q*` `K*` `A*` `JK*` `V-*`) → the framework's face: number cards in full (corner indices, pips laid out
 * like a real card, suit colours), the RULES page, and a generic face (index + card name) for everything else.
 *
 * A painter draws the card as it is read: into a 126×176 canvas for portrait cards and 176×126 for landscape
 * ones (courts, Jokers, Void, God); the table stores landscape faces turned 90° into the portrait texture, so a
 * card yawed 90° on the felt reads upright to the camera.
 */
import type { CardId, CardInfo, FacePainter, Orientation, Suit } from '../schema/index.ts';
import { cardName, jokerVariant, parseCard } from '../sim/cards.ts';
import { levelTiles } from '../sim/level/size.ts';
import { FACE_COLORS } from './art/palette.ts';
import { FACE_PIPS } from './cards/pips.ts';
import { fillRoundRect, pip, pixelText, strokeRoundRect, textWidth } from './cards/pixelDraw.ts';

/** Face size in px (2 px per mm of a 6.3 × 8.8 cm card). */
export const FACE_W = 126;
export const FACE_H = 176;
/** The card's corner radius (0.45 cm) in face pixels. */
export const FACE_CORNER_R = 9;

const painters = new Map<string, FacePainter>();

/** Registers a pack's painters (`ViewPack.faces`). Keys are card ids or templates (`J*`, `A*`, `JK*`, `V-*`). */
export function registerFaces(faces: Readonly<Record<string, FacePainter>>, pack = '?'): void {
  for (const [key, painter] of Object.entries(faces)) {
    if (painters.has(key)) {
      console.error(`[faces] ${pack} registers face "${key}" twice; the first one stays`);
      continue;
    }
    painters.set(key, painter);
  }
}

/** The template keys a card falls back through, most specific first. */
export function faceKeys(id: CardId): string[] {
  const c = parseCard(id);
  const keys: string[] = [id];
  if (c.kind === 'face' || c.kind === 'ace') keys.push(`${String(c.rank)}*`);
  if (c.kind === 'joker') keys.push('JK*');
  if (c.kind === 'void') keys.push('V-*');
  return keys;
}

/** How a card is read on the felt (DESIGN_BIBLE §5: courts, Jokers, Void and God are landscape). */
export function faceOrientation(id: CardId): Orientation {
  const c = parseCard(id);
  return levelTiles(c.kind, typeof c.rank === 'number' ? c.rank : null).orientation;
}

/** The painter for a card: a registered one, else the framework's. */
export function facePainter(id: CardId): FacePainter {
  for (const k of faceKeys(id)) {
    const p = painters.get(k);
    if (p) return p;
  }
  return frameworkFace;
}

/** Paints a card as it is read (126×176, or 176×126 for landscape cards). */
export function paintFaceUpright(id: CardId, holo = false): HTMLCanvasElement {
  const land = faceOrientation(id) === 'landscape';
  const c = document.createElement('canvas');
  c.width = land ? FACE_H : FACE_W;
  c.height = land ? FACE_W : FACE_H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  const card: CardInfo = holo ? { ...parseCard(id), holo } : parseCard(id);
  try {
    facePainter(id)(g, card);
  } catch (e) {
    console.error(`[faces] painter for ${id} failed; the generic face stands in`, e);
    g.clearRect(0, 0, c.width, c.height);
    genericFace(g, card);
  }
  return c;
}

/** The face as the card texture stores it: 126×176 RGBA rows, top first (landscape layouts turned 90° clockwise). */
export function paintFace(id: CardId, holo = false): ImageData {
  const up = paintFaceUpright(id, holo);
  if (up.width === FACE_W) return up.getContext('2d')!.getImageData(0, 0, FACE_W, FACE_H);
  const c = document.createElement('canvas');
  c.width = FACE_W;
  c.height = FACE_H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  g.translate(FACE_W, 0);
  g.rotate(Math.PI / 2);
  g.drawImage(up, 0, 0);
  return g.getImageData(0, 0, FACE_W, FACE_H);
}

// ------------------------------------------------------------------ the framework's faces

const suitColor = (s: Suit): string => (s === 'H' || s === 'D' ? FACE_COLORS.red : FACE_COLORS.black);

/** Stock, rim and the gilt-dark inner frame: the card every face starts from. */
export function blankFace(g: CanvasRenderingContext2D, stock: string = FACE_COLORS.stock, frame: string = FACE_COLORS.frame): void {
  const { width: w, height: h } = g.canvas;
  g.clearRect(0, 0, w, h);
  fillRoundRect(g, 0, 0, w, h, FACE_CORNER_R, stock);
  strokeRoundRect(g, 0, 0, w, h, FACE_CORNER_R, 1, FACE_COLORS.rim);
  strokeRoundRect(g, 4, 4, w - 8, h - 8, 5, 1, frame);
}

/** The Jokers' corner mark (v1's star), drawn at 2×. */
const STAR = ['....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.'];

/**
 * The corner ranks: bold 12×19 glyphs (3 px strokes) that survive the table's minification, built from 4×7 skeletons
 * on 3 px columns and rows of 3·2·3·3·3·2·3 px. The "1" of "10" is 2 columns wide, so "10" fits beside the pips.
 */
const RANK_GLYPHS: Readonly<Record<string, readonly string[]>> = {
  '0': ['.##.', '#..#', '#..#', '#..#', '#..#', '#..#', '.##.'],
  '1': ['.#', '##', '.#', '.#', '.#', '.#', '.#'],
  '2': ['.##.', '#..#', '...#', '..#.', '.#..', '#...', '####'],
  '3': ['###.', '...#', '...#', '.##.', '...#', '...#', '###.'],
  '4': ['#..#', '#..#', '#..#', '####', '...#', '...#', '...#'],
  '5': ['####', '#...', '###.', '...#', '...#', '#..#', '.##.'],
  '6': ['.##.', '#...', '#...', '###.', '#..#', '#..#', '.##.'],
  '7': ['####', '...#', '...#', '..#.', '..#.', '.#..', '.#..'],
  '8': ['.##.', '#..#', '#..#', '.##.', '#..#', '#..#', '.##.'],
  '9': ['.##.', '#..#', '#..#', '.###', '...#', '...#', '.##.'],
  J: ['..##', '...#', '...#', '...#', '...#', '#..#', '.##.'],
  Q: ['.##.', '#..#', '#..#', '#..#', '#..#', '#.#.', '.#.#'],
  K: ['#..#', '#..#', '#.#.', '##..', '#.#.', '#..#', '#..#'],
  A: ['.##.', '#..#', '#..#', '####', '#..#', '#..#', '#..#'],
};
const GLYPH_ROWS = [3, 2, 3, 3, 3, 2, 3];
const glyphCol = (_i: number): number => 3;
const GLYPH_GAP = 2;
const RANK_H = GLYPH_ROWS.reduce((a, b) => a + b, 0);

function glyphWidth(sk: readonly string[]): number {
  let w = 0;
  for (let i = 0; i < sk[0]!.length; i++) w += glyphCol(i);
  return w;
}

/** Draws `text` in rank glyphs, centred on `cx`, top at `top`; returns false if a character has no glyph. */
function rankText(g: CanvasRenderingContext2D, text: string, cx: number, top: number, color: string): boolean {
  const sks = [...text].map((ch) => RANK_GLYPHS[ch]);
  if (sks.some((s) => !s)) return false;
  const total = sks.reduce((a, s) => a + glyphWidth(s!), 0) + GLYPH_GAP * (sks.length - 1);
  let x0 = Math.round(cx - total / 2);
  g.fillStyle = color;
  for (const sk of sks as (readonly string[])[]) {
    let y = top;
    sk.forEach((row, r) => {
      let x = x0;
      [...row].forEach((ch, c) => {
        if (ch === '#') g.fillRect(x, y, glyphCol(c), GLYPH_ROWS[r]!);
        x += glyphCol(c);
      });
      y += GLYPH_ROWS[r]!;
    });
    x0 += glyphWidth(sk) + GLYPH_GAP;
  }
  return true;
}

/** The corner index's layout (face px): rank glyphs from y 8, then the pip. */
const INDEX = { cx: 16, top: 8, pip: 13 } as const;

/**
 * The corner indices: the rank over a small pip (or the Jokers' star) top-left, and the same turned 180° bottom-right.
 * Drawn once into a scratch, then composited twice (a turn by π maps whole pixels onto whole pixels).
 */
function cornerIndex(g: CanvasRenderingContext2D, label: string | null, suit: Suit | null, color: string): void {
  const { width: w, height: h } = g.canvas;
  const scratch = document.createElement('canvas');
  scratch.width = w;
  scratch.height = h;
  const s = scratch.getContext('2d', { willReadFrequently: true })!;
  if (label === null) {
    s.fillStyle = color;
    STAR.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && s.fillRect(6 + x * 2, 9 + y * 2, 2, 2)));
  } else {
    if (!rankText(s, label, INDEX.cx, INDEX.top, color)) {
      pixelText(s, label, INDEX.cx, 22, color, { font: 'body', scale: 2, align: 'center', spacing: label.length > 1 ? -2 : 0 });
    }
    if (suit) pip(s, suit, INDEX.cx, INDEX.top + RANK_H + 3 + (INDEX.pip - 1) / 2, INDEX.pip, color);
  }
  g.imageSmoothingEnabled = false;
  g.drawImage(scratch, 0, 0);
  g.save();
  g.translate(w, h);
  g.rotate(Math.PI);
  g.drawImage(scratch, 0, 0);
  g.restore();
}

/** Number cards: indices and the pip field (columns 40 / 63 / 86 px, rows 30 → 146 px). */
function numberFace(g: CanvasRenderingContext2D, c: CardInfo): void {
  const suit = c.suit!;
  const col = suitColor(suit);
  blankFace(g);
  cornerIndex(g, String(c.rank), suit, col);
  for (const [nx, ny] of FACE_PIPS[c.rank as number]!) {
    const x = 63 + (nx - 0.5) * (23 / 0.2);
    const y = 30 + ((ny - 0.2) / 0.6) * 116;
    pip(g, suit, x, y, 17, col, ny > 0.5);
  }
}

/** Wraps `text` into lines no wider than `max` px. */
function wrap(g: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(g, next, { font: 'body' }) > max) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

const COURT_TITLE: Readonly<Record<string, string>> = { J: 'The Knave', Q: 'The Matriarch', K: 'The Sovereign', A: 'Sanctum' };

/** The generic face (ARCHITECTURE §4.3): the index and the card's name, until a stream paints the card. */
function genericFace(g: CanvasRenderingContext2D, c: CardInfo): void {
  const { width: w, height: h } = g.canvas;
  const cx = w / 2;
  const cy = h / 2;
  const isVoid = c.kind === 'void' || c.kind === 'god';
  if (isVoid) {
    blankFace(g, FACE_COLORS.ink, FACE_COLORS.gilt);
    strokeRoundRect(g, 7, 7, w - 14, h - 14, 3, 1, FACE_COLORS.frame);
    const name = c.kind === 'god' ? 'The God' : 'Void';
    const sub = c.kind === 'god' ? 'of Spades' : `The ${c.id.slice(2, 3)}${c.id.slice(3).toLowerCase()}`;
    pixelText(g, name, cx, cy - 2, FACE_COLORS.bright, { font: 'title', scale: 2, align: 'center' });
    pixelText(g, sub, cx, cy + 18, FACE_COLORS.gilt, { font: 'body', align: 'center' });
    return;
  }
  blankFace(g);
  if (c.kind === 'joker') {
    const v = jokerVariant(c.id);
    const col = v === 'red' ? FACE_COLORS.red : v === 'loki' ? FACE_COLORS.loki : FACE_COLORS.black;
    cornerIndex(g, null, null, col);
    pixelText(g, 'Joker', cx, cy + 4, col, { font: 'title', scale: 2, align: 'center' });
    pixelText(g, v === 'red' ? 'Red' : v === 'loki' ? "Loki's" : 'Black', cx, cy + 22, FACE_COLORS.ink, { font: 'body', align: 'center' });
    return;
  }
  const suit = c.suit!;
  const col = suitColor(suit);
  const rank = String(c.rank);
  cornerIndex(g, rank, suit, col);
  if (c.kind === 'ace') {
    pip(g, suit, cx, cy - 8, 45, col);
    pixelText(g, cardName(c.id), cx, cy + 40, FACE_COLORS.ink, { font: 'body', align: 'center' });
    return;
  }
  // A court: a panel with the rank in blackletter over its emblem, and the card's name.
  const pw = 92;
  const ph = 84;
  fillRoundRect(g, cx - pw / 2, cy - ph / 2, pw, ph, 4, FACE_COLORS.rim);
  strokeRoundRect(g, cx - pw / 2, cy - ph / 2, pw, ph, 4, 1, FACE_COLORS.frame);
  pixelText(g, rank, cx, cy - 6, col, { font: 'title', scale: 3, align: 'center' });
  pip(g, suit, cx, cy + 18, 21, col);
  pixelText(g, cardName(c.id), cx, cy + ph / 2 + 14, FACE_COLORS.ink, { font: 'body', align: 'center' });
  pixelText(g, COURT_TITLE[rank] ?? '', cx, cy - ph / 2 - 6, FACE_COLORS.frame, { font: 'body', align: 'center' });
}

/** The RULES card (DESIGN_BIBLE §4.4): a readable rules page until UIAUDIO paints its own. */
function rulesFace(g: CanvasRenderingContext2D): void {
  const { width: w } = g.canvas;
  const cx = w / 2;
  blankFace(g);
  pixelText(g, 'Rules', cx, 30, FACE_COLORS.red, { font: 'title', scale: 2, align: 'center' });
  // A small spade between two gilt rules.
  pip(g, 'S', cx, 39, 7, FACE_COLORS.black);
  g.fillStyle = FACE_COLORS.gilt;
  g.fillRect(cx - 30, 39, 23, 1);
  g.fillRect(cx + 8, 39, 23, 1);
  let y = 54;
  const para = (text: string): void => {
    for (const line of wrap(g, text, w - 18)) {
      pixelText(g, line, cx, y, FACE_COLORS.ink, { font: 'body', align: 'center' });
      y += 10;
    }
    y += 4;
  };
  para('Each card is a level.');
  para('Break its seals, then find the way out.');
  para('Clear the deck to face the Void.');
  // The controls, as key caps.
  const keys: [string, string][] = [['A D', 'move'], ['SPACE', 'jump'], ['J', 'strike'], ['W S', 'aim']];
  y += 3;
  for (const [k, what] of keys) {
    const kw = textWidth(g, k, { font: 'caps' }) + 5;
    const x0 = cx - 3 - kw;
    fillRoundRect(g, x0, y - 7, kw, 10, 1, FACE_COLORS.black);
    pixelText(g, k, x0 + 3, y + 1, FACE_COLORS.stock, { font: 'caps' });
    pixelText(g, what, cx + 3, y + 1, FACE_COLORS.frame, { font: 'body' });
    y += 12;
  }
}

/** The framework's painter: number cards, RULES, else the generic face. */
const frameworkFace: FacePainter = (g, c) => {
  if (c.kind === 'number' && c.suit) numberFace(g, c);
  else if (c.kind === 'rules') rulesFace(g);
  else genericFace(g, c);
};
