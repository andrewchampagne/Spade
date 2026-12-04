/**
 * Input for `npm run art:build`'s generators (ARCHITECTURE §8, `docs/BIOME_KIT.md`). Types only.
 * A pack's kit lives in `assets/<pack>/kit.ts` and default-exports a `BiomeArtSpec`.
 */

/** A palette-indexed sprite sheet: `assets/<pack>/grids/<sheet>.grid.ts` default-exports one. */
export interface GridSheet {
  /** Sheet key, prefixed with the pack: 'hearts-cragling'. */
  readonly id: string;
  /** Index → '#rrggbb'; index 0 is transparent. At most 36 entries (base-36 digits). */
  readonly palette: readonly string[];
  /** Frame size in px. */
  readonly frameW: number;
  /** Frame size in px. */
  readonly frameH: number;
  /** Clips: each frame is `frameH` rows of `frameW` base-36 digits. */
  readonly clips: Readonly<Record<string, readonly (readonly string[])[]>>;
}

/** One 47-blob tileset painted from ramps. */
export interface TilesetSpec {
  /** Sheet key, e.g. 'hearts-tiles'. */
  readonly id: string;
  /** Ramp for the exposed top edge (moss, snow, cloud lip, leaf litter), dark → light. */
  readonly top: readonly string[];
  /** Ramp for the solid body, dark → light. */
  readonly body: readonly string[];
  /** Ramp for the backwall behind air (2–3 steps darker, lower contrast than the body). */
  readonly backwall: readonly string[];
  /** Edge style the painter draws on exposed edges. */
  readonly edge: 'moss' | 'snow' | 'cloud' | 'leaf' | 'crystal' | 'stone' | 'gilt';
  /** Body texture. */
  readonly texture: 'rock' | 'cloud' | 'bark' | 'brick' | 'void';
  /** Seed for the deterministic noise. */
  readonly seed: number;
}

/** One generated parallax layer (640 px wide, tiling horizontally). */
export interface BackdropSpec {
  /** Sheet key, e.g. 'hearts-far'. */
  readonly id: string;
  /** What the generator draws. 'gradient' is a banded sky (Ember Peaks' sunset). */
  readonly kind: 'gradient' | 'ridges' | 'clouds' | 'treeline' | 'stalactites' | 'pillars' | 'spires' | 'starfield';
  /** Colours, back to front (for 'gradient': top to bottom bands). */
  readonly colors: readonly string[];
  /** Height in px (≤ 360). */
  readonly height: number;
  /** Silhouette roughness 0–1. */
  readonly roughness?: number;
  /** Seed. */
  readonly seed: number;
}

/** A biome's generated art: what `art:build` paints into `assets/<pack>/atlas/`. */
export interface BiomeArtSpec {
  /** The terrain tileset. */
  readonly tileset: TilesetSpec;
  /** Parallax layers, far to near (scroll factors live in `BiomeDef.backdrops`). */
  readonly backdrops: readonly BackdropSpec[];
}
