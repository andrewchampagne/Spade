/**
 * The pogo bell (P3-SP-T05, ♠ hazard S; BIOME_KIT §4): a bronze funeral bell on a pearl yoke, hung from the ceiling on
 * a bronze chain of 0–3 tiles (`props.hang`, the level's choice: a bell flush under its ceiling can't be pogoed). 48×64
 * frames, the bell's lip on the bottom row and its centre on the frame's centre column (24): the bell fills the bottom
 * 16 rows (the yoke 2, the crown, the waist with two raised pearl bands and a small engraved spade, the flared lip, the
 * dark mouth and the clapper's tip), the chain the `hang` tiles above it up to a bronze anchor plate on the ceiling.
 *
 * The whole pendulum (chain, yoke, bell) swings about the anchor: each frame is painted from its angle (the bell's
 * shapes are signed-distance parts evaluated in the bell's own frame, so a swing is re-drawn, never rotated pixels; the
 * chain's links stay upright, only carried along the arc). The clapper hangs plumb, so it lags to the trailing side of
 * the mouth. A long chain swings slower and through a smaller angle (the lip travels ≈ the same 9 px at every hang).
 * Clips per hang (hang 1 the plain names, the others an `H<n>` suffix): `idle` 8 (a faint sway), `ring` 16 (struck: it
 * swings out toward +x, back past rest and settles, the first frames brightened by the blow), `ringB` 16 (the same
 * frames: the brain alternates them so a new hit restarts the swing). Hang 1 also carries the clips the view requires
 * (`move` the idle, `windup`/`attack`/`hurt`/`death` the rest pose). 12 colours: `SPADES` ink ×3, bronze ×2, pearl ×3,
 * shadow, cloud white, the glint. Drawn new.
 */
import { SPADES, UNIVERSAL } from '../../../src/content/palettes.ts';
import type { GridSheet } from '../../../src/schema/art.ts';
import { Canvas, frames, rad, ramp, sdf, type Sdf } from '../../core/animkit.ts';

const W = 48;
const H = 64;
const r = SPADES.ramps;
const c = (k: string, i: number): string => r[k]![i]!;
const palette = [
  '#000000', c('ink', 0), c('ink', 1), c('ink', 2), c('bronze', 0), c('bronze', 1), c('pearl', 0), c('pearl', 1), c('pearl', 2),
  c('shadow', 1), c('cloud', 4), UNIVERSAL.ramps['glint']![0]!,
];
const O = 1;
const K1 = 2;
const K2 = 3;
const B0 = 4;
const B1 = 5;
const P0 = 6;
const P1 = 7;
const P2 = 8;
const S1 = 9;
const WH = 10;
const GL = 11;

/** The bell's rest geometry (frame px): its centre column, the yoke's top row (the bell's top), the lip's bottom. */
const CX = 24;
const TOP = H - 16;

type Pt = readonly [number, number];

/** The pendulum about the pivot (px, py) at angle a (radians, + swings the bell toward +x). */
function swing(px: number, py: number, a: number) {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  /** Rest → frame. */
  const to = (x: number, y: number): Pt => {
    const dx = x - px;
    const dy = y - py;
    return [px + dx * ca + dy * sa, py - dx * sa + dy * ca];
  };
  /** A rest-frame shape seen in the swung frame. */
  const shape = (f: Sdf): Sdf => (x, y) => {
    const wx = x - px;
    const wy = y - py;
    return f(px + wx * ca - wy * sa, py + wx * sa + wy * ca);
  };
  return { to, shape };
}

/** The bell's half width down its height (rest px below `TOP`): a rounded crown, a straight waist, the flared lip. */
const PROFILE: readonly Pt[] = [[2.6, 2.2], [3.4, 3.6], [4.5, 4.4], [6.5, 4.7], [10, 5.1], [12.4, 6.1], [14, 7.4], [15.6, 8]];
const halfAt = (dy: number): number => {
  if (dy <= PROFILE[0]![0]) return PROFILE[0]![1];
  for (let i = 1; i < PROFILE.length; i++) {
    const [y1, w1] = PROFILE[i]!;
    const [y0, w0] = PROFILE[i - 1]!;
    if (dy <= y1) return w0 + ((w1 - w0) * (dy - y0)) / (y1 - y0);
  }
  return PROFILE[PROFILE.length - 1]![1];
};
const BELL_SHAPE: Sdf = sdf.smooth(
  1,
  sdf.ellipse(CX, TOP + 4.6, 3.9, 2.6),
  sdf.poly([...PROFILE.map(([y, w]): Pt => [CX + w, TOP + y]), ...[...PROFILE].reverse().map(([y, w]): Pt => [CX - w, TOP + y])]),
);
const SPADE: Sdf = sdf.union(
  sdf.circle(CX - 0.85, TOP + 10.4, 0.85),
  sdf.circle(CX + 0.85, TOP + 10.4, 0.85),
  sdf.poly([[CX - 1.6, TOP + 10.2], [CX + 1.6, TOP + 10.2], [CX, TOP + 8.3]]),
  sdf.box(CX, TOP + 11.6, 0.4, 0.75),
);
/** Bronze dark → light: the shadow side, the body, the lit body, the sheen, the specular stripe. */
const TONES = [K2, B0, B1, P1, P2] as const;

/** Lights the bell as a cast cylinder (the specular stripe right of centre), with the raised bands and the spade. */
function bellShade(back: (x: number, y: number) => Pt) {
  return (l: { x: number; y: number }): number => {
    const [rx, ry] = back(l.x, l.y);
    const dy = ry - TOP;
    const u = Math.max(-1, Math.min(1, (rx - CX) / (halfAt(dy) + 0.4)));
    const b = u * 0.45 + Math.sqrt(1 - u * u) * 0.89 - (dy > 14 ? 0.12 : 0);
    let i = b < 0.22 ? 0 : b < 0.55 ? 1 : b < 0.83 ? 2 : b < 0.97 ? 3 : 4;
    const band = (at: number): number => (Math.abs(dy - at) < 0.5 ? 1 : Math.abs(dy - at - 1) < 0.5 ? -1 : 0);
    i += band(6.5) + band(12.6);
    if (SPADE(rx, ry) < 0) i = i >= 3 ? 1 : 0;
    return TONES[Math.max(0, Math.min(4, i))]!;
  };
}

interface Look {
  /** Chain length (tiles). */
  readonly hang: number;
  /** The swing (degrees, + toward +x). */
  readonly deg: number;
  /** The clapper's lag in the mouth (px, + toward +x in the bell's frame). */
  readonly clap: number;
  /** The blow's brightness on the first ring frames (0–2). */
  readonly shine: number;
}

function paint(l: Look): string[] {
  const cv = new Canvas(W, H);
  const anchorY = TOP - l.hang * 16;
  const pivot: Pt = [CX, l.hang > 0 ? anchorY : TOP];
  const sw = swing(pivot[0], pivot[1], rad(l.deg));
  const s = sw.shape;
  const a = rad(l.deg);
  const back = (x: number, y: number): Pt => {
    const wx = x - pivot[0];
    const wy = y - pivot[1];
    return [pivot[0] + wx * Math.cos(a) - wy * Math.sin(a), pivot[1] + wx * Math.sin(a) + wy * Math.cos(a)];
  };
  // The yoke: a small pearl headstock over the crown, a bronze hanger loop on top.
  cv.part(s(sdf.box(CX, TOP + 1.5, 3.9, 1, 0, 0.4)), ramp([P0, P1, P2], { cuts: [0.35, 0.75] }), { depth: 1.5 });
  cv.part(s(sdf.sub(sdf.circle(CX, TOP + 0.3, 1.5), sdf.circle(CX, TOP + 0.3, 0.5))), ramp([B0, B1]), { depth: 1 });
  // The bell, a cast cylinder in bronze.
  cv.part(s(BELL_SHAPE), bellShade(back), { depth: 4, contour: O });
  // The mouth: the dark inside under the lip, the clapper's tip hanging plumb (lagging the swing).
  cv.part(s(sdf.ellipse(CX, TOP + 15.7, 6.9, 0.9)), () => K1, { depth: 1 });
  cv.part(s(sdf.circle(CX + Math.max(-4.5, Math.min(4.5, l.clap)), TOP + 15.4, 1.25)), ramp([K2, S1]), { depth: 1 });
  cv.tidy();
  cv.outline(O);
  // The blow: the lit metal flares (the sheen to white, the body to the sheen), a glint on the shoulder.
  if (l.shine >= 1) {
    cv.recolor(P2, WH);
    cv.recolor(P1, P2);
  }
  if (l.shine >= 2) {
    cv.recolor(B1, P1);
    const [gx, gy] = sw.to(CX + 2.5, TOP + 4);
    cv.set(Math.round(gx), Math.round(gy), GL);
  }
  // The chain (no outline: thin bronze against the cloud), links upright, carried along the arc; the anchor plate.
  if (l.hang > 0) {
    for (let x = CX - 2; x <= CX + 2; x++) cv.set(x, anchorY, Math.abs(x - CX) === 2 ? K2 : B0);
    let k = 0;
    for (let y = anchorY + 1; y < TOP; y += 3, k++) {
      const [x0, y0] = sw.to(CX + 0.5, y + 1.5);
      const lx = Math.round(x0 - 0.5);
      const ly = Math.round(y0 - 1.5);
      const put = (x: number, yy: number, col: number): void => {
        if (yy < TOP && cv.get(x, yy) === 0) cv.set(x, yy, col);
      };
      if (k % 2 === 0) {
        put(lx, ly, B1);
        put(lx - 1, ly + 1, K2);
        put(lx + 1, ly + 1, B1);
        put(lx - 1, ly + 2, K2);
        put(lx + 1, ly + 2, B0);
        put(lx, ly + 3, B0);
      } else {
        put(lx, ly, B0);
        put(lx, ly + 1, P1);
        put(lx, ly + 2, B0);
      }
    }
  }
  return cv.rows();
}

/** Ring swing (fraction of the full angle) for frame i of 16: struck out, back past rest, settling. */
const ringCurve = (i: number): number => Math.sin((2 * Math.PI * (i + 0.6)) / 8) * Math.exp(-0.15 * i) * (1 - (i / 15) ** 4);

/** The swing's full angle for a chain (degrees): the lip travels ≈ 9 px (capped at 30°). */
const fullDeg = (hang: number): number => Math.min(30, (Math.asin(Math.min(1, 9 / (16 * hang + 16))) * 180) / Math.PI);
const swayDeg = (hang: number): number => (Math.asin(1.2 / (16 * hang + 16)) * 180) / Math.PI;

type Clip = string[][];

function clipsFor(hang: number): Record<string, Clip> {
  const full = fullDeg(hang);
  const sway = swayDeg(hang);
  const idle = frames(8).map((t) => paint({ hang, deg: sway * Math.sin(2 * Math.PI * t), clap: -Math.sin(2 * Math.PI * t - 0.6), shine: 0 }));
  const ring = Array.from({ length: 16 }, (_, i) => {
    const a = ringCurve(i);
    const lag = -ringCurve(i - 0.8);
    return paint({ hang, deg: full * a, clap: 8 * lag, shine: i === 0 ? 2 : i === 1 ? 1 : 0 });
  });
  return { idle, ring, ringB: ring };
}

const clips: Record<string, Clip> = {};
for (const hang of [0, 1, 2, 3]) {
  const sfx = hang === 1 ? '' : `H${hang}`;
  for (const [k, v] of Object.entries(clipsFor(hang))) clips[`${k}${sfx}`] = v;
}
// The clips the view requires (the bell never walks, winds up, strikes, flinches or dies).
const rest = paint({ hang: 1, deg: 0, clap: 0, shine: 0 });
clips['move'] = clips['idle']!;
for (const k of ['windup', 'attack', 'hurt', 'death']) clips[k] = [rest];

const sheet: GridSheet = { id: 'spades-bell', palette, frameW: W, frameH: H, clips };

export default sheet;
