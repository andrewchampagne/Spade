/**
 * ♦ Crimson Weald kit (DESIGN_BIBLE §12.4; docs/BIOME_KIT.md), read by `npm run art:build` (`tools/art/kit.ts`).
 * Colours: `DIAMONDS` only.
 *
 * The look (P3-DI-T11, T24): a blood-maroon forest at dusk under a castle. The backwall is the quietest plane
 * (near-black maroon, no lit lips); terrain is dark earth (bark browns) under a crimson leaf-litter lip flecked with
 * rose-gold (fallen petals). The three parallax planes are painted new by `backdrops.ts` (T24; the user, 2026-12-07:
 * "choose a nice cool looking background"): far, a crimson dusk with a great rose-gold moon and the castle on its crag;
 * mid, the ruined curtain wall with its heraldic banners (§12.4's "ruined castle walls with banners"); near, the dark
 * trunks, crimson canopy and shafts of light. In front, near-black thorns (scroll ≈ 1.3) with a dark-maroon rim.
 *
 * Provenance (assets/source/README.md): the tileset, backwall and the three Weald planes are painted from the ramps;
 * only the Ace sanctum's planes are "Free Pixel Art Forest" (Eder Muniz) background layers recoloured by luminance and
 * mirrored.
 */
import { fileURLToPath } from 'node:url';
import { DIAMONDS } from '../../src/content/palettes.ts';
import type { BiomeArtSpec } from '../../src/schema/art.ts';
import { paintWealdBackdrops } from './backdrops.ts';

const r = DIAMONDS.ramps;
const sh = r['shadow']!;
const leaf = r['foliage']!;
const bark = r['bark']!;
const rose = r['roseGold']!;
const torch = r['torch']!;
const FOREST = 'free-pixel-art-forest/Free Pixel Art Forest/PNG/Background layers';
const L = (n: string): string => `${FOREST}/Layer_${n}.png`;

const kit: BiomeArtSpec = {
  tileset: {
    id: 'diamonds-tiles',
    // The leaf-litter lip: crimson leaves, the brightest a step under rose-gold so the lip reads, not glows.
    top: leaf,
    // 0 deepest crack · 1 seam · 2 crack (maroon) · 3 the interior (dark earth) · 4 inner rim · 5 rim · 6 pebble.
    body: [sh[0]!, sh[1]!, sh[2]!, bark[0]!, bark[1]!, bark[2]!, bark[3]!],
    // Seams, base, a faint slab: the wall sits back (BIBLE §12.7 planes).
    backwall: [sh[0]!, sh[1]!, sh[1]!],
    edge: 'leaf',
    texture: 'rock',
    seed: 41,
    mech: {
      id: 'diamonds-mech',
      // Rose-gold petals on the leaf lip (glow[2]) and any lit accent.
      glow: [leaf[2]!, leaf[3]!, rose[2]!, rose[1]!],
      // Brambles: dark thorny stems, crimson barbs, a pale rose-gold tip that reads as sharp.
      hazard: [bark[0]!, bark[2]!, leaf[2]!, rose[1]!],
      // One-way planks, vines, gates: weathered oak.
      wood: bark,
      // The blood bog: a near-black body, dark-maroon swirls, a crimson surface line (BIBLE §12.7: a hazard reads by
      // its surface).
      water: [sh[1]!, leaf[0]!, leaf[3]!],
    },
  },
  // The far, mid and near planes are painted by `backdrops.ts` (below); the sanctum's planes import the forest pack:
  // each of its layers has only a few flat source colours, so `colors` is a lookup by luminance bucket (lo → hi in
  // `colors.length` equal steps).
  backdrops: [
    // Foreground: near-black thorns, a dark-maroon rim; short so they never hide a threat.
    { id: 'diamonds-fg', kind: 'roots', colors: [sh[0]!, leaf[0]!], height: 52, roughness: 0.9, seed: 44 },
    // The Ace sanctum (`sanctum-D`, BIOME_KIT §7): a crimson shrine under rose-gold leaves. The same three planes, each a
    // step lighter and calmer: a rose-gold glow between the far trunks (the shrine's light), rose-gold leaf flecks on
    // the mid and near trees, no foreground thorns.
    { id: 'diamonds-sanctum-far', kind: 'import', from: [L('0011_0'), L('0009_2')], colors: [sh[2]!, sh[2]!, leaf[0]!, leaf[1]!, rose[0]!], mirror: true, height: 360, seed: 45, pinpricks: { colors: [rose[1]!, rose[2]!], count: 40 } },
    { id: 'diamonds-sanctum-mid', kind: 'import', from: [L('0008_3'), L('0006_4')], colors: [sh[2]!, leaf[0]!, rose[0]!, rose[0]!, rose[0]!, rose[2]!, rose[1]!, rose[1]!], mirror: true, height: 360, seed: 46, pinpricks: { colors: [rose[1]!, torch[0]!], count: 24 } },
    { id: 'diamonds-sanctum-near', kind: 'import', from: [L('0005_5'), L('0003_6')], colors: [sh[1]!, sh[2]!, rose[0]!, rose[0]!, bark[1]!, bark[1]!, bark[1]!, rose[2]!, rose[2]!], mirror: true, height: 360, seed: 47 },
  ],
};

// `art:build` imports this kit: paint the Weald's own planes into the atlas beside the kit's sheets (only then, so a
// test importing the kit writes nothing).
if (process.argv.some((a) => /art-build/.test(a))) for (const f of paintWealdBackdrops(fileURLToPath(new URL('./atlas', import.meta.url)))) console.log(`art:build: ${f}`);

export default kit;
