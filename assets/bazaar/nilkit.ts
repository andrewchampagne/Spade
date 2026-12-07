/**
 * Nil's attack clips for BAZAAR's weapons (P3-BZ-T04–T06; `WeaponDef.view.nilSheet` = `bazaar-nil-<weapon>`). Each
 * frame is one of Nil's own core frames (P3-AN-T03: four of the Edge's eight per swing, drawn without the Edge;
 * `assets/core/grids/nil.grid.ts`: same pose, palette and proportions) with the Edge's
 * blade lifted out and the new weapon drawn in its place at build time (never rotated at runtime): the grip is the
 * blade pixel nearest Nil's body, the swing direction runs from it to the blade's far tip.
 * - **Maul** (♣): a root-wood haft along the swing and an iron-caged lantern head (11×9, amber glass) at its end;
 *   `charge` (overhead, the head glowing, a glint) and `slam` (the overhead smash) added.
 * - **Darts** (♦): the hand holds a fan of three glass darts (crimson fins) until the throw, then is empty.
 * - **Rapier** (♥): a thin pale blade thrust straight out (forward, up or down) from a gilt cup guard, longest on the
 *   strike frame; `lunge` (the extended thrust) added.
 * Colours: `NIL` only (the 16-colour budget); a 1-px ink outline. Pure.
 */
import type { GridSheet } from '../../src/schema/art.ts';
import nil, { nilBare } from '../core/grids/nil.grid.ts';

export type BazaarWeapon = 'maul' | 'darts' | 'rapier';

/**
 * The sprite budget is 16 colours (art:build checks) and Nil's frames use 14 without the Edge's blade, so the weapons
 * reuse his: iron = the blade's black and cool steel, the haft = the gilt lining, the lantern glass = his ember and
 * its light, the rapier and the darts = the porcelain of his mask, fins = the scarf. Nil's letters: k w blade, g G Y lining, R p scarf, m M mask, e E ember.
 */
const N = (letter: string): number => parseInt({ g: '5', G: '6', Y: '7', R: '9', p: 'a', m: 'b', M: 'c', e: 'd', E: 'e', k: 'f', w: 'g' }[letter]!, 36);
const palette = [...nil.palette];
const IDX = {
  woodD: N('g'), woodL: N('G'), iron: N('k'), steelM: N('w'), amberD: N('e'), amber: N('e'), amberL: N('E'),
  glint: N('E'), steelL: N('M'), bladeShade: N('m'), crimson: N('R'), gold: N('Y'), guard: N('G'), pommel: N('e'),
} as const;
const INK = 1;
const BLADE = [15, 16];
const W = nil.frameW;
const H = nil.frameH;

type Px = number[][];
const decode = (rows: readonly string[]): Px => rows.map((r) => [...r].map((ch) => parseInt(ch, 36)));
const encode = (px: Px): string[] => px.map((r) => r.map((v) => v.toString(36)).join(''));
const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H;

interface Pose {
  /** Grip (px) and unit swing direction. */
  gx: number;
  gy: number;
  dx: number;
  dy: number;
  /** Blade length (px). */
  len: number;
}

/** Lifts the Edge's blade out of a frame; returns its pose (null when the frame shows no blade). */
function lift(px: Px): Pose | null {
  const blade: [number, number][] = [];
  let bx = 0;
  let by = 0;
  let n = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = px[y]![x]!;
      if (BLADE.includes(v)) {
        blade.push([x, y]);
        px[y]![x] = 0;
      } else if (v !== 0) {
        bx += x;
        by += y;
        n++;
      }
    }
  if (blade.length === 0 || n === 0) return null;
  bx /= n;
  by /= n;
  const d2 = (a: [number, number], x: number, y: number): number => (a[0] - x) ** 2 + (a[1] - y) ** 2;
  const grip = blade.reduce((a, b) => (d2(b, bx, by) < d2(a, bx, by) ? b : a));
  const tip = blade.reduce((a, b) => (d2(b, grip[0], grip[1]) > d2(a, grip[0], grip[1]) ? b : a));
  const len = Math.sqrt(d2(tip, grip[0], grip[1]));
  return { gx: grip[0], gy: grip[1], dx: (tip[0] - grip[0]) / (len || 1), dy: (tip[1] - grip[1]) / (len || 1), len };
}

/** The weapon's own pixels, drawn onto a fresh layer and outlined, then laid over the frame. */
class Layer {
  readonly px: Px = Array.from({ length: H }, () => new Array<number>(W).fill(0));
  set(x: number, y: number, v: number): void {
    x = Math.round(x);
    y = Math.round(y);
    if (inside(x, y)) this.px[y]![x] = v;
  }
  line(x0: number, y0: number, x1: number, y1: number, v: number): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, v);
  }
  stamp(cx: number, cy: number, art: readonly string[], key: Readonly<Record<string, number>>): void {
    const ox = Math.round(cx - art[0]!.length / 2);
    const oy = Math.round(cy - art.length / 2);
    art.forEach((row, y) => [...row].forEach((ch, x) => ch !== '.' && this.set(ox + x, oy + y, key[ch]!)));
  }
  /** Over the frame: the outline first (ink on empty pixels next to the weapon), then the weapon. */
  over(frame: Px): void {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (this.px[y]![x] !== 0 || frame[y]![x] !== 0) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inside(x + a!, y + b!) && this.px[y + b!]![x + a!]! > INK)) frame[y]![x] = INK;
      }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (this.px[y]![x]) frame[y]![x] = this.px[y]![x]!;
  }
}

const HEAD = [
  '.ooooooo.',
  'ojjjjjjjo',
  'ojpkkkpjo',
  'ojkmmmkjo',
  'ojkmmmkjo',
  'ojpkkkpjo',
  'ojjjjjjjo',
  '.ooooooo.',
];
const HEAD_KEY = { o: INK, j: IDX.iron, p: IDX.steelM, k: IDX.amberD, m: IDX.amberL };

/** The Maul: a haft along the swing, the 9×8 head on its end, kept whole inside the frame (a short war-hammer haft). */
function maul(frame: Px, pose: Pose, glint: boolean): void {
  const L = new Layer();
  let reach = Math.max(6, pose.len * 0.7);
  const fits = (t: number): boolean => {
    const hx = pose.gx + pose.dx * (t + 3);
    const hy = pose.gy + pose.dy * (t + 3);
    return hx >= 5 && hx <= W - 5 && hy >= 4 && hy <= H - 4;
  };
  while (reach > 2 && !fits(reach)) reach -= 0.5;
  const ex = pose.gx + pose.dx * reach;
  const ey = pose.gy + pose.dy * reach;
  // A 2-px haft: light on the leading side, dark on the trailing one.
  L.line(pose.gx - pose.dx * 2, pose.gy - pose.dy * 2, ex, ey, IDX.woodL);
  L.line(pose.gx - pose.dx * 2 - pose.dy, pose.gy - pose.dy * 2 + pose.dx, ex - pose.dy, ey + pose.dx, IDX.woodD);
  L.stamp(ex + pose.dx * 3, ey + pose.dy * 3, HEAD, HEAD_KEY);
  if (glint) L.set(Math.round(ex + pose.dx * 3) - 3, Math.round(ey + pose.dy * 3) - 3, IDX.glint);
  L.over(frame);
}

/** The Darts: three short glass darts fanned from the hand along the swing (crimson fins at the hand end). */
function darts(frame: Px, pose: Pose): void {
  const L = new Layer();
  for (const a of [-0.62, 0, 0.62]) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const dx = pose.dx * c - pose.dy * s;
    const dy = pose.dx * s + pose.dy * c;
    L.line(pose.gx + dx * 2, pose.gy + dy * 2, pose.gx + dx * 6, pose.gy + dy * 6, IDX.steelL);
    L.set(pose.gx + dx * 1, pose.gy + dy * 1, IDX.crimson);
    L.set(pose.gx + dx * 6.6, pose.gy + dy * 6.6, IDX.glint);
  }
  L.over(frame);
}

/** The Rapier: a 1-px pale blade straight along `dir` from a gilt cup guard, `len` px long. */
function rapier(frame: Px, pose: Pose, dir: [number, number], len: number): void {
  const L = new Layer();
  const [dx, dy] = dir;
  const tx = pose.gx + dx * len;
  const ty = pose.gy + dy * len;
  L.line(pose.gx + dx * 2, pose.gy + dy * 2, tx, ty, IDX.steelL);
  // The fuller: a steel shade along the first half, under the light edge.
  if (dy === 0) L.line(pose.gx + dx * 3, pose.gy + 1, pose.gx + dx * (len * 0.5), pose.gy + 1, IDX.bladeShade);
  else L.line(pose.gx + 1, pose.gy + dy * 3, pose.gx + 1, pose.gy + dy * (len * 0.5), IDX.bladeShade);
  L.set(tx, ty, IDX.glint);
  // The cup guard: a 3-px gilt bar across the blade, an ember pommel behind the hand.
  L.line(pose.gx + dx - dy, pose.gy + dy - dx, pose.gx + dx + dy, pose.gy + dy + dx, IDX.gold);
  L.set(pose.gx + dx, pose.gy + dy, IDX.guard);
  L.set(pose.gx - dx * 2, pose.gy - dy * 2, IDX.pommel);
  L.over(frame);
}

/** The Rapier's thrust length per frame (windup, strike, hold, recover) for a side, up or down thrust. */
const THRUST = [5, 14, 14, 9];
/** The four frames a BAZAAR swing shows (startup, active, early and late recovery) from the Edge's eight (P3-AN-T03). */
const PICK = [0, 2, 4, 6] as const;
/** The Rapier's side thrusts hold one lunging body pose (the Edge's follow-through, arm forward and low). */
const THRUST_BODY: Readonly<Record<string, [string, number]>> = { side1: ['side1', 3], side2: ['side2', 3], side3: ['side3', 3] };
/** The lunge: the Edge's deep wide stance (side3 frame 0), drawn 5 px back so the blade has room in the frame. */
const LUNGE_SHIFT = 5;

function clipFor(weapon: BazaarWeapon, src: string, kind: 'side' | 'up' | 'down', opts: { glint?: boolean; long?: boolean } = {}): string[][] {
  const body = weapon === 'rapier' && kind === 'side' ? (opts.long ? (['side3', 0] as [string, number]) : THRUST_BODY[src]) : undefined;
  return PICK.map((core, f) => {
    const [bc, bf] = body ?? [src, core];
    const shift = (q: Px): Px => (opts.long ? q.map((r) => [...r.slice(LUNGE_SHIFT), ...new Array<number>(LUNGE_SHIFT).fill(0)]) : q);
    // The weapon goes on the bare frame; its grip and swing come from the Edge in the same frame.
    const px = shift(decode(nilBare[bc]![bf]!));
    const pose = lift(shift(decode(nil.clips[bc]![bf]!)));
    if (pose) {
      if (weapon === 'maul') maul(px, pose, opts.glint === true || f === 0);
      else if (weapon === 'darts') {
        if (f < 2) darts(px, pose);
      } else {
        const dir: [number, number] = kind === 'up' ? [0, -1] : kind === 'down' ? [0, 1] : [1, 0];
        const len = Math.min(THRUST[f]! + (opts.long ? 4 : 0), kind === 'side' ? W - 1 - pose.gx : kind === 'up' ? pose.gy : H - 1 - pose.gy);
        rapier(px, pose, dir, len);
      }
    }
    return encode(px);
  });
}

export function nilWeaponSheet(weapon: BazaarWeapon): GridSheet {
  const clips: Record<string, string[][]> = {
    side1: clipFor(weapon, 'side1', 'side'),
    side2: clipFor(weapon, 'side2', 'side'),
    side3: clipFor(weapon, 'side3', 'side'),
    up: clipFor(weapon, 'up', 'up'),
    down: clipFor(weapon, 'down', 'down'),
  };
  if (weapon === 'maul') {
    // Charge: the overhead wind-up held, the head lit (frame 1 adds the glint); slam: the overhead smash.
    const up0 = clipFor(weapon, 'up', 'up')[0]!;
    clips['charge'] = [up0, clipFor(weapon, 'up', 'up', { glint: true })[0]!];
    clips['slam'] = clipFor(weapon, 'side1', 'side', { glint: true });
  }
  if (weapon === 'rapier') clips['lunge'] = clipFor(weapon, 'side3', 'side', { long: true });
  return { id: `bazaar-nil-${weapon}`, palette, frameW: W, frameH: H, clips };
}
