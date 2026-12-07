/**
 * Knight-Errant (DESIGN_BIBLE §13.4, the ♦ elite, L 48×64): a wandering champion in full steel plate under a great helm
 * ringed with a rose-gold circlet and a torn crimson plume, a crimson surcoat with a rose-gold diamond, a tall heater
 * shield (crimson field, steel rim, a rose-gold diamond) and an arming sword. 112×68 frames, feet on the bottom row,
 * facing right, the body's centre on column 44 (the def's `origin.x` = W / 2 − CX = 12): the room in front is for the
 * slashes and the thrusts. One look (the Elite stays unique).
 * Clips: idle 2, move 4, windup 2 (the combo's draw: the sword back over the shoulder; frame 1 the #fff4c8 glint),
 * attack 2 (the cross cut and the overhead), slash1 (rising cut), slash2 (cross cut), slash3 (overhead), slashBack (the
 * wind-back between slashes), parry 2 (the blue stance: steel turned azure, the sword upright before the helm; frame 1
 * a pale-blue halo), parried 1 (the blade swept aside, still blue), thrust 1 (the lunge: riposte and Oath dashes),
 * brace 2 (the shield charge's windup; frame 1 the shield's diamond glints), charge 2, reel 2 (staggered off a wall),
 * oath 2 (the Oath's chamber: sword drawn back at the hip, point forward; frame 1 the glint on its point), recover 1,
 * kneel 1 (after the Oath), hurt 1, death 4. 16 colours: `DIAMONDS` steel, foliage, roseGold, bark, azure + ink, the
 * glint and a pale blue (the parry's flash, `TABLE` room light). Drawn new.
 */
import { DIAMONDS, TABLE, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { crumble, line, outlined, Pix, stack, swap } from '../foekit.ts';

const W = 112;
const H = 68;
/** The body's centre column. */
const CX = 44;
const r = DIAMONDS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', UNIVERSAL.ramps['ink']![0]!, c('steel', 0), c('steel', 1), c('steel', 2), c('steel', 3), c('steel', 4),
  c('foliage', 1), c('foliage', 2), c('foliage', 3), c('roseGold', 0), c('roseGold', 1), c('bark', 2),
  UNIVERSAL.ramps['glint']![0]!, c('azure', 0), c('azure', 1), TABLE.ramps['room']![2]!,
];
/** o ink · a b c d e steel (dark → bright) · R r q crimson (shade, mid, lit) · Y G rose gold · L leather · g glint · B Z P blue. */
const K = { o: 1, a: 2, b: 3, c: 4, d: 5, e: 6, R: 7, r: 8, q: 9, Y: 10, G: 11, L: 12, g: 13, B: 14, Z: 15, P: 16 } as const;

/** A thick line: `w` px wide (stamped squares). */
function thick(p: Pix, x0: number, y0: number, x1: number, y1: number, w: number, col: number): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) p.r(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), w, w, col);
}

type Pt = readonly [number, number];

/** One armoured leg: hip → knee → foot (the foot's row is the sabaton's top), a knee cop and a pointed sabaton. */
function leg(p: Pix, hip: Pt, knee: Pt, foot: Pt, near: boolean): void {
  const [dk, mid, lit] = near ? [K.b, K.c, K.d] : [K.a, K.b, K.c];
  const seg = (a: Pt, b: Pt): void => {
    const n = Math.max(1, Math.abs(b[1] - a[1]), Math.abs(b[0] - a[0]));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(a[0] + ((b[0] - a[0]) * i) / n);
      const y = Math.round(a[1] + ((b[1] - a[1]) * i) / n);
      p.r(x - 2, y, 5, 1, mid).p(x - 2, y, dk).p(x + 2, y, lit);
    }
  };
  seg(hip, knee);
  seg(knee, foot);
  p.r(knee[0] - 2, knee[1] - 1, 5, 3, lit).p(knee[0] - 2, knee[1] - 1, mid);
  p.r(foot[0] - 2, foot[1], 8, 2, mid).r(foot[0] - 2, foot[1], 8, 1, lit).p(foot[0] + 6, foot[1] + 1, lit);
}

/** Leg poses: far and near [hip, knee, foot] relative to (CX, 0); the hip's y is the waist row (46 standing). */
const LEGS: Record<string, readonly [Pt, Pt, Pt, Pt, Pt, Pt]> = {
  stand: [[-3, 46], [-3, 55], [-5, 65], [3, 46], [4, 55], [3, 65]],
  strideA: [[-3, 46], [-6, 55], [-10, 65], [3, 46], [7, 55], [7, 65]],
  strideB: [[-3, 46], [-1, 55], [-3, 65], [3, 46], [2, 55], [0, 65]],
  brace: [[-4, 48], [-9, 56], [-13, 65], [2, 48], [7, 56], [6, 65]],
  lunge: [[-3, 48], [-11, 56], [-17, 65], [3, 48], [11, 55], [12, 65]],
  kneel: [[-3, 53], [-8, 62], [-12, 64], [3, 53], [9, 54], [9, 65]],
};

/** The great helm, 13×14: flat crown with the rose-gold circlet, the eye slit, breaths on the face (right). */
const HELM = `
..ooooooooo..
.oYGGGGGGGGo.
.obccddddeeo.
obbccddddeeeo
obbccdooooooo
obbccddddddeo
obbccdddddddo
obbcccddodode
obbcccdddddeo
obbcccddododo
.obbccdddddo.
.obbccccddo..
..oobbbccoo..
....oooo.....`;

/** The torso, 18×22 from the gorget: pauldrons, the surcoat (shade behind, lit in front), the rose-gold diamond, the belt. */
const TORSO = `
......ocddo.......
....oocdddeoo.....
..ooccddddddeoo...
.oabcdeerrrdeedo..
.oabcdrrrrrrdeedo.
.oabcRrrrrqqqddo..
..oaRRrrrrYqqqo...
..oRRRrrrYGYqqo...
..oRRRrrYGGGYqo...
..oRRRrrrYGYqqo...
..oRRRrrrrYqqqo...
..oRRRrrrrrqqqo...
..oRRRrrrrrqqqo...
..oRRRrrrrrqqqo...
..oLLLLLLGLLLLo...
..oRRRrrrrrqqqo...
.oRRRRrrrrrqqqqo..
.oRRRRrrrrrrqqqo..
oRRRRRrrrrrrqqqqo.
oRRRRrrrro.rrqqqo.
oRRRRrrro...rqqqo.
ooooooooo...ooooo.`;

/** The torn plume, 20×12, streaming back (left) from the crest, its ends ragged. */
const PLUME = `
o.o.................
qoqoo...............
oRqqqoo.............
.oRRqqqoooo.........
o.oRRrrqqqqoo.......
qo.ooRRrrrqqqoo.....
oRo..ooRRrrrrqqoo...
.oRoo..ooRRRrrrqqo..
..oRRoooooRRRrrrqo..
...ooRRRRRRRRRrrro..
.....oooooooooRRro..
..............ooo...`;

/** The pauldron over the sword shoulder, 9×8: a rounded steel plate with a rose-gold rim (broadens the shoulders). */
const PAULDRON = `
..ooooo..
.ocdddeo.
ocddddeeo
obcdddddo
obccdddco
obbcccbbo
oYGGGGGYo
.ooooooo.`;

/** The heater shield, 15×25 at (x, y): steel rim, crimson field (shade left, lit right), a rose-gold diamond. */
function shield(p: Pix, x: number, y: number, glint: boolean): void {
  for (let i = 0; i < 25; i++) {
    const half = i < 13 ? 7 : Math.max(0, Math.round(7 - ((i - 12) * 7) / 12));
    const cx = x + 7;
    p.r(cx - half, y + i, 2 * half + 1, 1, K.R).r(cx, y + i, half + 1, 1, K.r);
    if (half > 0) p.p(cx - half, y + i, K.b).p(cx + half, y + i, K.d);
    else p.p(cx, y + i, K.c);
  }
  p.r(x, y, 15, 1, K.d).r(x, y, 7, 1, K.c);
  const cx = x + 7;
  const cy = y + 9;
  for (let i = 0; i <= 4; i++) {
    p.r(cx - (4 - i), cy - i, 2 * (4 - i) + 1, 1, K.G);
    p.r(cx - (4 - i), cy + i, 2 * (4 - i) + 1, 1, i === 0 ? K.G : K.Y);
  }
  p.p(cx, cy, K.e);
  if (glint) for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2]] as const) p.p(cx + dx, cy + dy, K.g);
}

/**
 * The arming sword gripped at (hx, hy), its blade along `deg` (0 = forward, 90 = down), `len` px: a 2-px blade (lit
 * edge, shaded flat), a rose-gold crossguard and pommel, a leather grip; a glint on its point.
 */
function sword(p: Pix, hx: number, hy: number, deg: number, len: number, glint: boolean): void {
  const a = (deg * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const tx = hx + ux * len;
  const ty = hy + uy * len;
  // The flat's shade sits on the blade's lower (or rear) side.
  const sx = Math.abs(uy) > 0.7 ? -Math.sign(uy || 1) : 0;
  const sy = Math.abs(uy) > 0.7 ? 0 : 1;
  line(p, hx + ux * 3 + sx, hy + uy * 3 + sy, tx - ux + sx, ty - uy + sy, K.c);
  line(p, hx + ux * 3, hy + uy * 3, tx, ty, K.e);
  line(p, hx - ux * 3, hy - uy * 3, hx, hy, K.L);
  p.r(Math.round(hx - ux * 4) - 1, Math.round(hy - uy * 4) - 1, 2, 2, K.G);
  // The crossguard, across the blade at the hand.
  line(p, hx + ux * 2 - uy * 4, hy + uy * 2 + ux * 4, hx + ux * 2 + uy * 4, hy + uy * 2 - ux * 4, K.Y);
  p.p(Math.round(hx + ux * 2), Math.round(hy + uy * 2), K.G);
  if (glint) {
    const gx = Math.round(tx);
    const gy = Math.round(ty);
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2]] as const) p.p(gx + dx, gy + dy, K.g);
  }
}

/** A slash's smear: an arc of bright steel around (cx, cy) at radius rad, from `a0` to `a1` degrees. */
function smear(p: Pix, cx: number, cy: number, rad: number, a0: number, a1: number): void {
  const n = Math.ceil((Math.abs(a1 - a0) * Math.PI * rad) / 180);
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    const fade = i / n;
    const x = Math.round(cx + Math.cos(a) * rad);
    const y = Math.round(cy + Math.sin(a) * rad);
    p.p(x, y, K.e);
    if (fade > 0.3) p.p(Math.round(cx + Math.cos(a) * (rad - 1)), Math.round(cy + Math.sin(a) * (rad - 1)), K.d);
    if (fade > 0.6) p.p(Math.round(cx + Math.cos(a) * (rad - 2)), Math.round(cy + Math.sin(a) * (rad - 2)), K.c);
  }
}

interface Pose {
  readonly legs: keyof typeof LEGS;
  /** Body lean (x) and bob (y) above the hips. */
  readonly dx?: number;
  readonly dy?: number;
  /** The shield's offset from its rest (x, y), or hidden behind the body (`back`). */
  readonly sh?: readonly [number, number] | 'back';
  readonly shGlint?: boolean;
  /** The sword: hand (relative to CX and the frame top), angle, length; glint on its point. */
  readonly sw: readonly [number, number, number];
  readonly swGlint?: boolean;
  readonly swLen?: number;
  /** A slash smear: centre (relative to CX), radius, from, to (degrees). */
  readonly smear?: readonly [number, number, number, number, number];
  /** Whole-frame shift (the death fall). */
  readonly fx?: number;
  readonly fy?: number;
}

/** The sword arm's shoulder (relative to CX, the torso's top at row 24). */
const SHOULDER: Pt = [-4, 29];

function knight(pose: Pose): Pix {
  const dx = pose.dx ?? 0;
  const dy = pose.dy ?? 0;
  const lg = LEGS[pose.legs]!;
  const legs = new Pix(W, H);
  const at = (q: Pt): Pt => [CX + q[0], q[1]];
  leg(legs, at(lg[0]), at(lg[1]), at(lg[2]), false);
  leg(legs, at(lg[3]), at(lg[4]), at(lg[5]), true);
  // The torso rides the hips: standing, its belt (row 14 of the art) sits on the waist row.
  const hipY = lg[0][1];
  const top = hipY - 22 + dy;
  const body = stack(
    W, H,
    new Pix(W, H).art(CX - 20 + dx, top - 19, PLUME, K),
    new Pix(W, H).art(CX - 8 + dx, top + 3, TORSO, K),
    new Pix(W, H).art(CX - 5 + dx, top - 11, HELM, K),
    new Pix(W, H).art(CX - 10 + dx, top + 4, PAULDRON, K),
  );
  const fig = outlined(stack(W, H, legs, body), K.o);
  // The sword arm: shoulder to the hand (a steel vambrace and a gauntlet), then the sword.
  const [hx, hy, deg] = pose.sw;
  const handX = CX + hx + dx;
  const handY = hy + dy;
  const arm = new Pix(W, H);
  thick(arm, CX + SHOULDER[0] + dx, top + SHOULDER[1] - 22, handX - 1, handY - 1, 3, K.c);
  thick(arm, CX + SHOULDER[0] + dx, top + SHOULDER[1] - 22, handX - 1, handY - 1, 1, K.d);
  arm.r(handX - 1, handY - 1, 3, 3, K.c).p(handX, handY - 1, K.d);
  const blade = new Pix(W, H);
  sword(blade, handX, handY, deg, pose.swLen ?? 27, pose.swGlint === true);
  const sh = new Pix(W, H);
  if (pose.sh !== 'back') {
    const [ox, oy] = pose.sh ?? [0, 0];
    shield(sh, CX + 5 + dx + ox, top + 9 + oy, pose.shGlint === true);
  }
  const out = stack(W, H, fig, outlined(arm, K.o), outlined(blade, K.o), outlined(sh, K.o));
  if (pose.smear) {
    const [sx, sy, rad, a0, a1] = pose.smear;
    smear(out, CX + sx + dx, sy + dy, rad, a0, a1);
  }
  return out.shift(pose.fx ?? 0, pose.fy ?? 0);
}

/** The parry's blue: steel turned azure and pale blue (the highlights stay white). */
const BLUE = { [K.b]: K.B, [K.c]: K.Z, [K.d]: K.P };

/** A 1-px pale-blue halo outside the outline (the stance's flash). */
function halo(p: Pix): Pix {
  const o = p.clone();
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (p.get(x, y)) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ax, ay]) => p.get(x + ax!, y + ay!) === K.o)) o.p(x, y, K.P);
    }
  return o;
}

const f = knight;
const guard: Pose['sw'] = [21, 47, -86];
const slash1 = f({ legs: 'brace', dx: 2, sw: [13, 37, -40], smear: [-2, 33, 31, 60, -40] });
const slash2 = f({ legs: 'lunge', dx: 3, sw: [14, 40, 0], smear: [-2, 33, 33, -50, 10] });
const slash3 = f({ legs: 'lunge', dx: 4, dy: 1, sw: [14, 38, 35], smear: [-2, 30, 34, -100, 30] });
const thrust = f({ legs: 'lunge', dx: 5, dy: 2, sh: 'back', sw: [16, 48, 0], swLen: 33 });
const parryA = f({ legs: 'brace', sw: [8, 44, -90], sh: [1, 0] });
const parryB = f({ legs: 'brace', dy: 1, sw: [8, 44, -90], sh: [1, 0] });
const kneel = f({ legs: 'kneel', dy: 2, sw: [10, 52, 90], sh: [-2, 2] });

const clips: Record<string, Pix[]> = {
  idle: [f({ legs: 'stand', sw: guard }), f({ legs: 'stand', dy: 1, sw: [21, 48, -86] })],
  move: [
    f({ legs: 'strideA', sw: guard }),
    f({ legs: 'stand', dy: -1, sw: [21, 46, -86] }),
    f({ legs: 'strideB', sw: guard }),
    f({ legs: 'stand', dy: -1, sw: [21, 46, -86] }),
  ],
  windup: [
    f({ legs: 'brace', dx: -1, sw: [-6, 30, -150] }),
    f({ legs: 'brace', dx: -2, sw: [-8, 28, -160], swGlint: true }),
  ],
  attack: [slash2, slash3],
  slash1: [slash1],
  slash2: [slash2],
  slash3: [slash3],
  slashBack: [f({ legs: 'brace', dx: 0, sw: [-4, 32, -130] })],
  parry: [swap(parryA, BLUE), halo(swap(parryB, BLUE))],
  parried: [swap(f({ legs: 'brace', dx: -1, sw: [10, 40, -30], sh: [0, 0] }), BLUE)],
  thrust: [thrust],
  brace: [
    f({ legs: 'brace', dx: -1, sh: [2, 4], sw: [-4, 44, -120] }),
    f({ legs: 'brace', dx: -2, sh: [2, 5], shGlint: true, sw: [-5, 45, -120] }),
  ],
  charge: [
    f({ legs: 'lunge', dx: 4, sh: [6, 4], sw: [-2, 44, -130] }),
    f({ legs: 'strideA', dx: 4, dy: -1, sh: [6, 3], sw: [-2, 43, -130] }),
  ],
  reel: [
    f({ legs: 'brace', dx: -4, sh: [-1, 1], sw: [-8, 40, -110] }),
    f({ legs: 'brace', dx: -3, dy: 1, sh: [0, 2], sw: [-7, 41, -105] }),
  ],
  oath: [
    f({ legs: 'brace', dx: -1, sh: 'back', sw: [-4, 47, 0], swLen: 29 }),
    f({ legs: 'brace', dx: -2, sh: 'back', sw: [-6, 47, 0], swLen: 29, swGlint: true }),
  ],
  recover: [f({ legs: 'brace', dy: 1, sw: [12, 46, 60] })],
  kneel: [kneel],
  hurt: [f({ legs: 'stand', dx: -2, sw: [4, 45, -70], fx: -1 })],
  death: [
    f({ legs: 'stand', dx: -2, sw: [4, 45, -70], fx: -1 }),
    kneel,
    crumble(f({ legs: 'kneel', dy: 6, sw: [12, 58, 80], sh: [-4, 6], fy: 2 }), 0.6, 1),
    crumble(f({ legs: 'kneel', dy: 8, sw: [12, 60, 80], sh: [-4, 8], fy: 4 }), 0.3, 2),
  ],
};

const sheet: GridSheet = {
  id: 'diamonds-knight-errant',
  palette,
  frameW: W,
  frameH: H,
  clips: Object.fromEntries(Object.entries(clips).map(([k, v]) => [k, v.map((p) => p.rows())])),
};

export default sheet;
