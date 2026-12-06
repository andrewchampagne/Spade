/**
 * Glowmite (DESIGN_BIBLE §13.2, S 14×10; P3-AN-T06 re-animated on the kit): a low cave mite, its teal carapace in three
 * plates with cyan glow-spots, a small dark head with one amber eye, two whip antennae tipped with light, six legs.
 * 24×14 frames, facing right; the legs stand on the bottom row (feet origin), the body centred on the frame.
 *
 * Each frame is painted from a pose (`MitePose`) with the animation kit: an ellipsoid-lit dome for the carapace (plate
 * seams cut into its lit side), the head, the belly band, a dark outline; then the legs and antennae as 1-px lines (far
 * ones darker, behind), the spots breathing on top. Clips (the def's fps set their timing): idle 6 (the spots breathe
 * front to back, the antennae sway, a leg twitches), move 8 (two tripod gait cycles, the spots rippling, the antennae
 * streaming back), windup/attack (alias idle: it never attacks), hurt 2 (knocked back nose-up, the spots flaring, then
 * settling), death 6 (it flares, curls into a ball of light and bursts into motes; the 5-tile pulse is the sim's light).
 * 14 colours: `CLUBS` void, stone, moss ×4, biolume ×2, amber ×3, white + the glint.
 */
import { CLUBS, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, ease, frames, linePoints, rad, sample, sdf, type Key, type Lit } from '../../core/animkit.ts';

const W = 24;
const H = 14;
const r = CLUBS.ramps;
const c = (ramp: string, i: number): string => r[ramp]![i]!;
const palette = [
  '#000000', c('void', 1), c('stone', 0),
  c('moss', 0), c('moss', 1), c('moss', 2), c('moss', 3),
  c('biolume', 0), c('biolume', 1), '#ffffff',
  c('amber', 1), c('amber', 2), c('amber', 3), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const S0 = 2;
const M0 = 3;
const M1 = 4;
const M2 = 5;
const M3 = 6;
const B0 = 7;
const B1 = 8;
const WH = 9;
const A1 = 10;
const A2 = 11;
const A3 = 12;
const X = 13;

export type MitePose = {
  /** Body offset (px) and tilt (degrees, nose up +) about the belly's middle. */
  bx: number;
  by: number;
  tilt: number;
  /** Head drop (px). */
  hy: number;
  /** Antenna tip offsets (px): near dx, dy, far dx, dy. */
  ant: readonly number[];
  /** Foot x offsets and lifts (px): near front, mid, rear; far front, mid, rear. */
  fx: readonly number[];
  fy: readonly number[];
  /** Leg tuck 0–1 (the death curl folds them under). */
  tuck: number;
  /** The five spots' glow, 0–1 (the antenna tips follow the front spot). */
  glow: readonly number[];
  /** Flare 0–1+: the carapace pales toward light (hurt, death). */
  pale: number;
  /** Curl 0–1: the body rounds into a ball (death). */
  curl: number;
  /** The eye: 2 open, 1 dim, 0 shut. */
  eye: number;
};

const BASE: MitePose = {
  bx: 0, by: 0, tilt: 0, hy: 0, ant: [0, 0, 0, 0], fx: [0, 0, 0, 0, 0, 0], fy: [0, 0, 0, 0, 0, 0], tuck: 0,
  glow: [0.6, 0.6, 0.6, 0.6, 0.6], pale: 0, curl: 0, eye: 2,
};

// ---- The body's frame (frame px before the pose).
const DOME = { cx: 11, cy: 8.7, rx: 6.6, ry: 4.9 };
const CUT = 10.4;
const BELLY = { cx: 11.5, cy: 10.3, rx: 6.2, ry: 1.3 };
const HEAD = { cx: 17.5, cy: 9.6, rx: 2.3, ry: 1.9 };
const PIV = [11.5, 10.5] as const;
/** Spots on the plates (rear → front; big, then small). */
const SPOTS = [[7.4, 7.6, 1], [10.9, 5.5, 1], [14.3, 7.1, 1], [9.0, 8.6, 0], [12.4, 8.5, 0]] as const;
/** Plate seams (x in the body's frame at the dome's equator). */
const SEAMS = [9.0, 13.1];
/** Hips (near front, mid, rear; far front, mid, rear) and their feet at rest (x). */
const HIPS = [[14.6, 11.1], [11.6, 11.3], [8.4, 11.1], [15.4, 10.8], [12.4, 10.9], [9.2, 10.8]] as const;
const FEET = [16.4, 12.0, 6.8, 17.6, 13.3, 8.3];
/** The antennae (near, far): roots on the head and tips at rest; each rises steeply to an elbow, then reaches forward. */
const ANT = [
  { root: [18.6, 8.3], tip: [23.0, 3.4] },
  { root: [17.9, 8.1], tip: [21.2, 2.6] },
] as const;

/** The kit's light (x right, y down, z to the viewer). */
const LV = ((): readonly [number, number, number] => {
  const v = [0.5, -0.72, 0.48];
  const n = Math.hypot(v[0]!, v[1]!, v[2]!);
  return [v[0]! / n, v[1]! / n, v[2]! / n];
})();

const xf = (p: MitePose) => {
  const a = rad(p.tilt);
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  /** Body frame → frame px. */
  const to = (x: number, y: number): [number, number] => {
    const dx = x - PIV[0];
    const dy = y - PIV[1];
    return [PIV[0] + dx * ca + dy * sa + p.bx, PIV[1] - dx * sa + dy * ca + p.by];
  };
  /** Frame px → body frame (the shapes live in the body's frame). */
  const from = (x: number, y: number): [number, number] => {
    const dx = x - PIV[0] - p.bx;
    const dy = y - PIV[1] - p.by;
    return [PIV[0] + dx * ca - dy * sa, PIV[1] + dx * sa + dy * ca];
  };
  return { to, from };
};

/** Pixels along a polyline, in order (each segment pixel-perfect; joints not doubled). */
function trace(pts: readonly (readonly [number, number])[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 1; i < pts.length; i++) {
    const seg = linePoints(Math.floor(pts[i - 1]![0]), Math.floor(pts[i - 1]![1]), Math.floor(pts[i]![0]), Math.floor(pts[i]![1]));
    for (const q of seg) if (!out.length || out[out.length - 1]![0] !== q[0] || out[out.length - 1]![1] !== q[1]) out.push(q);
  }
  return out;
}

function paint(p: MitePose): string[] {
  const cv = new Canvas(W, H);
  const { to, from } = xf(p);
  const k = p.curl;
  const inBody = (s: (x: number, y: number) => number) => (x: number, y: number) => {
    const [u, v] = from(x, y);
    return s(u, v);
  };
  // The carapace rounds into a ball as it curls.
  const D = { cx: DOME.cx + 0.9 * k, cy: DOME.cy + 0.5 * k, rx: DOME.rx * (1 - 0.3 * k), ry: DOME.ry * (1 + 0.04 * k) };
  const dome = sdf.above(sdf.ellipse(D.cx, D.cy, D.rx, D.ry), CUT + 0.6 * k);
  // The belly band (dark), the head, then the dome over both.
  cv.part(inBody(sdf.ellipse(BELLY.cx + 0.6 * k, BELLY.cy, BELLY.rx * (1 - 0.35 * k), BELLY.ry)), (l) => (l.light > 0.62 ? M0 : S0), { depth: 1.5 });
  const hx = HEAD.cx - 2.4 * k;
  const hy = HEAD.cy + p.hy + 0.3 * k;
  cv.part(inBody(sdf.ellipse(hx, hy, HEAD.rx, HEAD.ry)), (l) => (l.rim > 0.6 && l.d > -1.1 ? M2 : l.light > 0.55 ? M1 : M0), { depth: 1.6 });
  // The dome, lit as an ellipsoid: the top-front catches the light, the flanks fall to the darkest moss.
  const lift = p.pale * 0.85;
  cv.part(inBody(dome), (l: Lit) => {
    const [u, v] = from(l.x + 0.5, l.y + 0.5);
    const nx = (u - D.cx) / D.rx;
    const ny = (v - D.cy) / D.ry;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const m = Math.hypot(nx, ny, nz) || 1;
    const lit = Math.max(0, (nx * LV[0] + ny * LV[1] + nz * LV[2]) / m) + lift;
    if (l.rim > 0.65 && l.d > -1.1) return lit > 1 ? B1 : lit > 0.6 ? B0 : M3;
    return lit > 1.15 ? B1 : lit > 0.98 ? B0 : lit > 0.8 ? M3 : lit > 0.45 ? M2 : lit > 0.22 ? M1 : M0;
  }, { depth: 2, contour: M0 });
  // Plate seams: a shade darker across the lit plates, bowing with the dome.
  if (k < 0.4)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const [u, v] = from(x + 0.5, y + 0.5);
        if (dome(u, v) > -0.9) continue;
        const bow = (v - D.cy) ** 2 * 0.08;
        if (!SEAMS.some((s) => Math.abs(u - (s - bow)) < 0.5)) continue;
        const was = cv.get(x, y);
        cv.set(x, y, was === M3 ? M2 : was === M2 ? M1 : was === B0 ? M3 : was === B1 ? B0 : was);
      }
  cv.tidy({ spurs: false });
  cv.outline(O);
  // The mandible and the eye.
  const [mx, my] = to(hx + 2.1, hy + 1.1);
  if (cv.get(Math.floor(mx), Math.floor(my)) === O || cv.get(Math.floor(mx), Math.floor(my)) === 0) cv.set(Math.floor(mx), Math.floor(my), M1);
  const [ex, ey] = to(hx + 0.9, hy - 0.6);
  if (p.eye >= 1.5) {
    cv.set(Math.floor(ex), Math.floor(ey), A3);
    cv.set(Math.floor(ex) - 1, Math.floor(ey), A2);
  } else if (p.eye >= 0.5) cv.set(Math.floor(ex), Math.floor(ey), A1);
  // The spots: big ones a core and a halo below-behind, small ones one pixel.
  const onBody = (x: number, y: number): boolean => cv.get(x, y) !== 0 && cv.get(x, y) !== O;
  SPOTS.forEach(([sx, sy, big], i) => {
    const g = Math.min(1, (p.glow[i] ?? 0) + p.pale * 0.6);
    const [x, y] = to(sx + (sx > D.cx ? -1 : 1) * 0.6 * k, sy + 0.4 * k);
    const X0 = Math.floor(x);
    const Y0 = Math.floor(y);
    if (!onBody(X0, Y0)) return;
    cv.set(X0, Y0, g > 0.88 && big ? WH : g > 0.62 ? B1 : g > 0.32 ? B0 : M3);
    if (big && onBody(X0 - 1, Y0 + 1)) cv.set(X0 - 1, Y0 + 1, g > 0.62 ? B0 : M3);
    if (big && g > 0.75 && onBody(X0, Y0 + 1)) cv.set(X0, Y0 + 1, B0);
  });
  // Legs: 1-px, the knee up and out; far ones darker and only behind the body.
  const free = (x: number, y: number): boolean => cv.get(x, y) === 0 || cv.get(x, y) === O;
  HIPS.forEach(([hx0, hy0], i) => {
    const far = i >= 3;
    const [lx, ly] = to(hx0, hy0);
    const tk = p.tuck;
    const rest = FEET[i]! + (p.fx[i] ?? 0) + (lx - hx0);
    const fx = rest + (lx - rest) * tk * 0.8;
    const fy = H - 0.5 - (p.fy[i] ?? 0) - tk * 2.4;
    const knx = (lx + fx) / 2 + (fx >= lx ? 0.7 : -0.7);
    const kny = Math.min(ly, fy) - 0.3 - 0.5 * (1 - tk);
    const pts = trace([[lx, ly], [knx, kny], [fx, fy]]);
    for (const [x, y] of pts) if (y >= 0 && y < H && free(x, y)) cv.set(x, y, far ? M0 : M1);
    const end = pts[pts.length - 1]!;
    if (!far && end[1] === H - 1) cv.set(end[0], end[1], M2);
  });
  // Antennae: a whip from the head arcing up and forward to a glowing tip; the far one darker, behind.
  const g = Math.min(1, (p.glow[2] ?? 0.6) + p.pale * 0.5);
  for (const i of [1, 0]) {
    const a = ANT[i]!;
    const [ax, ay] = to(a.root[0] - 2.4 * k, a.root[1] + p.hy + 0.3 * k);
    const tk = 1 - 0.75 * k;
    const tx = ax + (a.tip[0] - a.root[0] + (p.ant[i * 2] ?? 0)) * tk;
    const ty = ay + (a.tip[1] - a.root[1] + (p.ant[i * 2 + 1] ?? 0)) * tk;
    // The elbow: up most of the way first, a little forward.
    const px = trace([[ax, ay], [ax + (tx - ax) * 0.3, ay + (ty - ay) * 0.62], [tx, ty]]);
    px.forEach(([x, y], j) => {
      if (y < 0 || y >= H || !free(x, y)) return;
      const tip = j === px.length - 1;
      cv.set(x, y, tip ? (i ? (g > 0.7 ? B0 : M3) : g > 0.92 ? X : g > 0.6 ? B1 : B0) : i ? M0 : M1);
    });
  }
  return cv.rows();
}

// ---- Death's last frames: the ball of light, the burst ring, the motes (a fixed scatter: the build is deterministic).
function light(stage: number): string[] {
  const cv = new Canvas(W, H);
  const cx = 12.5;
  const cy = 8.5;
  if (stage === 0) {
    cv.part(sdf.circle(cx, cy, 3.7), (l) => (l.z > 0.75 ? WH : l.z > 0.4 ? B1 : B0), { depth: 3 });
    cv.outline(M2);
    for (const [x, y] of [[cx - 6, cy - 2.5], [cx + 5.5, cy - 3.5], [cx + 5, cy + 2.5], [cx - 5.5, cy + 2]] as const) cv.set(Math.floor(x), Math.floor(y), B0);
  } else if (stage === 1) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2;
      const rr = 5.2 + (i % 2) * 0.6;
      cv.set(Math.floor(cx + Math.cos(a) * rr * 1.3), Math.floor(cy + Math.sin(a) * rr * 0.85), i % 3 === 0 ? B1 : B0);
    }
    cv.set(12, 8, B1);
  } else {
    const pts = [[1, 2], [22, 1], [5, 6], [19, 5], [11, 0], [3, 11], [21, 10], [14, 3], [8, 12], [16, 12], [9, 4], [18, 8]] as const;
    pts.forEach(([x, y], i) => {
      if (stage === 3 && i % 2) return;
      cv.set(x, y - (stage === 3 ? 1 : 0), stage === 3 ? M3 : i % 3 === 0 ? B1 : B0);
    });
  }
  return cv.rows();
}

// ---- Clips.
const idle = frames(6).map((t) => {
  const w = (ph: number): number => 0.5 + 0.5 * Math.sin((t - ph) * Math.PI * 2);
  const s = (ph: number): number => Math.sin((t - ph) * Math.PI * 2);
  const twitch = t > 0.4 && t < 0.7 ? 1 : 0;
  return paint({
    ...BASE,
    ant: [s(0) * 0.9, s(0.25) * 0.8, s(0.15) * 0.7, s(0.4) * 0.6],
    fx: [twitch * 0.7, 0, 0, 0, 0, 0],
    fy: [twitch, 0, 0, 0, 0, 0],
    glow: [w(0), w(0.12), w(0.24), w(0.06), w(0.18)].map((v) => 0.25 + 0.7 * v),
  });
});

/** Tripod gait: near front + near rear + far mid step together, then the other three. Two cycles over the clip. */
const STRIDE = 2.2;
const foot = (g: number): [number, number] => {
  const u = ((g % 1) + 1) % 1;
  if (u < 0.5) return [STRIDE - 2 * STRIDE * (u / 0.5), 0];
  const s = (u - 0.5) / 0.5;
  return [-STRIDE + 2 * STRIDE * ease.inOut(s), Math.sin(s * Math.PI) * 1.4];
};
const move = frames(8).map((t) => {
  const g = t * 2;
  const A = foot(g);
  const B = foot(g + 0.5);
  const legs = [A, B, A, B, A, B];
  const w = (ph: number): number => 0.5 + 0.5 * Math.sin((g - ph) * Math.PI * 2);
  return paint({
    ...BASE,
    hy: Math.sin(g * Math.PI * 4) > 0.5 ? 0.5 : 0,
    ant: [-1.4 + Math.sin(t * Math.PI * 4) * 0.7, 1.2 + Math.cos(t * Math.PI * 4) * 0.6, -1.2 + Math.sin((t - 0.12) * Math.PI * 4) * 0.6, 1.0],
    fx: legs.map((l) => l[0]),
    fy: legs.map((l) => Math.round(l[1])),
    glow: [w(0.4), w(0.3), w(0.2), w(0.35), w(0.25)].map((v) => 0.3 + 0.65 * v),
  });
});

const HURT_KEYS: Key<MitePose>[] = [
  { at: 0, pose: { bx: -1, tilt: 9, hy: -0.4, ant: [-2.6, 1.8, -2.2, 1.5], fx: [1.2, 0.8, 0.4, 1.2, 0.8, 0.4], fy: [1, 0, 0, 1, 0, 0], glow: [1, 1, 1, 1, 1], pale: 0.7, eye: 1 } },
  { at: 1, pose: { bx: 0, tilt: 3, hy: 0, ant: [-0.8, 0.6, -0.6, 0.5], fx: [0.4, 0.2, 0, 0.4, 0.2, 0], fy: [0, 0, 0, 0, 0, 0], glow: [0.9, 0.9, 0.9, 0.9, 0.9], pale: 0.25, eye: 2 }, ease: ease.out },
];
const hurt = sample(BASE, HURT_KEYS, frames(2, true)).map(paint);

const DEATH_KEYS: Key<MitePose>[] = [
  { at: 0, pose: { tilt: 6, ant: [-1.8, 1.4, -1.6, 1.2], fx: [1.4, 0.6, -0.6, 1.4, 0.6, -0.6], glow: [1, 1, 1, 1, 1], pale: 0.85, eye: 1 } },
  { at: 1, pose: { by: -1, tilt: 0, curl: 0.85, tuck: 1, glow: [1, 1, 1, 1, 1], pale: 1.3, eye: 0 }, ease: ease.out },
];
const death = [...sample(BASE, DEATH_KEYS, [0, 1]).map(paint), light(0), light(1), light(2), light(3)];

const sheet: GridSheet = {
  id: 'clubs-glowmite',
  palette,
  frameW: W,
  frameH: H,
  clips: { idle, move, windup: idle, attack: idle, hurt, death },
};

export default sheet;
