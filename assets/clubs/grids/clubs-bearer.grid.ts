/**
 * The ♣ Pip-Bearer's seal (DESIGN_BIBLE §6.2, BIOME_KIT §6; the `bearer` skin slot): the pip seal as a Glowmite or
 * Wisp carries it, a lamplighter's cage lantern strapped to its back with root cord, a glowing ♣ seal-shard inside.
 * Readable at a glance while the creature runs: a warm brass box with a cyan ♣ on dark glass, on top of a cyan body.
 * 12×16 frames (the framework seal's size), the harness on the bottom rows (it overlaps the carrier's back: the view
 * draws the seal at the actor's top + 4 px, origin bottom-centre).
 * Clips: carry 4 (the shard breathes: lit, a glint at its heart, lit, half-lit), cower 2 (it gutters to a dim ♣ and
 * flares while the carrier shivers). 11 colours: `CLUBS` void, root, amber, biolume + the glint.
 * The view does not read the `bearer` slot yet (Request #2): this sheet waits for Phase 4.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Pix } from '../../core/gridkit.ts';

const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 0), c('void', 2), c('root', 1), c('root', 2), c('amber', 0), c('amber', 1), c('amber', 2),
  c('amber', 3), c('biolume', 0), c('biolume', 1), UNIVERSAL.ramps['glint']![0]!,
];
/** o outline · d dark glass · r R root cord · a A Y brass (shade, mid, lit) · h hot amber · b w ♣ shard (dim, lit) · g glint. */
const K: Record<string, number> = { o: 1, d: 2, r: 3, R: 4, a: 5, A: 6, Y: 7, h: 8, b: 9, w: 10, g: 11 };

/** The lantern: ring, cap, cage (brass bars), base, and the harness splaying onto the carrier's back. */
const CAGE = `
....oooo....
....oYho....
..oooooooo..
.oaAYYYYAao.
.oooooooooo.
.oA......Ao.
.oA......Ao.
.oA......Ao.
.oA......Ao.
.oA......Ao.
.oA......Ao.
.oA......Ao.
.oaaaaaaaao.
..oooooooo..
.oRro..orRo.
oRro....orRo`;

/** The ♣ shard in the cage's 6×7 window (rows 5–11): top lobe, notched side lobes, stem and foot on dark glass. */
const SHARD = {
  lit: `
dddddd
ddwwdd
dwwwwd
wdwwdw
wwwwww
ddwwdd
dwwwwd`,
  glint: `
dddddd
ddwwdd
dwggwd
wdggdw
wwwwww
ddwwdd
dwwwwd`,
  half: `
dddddd
ddwwdd
dwbbwd
bdbbdb
bbwwbb
ddbbdd
dbbbbd`,
  dim: `
dddddd
ddbbdd
dbbbbd
bdbbdb
bbbbbb
ddbbdd
dbbbbd`,
};

const frame = (shard: string): Pix => new Pix(12, 16).art(0, 0, CAGE, K).art(3, 5, shard, K);

const sheet: GridSheet = {
  id: 'clubs-bearer',
  palette,
  frameW: 12,
  frameH: 16,
  clips: {
    carry: [frame(SHARD.lit), frame(SHARD.glint), frame(SHARD.lit), frame(SHARD.half)].map((p) => p.rows()),
    cower: [frame(SHARD.dim), frame(SHARD.glint)].map((p) => p.rows()),
  },
};

export default sheet;
