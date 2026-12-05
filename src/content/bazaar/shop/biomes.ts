/**
 * The tent's three looks (DESIGN_BIBLE §9.1, §12.6 `SHOP`; P3-BZ-T01): one wooden big top, a harlequin canvas per
 * Joker. Red: crimson canvas, gilt trim. Black: ink canvas, silver trim. Loki: green canvas, gilt trim. Shared: the
 * wood, candle gold and the lanterns. The canvas ramp comes first (the miniature's backwall), the wood second.
 * Tilesets and backwalls are painted by `assets/bazaar/build.ts`; sprites by `art:build`. Pure.
 */
import { SHOP } from '../../palettes.ts';
import type { BiomeDef } from '../../../schema/index.ts';
import type { ShopVariant } from './levels.ts';

const r = SHOP.ramps;
const wood = r['wood']!;
const candle = r['candle']!;

const CANVAS: Readonly<Record<ShopVariant, readonly string[]>> = { red: r['redCanvas']!, black: r['blackCanvas']!, loki: r['lokiCanvas']! };
const NAMES: Readonly<Record<ShopVariant, string>> = { red: "Motley's Tent (Red)", black: "Motley's Tent (Black)", loki: "Motley's Tent (Loki)" };

export function tentBiome(v: ShopVariant): BiomeDef {
  const canvas = CANVAS[v];
  return {
    id: `bazaar-${v}`,
    name: NAMES[v],
    ramps: { canvas, wood, candle, trim: v === 'black' ? r['silverTrim']! : r['trim']!, masks: r['masks']!, inkParch: r['inkParch']! },
    fog: canvas[1]!,
    tileset: `bazaar-${v}-tiles`,
    backdrops: [],
    particles: ['motes'],
    // Candle-lit (§12.6 darkness 0.5): the dark falls toward the canvas's deepest colour; lanterns and stalls glow gold.
    light: { ambient: canvas[0]!, darkness: 0.5, colors: [candle[1]!, candle[2]!] },
    skins: {
      lantern: 'bazaar-lantern',
      decorTop: `bazaar-decor-${v}`,
      decorBottom: `bazaar-decor-${v}`,
      decorSide: `bazaar-decor-${v}`,
    },
    songs: { explore: 'shop' },
  };
}

export const SHOP_BIOMES: readonly BiomeDef[] = [tentBiome('red'), tentBiome('black'), tentBiome('loki')];
