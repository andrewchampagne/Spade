/**
 * The ♣ Rising Dark (DESIGN_BIBLE §6.3 "a flood of ink-black water with cyan eyes"; BIOME_KIT §6; the `threat` skin
 * slot): the rank-7 front that rises from below. Frames 160×32, so four tile across the 640-px view; every wave,
 * claw and mote repeats on a 160-px period, so the strip is seamless sideways.
 * Clips:
 * - `lip` 4 (8 ticks each, looping): the surface. Transparent above it; the waterline sits on row 14 (± 3 px of
 *   swell), lit from inside: a cyan tip (pale at the crests), a teal sheen 4 px deep, then the ink body to the bottom
 *   row. Root-shadow claws (ink with a teal rim and a pale tip) reach up out of it and sink back; cyan eyes open in
 *   pairs just under the surface and blink; motes rise off it and fade.
 * - `body` 4: the ink below the lip, tiling both ways (32 px tall): faint swirls and deep motes rising 8 px a frame.
 * - `lipGlow`, `bodyGlow`: the emissive pixels only (cyan tip, eyes, motes), additive above the darkness.
 * The view draws the lip with its row 14 on the front's surface and the body below it to the level's bottom edge.
 * The view does not read the `threat` slot yet (Request #2); it draws its own placeholder front.
 * 10 colours: `CLUBS` void, moss, biolume, root. Drawn new.
 */
import { CLUBS } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { h, Pix } from '../../core/gridkit.ts';

const W = 160;
const H = 32;
const SURF = 14;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 0), c('void', 1), c('void', 2), c('root', 0), c('moss', 0), c('moss', 1), c('moss', 2),
  c('biolume', 0), c('biolume', 1),
];
/** Ink body, swirl, swirl highlight, root-shadow, sheen (deep, mid, lit), cyan, pale cyan. */
const INK = 1;
const SWIRL = 2;
const SWIRL_HI = 3;
const ROOT = 4;
const SHEEN_D = 5;
const SHEEN_M = 6;
const SHEEN_L = 7;
const CYAN = 8;
const PALE = 9;
const EMISSIVE: ReadonlySet<number> = new Set([CYAN, PALE]);
const TAU = Math.PI * 2;

/** The waterline at column x in frame k: a slow swell (160 px) and a quick chop (32 px), out of phase. */
function surf(x: number, k: number): number {
  const ph = (TAU * k) / 4;
  return Math.round(SURF + 2 * Math.sin((TAU * x) / W + ph) + Math.sin((TAU * x) / 32 - 2 * ph));
}

/** A wrapped column (the strip tiles sideways). */
const wx = (x: number): number => ((x % W) + W) % W;

/** Faint ink swirls: short horizontal strokes, a lighter fleck on some. Seeded, static. */
function swirls(p: Pix, y0: number, y1: number, n: number, seed: number): void {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(h(seed, i, 1) * W);
    const y = y0 + Math.floor(h(seed, i, 2) * (y1 - y0));
    const len = 3 + Math.floor(h(seed, i, 3) * 7);
    for (let d = 0; d < len; d++) p.p(wx(x + d), y + (d > len / 2 && h(seed, i, 4) > 0.5 ? 1 : 0), SWIRL);
    if (h(seed, i, 5) > 0.6) p.p(wx(x + 1), y, SWIRL_HI);
  }
}

/** Root-shadow claws: x, max height, curl (px of lean at the tip), phase. */
const CLAWS: readonly (readonly [number, number, number, number])[] = [
  [22, 11, 3, 0],
  [71, 8, -2, 2],
  [118, 12, -3, 1],
  [146, 6, 2, 3],
];
/** Reach per frame (0–1 of max height): up, up, sinking, low. */
const REACH = [0.55, 1, 0.75, 0.3];

function claw(p: Pix, k: number, [x0, hmax, curl, phase]: readonly [number, number, number, number]): void {
  const reach = REACH[(k + phase) % 4]!;
  const ht = Math.max(2, Math.round(hmax * reach));
  const base = surf(x0, k) + 1;
  for (let t = 0; t < ht; t++) {
    const f = t / hmax;
    const x = x0 + Math.round(curl * f * f);
    const y = base - t;
    const w = t < ht * 0.35 ? 3 : t < ht * 0.75 ? 2 : 1;
    const left = x - (w >> 1);
    for (let d = 0; d < w; d++) p.p(wx(left + d), y, ROOT);
    // The surface lights it from below: a teal rim on the side it leans away from.
    p.p(wx(curl >= 0 ? left - 1 : left + w), y, t < ht - 1 ? SHEEN_D : SHEEN_M);
  }
  const tipX = x0 + Math.round(curl * (ht / hmax) ** 2);
  const tipY = base - ht;
  if (reach >= 0.75) {
    // A reaching claw splits into two hooked fingers with pale tips.
    p.p(wx(tipX - 1), tipY, ROOT).p(wx(tipX + 1), tipY, ROOT);
    p.p(wx(tipX - 1), tipY - 1, CYAN).p(wx(tipX + 1), tipY - 1, CYAN);
  } else {
    p.p(wx(tipX), tipY, SHEEN_M);
  }
}

/** Eye pairs under the surface: x, depth below the waterline, the frame they blink shut. */
const EYES: readonly (readonly [number, number, number])[] = [
  [40, 6, 3],
  [93, 9, 1],
  [133, 5, 2],
];

function lip(k: number): Pix {
  const p = new Pix(W, H);
  for (let x = 0; x < W; x++) {
    const s = surf(x, k);
    const crest = s <= surf(wx(x - 1), k) && s <= surf(wx(x + 1), k) && s <= SURF - 2;
    p.p(x, s, crest ? PALE : CYAN);
    p.p(x, s + 1, SHEEN_L);
    p.p(x, s + 2, SHEEN_M);
    p.r(x, s + 3, 1, 2, SHEEN_D);
    p.r(x, s + 5, 1, H - s - 5, INK);
    // Spray: a droplet thrown off a crest now and then.
    if (crest && h(x, k, 7) > 0.88) p.p(x, s - 2, CYAN);
  }
  swirls(p, SURF + 7, H, 10, 11 + k);
  for (const cl of CLAWS) claw(p, k, cl);
  for (const [x, d, shut] of EYES) {
    const y = surf(x, k) + d;
    if (k === shut) {
      p.r(x, y, 2, 1, SHEEN_D).r(x + 4, y, 2, 1, SHEEN_D);
    } else {
      p.r(x, y, 2, 1, CYAN).r(x + 4, y, 2, 1, CYAN);
      p.p(x, y, PALE).p(x + 4, y, PALE);
    }
  }
  // Motes rising off the surface, fading (cyan → teal) as they climb.
  for (let j = 0; j < 9; j++) {
    const x = Math.floor(h(j, 3) * W);
    const rise = 2 + ((k * 3 + j * 5) % 12);
    p.p(x, surf(x, k) - rise, rise < 7 ? CYAN : rise < 11 ? SHEEN_L : SHEEN_M);
  }
  return p;
}

function body(k: number): Pix {
  const p = new Pix(W, H).r(0, 0, W, H, INK);
  swirls(p, 0, H - 1, 22, 5);
  // Deep motes rising 8 px a frame (a whole loop is 32 px, the tile's height).
  for (let j = 0; j < 7; j++) {
    const x = Math.floor(h(j, 9) * W);
    const y = (((Math.floor(h(j, 10) * H) - 8 * k) % H) + H) % H;
    p.p(x, y, j % 3 === 0 ? CYAN : SHEEN_M);
  }
  return p;
}

const lips = [0, 1, 2, 3].map(lip);
const bodies = [0, 1, 2, 3].map(body);
const rows = (ps: Pix[]): string[][] => ps.map((p) => p.rows());

const sheet: GridSheet = {
  id: 'clubs-threat',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    lip: rows(lips),
    body: rows(bodies),
    lipGlow: rows(lips.map((p) => p.only(EMISSIVE))),
    bodyGlow: rows(bodies.map((p) => p.only(EMISSIVE))),
  },
};

export default sheet;
