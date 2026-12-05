/**
 * The graybox level generator (ARCHITECTURE §4.3): the fallback for any card without a level, so every card
 * plays from day one. All `test: true`. Two layouts (P2-T16.3):
 * - Free (number cards, Aces, courts): a solid mass carved into a switchback of corridors (each drops into the next at
 *   alternating ends) sized at the low end of the card's size bucket, 'S' top-left, the 'E' index gate at the far end
 *   of the last corridor, N seals spread along the route (the spread rule; none in the exit corridor) and a few `mob`
 *   slots; courts get an open arena with a drop-in ledge and two tiers of one-ways.
 * - Card (Jokers, RULES, the Void, the God): unchanged: the card-sized switchback (RULES: 2 seals at the old pip
 *   spots) or the open arena.
 * P2-T08: number cards carry their rank's objective setup (DESIGN_BIBLE §6.1): 4 one seal locks its corridor for
 * 2 rolled waves; 6 three seals ride on Pip-Bearers; 7 the suit's threat (the sim's default); 9 every seal is a nest;
 * 10 three seal-locked arenas, the last ending on the suit's Elite. Every number graybox also has an urn and a
 * breakable `%` shortcut through its first slab. Pure.
 */
import type { ArenaDef, CardInfo, EnemyRole, LegendEntry, LevelDef, SpawnSpec } from '../../schema/index.ts';
import { NOOK_H, NOOK_W } from './build.ts';
import { SEAL_SPREAD, sealSpreadErrors } from './pips.ts';
import { MOB } from './roll.ts';
import { interiorTiles, layoutFor, levelTiles } from './size.ts';

const AIR = 4;
const SLAB = 2;
const HOLE = 2;

/** Free switchbacks by rank: [grid width, corridors] (each corridor 4 tall): the low end of each size bucket. */
const FREE_SWITCHBACK: Readonly<Record<number, readonly [number, number]>> = {
  2: [24, 3], 3: [30, 3], 4: [26, 4], 5: [36, 5], 6: [32, 6], 7: [36, 6], 8: [40, 7], 9: [44, 7], 10: [46, 7],
};
/** The Ace sanctum's free switchback and the court's free arena (grid tiles). */
const ACE_SWITCHBACK: readonly [number, number] = [24, 3];
const COURT_ARENA = { w: 46, h: 22 } as const;
/** Card-layout RULES: its 2 seals near the old printed pip spots of a 2 (normalised over the interior). */
const RULES_SPOTS: readonly (readonly [number, number])[] = [[0.5, 0.15], [0.5, 0.85]];

/** Corridor (top row, height) list for a switchback filling `ih` rows; the first holds the drop-in, the last the exit. */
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

/** The slab under corridor k opens at its right end when k is even, its left end when odd. */
const holeX = (k: number, iw: number): number => (k % 2 === 0 ? iw - HOLE : 0);

/** A solid mass carved into the switchback. */
function carve(iw: number, ih: number): string[][] {
  const g: string[][] = Array.from({ length: ih }, () => new Array<string>(iw).fill('#'));
  const cs = corridors(ih);
  cs.forEach((c, k) => {
    for (let y = c.top; y < c.top + c.h; y++) for (let x = 0; x < iw; x++) g[y]![x] = '.';
    if (k === cs.length - 1) return;
    const x0 = holeX(k, iw);
    for (let y = c.top + c.h; y < c.top + c.h + SLAB; y++) for (let x = x0; x < x0 + HOLE; x++) g[y]![x] = '.';
  });
  return g;
}

/** Card layout: a seal at the nearest free air cell to each spot (outside the nooks). */
function sealsNearSpots(card: CardInfo, g: string[][], iw: number, ih: number, spots: readonly (readonly [number, number])[]): void {
  const cs = corridors(ih);
  const inNook = (x: number, y: number): boolean => (x < NOOK_W && y < NOOK_H) || (x >= iw - NOOK_W && y >= ih - NOOK_H);
  const airRows = cs.flatMap((c) => Array.from({ length: c.h }, (_, i) => c.top + i));
  for (const [sx, sy] of spots) {
    const row = airRows.reduce((a, b) => (Math.abs(b + 0.5 - sy) < Math.abs(a + 0.5 - sy) ? b : a));
    const col = Math.min(iw - 1, Math.max(0, Math.floor(sx)));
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
}

/**
 * Free layout: 'S' top-left, 'E' at the far end of the last corridor (away from its inlet), and `n` seals spread
 * evenly along the route's floors (corridors before the last), each ≥ 5 tiles from the others and ≥ 6 from 'S'.
 */
function placeFree(card: CardInfo, g: string[][], iw: number, ih: number, n: number): void {
  const cs = corridors(ih);
  const start: [number, number] = [1, 0];
  g[0]![1] = 'S';
  const last = cs.length - 1;
  const inletRight = cs.length > 1 && holeX(last - 1, iw) > 0;
  g[ih - 1]![inletRight ? 1 : iw - 2] = 'E';
  if (n === 0) return;
  // The route's floor cells in walking order (corridor 0 left → right, 1 right → left, …), not over a hole.
  const path: [number, number][] = [];
  for (let k = 0; k < Math.max(1, last); k++) {
    const c = cs[k]!;
    const y = c.top + c.h - 1;
    const hx = k < last ? holeX(k, iw) : -99;
    for (let i = 0; i < iw; i++) {
      const x = k % 2 === 0 ? i : iw - 1 - i;
      if (x >= hx && x < hx + HOLE) continue;
      if (g[y]![x] === '.' && Math.hypot(x - start[0], y - start[1]) >= SEAL_SPREAD.fromStart) path.push([x, y]);
    }
  }
  const placed: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    let j = Math.floor(((i + 0.5) * path.length) / n);
    while (j < path.length && sealSpreadErrors([...placed, path[j]!], start).length) j++;
    if (j >= path.length) throw new Error(`graybox ${card.id}: no spread cell for seal ${i + 1}`);
    placed.push(path[j]!);
  }
  for (const [x, y] of placed) g[y]![x] = 'P';
}

/** The suit's roster role, as a rolled slot (a suitless card keeps the role placeholder). */
const mob = (role: string, extra: Record<string, number | string | boolean> = {}): LegendEntry => ({ id: MOB, props: { role, ...extra } });

interface Setup {
  legend: Record<string, LegendEntry>;
  arenas: ArenaDef[];
}

/** The rank's objective setup on a switchback grid (DESIGN_BIBLE §6.1); mutates `g`. */
function setup(card: CardInfo, g: string[][], iw: number, ih: number, free: boolean): Setup {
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
    legend['b'] = mob('crawler', { bearer: true });
    seals.filter((_, i) => i % 2 === 1).forEach(([x, y]) => toFloor(x, y, 'b'));
  }
  if (rank === 9) {
    legend['n'] = 'nest';
    for (const [x, y] of seals) toFloor(x, y, 'n');
  }
  // An arena over corridor k, locked by its seal nearest the inlet; gates in the holes above and below.
  const arenaOn = (k: number, id: string, waves: SpawnSpec[][]): void => {
    const c = cs[k]!;
    const inletX = k === 0 ? 0 : holeX(k - 1, iw);
    const mine = seals.filter(([, y]) => corridorOf(y) === k).sort((a, b) => Math.abs(a[0] - inletX) - Math.abs(b[0] - inletX));
    const seal = mine[0];
    if (!seal) return;
    if (k > 0) for (let x = inletX; x < inletX + HOLE; x++) g[c.top - 1]![x] = '!';
    if (k < cs.length - 1) for (let x = holeX(k, iw), x1 = x + HOLE; x < x1; x++) g[c.top + c.h]![x] = '!';
    arenas.push({ id, rect: { x: 0, y: c.top, w: iw, h: c.h }, trigger: 'seal', sealAt: { x: seal[0], y: seal[1] }, waves });
  };
  // Floor cells on corridor k, spread across it, clear of the nooks, holes, seals and each other.
  const floorSpots = (k: number, n: number, prefs = [0.45, 0.65, 0.3, 0.8, 0.55]): [number, number][] => {
    const c = cs[k]!;
    const y = c.top + c.h - 1;
    const out: [number, number][] = [];
    for (const f of prefs) {
      if (out.length >= n) break;
      const x = Math.min(iw - NOOK_W - 1, Math.max(NOOK_W, Math.round(iw * f)));
      if (g[y]![x] === '.' && !out.some(([ox]) => Math.abs(ox - x) < 2)) out.push([x, y]);
    }
    return out;
  };
  // Free layouts roll their waves ('mob' slots of the role); card layouts name the suit's enemy (none have waves).
  const wave = (k: number, roles: EnemyRole[]): SpawnSpec[] =>
    floorSpots(k, roles.length).map(([x, y], i) => ({ enemy: MOB, role: roles[i]!, x, y, delay: i * 30 }));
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
  if (free && rank > 0) {
    // A few rolled mob slots in the middle corridors (never the exit corridor or an arena), the second optional.
    const locked = new Set(arenas.map((a) => cs.findIndex((c) => c.top === a.rect.y)));
    const middle = cs.map((_, k) => k).filter((k) => k > 0 && k < cs.length - 1 && !locked.has(k));
    legend['m'] = mob(rank >= 3 ? 'crawler|flitter' : 'crawler');
    legend['o'] = mob('crawler', { chance: 0.5 });
    middle.slice(0, 2).forEach((k, i) => {
      const [spot] = floorSpots(k, 1, [0.6, 0.4, 0.7, 0.5]);
      if (spot) g[spot[1]]![spot[0]] = i === 0 ? 'm' : 'o';
    });
  }
  return { legend, arenas };
}

/** An open arena: a drop-in ledge under the top-left corner, two tiers of one-ways (courts, the Void, the God). */
function arena(iw: number, ih: number): string[][] {
  const g: string[][] = Array.from({ length: ih }, () => new Array<string>(iw).fill('.'));
  for (let y = NOOK_H; y < NOOK_H + SLAB; y++) for (let x = 0; x < 8; x++) g[y]![x] = '#';
  // Two tiers of one-ways, each 4 tiles above the last (the full jump is ≈ 4.2).
  const tiers = [ih - 4, ih - 8];
  tiers.forEach((y, t) => {
    for (let x0 = 10 + t * 5; x0 + 6 < iw - NOOK_W - 2; x0 += 14) for (let x = x0; x < x0 + 6; x++) g[y]![x] = '=';
  });
  return g;
}

/** A graybox `LevelDef` for any card. */
export function makeGraybox(card: CardInfo): LevelDef {
  const free = layoutFor(card.kind) === 'free';
  const boss = card.kind === 'face' || card.kind === 'void' || card.kind === 'god';
  let iw: number;
  let ih: number;
  if (!free) ({ w: iw, h: ih } = interiorTiles(levelTiles(card.kind, null)));
  else if (boss) ({ w: iw, h: ih } = COURT_ARENA);
  else {
    const [w, n] = card.kind === 'number' ? FREE_SWITCHBACK[card.rank as number]! : ACE_SWITCHBACK;
    iw = w;
    ih = n * (AIR + SLAB) - SLAB;
  }
  let g: string[][];
  let made: Setup = { legend: {}, arenas: [] };
  if (boss) {
    g = arena(iw, ih);
    if (free) {
      g[0]![1] = 'S';
      g[ih - 1]![iw - 2] = 'E';
    }
  } else {
    g = carve(iw, ih);
    if (free) placeFree(card, g, iw, ih, card.kind === 'number' ? (card.rank as number) : 0);
    else if (card.kind === 'rules') sealsNearSpots(card, g, iw, ih, RULES_SPOTS.map(([x, y]) => [x * iw, y * ih]));
    made = setup(card, g, iw, ih, free);
  }
  return {
    id: card.id,
    name: `Graybox ${card.id}`,
    grid: g.map((r) => r.join('')),
    legend: made.legend,
    ...(made.arenas.length ? { arenas: made.arenas } : {}),
    test: true,
    ...(card.suit ? {} : { biome: card.kind === 'void' || card.kind === 'god' ? 'void' : 'graybox' }),
    notes: 'Generated fallback (ARCHITECTURE §4.3).',
  };
}
