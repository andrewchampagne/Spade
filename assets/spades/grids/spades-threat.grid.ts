/**
 * The ♠ Collapsing Cloudbank (DESIGN_BIBLE §6.3 "the cloud ceiling falling in, ink-black reapers' hands in it";
 * BIOME_KIT §6; the `threat` skin slot; 7♠ The Falling Sky): the rank-7 front that falls from above. Frames 160×32,
 * so four tile across the 640-px view; every billow, lobe and hand repeats on a 160-px period, so the strip is
 * seamless sideways.
 * Clips:
 * - `lip` 8 (≈ 10 ticks each, looping): the cloud's underside. The cloud fills the top (the body's own billows, so
 *   the lip sits seamlessly under `body`), sinks a step into shade, then boils down into hanging lobes whose lower
 *   rim sits on row 14 (± 3 px: the lobes swell and sink, wisps drop off them); transparent below. Out of the gaps
 *   between the lobes ink-black reapers' hands claw down up to 12 px (a rim-lit left edge, hooked claws), each on its
 *   own phase: the fingertips emerge, the claw spreads and reaches, clutches shut and withdraws.
 * - `body` 8: the cloud above the lip, tiling both ways (32 px tall): grey-violet billows, lit tops on darker
 *   undersides, drifting down 4 px a frame (the cloud pouring in).
 * Mid-value cloud (`shadow` 0–2, `cloud` 0) so it reads against the white sky and the cloud terrain; the hands are the
 * only ink. No glow clips: ♠'s darkness is 0.15 and the front is lit by the sky (the view treats them as optional).
 * The view draws the lip with its row 14 on the front's surface and the body above it to the level's top edge.
 * The view does not read the `threat` slot yet (CLUBS Request #2); it draws its own placeholder front.
 * 9 colours: `SPADES` shadow, cloud, ink. Drawn new. Deterministic.
 */
import { SPADES } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { h, Pix } from '../../core/gridkit.ts';

const W = 160;
const H = 32;
const SURF = 14;
const FRAMES = 8;
const r = SPADES.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = ['#000000', c('shadow', 0), c('shadow', 1), c('shadow', 2), c('cloud', 0), c('ink', 0), c('ink', 1), c('ink', 2), c('ink', 3)];
/** Cloud crease, body, lit billow, highlight · ink: black, body, mid, rim. */
const CREASE = 1;
const BODY = 2;
const LIT = 3;
const HI = 4;
const K = 5;
const A = 6;
const B = 7;
const RIM = 8;

/** The signed distance along a period `p`: in [-p/2, p/2). */
const wrap = (d: number, p: number): number => ((((d + p / 2) % p) + p) % p) - p / 2;

// ---- the body: billows on a torus -------------------------------------------------------------------------------

interface Disc {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}
/** Puffs scattered on the 160 × 32 torus, wider than tall (a ceiling of cloud, not a pile). */
const BILLOWS: readonly Disc[] = [...Array(26).keys()].map((i) => ({
  cx: Math.floor(h(31, i) * W),
  cy: Math.floor(h(32, i) * H),
  r: 5 + Math.floor(h(33, i) * 6),
}));
const SQUASH = 1.6;

/** The body's unshifted texture at (x, y): of the puffs covering it, the lowest wins (its lit top over the one behind). */
function billowAt(x: number, y: number): number {
  let found = false;
  let bestY = -Infinity;
  let nx = 0;
  let ny = 0;
  for (const d of BILLOWS) {
    const dx = wrap(x + 0.5 - d.cx, W) / SQUASH;
    const dy = wrap(y + 0.5 - d.cy, H);
    if (dx * dx + dy * dy > d.r * d.r) continue;
    // Its effective height: a puff whose centre lies below the pixel (in the period) is in front.
    const eff = y + 0.5 - dy;
    if (eff > bestY) {
      found = true;
      bestY = eff;
      nx = dx / d.r;
      ny = dy / d.r;
    }
  }
  if (!found) return BODY;
  const b = -0.3 * nx - 0.95 * ny;
  return b > 0.86 ? HI : b > 0.42 ? LIT : b > -0.62 ? BODY : CREASE;
}

/** One body frame: the billows drifting down 4 px a frame (8 frames = one 32-px period). */
function body(f: number): Pix {
  const p = new Pix(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.p(x, y, billowAt(x, (((y - f * 4) % H) + H) % H));
  return p;
}

// ---- the lip: shade, lobes, wisps, hands ------------------------------------------------------------------------

/** The hanging lobes along the underside: centre x, radius, drop (px below the line), phase (they swell and sink). */
const LOBES: readonly (readonly [number, number, number, number])[] = [
  [6, 8, 1, 0], [20, 5, -2, 3], [34, 9, 2, 5], [61, 7, 0, 2], [76, 9, 3, 6], [91, 5, -1, 1], [112, 10, 1, 4],
  [127, 6, 3, 7], [146, 8, -1, 2],
];
const LOBE_SQUASH = 1.3;
/** The reapers' hands, in the gaps between lobes: x, size (1 big, 0 small), phase. */
const HANDS: readonly (readonly [number, 0 | 1 | 2, number])[] = [[49, 2, 0], [101, 1, 3], [137, 2, 5], [26, 0, 6]];
/** Each hand's wrist row over its 8-frame cycle (relative to row 14), and whether it is clutched: the fingertips
 * emerge, the claw spreads and reaches 13 px below the lobes, clutches shut and withdraws. */
const WRIST = [-10, -6, -2, 1, 1, -1, -5, -9];
const SHUT = [false, false, false, false, true, true, true, true];

function lobeR(i: number, f: number): number {
  const [, rr, , ph] = LOBES[i]!;
  return rr + Math.round(Math.sin(((f + ph) / FRAMES) * Math.PI * 2) * 1.6);
}

/** The shading of a hanging lobe at (x, y), or null where no lobe hangs. */
function lobeAt(x: number, y: number, f: number): number | null {
  let found = false;
  let bestDepth = Infinity;
  let nx = 0;
  let ny = 0;
  LOBES.forEach(([cx, , drop], i) => {
    const rr = lobeR(i, f);
    const cy = SURF - rr + 1 + drop;
    const dx = wrap(x + 0.5 - cx, W) / LOBE_SQUASH;
    const dy = y + 0.5 - cy;
    const depth = rr - Math.hypot(dx, dy);
    // The lobe whose rim is nearest decides (overlaps read as separate pouches).
    if (depth < 0 || depth >= bestDepth) return;
    found = true;
    bestDepth = depth;
    nx = dx / rr;
    ny = dy / rr;
  });
  if (!found) return null;
  if (bestDepth < 1.1 && ny > -0.3) return CREASE; // the dark rim against the sky
  // Pouches: a lit bulge low on the left (the white sky under them), shade up and to the right.
  const b = -0.55 * nx + 0.55 * ny;
  return b > 0.35 ? LIT : b > -0.55 ? BODY : CREASE;
}

/** The underside sinks a step into shade as it nears the lobes (a storm cloud's base is darker). */
const DARKER: Readonly<Record<number, number>> = { [HI]: LIT, [LIT]: BODY, [BODY]: BODY, [CREASE]: CREASE };

/** A reaper's hand pose, as letter art (R rim, B mid, A body, K black), its wrist on row 0; the forearm (`arm`
 * columns from `ax`) runs up from the wrist into the cloud. Lit from the upper left: the left edge and the claw tips
 * catch the light. */
interface Pose {
  readonly rows: readonly string[];
  readonly ax: number;
  readonly arm: number;
  /** The column the pose is centred on. */
  readonly cx: number;
}
const pose = (art: string, ax: number, arm: number, cx: number): Pose => ({
  rows: art.split('\n').map((l) => l.trim()).filter((l) => l.length), ax, arm, cx,
});
/** Spread and reaching: the thumb out to the left, four long fingers, the outer ones splayed, claws at the tips. */
const HUGE_OPEN = pose(`
......RBAAK......
.....RBBAAAK.....
....RBBAAAAAK....
...RBBAAAAAAK....
..RRBAAAAAAAK....
.R.RBAAAAAAAK....
.R.RBAAAAAAAK....
R..RB.BA.AA.K....
R..RB.BA.AA.K....
.R.R..B..A...K...
...R..B..A...K...
...R..B..A...K...
....R.B..A..R....
......B..A.......
......R..R.......`, 6, 5, 8);
/** Clutched: a fist, the creases between the curled fingers, the claws hooked under. */
const HUGE_SHUT = pose(`
......RBAAK......
.....RBBAAAK.....
....RBBAAAAAK....
...RBBAAAAAAK....
...RBAAAAAAAK....
...RBAAAAAAAK....
...RBAKAAKAAK....
...RBAKAAKAAK....
...RBAKAAKAAK....
....RAKAAKAK.....
....R..R..R......`, 6, 5, 8);
const BIG_OPEN = pose(`
.....RBAK....
....RBBAAK...
...RBBAAAAK..
..RRBAAAAAK..
.R.RBAAAAAK..
R..RBAAAAAK..
R..R.B.A.K...
R..R.B.A.K...
.R.R.B.A..K..
...R.B.A..K..
...R.B.A..R..
.....R.R.....`, 5, 4, 6);
/** Clutched: a fist, the creases between the curled fingers, the claws hooked under. */
const BIG_SHUT = pose(`
.....RBAK....
....RBBAAK...
...RBBAAAAK..
...RBAAAAAK..
...RBAKAKAK..
...RBAKAKAK..
....RAKAKK...
....R.R.R....`, 5, 4, 6);
const SMALL_OPEN = pose(`
...RAK...
..RBAAK..
.RRBAAAK.
R.RBAAAK.
R.R.B.K..
..R.B..K.
..R.B..K.
....R..R.`, 3, 3, 4);
const SMALL_SHUT = pose(`
...RAK...
..RBAAK..
..RBAAK..
..RBKAK..
..RAKAK..
...R.R...`, 3, 3, 4);
const INK: Readonly<Record<string, number>> = { R: RIM, B, A, K };

/** Draws a hand with its wrist at (x, wrist), only on sky (it comes out of the cloud). */
function hand(p: Pix, cloud: (x: number, y: number) => boolean, x: number, wrist: number, ps: Pose): void {
  const put = (xx: number, yy: number, col: number): void => {
    const wx = ((xx % W) + W) % W;
    if (yy >= 0 && yy < H && !cloud(wx, yy)) p.p(wx, yy, col);
  };
  const ox = x - ps.cx;
  // The forearm, up into the cloud: rim-lit left, black right.
  for (let yy = 0; yy < wrist; yy++)
    for (let k = 0; k < ps.arm; k++) put(ox + ps.ax + k, yy, k === 0 ? RIM : k === ps.arm - 1 ? K : k === 1 ? B : A);
  ps.rows.forEach((row, dy) => [...row].forEach((ch, dx) => ch !== '.' && put(ox + dx, wrist + dy, INK[ch]!)));
}

/** One lip frame. */
function lip(f: number): Pix {
  const p = new Pix(W, H);
  const under = body(f);
  const isCloud: boolean[] = new Array<boolean>(W * H).fill(false);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const solid = y < SURF - 5;
      const lobe = solid ? null : lobeAt(x, y, f);
      if (!solid && lobe === null) continue;
      let col = solid ? under.get(x, y) : lobe!;
      if (solid && y >= SURF - 11) col = DARKER[col] ?? col;
      p.p(x, y, col);
      isCloud[y * W + x] = true;
    }
  // Wisps tearing off the lobes and dropping 2 px a frame before they fade.
  for (let i = 0; i < 6; i++) {
    const x = Math.floor(h(50, i) * W);
    const age = (f + Math.floor(h(51, i) * FRAMES)) % FRAMES;
    if (age > 3) continue;
    const y = SURF + 3 + age * 2;
    p.p(x, y, age < 2 ? BODY : CREASE);
    if (age < 2) p.p(x + 1, y, CREASE);
  }
  const cloud = (x: number, y: number): boolean => isCloud[y * W + x]!;
  for (const [x, size, ph] of HANDS) {
    const k = (f + ph) % FRAMES;
    const poses = [[SMALL_OPEN, SMALL_SHUT], [BIG_OPEN, BIG_SHUT], [HUGE_OPEN, HUGE_SHUT]][size]!;
    hand(p, cloud, x, SURF + WRIST[k]!, poses[SHUT[k] ? 1 : 0]!);
  }
  return p;
}

const sheet: GridSheet = {
  id: 'spades-threat',
  palette,
  frameW: W,
  frameH: H,
  clips: {
    lip: [...Array(FRAMES).keys()].map((f) => lip(f).rows()),
    body: [...Array(FRAMES).keys()].map((f) => body(f).rows()),
  },
};

export default sheet;
