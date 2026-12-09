/**
 * ♥ The Heartwood kit (P3-HE-T02; the user, 2026-12-09: "the terrain is mostly flat and trees are in the background in
 * an overwhelming masterpiece"), read by `npm run art:build` (`tools/art/kit.ts`). Colours: `HEARTS` only.
 *
 * The look: an ancient forest of colossal trees at sunset (progress/P3-HEARTS.md, "The look"). The terrain is the
 * darkest plane in front: dark earth (maroon-brown, violet cracks, a few pale-wood pebbles) under a bright autumn leaf
 * litter (rust → orange), so the floor's lip is the line the eye runs along. The backwall is the quietest plane
 * (near-black violet). Mechanics: bramble spikes (dark stems, rust barbs, a gold tip that reads sharp), fallen-log
 * planks and gates in weathered wood, a dark pool with a rose surface line. The five parallax planes are painted new by
 * `backdrops.ts`. Drawn new: no sample-pack source.
 */
import { fileURLToPath } from 'node:url';
import { HEARTS } from '../../src/content/palettes.ts';
import type { BiomeArtSpec } from '../../src/schema/art.ts';
import { paintHeartwoodBackdrops } from './backdrops.ts';

const r = HEARTS.ramps;
const violet = r['violet']!;
const rock = r['rock']!;
const sky = r['sky']!;
const ember = r['ember']!;
const wood = r['wood']!;

const kit: BiomeArtSpec = {
  tileset: {
    id: 'hearts-tiles',
    // The leaf litter: maroon → rust → orange → bright orange (the lip's top row).
    top: [rock[2]!, rock[3]!, rock[4]!, ember[0]!],
    // 0 deepest crack · 1 seam · 2 crack (violet) · 3 the interior (dark earth) · 4 inner rim · 5 rim · 6 pebble.
    body: [violet[0]!, rock[0]!, violet[1]!, rock[1]!, wood[0]!, rock[2]!, wood[1]!],
    // Seams, base, a faint slab: the wall sits back.
    backwall: [violet[0]!, rock[0]!, rock[0]!],
    edge: 'leaf',
    texture: 'rock',
    seed: 61,
    mech: {
      id: 'hearts-mech',
      // Gold glints in the litter and any lit accent.
      glow: [rock[4]!, ember[0]!, ember[1]!, sky[5]!],
      // Brambles: dark stems, maroon and rust barbs, a gold tip that reads as sharp.
      hazard: [violet[0]!, rock[1]!, rock[3]!, ember[1]!],
      // Fallen-log planks, vines, gates: weathered wood.
      wood: [rock[0]!, wood[0]!, wood[1]!, rock[3]!],
      // A dark pool, plum swirls, a rose surface line.
      water: [violet[0]!, sky[1]!, sky[3]!],
    },
  },
  // The planes are painted by `backdrops.ts` (below), not generated from specs.
  backdrops: [],
};

// `art:build` imports this kit: paint the Heartwood's planes into the atlas beside the kit's sheets (only then, so a
// test importing the kit writes nothing).
if (process.argv.some((a) => /art-build/.test(a))) for (const f of paintHeartwoodBackdrops(fileURLToPath(new URL('./atlas', import.meta.url)))) console.log(`art:build: ${f}`);

export default kit;
