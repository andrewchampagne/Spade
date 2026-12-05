/**
 * The placeholder look of a level until its biome kit lands: tile colours, darkness and ambient, from the
 * registered `BiomeDef` when there is one, else from the suit's palette (graybox levels are tinted by suit,
 * ARCHITECTURE §4.3). The view only.
 */
import { CLUBS, DIAMONDS, HEARTS, SPADES, VOID } from '../content/palettes.ts';
import type { BiomeDef } from '../schema/index.ts';
import type { TilePalette } from './placeholderArt.ts';

export interface LevelLook {
  readonly pal: TilePalette;
  readonly darkness: number;
  readonly ambient: string;
  /** The registered biome (real sheets by key: tileset, `<…>-mech`, backdrops, skins); absent → placeholders. */
  readonly def?: BiomeDef;
}

/**
 * The mechanics + backwall sheet that goes with a biome's tileset: `<prefix>-tiles` → `<prefix>-mech`
 * (`TilesetSpec.mech`, painted by `art:build`). The scene falls back to the placeholder when it isn't loaded.
 */
export const mechSheet = (def: BiomeDef): string => def.tileset.replace(/-tiles$/, '-mech');

const r = (p: { ramps: Readonly<Record<string, readonly string[]>> }, name: string): readonly string[] => p.ramps[name] ?? ['#2c2a34'];

/** Hand-picked ramps per suit palette (backwall, terrain, accent). */
const SUIT_LOOK: Readonly<Record<string, LevelLook>> = {
  C: { pal: { back: r(CLUBS, 'void'), rock: r(CLUBS, 'stone'), accent: '#5fe3d2', hazard: '#f0a33a', liquid: '#1f8a7f' }, darkness: CLUBS.darkness ?? 0, ambient: '#07060f' },
  S: { pal: { back: r(SPADES, 'shadow'), rock: r(SPADES, 'cloud'), accent: '#d9b870', hazard: '#c0263b', liquid: '#5d587f' }, darkness: SPADES.darkness ?? 0, ambient: '#3b3a5a' },
  D: { pal: { back: r(DIAMONDS, 'shadow'), rock: r(DIAMONDS, 'bark'), accent: '#e3b440', hazard: '#ffd2a8', liquid: '#a3303f' }, darkness: DIAMONDS.darkness ?? 0, ambient: '#120608' },
  H: { pal: { back: r(HEARTS, 'violet'), rock: r(HEARTS, 'rock'), accent: '#ffc04a', hazard: '#ff7a2a', liquid: '#ff7a2a' }, darkness: HEARTS.darkness ?? 0, ambient: '#1d1430' },
  void: { pal: { back: r(VOID, 'void'), rock: r(VOID, 'bone'), accent: '#e6c27a', hazard: '#b04cff', liquid: '#5a1f8a' }, darkness: VOID.darkness ?? 0, ambient: '#050308' },
};

const GRAYBOX: LevelLook = {
  pal: { back: ['#0f0e13', '#17161c', '#2c2a34'], rock: ['#2c2a34', '#46434f', '#6b6775', '#8f8a99'], accent: '#c9a352', hazard: '#ff5468', liquid: '#2f6fd0' },
  darkness: 0,
  ambient: '#0d0a10',
};

/** `biome` is the level's biome id; `def` the registered biome (undefined or the graybox fallback otherwise). */
export function levelLook(biome: string, def: BiomeDef | undefined): LevelLook {
  if (def && def.id === biome && def.id !== 'graybox') {
    const ramps = Object.values(def.ramps);
    return {
      pal: { back: ramps[0] ?? GRAYBOX.pal.back, rock: ramps[1] ?? GRAYBOX.pal.rock, accent: def.light.colors[0] ?? '#c9a352', hazard: '#ff5468', liquid: '#2f6fd0' },
      darkness: def.light.darkness,
      ambient: def.light.ambient ?? ramps[0]?.[0] ?? '#0d0a10',
      def,
    };
  }
  return SUIT_LOOK[biome] ?? GRAYBOX;
}
