/**
 * The Void's card faces (VOID stream; ARCHITECTURE §4.5 `ViewPack.faces`; DESIGN_BIBLE §4.6: "each reveal flips the
 * card to its portrait face"). Landscape, 176×126, on the Void cards' black stock edged in gilt:
 * - on the left, an arched window onto the violet void with the boss standing in it: its own sheet's idle frame at 1×,
 *   cropped to the window (a bust when it stands taller);
 * - on the right, the chamber's numeral in the hand's order (I, II, III; a spade for the God), the name, and the
 *   bible's epithet (§15.1, §15.2).
 * The four sheets load with the pack. A face painted before its sheet has loaded leaves the window empty; the reveal
 * comes at the run's end, long after.
 */
import type { CardInfo, FacePainter } from '../../schema/index.ts';
import { FACE_COLORS } from '../../table/art/palette.ts';
import { pip, pixelText, strokeRoundRect, textWidth, type PixelFont } from '../../table/cards/pixelDraw.ts';
import { blankFace } from '../../table/faces.ts';
import { VOID } from '../palettes.ts';

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
interface Atlas {
  readonly frames: Readonly<Record<string, { readonly frame: Rect }>>;
}

// Only the four bosses' sheets (a sheet not built yet is simply absent).
const ATLAS = '../../../assets/void/atlas/';
const SHEETS = ['void-bishop', 'void-cultist', 'void-horror', 'void-god'] as const;
const jsons = import.meta.glob<Atlas>(
  ['../../../assets/void/atlas/void-bishop.json', '../../../assets/void/atlas/void-cultist.json', '../../../assets/void/atlas/void-horror.json', '../../../assets/void/atlas/void-god.json'],
  { eager: true, import: 'default' },
);
const pngs = import.meta.glob<string>(
  ['../../../assets/void/atlas/void-bishop.png', '../../../assets/void/atlas/void-cultist.png', '../../../assets/void/atlas/void-horror.png', '../../../assets/void/atlas/void-god.png'],
  { eager: true, query: '?url', import: 'default' },
);

interface Portrait {
  readonly sheet: (typeof SHEETS)[number];
  readonly frame: string;
  /** The chamber's numeral (I, II, III); 0: the God's spade. */
  readonly numeral: number;
  readonly name: string;
  readonly epithet: string;
  /** The boss's own light: the window's inner line. */
  readonly glow: string;
}

const PORTRAITS: Readonly<Record<string, Portrait>> = {
  'V-BISHOP': { sheet: 'void-bishop', frame: 'idle/0', numeral: 1, name: 'The Bishop', epithet: 'Prelate of the Hollow Choir', glow: VOID.ramps['voidFire']![2]! },
  'V-CULTIST': { sheet: 'void-cultist', frame: 'roar/5', numeral: 2, name: 'The Cultist', epithet: 'The Thousand-Masked', glow: '#c0263b' },
  'V-HORROR': { sheet: 'void-horror', frame: 'idle/0', numeral: 3, name: 'The Horror', epithet: 'That Which Sleeps Between Cards', glow: VOID.ramps['voidFire']![1]! },
  GOD: { sheet: 'void-god', frame: 'idle/0', numeral: 0, name: 'The God\nof Spades', epithet: 'The Dealer', glow: VOID.ramps['goldEdge']![1]! },
};

const V = VOID.ramps['void']!;
const BONE = VOID.ramps['bone']!;

// ---- the sheets ----------------------------------------------------------------------------------------------------

const images = new Map<string, HTMLImageElement>();

function sheet(id: string): { readonly img: HTMLImageElement; readonly atlas: Atlas } | null {
  const atlas = jsons[`${ATLAS}${id}.json`];
  const url = pngs[`${ATLAS}${id}.png`];
  if (!atlas || !url || typeof Image === 'undefined') return null;
  let img = images.get(id);
  if (!img) {
    img = new Image();
    img.src = url;
    images.set(id, img);
  }
  return { img, atlas };
}
// Load them with the pack, so they are ready by the reveal.
for (const id of SHEETS) sheet(id);

/** A frame's opaque pixels (RGBA) and their bounding box within it; null until its sheet has loaded. */
function framePixels(p: Portrait): { readonly data: Uint8ClampedArray; readonly w: number; readonly box: Rect } | null {
  const s = sheet(p.sheet);
  const f = s?.atlas.frames[p.frame]?.frame;
  if (!s || !f || !s.img.complete || s.img.naturalWidth === 0) return null;
  const c = document.createElement('canvas');
  c.width = f.w;
  c.height = f.h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(s.img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
  const data = g.getImageData(0, 0, f.w, f.h).data;
  let x0 = f.w;
  let y0 = f.h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < f.h; y++)
    for (let x = 0; x < f.w; x++) {
      if (data[(y * f.w + x) * 4 + 3]! < 128) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  return x1 < 0 ? null : { data, w: f.w, box: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
}

// ---- drawing -------------------------------------------------------------------------------------------------------

const px = (g: CanvasRenderingContext2D, x: number, y: number, c: string): void => {
  g.fillStyle = c;
  g.fillRect(x, y, 1, 1);
};
const hash = (x: number, y: number): number => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000;

/** The window: an arch (a half-disc over a rectangle). */
const WIN: Rect = { x: 10, y: 10, w: 84, h: 106 };
const R = WIN.w / 2;
function inArch(x: number, y: number, inset = 0): boolean {
  const cx = WIN.x + R - 0.5;
  const cy = WIN.y + R;
  if (x < WIN.x + inset || x >= WIN.x + WIN.w - inset || y >= WIN.y + WIN.h - inset) return false;
  if (y >= cy) return true;
  return (x - cx) ** 2 + (y - cy) ** 2 <= (R - inset) ** 2;
}

/** The void through the window: dark above, a violet floor-glow below (dithered bands), a few stars. */
function voidColor(x: number, y: number): string {
  const u = (y - WIN.y) / WIN.h;
  const band = (lo: number, hi: number, a: string, b: string): string | null => {
    if (u < lo || u >= hi) return null;
    // A two-step checker dither across the band's middle third.
    const t = (u - lo) / (hi - lo);
    if (t < 0.34) return a;
    if (t > 0.66) return b;
    return (x + y) % 2 === 0 ? a : b;
  };
  const c = band(0, 0.45, V[1]!, V[1]!) ?? band(0.45, 0.8, V[1]!, V[2]!) ?? band(0.8, 1.01, V[2]!, V[3]!) ?? V[2]!;
  if (u < 0.7) {
    const h = hash(x, y);
    if (h < 6) return h < 2 ? BONE[2]! : V[5]!;
  }
  return c;
}

/** Splits text into lines no wider than `max` px, at spaces and after hyphens (and at `\n`, always). */
function wrap(g: CanvasRenderingContext2D, text: string, font: PixelFont, max: number): string[] {
  if (text.includes('\n')) return text.split('\n').flatMap((part) => wrap(g, part, font, max));
  const words: { readonly s: string; readonly glue: boolean }[] = [];
  for (const w of text.split(' ')) w.split(/(?<=-)/).forEach((part, i) => words.push({ s: part, glue: i > 0 }));
  const out: string[] = [];
  let line = '';
  for (const { s: word, glue } of words) {
    const next = line ? line + (glue ? '' : ' ') + word : word;
    if (line && textWidth(g, next, { font }) > max) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** Roman numerals as serifed bars (the blackletter I reads as a J): 3 px stems, 18 tall, a shadow under. */
function numeral(g: CanvasRenderingContext2D, n: number, cx: number, top: number): void {
  const h = 18;
  const serif = 7;
  const gap = 3;
  const x0 = Math.round(cx - (n * serif + (n - 1) * gap) / 2);
  for (const [dx, dy, c] of [[1, 1, FACE_COLORS.frame], [0, 0, FACE_COLORS.bright]] as const)
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (serif + gap) + dx;
      g.fillStyle = c;
      g.fillRect(x + 2, top + dy, 3, h);
      g.fillRect(x, top + dy, serif, 2);
      g.fillRect(x, top + dy + h - 2, serif, 2);
    }
}

function paintPortrait(g: CanvasRenderingContext2D, p: Portrait): void {
  const { width: w, height: h } = g.canvas;
  blankFace(g, FACE_COLORS.ink, FACE_COLORS.gilt);
  strokeRoundRect(g, 7, 7, w - 14, h - 14, 3, 1, FACE_COLORS.frame);

  // The window: the void, the boss in it (clipped to the arch), then its frame (gilt, and the boss's light inside).
  const fig = framePixels(p);
  let ox = 0;
  let oy = 0;
  if (fig) {
    const b = fig.box;
    ox = WIN.x + Math.round((WIN.w - b.w) / 2) - b.x;
    // Standing on the window's floor when it fits; a bust (the head near the arch's top) when it stands taller.
    oy = b.h <= WIN.h - 10 ? WIN.y + WIN.h - 3 - b.h - b.y : WIN.y + 7 - b.y;
  }
  for (let y = WIN.y; y < WIN.y + WIN.h; y++)
    for (let x = WIN.x; x < WIN.x + WIN.w; x++) {
      if (!inArch(x, y)) continue;
      let c: string | null = null;
      if (fig) {
        const fx = x - ox;
        const fy = y - oy;
        if (fx >= 0 && fx < fig.w && fy >= 0 && fy * fig.w + fx < fig.data.length / 4) {
          const i = (fy * fig.w + fx) * 4;
          if (fig.data[i + 3]! >= 128) c = `rgb(${fig.data[i]},${fig.data[i + 1]},${fig.data[i + 2]})`;
        }
      }
      if (!inArch(x, y, 1)) c = p.glow;
      px(g, x, y, c ?? voidColor(x, y));
    }
  for (let y = WIN.y - 1; y <= WIN.y + WIN.h; y++)
    for (let x = WIN.x - 1; x <= WIN.x + WIN.w; x++) {
      if (inArch(x, y)) continue;
      const near = inArch(x + 1, y) || inArch(x - 1, y) || inArch(x, y + 1) || inArch(x, y - 1);
      if (near) px(g, x, y, FACE_COLORS.gilt);
    }

  // The legend: the numeral (or the God's spade), a rule, the name, the epithet.
  const cx = 134;
  if (p.numeral > 0) numeral(g, p.numeral, cx, 17);
  else pip(g, 'S', cx, 26, 22, FACE_COLORS.bright);
  const rule = 43;
  g.fillStyle = FACE_COLORS.frame;
  g.fillRect(cx - 24, rule, 49, 1);
  px(g, cx, rule - 1, FACE_COLORS.gilt);
  px(g, cx - 1, rule, FACE_COLORS.gilt);
  px(g, cx, rule, FACE_COLORS.bright);
  px(g, cx + 1, rule, FACE_COLORS.gilt);
  px(g, cx, rule + 1, FACE_COLORS.gilt);
  let y = 59;
  for (const line of wrap(g, p.name, 'title', 70)) {
    pixelText(g, line, cx, y, FACE_COLORS.bright, { font: 'title', align: 'center' });
    y += 13;
  }
  y += 1;
  for (const line of wrap(g, p.epithet.toUpperCase(), 'caps', 68)) {
    pixelText(g, line, cx, y, FACE_COLORS.gilt, { font: 'caps', align: 'center' });
    y += 10;
  }
}

const painter: FacePainter = (g: CanvasRenderingContext2D, card: CardInfo) => {
  const p = PORTRAITS[card.id];
  if (!p) throw new Error(`[void] no face for ${card.id}`);
  paintPortrait(g, p);
};

/** The four Void faces by card id (`ViewPack.faces`). */
export const VOID_FACES: Readonly<Record<string, FacePainter>> = Object.fromEntries(Object.keys(PORTRAITS).map((id) => [id, painter]));
