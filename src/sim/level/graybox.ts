/**
 * The graybox level generator (ARCHITECTURE §4.3): the fallback for any card without a level, so every card
 * plays from day one. Number cards, Aces, Jokers and RULES get a solid mass carved into a switchback of
 * corridors (each drops into the next at alternating ends) with N seals at the pip spots; courts, the Void and
 * the God get an open arena with a drop-in ledge and two tiers of one-ways. All `test: true`.
 * P2-T08: number cards carry their rank's objective setup (DESIGN_BIBLE §6.1): 4 one seal locks its corridor for
 * 2 waves; 6 three seals ride on Pip-Bearers; 7 the suit's threat (the sim's default); 9 every seal is a nest;
 * 10 three seal-locked arenas, the last ending on the suit's Elite. Every number graybox also has an urn and a
 * breakable `%` shortcut through its first slab. Pure.
 */
import { ENEMY_ROSTER } from '../../content/roster.ts';
import type { ArenaDef, CardInfo, EnemyRole, LegendEntry, LevelDef, SpawnSpec } from '../../schema/index.ts';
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

function switchback(card: CardInfo, iw: number, ih: number, sealSpots: readonly (readonly [number, number])[]): string[][] {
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
  return g;
}

/** The suit's enemy id for a role (the roster; the clubs one for suitless cards). */
const idFor = (card: CardInfo, role: EnemyRole): string =>
  ENEMY_ROSTER.find((r) => r.suit === (card.suit ?? 'C') && r.role === role)?.id ?? ENEMY_ROSTER.find((r) => r.role === role)!.id;

interface Setup {
  legend: Record<string, LegendEntry>;
  arenas: ArenaDef[];
}

/** The rank's objective setup on a switchback grid (DESIGN_BIBLE §6.1); mutates `g`. */
function setup(card: CardInfo, g: string[][], iw: number, ih: number): Setup {
  const cs = corridors(ih);
  const rank = card.kind === 'number' ? (card.rank as number) : 0;
  const legend: Record<string, LegendEntry> = {};
  const arenas: ArenaDef[] = [];
  const seals: [number, number][] = [];
  g.forEach((row, y) => row.forEach((ch, x) => ch === 'P' && seals.push([x, y])));
  const corridorOf = (y: number): number => cs.findIndex((c) => y >= c.top && y < c.top + c.h);
  // Grounded carriers (bearers, nests) sit on their corridor's floor.
  const toFloor = (x: number, y: number, ch: string): void => {
    g[y]![x] = '.';
    let fy = y;
    while (fy + 1 < ih && g[fy + 1]![x] === '.') fy++;
    g[fy]![x] = ch;
  };
  if (rank === 6) {
    legend['b'] = { id: idFor(card, 'crawler'), props: { bearer: true } };
    seals.filter((_, i) => i % 2 === 1).forEach(([x, y]) => toFloor(x, y, 'b'));
  }
  if (rank === 9) {
    legend['n'] = 'nest';
    for (const [x, y] of seals) toFloor(x, y, 'n');
  }
  // An arena over corridor k, locked by its seal nearest the inlet; gates in the holes above and below.
  const arenaOn = (k: number, id: string, waves: SpawnSpec[][]): void => {
    const c = cs[k]!;
    const inletX = k === 0 ? 0 : (k - 1) % 2 === 0 ? iw - HOLE : 0;
    const mine = seals.filter(([, y]) => corridorOf(y) === k).sort((a, b) => Math.abs(a[0] - inletX) - Math.abs(b[0] - inletX));
    const seal = mine[0];
    if (!seal) return;
    if (k > 0) for (let x = inletX; x < inletX + HOLE; x++) g[c.top - 1]![x] = '!';
    if (k < cs.length - 1) for (let x = k % 2 === 0 ? iw - HOLE : 0, x1 = x + HOLE; x < x1; x++) g[c.top + c.h]![x] = '!';
    arenas.push({ id, rect: { x: 0, y: c.top, w: iw, h: c.h }, trigger: 'seal', sealAt: { x: seal[0], y: seal[1] }, waves });
  };
  // Spawn cells on corridor k's floor, spread across it, clear of the nooks, holes and seals.
  const floorSpots = (k: number, n: number): [number, number][] => {
    const c = cs[k]!;
    const y = c.top + c.h - 1;
    const out: [number, number][] = [];
    for (const f of [0.45, 0.65, 0.3, 0.8, 0.55]) {
      if (out.length >= n) break;
      const x = Math.min(iw - NOOK_W - 1, Math.max(NOOK_W, Math.round(iw * f)));
      if (g[y]![x] === '.' && !out.some(([ox]) => Math.abs(ox - x) < 2)) out.push([x, y]);
    }
    return out;
  };
  const wave = (k: number, roles: EnemyRole[]): SpawnSpec[] =>
    floorSpots(k, roles.length).map(([x, y], i) => ({ enemy: idFor(card, roles[i]!), x, y, delay: i * 30 }));
  const withSeal = cs.map((_, k) => k).filter((k) => seals.some(([, y]) => corridorOf(y) === k));
  if (rank === 4) {
    // Prefer a corridor past the drop-in.
    const k = withSeal.find((i) => i > 0) ?? withSeal[0];
    if (k !== undefined) arenaOn(k, 'ambush', [wave(k, ['crawler', 'crawler']), wave(k, ['ranged'])]);
  }
  if (rank === 10) {
    const picks: number[] = [];
    for (const k of withSeal) if (k > 0 && (picks.length === 0 || k >= picks[picks.length - 1]! + 2)) picks.push(k);
    picks.slice(0, 3).forEach((k, i, all) =>
      arenaOn(k, `crucible-${i + 1}`, i === all.length - 1
        ? [wave(k, ['crawler', 'ranged']), wave(k, ['elite'])]
        : [wave(k, ['crawler', 'flitter']), wave(k, [i === 0 ? 'ranged' : 'warden'])]),
    );
  }
  if (rank > 0 && cs.length > 1) {
    // An urn on the first corridor's floor, and a breakable shortcut through the first slab (a secret).
    legend['u'] = 'urn';
    const c0 = cs[0]!;
    const ux = Math.min(iw - HOLE - 2, NOOK_W + 2);
    if (g[c0.top + c0.h - 1]![ux] === '.') g[c0.top + c0.h - 1]![ux] = 'u';
    const wx = Math.floor(iw / 2);
    for (let y = c0.top + c0.h; y < c0.top + c0.h + SLAB; y++) for (let x = wx; x < wx + 2; x++) if (g[y]![x] === '#') g[y]![x] = '%';
  }
  return { legend, arenas };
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
  let made: Setup = { legend: {}, arenas: [] };
  if (card.kind === 'face' || card.kind === 'void' || card.kind === 'god') grid = arena(iw, ih);
  else {
    const spots = card.kind === 'number' ? pipSpots(card.rank as number, iw, ih) : card.kind === 'rules' ? pipSpots(2, iw, ih) : [];
    const g = switchback(card, iw, ih, spots);
    made = setup(card, g, iw, ih);
    grid = g.map((r) => r.join(''));
  }
  return {
    id: card.id,
    name: `Graybox ${card.id}`,
    grid,
    legend: made.legend,
    ...(made.arenas.length ? { arenas: made.arenas } : {}),
    test: true,
    ...(card.suit ? {} : { biome: card.kind === 'void' || card.kind === 'god' ? 'void' : 'graybox' }),
    notes: 'Generated fallback (ARCHITECTURE §4.3).',
  };
}
