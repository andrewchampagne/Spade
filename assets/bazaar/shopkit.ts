/**
 * The tent's stall art (DESIGN_BIBLE §9.1–§9.3; P3-BZ-T01), one sheet per piece and Joker variant:
 * - `bazaar-stall-<v>` 32×32: `pedestal` (a striped drum stand for a ware), `altar` (a gilt-capped column with a
 *   velvet cushion and two candles, for a boon);
 * - `bazaar-cabinet-<v>` 32×48: Fool's Fortune, a jester-faced slot cabinet (marquee bulbs, three reels, a lever):
 *   `idle` (2, the bulbs chase), `spent` (1, dark reels, the tragedy face);
 * - `bazaar-wagon-<v>` 128×112: Motley's wagon stage, the painted box over the stage block and a curtained
 *   proscenium behind him;
 * - `bazaar-garland-<v>` 64×16: a sagging string of card pennants for the open tent;
 * - `bazaar-decor-<v>` 16×16: edge decor (`top` candles, coins, a card, a bell; `bottom` pennant bunting and
 *   tassels; `side` tassels) with `topGlow` for the candle flames;
 * - `bazaar-lantern` 16×24 (shared): a paper carnival lantern, hanging and standing, with glow frames.
 * Colours: `SHOP` (the variant's canvas, wood, trim, candle, parchment, masks) + ink; ≤ 16 a sheet.
 */
import { SHOP, UNIVERSAL } from '../../src/content/palettes.ts';
import type { GridSheet } from '../../src/schema/art.ts';
import { Pix } from '../core/gridkit.ts';

export type Variant = 'red' | 'black' | 'loki';
const r = SHOP.ramps;
const CANVAS: Readonly<Record<Variant, readonly string[]>> = { red: r['redCanvas']!, black: r['blackCanvas']!, loki: r['lokiCanvas']! };

/** 0–4 canvas · w x y wood · t T trim · c C candle · P parchment · k ink · G gold mask · S silver mask. */
export const K: Readonly<Record<string, number>> = { '0': 1, '1': 2, '2': 3, '3': 4, '4': 5, w: 6, x: 7, y: 8, t: 9, T: 10, c: 11, C: 12, P: 13, k: 14, G: 15, S: 16 };
export function palette(v: Variant): string[] {
  const c = CANVAS[v];
  const trim = v === 'black' ? r['silverTrim']! : r['trim']!;
  return ['#000000', c[0]!, c[1]!, c[2]!, c[3]!, c[4]!, r['wood']![0]!, r['wood']![1]!, r['wood']![2]!, trim[0]!, trim[1]!, r['candle']![1]!, r['candle']![2]!, r['inkParch']![1]!, UNIVERSAL.ramps['ink']![0]!, r['masks']![1]!, r['masks']![0]!];
}
const k = (ch: string): number => K[ch]!;

function pedestal(): Pix {
  const p = new Pix(32, 32);
  // A drum stand: base ring, striped drum, top ring, a wooden plate.
  p.r(7, 30, 18, 2, k('t'));
  for (let x = 8; x < 24; x++) p.r(x, 21, 1, 9, k(((x - 8) >> 2) & 1 ? '2' : '3'));
  p.r(8, 21, 16, 1, k('T')).r(8, 29, 16, 1, k('t'));
  for (let x = 9; x < 24; x += 4) p.p(x, 25, k('T'));
  p.r(9, 19, 14, 2, k('y')).r(9, 20, 14, 1, k('x'));
  p.outline(k('k'));
  return p;
}

function altar(): Pix {
  const p = new Pix(32, 32);
  p.r(8, 29, 16, 3, k('x')).r(8, 29, 16, 1, k('t'));
  p.r(12, 15, 8, 14, k('x')).r(12, 15, 1, 14, k('y')).r(19, 15, 1, 14, k('w'));
  for (let y = 17; y < 28; y += 3) p.r(13, y, 6, 1, k('w'));
  p.r(9, 12, 14, 3, k('t')).r(9, 12, 14, 1, k('T'));
  p.r(11, 10, 10, 2, k('3')).r(12, 9, 8, 1, k('4'));
  // Candles either side with their flames.
  for (const x of [9, 22]) p.r(x, 7, 1, 5, k('P')).p(x, 6, k('C')).p(x, 5, k('c'));
  p.outline(k('k'));
  return p;
}

const JESTER_FACE = `
..kkkkkk..
.kGGGGGGk.
kGkkGGkkGk
kGGGGGGGGk
kGkGGGGkGk
kGGkkkkGGk
.kGGkkGGk.
..kkkkkk..`;
const SAD_FACE = `
..kkkkkk..
.kSSSSSSk.
kSSkSSkSSk
kSkSSSSkSk
kSSSSSSSSk
kSSkkkkSSk
.kSkSSkSk.
..kkkkkk..`;

function cabinet(frame: number, spent: boolean): Pix {
  const p = new Pix(32, 48);
  // Body and base.
  p.r(5, 14, 22, 32, k('2')).r(5, 14, 1, 32, k('3')).r(26, 14, 1, 32, k('1'));
  p.r(3, 44, 26, 4, k('x')).r(3, 44, 26, 1, k('t'));
  // Marquee: a trim frame with bulbs that chase.
  p.r(4, 12, 24, 2, k('t'));
  for (let i = 0; i < 6; i++) p.p(6 + i * 4, 12, k(spent ? 'w' : (i + frame) & 1 ? 'C' : 'c'));
  // The reel window: three parchment reels with emblem dots.
  p.r(7, 20, 18, 10, k('k'));
  for (let i = 0; i < 3; i++) {
    p.r(8 + i * 6, 21, 4, 8, k(spent ? 'w' : 'P'));
    if (!spent) p.r(9 + i * 6, 24, 2, 2, k(i === 1 ? '4' : 't'));
  }
  p.r(7, 19, 18, 1, k('T')).r(7, 30, 18, 1, k('t'));
  // Coin slot and the tray.
  p.r(14, 33, 4, 1, k('k')).r(10, 39, 12, 3, k('k')).r(10, 39, 12, 1, k('t'));
  // The jester head on top: hat points with bells, the face.
  const face = spent ? SAD_FACE : JESTER_FACE;
  p.art(11, 3, face, K);
  p.r(9, 2, 14, 2, k('3')).p(7, 0, k('T')).p(8, 1, k('3')).p(24, 0, k('T')).p(23, 1, k('3')).p(16, 0, k('T'));
  // The lever.
  p.r(27, 18, 2, 12, k('t')).r(27, 15, 3, 3, k(spent ? '2' : '4'));
  p.outline(k('k'));
  return p;
}

function wagon(): Pix {
  const p = new Pix(128, 112);
  const box = 64; // the box's top row (the stage deck)
  // The proscenium: two posts, a scalloped valance, curtains drawn back to the posts.
  p.r(4, 8, 6, box - 8, k('x')).r(118, 8, 6, box - 8, k('x'));
  p.r(4, 8, 1, box - 8, k('y')).r(123, 8, 1, box - 8, k('w'));
  p.r(2, 4, 124, 5, k('t')).r(2, 4, 124, 1, k('T'));
  for (let x = 4; x < 124; x++) {
    const s = 6 + Math.round(3 * Math.abs(Math.sin(((x - 4) / 24) * Math.PI)));
    p.r(x, 9, 1, s, k(((x - 4) / 12) & 1 ? '3' : '2'));
    p.p(x, 9 + s, k('t'));
  }
  // Curtains: heavy folds tied back near the posts.
  for (const [x0, dir] of [[10, 1], [117, -1]] as const) {
    for (let y = 17; y < box; y++) {
      const tie = y > 40 && y < 44;
      const w = tie ? 3 : Math.max(3, Math.round(12 - Math.abs(y - 42) * 0.35));
      for (let i = 0; i < w; i++) p.p(x0 + dir * i, y, k(tie ? 't' : i % 3 === 0 ? '1' : '2'));
    }
  }
  // Pennant swag under the valance.
  for (let x = 14; x < 114; x += 8) for (let j = 0; j < 4; j++) p.r(x + j, 18 + j, 4 - j, 1, k((x >> 3) & 1 ? 'P' : '3'));
  // The wagon box: dark planks, a trim rail, painted panels with a jester sigil, wheels.
  p.r(0, box, 128, 48, k('x'));
  for (let y = box + 3; y < box + 48; y += 4) p.r(0, y, 128, 1, k('w'));
  p.r(0, box, 128, 2, k('T')).r(0, box + 2, 128, 1, k('t'));
  for (const px of [8, 70]) {
    p.r(px, box + 8, 50, 26, k('1')).r(px, box + 8, 50, 1, k('t')).r(px, box + 33, 50, 1, k('t'));
    p.r(px, box + 8, 1, 26, k('t')).r(px + 49, box + 8, 1, 26, k('t'));
    // A diamond in each panel.
    for (let y = 0; y < 18; y++) {
      const half = Math.round(9 - Math.abs(y - 8.5));
      p.r(px + 25 - half, box + 12 + y, half * 2, 1, k(y < 9 ? '3' : '2'));
    }
    p.r(px + 24, box + 19, 2, 4, k('G'));
  }
  // Wheels peeking under the box.
  for (const cx of [22, 106]) {
    for (let y = 0; y < 12; y++)
      for (let x = -12; x <= 12; x++) {
        const d = Math.hypot(x, y - 2);
        if (d <= 12 && d > 9) p.p(cx + x, box + 36 + y, k('y'));
        else if (d <= 9 && (x === 0 || Math.abs(x) === Math.abs(y - 2))) p.p(cx + x, box + 36 + y, k('w'));
      }
    p.r(cx - 2, box + 36, 4, 4, k('t'));
  }
  p.outline(k('k'));
  return p;
}

function garland(): Pix {
  const p = new Pix(64, 16);
  const sag = (x: number): number => Math.round(1 + 6 * Math.sin((x / 63) * Math.PI));
  for (let x = 0; x < 64; x++) p.p(x, sag(x), k('w'));
  for (let i = 0; i < 7; i++) {
    const x = 4 + i * 9;
    const y = sag(x + 2) + 1;
    const col = ['3', 'P', 't'][i % 3]!;
    for (let j = 0; j < 5; j++) p.r(x + Math.floor(j / 2), y + j, 5 - 2 * Math.floor(j / 2), 1, k(col));
  }
  return p;
}

/** Edge decor: `top` sits on a ledge (bottom-aligned), `bottom` hangs under one (top-aligned), `side` on a wall. */
function decor(): Record<string, Pix[]> {
  const top: Pix[] = [];
  const glow: Pix[] = [];
  // Candle stubs.
  for (const xs of [[4, 9], [7]]) {
    const p = new Pix(16, 16);
    const g = new Pix(16, 16);
    xs.forEach((x, i) => {
      const h = 4 + i * 2;
      p.r(x, 16 - h, 2, h, k('P')).p(x, 15 - h, k('C')).p(x + 1, 14 - h, k('c'));
      g.p(x, 15 - h, k('C')).p(x + 1, 14 - h, k('c'));
    });
    top.push(p.outline(k('k')));
    glow.push(g);
  }
  // A coin stack, a leaning card, a bell.
  const coins = new Pix(16, 16);
  for (let i = 0; i < 3; i++) coins.r(5, 14 - i * 2, 6, 2, k(i & 1 ? 'T' : 't'));
  top.push(coins.outline(k('k')));
  const card = new Pix(16, 16);
  card.r(6, 7, 6, 9, k('P')).r(8, 10, 2, 3, k('3'));
  top.push(card.outline(k('k')));
  const bell = new Pix(16, 16);
  bell.r(6, 11, 5, 4, k('t')).r(7, 10, 3, 1, k('T')).p(8, 15, k('k'));
  top.push(bell.outline(k('k')));
  while (glow.length < top.length) glow.push(new Pix(16, 16));
  // Bunting under ledges: a string with two pennants; a tassel.
  const bottom: Pix[] = [];
  for (const cols of [['3', 'P'], ['P', 't'], ['t', '3']]) {
    const p = new Pix(16, 16);
    p.r(0, 1, 16, 1, k('w'));
    cols.forEach((c, i) => {
      for (let j = 0; j < 5; j++) p.r(2 + i * 8 + Math.floor(j / 2), 2 + j, 5 - 2 * Math.floor(j / 2), 1, k(c));
    });
    bottom.push(p);
  }
  const tassel = new Pix(16, 16);
  tassel.r(7, 0, 1, 5, k('w')).r(6, 5, 3, 2, k('t')).r(6, 7, 3, 4, k('3'));
  bottom.push(tassel.outline(k('k')));
  const side = [new Pix(16, 16).r(2, 2, 1, 4, k('w')).r(1, 6, 3, 2, k('t')).r(1, 8, 3, 4, k('3')).outline(k('k'))];
  return { top, topGlow: glow, bottom, side };
}

const rows = (list: Pix[]): string[][] => list.map((p) => p.rows());

export function stallSheet(v: Variant): GridSheet {
  return { id: `bazaar-stall-${v}`, palette: palette(v), frameW: 32, frameH: 32, clips: { pedestal: [pedestal().rows()], altar: [altar().rows()] } };
}
export function cabinetSheet(v: Variant): GridSheet {
  return { id: `bazaar-cabinet-${v}`, palette: palette(v), frameW: 32, frameH: 48, clips: { idle: [cabinet(0, false).rows(), cabinet(1, false).rows()], spent: [cabinet(0, true).rows()] } };
}
export function wagonSheet(v: Variant): GridSheet {
  return { id: `bazaar-wagon-${v}`, palette: palette(v), frameW: 128, frameH: 112, clips: { idle: [wagon().rows()] } };
}
export function garlandSheet(v: Variant): GridSheet {
  return { id: `bazaar-garland-${v}`, palette: palette(v), frameW: 64, frameH: 16, clips: { idle: [garland().rows()] } };
}
export function decorSheet(v: Variant): GridSheet {
  const d = decor();
  return { id: `bazaar-decor-${v}`, palette: palette(v), frameW: 16, frameH: 16, clips: Object.fromEntries(Object.entries(d).map(([n, l]) => [n, rows(l)])) };
}

/** The paper lantern (shared): hanging from a string, or standing on a short post; glow = the lit paper. */
export function lanternSheet(): GridSheet {
  const paint = (stand: boolean, flick: number, glowOnly: boolean): Pix => {
    const p = new Pix(16, 24);
    const top = stand ? 4 : 6;
    if (!glowOnly) {
      if (stand) p.r(7, 18, 2, 6, k('x')).r(5, 23, 6, 1, k('w'));
      else p.r(7, 0, 1, 6, k('w'));
      p.r(5, top, 6, 1, k('t'));
      p.r(5, top + 11, 6, 1, k('t'));
      if (!stand) p.r(7, top + 12, 1, 3, k('3')).r(6, top + 15, 3, 2, k('3'));
    }
    for (let y = 1; y <= 10; y++) {
      const half = y < 3 || y > 8 ? 3 : 4;
      for (let x = 8 - half; x < 8 + half; x++) {
        const rib = x === 8 - half || x === 7 + half || y % 3 === 0;
        p.p(x, top + y, k(rib ? (glowOnly ? 'c' : '3') : (x + y + flick) % 5 === 0 ? 'C' : 'c'));
      }
    }
    return glowOnly ? p : p.outline(k('k'));
  };
  const clip = (stand: boolean, g: boolean): string[][] => [paint(stand, 0, g).rows(), paint(stand, 2, g).rows()];
  return {
    id: 'bazaar-lantern', palette: palette('red'), frameW: 16, frameH: 24,
    clips: { lanternHang: clip(false, false), lanternHangGlow: clip(false, true), lanternStand: clip(true, false), lanternStandGlow: clip(true, true) },
  };
}
