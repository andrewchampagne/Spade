/**
 * The level builder (ARCHITECTURE §5.3), ported from the demo's `build.ts` to the v2 format: size from the card,
 * the 2-tile frame (rounded corners are visual only), the two corner nooks, glyphs → `TileMap`, entities from
 * the legend, `entities` and arena waves, and the view data (47-blob masks, backwall, edge-decor slots, pip spots).
 * Coordinates in a `BuiltLevel` are FULL-grid tiles (frame included), y down; `FRAME` converts. Pure.
 */
import type { ArenaDef, CardInfo, EntityProps, LevelDef, Orientation, SpawnSpec, TileRect } from '../../schema/index.ts';
import { T, TileMap } from '../platformer/tilemap.ts';
import { FEEL } from '../tuning.ts';
import { blobIndex, neighbourMask } from './blob.ts';
import { pipSpots } from './pips.ts';
import { FRAME_TILES, interiorTiles, levelTiles } from './size.ts';

export const FRAME = FRAME_TILES;
/** Corner nooks: 3 wide × 4 tall interior cells (top-left drop-in, bottom-right exit). */
export const NOOK_W = 3;
export const NOOK_H = 4;
/** Nil appears this many tiles above the spawn floor (in card dust), clamped inside the nook. */
export const DROP_IN_TILES = 3;

/** Terrain glyphs → tiles (ARCHITECTURE §5.2). '.' and ':' are both air; ':' has no backwall. */
export const GLYPH_TILE: Readonly<Record<string, T>> = {
  '.': T.Empty, ':': T.Empty, '#': T.Solid, '=': T.OneWay, '^': T.Spike, '-': T.Crumble, '%': T.Breakable,
  '~': T.Liquid, '|': T.Vine, '*': T.Bounce, '&': T.Updraft, '+': T.Bridge, '!': T.Gate,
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
  /** Full size (frame included) and interior size, in tiles. */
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
  /** Where Nil appears (feet), up to 3 tiles above the spawn, inside the nook. */
  readonly dropIn: { readonly x: number; readonly y: number };
  /** The nooks (full-grid rects); the exit trigger is the bottom-right one. */
  readonly nookStart: TileRect;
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
  /** Pip spots in interior tiles (number cards). */
  readonly pipSpots: readonly (readonly [number, number])[];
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
}

export function buildLevel(def: LevelDef, card: CardInfo, opts: BuildOptions = {}): BuiltLevel {
  const size = levelTiles(card.kind, typeof card.rank === 'number' ? card.rank : null);
  const { w: iw, h: ih } = interiorTiles(size);
  const W = size.w;
  const H = size.h;
  const map = new TileMap(W, H);
  if (opts.crumble) {
    map.crumbleDelay = opts.crumble.delay;
    map.crumbleGone = opts.crumble.gone;
  }
  const errors: string[] = [];
  const backwall = new Uint8Array(W * H);

  // 1–2. Size and frame.
  if (def.grid.length !== ih) errors.push(`grid has ${def.grid.length} rows; ${card.id} needs ${ih} (interior ${iw}×${ih})`);
  def.grid.forEach((row, r) => {
    if ([...row].length !== iw) errors.push(`row ${r} has ${[...row].length} columns; needs ${iw}`);
  });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < FRAME || y < FRAME || x >= W - FRAME || y >= H - FRAME) map.set(x, y, T.Frame);

  // 4–5. Glyphs → tiles; legend letters → entities on air.
  const entities: BuiltEntity[] = [];
  const gates: [number, number][] = [];
  const bridgeCells: [number, number][] = [];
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
      const entry = ch === 'P' ? 'seal' : def.legend[ch];
      if (entry === undefined) {
        errors.push(`unknown glyph '${ch}' at (${c},${r}) (not terrain, not in the legend)`);
        continue;
      }
      const id = typeof entry === 'string' ? entry : entry.id;
      const props = typeof entry === 'string' ? {} : (entry.props ?? {});
      entities.push({ id, x, y, props, from: 'legend' });
    }
  }
  for (const e of def.entities ?? []) entities.push({ id: e.id, x: e.x + FRAME, y: e.y + FRAME, props: e.props ?? {}, from: 'entity' });
  const arenas: BuiltArena[] = (def.arenas ?? []).map((a) => {
    a.waves.forEach((wave, wi) =>
      wave.forEach((s) =>
        entities.push({ id: s.enemy, x: s.x + FRAME, y: s.y + FRAME, props: s.role ? { role: s.role } : {}, from: 'wave', arena: a.id, wave: wi }),
      ),
    );
    return {
      id: a.id,
      rect: { x: a.rect.x + FRAME, y: a.rect.y + FRAME, w: a.rect.w, h: a.rect.h },
      trigger: a.trigger,
      ...(a.sealAt ? { sealAt: { x: a.sealAt.x + FRAME, y: a.sealAt.y + FRAME } } : {}),
      waves: a.waves,
    };
  });

  // 3. Corner nooks, cleared to air (after the glyphs, so they always win).
  const nookStart: TileRect = { x: FRAME, y: FRAME, w: NOOK_W, h: NOOK_H };
  const exit: TileRect = { x: FRAME + iw - NOOK_W, y: FRAME + ih - NOOK_H, w: NOOK_W, h: NOOK_H };
  for (const n of [nookStart, exit])
    for (let y = n.y; y < n.y + n.h; y++)
      for (let x = n.x; x < n.x + n.w; x++) {
        map.set(x, y, T.Empty);
        backwall[y * W + x] = 1;
      }
  map.computeSpikeDirs();

  // Spawn: the first floor below the top-left nook's centre; Nil drops in from up to 3 tiles above it.
  const sx = FRAME + 1;
  let sy = FRAME;
  while (sy < H - 1 && !(map.solid(sx, sy + 1) || map.oneWay(sx, sy + 1))) sy++;
  const spawn = { x: sx + 0.5, y: sy + 1 };
  const dropIn = { x: spawn.x, y: Math.max(spawn.y - DROP_IN_TILES, FRAME + FEEL.hitboxH + 0.05) };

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
    def, card, w: W, h: H, iw, ih, orientation: size.orientation, map,
    biome: def.biome ?? card.suit ?? 'graybox',
    spawn, dropIn, nookStart, exit, entities, seals, arenas, gates, bridgeGroups, blob, backwall, decor,
    pipSpots: card.kind === 'number' ? pipSpots(card.rank as number, iw, ih) : [],
    errors,
  };
}
