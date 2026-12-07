/**
 * The ♦ Wildfire (DESIGN_BIBLE §6.3, BIOME_KIT §6; the `threat` skin slot; 7♦ The Burning Ravine): the rank-7 front
 * rising from below, a wall of fire up the ravine. Frames 160×32, so four tile across the 640-px view; every tongue
 * and ember repeats on a 160-px period, so the strip is seamless sideways.
 * Clips:
 * - `lip` 4 (8 ticks each, looping): the surface: transparent above it, the fire's top on row 14 (± the tongues):
 *   tongues of torch-gold licking up 4–12 px (a spike per 8-px column, re-rolled each frame) over a cream-hot seam,
 *   the body's own heat below it so the lip sits seamlessly on `body`; embers lift off.
 * - `body` 4: the fire below the lip, tiling both ways (32 px tall): a smouldering crimson-to-maroon body with hot
 *   seams drifting up 8 px a frame.
 * - `lipGlow`, `bodyGlow`: the emissive pixels only, for an additive glow above the darkness.
 * The view does not read the `threat` slot yet (CLUBS Request #2); it draws its own placeholder front. `DIAMONDS`
 * (propkit letters). Deterministic.
 */
import type { GridSheet } from '../../../src/schema/art.ts';
import { EMISSIVE, KEY, PALETTE, Pix } from '../propkit.ts';

const W = 160;
const H = 32;
const SURF = 14;
const K = (c: string): number => KEY[c]!;
/** A deterministic hash in [0, 1). */
const hash = (n: number): number => ((Math.imul(n + 1, 0x9e3779b1) >>> 0) % 10007) / 10007;

/** One frame of the body: crimson heat with hot seams drifting upwards. */
function body(f: number): Pix {
  const p = new Pix(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const yy = (y + f * 8) % H;
      const s = Math.sin(((x + yy * 3) / W) * Math.PI * 2 * 4) + Math.sin(((x * 2 - yy * 5) / W) * Math.PI * 2 * 3);
      p.p(x, y, K(s > 1.55 ? 'Z' : s > 1.1 ? 'd' : s > -0.6 ? 'b' : 'a'));
    }
  return p;
}

/** One frame of the lip: the body from the surface down, tongues above it. */
function lip(f: number): Pix {
  const p = new Pix(W, H);
  const under = body(f);
  for (let x = 0; x < W; x++) {
    // The tongues: three sine families on the 160-px period, phased by the frame.
    const a = Math.sin(((x + f * 6) / W) * Math.PI * 2 * 5) * 3;
    const b = Math.sin(((x - f * 9) / W) * Math.PI * 2 * 8 + 1.3) * 2.5;
    const c = Math.max(0, Math.sin(((x + f * 3) / W) * Math.PI * 2 * 3 + 0.4)) * 6;
    // Flame spikes: a tongue per 8-px column, its height re-rolled each frame (20 columns: the period holds).
    const col = Math.floor(x / 8);
    const tri = 1 - Math.abs((x % 8) + 0.5 - 4) / 4;
    const spike = tri * tri * (2 + hash(col * 7 + f * 13) * 9);
    const top = Math.round(SURF - 2 - Math.max(0, a + b + c * 0.5, spike));
    for (let y = Math.max(0, top); y < H; y++) {
      const d = y - top;
      if (y >= SURF + 4) p.p(x, y, under.get(x, y));
      else p.p(x, y, K(d === 0 ? 'D' : d < 3 ? 'Z' : y >= SURF ? 'F' : 'Z'));
    }
  }
  // Embers rising off the crests (they climb 3 px a frame and wink out).
  for (let i = 0; i < 12; i++) {
    const x = Math.floor(hash(i) * W);
    const y = SURF - 6 - ((f * 3 + Math.floor(hash(i + 40) * 9)) % 10);
    if (y >= 0 && !p.get(x, y)) p.p(x, y, K(i % 3 ? 'Z' : 'F'));
  }
  return p;
}

const lips = [0, 1, 2, 3].map(lip);
const bodies = [0, 1, 2, 3].map(body);
const sheet: GridSheet = {
  id: 'diamonds-threat',
  palette: PALETTE,
  frameW: W,
  frameH: H,
  clips: {
    lip: lips.map((f) => f.rows()),
    body: bodies.map((f) => f.rows()),
    lipGlow: lips.map((f) => f.only(EMISSIVE).rows()),
    bodyGlow: bodies.map((f) => f.only(EMISSIVE).rows()),
  },
};

export default sheet;
