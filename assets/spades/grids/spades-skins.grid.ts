/**
 * ♠ mechanic skins (docs/BIOME_KIT.md §2, DESIGN_BIBLE §12.3, §12.7): 16×16 tiles, one clip per `SkinSlot`, for when
 * the view reads `BiomeDef.skins` beyond decor and lanterns (CLUBS Request #2; today the mech tiles come from the
 * generated `spades-cloud-mech`). Sliced from that same painter (`paintMech` in `assets/spades/tiles.ts`), so nothing
 * changes look when Phase 4 switches to the skins; only the loops and variants are new. `SPADES` colours:
 * - `oneway` pearl-stone slabs on bronze brackets (2 variants that join seamlessly: the painter's two pins; one
 *   bracket at the middle and a fresh run of flecks);
 * - `spikes` ink thorns with crimson-white tips; frames up/down/left/right (`TileMap.spikeDir`: 0 floor, 1 ceiling,
 *   2 left wall, 3 right wall), the painter's four turns;
 * - `crumble` the dissolving cloud (`-`): a lighter, wispier puff than the terrain; rest and shaking (it frays);
 * - `liquid` the ink mire (`~`): surface (a broken violet sheen line on the ink) and deep (the ink and its ripples,
 *   no sheen) + `liquidGlow` (the sheen, so the hazard reads by its surface);
 * - `updraft` (`&`) the column of rising air: pale pearl streaks with gold heads, 4 frames rising 4 px each (a seamless
 *   loop up a stack of cells).
 * No `vine` or `rope` in ♠ (the user: no ropes anywhere). To fit 16 colours, two near-twin steps are merged: the
 * thorns' shaded side `ink` 1 → `ink` 0, the puff's under-edge `cloud` 0 → `cloud` 1.
 */
import { SPADES } from '../../../src/content/palettes.ts';
import { MECH } from '../../../src/phaser/placeholderArt.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';
import { paintMech } from '../tiles.ts';

const S = 16;
const r = SPADES.ramps;
const ink = r['ink']!;
const cl = r['cloud']!;
const pe = r['pearl']!;
const bz = r['bronze']!;
const cr = r['crimson']!;
const vi = r['violet']!;
const palette = [
  '#000000', ink[0]!, ink[2]!, ink[3]!, cr[0]!, cr[1]!, pe[0]!, pe[1]!, pe[2]!, bz[0]!, bz[1]!, cl[1]!, cl[2]!, cl[3]!, cl[4]!,
  vi[0]!, vi[1]!,
];
const MERGE: Readonly<Record<string, string>> = { [ink[1]!]: ink[0]!, [cl[0]!]: cl[1]! };
const INDEX = new Map(palette.map((c, i) => [c.toLowerCase(), i]));
const EMISSIVE = new Set([INDEX.get(vi[0]!)!, INDEX.get(vi[1]!)!]);

const mech = paintMech();
const hex = (n: number): string => n.toString(16).padStart(2, '0');

/** Cell `i` of the painter's `MECH` sheet as a palette-indexed tile (fails loudly on a colour outside the palette). */
function cell(i: number): Pix {
  const p = new Pix(S, S);
  const ox = (i % 8) * S;
  const oy = Math.floor(i / 8) * S;
  const d = mech.png.data;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const k = ((oy + y) * mech.w + ox + x) * 4;
      if (d[k + 3] === 0) continue;
      const c = `#${hex(d[k]!)}${hex(d[k + 1]!)}${hex(d[k + 2]!)}`;
      const idx = INDEX.get((MERGE[c] ?? c).toLowerCase());
      if (idx === undefined) throw new Error(`spades-skins: painter colour ${c} (mech cell ${i}) is not in the palette`);
      p.p(x, y, idx);
    }
  return p;
}

// One-way: the painter's slab; the variant moves the pins to one bracket in the middle and re-rolls the flecks.
const slab = cell(MECH.oneway);
const slab2 = slab.clone();
const [P0, P1, P2, B0, B1] = [pe[0]!, pe[1]!, pe[2]!, bz[0]!, bz[1]!].map((c) => INDEX.get(c)!);
for (const x of [3, 12]) slab2.p(x, 5, 0).p(x, 6, 0);
for (let x = 1; x < S; x++) slab2.p(x, 2, x % 5 === 2 || x % 7 === 4 ? P0! : P1!);
slab2.p(8, 3, P1!).p(5, 3, P0!).p(0, 1, P2!);
slab2.r(6, 5, 4, 1, B1!).p(7, 6, B0!).p(8, 6, B0!);
const oneway = [slab, slab2];

const spikes = [MECH.spikeUp, MECH.spikeDown, MECH.spikeLeft, MECH.spikeRight].map(cell);
const crumble = [cell(MECH.crumble), cell(MECH.crumbleShake)];

// The mire: the painter's surface; the deep cell is the same ink with the sheen rows turned to ink.
const surface = cell(MECH.liquid);
const deep = surface.clone();
for (let y = 0; y < 2; y++) for (let x = 0; x < S; x++) if (EMISSIVE.has(deep.get(x, y))) deep.p(x, y, INDEX.get(ink[0]!)!);
const liquid = [surface, deep];

// The updraft: the painter's streaks wrap on 16 px, so rolling the cell up 4 px a frame loops seamlessly.
const draft = cell(MECH.updraft);
const roll = (p: Pix, dy: number): Pix => {
  const o = new Pix(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) o.p(x, y, p.get(x, (y + dy) % S));
  return o;
};
const updraft = [0, 4, 8, 12].map((dy) => roll(draft, dy));

const sheet: GridSheet = {
  id: 'spades-skins',
  palette,
  frameW: S,
  frameH: S,
  clips: {
    oneway: oneway.map((p) => p.rows()),
    spikes: spikes.map((p) => p.rows()),
    crumble: crumble.map((p) => p.rows()),
    liquid: liquid.map((p) => p.rows()),
    liquidGlow: liquid.map((p) => p.only(EMISSIVE).rows()),
    updraft: updraft.map((p) => p.rows()),
  },
};

export default sheet;
