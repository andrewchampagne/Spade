/**
 * The level builder (ARCHITECTURE §5.3), ported from the demo's `build.ts` to the v2 format. Two layouts (P2-T16.3):
 * - `card` (Joker, Void, God, RULES): the card's fixed size, the 2-tile gilt frame (rounded corners are visual only)
 *   and the two corner nooks (top-left drop-in, bottom-right exit) stamped clear. 'S'/'E' are errors.
 * - `free` (number, court, Ace): the grid's own rectangle in a 2-tile dark bound (`T.Frame` too); 'S' is the start
 *   (Nil drops in above the first floor at or below it), 'E' the bottom-centre of the 3×4 index-gate doorway, which
 *   must already be air over a floor (nothing is carved).
 * Then glyphs → `TileMap`, entities from the legend, `entities` and arena waves with `mob` slots rolled (roll.ts), and
 * the view data (47-blob masks, backwall, edge-decor slots). Coordinates in a `BuiltLevel` are FULL-grid tiles
 * (frame or bound included), y down; `FRAME` converts. Pure.
 */
import type { Rng } from '../../core/rng.ts';
import type { ArenaDef, CardInfo, EntityProps, LegendEntry, LevelDef, LevelLayout, Orientation, SpawnSpec, TileRect } from '../../schema/index.ts';
import { T, TileMap } from '../platformer/tilemap.ts';
import { FEEL } from '../tuning.ts';
import { blobIndex, neighbourMask } from './blob.ts';
import { defaultSpawnRng, MOB, mobChance, mobRoles, rollChance, rollEnemy } from './roll.ts';
import { FRAME_TILES, interiorTiles, layoutFor, levelTiles } from './size.ts';

export const FRAME = FRAME_TILES;
/** Corner nooks (card layout) and the index-gate doorway (free layout): 3 wide × 4 tall cells. */
export const NOOK_W = 3;
export const NOOK_H = 4;
/** Nil appears this many tiles above the spawn floor (in card dust), clamped under the ceiling. */
export const DROP_IN_TILES = 3;

/** Terrain glyphs → tiles (ARCHITECTURE §5.2). '.' and ':' are both air; ':' has no backwall. */
export const GLYPH_TILE: Readonly<Record<string, T>> = {
  '.': T.Empty, ':': T.Empty, '#': T.Solid, '=': T.OneWay, '^': T.Spike, '-': T.Crumble, '%': T.Breakable,
  '~': T.Liquid, '|': T.Vine, '*': T.Bounce, '&': T.Updraft, '+': T.Bridge, '!': T.Gate, H: T.Ladder,
};

export interface BuiltEntity {
  readonly id: string;
  /** Full-grid cell (the air cell it occupies). */
  readonly x: number;
  readonly y: number;
  readonly props: EntityProps;
  /** Where it came from: a grid glyph, `entities`, or an arena wave (not placed until the wave). */
  readonly from: 'legend' | 'entity' | 'wave';
  /** For wave spawns: the arena and wave index. */
  readonly arena?: string;
  readonly wave?: number;
}

export interface BuiltSeal {
  readonly kind: 'seal' | 'nest' | 'bearer';
  readonly x: number;
  readonly y: number;
  /** Index into `entities`. */
  readonly entity: number;
}

export interface BuiltArena {
  readonly id: string;
  /** Full-grid rect. */
  readonly rect: TileRect;
  readonly trigger: ArenaDef['trigger'];
  readonly sealAt?: { readonly x: number; readonly y: number };
  readonly waves: readonly (readonly SpawnSpec[])[];
}

export interface DecorSlot {
  readonly x: number;
  readonly y: number;
  readonly side: 'top' | 'bottom' | 'left' | 'right';
}

export interface BuiltLevel {
  readonly def: LevelDef;
  readonly card: CardInfo;
  /** 'free' (dark bound, S/E) or 'card' (gilt frame, nooks). */
  readonly layout: LevelLayout;
  /** Full size (frame or bound included) and interior (grid) size, in tiles. */
  readonly w: number;
  readonly h: number;
  readonly iw: number;
  readonly ih: number;
  readonly orientation: Orientation;
  readonly map: TileMap;
  /** Biome id: `def.biome`, else the card's suit, else 'graybox'. */
  readonly biome: string;
  /** Spawn floor: x = Nil's centre, y = the feet (full-grid tiles). */
  readonly spawn: { readonly x: number; readonly y: number };
  /** Where Nil appears (feet), up to 3 tiles above the spawn, under the ceiling. */
  readonly dropIn: { readonly x: number; readonly y: number };
  /** The start (full-grid 3×4): the top-left nook (card), or centred on 'S' (free); for the camera and drop-in only. */
  readonly start: TileRect;
  /** The exit trigger (full-grid 3×4): the bottom-right nook (card), or the index-gate doorway over 'E' (free). */
  readonly exit: TileRect;
  readonly entities: readonly BuiltEntity[];
  readonly seals: readonly BuiltSeal[];
  readonly arenas: readonly BuiltArena[];
  /** '!' cells. */
  readonly gates: readonly (readonly [number, number])[];
  /** '+' cells grouped 4-connected, each lit by its nearest glowbloom (index into `entities`, −1 if none). */
  readonly bridgeGroups: readonly { readonly glowbloom: number; readonly cells: readonly (readonly [number, number])[] }[];
  /** 47-blob frame index per cell for terrain (Solid, Breakable), 255 elsewhere. */
  readonly blob: Uint8Array;
  /** 1 where a backwall is drawn (every air cell except ':' and the frame). */
  readonly backwall: Uint8Array;
  readonly decor: readonly DecorSlot[];
  /** Grid-level problems found while building (the validator reports them as errors). */
  readonly errors: readonly string[];
}

/** Is the entity a seal carrier? `seal` and `nest` entities, and any enemy placed with `bearer: true`. */
function sealKind(id: string, props: EntityProps): BuiltSeal['kind'] | null {
  if (id === 'seal') return 'seal';
  if (id === 'nest') return 'nest';
  return props['bearer'] === true ? 'bearer' : null;
}

function groups(cells: readonly (readonly [number, number])[]): [number, number][][] {
  const key = (x: number, y: number): string => `${x},${y}`;
  const set = new Set(cells.map(([x, y]) => key(x, y)));
  const seen = new Set<string>();
  const out: [number, number][][] = [];
  for (const [x, y] of cells) {
    if (seen.has(key(x, y))) continue;
    const g: [number, number][] = [];
    const stack: [number, number][] = [[x, y]];
    seen.add(key(x, y));
    while (stack.length) {
      const [cx, cy] = stack.pop()!;
      g.push([cx, cy]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const k = key(cx + dx, cy + dy);
        if (set.has(k) && !seen.has(k)) {
          seen.add(k);
          stack.push([cx + dx, cy + dy]);
        }
      }
    }
    out.push(g);
  }
  return out;
}

export interface BuildOptions {
  /** Crumble timing from the biome (`BiomeDef.crumble`). */
  readonly crumble?: { readonly delay: number; readonly gone: number };
  /** The spawn roll's stream (`spawnRng(runSeed, cardId)` in a run). Default: `defaultSpawnRng(card.id)`. */
  readonly rng?: Rng;
}

/** A doorway cell is open: not solid right now and no hazard. */
const doorwayAir = (map: TileMap, x: number, y: number): boolean => map.inBounds(x, y) && !map.solid(x, y) && !map.isHazard(x, y);

export function buildLevel(def: LevelDef, card: CardInfo, opts: BuildOptions = {}): BuiltLevel {
  const layout = def.layout ?? layoutFor(card.kind);
  const free = layout === 'free';
  const cardSize = levelTiles(card.kind, typeof card.rank === 'number' ? card.rank : null);
  const errors: string[] = [];
  // 1. Size: the card's interior (card layout), or the grid's own rectangle (free layout).
  let iw: number;
  let ih: number;
  if (free) {
    ih = Math.max(1, def.grid.length);
    iw = Math.max(1, [...(def.grid[0] ?? '')].length);
    if (!def.grid.length) errors.push('grid has 0 rows');
    def.grid.forEach((row, r) => {
      if ([...row].length !== iw) errors.push(`row ${r} has ${[...row].length} columns; row 0 has ${iw} (a free grid is a rectangle: pad with '#')`);
    });
  } else {
    ({ w: iw, h: ih } = interiorTiles(cardSize));
    if (def.grid.length !== ih) errors.push(`grid has ${def.grid.length} rows; ${card.id} needs ${ih} (interior ${iw}×${ih})`);
    def.grid.forEach((row, r) => {
      if ([...row].length !== iw) errors.push(`row ${r} has ${[...row].length} columns; needs ${iw}`);
    });
  }
  const W = iw + 2 * FRAME;
  const H = ih + 2 * FRAME;
  const map = new TileMap(W, H);
  if (opts.crumble) {
    map.crumbleDelay = opts.crumble.delay;
    map.crumbleGone = opts.crumble.gone;
  }
  const backwall = new Uint8Array(W * H);
  const rng = opts.rng ?? defaultSpawnRng(card.id);

  // 2. The frame (card) or the bound (free): impassable, unbreakable.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < FRAME || y < FRAME || x >= W - FRAME || y >= H - FRAME) map.set(x, y, T.Frame);

  // 4–5. Glyphs → tiles; legend letters → entities on air ('mob' slots rolled); 'S' and 'E' (free layout).
  const entities: BuiltEntity[] = [];
  const gates: [number, number][] = [];
  const bridgeCells: [number, number][] = [];
  const starts: [number, number][] = [];
  const exits: [number, number][] = [];
  /** A `mob` slot rolled into an entity, or null when its chance skipped it (P2-T16.3). */
  const rollSlot = (props: EntityProps, where: string): { id: string; props: EntityProps } | null => {
    let chance = mobChance(props['chance']);
    if (props['bearer'] === true && chance < 1) {
      errors.push(`mob at ${where}: a bearer must have chance 1 (the seal count is fixed)`);
      chance = 1;
    }
    const roles = mobRoles(props['role']);
    if (!roles.length) errors.push(`mob at ${where} has no role`);
    if (!rollChance(rng, chance)) return null;
    const { id, role } = rollEnemy(rng, roles, card.suit);
    const rest: Record<string, number | string | boolean> = {};
    for (const [k, v] of Object.entries(props)) if (k !== 'chance' && k !== 'role') rest[k] = v;
    return { id, props: { ...rest, role, rolled: true, facing: rest['facing'] ?? rng.sign() } };
  };
  const place = (entry: LegendEntry, x: number, y: number, from: 'legend' | 'entity'): void => {
    const id = typeof entry === 'string' ? entry : entry.id;
    const props = typeof entry === 'string' ? {} : (entry.props ?? {});
    if (id !== MOB) {
      entities.push({ id, x, y, props, from });
      return;
    }
    const r = rollSlot(props, `(${x - FRAME},${y - FRAME})`);
    if (r) entities.push({ id: r.id, x, y, props: r.props, from });
  };
  for (let r = 0; r < Math.min(ih, def.grid.length); r++) {
    const row = [...def.grid[r]!];
    for (let c = 0; c < Math.min(iw, row.length); c++) {
      const ch = row[c]!;
      const x = c + FRAME;
      const y = r + FRAME;
      const t = GLYPH_TILE[ch];
      if (t !== undefined) {
        map.set(x, y, t);
        if (ch !== ':' && t !== T.Solid && t !== T.Breakable) backwall[y * W + x] = 1;
        if (t === T.Gate) gates.push([x, y]);
        if (t === T.Bridge) bridgeCells.push([x, y]);
        continue;
      }
      backwall[y * W + x] = 1;
      if (ch === 'S' || ch === 'E') {
        if (!free) errors.push(`'${ch}' at (${c},${r}) is for free layouts (a card layout has its corner nooks)`);
        else (ch === 'S' ? starts : exits).push([x, y]);
        continue;
      }
      const entry = ch === 'P' ? 'seal' : def.legend[ch];
      if (entry === undefined) {
        errors.push(`unknown glyph '${ch}' at (${c},${r}) (not terrain, not in the legend)`);
        continue;
      }
      place(entry, x, y, 'legend');
    }
  }
  // Open air (DIAMONDS Request #12, applied at the user's ask): a glyph cell that isn't '.' (a vine, a one-way, a
  // ladder, 'S', 'E', a legend letter…) standing where more of its four neighbours are ':' than '.' takes no backwall,
  // so it doesn't draw a dark square of wall against the sky. Gates keep theirs: a gate is a doorway in a wall.
  for (let r = 0; r < Math.min(ih, def.grid.length); r++) {
    const row = def.grid[r]!;
    for (let c = 0; c < Math.min(iw, row.length); c++) {
      const i = (r + FRAME) * W + c + FRAME;
      if (row[c] === '.' || row[c] === '!' || !backwall[i]) continue;
      let open = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const n = def.grid[r + dy]?.[c + dx];
        if (n === ':') open++;
        else if (n === '.') open--;
      }
      if (open > 0) backwall[i] = 0;
    }
  }
  for (const e of def.entities ?? []) place(e.props ? { id: e.id, props: e.props } : e.id, e.x + FRAME, e.y + FRAME, 'entity');
  // Arena waves, rolled: a 'mob' spawn picks its role and enemy; any spawn with a `chance` may be skipped; a wave
  // left empty is dropped.
  const arenas: BuiltArena[] = (def.arenas ?? []).map((a) => {
    const waves: { spec: SpawnSpec; rolled: boolean }[][] = [];
    a.waves.forEach((wave, wi) => {
      const out: { spec: SpawnSpec; rolled: boolean }[] = [];
      wave.forEach((s, si) => {
        if (s.enemy !== MOB && s.chance === undefined) {
          out.push({ spec: s, rolled: false });
          return;
        }
        const roles = s.enemy === MOB ? mobRoles(s.role) : [];
        if (s.enemy === MOB && !roles.length) errors.push(`mob in arena '${a.id}' wave ${wi + 1} spawn ${si + 1} has no role`);
        if (!rollChance(rng, mobChance(s.chance))) return;
        const delay = s.delay !== undefined ? { delay: s.delay } : {};
        if (s.enemy !== MOB) {
          out.push({ spec: { enemy: s.enemy, x: s.x, y: s.y, ...(s.role ? { role: s.role } : {}), ...delay }, rolled: false });
          return;
        }
        const { id, role } = rollEnemy(rng, roles, card.suit);
        out.push({ spec: { enemy: id, x: s.x, y: s.y, role, ...delay }, rolled: true });
      });
      if (out.length) waves.push(out);
    });
    waves.forEach((wave, wi) =>
      wave.forEach(({ spec: s, rolled }) => {
        const props: EntityProps = s.role ? (rolled ? { role: s.role, rolled: true } : { role: s.role }) : {};
        entities.push({ id: s.enemy, x: s.x + FRAME, y: s.y + FRAME, props, from: 'wave', arena: a.id, wave: wi });
      }),
    );
    return {
      id: a.id,
      rect: { x: a.rect.x + FRAME, y: a.rect.y + FRAME, w: a.rect.w, h: a.rect.h },
      trigger: a.trigger,
      ...(a.sealAt ? { sealAt: { x: a.sealAt.x + FRAME, y: a.sealAt.y + FRAME } } : {}),
      waves: waves.map((w) => w.map((o) => o.spec)),
    };
  });

  // 3. Card layout: the corner nooks, cleared to air (after the glyphs, so they always win). Free layout: the start
  // and the index-gate doorway, checked (never carved).
  let start: TileRect;
  let exit: TileRect;
  let sx: number;
  let sy: number;
  if (!free) {
    start = { x: FRAME, y: FRAME, w: NOOK_W, h: NOOK_H };
    exit = { x: FRAME + iw - NOOK_W, y: FRAME + ih - NOOK_H, w: NOOK_W, h: NOOK_H };
    for (const n of [start, exit])
      for (let y = n.y; y < n.y + n.h; y++)
        for (let x = n.x; x < n.x + n.w; x++) {
          map.set(x, y, T.Empty);
          backwall[y * W + x] = 1;
        }
    sx = FRAME + 1;
    sy = FRAME;
  } else {
    if (starts.length !== 1) errors.push(`a free level needs exactly one 'S' (the start); found ${starts.length}`);
    if (exits.length !== 1) errors.push(`a free level needs exactly one 'E' (the exit); found ${exits.length}`);
    // Without one (fixtures), the old corners stand in: drop in at the top-left, the exit at the bottom-right.
    [sx, sy] = starts[0] ?? [FRAME + 1, FRAME];
    const [ex, ey] = exits[0] ?? [FRAME + iw - 2, FRAME + ih - 1];
    start = { x: sx - 1, y: sy - 2, w: NOOK_W, h: NOOK_H };
    exit = { x: ex - 1, y: ey - (NOOK_H - 1), w: NOOK_W, h: NOOK_H };
    if (exits.length === 1) {
      let blocked = 0;
      let open = 0;
      for (let x = exit.x; x < exit.x + exit.w; x++) {
        for (let y = exit.y; y < exit.y + exit.h; y++) if (!doorwayAir(map, x, y)) blocked++;
        if (!(map.solid(x, ey + 1) || map.oneWay(x, ey + 1))) open++;
      }
      const at = `(${ex - FRAME},${ey - FRAME})`;
      if (blocked) errors.push(`the exit doorway over 'E' at ${at} needs its 3×4 cells clear (${blocked} blocked)`);
      if (open) errors.push(`the exit doorway over 'E' at ${at} needs floor under all 3 cells (${open} open)`);
    }
  }
  map.computeSpikeDirs();

  // Spawn: the first floor at or below the start cell; Nil drops in from up to 3 tiles above it, under the ceiling.
  let fy = sy;
  while (fy < H - 1 && !(map.solid(sx, fy + 1) || map.oneWay(sx, fy + 1))) fy++;
  let top = fy;
  while (top > 0 && !map.solid(sx, top - 1)) top--;
  const spawn = { x: sx + 0.5, y: fy + 1 };
  const dropIn = { x: spawn.x, y: Math.max(spawn.y - DROP_IN_TILES, top + FEEL.hitboxH + 0.05) };

  // Seals.
  const seals: BuiltSeal[] = [];
  entities.forEach((e, i) => {
    if (e.from === 'wave') return;
    const k = sealKind(e.id, e.props);
    if (k) seals.push({ kind: k, x: e.x, y: e.y, entity: i });
  });

  // Light-bridge groups, each lit by its nearest glowbloom.
  const blooms = entities.map((e, i) => ({ e, i })).filter(({ e }) => e.id === 'glowbloom');
  const bridgeGroups = groups(bridgeCells).map((cells) => {
    let best = -1;
    let bd = Infinity;
    for (const { e, i } of blooms)
      for (const [x, y] of cells) {
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
    return { glowbloom: best, cells };
  });

  // 6. View data: 47-blob terrain, edge decor.
  const blob = new Uint8Array(W * H).fill(255);
  const decor: DecorSlot[] = [];
  const terrain = (x: number, y: number): boolean => {
    const t = map.get(x, y);
    return t === T.Solid || t === T.Breakable || t === T.Frame;
  };
  const open = (x: number, y: number): boolean => map.inBounds(x, y) && !terrain(x, y) && map.get(x, y) !== T.Frame;
  for (let y = FRAME; y < H - FRAME; y++)
    for (let x = FRAME; x < W - FRAME; x++) {
      const t = map.get(x, y);
      if (t !== T.Solid && t !== T.Breakable) continue;
      blob[y * W + x] = blobIndex(neighbourMask(x, y, terrain));
      if (open(x, y - 1)) decor.push({ x, y, side: 'top' });
      if (open(x, y + 1)) decor.push({ x, y, side: 'bottom' });
      if (open(x - 1, y)) decor.push({ x, y, side: 'left' });
      if (open(x + 1, y)) decor.push({ x, y, side: 'right' });
    }

  return {
    def, card, layout, w: W, h: H, iw, ih, orientation: def.orientation ?? cardSize.orientation, map,
    biome: def.biome ?? card.suit ?? 'graybox',
    spawn, dropIn, start, exit, entities, seals, arenas, gates, bridgeGroups, blob, backwall, decor,
    errors,
  };
}
