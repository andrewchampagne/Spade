/**
 * The tent's three looks (DESIGN_BIBLE §9.1, §12.6 `SHOP`; P3-BZ-T01; bright and whimsical, 2026-12-12): one big top
 * in candy stripes per Joker under its own twilight. Red: red and cream, gilt trim, teal valances, a sunset. Black:
 * indigo and white, silver trim, pink valances, a moonlit night. Loki: green and cream, gilt trim, violet valances, an
 * aurora. Shared: painted wood, candle gold, the party colours and the lanterns. The sky ramp comes first (the
 * miniature's backdrop), the canvas second (its tent). Tilesets are painted by `assets/bazaar/build.ts`, sprites by `art:build`,
 * the canopy and the carnival behind by `bigtop.view.ts`. Pure.
 */
import { SHOP } from '../../palettes.ts';
import type { BiomeDef } from '../../../schema/index.ts';
import type { ShopVariant } from './levels.ts';

const r = SHOP.ramps;
const wood = r['wood']!;
const candle = r['candle']!;

const CANVAS: Readonly<Record<ShopVariant, readonly string[]>> = { red: r['redCanvas']!, black: r['blackCanvas']!, loki: r['lokiCanvas']! };
const SKY: Readonly<Record<ShopVariant, readonly string[]>> = { red: r['redSky']!, black: r['blackSky']!, loki: r['lokiSky']! };
const NAMES: Readonly<Record<ShopVariant, string>> = { red: "Motley's Tent (Red)", black: "Motley's Tent (Black)", loki: "Motley's Tent (Loki)" };

export function tentBiome(v: ShopVariant): BiomeDef {
  const canvas = CANVAS[v];
  const sky = SKY[v];
  return {
    id: `bazaar-${v}`,
    name: NAMES[v],
    // The sky first (the miniature's backdrop), the canvas second (its tent, and the dust puffs).
    ramps: { sky, canvas, wood, candle, trim: v === 'black' ? r['silverTrim']! : r['trim']!, masks: r['masks']!, inkParch: r['inkParch']!, party: r['party']! },
    fog: sky[4]!,
    tileset: `bazaar-${v}-tiles`,
    backdrops: [],
    particles: ['motes'],
    // Bright twilight (2026-12-12; was candle-lit at 0.5): a light violet dusk; lanterns and stalls glow gold.
    light: { ambient: sky[2]!, darkness: 0.18, colors: [candle[1]!, candle[2]!] },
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
