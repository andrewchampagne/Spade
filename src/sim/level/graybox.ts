/**
 * The graybox level generator (ARCHITECTURE §4.3): the fallback for any card without a level, so every card
 * plays from day one. Number cards, Aces, Jokers and RULES get a solid mass carved into a switchback of
 * corridors (each drops into the next at alternating ends) with N seals at the pip spots; courts, the Void and
 * the God get an open arena with a drop-in ledge and two tiers of one-ways. All `test: true`. Pure.
 */
import type { CardInfo, LevelDef } from '../../schema/index.ts';
import { NOOK_H, NOOK_W } from './build.ts';
import { pipSpots } from './pips.ts';
import { interiorTiles, levelTiles } from './size.ts';

const AIR = 4;
const SLAB = 2;
const HOLE = 2;

/** Corridor (top row, height) list for a switchback filling `ih` rows; the first holds the drop-in nook, the last the exit. */
export function corridors(ih: number): { top: number; h: number }[] {
  const n = Math.max(1, Math.floor((ih + SLAB) / (AIR + SLAB)));
  const heights = new Array<number>(n).fill(AIR);
  let left = ih - (n * (AIR + SLAB) - SLAB);
  for (let i = 0; left > 0; i = (i + 1) % n, left--) heights[i]!++;
  const out: { top: number; h: number }[] = [];
  let y = 0;
  for (const h of heights) {
    out.push({ top: y, h });
    y += h + SLAB;
  }
  return out;
}

function switchback(card: CardInfo, iw: number, ih: number, sealSpots: readonly (readonly [number, number])[]): string[] {
  const g: string[][] = Array.from({ length: ih }, () => new Array<string>(iw).fill('#'));
  const cs = corridors(ih);
  cs.forEach((c, k) => {
    for (let y = c.top; y < c.top + c.h; y++) for (let x = 0; x < iw; x++) g[y]![x] = '.';
    if (k === cs.length - 1) return;
    // The slab under corridor k opens at its right end when k is even, its left end when odd.
    const x0 = k % 2 === 0 ? iw - HOLE : 0;
    for (let y = c.top + c.h; y < c.top + c.h + SLAB; y++) for (let x = x0; x < x0 + HOLE; x++) g[y]![x] = '.';
  });
  const inNook = (x: number, y: number): boolean => (x < NOOK_W && y < NOOK_H) || (x >= iw - NOOK_W && y >= ih - NOOK_H);
  const airRows = cs.flatMap((c) => Array.from({ length: c.h }, (_, i) => c.top + i));
  for (const [sx, sy] of sealSpots) {
    const row = airRows.reduce((a, b) => (Math.abs(b + 0.5 - sy) < Math.abs(a + 0.5 - sy) ? b : a));
    const col = Math.min(iw - 1, Math.max(0, Math.floor(sx)));
    // Nearest free air cell to (col, row), outside the nooks.
    let placed = false;
    for (let d = 0; d < iw && !placed; d++)
      for (const x of d === 0 ? [col] : [col - d, col + d]) {
        if (x < 0 || x >= iw || inNook(x, row) || g[row]![x] !== '.') continue;
        g[row]![x] = 'P';
        placed = true;
        break;
      }
    if (!placed) throw new Error(`graybox ${card.id}: no cell for a seal near (${sx}, ${sy})`);
  }
  return g.map((r) => r.join(''));
}

function arena(iw: number, ih: number): string[] {
  const g: string[][] = Array.from({ length: ih }, () => new Array<string>(iw).fill('.'));
  // A drop-in ledge under the top-left nook.
  for (let y = NOOK_H; y < NOOK_H + SLAB; y++) for (let x = 0; x < 8; x++) g[y]![x] = '#';
  // Two tiers of one-ways, each 4 tiles above the last (the full jump is ≈ 4.2).
  const tiers = [ih - 4, ih - 8];
  tiers.forEach((y, t) => {
    for (let x0 = 10 + t * 5; x0 + 6 < iw - NOOK_W - 2; x0 += 14) for (let x = x0; x < x0 + 6; x++) g[y]![x] = '=';
  });
  return g.map((r) => r.join(''));
}

/** A graybox `LevelDef` for any card. */
export function makeGraybox(card: CardInfo): LevelDef {
  const size = levelTiles(card.kind, typeof card.rank === 'number' ? card.rank : null);
  const { w: iw, h: ih } = interiorTiles(size);
  let grid: string[];
  if (card.kind === 'face' || card.kind === 'void' || card.kind === 'god') grid = arena(iw, ih);
  else {
    const spots = card.kind === 'number' ? pipSpots(card.rank as number, iw, ih) : card.kind === 'rules' ? pipSpots(2, iw, ih) : [];
    grid = switchback(card, iw, ih, spots);
  }
  return {
    id: card.id,
    name: `Graybox ${card.id}`,
    grid,
    legend: {},
    test: true,
    ...(card.suit ? {} : { biome: card.kind === 'void' || card.kind === 'god' ? 'void' : 'graybox' }),
    notes: 'Generated fallback (ARCHITECTURE §4.3).',
  };
}
