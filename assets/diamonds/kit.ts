/**
 * ♦ Crimson Weald kit (DESIGN_BIBLE §12.4; docs/BIOME_KIT.md), read by `npm run art:build` (`tools/art/kit.ts`).
 * Colours: `DIAMONDS` only.
 *
 * The look (P3-DI-T11): a blood-maroon forest at dusk. The backwall is the quietest plane (near-black maroon, no lit
 * lips); terrain is dark earth (bark browns) under a crimson leaf-litter lip flecked with rose-gold (fallen petals);
 * the far plane is a dark treeline against a crimson dusk, the mid plane a colonnade of trunks (it reads as the ruined
 * castle arcades of §12.4), the near plane the darkest trees, fogged toward `#3a0e18`; in front, near-black thorns
 * (scroll ≈ 1.3) with a dark-maroon rim.
 *
 * Provenance (assets/source/README.md): the tileset and backwall are painted from the ramps; the far, mid and near
 * layers are "Free Pixel Art Forest" (Eder Muniz) background layers recoloured by luminance and mirrored. §12.4's
 * "ruined castle walls with banners" has no source layer; the mid plane's trunk arcades stand in for them.
 */
import { DIAMONDS } from '../../src/content/palettes.ts';
import type { BiomeArtSpec } from '../../src/schema/art.ts';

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
  // Each forest layer has only a few flat source colours, so `colors` is a lookup by luminance bucket (lo → hi in
  // `colors.length` equal steps): the comments name the bucket each source colour lands in; the others are never hit.
  // Aerial perspective: the farther the plane, the nearer its colours sit to the fog (`#3a0e18`) and the dusk.
  backdrops: [
    // Far: the dusk and the distant treeline. Buckets: 0 the far forest floor · 2 the treeline (the fog colour) ·
    // 3 the sky above the trees · 4 the dusk glow between the trunks.
    { id: 'diamonds-far', kind: 'import', from: [L('0011_0'), L('0009_2')], colors: [sh[1]!, sh[1]!, sh[2]!, leaf[0]!, leaf[1]!], mirror: true, height: 360, seed: 41, pinpricks: { colors: [rose[0]!, leaf[2]!, rose[2]!], count: 36 } },
    // Mid: two ranks of trunks (they read as the ruined arcades of §12.4), crimson leaf flecks, a few torch sparks
    // where the castle would be. Buckets: 0 the nearer trunks · 1 the farther ones · 2 and 5 leaves · 7 highlights.
    { id: 'diamonds-mid', kind: 'import', from: [L('0008_3'), L('0006_4')], colors: [sh[1]!, sh[2]!, leaf[0]!, leaf[0]!, leaf[0]!, leaf[0]!, leaf[1]!, leaf[1]!], mirror: true, height: 360, seed: 42, pinpricks: { colors: [torch[0]!, rose[0]!], count: 10 } },
    // Near: the darkest trees and the canopy before gameplay. Buckets: 0 the front trees · 1 the second rank ·
    // 2 leaves · 4 and 5 bark · 8 the lit leaf tips.
    { id: 'diamonds-near', kind: 'import', from: [L('0005_5'), L('0003_6')], colors: [sh[0]!, sh[1]!, leaf[0]!, leaf[0]!, bark[1]!, bark[1]!, bark[1]!, leaf[1]!, leaf[1]!], mirror: true, height: 360, seed: 43 },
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

export default kit;
