/**
 * Inkling, the fallen cherub (P3-SP-T03; redrawn P3-SP-T10, the user: "a little more human, or monstrous archangel
 * type"; ♠ crawler S, 14×12 hurtbox; progress/P3-SPADES.md's roster table): a plump grey-porcelain infant crouched
 * low on its hands, a cracked porcelain face (crimson eye points, an ink tear, ink dripping from its mouth), two stubby
 * ink-black wings with pearl-tipped feathers on its back and a tilted, tarnished-gold halo over its head. 24×24
 * frames, facing right, the feet on the bottom row, the body on the centre column. Painted per pose on the animation
 * kit (`assets/core/animkit.ts`): far wing, far arm and foot, the belly, the near thigh and arm, the near wing, the big
 * head, the halo; the whole figure squashed and stretched about its feet; then the 1-px ink outline, the face on top.
 *
 * Clips (the hop kit's; rates in `inkling.ts`): idle 6 (a breath, the wings stirring, the drip lengthening), move 4 (a
 * crawl on its hands), windup 8 (a slow squash, low and wide, the wings lifting, a quiver, the eyes flaring `#fff4c8`
 * on the last frame), attack 4 (the hop: stretched up off the floor, the wings beating down, up, down, reaching for the
 * floor), land 4 (the splat, the rebound, the settle), hurt 2, death 6 (violet soul-light in its cracks, then it
 * cracks apart: the head and the two halves of the body fall away; shards and a puddle of ink).
 * 12 colours: `SPADES` ink ×2 (the outline the darkest), shadow ×3 + cloud (the porcelain), crimson ×2, the glint,
 * pearl ×2 (the tarnished halo and the feather tips), violet (the soul-light).
 *
 * The inklet (`spades-inklet.grid.ts`) is the winged cherub head it splits into; it shares this palette.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, polar, rad, ramp, sample, sdf, type Key, type Sdf } from '../../core/animkit.ts';

const R = SPADES.ramps;
export const CHERUB_PALETTE = [
  '#000000', R['ink']![0]!, R['ink']![1]!, R['shadow']![0]!, R['shadow']![1]!, R['shadow']![2]!, R['cloud']![1]!,
  R['crimson']![0]!, R['crimson']![1]!, UNIVERSAL.ramps['glint']![0]!, R['pearl']![0]!, R['pearl']![1]!, R['violet']![1]!,
];
/** The palette's indices (shared with the inklet). */
export const C = { O: 1, K1: 2, S0: 3, S1: 4, S2: 5, P3: 6, C0: 7, C1: 8, GL: 9, G0: 10, G1: 11, VI: 12 } as const;
const { O, K1, S0, S1, S2, P3, C0, C1, GL, G0, G1, VI } = C;

const W = 24;
const H = 24;

type Pose = {
  /** Squash and stretch about the feet, the lift off the floor (px) and the lean (px of the crown forward). */
  sx: number;
  sy: number;
  lift: number;
  lean: number;
  /** The near wing's leading feather (degrees: 90 up, 180 straight back). */
  wing: number;
  /** The hands' reach forward (px) and the head's dip (px, down). */
  arm: number;
  head: number;
  /** Eyes: 1 open, 0 squeezed shut; `glint` flares them. */
  eye: number;
  glint: boolean;
  /** The halo's tilt (radians) and its drop toward the head (px). */
  halo: number;
  haloDrop: number;
  /** Ink from the mouth (px). */
  drip: number;
  /** 0 whole (a hairline crack on the brow); 1 the cracks lit violet; 2 wide and bright. */
  crack: number;
};

const REST: Pose = { sx: 1, sy: 1, lift: 0, lean: 0, wing: 116, arm: 0, head: 0, eye: 1, glint: false, halo: -0.22, haloDrop: 0, drip: 1, crack: 0 };

/** The rest skeleton (px from the feet's centre, y up negative). */
const HEAD = { x: 3.2, y: -9.3, rx: 4.5, ry: 4.0 };

/**
 * A wing: a leaf of ink raised from the root along `deg` (90 up, 180 back), its trailing edge scalloped into three
 * feather ends whose tips are returned (to be marked pearl).
 */
function wing(rx: number, ry: number, deg: number, len: number, wid: number): { shape: Sdf; tips: [number, number][] } {
  const [mx, my] = polar(rx, ry, deg, len * 0.5);
  const parts: Sdf[] = [sdf.ellipse(mx, my, len * 0.5, wid, -rad(deg))];
  const tips: [number, number][] = [];
  for (const t of [0.42, 0.68, 0.92]) {
    const [ax, ay] = polar(...polar(rx, ry, deg, len * t), deg + 90, wid * 0.7);
    parts.push(sdf.circle(ax, ay, 1.25));
    tips.push(polar(ax, ay, deg + 120, 0.9));
  }
  return { shape: sdf.smooth(0.5, ...parts), tips };
}

/** A thin tilted ring of tarnished gold (the halo): the near half bright, the far half dark; no outline. */
export function halo(cv: Canvas, hx: number, hy: number, rx: number, ry: number, tilt: number): void {
  const e = sdf.ellipse(hx, hy, rx, ry, tilt);
  for (let y = 0; y < cv.h; y++)
    for (let x = 0; x < cv.w; x++) if (Math.abs(e(x + 0.5, y + 0.5)) < 0.5) cv.set(x, y, y + 0.5 > hy + 0.3 ? G1 : G0);
}

function paint(q: Pose): Canvas {
  const cv = new Canvas(W, H);
  const cx = W / 2;
  const floor = H;
  // Rest → screen, and the inverse for the shapes (the squash, the stretch, the lean).
  const at = (x: number, y: number): [number, number] => [cx + x * q.sx + (q.lean * -y) / 12, floor + y * q.sy - q.lift];
  const warp = (s: Sdf): Sdf => (X, Y) => {
    const ry = (Y - floor + q.lift) / q.sy;
    const rx = (X - cx - (q.lean * -ry) / 12) / q.sx;
    return s(rx, ry) * Math.min(q.sx, q.sy);
  };
  const dot = (x: number, y: number, c: number): void => {
    const [X, Y] = at(x, y);
    cv.set(Math.floor(X), Math.floor(Y), c);
  };
  const hy = HEAD.y + q.head;
  const flesh = ramp([S0, S1, S2], { cuts: [0.36, 0.7] });
  const farFlesh = ramp([S0, S1], { cuts: [0.62] });
  // The far wing (behind everything, flat ink), the far arm and foot.
  const far = wing(-2.0, -8.6 + q.head, q.wing - 24, 7, 1.7);
  cv.part(warp(far.shape), ramp([K1, S0], { cuts: [0.9] }), { depth: 1 });
  cv.part(warp(sdf.capsule(2.8, -6.6, 6.4 + q.arm, -1.2, 1.3, 1.05)), farFlesh, { depth: 1.5 });
  cv.part(warp(sdf.ellipse(6.9 + q.arm, -0.95, 1.5, 0.95)), farFlesh, { depth: 1 });
  cv.part(warp(sdf.ellipse(-5.4, -0.95, 1.6, 0.95)), farFlesh, { depth: 1 });
  // The belly and haunch (one soft mass), the near foot and arm.
  cv.part(warp(sdf.smooth(1.5, sdf.ellipse(-1.2, -5.0, 5, 4.2, 0.12), sdf.ellipse(-3.4, -3.0, 3.1, 2.6, -0.3))), flesh, { depth: 3 });
  cv.part(warp(sdf.ellipse(-1.3, -0.95, 2.1, 0.95)), flesh, { depth: 1, contour: S0 });
  const na = q.arm * 0.8;
  cv.part(warp(sdf.capsule(1.2, -7.2, 4.4 + na, -1.4, 1.6, 1.3)), flesh, { depth: 2, contour: S0 });
  cv.part(warp(sdf.ellipse(5 + na, -0.95, 1.7, 0.95)), flesh, { depth: 1, contour: S0 });
  // The near wing raised off the back, then the big head (the brightest thing: porcelain).
  const near = wing(-3.4, -7.4 + q.head, q.wing, 9, 2.1);
  cv.part(warp(near.shape), ramp([K1, S0], { cuts: [0.58] }), { depth: 2, contour: O });
  cv.part(warp(sdf.ellipse(HEAD.x, hy, HEAD.rx, HEAD.ry)), ramp([S1, S2, P3], { cuts: [0.2, 0.46] }), { depth: 3.5, contour: S0 });
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The halo: a thin tilted ring floating over the crown (not squashed), the near half bright, the far tarnished.
  {
    const [hx, hy2] = at(HEAD.x + 0.4, hy - HEAD.ry - 3.3);
    halo(cv, hx, hy2 + q.haloDrop, 3.1, 1.4, q.halo);
  }
  // Feather tips: pearl, on the wing's own ink.
  for (const [x, y] of [...far.tips, ...near.tips]) {
    const [X, Y] = at(x, y);
    const v = cv.get(Math.floor(X), Math.floor(Y));
    if (v === K1 || v === S0) cv.set(Math.floor(X), Math.floor(Y), G1);
  }
  // The face: the hairline crack on the brow, the eyes, the ink tear, the mouth and its drip.
  const crack = q.crack >= 1 ? VI : K1;
  for (const [x, y] of [[2.4, -12.8], [2.9, -11.9], [2.4, -11.0]] as const) dot(x, y + q.head, crack);
  if (q.crack >= 1)
    for (const [x, y] of [[3.4, -10.2], [-2.6, -7.6], [-1.8, -6.6], [-2.3, -5.6], [-1.4, -4.4], [-4.4, -3.6]] as const) dot(x, y + (y < -9 ? q.head : 0), q.crack >= 2 ? VI : K1);
  if (q.crack >= 2) for (const [x, y] of [[2.0, -10.1], [0.4, -9.0], [-3.5, -2.6]] as const) dot(x, y, VI);
  const ey = hy - 0.4;
  if (q.eye <= 0) {
    dot(4.5, ey, C0);
    dot(6.6, ey, C0);
  } else {
    dot(4.5, ey, q.glint ? GL : C1);
    dot(6.6, ey, q.glint ? GL : C1);
    if (q.glint) {
      dot(4.5, ey - 1, C1);
      dot(3.5, ey, C1);
      dot(7.6, ey, C1);
    }
  }
  dot(4.5, ey + 1, K1);
  if (q.eye > 0) dot(4.5, ey + 2, K1);
  dot(6.2, hy + 2.1, K1);
  for (let i = 1; i <= q.drip; i++) dot(6.2, hy + 2.1 + i, K1);
  return cv;
}

/**
 * The death's break: the figure cut into its head and two halves of the body along a jagged seam, each piece moved
 * (dx, dy), violet soul-light left in the gaps on the first break.
 */
function breakApart(src: Canvas, s: number, drop: number, glow: boolean): Canvas {
  const out = new Canvas(W, H);
  const seam = (y: number): number => 11 + ((y * 7) % 3) - 1;
  const neck = 13;
  const move: Record<'head' | 'left' | 'right', [number, number]> = {
    head: [Math.round(s * 0.7), Math.round(-s * 0.4 + drop * 1.3)],
    left: [-Math.round(s), Math.round(drop * 0.6)],
    right: [Math.round(s * 0.6), Math.round(drop * 0.4)],
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = src.get(x, y);
      if (!v) continue;
      const piece = y < neck && x > 11 ? 'head' : x < seam(y) ? 'left' : 'right';
      const [dx, dy] = move[piece];
      const ny = Math.min(H - 1, y + dy);
      out.set(x + dx, ny, v);
    }
  if (glow)
    for (let y = 9; y < H - 2; y += 2) {
      const x = seam(y);
      if (!out.get(x, y)) out.set(x, y, VI);
    }
  return out;
}

/** The last of it: porcelain shards and the halo on the floor round a shrinking puddle of ink. */
function shards(w: number): Canvas {
  const cv = new Canvas(W, H);
  const cx = W / 2;
  cv.part(sdf.ellipse(cx, H - 0.6, w, 1.3), ramp([K1, S0], { cuts: [0.75] }), { depth: 1 });
  for (const [x, y, r] of [[-6, -1.6, 1.6], [5.5, -1.4, 1.4], [-2, -2.2, 1.9], [8.5, -1.1, 1]] as const)
    if (Math.abs(x) < w + 4) cv.part(sdf.ellipse(cx + x, H + y, r * 1.3, r * 0.8), ramp([S1, S2, P3], { cuts: [0.4, 0.7] }), { depth: 1 });
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The fallen halo, flat on the floor.
  for (let x = -2; x <= 2; x++) cv.set(cx + 3 + x, H - 3, x > -2 && x < 2 ? G1 : G0);
  return cv;
}

const TAU = Math.PI * 2;
const rows = (c: Canvas): string[] => c.rows();

const draw = (q: Pose): string[] => rows(paint(q));
const idle = frames(6).map((t) => {
  const s = Math.sin(TAU * t);
  return draw({ ...REST, sy: 1 - 0.035 * s, sx: 1 + 0.03 * s, wing: REST.wing + 7 * Math.sin(TAU * t + 0.8), haloDrop: s > 0.5 ? 1 : 0, drip: [1, 1, 2, 2, 3, 0][Math.round(t * 6)]! });
});
const move = frames(4).map((t) => {
  const s = Math.sin(TAU * t);
  return draw({ ...REST, lean: 0.6, arm: 1.2 * s, sy: 1 - 0.04 * Math.abs(s), wing: REST.wing + 6 * Math.cos(TAU * t), head: Math.abs(s) > 0.5 ? 0.5 : 0 });
});
// The squash: low and wide, leaning back (anticipation), the wings lifting, a quiver, the eyes flaring last.
const SQUASH: Key<Pose>[] = [
  { at: 0, pose: {} },
  { at: 0.45, pose: { sx: 1.12, sy: 0.86, lean: -0.8, wing: 104, arm: 0.4, drip: 2 }, ease: ease.out },
  { at: 0.85, pose: { sx: 1.22, sy: 0.76, lean: -1.4, wing: 96, arm: 0.6, haloDrop: 1 }, ease: ease.inOut },
  { at: 1, pose: { sx: 1.24, sy: 0.75, lean: -1.2, wing: 94, glint: true }, ease: ease.out },
];
const windup = sample(REST, SQUASH, frames(8, true)).map((q, i) => draw({ ...q, sx: q.sx + (i >= 5 && i < 7 ? (i % 2 ? 0.04 : -0.04) : 0) }));
// The hop: stretched up off the floor, the wings beating down, up, down, the hands reaching for the floor.
const attack = [
  draw({ ...REST, sx: 0.86, sy: 1.14, lift: 1.5, lean: 1.6, wing: 168, arm: 1.2, haloDrop: -1, drip: 0 }),
  draw({ ...REST, sx: 0.92, sy: 1.08, lift: 3, lean: 1, wing: 96, arm: 1.6, drip: 0 }),
  draw({ ...REST, lift: 3.4, lean: 0.2, wing: 160, arm: 1, drip: 1 }),
  draw({ ...REST, sx: 0.94, sy: 1.06, lift: 1.8, lean: -0.4, wing: 108, arm: 2, haloDrop: 1, drip: 2 }),
];
const land = [
  draw({ ...REST, sx: 1.28, sy: 0.72, lean: 0.4, wing: 150, arm: 0.6, haloDrop: 2, drip: 2 }),
  draw({ ...REST, sx: 0.9, sy: 1.1, lean: -0.3, wing: 102, haloDrop: -1, drip: 0 }),
  draw({ ...REST, sx: 1.06, sy: 0.94, wing: 124, drip: 1 }),
  draw({ ...REST }),
];
const hurt = [
  draw({ ...REST, sx: 0.9, sy: 1.06, lean: -1.8, eye: 0, wing: 150, halo: -0.6, haloDrop: -1 }),
  draw({ ...REST, sx: 1.04, sy: 0.96, lean: -0.6, eye: 0, wing: 124, halo: -0.45 }),
];
// Death: the cracks light violet and widen, then it breaks apart (head and two halves), shards and a puddle.
const struck = paint({ ...REST, sx: 1.04, sy: 0.98, eye: 1, glint: false, wing: 140, crack: 1, halo: -0.6, haloDrop: 1 });
const wide = paint({ ...REST, sx: 1.06, sy: 0.96, eye: 0, wing: 156, crack: 2, halo: -0.9, haloDrop: 2 });
const death = [rows(struck), rows(wide), rows(breakApart(wide, 2, 0, true)), rows(breakApart(wide, 4, 3, false)), rows(shards(6)), rows(shards(4))];

const sheet: GridSheet = { id: 'spades-inkling', palette: CHERUB_PALETTE, frameW: W, frameH: H, clips: { idle, move, windup, attack, land, hurt, death } };
export default sheet;
