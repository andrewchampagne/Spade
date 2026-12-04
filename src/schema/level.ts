/**
 * Level data (DESIGN_BIBLE §5–§6, ARCHITECTURE §5). Types only.
 *
 * Coordinates are interior tiles: x right, y DOWN, (0,0) = the top-left interior tile. The builder adds the
 * 2-tile card frame, the rounded corners and the two corner-index nooks; authors write only the interior.
 */
import type { CardId, Orientation } from './cards.ts';

/**
 * Terrain glyphs (ARCHITECTURE §5.1). Anything else in a grid row must be a legend key.
 * '.' air + backwall · ':' open air, no backwall (sky window) · '#' solid · '=' one-way platform
 * '^' spikes (facing is auto from the neighbouring solid) · '-' crumbling ledge · '%' breakable wall (secrets)
 * '~' liquid hazard (biome-coloured) · '|' climbable vine, rope or chain · '*' bounce pad (biome-skinned)
 * '&' updraft column · '+' light-bridge (off until lit) · '!' arena gate (closed while an arena is locked)
 */
export type TerrainGlyph = '.' | ':' | '#' | '=' | '^' | '-' | '%' | '~' | '|' | '*' | '&' | '+' | '!';

/** A rectangle in interior tiles. */
export interface TileRect {
  /** Left column. */
  readonly x: number;
  /** Top row. */
  readonly y: number;
  /** Width in tiles. */
  readonly w: number;
  /** Height in tiles. */
  readonly h: number;
}

/** Free-form, JSON-like parameters for an entity. */
export type EntityProps = Readonly<Record<string, number | string | boolean>>;

/** What a legend letter places: an entity id, or an id with props. */
export type LegendEntry = string | { readonly id: string; readonly props?: EntityProps };

/**
 * Framework entities (built in Phase 2; streams skin them through `BiomeDef.skins`, never re-implement them).
 * Props in brackets. Zone entities (*) use (x, y) as their top-left cell and `w`, `h` in tiles.
 * - `seal` · `nest` · `urn` · `dummy` · `glowbloom` [bridge: the '+' group it lights is the nearest]
 * - `lantern` (a light) · `rope` [length 3–6] · `gust`* [w, h, dir ±1, period ticks, phase ticks]
 * - `pedestal` [ware: WareId | altar: 1|2] · `fortune` · `fountain` · `chest` · `tablet` [text]
 * Any enemy placement may carry `bearer: true` (a Pip-Bearer: it carries one seal; ARCHITECTURE §4.3),
 * `role` (for an id not registered yet: picks the placeholder and threat cost), and `ceiling: true`
 * (hangs from the solid tile above its cell: stalactite, rockfall).
 */
export type FrameworkEntityId =
  | 'seal' | 'nest' | 'urn' | 'dummy' | 'glowbloom' | 'lantern' | 'rope' | 'gust'
  | 'pedestal' | 'fortune' | 'fountain' | 'chest' | 'tablet';

/**
 * One placed entity: a framework entity, an enemy ('glowmite'), a hazard actor ('rockfall') or a prop.
 * Ids are global and kebab-case. A missing id resolves to a fallback (ARCHITECTURE §4.3).
 */
export interface EntityPlacement {
  /** Registered entity id. */
  readonly id: string;
  /** Interior column of the cell the entity occupies (its bottom-centre is this cell's bottom-centre). */
  readonly x: number;
  /** Interior row of that cell: an **air** cell; a grounded entity stands on the solid tile at y + 1. */
  readonly y: number;
  /** Optional parameters (facing, patrol length, bearer, role, ceiling, zone size…). */
  readonly props?: EntityProps;
}

/** One enemy that appears in an arena wave or from a nest. */
export interface SpawnSpec {
  /** Enemy id. */
  readonly enemy: string;
  /** Interior column (same cell convention as `EntityPlacement`). */
  readonly x: number;
  /** Interior row of the air cell it appears in. */
  readonly y: number;
  /** Role for an id not registered yet (placeholder and threat cost). */
  readonly role?: string;
  /** Ticks after the wave starts (120 per second). Default 0. */
  readonly delay?: number;
}

/** An arena lock (rank 4, 8, 10; DESIGN_BIBLE §6): the gates close until every wave is cleared. */
export interface ArenaDef {
  /** Unique within the level. */
  readonly id: string;
  /** The locked region; '!' gates on its edges close. */
  readonly rect: TileRect;
  /** 'enter' locks when Nil enters the rect; 'seal' locks when the seal at `sealAt` breaks. */
  readonly trigger: 'enter' | 'seal';
  /** The seal that triggers the lock, as an interior tile, when trigger is 'seal'. */
  readonly sealAt?: { readonly x: number; readonly y: number };
  /** Waves in order; the next starts when the previous is all dead. */
  readonly waves: readonly (readonly SpawnSpec[])[];
}

/** A camera room: the camera clamps inside it while Nil is inside (optional; default is the whole card). */
export interface CameraRoom {
  /** The room's rect, in interior tiles. */
  readonly rect: TileRect;
}

/** The rank-7 rising threat (DESIGN_BIBLE §6): starts after the first seal breaks. */
export interface PursuitDef {
  /** Which way it comes from. ♣ Rising Dark and ♦ Wildfire rise from below; ♠ Cloudbank and ♥ Rockslide come from above. */
  readonly from: 'below' | 'above';
  /** Speed in tiles per second. */
  readonly speed: number;
  /** Ticks of grace after the first seal before it moves. */
  readonly graceTicks: number;
}

/** One card's level. One `.ts` module per card under `src/content/<pack>/levels/<CardId>.ts`. */
export interface LevelDef {
  /** The card this level belongs to; shared layouts (Aces, Jokers, courts) use their template id, e.g. 'A*'. */
  readonly id: CardId | `${'A' | 'J' | 'Q' | 'K'}*` | 'JK*';
  /** Display name, e.g. "The Ambush". */
  readonly name: string;
  /** Defaults from the card kind (DESIGN_BIBLE §5); set only to be explicit. */
  readonly orientation?: Orientation;
  /** Interior rows, top to bottom. Each row's length and the row count must match the card's interior size. */
  readonly grid: readonly string[];
  /** Maps each non-terrain glyph used in `grid` to an entity. 'P' is reserved for a pip seal. */
  readonly legend: Readonly<Record<string, LegendEntry>>;
  /** Extra entities that need exact props (placed in addition to the grid's legend glyphs). */
  readonly entities?: readonly EntityPlacement[];
  /** Arena locks (ranks 4, 8, 10). */
  readonly arenas?: readonly ArenaDef[];
  /** Camera rooms (optional). */
  readonly rooms?: readonly CameraRoom[];
  /** Rank-7 pursuit override (otherwise the suit's default). */
  readonly pursuit?: PursuitDef;
  /** Song id; defaults to the biome's explore/combat pair. */
  readonly music?: string;
  /** Biome id when it differs from the card's suit (e.g. 'shop', 'sanctum', 'void'). */
  readonly biome?: string;
  /** Free notes for authors and reviewers: the route, the secret, the intended feel. */
  readonly notes?: string;
  /** Generated graybox or test level: `levels:check` skips the budget, role and setup checks (shape, seals, reachability still apply). */
  readonly test?: boolean;
}
