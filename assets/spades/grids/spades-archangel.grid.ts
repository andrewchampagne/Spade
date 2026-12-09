/**
 * Archangel (P3-SP-T05, ♠ flitter M, 20×30 hurtbox; the user: "one of them should have an archangel style feel"): the ♠
 * showpiece; made monstrous in P3-SP-T10 (the user: "or monstrous archangel type"). A tall armoured archangel of pearl
 * and bronze, facing right: a smooth faceless pearl helm with a swept fin and a thin crimson visor slit, a ring of pale
 * pearl light behind and above the head set with eight ink thorns (long and short by turns; drawn over the clear sky
 * and the far wings behind it, never the near ones), bronze pauldrons, gorget, belt and gauntlets, a flowing white
 * tabard with a violet band and lining, and a long spear of pearl light. Four great wings, all behind the body (so the
 * armoured figure reads whole in front of them): the near pair cloud-white with ink-black tips (their upper faces), the
 * far pair the violet undersides, ink-tipped, rising behind and above the near ones; their ink tips and the 1-px ink
 * outline make it read on white cloud. Four watching eyes among the feathers, just off the leading edges (two on the
 * near upper wing, one on the near lower, one on the far upper): ink almonds, white eyeballs, crimson irises looking
 * ahead, opening wide while the halo flares (the Judgement draw, the Sanctus); they close as it breaks apart.
 *
 * 96×84 frames; the body's centre on the frame's centre column (48), its feet (the hem, the hitbox's bottom) on row 68:
 * the frame sits 16 px low (the def's `origin`), the room around is the wingspan, the raised spear and the lodged spear.
 * Each frame is painted from a pose (`AaPose`) with the animation kit (`assets/core/animkit.ts`): the body is a rigid
 * set of signed-distance parts tilted about its centre (a dive is re-drawn at its angle, never rotated pixels); each wing
 * a curled leading edge with a fan of tapered feathers hung from it (folded or spread by `fan`), shaded by the kit's
 * light; the near arm by two-bone IK to its hand, the spear through the hand; then the outline (ink, softer violet-grey
 * on the pearl light), the halo's thorns, the wings' eyes, the visor, the glint.
 * Clips (the def's fps fit the brain's ticks): `idle` 8 (a slow wing beat, the halo's shimmer circling), `move` 8 (the
 * same, leaning into the drift), `windup` 12 (Judgement: it gathers, then spreads all four wings, the spear drawn back
 * over its head, the halo flaring; the glint on the spear's tip last), `brace` 4 (that drawn pose, held), `attack` 4 (the
 * dive: tilted 30° along its line, wings swept back, the spear thrust), `hang` 4, `lodged` 6 (the spear in the floor,
 * wings drooped, the halo dim), `recover` 8 (a great downstroke up and back to rest), `pillar` 10 (Sanctus: the spear
 * raised to the sky, the wings opened up; the glint on its tip last), `praise` 4 (held), `cast` 6 (the spear blazes,
 * then lowers), `hurt` 3, `death` 8 (cracks of light, it breaks apart into feathers, the halo falls and fades); and
 * `column` 6, the Sanctus Pillar's light (2 tiles wide, 4 high, its foot on row 74: a flipbook, fx only).
 * 16 colours: `SPADES` ink ×2, violet ×2, shadow ×2, cloud ×3, pearl ×3, bronze ×2, crimson + the glint. Drawn new.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, ik, polar, rad, ramp, sample, sdf, type Key, type Lit, type Sdf } from '../../core/animkit.ts';

const W = 96;
const H = 84;
/** The feet (the hem's bottom edge) and the body's centre at rest. */
const BOT = 68;
const CX = 48;
const CY = 53;
const r = SPADES.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('ink', 0), c('ink', 2), c('violet', 0), c('violet', 1), c('shadow', 1), c('shadow', 2), c('cloud', 2), c('cloud', 3),
  c('cloud', 4), c('pearl', 0), c('pearl', 1), c('pearl', 2), c('bronze', 0), c('bronze', 1), c('crimson', 1), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const K2 = 2;
const V0 = 3;
const V1 = 4;
const S1 = 5;
const S2 = 6;
const C2 = 7;
const C3 = 8;
const WH = 9;
const P0 = 10;
const P1 = 11;
const P2 = 12;
const B0 = 13;
const B1 = 14;
const CR = 15;
const GL = 16;
/** Light colours: their outline is the softer violet-grey. */
const LIGHT = new Set([P1, P2, WH]);

type Pt = [number, number];

export type AaPose = {
  /** Body offset (px, rounded) and tilt (degrees, + nose down) about its centre. */
  bx: number;
  by: number;
  tilt: number;
  /** The near wings' leading-edge angles (body degrees: 90 up, 180 back) and fans (0 folded … 1 spread). */
  wu: number;
  wl: number;
  fu: number;
  fl: number;
  /** The far wings' angles relative to the near ones (degrees). */
  fwu: number;
  fwl: number;
  /** The near and far hands' targets (rest-frame px; they tilt with the body). */
  nh: readonly number[];
  fh: readonly number[];
  /** The spear's angle (body degrees, 0 forward, 90 up) and brightness (1 normal, 2 blazing). */
  sa: number;
  lit: number;
  spear: boolean;
  /** The halo: brightness (0 dim … 1 … 2 flaring), radius change (px), the shimmer's place round it (0–1). */
  halo: number;
  hr: number;
  shim: number;
  /** The tabard's hem trailing back (px). */
  flut: number;
  glint: boolean;
  /** Lodged: nothing below the floor line. */
  lodge: boolean;
  /** Death: cracks of light (0–1), the body broken away (0–1), the halo's fall (px). */
  crack: number;
  shatter: number;
  drop: number;
};

export const REST: AaPose = {
  bx: 0, by: 0, tilt: 4, wu: 128, wl: 188, fu: 0.55, fl: 0.5, fwu: -34, fwl: -26, nh: [54, 55.6], fh: [51.4, 56.4], sa: 78, lit: 1,
  spear: true, halo: 1, hr: 0, shim: 0, flut: 1, glint: false, lodge: false, crack: 0, shatter: 0, drop: 0,
};

// ---- The body's frame (rest-frame px).
const NEAR_SH: Pt = [48.2, 48.6];
const FAR_SH: Pt = [45.6, 49.2];
const ARM = [8.5, 8.5] as const;
const ROOT = { nu: [44.8, 49.2], nl: [45.2, 52.2], fu: [46.8, 48.4], fl: [46.8, 51.6] } as const;
const WING = { upper: 23, lower: 16, far: 0.86, curl: 14 } as const;
const HALO: Pt = [47, 35.2];
/** The spear: the butt behind the hand, the blade's foot and tip ahead of it (px). */
const SPEAR = { butt: 13, foot: 21, tip: 27.5, half: 1.9 } as const;

function body(p: AaPose) {
  const a = rad(p.tilt);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const ox = CX + Math.round(p.bx);
  const oy = CY + Math.round(p.by);
  /** Rest frame → frame. */
  const to = (x: number, y: number): Pt => {
    const dx = x - CX;
    const dy = y - CY;
    return [ox + dx * ca - dy * sa, oy + dx * sa + dy * ca];
  };
  const from = (x: number, y: number): Pt => {
    const dx = x - ox;
    const dy = y - oy;
    return [CX + dx * ca + dy * sa, CY - dx * sa + dy * ca];
  };
  const inBody = (s: Sdf): Sdf => (x, y) => {
    const [u, v] = from(x, y);
    return s(u, v);
  };
  /** A body angle (degrees) in frame space. */
  const ang = (deg: number): number => deg - p.tilt;
  return { to, from, inBody, ang };
}

/** The near hand's place (frame px) and the spear's ends for a pose. */
export function spearOf(p: AaPose): { hand: Pt; butt: Pt; foot: Pt; tip: Pt } {
  const b = body(p);
  const [sx, sy] = b.to(NEAR_SH[0], NEAR_SH[1]);
  const [tx, ty] = b.to(p.nh[0]!, p.nh[1]!);
  const k = ik(sx, sy, tx, ty, ARM[0], ARM[1], 1);
  const a = b.ang(p.sa);
  return { hand: [k.ex, k.ey], butt: polar(k.ex, k.ey, a + 180, SPEAR.butt), foot: polar(k.ex, k.ey, a, SPEAR.foot), tip: polar(k.ex, k.ey, a, SPEAR.tip) };
}

/** A point along a wing's curled leading edge (t 0 root … 1 wrist), frame px; and the edge's angle there. */
function edge(root: Pt, ang: number, len: number, t: number): { x: number; y: number; a: number } {
  const n = 8;
  let x = root[0];
  let y = root[1];
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) / n) * t;
    const a = rad(ang + WING.curl * s);
    x += (Math.cos(a) * len * t) / n;
    y -= (Math.sin(a) * len * t) / n;
  }
  return { x, y, a: ang + WING.curl * t };
}

/** One wing: feathers fanned from the leading edge (the tips first, the coverts last). `far`: the violet underside. */
function wing(cv: Canvas, root: Pt, ang: number, len: number, fan: number, n: number, far: boolean): void {
  const fanDeg = 14 + 66 * fan;
  for (let i = n - 1; i >= 0; i--) {
    const k = i / (n - 1);
    const e = edge(root, ang, len, 0.3 + 0.7 * k);
    const phi = e.a + fanDeg * (1 - k) + 5;
    const fl = len * (0.6 + 0.38 * k);
    const [ex, ey] = polar(e.x, e.y, phi, fl);
    const dx = ex - e.x;
    const dy = ey - e.y;
    const l2 = dx * dx + dy * dy;
    const shade = (l: Lit): number => {
      const u = ((l.x + 0.5 - e.x) * dx + (l.y + 0.5 - e.y) * dy) / l2;
      if (u > 0.74) return K2;
      if (far) return l.light > 0.5 ? V1 : V0;
      return l.light > 0.66 ? C3 : l.light > 0.4 ? C2 : S2;
    };
    cv.part(sdf.capsule(e.x, e.y, ex, ey, 2.3, 1.1), shade, { depth: 2.2, contour: far ? K2 : S1 });
  }
  // The coverts along the leading edge, over the feathers' roots.
  const m = edge(root, ang, len, 0.55);
  const w = edge(root, ang, len, 0.95);
  const cov = sdf.smooth(1, sdf.capsule(root[0], root[1], m.x, m.y, 2.7, 1.9), sdf.capsule(m.x, m.y, w.x, w.y, 1.9, 1.1));
  cv.part(cov, far ? ramp([V0, V1], { cuts: [0.5] }) : ramp([S2, C2, C3], { cuts: [0.36, 0.64], rim: WH }), { depth: 2.5, contour: far ? K2 : S1 });
}

/** A cheap hash in [0, 1) for the shatter's pieces and the loose feathers. */
const h01 = (a: number, b: number): number => {
  let x = (a * 374761393 + b * 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

/** The halo ring at (x, y): radius by `hr`, tones by brightness, the shimmer's bright arc. */
function halo(cv: Canvas, x: number, y: number, p: AaPose): number {
  if (p.halo <= 0.05) return -1;
  const ro = 7 + p.hr;
  const ri = ro - 2;
  const ringShape = sdf.sub(sdf.circle(x, y, ro), sdf.circle(x, y, ri));
  const shade = (l: Lit): number => {
    const a = (Math.atan2(-(l.y + 0.5 - y), l.x + 0.5 - x) / (Math.PI * 2) + 1) % 1;
    const da = Math.abs(((a - p.shim + 1.5) % 1) - 0.5);
    // A dim halo is broken: only every other arc.
    if (p.halo < 0.5 && Math.floor(a * 10) % 2 === 1) return 0;
    if (p.halo >= 1.5) return da < 0.12 || l.d < -1 ? WH : P2;
    if (da < 0.07 && p.halo >= 0.9) return WH;
    return p.halo < 0.7 ? P1 : -l.d > 0.85 ? P2 : P1;
  };
  return cv.part(ringShape, shade, { depth: 1 });
}

/** The halo's thorns: eight ink spikes out of the ring, long and short by turns (over clear pixels, its outline or the far wings behind it). */
function thorns(cv: Canvas, x: number, y: number, p: AaPose): void {
  if (p.halo <= 0.05) return;
  const ro = 7 + p.hr;
  for (let k = 0; k < 8; k++) {
    if (p.halo < 0.5 && k % 2 === 1) continue;
    const a = rad(k * 45 + 22.5);
    for (let rr = ro + 0.6; rr <= ro + (k % 2 ? 1.6 : 3.1); rr += 0.7) {
      const X = Math.round(x + Math.cos(a) * rr - 0.5);
      const Y = Math.round(y - Math.sin(a) * rr - 0.5);
      if ([0, S1, V0, V1].includes(cv.get(X, Y))) cv.set(X, Y, O);
    }
  }
}

/** A watching eye in a wing (on wing pixels only): an ink almond, a white eyeball, the crimson iris looking ahead. */
function eye(cv: Canvas, x: number, y: number, wide: boolean): void {
  const wingish = (c: number): boolean => [S1, S2, C2, C3, WH, V0, V1, K2].includes(c);
  if (!wingish(cv.get(x, y)) || !wingish(cv.get(x + 1, y))) return;
  const art = wide ? ['.OO.', 'OWCO', 'OWWO', '.OO.'] : ['.OO.', 'OWCO', '.OO.'];
  cv.stamp(x - 1, y - 1, art.join('\n'), { O, W: WH, C: CR });
}

/** Paints one archangel frame. */
function paint(p: AaPose): string[] {
  const cv = new Canvas(W, H);
  const b = body(p);
  /** The pearl light's parts (the halo, the spear): their outline is the softer violet-grey. */
  const lights = new Set<number>();
  const spearish = (x: number, y: number): boolean =>
    [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => cv.get(x + dx!, y + dy!) !== 0 && lights.has(cv.own[(y + dy!) * W + x + dx!]!));
  const T = (q: readonly number[]): Pt => b.to(q[0]!, q[1]!);
  // The far wings (the violet undersides), behind everything.
  wing(cv, T(ROOT.fl), b.ang(p.wl + p.fwl), WING.lower * WING.far, p.fl, 5, true);
  wing(cv, T(ROOT.fu), b.ang(p.wu + p.fwu), WING.upper * WING.far, p.fu, 7, true);
  // The halo behind the head (it falls in frame space when it dies).
  const [hx, hy] = T(HALO);
  if (p.drop === 0) lights.add(halo(cv, hx, hy, p));
  // The tabard's violet lining trailing behind.
  const f = p.flut;
  cv.part(b.inBody(sdf.poly([[45.2, 57.4], [49.6, 57.6], [47.6 - f * 0.4, 67.9], [42.4 - f, 67.2], [40.6 - f, 64.4]])), ramp([V0, V1], { cuts: [0.45] }), { depth: 2 });
  // The far arm, in shadow, behind the torso.
  {
    const [sx, sy] = T(FAR_SH);
    const [tx, ty] = T(p.fh);
    const k = ik(sx, sy, tx, ty, ARM[0], ARM[1], 1);
    cv.part(sdf.capsule(sx, sy, k.jx, k.jy, 1.6, 1.3), ramp([B0, P0], { cuts: [0.5] }), { depth: 1.5 });
    cv.part(sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.3, 1.5), ramp([B0, B1], { cuts: [0.6] }), { depth: 1.5 });
  }
  // The near wings, behind the body (the whole figure reads in front of its wings).
  wing(cv, T(ROOT.nl), b.ang(p.wl), WING.lower, p.fl, 5, false);
  wing(cv, T(ROOT.nu), b.ang(p.wu), WING.upper, p.fu, 7, false);
  // The breastplate and the gorget (pearl), the belt (bronze).
  const armour = ramp([B0, P0, P1, P2], { cuts: [0.2, 0.4, 0.68], rim: WH });
  cv.part(b.inBody(sdf.smooth(1.5, sdf.ellipse(49.6, 52, 5.2, 4.2), sdf.box(48.6, 54.8, 4.4, 2.8, 0, 1.2))), armour, { depth: 3.5, contour: O });
  cv.part(b.inBody(sdf.box(48.7, 57.6, 4.6, 0.95, 0, 0.4)), ramp([B0, B1], { cuts: [0.5] }), { depth: 1, contour: O });
  // The tabard's front: white, the hem cut in long tatters, a violet band down its middle.
  const tab = b.inBody(sdf.poly([[45.4, 58.2], [52.8, 58.2], [54.4, 63.6], [54.2, 67.9], [51.8, 66], [49.8, 67.9], [47.4, 66.2], [44.8 - f * 0.6, 67.7], [44.2 - f * 0.2, 62.4]]));
  cv.part(tab, ramp([S2, C2, C3], { cuts: [0.3, 0.6] }), { depth: 2.5, contour: S1 });
  cv.part(sdf.inter(tab, b.inBody(sdf.box(50, 63, 1.1, 5.4))), ramp([V0, V1], { cuts: [0.4] }), { depth: 1, onPaint: true });
  // The near pauldron (bronze), the gorget, the helm with its swept fin.
  cv.part(b.inBody(sdf.ellipse(47.6, 50, 3.9, 2.7, -0.25)), ramp([B0, B1, P2], { cuts: [0.4, 0.8] }), { depth: 2, contour: O });
  cv.part(b.inBody(sdf.ellipse(49.6, 47.6, 2.9, 1.4)), ramp([B0, B1], { cuts: [0.5] }), { depth: 1, contour: O });
  cv.part(b.inBody(sdf.capsule(47.6, 38.6, 43, 35, 1.7, 0.5)), ramp([P0, P1, P2], { cuts: [0.35, 0.68] }), { depth: 1.5, contour: O });
  const helm = sdf.smooth(1.4, sdf.ellipse(50.2, 41.4, 3.8, 5.1), sdf.ellipse(51.4, 44.4, 2.8, 2.1));
  cv.part(b.inBody(helm), armour, { depth: 3.5, contour: O });
  // The spear of pearl light, then the near arm over it (pearl upper arm, bronze gauntlet).
  const sp = spearOf(p);
  if (p.spear) {
    const hot = p.lit >= 2;
    let shaft: Sdf = sdf.capsule(sp.butt[0], sp.butt[1], sp.foot[0], sp.foot[1], 0.95);
    const a = b.ang(p.sa);
    const blade = sdf.poly([polar(sp.foot[0], sp.foot[1], a + 90, 1.1), polar(sp.foot[0], sp.foot[1], a + 180, 0.6), polar(sp.foot[0], sp.foot[1], a - 90, 1.1), polar(...polar(sp.foot[0], sp.foot[1], a, 2.6), a - 90, SPEAR.half), sp.tip, polar(...polar(sp.foot[0], sp.foot[1], a, 2.6), a + 90, SPEAR.half)] as Pt[]);
    let bl: Sdf = sdf.grow(blade, 0.3);
    if (p.lodge) {
      shaft = sdf.above(shaft, BOT);
      bl = sdf.above(bl, BOT);
    }
    lights.add(cv.part(shaft, hot ? () => WH : ramp([P2, WH], { cuts: [0.75] }), { depth: 1 }));
    lights.add(cv.part(bl, hot ? () => WH : ramp([P2, WH], { cuts: [0.5] }), { depth: 1.5 }));
    // The crossguard: a small bronze bar at the blade's foot.
    const [g0x, g0y] = polar(sp.foot[0], sp.foot[1], a + 90, 2);
    const [g1x, g1y] = polar(sp.foot[0], sp.foot[1], a - 90, 2);
    cv.part(sdf.capsule(g0x, g0y, g1x, g1y, 0.7), ramp([B0, B1], { cuts: [0.5] }), { depth: 1 });
  }
  {
    const [sx, sy] = T(NEAR_SH);
    const k = ik(sx, sy, sp.hand[0], sp.hand[1], ARM[0], ARM[1], 1);
    cv.part(sdf.capsule(sx, sy, k.jx, k.jy, 1.8, 1.5), armour, { depth: 2, contour: O });
    cv.part(sdf.capsule(k.jx, k.jy, k.ex, k.ey, 1.5, 1.7), ramp([B0, B1, P1], { cuts: [0.45, 0.8] }), { depth: 1.5, contour: O });
  }
  // Death: cracks of light across the armour, then the body breaks away in pieces.
  if (p.crack > 0) {
    const n = Math.round(p.crack * 6);
    for (let i = 0; i < n; i++) {
      const [x0, y0] = T([46 + h01(i, 1) * 8, 40 + h01(i, 2) * 24]);
      const ca = h01(i, 3) * 360;
      const [x1, y1] = polar(x0, y0, ca, 3 + h01(i, 4) * 4);
      const [x2, y2] = polar(x1, y1, ca + 40 - h01(i, 5) * 80, 2 + h01(i, 6) * 3);
      cv.line(x0, y0, x1, y1, (t) => (cv.get(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t)) ? WH : 0));
      cv.line(x1, y1, x2, y2, (t) => (cv.get(Math.round(x1 + (x2 - x1) * t), Math.round(y1 + (y2 - y1) * t)) ? P2 : 0));
    }
  }
  if (p.shatter > 0)
    for (let y = 0; y < H; y += 2)
      for (let x = 0; x < W; x += 2)
        if (h01(x >> 1, y >> 1) * 0.8 + (Math.abs(y - CY) / 40) * 0.2 < p.shatter) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) cv.set(x + dx!, y + dy!, 0);
  cv.tidy({ spurs: false });
  // The outline: ink, but softer violet-grey on the pearl light (the spear, the halo).
  cv.outline(O, { pick: (nb, x, y) => (LIGHT.has(nb) && spearish(x, y) ? S1 : O) });
  // The halo's thorns (ink, over its soft outline only), and the watching eyes in the wings.
  if (p.drop === 0) thorns(cv, hx, hy, p);
  if (p.shatter < 0.3) {
    const eyes: [readonly number[], number, number, number][] = [
      [ROOT.nu, b.ang(p.wu), WING.upper, 0.62], [ROOT.nu, b.ang(p.wu), WING.upper, 1], [ROOT.nl, b.ang(p.wl), WING.lower, 0.9],
      [ROOT.fu, b.ang(p.wu + p.fwu), WING.upper * WING.far, 0.95],
    ];
    for (const [root, ang, len, t] of eyes) {
      // Just off the leading edge, in among the feathers' roots.
      const e = edge(T(root), ang, len, t);
      const [ex, ey] = polar(e.x, e.y, e.a + 75, 2.6);
      eye(cv, Math.round(ex - 0.5), Math.round(ey - 0.5), p.halo >= 1.5);
    }
  }
  // The visor: a thin crimson slit across the helm's face.
  if (p.shatter < 0.5) {
    for (const dx of [0, 1, 2]) {
      const [vx, vy] = b.to(52 + dx, 43.5);
      const X = Math.round(vx - 0.5);
      const Y = Math.round(vy - 0.5);
      if (cv.get(X, Y) !== 0) cv.set(X, Y, CR);
    }
  }
  // The halo falling free (death): dimmer as it drops.
  if (p.drop > 0) {
    const fall = new Canvas(W, H);
    halo(fall, hx, hy + p.drop, p);
    thorns(fall, hx, hy + p.drop, p);
    cv.over(fall);
  }
  // Loose feathers (death): little white quills with ink tips, flung out from the body as it breaks.
  if (p.shatter > 0)
    for (let i = 0; i < 14; i++) {
      const a = h01(i, 9) * 360;
      const d = 6 + p.shatter * (14 + h01(i, 10) * 18);
      const [fx, fy] = polar(CX - 2, CY - 8, a, d);
      const fa = a + 90 + h01(i, 11) * 60;
      const [tx, ty] = polar(fx, fy, fa, 3);
      const fy2 = fy + p.shatter * p.shatter * 10;
      cv.line(fx, fy2, tx, ty + p.shatter * p.shatter * 10, (t) => (t > 0.66 ? K2 : h01(i, 12) > 0.5 ? C3 : V1));
    }
  if (p.glint) {
    const [gx, gy] = sp.tip;
    const X = Math.round(gx - 0.5);
    const Y = Math.round(gy - 0.5);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) cv.set(X + dx!, Y + dy!, GL);
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (cv.get(X + dx!, Y + dy!) === 0) cv.set(X + dx!, Y + dy!, WH);
  }
  if (p.lodge) for (let y = BOT; y < H; y++) for (let x = 0; x < W; x++) cv.set(x, y, 0);
  return cv.rows();
}

type Clip = string[][];
const TAU = Math.PI * 2;

/** The slow wing beat: up → a strong downstroke (the body lifts a pixel) → a folded upstroke. */
const BEAT: Key<AaPose>[] = [
  { at: 0, pose: { wu: 104, wl: 162, fu: 0.78, fl: 0.62, by: 0, flut: 1 } },
  { at: 0.42, pose: { wu: 198, wl: 226, fu: 0.92, fl: 0.82, by: -1, flut: 2 }, ease: ease.inOut },
  { at: 0.72, pose: { wu: 160, wl: 204, fu: 0.32, fl: 0.34, by: -1, flut: 1.4 }, ease: ease.out },
];

function beat(base: AaPose, n: number): AaPose[] {
  return sample(base, BEAT, frames(n), { period: 1 }).map((q, i) => ({ ...q, shim: i / n }));
}

/** The Judgement windup's full draw: all four wings spread, the spear back over the head, the halo flaring. */
export const DRAWN: Partial<AaPose> = {
  tilt: -4, by: -1, wu: 94, wl: 212, fu: 1, fl: 1, fwu: -42, fwl: -34, nh: [53, 32.6], fh: [45, 54], sa: -36, halo: 2, hr: 1.5, flut: 2,
};
/** The Sanctus pose: the spear raised to the sky, the wings opened up. */
export const RAISED: Partial<AaPose> = {
  tilt: -4, by: -1, wu: 98, wl: 196, fu: 1, fl: 0.9, fwu: -44, fwl: -30, nh: [55.6, 35], fh: [46, 53], sa: 90, halo: 1.8, hr: 1, flut: 1.6,
};
/** The dive: tilted along its line, the wings swept back, the spear thrust forward. */
const DIVE: Partial<AaPose> = {
  tilt: 30, wu: 168, wl: 192, fu: 0.22, fl: 0.2, fwu: -18, fwl: -14, nh: [56, 52.6], fh: [53, 54], sa: -4, halo: 1.4, hr: 0.5, flut: 5,
};
/** Lodged: low, the spear in the floor ahead, the wings drooped, the halo dim. */
const LODGED: Partial<AaPose> = {
  tilt: 20, wu: 166, wl: 218, fu: 0.62, fl: 0.5, fwu: -26, fwl: -20, nh: [57, 57.6], fh: [53.5, 58], sa: -22, halo: 0.35, hr: -0.6, flut: 0.6, lodge: true,
};
const HANG: Partial<AaPose> = { tilt: 16, wu: 150, wl: 206, fu: 0.5, fl: 0.45, fwu: -24, fwl: -20, nh: [56, 55], fh: [53, 56], sa: -14, halo: 0.4, hr: -0.5, flut: 2 };

function clips(): Record<string, Clip> {
  const idle = beat(REST, 8).map(paint);
  const move = beat({ ...REST, tilt: 10, flut: 3 }, 8).map((q) => paint({ ...q, flut: q.flut + 1.5 }));

  // Judgement: it gathers (wings in, the spear dipped), then opens all four wings and draws the spear back.
  const WIND: Key<AaPose>[] = [
    { at: 0, pose: { ...REST, wu: 140, wl: 196, fu: 0.5 } },
    { at: 0.22, pose: { tilt: 8, by: 1, wu: 158, wl: 206, fu: 0.26, fl: 0.3, nh: [51.6, 56.4], sa: 58, flut: 0.6 }, ease: ease.inOut },
    { at: 0.62, pose: { ...DRAWN, wu: 100, wl: 206, fu: 0.94, fl: 0.92, halo: 1.6, hr: 1, sa: -28 }, ease: ease.outBack },
    { at: 0.9, pose: { ...DRAWN }, ease: ease.inOut },
    { at: 1, pose: { ...DRAWN, wu: 92 }, ease: ease.out },
  ];
  const windT = frames(12, true);
  const windup = sample(REST, WIND, windT).map((q, i) => paint({ ...q, shim: i / 12, glint: i === windT.length - 1 }));
  const drawn = { ...REST, ...DRAWN } as AaPose;
  const brace = frames(4).map((t) => paint({ ...drawn, wu: 93 + 2 * Math.sin(TAU * t), wl: 212 + 2 * Math.sin(TAU * t + 1), shim: t }));

  const dive = { ...REST, ...DIVE } as AaPose;
  const attack = frames(4).map((t) => paint({ ...dive, wu: 168 + 3 * Math.sin(TAU * t), wl: 192 + 3 * Math.sin(TAU * t + 1.4), flut: 5 + Math.sin(TAU * t), shim: t }));
  const hangP = { ...REST, ...HANG } as AaPose;
  const hang = frames(4).map((t) => paint({ ...hangP, wu: 150 + 4 * Math.sin(TAU * t), wl: 206 + 3 * Math.sin(TAU * t + 1), shim: t }));
  const lodgedP = { ...REST, ...LODGED } as AaPose;
  const lodged = frames(6).map((t) => {
    const pull = 0.5 - 0.5 * Math.cos(TAU * t);
    return paint({ ...lodgedP, tilt: 20 - 2 * pull, wu: 166 - 6 * pull, fu: 0.62 + 0.1 * pull, shim: t });
  });

  // The recovery: it wrenches the spear up with a great downstroke and settles back to rest.
  const REC: Key<AaPose>[] = [
    { at: 0, pose: { ...LODGED, lodge: false } },
    { at: 0.25, pose: { tilt: 6, by: -1, wu: 100, wl: 170, fu: 0.84, fl: 0.7, nh: [54, 52], sa: 40, halo: 0.7, hr: 0 }, ease: ease.out },
    { at: 0.55, pose: { tilt: 4, by: -2, wu: 204, wl: 228, fu: 0.94, fl: 0.82, nh: [53.6, 55], sa: 70, halo: 1 }, ease: ease.inOut },
    { at: 1, pose: { ...REST }, ease: ease.inOut },
  ];
  const recover = sample(REST, REC, frames(8, true)).map((q, i) => paint({ ...q, lodge: false, shim: i / 8 }));

  // Sanctus: it gathers, then raises the spear to the sky, the wings opening up; the glint on the tip last.
  const PIL: Key<AaPose>[] = [
    { at: 0, pose: { ...REST } },
    { at: 0.3, pose: { tilt: 8, by: 1, wu: 152, wl: 204, fu: 0.3, fl: 0.32, nh: [52.6, 56.6], sa: 70 }, ease: ease.inOut },
    { at: 0.75, pose: { ...RAISED }, ease: ease.outBack },
    { at: 1, pose: { ...RAISED, wu: 96 }, ease: ease.out },
  ];
  const pilT = frames(10, true);
  const pillar = sample(REST, PIL, pilT).map((q, i) => paint({ ...q, shim: i / 10, glint: i === pilT.length - 1 }));
  const raised = { ...REST, ...RAISED } as AaPose;
  const praise = frames(4).map((t) => paint({ ...raised, wu: 97 + 2 * Math.sin(TAU * t), shim: t }));
  const CAST: Key<AaPose>[] = [
    { at: 0, pose: { ...RAISED, lit: 2, halo: 2, hr: 2 } },
    { at: 0.2, pose: { lit: 1, halo: 1.6, hr: 1 }, ease: ease.out },
    { at: 1, pose: { ...REST }, ease: ease.inOut },
  ];
  const cast = sample(REST, CAST, frames(6, true)).map((q, i) => paint({ ...q, lit: i === 0 ? 2 : 1, shim: i / 6 }));

  const hurt = [
    paint({ ...REST, tilt: -10, bx: -1, by: 1, wu: 104, wl: 170, fu: 0.9, fl: 0.8, nh: [52, 55], sa: 86, halo: 0.6, flut: 3 }),
    paint({ ...REST, tilt: -5, bx: -1, wu: 116, wl: 180, fu: 0.72, nh: [52.8, 55.2], sa: 82, halo: 0.8, flut: 2 }),
    paint({ ...REST, tilt: 0, wu: 124, wl: 186, nh: [53.4, 55.4], halo: 1, shim: 0.5 }),
  ];

  // Death: it arches back, wings flung up, cracks of light run through it; it breaks into feathers, the halo falls.
  const DIE: Key<AaPose>[] = [
    { at: 0, pose: { ...REST, tilt: -10, wu: 98, wl: 168, fu: 1, fl: 0.9, halo: 1.6, hr: 1, crack: 0.3, lit: 2 } },
    { at: 0.28, pose: { tilt: -16, by: -1, crack: 1, halo: 1.4, drop: 1 }, ease: ease.out },
    { at: 0.5, pose: { shatter: 0.38, halo: 0.9, drop: 5 }, ease: ease.inOut },
    { at: 0.76, pose: { shatter: 0.72, halo: 0.6, drop: 11 }, ease: ease.in },
    { at: 1, pose: { shatter: 1, halo: 0.3, drop: 18 }, ease: ease.in },
  ];
  const death = sample(REST, DIE, frames(8, true)).map((q, i) => paint({ ...q, spear: i < 2, lit: i < 2 ? 2 : 1, shim: i / 8 }));

  return { idle, move, windup, brace, attack, hang, lodged, recover, pillar, praise, cast, hurt, death, column: columnClip() };
}

/**
 * The Sanctus Pillar's light: 32 px wide (the column's box), its foot on row 74 and 64 px tall, centred on the frame
 * (the view plays it centred 32 px over the floor). A bright core slams down, the full column blazes (white core,
 * pearl body, gold edges, a violet fringe so it reads on white cloud), then it thins to a thread and motes.
 */
function columnClip(): Clip {
  const FOOT = 74;
  const TOP = FOOT - 64;
  const x0 = CX - 16;
  const out: Clip = [];
  const steps = [
    { reach: 0.6, core: 2, body: 0, edge: false },
    { reach: 1, core: 6, body: 13, edge: true },
    { reach: 1, core: 9, body: 16, edge: true },
    { reach: 1, core: 4, body: 14, edge: true },
    { reach: 1, core: 1, body: 8, edge: false },
    { reach: 1, core: 0, body: 3, edge: false },
  ];
  steps.forEach((s, f) => {
    const cv = new Canvas(W, H);
    // The light comes down from the sky: the first frame reaches only part way to the floor.
    const bottom = TOP + Math.round(64 * s.reach);
    for (let y = TOP; y < bottom; y++) {
      const wave = Math.round(Math.sin(y * 0.45 + f * 1.7) * (s.body > 10 ? 1 : 0));
      for (let x = x0; x < x0 + 32; x++) {
        const d = Math.abs(x + 0.5 - CX);
        let col = 0;
        if (d < s.core / 2) col = WH;
        else if (d < s.body / 2 + wave * 0.5) col = d < s.body / 2 - 3 ? P2 : P1;
        else if (s.edge && Math.abs(d - (s.body / 2 + 1.5)) < 0.6 && (y + f) % 3 !== 0) col = V1;
        if (col) cv.set(x, y, col);
      }
    }
    // Its foot: a bright splash on the floor, wider at the blaze.
    const splash = f === 0 ? 0 : f <= 2 ? 16 : f === 3 ? 12 : 0;
    for (let x = CX - splash; x < CX + splash; x++) {
      cv.set(x, FOOT - 1, Math.abs(x + 0.5 - CX) < splash * 0.5 ? WH : P2);
      if (Math.abs(x + 0.5 - CX) < splash * 0.7) cv.set(x, FOOT - 2, P2);
    }
    // Motes rising off it as it fades.
    if (f >= 3)
      for (let i = 0; i < 10; i++) {
        const mx = x0 + Math.floor(h01(i, 20) * 32);
        const my = FOOT - 4 - Math.floor(h01(i, 21) * 52) - (f - 3) * 6;
        if (my > TOP) cv.set(mx, my, i % 3 === 0 ? WH : P2);
      }
    out.push(cv.rows());
  });
  return out;
}

const sheet: GridSheet = { id: 'spades-archangel', palette, frameW: W, frameH: H, clips: clips() };

export default sheet;
