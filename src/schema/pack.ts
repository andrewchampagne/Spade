/**
 * Content packs: how each Phase 3 stream registers its content without editing the framework
 * (ARCHITECTURE §4.3–§4.5). Types only.
 *
 * A pack folder `src/content/<pack>/` exports:
 *   index.ts       → `export default pack satisfies ContentPack`   (pure: the purity lint applies)
 *   index.view.ts  → `export default views satisfies ViewPack`     (optional; may import Phaser, three, Preact)
 */
import type { CardId, CardInfo, VoidCardId } from './cards.ts';
import type { PursuitDef, LevelDef } from './level.ts';
import type { EnemyDef } from './actor.ts';
import type { BossDef } from './boss.ts';
import type { WeaponDef } from './items.ts';

/** The ten packs: the framework's own, plus one per Phase 3 stream. */
export type PackId = 'core' | 'clubs' | 'spades' | 'diamonds' | 'hearts' | 'court' | 'void' | 'bazaar' | 'uiaudio';

/**
 * Framework pieces a biome can skin with its own sheet (key = an atlas sheet, e.g. 'hearts-crumble').
 * Unskinned slots use the core look tinted by the biome's ramps. Kit format: `docs/BIOME_KIT.md`.
 */
export type SkinSlot =
  | 'oneway' | 'spikes' | 'crumble' | 'breakable' | 'liquid' | 'vine' | 'bounce' | 'updraft' | 'bridge' | 'gate'
  | 'seal' | 'nest' | 'bearer' | 'urn' | 'exit' | 'threat' | 'gust' | 'rope' | 'glowbloom' | 'lantern'
  | 'decorTop' | 'decorBottom' | 'decorSide';

/**
 * A biome's look and sound (DESIGN_BIBLE §12, `docs/BIOME_KIT.md`). Ids: 'C', 'S', 'D', 'H' (suits),
 * 'sanctum-C' … 'sanctum-H' (each suit's Ace skin), 'void', 'shop', 'rules', 'graybox'.
 */
export interface BiomeDef {
  /** Biome id. */
  readonly id: string;
  /** Display name, e.g. "Lanternroot Hollows". */
  readonly name: string;
  /** Named colour ramps, darkest first (hex '#rrggbb'); copied from `src/content/palettes.ts`. */
  readonly ramps: Readonly<Record<string, readonly string[]>>;
  /** Fog colour that parallax layers fade toward. */
  readonly fog: string;
  /** Tileset sheet key (a 47-blob atlas built by `art:build`). */
  readonly tileset: string;
  /** Parallax layers (sheet keys), far to near; scroll is the parallax factor (foreground ≈ 1.3). */
  readonly backdrops: readonly { readonly id: string; readonly scroll: number }[];
  /** Ambient particle presets (framework): 'spores' 'drips' 'feathers' 'motes' 'petals' 'embers' 'snow' 'ash' 'void-motes'. */
  readonly particles?: readonly string[];
  /** Darkness layer: the colour it multiplies toward (default: the darkest colour of the first ramp), its strength (0–1) and light colours. */
  readonly light: { readonly ambient?: string; readonly darkness: number; readonly colors: readonly string[] };
  /** Crumble/dissolve timing for '-' (ticks): delay after Nil or a grounded actor first stands on it, time gone. */
  readonly crumble?: { readonly delay: number; readonly gone: number };
  /** Framework pieces drawn with this biome's sheets. */
  readonly skins?: Readonly<Partial<Record<SkinSlot, string>>>;
  /** Song ids, registered by UIAUDIO: '<suit-name>.explore' and '<suit-name>.combat' (e.g. 'hearts.explore'). */
  readonly songs: { readonly explore: string; readonly combat?: string };
  /** The suit's rank-7 threat defaults. */
  readonly pursuit?: PursuitDef;
}

/** A static or interactive level prop (urn variants, mushrooms, lamps). Pure data. */
export interface PropDef {
  /** Global id, e.g. 'mushroom-cluster'. */
  readonly id: string;
  /** Sprite sheet key and clip. */
  readonly sheet: string;
  /** Size in px (for placement and preview). */
  readonly w: number;
  /** Size in px. */
  readonly h: number;
  /** Draw layer. */
  readonly layer: 'back' | 'actor' | 'front';
  /** Emissive glow. */
  readonly glow?: { readonly color: string; readonly radius: number };
  /** Breakable for gold (urns): gold range. */
  readonly gold?: readonly [number, number];
}

/** A synthesised sound effect (ARCHITECTURE §9). Phase 2 may extend the voice fields until the `slice` tag. */
export interface CueDef {
  /** Cue id, e.g. 'fountain.gulp'. Audio files later override by id. */
  readonly id: string;
  /** Mixer bus. */
  readonly bus: 'sfx' | 'ui';
  /** Layers played together. */
  readonly layers: readonly {
    readonly wave: 'sine' | 'square' | 'triangle' | 'saw' | 'noise';
    /** Start frequency (Hz; noise: filter cutoff). */
    readonly freq: number;
    /** End frequency for a sweep. */
    readonly freqEnd?: number;
    /** Seconds. */
    readonly attack: number;
    /** Seconds. */
    readonly decay: number;
    /** 0–1. */
    readonly gain: number;
    /** Start offset (s). */
    readonly at?: number;
  }[];
}

/** A sequencer song: SNES-like voices playing step patterns (ARCHITECTURE §9). */
export interface SongDef {
  /** Song id, e.g. 'clubs.explore'. */
  readonly id: string;
  /** Tempo. */
  readonly bpm: number;
  /** Steps per beat (usually 4). */
  readonly stepsPerBeat: number;
  /** Voices by name: instrument and level. */
  readonly voices: Readonly<Record<string, { readonly instrument: 'pulse' | 'triangle' | 'saw' | 'noise' | 'pluck' | 'pad'; readonly gain: number; readonly echo?: number }>>;
  /** Patterns: per voice, a step string (note names, '.' rest, '-' hold). */
  readonly patterns: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** Pattern order for the loop. */
  readonly order: readonly string[];
}

/** Everything pure a pack registers. All fields optional. */
export interface ContentPack {
  /** Pack id. */
  readonly id: PackId;
  /** Levels. */
  readonly levels?: readonly LevelDef[];
  /** Enemies. */
  readonly enemies?: readonly EnemyDef<never>[];
  /** Bosses. */
  readonly bosses?: readonly BossDef<never>[];
  /** Weapons (the Edge is core; BAZAAR adds the other three). */
  readonly weapons?: readonly WeaponDef[];
  /** Biomes. */
  readonly biomes?: readonly BiomeDef[];
  /** Props. */
  readonly props?: readonly PropDef[];
  /** Sound effects. */
  readonly cues?: readonly CueDef[];
  /** Songs. */
  readonly songs?: readonly SongDef[];
}

/** Paints a 126×176 pixel card face (courts, Aces, Jokers, Void). Runs in the browser. */
export type FacePainter = (g: CanvasRenderingContext2D, card: CardInfo) => void;

/** A Preact overlay component (shop panel, Fool's Fortune, Prism Reel, HUD skin). Typed loosely here. */
export type OverlayComponent = (props: { readonly data?: unknown; readonly close: () => void }) => unknown;

/** What a table sequence may do (Phase 2 implements it in src/table and may extend it until `slice`). */
export interface TableSequenceApi {
  /** Dissolves the table, candles and room into the violet Void starfield (≈ 1.5 s pixel dissolve). */
  dissolveRoom(): Promise<void>;
  /** The Dealer silhouette: dim eyes, lit eyes, rising tall over the table, or gone. */
  dealer(state: 'dim' | 'lit' | 'rise' | 'gone'): Promise<void>;
  /** Fans the given cards face-down in front of the Dealer. */
  deal(cards: readonly CardId[]): Promise<void>;
  /** Flips one dealt card face-up. */
  flip(card: CardId): Promise<void>;
  /** Plays a cue. */
  cue(id: string): void;
  /** Waits (seconds). */
  wait(seconds: number): Promise<void>;
  /** Escape hatch for custom effects: the three.js scene (typed loosely; use only in *.view.ts files). */
  readonly scene: unknown;
}

/** Table sequences by id: 'void.deal' (VOID), 'god.reveal' (VOID). */
export type TableSequence = (api: TableSequenceApi, voidOrder: readonly VoidCardId[]) => Promise<void>;

/** Everything a pack registers that needs Phaser, three or Preact. All fields optional. */
export interface ViewPack {
  /** Pack id. */
  readonly id: PackId;
  /** Card-face painters by card id or template ('J*', 'A*', 'JK*'). */
  readonly faces?: Readonly<Record<string, FacePainter>>;
  /** Overlays by id. */
  readonly overlays?: Readonly<Record<string, OverlayComponent>>;
  /** Table sequences by id. */
  readonly sequences?: Readonly<Record<string, TableSequence>>;
  /** Custom VFX by id: called with the Phaser scene (typed loosely to keep this file Phaser-free). */
  readonly vfx?: Readonly<Record<string, (scene: unknown, x: number, y: number, dir?: number) => void>>;
}
