/**
 * The Void kit (DESIGN_BIBLE §12.6, §15; docs/BIOME_KIT.md), read by `npm run art:build` (`tools/art/kit.ts`).
 * Colours: `VOID` only.
 *
 * - The terrain the biome uses (`void-tiles` + `void-mech`: black card stock edged in gilt, a card-back lattice, the
 *   void-fire sea) is painted by `tiles.ts`. The shared painter runs on the spec below first (same ids, a gilt-edged
 *   void rock); `tiles.ts` then overwrites both sheets when the build finishes (`beforeExit`), so the card stock wins
 *   whatever order the packs run in.
 * - No parallax planes: the Void and God arenas paint their own sky (`src/content/void/arena/`), like the King rooms.
 *
 * Provenance: everything is painted from the ramps (no sample-pack imports).
 */
import { fileURLToPath } from 'node:url';
import { VOID } from '../../src/content/palettes.ts';
import type { BiomeArtSpec } from '../../src/schema/art.ts';
import { paintVoidTerrain } from './tiles.ts';

const r = VOID.ramps;
const v = r['void']!;
const g = r['goldEdge']!;
const f = r['voidFire']!;

const kit: BiomeArtSpec = {
  tileset: {
    id: 'void-tiles',
    // The shared painter reads top[0…3] and body[0…6] (dark → light).
    top: [v[3]!, g[0]!, g[1]!, g[2]!],
    body: [v[0]!, v[0]!, v[1]!, v[1]!, v[2]!, v[2]!, v[3]!],
    backwall: [v[0]!, v[1]!, v[2]!],
    edge: 'gilt',
    texture: 'void',
    seed: 83,
    mech: {
      id: 'void-mech',
      glow: [g[0]!, g[1]!, g[2]!, f[2]!],
      hazard: [v[3]!, v[4]!, f[1]!, f[2]!],
      wood: [v[1]!, g[0]!, g[1]!, g[2]!],
      water: [v[2]!, f[0]!, f[1]!],
    },
  },
  backdrops: [],
};

// `art:build` imports this kit: paint the card-stock terrain once the shared painter is done (only then, so a test
// importing the kit writes nothing).
if (process.argv.some((a) => /art-build/.test(a))) {
  const out = fileURLToPath(new URL('./atlas', import.meta.url));
  process.once('beforeExit', () => {
    for (const file of paintVoidTerrain(out)) console.log(`art:build: ${file}`);
  });
}

export default kit;
