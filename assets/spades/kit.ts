/**
 * ♠ Pale Firmament kit (DESIGN_BIBLE §12.3; docs/BIOME_KIT.md), read by `npm run art:build` (`tools/art/kit.ts`).
 * Colours: `SPADES` only. Texture plan: progress/P3-SPADES.md.
 *
 * - The biome's own terrain (`spades-cloud-tiles` + `spades-cloud-mech`) and its four planes (`spades-far`, `-mid`,
 *   `-near`, `-fg`) are painted by `tiles.ts` and `backdrops.ts` (below): the shared painter draws rock, and the
 *   Firmament is cloud under an overcast sky.
 * - The spec here feeds the shared painter: `spades-tiles` (+ `spades-mech`), a pearl-stone masonry set with a
 *   cream lip, kept for the cloud temple of the Ace sanctum (`sanctum-S`, BIOME_KIT §7), whose three calm planes
 *   (`spades-sanctum-far`, `-mid`, `-near`) `backdrops.ts` paints too.
 *
 * Provenance: the terrain, decor and lantern are painted from the ramps; the backdrops remap sample-pack art
 * (`backdrops.ts`; docs/ART_SOURCES.md §3).
 */
import { fileURLToPath } from 'node:url';
import { SPADES } from '../../src/content/palettes.ts';
import type { BiomeArtSpec } from '../../src/schema/art.ts';
import { paintFirmamentBackdrops, paintSanctumBackdrops } from './backdrops.ts';
import { paintCloudTerrain } from './tiles.ts';

const r = SPADES.ramps;
const cloud = r['cloud']!;
const shadow = r['shadow']!;
const pearl = r['pearl']!;
const bronze = r['bronze']!;
const ink = r['ink']!;

const kit: BiomeArtSpec = {
  tileset: {
    id: 'spades-tiles',
    // The temple's floors: a cream pearl lip over pale violet ashlar.
    top: [pearl[0]!, pearl[1]!, pearl[2]!, cloud[4]!],
    body: [shadow[0]!, shadow[1]!, shadow[2]!, cloud[0]!, cloud[1]!, cloud[2]!, cloud[3]!],
    backwall: [shadow[1]!, shadow[2]!, cloud[0]!],
    edge: 'stone',
    texture: 'brick',
    seed: 61,
    mech: {
      id: 'spades-mech',
      glow: [pearl[1]!, pearl[2]!, cloud[4]!, cloud[3]!],
      hazard: [ink[0]!, ink[2]!, ink[3]!, r['crimson']![1]!],
      wood: [bronze[0]!, bronze[1]!, pearl[1]!, pearl[2]!],
      water: [ink[0]!, ink[2]!, r['violet']![1]!],
    },
  },
  backdrops: [],
};

// `art:build` imports this kit: paint the Firmament's terrain and planes into the atlas beside the kit's sheets (only
// then, so a test importing the kit writes nothing).
if (process.argv.some((a) => /art-build/.test(a))) {
  const out = fileURLToPath(new URL('./atlas', import.meta.url));
  for (const f of [...paintCloudTerrain(out), ...paintFirmamentBackdrops(out), ...paintSanctumBackdrops(out)]) console.log(`art:build: ${f}`);
}

export default kit;
