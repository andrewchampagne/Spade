/**
 * The slice's ♣ Lanternroot Hollows kit (DESIGN_BIBLE §12.2), held in `core` until the CLUBS stream takes it over
 * (keys `core-clubs-*`, so a stream's own `clubs-*` sheets never collide). Read by `npm run art:build`
 * (`tools/art/kit.ts`). Colours: `CLUBS` only (plus the universal glint on crystal tips).
 *
 * Provenance (docs/ART_SOURCES.md §3): the tileset is painted from the ramps with the Gothicvania caverns tiles as
 * reference (cobbled rims, a dark quiet interior); the far, mid and near layers are Pixel Fantasy Caves backgrounds
 * recoloured by luminance onto fogged `CLUBS` ramps and mirrored for a seamless wrap, plus cyan pinpricks.
 */
import { CLUBS, UNIVERSAL } from '../../src/content/palettes.ts';
import type { BiomeArtSpec } from '../../src/schema/art.ts';

const r = CLUBS.ramps;
const v = r['void']!;
const stone = r['stone']!;
const moss = r['moss']!;
const bio = r['biolume']!;
const crystal = r['crystal']!;
const root = r['root']!;
const PFC = 'pixel-fantasy-caves';

const kit: BiomeArtSpec = {
  tileset: {
    id: 'core-clubs-tiles',
    top: moss,
    // 0 deepest crack · 1–2 dark seams · 3 the interior · 4 inner rim · 5 rim · 6 pebble highlight.
    body: [v[0]!, v[2]!, v[3]!, stone[0]!, stone[1]!, stone[2]!, stone[3]!],
    backwall: [v[0]!, v[1]!, v[2]!, v[3]!],
    edge: 'moss',
    texture: 'rock',
    seed: 4,
    mech: {
      id: 'core-clubs-mech',
      glow: [moss[2]!, moss[3]!, bio[0]!, bio[1]!],
      hazard: [crystal[0]!, crystal[1]!, crystal[2]!, UNIVERSAL.ramps['glint']![0]!],
      wood: root,
      water: [v[0]!, v[1]!, moss[0]!],
    },
  },
  backdrops: [
    // Far: the deep cavern in fog, low contrast, cyan pinpricks of distant life.
    { id: 'core-clubs-far', kind: 'import', from: [`${PFC}/background1.png`, `${PFC}/background2.png`, `${PFC}/background3.png`], colors: [v[1]!, v[2]!, v[3]!], mirror: true, height: 480, seed: 11, pinpricks: { colors: [moss[2]!, bio[0]!], count: 70 } },
    // Mid: stalactite curtains and a still pool.
    { id: 'core-clubs-mid', kind: 'import', from: [`${PFC}/background4b.png`], colors: [v[0]!, v[1]!, v[2]!, v[3]!, stone[0]!], mirror: true, height: 480, seed: 12, pinpricks: { colors: [bio[0]!], count: 18 } },
    // Near: the darkest rock plane before gameplay.
    { id: 'core-clubs-near', kind: 'import', from: [`${PFC}/background4a.png`], colors: [v[0]!, v[0]!, v[1]!, v[2]!, stone[0]!], mirror: true, height: 480, seed: 13 },
    // Foreground: near-black roots hanging from the card's ceiling (scroll ≈ 1.3).
    { id: 'core-clubs-fg', kind: 'roots', colors: [v[0]!, root[0]!], height: 72, roughness: 1, seed: 14 },
  ],
};

export default kit;
