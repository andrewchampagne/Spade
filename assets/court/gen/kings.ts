/**
 * The three Kings' art specs (BOSSES stream): which SpriteCook pose sheet, which suit colours (DESIGN_BIBLE §12.2–12.4,
 * `src/content/palettes.ts`), where each pose's body sits and where its windups glint, and the small pose fixes.
 * Anchors and glints are pose pixels, read off the ×4 ruler sheets. 16 colours each, the glint and the rim included.
 */
import { CLUBS, DIAMONDS, SPADES } from '../../../src/content/palettes.ts';
import { erase, grow, paste, segDist, type KingArtSpec } from './kingArt.ts';

const ramps = (p: { ramps: Readonly<Record<string, readonly string[]>> }, names?: readonly string[]): string[] =>
  Object.entries(p.ramps).filter(([k]) => !names || names.includes(k)).flatMap(([, v]) => v);
const S = SPADES.ramps;
const D = DIAMONDS.ramps;
const C = CLUBS.ramps;

/**
 * K♠ the King of the Pale Throne: a nightly ghast. A gaunt hooded wraith in an ink-black robe fraying into wisps, a
 * bone-white skull mask with crimson eyes, a thin pale-gold crown, a tall staff crowned with a pearl crescent and a
 * bronze bell. Ink on the pale cloud kingdom: the darkest thing on screen (§12.3). He floats; phase 2 his eyes blaze
 * and a violet rim of grave-light outlines him.
 */
export const PALE_ART: KingArtSpec = {
  id: 'court-king-pale-throne',
  file: 'assets/court/source/king-pale-throne.poses.png',
  ramps: ramps(SPADES, ['ink', 'shadow', 'cloud', 'pearl', 'crimson', 'bronze', 'violet']),
  colours: 12,
  keep: [S['crimson']![1]!, S['crimson']![0]!],
  anchor: { idle: 38, walk: 50, roar: 46, raise: 46, slam: 52, draw: 52, sweep: 50, cast: 40, spent: 42 },
  glint: { raise: [84, 3], draw: [6, 4], cast: [70, 3] },
  waist: 0.45,
  float: true,
  pulse: [[S['crimson']![0]!, S['crimson']![1]!], [S['pearl']![0]!, S['pearl']![1]!]],
  hot: [[S['crimson']![0]!, S['crimson']![1]!], [S['pearl']![0]!, S['pearl']![1]!]],
  rim: S['violet']![1]!,
  castPose: 'cast',
  // The ghast's motion (`ghast.ts`; the user: "more fluid and menacing"): the staff lines and eyes read off the poses.
  ghast: {
    staff: {
      idle: [[61, 0], [61, 98]],
      walk: [[81, 6], [59, 89]],
      roar: [[8, 6], [31, 72]],
      slam: [[67, 0], [78, 84]],
      draw: [[7, 6], [80, 47]],
      sweep: [[55, 48], [104, 26]],
      cast: [[71, 2], [51, 87]],
      spent: [[66, 4], [55, 84]],
    },
    rigid: [S['pearl']![0]!, S['pearl']![1]!, S['bronze']![0]!],
    eyes: {
      idle: [[41, 16], [45, 16]],
      walk: [[61, 19], [64, 19]],
      roar: [[49, 18], [52, 18]],
      raise: [[49, 31], [52, 31]],
      slam: [[61, 20], [65, 21]],
      draw: [[62, 25], [66, 25]],
      sweep: [[58, 16], [61, 16]],
      cast: [[42, 35], [46, 35]],
      spent: [[47, 21], [52, 20]],
    },
    eye: S['crimson']![0]!,
    smoke: [S['ink']![1]!, S['ink']![2]!, S['shadow']![1]!],
    echo: [S['ink']![3]!, S['shadow']![1]!],
  },
  // The generator gave his idle a second staff in the other hand: it goes (the hand with it; the sleeve stays).
  fix(p) {
    erase(p.idle, (x, y) => x <= 16 || (y >= 89 && x <= 18));
  },
};

/**
 * K♦ the Iron Oak King: a rugged, evil old warrior king in battered dark steel, a tattered crimson cloak, a spiked iron
 * crown of dull gold, a long grey beard to his belt, torch-orange eyes, a two-handed greatsword. The same size as
 * before (the user). Phase 2 his cloak darkens to blood and a torch-ember rim burns along his plate.
 */
export const OAK_ART: KingArtSpec = {
  id: 'court-king-iron-oak',
  file: 'assets/court/source/king-iron-oak.poses.png',
  ramps: ramps(DIAMONDS),
  colours: 11,
  keep: [D['torch']![0]!, D['heraldGold']![1]!, D['heraldGold']![0]!, D['steel']![3]!],
  anchor: { idle: 37, walk: 43, roar: 46, raise: 41, slam: 50, draw: 51, sweep: 44, cast: 58, spent: 55 },
  glint: { raise: [3, 3], draw: [9, 3], cast: [90, 4] },
  waist: 0.5,
  pulse: [[D['heraldGold']![0]!, D['heraldGold']![1]!]],
  hot: [[D['foliage']![0]!, D['foliage']![1]!], [D['shadow']![2]!, D['foliage']![0]!]],
  rim: D['torch']![0]!,
  castPose: 'cast',
  charge: true,
  // His walk lost the greatsword: the idle's blade and hilt go back into the rear hand.
  fix(p, find) {
    const blade = new Set([D['steel']![0]!, D['steel']![1]!, D['steel']![2]!, D['steel']![3]!].map(find));
    const hilt = new Set([D['heraldGold']![0]!, D['heraldGold']![1]!, D['bark']![1]!, D['bark']![2]!, D['bark']![0]!].map(find));
    p.walk = grow(p.walk, 0, 0, 22, 0);
    paste(p.idle, p.walk, -2, 0, (x, y, v) => (segDist(x, y, [27, 64], [81, 89]) <= 2.3 && blade.has(v)) || (segDist(x, y, [2, 54], [28, 64]) <= 2.6 && (hilt.has(v) || blade.has(v))));
  },
};

/**
 * K♣ the King Beneath: a towering cave monster of indigo stone and roots, a mane of cyan crystals and glowing caps on
 * his back, violet shards, a crown of amber lanterns grown into his brow, a cyan heart-light cracking through his
 * chest, huge clawed fists (§12.2: a light creature in the dark). Phase 2 the crystals blaze and a cyan rim lights him
 * in the dark room.
 */
export const BENEATH_ART: KingArtSpec = {
  id: 'court-king-beneath',
  file: 'assets/court/source/king-beneath.poses.png',
  ramps: ramps(CLUBS),
  colours: 11,
  keep: [C['biolume']![0]!, C['biolume']![1]!, C['amber']![2]!, C['amber']![3]!],
  anchor: { idle: 40, walk: 46, roar: 58, raise: 46, slam: 48, draw: 52, sweep: 44, cast: 49, spent: 44 },
  glint: { raise: [78, 3], draw: [5, 46], cast: [54, 12] },
  waist: 0.45,
  pulse: [[C['moss']![2]!, C['biolume']![0]!], [C['amber']![2]!, C['amber']![3]!]],
  hot: [[C['moss']![1]!, C['moss']![2]!], [C['moss']![2]!, C['biolume']![0]!], [C['biolume']![0]!, C['biolume']![1]!], [C['amber']![2]!, C['amber']![3]!]],
  rim: C['biolume']![0]!,
  castPose: 'cast',
};
