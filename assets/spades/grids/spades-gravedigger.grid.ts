/**
 * Gravedigger (P3-SP-T03, ♠ crawler M, 14×28 hurtbox; progress/P3-SPADES.md's roster and variant table; the user:
 * "mostly heavy hitters ... lots of smooth characters"; redrawn P3-SP-T10: "a little more human"): a broad, stooped
 * gravedigger, a plain man. An ink frock coat to the knee (a waist seam, its skirt swinging behind him; broad shoulders
 * tapering to the waist), dark trousers and heavy boots below it, a battered stovepipe hat with a dented crown, pale
 * work gloves on the haft, and a weathered man's face in three-quarter profile (`MAN`: tanned bronze, lank hair behind
 * the ear, a heavy brow over the crimson eye, a big nose jutting out, a grim mouth, a stubbled jaw; stamped upright, as a
 * man keeps his head level, and turned into the shadow once he falls past 45°). 96×56 frames, facing right, the soles on
 * the bottom row, the body's centre on the frame's centre column (48): the room either side is the heave and the slam.
 *
 * Each frame is painted from a pose (`GdPose`) with the animation kit (`assets/core/animkit.ts`): two-bone legs and arms
 * (the far ones a shade darker, behind), the torso leaning about the hips, the skirt hung in frame space from the waist,
 * the head and hat over the shoulders; the tool held in both hands on its own layer, the near arm over it; then the 1-px
 * outline in the darkest ink, the eye, the smears (traced from the tool's real path between frames) and the glint.
 * Variants (one sheet, camelCase clips):
 *   - `digger` (base clips): a huge iron spade on an oak haft with a D-grip. Grave Slam: the heave (he leans back, the
 *     spade swung up behind his head, the glint on the blade's edge last), the slam (a smear down through the arc, the
 *     blade buried in the cloud, clods thrown), stuck (he tugs at the haft), the wrench free.
 *   - `sexton` (`…Sexton` clips): a bronze lantern on a chain from an oak pole, its pearl light. Lantern Sweep: the swing
 *     back (the pole low behind him, the glint on the lantern's cap last), the low sweep in front (the lantern skimming
 *     the floor, trailing on its chain, a smear), the lantern swinging back up to rest.
 * Clips per variant (the def's fps fit the brain's ticks): idle 6 (a heavy breath), move 8 (a lumbering walk, the body
 * dipping on each footfall), windup 12, attack 6, stuck 6 (looped), recover 8, death 8 (to his knees and over on his
 * face, the tool falling). `hurt` 3 is gear-free.
 * The mystic pass (T05 part 5; the user: "i would also like the creatures to be mystical"): three faint violet runes
 * down the spade's blade (breathing in the idle, flaring through the heave, pearl at the heart on the glint frame,
 * dimming after the slam, going out as he dies), a pale soul-wisp curling up off the sexton's lantern (pearl at the
 * cap, violet above, fading out in a 1-px ordered dither; it sways through the idle and streams back in the walk) and
 * a dim pearl glint on the hat band. 16 colours: `SPADES` ink ×4, cloud ×3 (the gloves, the smear), crimson, shadow ×2
 * (iron, the trousers), bronze ×2 (the oak, the face), pearl, violet ×2 + the glint. Drawn new.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, linePoints, polar, rad, ramp, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 96;
const H = 56;
const G = 56;
const r = SPADES.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('ink', 0), c('ink', 1), c('ink', 2), c('ink', 3), c('cloud', 0), c('cloud', 1), c('crimson', 1), c('shadow', 0),
  c('shadow', 2), c('cloud', 3), c('bronze', 0), c('bronze', 1), c('pearl', 2), UNIVERSAL.ramps['glint']![0]!, c('violet', 0),
  c('violet', 1),
];
const O = 1;
const K1 = 2;
const K2 = 3;
const K3 = 4;
const F0 = 5;
const F1 = 6;
const EY = 7;
const S0 = 8;
const S2 = 9;
const WH = 10;
const B0 = 11;
const B1 = 12;
const PL = 13;
const GL = 14;
const V0 = 15;
const V1 = 16;

export type GdPose = {
  /** Whole-body offset (px); the lean about the hips (degrees, + forward); the hips' drop (px). */
  bx: number;
  by: number;
  lean: number;
  crouch: number;
  /** The head's offset over the shoulders (px) and the hat's extra tilt (degrees, + back). */
  head: readonly number[];
  hat: number;
  /** Near and far foot: [dx from rest, lift] (px). */
  nf: readonly number[];
  ff: readonly number[];
  /** The near hand's target (body px: it leans with him); the tool's angle (degrees, 0 forward, 90 up; frame space). */
  nh: readonly number[];
  ta: number;
  /** The far hand's distance back along the haft from the near hand (px). */
  grip: number;
  /** The lantern's chain (degrees, frame space; −90 hangs straight down). */
  ca: number;
  /** The coat's skirt swinging back (px). */
  flut: number;
  glint: boolean;
  /** The smear: the tool's tip path (frame px, flattened x, y …), newest last. */
  trail: readonly number[];
  /** Clods and spray thrown from the blade in the floor (0–1). */
  clods: number;
  /** Death: the tool dropped, lying at [x, y, angle] in the frame, or none. */
  drop: readonly number[];
  /** The tool behind the body (raised over and behind his head). */
  behind: boolean;
  /** The pole's foreshortening (1 flat to the view; less while it swings round through his body's plane). */
  reach: number;
  /** The blade's runes: under 0.3 out, then faint … 1 lit … 2 flaring (the digger's). */
  rune: number;
  /** The lantern's soul-wisp: its sway's phase (0–1 a cycle; negative: none), and how far it streams back (px). */
  wisp: number;
  drift: number;
};

export interface Gear {
  readonly sexton: boolean;
  /** The tool in hand (false: the gear-free hurt). */
  readonly armed: boolean;
}

const BASE: GdPose = {
  bx: 0, by: 0, lean: 16, crouch: 0.6, head: [0, 0], hat: 0, nf: [0, 0], ff: [0, 0], nh: [56.5, 36], ta: -62, grip: 9, ca: -90,
  flut: 0, glint: false, trail: [], clods: 0, drop: [], behind: false, reach: 1, rune: 0.5, wisp: -1, drift: 0,
};
const SEX_BASE: GdPose = { ...BASE, nh: [56.4, 35], ta: 36, grip: 7 };

// ---- The body's frame (frame px before the pose).
const HIP = [47, 40] as const;
const HIPS = { near: [48.6, 40.4], far: [45.4, 40] } as const;
const FEET = { near: 51.5, far: 43.6 } as const;
const LEG = [8.4, 8.4] as const;
const ARM = [7.4, 7.6] as const;
const SHOULDER = { near: [51.6, 26.4], far: [45.6, 25.6] } as const;
const FACE = { cx: 55.6, cy: 21.6 };
/**
 * His face, facing right (stamped upright at the face's middle, column 3, row 3): a weathered man in three-quarter
 * profile, tanned bronze and lit from above-front: lank hair behind the ear, a heavy brow over the crimson eye, a big
 * nose jutting out (pearl on its tip), a grim mouth, a stubbled jaw. `k` hair, `d` shade, `l` skin, `h` the tip, `b`
 * the brow, `s` stubble, `m` the mouth, `E` the eye.
 */
const MAN = ['kdddd..', 'kdlbbl.', 'kdlEdl.', 'kdllllh', 'kddllld', '.dsllm.', '.dssll.', '..sss..'];
/** The spade: haft forward of the near hand to the blade, the blade's length and half width; the D-grip behind. */
const HAFT = 12.5;
const BLADE = 8.5;
const BLADE_W = 3.6;
/** The sexton's pole forward of the near hand, the chain, the lantern's half size. */
const POLE = 17;
const CHAIN = 5;
/** The blade's runes: marks along the blade's spine (px forward of the socket's mouth); the middle one is the heart. */
const RUNE_AT = [2.4, 4.6, 6.8] as const;
/** The ordered dither (4×4 Bayer), for the wisp's fade. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;
const keepAt = (x: number, y: number, fade: number): boolean => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16 >= fade;

function body(p: GdPose) {
  const a = rad(p.lean);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const ox = HIP[0] + p.bx;
  const oy = HIP[1] + p.crouch + p.by;
  const to = (x: number, y: number): [number, number] => {
    const dx = x - HIP[0];
    const dy = y - HIP[1];
    return [ox + dx * ca - dy * sa, oy + dx * sa + dy * ca];
  };
  const from = (x: number, y: number): [number, number] => {
    const dx = x - ox;
    const dy = y - oy;
    return [HIP[0] + dx * ca + dy * sa, HIP[1] - dx * sa + dy * ca];
  };
  const inBody = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    return s(u, v);
  };
  return { to, from, inBody };
}

/** Where the tool's working end is for a pose (the blade's tip, or the lantern), in frame px: the smear's path. */
export function tipOf(p: GdPose, sexton: boolean): [number, number] {
  const [hx, hy] = body(p).to(p.nh[0]!, p.nh[1]!);
  if (!sexton) return polar(hx, hy, p.ta, HAFT + BLADE - 1);
  const [px, py] = polar(hx, hy, p.ta, POLE * p.reach);
  return polar(px, py, p.ca, CHAIN + 3);
}

/** The spade from the near hand at (x, y): oak haft and D-grip, the iron blade with a lit edge. Returns the blade tip. */
function spade(cv: Canvas, x: number, y: number, ang: number, grip: number): [number, number] {
  const [gx, gy] = polar(x, y, ang + 180, grip + 1.6);
  const [fx, fy] = polar(x, y, ang, HAFT);
  cv.part(sdf.capsule(gx, gy, fx, fy, 0.95), ramp([B0, B1], { cuts: [0.62] }), { depth: 1 });
  // The D-grip: a little ring across the haft's end.
  const [d0x, d0y] = polar(gx, gy, ang + 90, 1.3);
  const [d1x, d1y] = polar(gx, gy, ang - 90, 1.3);
  cv.part(sdf.capsule(d0x, d0y, d1x, d1y, 0.9), ramp([K1, B0], { cuts: [0.6] }), { depth: 1 });
  // The blade: a broad iron shovel head, the socket where it meets the haft.
  const [sx, sy] = polar(fx, fy, ang + 180, 1.2);
  const [tx, ty] = polar(fx, fy, ang, BLADE);
  const corners = [polar(sx, sy, ang + 90, BLADE_W * 0.7), polar(tx, ty, ang + 90, BLADE_W * 0.9), polar(tx, ty, ang, 0.6), polar(tx, ty, ang - 90, BLADE_W * 0.9), polar(sx, sy, ang - 90, BLADE_W * 0.7)] as [number, number][];
  cv.part(sdf.grow(sdf.poly(corners), 0.4), (l: Lit) => (l.rim > 0.6 && l.d > -1.1 ? WH : l.light > 0.55 ? S2 : S0), { depth: 2, contour: S0 });
  cv.part(sdf.capsule(sx, sy, ...polar(sx, sy, ang, 2.4), 1.3, 1.0), ramp([S0, S2], { cuts: [0.6] }), { depth: 1 });
  return [tx, ty];
}

/** The sexton's chain-pole from the near hand: the oak pole, an iron hook, the chain, the bronze lantern and its light. */
function lantern(cv: Canvas, x: number, y: number, ang: number, grip: number, chain: number, reach = 1): [number, number] {
  const [gx, gy] = polar(x, y, ang + 180, (grip + 2.5) * reach);
  const [px, py] = polar(x, y, ang, POLE * reach);
  cv.part(sdf.capsule(gx, gy, px, py, 0.9), ramp([B0, B1], { cuts: [0.62] }), { depth: 1 });
  const [lx, ly] = polar(px, py, chain, CHAIN);
  cv.line(px, py, lx, ly, (t) => (Math.round(t * 5) % 2 ? S2 : K3));
  // The lantern hangs from the chain's end, upright: a ring, a brass cap, a cage round the light, a base.
  const cx = lx;
  const cy = ly + 4.6;
  cv.part(sdf.circle(cx, ly + 0.6, 0.9), ramp([B0, B1], { cuts: [0.6] }), { depth: 1 });
  cv.part(sdf.poly([[cx - 3.2, cy - 2.6], [cx + 3.2, cy - 2.6], [cx + 1.4, cy - 4.2], [cx - 1.4, cy - 4.2]]), ramp([B0, B1], { cuts: [0.45] }), { depth: 1.2 });
  cv.part(sdf.box(cx, cy, 2.7, 2.7, 0, 0.6), (l: Lit) => (Math.abs(l.x + 0.5 - cx) < 0.6 || l.d > -0.9 ? B0 : PL), { depth: 1.5 });
  cv.part(sdf.box(cx, cy + 3.2, 3.1, 0.8), ramp([B0, B1], { cuts: [0.5] }), { depth: 1 });
  return [cx, cy - 4];
}

function paint(p: GdPose, gear: Gear): string[] {
  const cv = new Canvas(W, H);
  const sex = gear.sexton;
  const { to, from, inBody } = body(p);
  const hand = (h: readonly number[]): [number, number] => to(h[0]!, h[1]!);
  const leg = (hip: readonly [number, number], foot: number, f: readonly number[], near: boolean): void => {
    const [hx, hy] = to(hip[0], hip[1]);
    const ax = foot + (f[0] ?? 0) + p.bx * 0.5;
    const ay = G - 1.8 - (f[1] ?? 0);
    const k = ik(hx, hy, ax, ay, LEG[0], LEG[1], -1);
    cv.part(sdf.smooth(1, sdf.capsule(hx, hy, k.jx, k.jy, 2.6, 2.1), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 2.0, 1.6)), ramp(near ? [K1, S0] : [O, K1], { cuts: [0.55] }), { depth: 2 });
    // A heavy boot, toe forward.
    cv.part(sdf.capsule(k.ex - 1, k.ey + 0.5, k.ex + 2.8, k.ey + 0.9 - (f[1] ?? 0) * 0.2, 1.6, 1.2), ramp(near ? [O, K2] : [O, K1], { cuts: [0.7] }), { depth: 1.2 });
  };
  const sleeve = ramp([K1, K2, K3], { cuts: [0.4, 0.72] });
  const sleeveFar = ramp([O, K1, K2], { cuts: [0.4, 0.75] });
  const arm = (sh: readonly [number, number], tx: number, ty: number, shade: (l: Lit) => number) => {
    const [sx, sy] = to(sh[0], sh[1]);
    const k = ik(sx, sy, tx, ty, ARM[0], ARM[1], 1);
    cv.part(sdf.smooth(1, sdf.capsule(sx, sy, k.jx, k.jy, 2.6, 2.2), sdf.capsule(k.jx, k.jy, k.ex, k.ey, 2.2, 1.9)), shade, { depth: 2, contour: shade === sleeve ? K1 : 0 });
    cv.part(sdf.circle(k.ex, k.ey, 1.8), ramp([F0, F1], { cuts: [0.5] }), { depth: 1 });
    return k;
  };
  const armed = gear.armed && p.drop.length === 0;
  // The hands: the near one at its target, the far one back along the haft (or at the near one's side, unarmed).
  const [nhx, nhy] = hand(p.nh);
  const [fhx, fhy] = armed ? polar(nhx, nhy, p.ta + 180, p.grip) : to(p.nh[0]! - 4, p.nh[1]! - 1);
  const tool = armed ? (): [number, number] => (sex ? lantern(cv, nhx, nhy, p.ta, p.grip, p.ca, p.reach) : spade(cv, nhx, nhy, p.ta, p.grip)) : null;
  // ---- Behind: the far leg and the far arm (and the tool when it is raised behind him).
  leg(HIPS.far, FEET.far, p.ff, false);
  arm(SHOULDER.far, fhx, fhy, sleeveFar);
  const behindTip = tool && p.behind ? tool() : null;
  // ---- The near leg, the skirt (hung from the waist in frame space), the torso and the hump.
  leg(HIPS.near, FEET.near, p.nf, true);
  const wf = to(54.6, 38.6);
  const wb = to(42, 37.8);
  // A frock coat to the knee: the trousers and boots show below it.
  const hem = Math.min(G - 2, (wf[1] + wb[1]) / 2 + 8.6);
  const f = p.flut;
  const skirt: [number, number][] = [wf, [wf[0] + 2.4 - f * 0.25, hem], [(wf[0] + wb[0]) / 2 - f * 0.5, hem + 0.8], [wb[0] - 1.6 - f, hem - 0.6 + f * 0.15], wb];
  cv.part(sdf.poly(skirt), ramp([K1, K2], { cuts: [0.55] }), { depth: 3 });
  // The vent up the back of the skirt.
  cv.line((wb[0] + wf[0]) / 2 - 2 - f * 0.4, hem - 6, (wb[0] + wf[0]) / 2 - 2.6 - f * 0.5, hem, K1);
  const torso = sdf.smooth(2.2, sdf.poly([[44.6, 23.4], [52.6, 23.8], [55.2, 30], [54.8, 39.2], [42.4, 38.6], [40.4, 29.4]]), sdf.circle(44.2, 27.8, 4.6));
  cv.part(inBody(torso), (l: Lit) => {
    const [u] = from(l.x + 0.5, l.y + 0.5);
    // Coat buttons down the front edge.
    if (Math.abs(u - 53.6) < 0.5 && Math.round(from(l.x + 0.5, l.y + 0.5)[1]) % 3 === 0 && l.d < -0.8) return K3;
    return l.light > 0.72 ? K3 : l.light > 0.38 ? K2 : K1;
  }, { depth: 4, contour: K1 });
  // The collar turned up round the neck.
  cv.part(inBody(sdf.poly([[49.4, 22.2], [54.2, 22.8], [55.4, 25.6], [50.4, 26.2]])), ramp([K1, K2, K3], { cuts: [0.4, 0.7] }), { depth: 1.5, contour: O });
  // The coat's waist seam (coat pixels only).
  const coat = (x: number, y: number): boolean => [K1, K2, K3].includes(cv.get(x, y));
  {
    const [ax, ay] = to(41.6, 38.4);
    const [bx2, by2] = to(54.4, 38.8);
    for (const [x, y] of linePoints(Math.round(ax - 0.5), Math.round(ay - 0.5), Math.round(bx2 - 0.5), Math.round(by2 - 0.5))) if (coat(x, y)) cv.set(x, y, K1);
  }
  // ---- The tool in both hands (unless it is behind him), the near arm over it, then the head and hat over all.
  const tip: [number, number] | null = tool && !p.behind ? tool() : behindTip;
  arm(SHOULDER.near, nhx, nhy, sleeve);
  // ---- The head: his face (`MAN`); the hat.
  const hx = FACE.cx + (p.head[0] ?? 0);
  const hy = FACE.cy + (p.head[1] ?? 0);
  const [fx, fy] = to(hx, hy);
  if (Math.abs(p.lean) <= 45) {
    // Upright (a man keeps his head level): stamped, so the lean never smears his features.
    cv.stamp(Math.round(fx - 0.5) - 3, Math.round(fy - 0.5) - 3, MAN.join('\n'), { k: K1, d: B0, l: B1, h: PL, b: K2, s: K3, m: O, E: EY });
  } else {
    // Face down in the fall: the face turned into the shadow.
    const face = sdf.smooth(0.8, sdf.ellipse(hx, hy, 3.0, 3.5), sdf.capsule(hx + 2.2, hy - 0.6, hx + 3.9, hy + 1.2, 0.9, 0.7), sdf.ellipse(hx + 0.6, hy + 2.6, 2.4, 1.4));
    cv.part(inBody(face), ramp([B0, B1], { cuts: [0.6] }), { depth: 1.6 });
    cv.part(inBody(sdf.capsule(hx - 2.6, hy - 1.6, hx - 3.2, hy + 1.8, 1.2, 0.8)), ramp([O, K1], { cuts: [0.6] }), { depth: 1 });
  }
  // The stovepipe: a brim and a tall crown, dented, tilted back; a band.
  const tilt = rad(-4 - p.hat);
  const bx0 = hx - 0.6;
  const by0 = hy - 3.4;
  const rot = (x: number, y: number): [number, number] => [bx0 + (x - bx0) * Math.cos(tilt) - (y - by0) * Math.sin(tilt), by0 + (x - bx0) * Math.sin(tilt) + (y - by0) * Math.cos(tilt)];
  const crown = sdf.poly([rot(bx0 - 3.4, by0), rot(bx0 + 3.0, by0), rot(bx0 + 3.4, by0 - 8.6), rot(bx0 + 1.0, by0 - 9.6), rot(bx0 - 1.2, by0 - 8.8), rot(bx0 - 3.6, by0 - 9.2)]);
  cv.part(inBody(crown), (l: Lit) => {
    const [u, v] = from(l.x + 0.5, l.y + 0.5);
    const [ru, rv] = [bx0 + (u - bx0) * Math.cos(-tilt) - (v - by0) * Math.sin(-tilt), by0 + (u - bx0) * Math.sin(-tilt) + (v - by0) * Math.cos(-tilt)];
    void ru;
    if (rv > by0 - 2.2) return K3;
    return l.light > 0.62 ? K2 : K1;
  }, { depth: 2, contour: O });
  cv.part(inBody(sdf.ellipse(...rot(bx0 + 0.2, by0 + 0.2), 5.6, 1.15, tilt)), ramp([O, K1, K2], { cuts: [0.35, 0.7] }), { depth: 1 });
  if (p.drop.length === 3 && gear.armed) {
    if (sex) lantern(cv, p.drop[0]!, p.drop[1]!, p.drop[2]!, 8, p.drop[2]! - 60);
    else spade(cv, p.drop[0]!, p.drop[1]!, p.drop[2]!, 9);
  }
  cv.tidy({ spurs: false });
  cv.outline(O);
  // A dim pearl glint on the hat band's front (the mystic pass).
  {
    const [gx, gy] = to(...rot(bx0 + 1.8, by0 - 1.6));
    if (cv.get(Math.floor(gx), Math.floor(gy)) === K3) cv.set(Math.floor(gx), Math.floor(gy), PL);
  }
  // The runes down the blade's spine (iron pixels only): faint violet; the heart lit at a breath; all lit, the heart
  // ticked across, as he heaves; the heart pearl on the glint frame.
  if (!sex && armed && p.rune >= 0.3) {
    const iron = (x: number, y: number): boolean => [S0, S2].includes(cv.get(Math.floor(x), Math.floor(y)));
    const [fx, fy] = polar(nhx, nhy, p.ta, HAFT);
    RUNE_AT.forEach((u, i) => {
      const [x, y] = polar(fx, fy, p.ta, u);
      const heart = i === 1;
      const col = heart && p.rune >= 1.8 ? PL : (heart && p.rune >= 1) || p.rune >= 1.4 ? V1 : V0;
      if (iron(x, y)) cv.set(Math.floor(x), Math.floor(y), col);
      if (heart && p.rune >= 1.4)
        for (const side of [90, -90]) {
          const [ax, ay] = polar(x, y, p.ta + side, 1.3);
          if (iron(ax, ay)) cv.set(Math.floor(ax), Math.floor(ay), V0);
        }
    });
  }
  // The soul-wisp off the sexton's lantern (on clear pixels only): it leaves the cap's front shoulder, clear of the
  // chain, and curls up and away in a lazy S, swaying wider as it rises; pearl at the cap, violet above, dithering out.
  if (sex && armed && p.wisp >= 0 && tip) {
    const N = 12;
    const pts: [number, number][] = [];
    for (let j = 0; j < N; j++) {
      const k = j / (N - 1);
      const x = tip[0] + 2.5 + 2.2 * k + Math.sin(Math.PI * 2 * p.wisp + k * 5) * (0.3 + 1.2 * k) - p.drift * k;
      pts.push([Math.round(x - 0.5), Math.floor(tip[1] + 0.5) - j]);
    }
    const seen = new Set<string>();
    pts.forEach(([x, y], j) => {
      const prev = pts[j - 1];
      const run = prev ? linePoints(prev[0], prev[1], x, y).slice(1) : [[x, y] as [number, number]];
      for (const [X, Y] of run) {
        if (seen.has(`${X},${Y}`) || cv.get(X, Y) !== 0) continue;
        seen.add(`${X},${Y}`);
        const k = j / (N - 1);
        if (k > 0.5 && !keepAt(X, Y, (k - 0.5) / 0.6)) continue;
        cv.set(X, Y, k < 0.3 ? PL : k < 0.6 ? V1 : V0);
      }
    });
  }
  // The smear: the tool's path since the last frame, pale and broad by the tool, thinning and breaking behind it.
  if (p.trail.length >= 4) {
    const pts: [number, number][] = [];
    for (let i = 0; i < p.trail.length; i += 2) pts.push([p.trail[i]!, p.trail[i + 1]!]);
    const n = pts.length - 1;
    const [hot, cold] = sex ? [PL, B1] : [WH, S2];
    for (let i = 0; i < n; i++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[i + 1]!;
      const age = 1 - (i + 1) / n;
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 1.5));
      for (let s = 0; s <= steps; s++) {
        const x = ax + ((bx - ax) * s) / steps;
        const y = ay + ((by - ay) * s) / steps;
        if (age > 0.6 && (Math.floor(x) + Math.floor(y)) % 3 === 0) continue;
        const w = age < 0.3 ? 1.4 : age < 0.6 ? 0.9 : 0.4;
        for (let dy = -w; dy <= w; dy += 0.7)
          for (let dx = -w; dx <= w; dx += 0.7) {
            const X = Math.floor(x + dx);
            const Y = Math.floor(y + dy);
            if (Y < H && cv.get(X, Y) === 0) cv.set(X, Y, age < 0.35 ? hot : cold);
          }
      }
    }
  }
  // Clods and cloud spray thrown up where the blade bit.
  if (p.clods > 0 && tip) {
    const X = Math.floor(tip[0]);
    const spray: [number, number, number][] = [[-4, -3, WH], [-2, -6, S2], [1, -5, WH], [3, -8, S0], [5, -3, WH], [-6, -1, S2], [6, -6, S2], [0, -9, WH]];
    for (const [dx, dy, col] of spray) {
      const Y = Math.floor(G - 1 + dy * p.clods);
      const XX = X + Math.round(dx * (0.6 + p.clods * 0.6));
      if (cv.get(XX, Y) === 0) cv.set(XX, Y, col);
    }
  }
  if (p.glint && tip) {
    const X = Math.floor(tip[0]);
    const Y = Math.floor(tip[1]);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, -2]] as const) cv.set(X + dx, Y + dy, dx === 0 && dy === 0 ? GL : Math.abs(dx) > 1 || Math.abs(dy) > 1 ? (sex ? B1 : S2) : sex ? PL : WH);
  }
  return cv.rows();
}

// ---- Clips.
const TAU = Math.PI * 2;
type Clip = string[][];

function clipsFor(sex: boolean): Record<string, Clip> {
  const gear: Gear = { sexton: sex, armed: true };
  const draw = (q: GdPose): string[] => paint(q, gear);
  const base = sex ? SEX_BASE : BASE;
  const NH = base.nh;

  // Idle: a heavy breath, the shoulders rising and falling, the tool's head settling (the lantern swaying a little);
  // the runes breathe with him (the heart lit at the top of the breath), the soul-wisp sways up off the lantern.
  const idle = frames(6).map((t) => {
    const b = 0.5 - 0.5 * Math.cos(TAU * t);
    return draw({ ...base, by: Math.round(b * 0.8 - 0.4), lean: base.lean + 1.4 * b, head: [0.2 * b, 0.4 * b], nh: [NH[0]!, NH[1]! + 0.5 * b], ta: base.ta + (sex ? 2 * b : -1.5 * b), ca: -90 + 6 * Math.sin(TAU * t), rune: 0.4 + 0.7 * b, wisp: t, drift: 0.6 });
  });

  // A lumbering walk: short heavy strides, the body dipping on each footfall and rising between, the skirt swinging.
  const STRIDE = 3.6;
  const foot = (u0: number): [number, number] => {
    const u = ((u0 % 1) + 1) % 1;
    if (u < 0.5) return [STRIDE - 2 * STRIDE * (u / 0.5), 0];
    const s = (u - 0.5) / 0.5;
    return [-STRIDE + 2 * STRIDE * ease.inOut(s), Math.sin(s * Math.PI) * 2.2];
  };
  const move = frames(8).map((t) => {
    const s = Math.sin(TAU * t);
    const dip = Math.cos(TAU * t * 2);
    return draw({
      ...base, lean: base.lean + 3, by: dip > 0.5 ? 1 : dip < -0.5 ? -0.6 : 0, crouch: base.crouch + 0.4, nf: foot(t), ff: foot(t + 0.5), flut: 1.4 + 0.6 * dip,
      head: [0.3, dip > 0.5 ? 0.5 : 0], nh: [NH[0]! + 0.8 * s, NH[1]! + 0.4 * dip], ta: base.ta + (sex ? -4 * s : 3 * s), ca: -96 - 8 * s,
      wisp: t, drift: 1.2,
    });
  });

  // The windup (12 frames). The digger heaves the spade up behind his head, leaning far back, his weight on the back
  // foot; the sexton swings the pole low behind him, the lantern trailing. The glint on the last frame.
  const WINDUP: Key<GdPose>[] = sex
    ? [
        { at: 0, pose: {} },
        { at: 0.14, pose: { lean: 13, crouch: 0.9, nh: [54, 35.6], ta: 72, behind: true }, ease: ease.out },
        { at: 0.3, pose: { lean: 10, crouch: 1.4, head: [-0.3, 0.2], ff: [-1.6, 0], nh: [50.6, 37], ta: 120, ca: -70, flut: -0.6 }, ease: ease.out },
        { at: 0.62, pose: { lean: 4, crouch: 3, head: [-0.6, 0.4], ff: [-3.2, 0], nf: [1.2, 0], nh: [43.6, 39], ta: 196, ca: -110, flut: -1.2 }, ease: ease.inOut },
        { at: 0.88, pose: { lean: 2, crouch: 3.6, nh: [42.6, 39.6], ta: 204, ca: -100 }, ease: ease.inOut },
        { at: 1, pose: { lean: 2, crouch: 3.8, nh: [42.4, 39.8], ta: 206, ca: -94, glint: true }, ease: ease.out },
      ]
    : [
        { at: 0, pose: {} },
        { at: 0.3, pose: { lean: 24, crouch: 2.6, head: [0.4, 0.6], ff: [-1, 0], nf: [0.6, 0], nh: [48.6, 39.6], ta: -112, flut: 0.6, rune: 0.8 }, ease: ease.inOut },
        { at: 0.56, pose: { lean: 6, crouch: 2.4, head: [0.6, 0], hat: 2, ff: [-3, 0], nf: [1, 0], nh: [45.4, 24], ta: -188, flut: -0.6, behind: true, rune: 1.2 }, ease: ease.inOut },
        { at: 0.84, pose: { lean: -5, crouch: 3, head: [1, -0.2], hat: 5, nh: [44.6, 15.6], ta: -214, rune: 1.6 }, ease: ease.inOut },
        { at: 1, pose: { lean: -6, crouch: 3.2, head: [1.1, -0.2], nh: [44.4, 15.2], ta: -211, glint: true, rune: 2 }, ease: ease.out },
      ];
  const windup = sample(base, WINDUP, frames(12, true)).map(draw);

  // The strike (6 frames): the digger's slam (most of the travel before the first frame, the blade in the cloud by the
  // second, the body following through over it); the sexton's sweep (the pole round low in front, the lantern skimming
  // the floor on its chain and swinging up past the front). Each frame smeared along the tool's path.
  const w = sample(base, WINDUP, [1])[0]!;
  const last = { ...w, ta: sex ? w.ta : w.ta + 360 };
  const STRIKE: Key<GdPose>[] = sex
    ? [
        { at: 0, pose: { ...last, glint: false } },
        { at: 0.18, pose: { lean: 18, crouch: 3.4, head: [0.4, 0.4], ff: [-2.4, 0], nf: [2.4, 0], nh: [53, 36], ta: 280, reach: 0.3, ca: 200, flut: 1, behind: false }, ease: ease.in },
        { at: 0.42, pose: { lean: 26, crouch: 3.6, nh: [60.7, 33.8], ta: 350, reach: 1, ca: 196, flut: 2 }, ease: ease.out },
        { at: 0.66, pose: { lean: 28, crouch: 3.4, nh: [62.3, 32.6], ta: 352, ca: 236, flut: 2.4 }, ease: ease.inOut },
        { at: 1, pose: { lean: 24, crouch: 2.8, head: [0.3, 0.3], nh: [61.3, 32.8], ta: 356, ca: 312, flut: 1.4 }, ease: ease.out },
      ]
    : [
        { at: 0, pose: { ...last, glint: false, rune: 1.6 } },
        { at: 0.1, pose: { lean: 18, crouch: 2.4, head: [0.6, 0.2], hat: 0, nh: [55.6, 22], ta: 70, flut: 0.6, behind: false }, ease: ease.in },
        { at: 0.2, pose: { lean: 38, crouch: 4.6, head: [0.8, 0.8], hat: -2, ff: [-2.6, 0], nf: [2.6, 0], nh: [59.4, 28.3], ta: -30, flut: 2.2, rune: 1.5 }, ease: ease.in },
        { at: 0.5, pose: { lean: 42, crouch: 5.4, nh: [58.9, 26.9], ta: -31, flut: 2.6, clods: 1, rune: 1.1 }, ease: ease.out },
        { at: 1, pose: { lean: 36, crouch: 4.8, head: [0.6, 0.6], nh: [59.9, 28.9], ta: -31, flut: 1.4, clods: 0, rune: 0.6 }, ease: ease.inOut },
      ];
  const strikeTimes = [0.06, 0.2, 0.4, 0.6, 0.8, 1];
  const strikePoses = sample(base, STRIKE, strikeTimes).map((q, i) => {
    const t0 = i === 0 ? 0 : strikeTimes[i - 1]!;
    const fine = Array.from({ length: 7 }, (_, j) => t0 + ((strikeTimes[i]! - t0) * j) / 6);
    const trail = i <= (sex ? 3 : 1) ? sample(base, STRIKE, fine).flatMap((f) => tipOf(f, sex)) : [];
    return { ...q, trail, clods: sex ? 0 : i === 1 ? 0.5 : i === 2 ? 1 : i === 3 ? 0.6 : 0 };
  });
  const attack = strikePoses.map(draw);
  const end = strikePoses[strikePoses.length - 1]!;

  // Stuck (the digger's, looped): he tugs at the haft, leaning back and heaving, the blade fast in the cloud. The
  // sexton's is a held breath over the lantern (unused by the brain, there for the clip set).
  const stuck = frames(6).map((t) => {
    const s = Math.sin(TAU * t);
    const pull = 0.5 - 0.5 * Math.cos(TAU * t);
    return sex
      ? draw({ ...end, by: Math.round(pull * 0.6), ca: -90 + 10 * s, wisp: t, drift: 0.6 })
      : draw({ ...end, lean: 30 - 9 * pull, crouch: 4.6 + 0.6 * pull, head: [0.3 - 0.6 * pull, 0.6], nh: [60.6 - 1.3 * pull, 31.5 + 1.4 * pull], ta: -31 - 3 * pull, ff: [-2.6 - 0.8 * pull, 0], flut: 1 + pull, rune: 0.5 });
  });

  // The recovery: the digger wrenches the spade free (a jerk back, the blade up out of the cloud) and settles back to
  // stand; the sexton's lantern swings back down on its chain and he draws the pole upright.
  const RECOVER: Key<GdPose>[] = sex
    ? [
        { at: 0, pose: { ...end } },
        { at: 0.3, pose: { lean: 22, crouch: 2.2, nh: [59.6, 34], ta: 372, ca: 262, flut: 0.8 }, ease: ease.out },
        { at: 0.6, pose: { lean: 18, crouch: 1.2, nh: [57, 35], ta: 400, ca: 282, flut: 0.3 }, ease: ease.inOut },
        { at: 1, pose: { ...base, ta: base.ta + 360, ca: 270, wisp: 0, drift: 0.6 }, ease: ease.inOut },
      ]
    : [
        { at: 0, pose: { ...end, lean: 22, crouch: 5, nh: [60.5, 33.4], ta: -32, clods: 0 } },
        { at: 0.18, pose: { lean: 6, crouch: 4, head: [-0.6, 0.2], nh: [57, 36.4], ta: -22, ff: [-3, 0], flut: 0.6, clods: 0.5 }, ease: ease.outExpo },
        { at: 0.5, pose: { lean: 11, crouch: 2.2, head: [-0.2, 0.2], nh: [56.6, 36.4], ta: -44, ff: [-1.6, 0], clods: 0 }, ease: ease.out },
        { at: 1, pose: { ...base }, ease: ease.inOut },
      ];
  const recover = sample(base, RECOVER, frames(8, true)).map(draw);

  // Death: he sinks to his knees, the tool slipping from his hands, and topples forward onto his face; the hat rolls off
  // at the end (it stays on: the crown just tips).
  const DEATH: Key<GdPose>[] = [
    { at: 0, pose: { lean: 8, crouch: 1.4, head: [-0.6, 0.2], bx: -0.8, rune: 1.2 } },
    { at: 0.25, pose: { lean: 14, crouch: 6, head: [0.2, 0.8], nf: [1.2, 0], ff: [-2.4, 0], hat: 8, drop: sex ? [64, 47, -20] : [62, 52.6, -8], rune: 0 }, ease: ease.out },
    { at: 0.5, pose: { lean: 26, crouch: 10, head: [0.4, 1.2], nf: [-1, 0], ff: [-5, 0], nh: [57, 46], hat: 14 }, ease: ease.inOut },
    { at: 0.8, pose: { lean: 64, crouch: 12, bx: 1, head: [0.6, 1.2], ff: [-6.4, 0], nh: [62, 50], hat: 24 }, ease: ease.in },
    { at: 1, pose: { lean: 80, crouch: 12.6, bx: 1.6, nh: [64, 52], hat: 30 }, ease: ease.out },
  ];
  const death = sample(base, DEATH, frames(8, true)).map(draw);

  return { idle, move, windup, attack, stuck, recover, death };
}

/** Struck (gear-free, the digger's look): rocked back on his heels, then gathering himself. */
function hurtClip(): Clip {
  const gear: Gear = { sexton: false, armed: false };
  return [
    paint({ ...BASE, lean: 4, crouch: 1.4, bx: -1.2, head: [-0.8, -0.2], hat: 6, ff: [-1.6, 0], nh: [53, 33], flut: -1 }, gear),
    paint({ ...BASE, lean: 8, crouch: 1.8, bx: -0.8, head: [-0.5, 0], hat: 4, ff: [-1, 0], nh: [54, 34], flut: -0.4 }, gear),
    paint({ ...BASE, lean: 13, crouch: 1, bx: -0.3, head: [-0.2, 0], hat: 1, nh: [55, 35] }, gear),
  ];
}

const clips: Record<string, Clip> = {};
for (const [k, v] of Object.entries(clipsFor(false))) clips[k] = v;
for (const [k, v] of Object.entries(clipsFor(true))) clips[`${k}Sexton`] = v;
clips['hurt'] = hurtClip();

const sheet: GridSheet = { id: 'spades-gravedigger', palette, frameW: W, frameH: H, clips };

export default sheet;
