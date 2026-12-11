/**
 * The void unleashed, in the level view (the user, 2026-12-11: "a devilish voidly glow on nil … fiery slashes with their
 * hands that do large radial damage … a large void beam that comes from the users hands (that they aim like sova ult
 * from valorant) … much more epic … the screen should become darker a more void like, as if nil has been taken over and
 * is unleashing the demon inside. make sure this looks cool"). Reads `sim.state.rage` only:
 * - Nil burns: violet-black flames lick up round his silhouette (behind him, leaning back as he runs), tongues of void
 *   fire crown his head as horns, his eyes burn violet and stream fire behind them, a pool of dark gathers under his
 *   feet, embers rise off him. The body's tint, rim and halo are `NilView`'s (`voidK`); the screen's dark is the post
 *   pass's (`Juice.voidSight`).
 * - The claws: three parallel rakes of void fire swept from the hand across the claw's disc, a white-hot leading edge on
 *   a violet body, sweeping through the active ticks, then cooling and fading.
 * - The beam: while it gathers, an orb swelling at his hands with sparks drawn in, and the aim toward the cursor (a
 *   dotted line and faint guides at its full width); fired, a huge column of void (a dark edge, a violet body, a pale
 *   core, a white heart) with rippling edges and two strands of light twisting down it, a flare at his hands, thinning
 *   out as it ends.
 * One-shot effects are `vfx` events (`rage.*`) registered here. Whole pixels; glows breathe slowly; nothing flickers
 * faster than 2 Hz (the flames sway). Colours are the Void palette's `void` and `voidFire` ramps (`palettes.ts` VOID).
 * View-only: Math.random is fine.
 */
import Phaser from 'phaser';
import type { RageBeam, RageClaw, RageState } from '../sim/level/rage.ts';
import { RAGE } from '../sim/tuning.ts';
import { GOD_PAL } from './godBoons.ts';
import { puff, registerVfx, type Fx } from './vfx.ts';

const TS = 16;
const P = GOD_PAL;
type G = Phaser.GameObjects.Graphics;

/** The Void's ramp, deep → pale (VOID `void`), and its fire, hot → deep; dark smoke. */
const VOID = [0x050308, 0x120a1f, 0x241338, 0x3d1d5e, 0x6a2fa0, 0xa35cf0] as const;
const VOIDFIRE = [P.white, P.f2, P.f1, P.v4, P.v3] as const;
const SMOKE = [VOID[3], VOID[2], VOID[1]] as const;
/** The eye's trail: frames of history kept. */
const EYE_TRAIL = 9;
/**
 * One horn (his right; the left mirrors it): rows of [x0, x1, dy], px from his head anchor, root to tip. Solid pixels,
 * rooted in his hood, curving up and out, the tip turning in: they must read at 1×.
 */
const HORN: readonly (readonly [number, number, number])[] = [
  [2, 4, -1], [3, 5, -2], [4, 5, -3], [4, 6, -4], [5, 6, -5], [5, 6, -6], [6, 6, -7], [5, 5, -8],
];

/** A cheap deterministic hash (shapes that hold still from frame to frame). */
const hash = (i: number, salt: number): number => (Math.imul(i + 1, 2654435761) ^ Math.imul(salt + 7, 40503)) >>> 0;
const quarter = (v: number): number => Math.max(0, Math.min(1, Math.ceil(v * 4) / 4));

/** How far the void has him (0–1): it takes him over the roar's first 0.2 s and lets go over the last 0.75 s. */
export function voidAmount(s: RageState): number {
  if (s.left <= 0) return 0;
  return Math.min(1, s.tick / 24) * Math.min(1, s.left / 90);
}

/** A whole-pixel disc at `alpha`. */
function soft(g: G, cx: number, cy: number, r: number, color: number, alpha: number): void {
  r = Math.round(r);
  if (r < 0 || alpha <= 0) return;
  g.fillStyle(color, alpha);
  for (let dy = -r; dy <= r; dy++) {
    const h = Math.floor(Math.sqrt(r * r - dy * dy));
    g.fillRect(Math.round(cx) - h, Math.round(cy) + dy, 2 * h + 1, 1);
  }
}

/** What the view needs of Nil this frame (`NilView`'s anchors, px). */
export interface VoidNil {
  readonly eyeAt: { x: number; y: number } | null;
  readonly headAt: { x: number; y: number } | null;
  readonly facing: 1 | -1;
}

/** A lick of void fire rising off his outline (view-only randomness). */
interface Lick {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  readonly life: number;
  /** Half-width at birth (px). */
  readonly size: number;
}

/** The camera's view (px): the beam draws only what shows. */
export interface VoidView {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export class VoidRageView {
  /** Behind Nil (his halo is 58.9, his sprite 60): the flames round him and the pool under his feet. */
  private readonly back: G;
  /** Over the light layer (the dark never dims what burns): horns, eyes, embers, claws, the beam. */
  private readonly top: G;
  /** Additive halos over the light layer. */
  private readonly glow: G;
  private t = 0;
  /** The eye's recent positions, newest first (its fire streams behind it). */
  private eyes: { x: number; y: number }[] = [];
  /** Licks of void fire rising off his outline (px, px/s, s), and the spawn clock. */
  private licks: Lick[] = [];
  private lickDue = 0;

  constructor(scene: Phaser.Scene) {
    this.back = scene.add.graphics().setDepth(58.6);
    this.top = scene.add.graphics().setDepth(91);
    this.glow = scene.add.graphics().setDepth(91.5).setBlendMode(Phaser.BlendModes.ADD);
  }

  /**
   * `x`, `feet`: Nil's snapped position (px); `vx` his speed (tiles/s, the flames lean from it); `hitstop` freezes the
   * fire with the world; `view` the camera's (px).
   */
  update(s: RageState, nil: VoidNil, x: number, feet: number, vx: number, grounded: boolean, hitstop: number, dt: number, view: VoidView, reduced: boolean): void {
    if (hitstop <= 0) this.t += dt;
    const T = reduced ? this.t * 0.5 : this.t;
    this.back.clear();
    this.top.clear();
    this.glow.clear();
    const k = voidAmount(s);
    if (k <= 0) {
      this.eyes = [];
      this.licks = [];
      return;
    }
    const lean = Math.max(-1, Math.min(1, -vx / 9));
    this.drawAura(x, feet, nil, k, T, lean, grounded, hitstop > 0 ? 0 : dt, reduced);
    this.drawEyes(nil, k, T, hitstop > 0);
    if (s.claw) this.drawClaw(s.claw, x, feet);
    if (s.beam) this.drawBeam(s.beam, view, T);
  }

  /**
   * The fire round him, the licks rising off it, the pool, the horns, the embers and his halo. What shows past his
   * outline is bright (the void pass sinks dark violets to black, so a dark flame would vanish): a burning rim, the
   * licks, the ring of fire under his feet.
   */
  private drawAura(cx: number, feet: number, nil: VoidNil, k: number, T: number, lean: number, grounded: boolean, dt: number, reduced: boolean): void {
    const b = this.back;
    const hy = nil.headAt ? Math.round(nil.headAt.y) : feet - 30;
    const hx = nil.headAt ? Math.round(nil.headAt.x) : cx;
    const A = quarter(k);
    // The body's fire: an ellipse from his feet to over his crown, its sides licking in two-pixel bands; a burning
    // rim (void fire), a violet band inside it, the deep violet under him.
    const top = hy - 5;
    const bottom = feet + 1;
    const mid = (top + bottom) / 2;
    const ry = (bottom - top) / 2;
    const rx = 10 + 2 * k;
    for (let y = top; y <= bottom; y++) {
      const band = Math.floor(y / 2);
      const v = (y - mid) / ry;
      const up = (bottom - y) / (bottom - top);
      let w = rx * Math.sqrt(Math.max(0, 1 - v * v * 0.92));
      w += Math.sin(band * 0.9 + T * 7) * 1.4 + Math.sin(band * 0.37 - T * 9) * 1;
      const W = Math.round(w * (0.6 + 0.4 * k));
      if (W <= 0) continue;
      const x = cx + Math.round(lean * up * 5);
      b.fillStyle(P.f1, A).fillRect(x - W, y, 2 * W + 1, 1);
      if (W > 1) b.fillStyle(P.v5, A).fillRect(x - W + 1, y, 2 * (W - 1) + 1, 1);
      if (W > 2) b.fillStyle(P.v4, A).fillRect(x - W + 2, y, 2 * (W - 2) + 1, 1);
    }
    // Licks: teardrops of fire born on the upper rim, rising and leaning back as he runs, cooling as they go.
    const rate = (reduced ? 22 : 44) * k;
    this.lickDue -= dt * rate;
    while (this.lickDue < 0 && this.licks.length < 80) {
      this.lickDue += 1;
      const th = -Math.PI * (0.08 + 0.84 * Math.random());
      const ox = Math.cos(th);
      this.licks.push({
        x: cx + ox * (rx - 1) + lean * 3, y: mid + Math.sin(th) * (ry - 1),
        vx: lean * 18 + ox * 7 + (Math.random() - 0.5) * 8, vy: -(26 + 26 * Math.random()) * (reduced ? 0.6 : 1),
        age: 0, life: 0.3 + 0.25 * Math.random(), size: Math.random() < 0.4 ? 3 : 2,
      });
    }
    if (this.lickDue < -2) this.lickDue = -2;
    for (let i = this.licks.length - 1; i >= 0; i--) {
      const l = this.licks[i]!;
      l.age += dt;
      if (l.age >= l.life) {
        this.licks.splice(i, 1);
        continue;
      }
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      const u = l.age / l.life;
      const a = quarter((1 - u * u) * A);
      if (a <= 0) continue;
      const w = Math.max(1, Math.round(l.size * (1 - u * 0.7)));
      const lx = Math.round(l.x);
      const ly = Math.round(l.y);
      const upH = 2 * w + 1;
      for (let dy = -upH; dy <= w; dy++) {
        const hw = dy < 0 ? Math.round(w * (1 + dy / (upH + 1))) : Math.round(w * Math.sqrt(Math.max(0, 1 - (dy / (w + 1)) ** 2)));
        b.fillStyle(u < 0.55 ? P.f1 : P.v5, a).fillRect(lx - hw, ly + dy, 2 * hw + 1, 1);
        if (hw >= 1 && u < 0.6) b.fillStyle(u < 0.3 ? P.f2 : P.f1, a).fillRect(lx - hw + 1, ly + dy, 2 * hw - 1, 1);
      }
    }
    // The pool under his feet (on the floor only): a ring of void fire round a shadow, small flames standing in it.
    if (grounded) {
      const pr = Math.round(13 + 4 * k);
      for (let dy = -2; dy <= 1; dy++) {
        const h = Math.round(pr * Math.sqrt(1 - (dy / 2.5) ** 2));
        b.fillStyle(P.v2, A).fillRect(cx - h, feet + dy, 2 * h + 1, 1);
        b.fillStyle(dy < 0 ? P.f1 : P.v5, A).fillRect(cx - h, feet + dy, 2, 1).fillRect(cx + h - 1, feet + dy, 2, 1);
      }
      for (let i = 0; i < 5; i++) {
        const fx = cx + Math.round(((hash(i, 8) % 100) / 100 - 0.5) * pr * 1.7);
        const tall = Math.max(1, Math.round(2 + (hash(i, 9) % 3) + 1.5 * Math.sin(T * 5 + i * 1.7)));
        b.fillStyle(P.f1, A).fillRect(fx, feet - tall, 1, tall);
        b.fillStyle(P.f2, A).fillRect(fx, feet - tall, 1, 1);
      }
    }
    // The horns: dark at the root, burning violet up the outer edge, white-hot at the tip; the tips sway slowly.
    const g = this.top;
    for (const side of [-1, 1] as const) {
      const sway = Math.round(Math.sin(T * 2.2 + side) * 0.6);
      for (let j = 0; j < HORN.length; j++) {
        const [x0, x1, dy] = HORN[j]!;
        const shift = j >= HORN.length - 3 ? sway : 0;
        for (let dx = x0; dx <= x1; dx++) {
          const c = j === HORN.length - 1 ? P.white : j === HORN.length - 2 ? P.f2 : dx === x1 ? P.f1 : j < 2 ? P.v3 : P.v4;
          g.fillStyle(c, A).fillRect(hx + side * (dx + shift), hy + dy, 1, 1);
        }
      }
      soft(this.glow, hx + side * 5, hy - 6, 3, P.f1, 0.2 * A);
    }
    // Embers rising off him, drifting back.
    for (let i = 0; i < 16; i++) {
      const h = hash(i, 11);
      const ph = (T * (0.55 + (h % 5) * 0.08) + (h % 97) / 97) % 1;
      const ex = cx + ((h >>> 4) % 25) - 12 + Math.round(lean * ph * 10 + Math.sin(T * 2 + i) * 2);
      const ey = Math.round(feet - 6 - ph * 46);
      g.fillStyle(i % 3 === 0 ? P.white : P.f2, (1 - ph) * A).fillRect(ex, ey, 1, i % 4 === 0 ? 2 : 1);
    }
    // His halo: a wide violet breath round him.
    const breath = 0.06 + 0.02 * Math.sin(T * 2.4);
    soft(this.glow, cx, feet - 18, 26, P.v4, breath * A);
    soft(this.glow, cx, feet - 18, 15, P.f1, 0.05 * A);
  }

  /** His eyes burn violet; their fire streams behind and up as he moves (frozen in hit-stop). */
  private drawEyes(nil: VoidNil, k: number, T: number, hold: boolean): void {
    const e = nil.eyeAt;
    if (!e) {
      this.eyes = [];
      return;
    }
    if (!hold) {
      this.eyes.unshift({ x: e.x, y: e.y });
      if (this.eyes.length > EYE_TRAIL) this.eyes.length = EYE_TRAIL;
    }
    const g = this.top;
    const A = quarter(k);
    const back = -nil.facing;
    // The streak: each older position, risen and pushed back a little more, cooling as it goes.
    for (let i = this.eyes.length - 1; i >= 1; i--) {
      const p = this.eyes[i]!;
      const u = i / EYE_TRAIL;
      const x = Math.round(p.x + back * i * 1.1 + Math.sin(T * 9 + i) * 0.6);
      const y = Math.round(p.y - i * 0.7);
      g.fillStyle(u < 0.3 ? P.f2 : u < 0.65 ? P.f1 : P.v4, (1 - u) * A).fillRect(x, y, u < 0.3 ? 2 : 1, 1);
    }
    const x = Math.round(e.x);
    const y = Math.round(e.y);
    const f = nil.facing;
    // A white-hot eye two pixels long in a socket of violet fire, and its glow.
    g.fillStyle(P.f1, A).fillRect(x - 1, y - 1, 3, 1).fillRect(x - 1, y + 1, 3, 1).fillRect(f > 0 ? x + 2 : x - 2, y, 1, 1);
    g.fillStyle(P.f2, A).fillRect(f > 0 ? x - 1 : x + 1, y, 1, 1);
    g.fillStyle(P.white, A).fillRect(f > 0 ? x : x - 1, y, 2, 1);
    soft(this.glow, x, y, 4, P.f1, (0.36 + 0.08 * Math.sin(T * 2.5)) * A);
  }

  /**
   * A claw: three parallel rakes of void fire about a pivot at his shoulder, swept from the claw's start to its end
   * through startup and active, then cooling and fading over recovery. Drawn in his frame: forward is his facing for a
   * side claw, up for an up claw, down for a down claw; the second hand rakes the other way.
   */
  private drawClaw(c: RageClaw, nx: number, feet: number): void {
    const C = RAGE.claw;
    const startup = Math.min(C.startup, c.total - 1);
    const sweep = startup + C.active;
    const u = Math.min(1, (c.tick + 1) / sweep);
    const ease = 1 - (1 - u) ** 2;
    const fade = c.tick < sweep ? 1 : quarter(1 - (c.tick - sweep) / Math.max(1, c.total - sweep));
    if (fade <= 0) return;
    const kind = c.dy < -0.5 ? 'up' : c.dy > 0.5 ? 'down' : 'side';
    const d = c.dir;
    // Local (forward, across) → world.
    const toWorld = (lx: number, ly: number): [number, number] =>
      kind === 'side' ? [d * lx, ly] : kind === 'up' ? [d * ly, -lx] : [-d * ly, lx];
    const ox = nx;
    const oy = feet - 18;
    const [a0, a1] = c.hand === 0 ? [-1.35, 1.05] : [1.05, -1.35];
    const span = a1 - a0;
    const head = a0 + span * ease;
    const tailK = c.tick < sweep ? 0.85 : 0.85 + 0.15 * (1 - fade);
    const tail = head - span * tailK * ease;
    const g = this.top;
    for (let j = 0; j < 3; j++) {
      const R = 24 + j * 8;
      const thickMax = 4 - (j === 2 ? 1 : 0);
      const steps = Math.max(8, Math.ceil(Math.abs(head - tail) * R));
      for (let i = 0; i <= steps; i++) {
        const q = i / steps;
        const a = tail + (head - tail) * q;
        const thick = Math.max(1, Math.round(thickMax * Math.pow(Math.sin(Math.PI * Math.min(1, q * 1.08)), 0.7)));
        for (let r = 0; r < thick; r++) {
          const lx = Math.cos(a) * (R - r) - 4;
          const ly = Math.sin(a) * (R - r);
          const [wx, wy] = toWorld(lx, ly);
          const edge = r === 0;
          const deep = r === thick - 1 && thick > 2;
          g.fillStyle(edge ? (q > 0.8 ? P.white : P.f2) : deep ? P.v4 : P.f1, fade);
          g.fillRect(Math.round(ox + wx), Math.round(oy + wy), 1, 1);
        }
        if (i % 3 === 0) {
          const [wx, wy] = toWorld(Math.cos(a) * R - 4, Math.sin(a) * R);
          this.glow.fillStyle(P.f1, 0.14 * fade).fillRect(Math.round(ox + wx) - 2, Math.round(oy + wy) - 2, 5, 5);
        }
      }
      // Fire licking off the rake's head as it goes.
      if (c.tick < sweep) {
        const [wx, wy] = toWorld(Math.cos(head) * R - 4, Math.sin(head) * R);
        g.fillStyle(P.white, 1).fillRect(Math.round(ox + wx), Math.round(oy + wy), 2, 2);
      }
    }
  }

  /** The beam: its gathering at his hands and the aim, then the column of void. */
  private drawBeam(bm: RageBeam, view: VoidView, T: number): void {
    const B = RAGE.beam;
    const g = this.top;
    const gl = this.glow;
    const hx = bm.x * TS;
    const hy = bm.y * TS;
    const ux = bm.ux;
    const uy = bm.uy;
    const px = -uy;
    const py = ux;
    const range = B.range * TS;
    const half = B.halfWidth * TS;
    if (bm.phase === 'charge') {
      const u = Math.min(1, bm.tick / B.charge);
      // The orb at his hands, sparks drawn in round it.
      soft(gl, hx, hy, 6 + 10 * u, P.v4, 0.12 + 0.12 * u);
      soft(gl, hx, hy, 3 + 5 * u, P.f1, 0.2 + 0.2 * u);
      soft(g, hx, hy, 2 + 3 * u, P.f1, 1);
      soft(g, hx, hy, 1 + 2 * u, P.f2, 1);
      g.fillStyle(P.white, 1).fillRect(Math.round(hx), Math.round(hy), 1, 1);
      const rr = 30 * (1 - u) + 5;
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + u * 3;
        g.fillStyle(i % 3 ? P.f1 : P.f2, 0.9).fillRect(Math.round(hx + Math.cos(a) * rr), Math.round(hy + Math.sin(a) * rr), 1, 1);
      }
      // The aim: a dotted line down the middle and faint guides at the beam's full width (its whole reach: it pierces stone).
      for (let s = 10; s < range; s += 6) {
        const x = hx + ux * s;
        const y = hy + uy * s;
        if (x < view.x0 - 2 || x > view.x1 + 2 || y < view.y0 - 2 || y > view.y1 + 2) continue;
        g.fillStyle(P.f1, 0.25 + 0.5 * u).fillRect(Math.round(x), Math.round(y), 2, 1);
        if ((s / 6) % 2 === 0) {
          g.fillStyle(P.v5, 0.1 + 0.25 * u);
          g.fillRect(Math.round(x + px * half * u), Math.round(y + py * half * u), 1, 1);
          g.fillRect(Math.round(x - px * half * u), Math.round(y - py * half * u), 1, 1);
        }
      }
      return;
    }
    // Fired: it punches out over four ticks, holds, then thins away over its last 45%.
    const t = bm.tick / B.life;
    const grow = Math.min(1, (bm.tick + 1) / 4);
    const thin = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);
    const W = half * grow * Math.pow(thin, 0.8);
    if (W < 0.5) return;
    // Squares stamped along the line: half-size scaled so the width across the line is true at any angle.
    const across = 1 / Math.max(1, Math.abs(ux) + Math.abs(uy));
    const layers: readonly [number, number, number][] = [
      [1.08, VOID[1], 0.92],
      [0.9, P.v4, 1],
      [0.64, P.f1, 1],
      [0.38, P.f2, 1],
      [0.16, P.white, 1],
    ];
    const len = range;
    for (const [share, color, alpha] of layers) {
      g.fillStyle(color, alpha);
      for (let s = 0; s <= len; s++) {
        const x = hx + ux * s;
        const y = hy + uy * s;
        const ripple = share > 0.5 ? Math.sin(s * 0.11 - T * 26) * 1.6 + Math.sin(s * 0.29 + T * 17) * 1.1 : Math.sin(s * 0.2 - T * 30) * 0.6;
        const r = Math.max(0, Math.round((W * share + ripple * thin) * across));
        if (x < view.x0 - r - 2 || x > view.x1 + r + 2 || y < view.y0 - r - 2 || y > view.y1 + r + 2) continue;
        g.fillRect(Math.round(x) - r, Math.round(y) - r, 2 * r + 1, 2 * r + 1);
      }
    }
    // Two strands of light twisting down it (drawn only on their near half, so they seem to pass behind the core).
    for (const [phase, color] of [[0, P.white], [Math.PI, P.f2]] as const) {
      g.fillStyle(color, 0.95);
      for (let s = 0; s <= len; s += 1) {
        const th = s * 0.085 - T * 16 + phase;
        if (Math.cos(th) < 0) continue;
        const off = Math.sin(th) * W * 0.62;
        const x = hx + ux * s + px * off;
        const y = hy + uy * s + py * off;
        if (x < view.x0 || x > view.x1 || y < view.y0 || y > view.y1) continue;
        g.fillRect(Math.round(x), Math.round(y), 2, 2);
      }
    }
    // Its halo, and the flare at his hands.
    gl.fillStyle(P.f1, 0.05 * thin);
    const gr = Math.round(W * 1.7 * across);
    for (let s = 0; s <= len; s += 3) {
      const x = hx + ux * s;
      const y = hy + uy * s;
      if (x < view.x0 - gr || x > view.x1 + gr || y < view.y0 - gr || y > view.y1 + gr) continue;
      gl.fillRect(Math.round(x) - gr, Math.round(y) - gr, 2 * gr + 1, 2 * gr + 1);
    }
    soft(gl, hx, hy, W * 1.6, P.f1, 0.25 * thin);
    soft(g, hx, hy, W * 0.95, P.f1, 1);
    soft(g, hx, hy, W * 0.62, P.f2, 1);
    soft(g, hx, hy, W * 0.32, P.white, 1);
  }

  destroy(): void {
    this.back.destroy();
    this.top.destroy();
    this.glow.destroy();
  }
}

// ---- One-shot effects (sim `vfx` events, x/y in px here).
const DEG = Math.PI / 180;

registerVfx('rage.full', (fx, x, y) => {
  // The bar is full: a beat of dark round the screen's edge and a ring of void round him.
  fx.ring(x, y, 6, 34, P.f1, 0.3, 2);
  fx.burst(x, y, { n: 14, ramp: VOIDFIRE, speed: [20, 70], angle: -Math.PI / 2, spread: 1.4, life: [0.5, 0.9], g: -60, drag: 2, glow: 1, shape: 'mote', jitter: 10 });
  fx.star(x, y - 4, 7, P.f2, 0.12);
  fx.light(x, y, 50, 0xb04cff, 0.35);
  fx.juice.pulse(0x120a1f, 0.4, 0.9);
  fx.juice.rumble(0.3, 0.4, 200);
});
registerVfx('rage.unleash', (fx, x, y) => {
  // The roar: a held two-tone frame in void and lavender, a shockwave that blows everything back, fire everywhere.
  fx.juice.impact(3, { mix: 0.6, ink: 0x050308, paper: 0xe6b3ff });
  fx.shock(x, y, 160, P.f1, 0.7, 380);
  fx.ring(x, y, 6, 140, P.f2, 0.5, 3);
  fx.ring(x, y, 4, 84, P.white, 0.3);
  fx.lines(x, y, 28, 20, 180, P.f2, 0.4);
  fx.star(x, y, 18, P.white, 0.25);
  fx.burst(x, y, { n: 80, ramp: VOIDFIRE, speed: [120, 420], life: [0.35, 0.9], drag: 2, streak: 0.024, glow: 1 });
  fx.burst(x, y + 14, { n: 30, ramp: VOIDFIRE, speed: [40, 140], angle: -Math.PI / 2, spread: 1.2, life: [0.6, 1.2], g: -90, glow: 1, shape: 'mote', jitter: 14 });
  for (const s of [-1, 1]) {
    puff(fx, x + s * 10, y + 14, s * 90, -12, 4, 12, 0.8, SMOKE);
    puff(fx, x + s * 20, y + 12, s * 50, -20, 3, 9, 0.9, SMOKE);
  }
  fx.light(x, y, 240, 0xb04cff, 1);
  fx.juice.split(3, 0.6);
  fx.juice.kick(0, 4);
  fx.juice.pulse(0x050308, 0.9, 1.4);
  fx.juice.rumble(1, 1, 900);
});
registerVfx('rage.end', (fx, x, y) => {
  fx.ring(x, y, 40, 6, P.v5, 0.3, 2);
  for (const s of [-1, 1]) puff(fx, x + s * 6, y, s * 30, -16, 3, 10, 0.9, SMOKE);
  fx.burst(x, y, { n: 16, ramp: VOIDFIRE, cool: 0.5, speed: [10, 40], life: [0.5, 0.9], g: 60, glow: 1, jitter: 12 });
  fx.juice.rumble(0.3, 0.2, 260);
});
registerVfx('rage.denied', (fx, x, y) => {
  fx.burst(x, y, { n: 6, colors: [P.v4, P.v3, VOID[2]], speed: [10, 30], life: [0.2, 0.4], g: 40, jitter: 6 });
  fx.juice.rumble(0.15, 0.05, 40);
});
const claw = (base: (f: number) => number) => (fx: Fx, x: number, y: number, dir: number): void => {
  const f = Math.sign(dir) || 1;
  // The claw's reach (its disc) shows for a beat; sparks fly the way it rakes.
  fx.ring(x, y, 8, RAGE.claw.radius * TS * 0.95, P.f1, 0.14);
  fx.burst(x, y, { n: 10, ramp: VOIDFIRE, speed: [60, 200], angle: base(f), spread: 1.6, life: [0.1, 0.25], drag: 5, streak: 0.02, glow: 1 });
  fx.juice.rumble(0.25, 0.4, 70);
};
registerVfx('rage.claw', claw((f) => (f > 0 ? 0 : Math.PI)));
registerVfx('rage.claw.up', claw(() => -Math.PI / 2));
registerVfx('rage.claw.down', claw(() => Math.PI / 2));
registerVfx('rage.claw.hit', (fx, x, y, dir) => {
  fx.gash(x, y, dir > 0 ? 0.6 : Math.PI - 0.6, 34, P.f2, 0.12);
  fx.star(x, y, 8, P.white, 0.12);
  fx.burst(x, y, { n: 16, ramp: VOIDFIRE, speed: [70, 230], angle: dir > 0 ? 0 : Math.PI, spread: 2, life: [0.12, 0.35], drag: 4, streak: 0.02, glow: 1 });
  fx.light(x, y, 40, 0xb04cff, 0.4);
  fx.juice.kick(dir * 1.5, 0);
  fx.juice.rumble(0.4, 0.6, 70);
});
registerVfx('rage.roar.hit', (fx, x, y, dir) => {
  fx.star(x, y, 7, P.f2, 0.1);
  fx.burst(x, y, { n: 10, ramp: VOIDFIRE, speed: [60, 180], angle: dir > 0 ? 0 : Math.PI, spread: 1.6, life: [0.12, 0.3], drag: 4, streak: 0.02, glow: 1 });
});
registerVfx('rage.beam.charge', (fx, x, y) => {
  fx.ring(x, y, 40, 4, P.f1, 0.3, 2);
  fx.burst(x, y, { n: 16, ramp: VOIDFIRE, speed: [20, 60], life: [0.3, 0.5], drag: 2, glow: 1, shape: 'mote', jitter: 30, home: 0.05 });
  fx.light(x, y, 60, 0xb04cff, 0.4);
  for (const [d, s, w] of [[0, 0.1, 0.2], [120, 0.25, 0.35], [240, 0.4, 0.5]] as const) fx.juice.rumble(s, w, 120, d);
});
registerVfx('rage.beam.fire', (fx, x, y, dir) => {
  const a = dir * DEG;
  fx.shock(x, y, 70, P.f1, 0.5, 300);
  fx.ring(x, y, 4, 40, P.f2, 0.35, 2);
  fx.star(x, y, 14, P.white, 0.2);
  fx.lines(x, y, 16, 10, 90, P.f2, 0.3, a, 0.9);
  fx.burst(x, y, { n: 40, ramp: VOIDFIRE, speed: [200, 520], angle: a, spread: 0.35, life: [0.2, 0.5], drag: 2, streak: 0.026, glow: 1 });
  fx.burst(x, y, { n: 20, ramp: VOIDFIRE, speed: [60, 200], angle: a + Math.PI, spread: 1.2, life: [0.2, 0.45], drag: 3, glow: 1 });
  fx.light(x, y, 120, 0xb04cff, 0.9);
  fx.juice.kick(-Math.cos(a) * 4, -Math.sin(a) * 4);
  fx.juice.split(3, 0.45);
  fx.juice.rumble(1, 0.7, 160);
  fx.juice.rumble(0.45, 0.8, 520, 160);
});
registerVfx('rage.beam.hit', (fx, x, y, dir) => {
  fx.star(x, y, 9, P.white, 0.14);
  fx.ring(x, y, 3, 22, P.f2, 0.2);
  fx.burst(x, y, { n: 18, ramp: VOIDFIRE, speed: [80, 240], angle: dir > 0 ? 0 : Math.PI, spread: 2.2, life: [0.15, 0.4], drag: 4, streak: 0.022, glow: 1 });
  fx.light(x, y, 50, 0xb04cff, 0.45);
  fx.juice.rumble(0.35, 0.6, 80);
});
registerVfx('rage.beam.ready', (fx, x, y, dir) => {
  fx.star(x + dir * 8, y - 8, 5, P.f2, 0.1);
  fx.burst(x + dir * 8, y - 8, { n: 6, ramp: VOIDFIRE, speed: [8, 26], life: [0.3, 0.5], g: -30, glow: 1, jitter: 5, shape: 'mote' });
  fx.juice.rumble(0, 0.3, 45);
});
