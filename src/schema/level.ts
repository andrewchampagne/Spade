/**
 * Level data (DESIGN_BIBLE §5–§6, ARCHITECTURE §5). Types only.
 *
 * Coordinates are interior tiles: x right, y DOWN, (0,0) = the top-left grid cell. Two layouts (P2-T16.3, the
 * user 2026-12-04): `free` (number cards, courts, the Ace sanctum) is any rectangle the author draws, wrapped in a
 * 2-tile dark bound, with 'S' (start) and 'E' (the index gate exit) in the grid; `card` (Jokers' shop, the Void,
 * the God, RULES) is today's fixed card size with the gilt frame, rounded corners and the two corner-index nooks.
 */
import type { CardId, Orientation } from './cards.ts';

/**
 * Terrain glyphs (ARCHITECTURE §5.1). Anything else in a grid row must be a legend key.
 * '.' air + backwall · ':' open air, no backwall (sky window) · '#' solid · '=' one-way platform
 * '^' spikes (facing is auto from the neighbouring solid) · '-' crumbling ledge · '%' breakable wall (secrets)
 * '~' liquid hazard (biome-coloured) · '|' climbable vine, rope or chain · '*' bounce pad (biome-skinned)
 * '&' updraft column · '+' light-bridge (off until lit) · '!' arena gate (closed while an arena is locked)
 * 'H' ladder (2026-12-05, the user's ask): taken with W (never caught falling past), climbed fast, its top a one-way
 * Reserved letters (never legend keys): 'P' pip seal; free layout only: 'S' the start (Nil's drop-in cell; air) and
 * 'E' the exit (the bottom-centre cell of a 3-wide × 4-tall doorway, the index gate; air).
 */
export type TerrainGlyph = '.' | ':' | '#' | '=' | '^' | '-' | '%' | '~' | '|' | '*' | '&' | '+' | '!' | 'H';

/** `free`: any rectangle in a 2-tile dark bound, with 'S' and 'E'. `card`: the card frame, nooks and fixed size. */
export type LevelLayout = 'free' | 'card';

/**
 * A level's shape archetype (DESIGN_BIBLE §5): the theme's "where". Number levels (non-test) must set one; within a
 * suit the nine use at least 6 shapes and never the same shape on two consecutive ranks (`levels:check`).
 * hollow: one great carved chamber · shaft: tall and narrow, a descent or climb · gallery: long and wide, a crossing ·
 * tower: a climb up or around a central structure · warren: small rooms joined by tunnels · loop: a ring route back
 * near the start · fork: two branches that rejoin, seals split · terraces: a stepped diagonal · islands: separate
 * masses joined by the biome's traversal · hub: a central room with spokes out to the seals · arena: one open boss
 * room, no seals (the 7s' limbo: the boss is the objective).
 */
export type ShapeArchetype = 'hollow' | 'shaft' | 'gallery' | 'tower' | 'warren' | 'loop' | 'fork' | 'terraces' | 'islands' | 'hub' | 'arena';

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
 * - `mob` [role: a role or a '|'-list like 'crawler|flitter'; chance 0–1, default 1]: a rolled spawn slot. The builder
 *   rolls it (seeded): skip when the roll misses `chance`, pick a role, then the level suit's roster enemy for it;
 *   other props (facing, patrol, ceiling, bearer…) pass through. A `bearer` mob must have chance 1.
 * Any enemy placement may carry `bearer: true` (a Pip-Bearer: it carries one seal; ARCHITECTURE §4.3),
 * `role` (for an id not registered yet: picks the placeholder and threat cost), and `ceiling: true`
 * (hangs from the solid tile above its cell: stalactite, rockfall).
 */
export type FrameworkEntityId =
  | 'seal' | 'nest' | 'urn' | 'dummy' | 'glowbloom' | 'lantern' | 'rope' | 'gust'
  | 'pedestal' | 'fortune' | 'fountain' | 'chest' | 'tablet' | 'mob';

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
  /** Enemy id, or 'mob' for a rolled slot (`role` is then one role or a '|'-list). */
  readonly enemy: string;
  /** Interior column (same cell convention as `EntityPlacement`). */
  readonly x: number;
  /** Interior row of the air cell it appears in. */
  readonly y: number;
  /** Role for an id not registered yet (placeholder and threat cost); for 'mob', the role or '|'-list it rolls from. */
  readonly role?: string;
  /** Chance (0–1) the spawn appears at all, rolled at build. Default 1. */
  readonly chance?: number;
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
  /** Defaults from the card kind: number, face and ace 'free'; joker, void, god and rules 'card'. */
  readonly layout?: LevelLayout;
  /** The shape archetype (free layout). Required for non-test number levels. */
  readonly shape?: ShapeArchetype;
  /**
   * Interior rows, top to bottom. Free layout: any rectangle (every row the same length; pad with '#'), one 'S' and
   * one 'E'; its size bucket is checked by `levels:check`. Card layout: the row length and count must match the
   * card's interior size.
   */
  readonly grid: readonly string[];
  /** Maps each non-terrain glyph used in `grid` to an entity. 'P' (pip seal), 'S' and 'E' are reserved. */
  readonly legend: Readonly<Record<string, LegendEntry>>;
  /** Extra entities that need exact props (placed in addition to the grid's legend glyphs). */
  readonly entities?: readonly EntityPlacement[];
  /** Arena locks (ranks 4, 8, 10). */
  readonly arenas?: readonly ArenaDef[];
  /** Camera rooms (optional). */
  readonly rooms?: readonly CameraRoom[];
  /**
   * Px the camera frames higher than usual over Nil (on top of its 2-tile grounded lift), for a tall boss floating
   * over the floor: the God of Spades' 200 px sheet (the user's OK, 2026-12-12). Default 0.
   */
  readonly cameraLift?: number;
  /** Rank-7 pursuit override (otherwise the suit's default). */
  readonly pursuit?: PursuitDef;
  /** Song id; defaults to the biome's explore/combat pair. */
  readonly music?: string;
  /** Biome id when it differs from the card's suit (e.g. 'shop', 'sanctum', 'void'). */
  readonly biome?: string;
  /** Free notes for authors and reviewers: the route, the landmark, the signature feature, the secret, the feel. */
  readonly notes?: string;
  /**
   * Roles this level may use above its rank (DESIGN_BIBLE §6.1's role ranks), only with the user's explicit OK:
   * e.g. 8♣'s chamber, where the ♣ Elite sometimes joins the last wave (the user, 2026-12-05).
   */
  readonly allowRoles?: readonly string[];
  /** Generated graybox or test level: `levels:check` skips the size bucket, shape tag, budget, mob share, role and setup checks (grid, S/E, seals, reachability still apply). */
  readonly test?: boolean;
}
