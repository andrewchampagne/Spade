/**
 * Nil's clips with BAZAAR's weapons (`WeaponDef.view.nilSheet` = `bazaar-nil-<weapon>`; the user, 2026-12-08: the
 * Hammer, the Heartwood Staff and the Razor Deck "cool looking"). Every frame is one of Nil's own core frames
 * (`assets/core/grids/nil.grid.ts`: same pose, palette and proportions) without the Edge, with the new weapon drawn in
 * his hand at build time (never rotated at runtime): the grip is the blade pixel nearest his body, and the weapon is
 * aimed by a per-clip angle (a hammer carried over the shoulder, a staff held upright, a fan of cards low) or, in the
 * swings, by the angle the weapon takes in that frame. Every clip but his death and drop-in is here, so the weapon is
 * in his hand when he idles, runs and jumps as well as swings; the swings (`side1`, `up`, `down`) hold four frames
 * (startup, active, early and late recovery), the view picks them by the swing's own timing.
 * - **Hammer** (♣): a root-wood haft and an iron head, 17 × 9 px (the user, 2026-12-09: "bigger"), with a lit amber
 *   core slot between gilt end caps (the lantern), raised overhead in the windup and slammed to the floor in front.
 *   Its swings hold all eight of the Edge's frames (the user: "a smoother animation"): lifted, cocked back, three
 *   down through the arc, the impact, held, lifted.
 * - **Staff** (♥): a green-lit haft with bright rune notches, a gilt crown and a glowing orb at the tip, a dithered
 *   halo baked round it; the orb leads on the cast, and the staff turns over on the down poke. The two blade colours
 *   (15, 16) become two greens: the view finds the orb by the bright one.
 * - **Cards** (the Joker's): a fan of three ivory cards, steel edges, a crimson pip, held between the fingers; one
 *   leaves the hand on the throw.
 * - **Shotgun** (♦; the user, 2026-12-11: "make the visuals of the new weapon super cool"): a pump-action Diamondback,
 *   a blued-steel barrel with a lit top edge over an iron magazine tube, a gilt muzzle band, a gilt receiver set with
 *   a crimson diamond, a crimson lacquer stock with a gilt butt plate; the pump slides back after the shot and a curl
 *   of smoke rises from the muzzle. Shouldered level to fire, kicked up by the blast.
 * Colours: `NIL` only except the Staff's two greens (the blade's slots); a 1-px ink outline. Pure.
 */
import type { GridSheet } from '../../src/schema/art.ts';
import { buildNil } from '../core/grids/nil.grid.ts';
import type { NilLook } from '../../src/content/core/nilRig.ts';

const LOOKS = { hood: buildNil('hood'), hair: buildNil('hair') } as const;
const nil = LOOKS.hood.sheet;

export type BazaarWeapon = 'hammer' | 'cards' | 'staff' | 'shotgun';

/** Nil's letters (his palette's indices): see `nil.grid.ts`. */
const N = (letter: string): number => parseInt({ g: '5', G: '6', Y: '7', R: '9', p: 'a', m: 'b', M: 'c', e: 'd', E: 'e', k: 'f', w: 'g' }[letter]!, 36);
/** The Staff's two greens replace the blade's black and steel (Nil's bare frames never use them). */
const STAFF_GREENS = ['#2f7a52', '#8dffb4'] as const;
const IDX = {
  woodD: N('g'), woodL: N('G'), wrap: N('Y'), iron: N('k'), steel: N('w'), amberD: N('e'), amber: N('E'), crimson: N('R'),
  ivory: N('M'), ivoryD: N('m'), cloak: 2, ink: 1, blued: 4, crimsonD: 8, crimsonL: N('p'),
  // The Staff's own use of 15 and 16.
  leaf: N('k'), glow: N('w'),
} as const;
const INK = 1;
const BLADE = [15, 16];
const W = nil.frameW;
const H = nil.frameH;
const DEG = Math.PI / 180;

type Px = number[][];
const decode = (rows: readonly string[]): Px => rows.map((r) => [...r].map((ch) => parseInt(ch, 36)));
const encode = (px: Px): string[] => px.map((r) => r.map((v) => v.toString(36)).join(''));
const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H;

interface Pose {
  /** Grip (px) and the Edge's unit direction (y down). */
  gx: number;
  gy: number;
  dx: number;
  dy: number;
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
    x = Math.floor(x);
    y = Math.floor(y);
    if (inside(x, y)) this.px[y]![x] = v;
  }
  get(x: number, y: number): number {
    return inside(x, y) ? this.px[y]![x]! : 0;
  }
  line(x0: number, y0: number, x1: number, y1: number, v: number): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, v);
  }
  /** Fills the oriented box (centre, unit axis, half sizes along it and across it) by `colour(a, b)` (null leaves the pixel). */
  box(cx: number, cy: number, ux: number, uy: number, ha: number, hb: number, colour: (a: number, b: number) => number | null): void {
    const r = Math.ceil(Math.hypot(ha, hb)) + 1;
    for (let y = Math.floor(cy) - r; y <= Math.ceil(cy) + r; y++)
      for (let x = Math.floor(cx) - r; x <= Math.ceil(cx) + r; x++) {
        const rx = x + 0.5 - cx;
        const ry = y + 0.5 - cy;
        const a = rx * ux + ry * uy;
        const b = -rx * uy + ry * ux;
        if (Math.abs(a) > ha || Math.abs(b) > hb) continue;
        const c = colour(a, b);
        if (c !== null) this.set(x, y, c);
      }
  }
  disc(cx: number, cy: number, r: number, colour: (d: number) => number | null): void {
    for (let y = Math.floor(cy - r) - 1; y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r) - 1; x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d > r) continue;
        const c = colour(d);
        if (c !== null) this.set(x, y, c);
      }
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

/** A weapon angle in rig degrees (0 forward, 90 up) → the image's unit vector (y down). */
const dir = (deg: number): [number, number] => [Math.cos(deg * DEG), -Math.sin(deg * DEG)];
/** The Edge's own angle (rig degrees) from its direction. */
const edgeAngle = (p: Pose): number => Math.atan2(-p.dy, p.dx) / DEG;

/** Shortens `reach` until a point `t` px past it stays inside the frame (margin px). */
function fit(p: Pose, ux: number, uy: number, reach: number, extra: number, margin = 3): number {
  let r = reach;
  while (r > 2) {
    const x = p.gx + ux * (r + extra);
    const y = p.gy + uy * (r + extra);
    if (x >= margin && x <= W - 1 - margin && y >= margin && y <= H - 1 - margin) break;
    r -= 0.5;
  }
  return r;
}

// ─── the Hammer ──────────────────────────────────────────────────────────────────────────────────────────────

/** The head's half sizes (px): along the haft, and across it. */
const HEAD_A = 4.4;
const HEAD_B = 8.6;

/** The head: 17 across × 9 along, an iron body lit from above, gilt end caps, the lantern's amber slot at its heart. */
function hammer(frame: Px, p: Pose, deg: number, glow: number, swing = false): void {
  const L = new Layer();
  const [ux, uy] = dir(deg);
  // The haft as long as the frame allows along its line; in a swing, shortened (never under 12 px, so the head stays
  // clear of Nil) only as far as it pulls the head's corners further inside the 48 × 60 frame.
  const overflow = (r: number): number => {
    const cx = p.gx + ux * (r + 3.2);
    const cy = p.gy + uy * (r + 3.2);
    let out = 0;
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const x = cx + ux * a * HEAD_A - uy * b * HEAD_B;
        const y = cy + uy * a * HEAD_A + ux * b * HEAD_B;
        out = Math.max(out, -x, x - (W - 1), -y, y - (H - 1));
      }
    return out;
  };
  let reach = fit(p, ux, uy, 18, 8.5, 1);
  let worst = overflow(reach);
  for (let r = reach - 0.5; swing && r >= 12 && worst > 0; r -= 0.5) {
    const o = overflow(r);
    if (o < worst - 0.01) {
      worst = o;
      reach = r;
    }
  }
  const ex = p.gx + ux * reach;
  const ey = p.gy + uy * reach;
  // The haft: two px wide, light on the lit side, with a gilt wrap by the hand and a pommel behind it.
  const nx = -uy;
  const ny = ux;
  const lit = ny < 0 || (ny === 0 && nx < 0) ? 1 : -1;
  L.line(p.gx - ux * 3, p.gy - uy * 3, ex, ey, IDX.woodD);
  L.line(p.gx - ux * 3 + nx * lit * 0.9, p.gy - uy * 3 + ny * lit * 0.9, ex + nx * lit * 0.9, ey + ny * lit * 0.9, IDX.woodL);
  L.line(p.gx - ux * 1 - nx * 0.4, p.gy - uy * 1 - ny * 0.4, p.gx + ux * 2 - nx * 0.4, p.gy + uy * 2 - ny * 0.4, IDX.wrap);
  L.set(p.gx - ux * 3.6, p.gy - uy * 3.6, IDX.wrap);
  // The head, centred a little past the haft's end.
  const hx = ex + ux * 3.2;
  const hy = ey + uy * 3.2;
  L.box(hx, hy, ux, uy, HEAD_A, HEAD_B, (a, b) => {
    const edge = Math.abs(a) > HEAD_A - 1 || Math.abs(b) > HEAD_B - 1;
    // End caps: gilt.
    if (Math.abs(b) > HEAD_B - 2.4) return edge ? IDX.woodD : IDX.wrap;
    // The lantern slot: amber with a pale heart.
    if (Math.abs(a) < 2 && Math.abs(b) < 4.2) return Math.abs(a) < 0.9 && Math.abs(b) < 2.6 ? IDX.amber : IDX.amberD;
    if (edge) return IDX.iron;
    // The face toward the top of the frame is lit steel (with a pale sheen up on the corner), the other a dark iron.
    const up = a * uy + b * ux;
    return up < -2.8 ? IDX.ivoryD : up < 0 ? IDX.steel : IDX.cloak;
  });
  // In the strike windows an ember halo (dithered, so it reads as light, not a block).
  if (glow > 0) {
    // A rounded ember halo: dithered a hair out from the head, so it reads as light, not a block.
    for (let y = Math.floor(hy) - 13; y <= Math.ceil(hy) + 13; y++)
      for (let x = Math.floor(hx) - 13; x <= Math.ceil(hx) + 13; x++) {
        if (L.get(x, y) !== 0) continue;
        const rx = x + 0.5 - hx;
        const ry = y + 0.5 - hy;
        const d = Math.hypot(Math.max(Math.abs(rx * ux + ry * uy) - HEAD_A, 0), Math.max(Math.abs(-rx * uy + ry * ux) - HEAD_B, 0));
        if (d > 0 && d <= 2.2 && ((x + y) % 2 === 0 || d < 0.9)) L.set(x, y, d < 1.3 ? IDX.amberD : IDX.woodD);
      }
  }
  L.over(frame);
}

// ─── the Staff ───────────────────────────────────────────────────────────────────────────────────────────────

/** A green-lit haft, runes, a gilt crown and a glowing orb at the tip (`flare` swells the orb and its halo). */
function staff(frame: Px, p: Pose, deg: number, len: number, flare: number): void {
  const L = new Layer();
  const [ux, uy] = dir(deg);
  const reach = fit(p, ux, uy, len, 4, 4);
  const tx = p.gx + ux * reach;
  const ty = p.gy + uy * reach;
  const bx = p.gx - ux * 5;
  const by = p.gy - uy * 5;
  // The haft: dark leaf green with a glowing rune notch every fifth pixel, a gilt wrap by the hand.
  const steps = Math.ceil(Math.hypot(tx - bx, ty - by));
  for (let i = 0; i <= steps; i++) {
    const x = bx + ((tx - bx) * i) / steps;
    const y = by + ((ty - by) * i) / steps;
    L.set(x, y, i % 5 === 3 ? IDX.glow : IDX.leaf);
    // A shadow side, so the haft is two px thick and does not vanish on the cloak.
    if (i > 1) L.set(x - uy * 0.9, y + ux * 0.9 * (ux >= 0 ? 1 : 1), IDX.cloak + 1);
  }
  L.line(p.gx - ux * 1, p.gy - uy * 1, p.gx + ux * 2, p.gy + uy * 2, IDX.wrap);
  L.set(bx - ux, by - uy, IDX.wrap);
  // The crown: two gilt prongs curling round the orb.
  const nx = -uy;
  const ny = ux;
  const r = 2.1 + flare * 0.6;
  for (const s of [-1, 1]) {
    L.line(tx - ux * 3.2, ty - uy * 3.2, tx + nx * s * (r + 0.6) - ux * 1.2, ty + ny * s * (r + 0.6) - uy * 1.2, IDX.wrap);
    L.set(tx + nx * s * (r + 0.7) + ux * 0.4, ty + ny * s * (r + 0.7) + uy * 0.4, IDX.woodL);
  }
  // The orb: a bright green body, a pale heart, a dark green rim; then the halo, dithered round it.
  const ox = tx + ux * 1.6;
  const oy = ty + uy * 1.6;
  L.disc(ox, oy, r, (d) => (d < r * 0.38 ? IDX.ivory : d < r * 0.78 ? IDX.glow : IDX.leaf));
  const halo = r + 0.9 + flare * 0.5;
  for (let y = Math.floor(oy - halo); y <= Math.ceil(oy + halo); y++)
    for (let x = Math.floor(ox - halo); x <= Math.ceil(ox + halo); x++) {
      const d = Math.hypot(x + 0.5 - ox, y + 0.5 - oy);
      if (d <= r + 0.4 || d > halo || L.get(x, y) !== 0) continue;
      if ((x + y) % 2 === 0 && (x * 7 + y * 3) % 4 === 0) L.set(x, y, IDX.leaf);
    }
  L.over(frame);
}

// ─── the Cards ───────────────────────────────────────────────────────────────────────────────────────────────

/** `n` ivory cards (6 × 8) fanned about the hand along `deg`, each inked, steel-edged on its long sides, with a crimson diamond. */
function cards(frame: Px, p: Pose, deg: number, n: number): void {
  const L = new Layer();
  const angles = n >= 3 ? [-30, 0, 30] : n === 2 ? [-16, 16] : [0];
  // The outer cards first, the middle one on top.
  const order = [...angles.keys()].sort((a, b) => Math.abs(angles[b]!) - Math.abs(angles[a]!));
  for (const k of order) {
    const [ux, uy] = dir(deg + angles[k]!);
    const reach = fit(p, ux, uy, 7.5, 4.6, 3);
    const cx = p.gx + ux * reach;
    const cy = p.gy + uy * reach;
    const mine: [number, number][] = [];
    L.box(cx, cy, ux, uy, 4, 3, (a, b) => {
      const edge = Math.abs(b) > 2.1;
      const pip = Math.abs(a - 0.4) + Math.abs(b) <= 1.6;
      return pip ? IDX.crimson : edge ? IDX.steel : a < -2.4 && Math.abs(b) < 1.4 ? IDX.ivoryD : IDX.ivory;
    });
    // An ink line round this card alone, so the fan's cards read one from the next.
    for (let y = Math.floor(cy) - 7; y <= Math.ceil(cy) + 7; y++)
      for (let x = Math.floor(cx) - 7; x <= Math.ceil(cx) + 7; x++) {
        const rx = x + 0.5 - cx;
        const ry = y + 0.5 - cy;
        if (Math.abs(rx * ux + ry * uy) <= 4 && Math.abs(-rx * uy + ry * ux) <= 3) mine.push([x, y]);
      }
    const own = new Set(mine.map(([x, y]) => `${x},${y}`));
    for (const [x, y] of mine)
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
        if (!own.has(`${x + a},${y + b}`) && L.get(x + a, y + b) === 0) L.set(x + a, y + b, INK);
  }
  L.over(frame);
}

// ─── the Shotgun ─────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The Diamondback, drawn along `deg` from the hand (a = px along the gun, b = px across it, b < 0 its top). `pump`
 * slides the fore-end back (px); `smoke` (0–1) curls a wisp up off the muzzle.
 */
function shotgun(frame: Px, p: Pose, deg: number, pump: number, smoke: number): void {
  const L = new Layer();
  const [ux, uy] = dir(deg);
  // The gun's top: screen-up when it points ahead, turning with it (aimed down, its top faces forward).
  const nx = uy;
  const ny = -ux;
  const at = (a: number, b: number): [number, number] => [p.gx + ux * a - nx * b, p.gy + uy * a - ny * b];
  // The barrel as long as the frame allows (at most 13 px past the hand).
  const reach = fit(p, ux, uy, 13, 0.5, 1);
  // Paint by (a, b) cells: every pixel near the gun's line asks `shape` for its colour.
  const shape = (a: number, b: number): number | null => {
    // The stock: crimson lacquer, angled down behind the grip, a gilt butt plate and a gilt diamond inlay.
    if (a < -0.5 && a >= -8.5) {
      const mid = 0.6 + (-a - 0.5) * 0.32;
      const half = 1.2 + (-a - 0.5) * 0.12;
      if (Math.abs(b - mid) > half) return null;
      if (a < -7.4) return b - mid < -half + 1 ? IDX.wrap : IDX.woodL;
      if (Math.abs(a + 4.2) <= 0.6 && Math.abs(b - mid) <= 0.6) return IDX.wrap;
      return b - mid < -half + 1 ? IDX.crimsonL : b - mid > half - 1 ? IDX.crimsonD : IDX.crimson;
    }
    // The receiver: gilt, lit on top, dark below, a crimson diamond at its heart; the trigger guard under it.
    if (a >= -0.5 && a < 3.5) {
      if (b >= -2 && b < 2) {
        if (Math.abs(a - 1.5) + Math.abs(b + 0.2) <= 1.1) return Math.abs(a - 1.5) + Math.abs(b + 0.2) <= 0.4 ? IDX.crimsonL : IDX.crimson;
        return b < -1 ? IDX.wrap : b >= 1 ? IDX.woodD : IDX.woodL;
      }
      if (b >= 2 && b < 3 && a >= 0.5 && a < 2.5) return a < 1.5 ? IDX.iron : null;
      return null;
    }
    if (a >= 3.5 && a <= reach + 0.5) {
      // The muzzle band: gilt.
      if (a > reach - 1 && b >= -2 && b < 0) return b < -1 ? IDX.wrap : IDX.woodL;
      // The barrel: a lit top edge, blued steel; the magazine tube under it, iron.
      if (b >= -2 && b < -1) return a > reach - 4 && a < reach - 2.5 ? IDX.ivory : IDX.steel;
      if (b >= -1 && b < 0) return IDX.blued;
      // The pump: a crimson fore-end round the tube, slid back `pump` px after a shot.
      const p0 = 5.5 - pump;
      if (b >= 0 && b < 2 && a >= p0 && a < p0 + 4.5) return b >= 1 ? IDX.crimsonD : (a - p0) % 1.5 < 0.75 ? IDX.crimson : IDX.crimsonL;
      if (b >= 0 && b < 1 && a < reach - 1.5) return IDX.iron;
      return null;
    }
    return null;
  };
  const r = Math.ceil(Math.max(reach, 9)) + 4;
  for (let y = Math.floor(p.gy) - r; y <= Math.ceil(p.gy) + r; y++)
    for (let x = Math.floor(p.gx) - r; x <= Math.ceil(p.gx) + r; x++) {
      const rx = x + 0.5 - p.gx;
      const ry = y + 0.5 - p.gy;
      const a = rx * ux + ry * uy;
      const b = -(rx * nx + ry * ny);
      const c = shape(a, b);
      if (c !== null) L.set(x, y, c);
    }
  // A curl of smoke off the muzzle after the shot: a few pale pixels drifting up and back, dithered.
  if (smoke > 0) {
    const [mx, my] = at(reach + 0.5, -1);
    // A soft S, pale at its root and greyer as it rises (no dither: it reads as one wisp).
    const pts: [number, number][] = [[0, -1], [1, -2], [1, -3], [0, -4], [-1, -5], [-1, -6], [0, -7]];
    pts.slice(0, Math.round(pts.length * smoke)).forEach(([dx, dy], i) => {
      const x = Math.round(mx + dx);
      const y = Math.round(my + dy);
      if (L.get(x, y) === 0 && inside(x, y) && frame[y]![x] === 0) L.set(x, y, i < 2 ? IDX.ivory : IDX.ivoryD);
    });
  }
  L.over(frame);
}

// ─── per-clip aiming ─────────────────────────────────────────────────────────────────────────────────────────

/** The four frames a swing shows (startup, active, early and late recovery) from the Edge's eight (P3-AN-T03). */
const PICK = [0, 2, 4, 6] as const;
/** The Hammer's swings show all eight (2026-12-09, "smoother"): `weapons.view.ts` picks them by the swing's timing. */
const PICK_ALL = [0, 1, 2, 3, 4, 5, 6, 7] as const;
/** Swing frames per weapon (the view reads the same counts). */
export const SWING_FRAMES: Readonly<Record<BazaarWeapon, number>> = { hammer: 8, staff: 4, cards: 4, shotgun: 4 };
const SWINGS = ['side1', 'up', 'down'] as const;
/** Clips the sheet leaves to the core sheet (dissolving frames), or does not need (the chain is one swing long). */
const LEAVE = new Set(['death', 'dropin', 'side2', 'side3']);

/** Carried angles (rig degrees) per weapon and clip; clips not listed take the weapon's `rest`. */
const CARRY: Readonly<Record<BazaarWeapon, { rest: number; by: Readonly<Record<string, number>>; keep?: readonly string[] }>> = {
  hammer: { rest: 64, by: { idle: 66, run: 112, rise: 82, apex: 74, fall: 98, land: 40, airjump: 80, dash: 170, hurt: 130, crouch: 30, wall: 100, interact: 62, drink: 62, castE: 62 }, keep: ['castQ', 'castR'] },
  staff: { rest: 76, by: { idle: 78, run: 52, rise: 84, apex: 78, fall: 92, land: 64, airjump: 86, dash: 152, hurt: 122, crouch: 52, wall: 96, interact: 72, drink: 72, castE: 72 }, keep: ['castQ', 'castR'] },
  cards: { rest: 46, by: { run: 40, dash: 160, hurt: 122, fall: 56, crouch: 30, castE: 46 }, keep: ['castQ', 'castR'] },
  // Low ready (the muzzle a little down ahead); level and shouldered for the Cannonball (castE).
  shotgun: { rest: -22, by: { idle: -20, run: -28, rise: 12, apex: 2, fall: 18, land: -36, airjump: 14, dash: -8, hurt: 118, crouch: -14, wall: -40, interact: -44, drink: -44, castE: 0 }, keep: ['castQ', 'castR'] },
};

/** The swing frames' angles (rig degrees) per weapon: startup, active, early recovery, late recovery (the Hammer: eight). */
const SWING_DEG: Readonly<Record<BazaarWeapon, Readonly<Record<(typeof SWINGS)[number], readonly number[]>>>> = {
  // Lifted over the shoulder, cocked back, down through the arc into the floor ahead, held there, then lifted.
  hammer: {
    side1: [96, 124, 64, 8, -24, -30, -16, 14],
    up: [128, 158, 124, 96, 82, 70, 52, 30],
    down: [104, 126, 30, -56, -88, -88, -70, -50],
  },
  // Drawn back, thrust forward on the cast (the orb leads), held, lowered; down: the orb under the feet.
  staff: { side1: [118, 34, 30, 54], up: [104, 90, 88, 80], down: [84, -90, -90, -64] },
  cards: { side1: [56, 8, 14, 30], up: [100, 86, 86, 70], down: [20, -80, -70, -10] },
  // Shouldered level, the blast, kicked up by it, settling as the pump works.
  shotgun: { side1: [2, 0, 26, 10], up: [82, 90, 72, 78], down: [-64, -90, -74, -58] },
};

function draw(weapon: BazaarWeapon, clip: string, f: number, kind: 'swing' | 'carry', frame: Px, pose: Pose): void {
  const table = CARRY[weapon];
  if (kind === 'swing') {
    const deg = SWING_DEG[weapon][clip as (typeof SWINGS)[number]]![f]!;
    if (weapon === 'hammer') hammer(frame, pose, deg, f >= 1 && f <= 4 ? 1 : 0, true);
    else if (weapon === 'staff') staff(frame, pose, deg, clip === 'down' ? 22 : 24, f === 1 ? 1 : f === 0 ? 0.4 : 0.2);
    else if (weapon === 'shotgun') shotgun(frame, pose, deg, f === 3 ? 2 : 0, f === 2 ? 0.6 : f === 3 ? 1 : 0);
    else cards(frame, pose, deg, f === 1 || f === 2 ? 2 : 3);
    return;
  }
  const deg = table.keep?.includes(clip) ? edgeAngle(pose) : (table.by[clip] ?? table.rest);
  if (weapon === 'hammer') hammer(frame, pose, deg, 0);
  else if (weapon === 'staff') staff(frame, pose, deg, 24, 0);
  else if (weapon === 'shotgun') shotgun(frame, pose, deg, 0, 0);
  else cards(frame, pose, deg, 3);
}

/** Nil's clips with a weapon, for a look (the hood, or the hair of the Settings row; the hair's sheets end in `-hair`). */
export function nilWeaponSheet(weapon: BazaarWeapon, look: NilLook = 'hood'): GridSheet {
  const nilBare = LOOKS[look].bare;
  const full = LOOKS[look].sheet;
  const palette = [...nil.palette];
  if (weapon === 'staff') {
    palette[BLADE[0]!] = STAFF_GREENS[0];
    palette[BLADE[1]!] = STAFF_GREENS[1];
  }
  const clips: Record<string, string[][]> = {};
  for (const [clip, bare] of Object.entries(nilBare)) {
    if (LEAVE.has(clip)) continue;
    const swing = (SWINGS as readonly string[]).includes(clip);
    const picks = swing ? [...(SWING_FRAMES[weapon] === 8 ? PICK_ALL : PICK)] : bare.map((_, i) => i);
    clips[clip] = picks.map((core, f) => {
      const px = decode(bare[core]!);
      const pose = lift(decode(full.clips[clip]![core]!));
      if (pose) draw(weapon, clip, f, swing ? 'swing' : 'carry', px, pose);
      return encode(px);
    });
  }
  return { id: `bazaar-nil-${weapon}${look === 'hair' ? '-hair' : ''}`, palette, frameW: W, frameH: H, clips };
}
