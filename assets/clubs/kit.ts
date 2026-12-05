/**
 * ♣ Lanternroot Hollows kit (DESIGN_BIBLE §12.2; docs/BIOME_KIT.md), the CLUBS stream's take-over of the slice's
 * `core-clubs-*` kit. Read by `npm run art:build` (`tools/art/kit.ts`). Colours: `CLUBS` only, plus the universal
 * glint on crystal tips.
 *
 * The look (P3-CL-T01): a near-black cave where light matters. The backwall is the quietest plane (two steps under
 * the terrain, its slab lips dropped so it reads as rock, not masonry); terrain is a dark body with a lit cobbled
 * rim and a teal moss lip flecked with biolume; the far planes fog toward `#141a35` and carry the cave's life
 * (cyan pinpricks far, amber lantern sparks on the mid plane where the chapel ruins would be).
 *
 * Provenance (docs/ART_SOURCES.md §3): the tileset and backwall are painted from the ramps (Gothicvania caverns as
 * reference); the far, mid and near layers are Pixel Fantasy Caves backgrounds recoloured by luminance and mirrored.
 */
import { CLUBS, UNIVERSAL } from '../../src/content/palettes.ts';
import type { BiomeArtSpec } from '../../src/schema/art.ts';

const r = CLUBS.ramps;
const v = r['void']!;
const stone = r['stone']!;
const moss = r['moss']!;
const bio = r['biolume']!;
const amber = r['amber']!;
const crystal = r['crystal']!;
const root = r['root']!;
const PFC = 'pixel-fantasy-caves';

const kit: BiomeArtSpec = {
  tileset: {
    id: 'clubs-tiles',
    top: moss,
    // 0 deepest crack · 1 seam · 2 crack · 3 the interior (a step darker than the slice's) · 4 inner rim · 5 rim · 6 pebble highlight.
    body: [v[0]!, v[1]!, v[2]!, v[3]!, stone[1]!, stone[2]!, stone[3]!],
    // Seams, base, a faint slab: no lit lips, so the wall sits back (BIBLE §12.7 planes).
    backwall: [v[0]!, v[1]!, v[1]!],
    edge: 'moss',
    texture: 'rock',
    seed: 26,
    mech: {
      id: 'clubs-mech',
      // Glowbloom bridges, mushroom caps, the moss lip's biolume flecks (glow[2]).
      glow: [moss[2]!, moss[3]!, bio[0]!, bio[1]!],
      hazard: [crystal[0]!, crystal[1]!, crystal[2]!, UNIVERSAL.ramps['glint']![0]!],
      wood: root,
      // Black water: near-black body, dark-teal flecks, a biolume surface line (a hazard reads by its glowing surface,
      // BIBLE §12.7; mech tiles sit under the darkness layer, so a lantern near the water lights it up).
      water: [v[0]!, moss[0]!, bio[0]!],
    },
  },
  backdrops: [
    // Far: the deep cavern, two colours either side of the fog, cyan life.
    { id: 'clubs-far', kind: 'import', from: [`${PFC}/background1.png`, `${PFC}/background2.png`, `${PFC}/background3.png`], colors: [v[2]!, v[3]!, stone[0]!], mirror: true, height: 480, seed: 31, pinpricks: { colors: [moss[3]!, bio[0]!, bio[1]!], count: 90 } },
    // Mid: stalactite curtains and the still pool; a few amber sparks (distant lanterns in the ruins).
    { id: 'clubs-mid', kind: 'import', from: [`${PFC}/background4b.png`], colors: [v[1]!, v[2]!, v[3]!, stone[0]!, stone[1]!], mirror: true, height: 480, seed: 32, pinpricks: { colors: [amber[2]!, amber[3]!, bio[0]!], count: 14 } },
    // Near: the darkest rock plane before gameplay.
    { id: 'clubs-near', kind: 'import', from: [`${PFC}/background4a.png`], colors: [v[0]!, v[0]!, v[1]!, v[2]!, v[3]!], mirror: true, height: 480, seed: 33 },
    // Foreground: near-black roots, a root-brown rim (scroll ≈ 1.3); kept short so they never hide a threat.
    { id: 'clubs-fg', kind: 'roots', colors: [v[0]!, root[1]!], height: 56, roughness: 0.8, seed: 34 },
    // The Ace sanctum (`sanctum-C`, BIOME_KIT §7, P3-CL-T20): a calmer crystal grotto. Three layers, no foreground
    // roots; each a step lighter and lower in contrast than its Hollows twin, the light parts tinted teal (a lit pool),
    // pale cyan crystal glints and a few warm amber ones (the sanctum's candles).
    { id: 'clubs-sanctum-far', kind: 'import', from: [`${PFC}/background1.png`, `${PFC}/background2.png`, `${PFC}/background3.png`], colors: [v[3]!, stone[0]!, stone[1]!], mirror: true, height: 480, seed: 35, pinpricks: { colors: [bio[1]!, bio[0]!, bio[0]!, moss[3]!, amber[3]!], count: 70 } },
    { id: 'clubs-sanctum-mid', kind: 'import', from: [`${PFC}/background4b.png`], colors: [v[2]!, v[3]!, stone[0]!, moss[0]!, stone[1]!], mirror: true, height: 480, seed: 36, pinpricks: { colors: [bio[1]!, bio[0]!, amber[2]!, amber[3]!], count: 28 } },
    { id: 'clubs-sanctum-near', kind: 'import', from: [`${PFC}/background4a.png`], colors: [v[1]!, v[1]!, v[2]!, v[3]!, moss[0]!], mirror: true, height: 480, seed: 37, pinpricks: { colors: [bio[0]!, bio[1]!], count: 12 } },
  ],
};

export default kit;
