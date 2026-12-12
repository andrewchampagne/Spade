/**
 * The VFX engine and registry (ARCHITECTURE §2.2, §7.3 depth 110), rebuilt by the PARTICLES stream (P3-PX-T02).
 * Sim `vfx` events by id → an effect in the view. Particles are pooled whole-pixel rects in palette colours
 * (`particles.ts`): they cool through a ramp, streak, glow (an additive layer at depth 109), flicker, sway, tumble,
 * bounce off the terrain and settle, or fly home to Nil. Plus impact stars, rings and shockwaves, speed lines, the gilt
 * card outline and light flashes stamped into the darkness. Everything runs in real time (through hit-stop). Effects
 * may ask for screen juice through `fx.juice` (camera kicks, flashes, the post pass, controller rumble; `juice.ts`).
 * Ids fall back by family (`nil.dust.big` → `nil.dust`), then to nothing. The Phase 2 API is unchanged and the rest is
 * additive: `registerVfx`, `playVfx`, `VfxFn`, `Fx.burst/card/star/ring`. View-only: Math.random is fine here.
 */
import type Phaser from 'phaser';
import { circle, colourIndex, dim, discHalf, dither, ParticlePool, type Particle, type Shape, type Solid } from './particles.ts';

const TS = 16;
/** The live-particle budget (the brief's rule 3). */
export const MAX_PARTICLES = 1500;
/** A streak's longest tail (px). */
const MAX_STREAK = 12;
/** Additive halos are the particle's colour at this brightness. */
const HALO = 0.3;

/** Screen juice an effect can ask for (`juice.ts` implements it; until a scene wires it, every call is a no-op). */
export interface JuiceHooks {
  /** A camera punch (px, springs back on whole pixels). */
  kick(dx: number, dy: number): void;
  /** Camera trauma 0–1 (as a sim `shake` event). */
  trauma(amount: number): void;
  /** A full-screen flash of `color` at `alpha` (≤ 0.5) for `frames` frames (counted at 60 Hz), stepping down. */
  flash(color: number, alpha: number, frames?: number): void;
  /**
   * An impact frame: two tones (bright things paper, the rest ink) for `frames` frames; a flash waits for it. `tone`
   * gives a big beat its own (Athena's empowered strike): how far it leans (capped) and its ink and paper.
   */
  impact(frames?: number, tone?: ImpactTone): void;
  /** A chromatic split of `px` whole pixels, easing out over `seconds`. */
  split(px: number, seconds: number): void;
  /** Drains the colour (0–1), easing back over `seconds`. */
  desat(amount: number, seconds: number): void;
  /** Controller rumble: the strong (low) and weak (high) motors 0–1, for `ms`, after `delay` ms (`haptics.ts`). */
  rumble(strong: number, weak: number, ms: number, delay?: number): void;
  /** A dithered vignette of `color` that swells to `amount` (0–1) and fades over `seconds` (the last heart's beat). */
  pulse(color: number, amount: number, seconds: number): void;
}

/** An impact frame's own look: its lean toward the two tones (0–1, capped by `juice.ts`), its ink and its paper. */
export interface ImpactTone {
  mix?: number;
  ink?: number;
  paper?: number;
}

const none = (): void => undefined;
export const NO_JUICE: JuiceHooks = { kick: none, trauma: none, flash: none, impact: none, split: none, desat: none, rumble: none, pulse: none };

export interface BurstOpts {
  n: number;
  /** Each particle keeps one of these for life (ignored when `ramp` or `ramps` is set). */
  colors?: readonly number[];
  /** Speed range px/s. */
  speed: [number, number];
  /** Direction (radians) and spread; default all around. */
  angle?: number;
  spread?: number;
  life: [number, number];
  g?: number;
  drag?: number;
  /** Bit sizes to pick from: [w, h]. */
  sizes?: readonly (readonly [number, number])[];
  /** Spawn jitter radius px. */
  jitter?: number;
  // ---- v2 (P3-PX-T02), all optional.
  /** Colours over life, hot → cold. `ramps` picks one ramp per particle. */
  ramp?: readonly number[];
  ramps?: readonly (readonly number[])[];
  /** Up to this far down its ramp a particle may start (0–1). */
  cool?: number;
  /** Motion streak: the tail trails this many seconds of velocity (≤ 12 px). */
  streak?: number;
  /** Bounces off the terrain with this restitution and slides to rest; unset passes through. */
  bounce?: number;
  /** Additive halo radius px. */
  glow?: number;
  /** Colour flicker Hz. */
  flicker?: number;
  /** Shrinks to 1 px over life. */
  shrink?: boolean;
  /** Sideways sway px (petals, card confetti). */
  wobble?: number;
  shape?: Shape;
  /** Tumble turns per second (shards, cards). */
  spin?: number;
  /** Flies to Nil after this many seconds. */
  home?: number;
  /** Puff radii px [start, end] (shape `puff`). */
  radius?: readonly [number, number];
  /** Drawn on the additive layer. */
  additive?: boolean;
  /** Matter, not light (dust, smoke, debris): drawn under the darkness at depth 85, so only lights show it. */
  lit?: boolean;
  /** Velocity px/s added to every particle (a moving source). */
  vx?: number;
  vy?: number;
}

interface Card {
  x: number;
  y: number;
  t: number;
  max: number;
}
interface Star {
  x: number;
  y: number;
  r: number;
  color: number;
  t: number;
  max: number;
}
interface Ring {
  x: number;
  y: number;
  r0: number;
  r1: number;
  color: number;
  t: number;
  max: number;
  thick: number;
}
interface Rays {
  x: number;
  y: number;
  angles: Float32Array;
  r0: number;
  r1: number;
  color: number;
  t: number;
  max: number;
}
interface Gash {
  x: number;
  y: number;
  a: number;
  len: number;
  color: number;
  t: number;
  max: number;
}
interface Flash {
  x: number;
  y: number;
  r: number;
  tint: number;
  t: number;
  max: number;
}
/** A lightning zap: a jagged line re-rolled every other frame. */
interface Zap {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  color: number;
  t: number;
  max: number;
  roll: number;
  pts: number[];
}

const mono = new Map<number, readonly number[]>();
/** A one-colour ramp, cached (no allocation per particle). */
const one = (c: number): readonly number[] => {
  let r = mono.get(c);
  if (!r) mono.set(c, (r = [c]));
  return r;
};
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
const rnd = (lo: number, hi: number): number => lo + Math.random() * (hi - lo);

/** Dust colours (light → dark) until a scene sets the biome's: Nil's cloak greys. */
const DEFAULT_GROUND: readonly number[] = [0x8f8aa8, 0x3e3a48, 0x2b2834];

/** Pixel particles, shapes and light flashes for one scene (one normal and one additive Graphics). */
export class Fx {
  /** Atlas flipbooks (the pack-made hit flash, 2026-12-05): live ones and a pool of idle sprites. */
  private flips: { s: Phaser.GameObjects.Sprite; key: string; clip: string; frames: number; t: number; fps: number }[] = [];
  private idle: Phaser.GameObjects.Sprite[] = [];
  readonly gfx: Phaser.GameObjects.Graphics;
  /** The additive layer under the particles: halos and glowing bits. */
  readonly glow: Phaser.GameObjects.Graphics;
  /** Matter under the darkness layer (depth 85): dust, smoke, debris. */
  readonly matter: Phaser.GameObjects.Graphics;
  readonly pool = new ParticlePool(MAX_PARTICLES);
  juice: JuiceHooks = NO_JUICE;
  /** Terrain for bouncing particles (the scene sets it). */
  solid: Solid | null = null;
  /** Where homing particles fly: Nil's chest in px (the scene sets it every frame). */
  target: { x: number; y: number } | null = null;
  /** Dust and debris colours, light → dark: the biome's terrain (the scene sets it). */
  ground: readonly number[] = DEFAULT_GROUND;
  /** Particle count multiplier (reduced motion: fewer). */
  density = 1;
  /** Called when a homing particle reaches Nil (the coin's twinkle and tick). */
  onArrive: ((p: Particle) => void) | null = null;
  private cards: Card[] = [];
  private stars: Star[] = [];
  private rings: Ring[] = [];
  private rays: Rays[] = [];
  private flashes: Flash[] = [];
  private gashes: Gash[] = [];
  private zaps: Zap[] = [];
  private t = 0;
  private tickAt = -1;

  constructor(private readonly scene: Phaser.Scene) {
    this.matter = scene.add.graphics().setDepth(85);
    this.glow = scene.add.graphics().setDepth(109).setBlendMode('ADD');
    this.gfx = scene.add.graphics().setDepth(110);
    this.onArrive = (p) => this.arrive(p);
  }

  /** A coin reaching Nil: a twinkle on his chest and a tick the hand can feel (one per 45 ms, so a purse purrs). */
  private arrive(p: Particle): void {
    if (p.shape !== 'coin' || !this.target) return;
    this.star(this.target.x + Math.round((Math.random() - 0.5) * 8), this.target.y + Math.round((Math.random() - 0.5) * 10), 2, 0xfff4c8, 0.06);
    if (this.t - this.tickAt < 0.045) return;
    this.tickAt = this.t;
    this.juice.rumble(0, 0.3, 22);
  }

  /** A jagged lightning line from (x0, y0) to (x1, y1), flickering for `max` s. */
  zap(x0: number, y0: number, x1: number, y1: number, color: number, max = 0.1): void {
    this.zaps.push({ x0, y0, x1, y1, color, t: 0, max, roll: -1, pts: [] });
  }

  /** Real seconds since the scene began (for twinkles). */
  get time(): number {
    return this.t;
  }

  /**
   * Plays atlas frames `<clip>/0…frames−1` of `key` once at (x, y) px (centred, whole pixels), `fps` frames a second;
   * `flip` mirrors it. Does nothing when the atlas is missing (the particle effects still play).
   */
  flipbook(key: string, clip: string, frames: number, x: number, y: number, fps: number, flip = false): void {
    if (!this.scene.textures?.exists(key)) return; // no atlas (or a headless scene): the particles still play
    const s = this.idle.pop() ?? this.scene.add.sprite(0, 0, key).setDepth(110);
    s.setTexture(key, `${clip}/0`).setPosition(Math.round(x), Math.round(y)).setFlipX(flip).setVisible(true);
    this.flips.push({ s, key, clip, frames, t: 0, fps });
  }

  burst(x: number, y: number, o: BurstOpts): void {
    const n = o.n > 0 ? Math.max(1, Math.round(o.n * this.density)) : 0;
    const spread = o.spread ?? Math.PI * 2;
    const j = o.jitter ?? 0;
    for (let i = 0; i < n; i++) {
      const p = this.pool.spawn();
      if (!p) return;
      const a = (o.angle ?? 0) + spread * (Math.random() - 0.5);
      const s = rnd(o.speed[0], o.speed[1]);
      const size = o.sizes ? pick(o.sizes) : null;
      p.x = x + (Math.random() - 0.5) * 2 * j;
      p.y = y + (Math.random() - 0.5) * 2 * j;
      p.vx = Math.cos(a) * s + (o.vx ?? 0);
      p.vy = Math.sin(a) * s + (o.vy ?? 0);
      p.g = o.g ?? 0;
      p.drag = o.drag ?? 0;
      p.life = p.max = rnd(o.life[0], o.life[1]);
      p.w = size ? size[0] : 1;
      p.h = size ? size[1] : 1;
      p.ramp = o.ramps ? pick(o.ramps) : o.ramp ?? one(o.colors ? pick(o.colors) : 0xffffff);
      p.c0 = o.cool ? Math.random() * o.cool : 0;
      p.shape = o.shape ?? 'bit';
      p.shrink = o.shrink ?? false;
      p.streak = o.streak ?? 0;
      p.bounce = o.bounce ?? -1;
      p.glow = o.glow ?? 0;
      p.flicker = o.flicker ?? 0;
      p.wobble = o.wobble ?? 0;
      p.spin = o.spin ?? 0;
      p.phase = Math.random();
      p.home = o.home ?? -1;
      p.r0 = o.radius?.[0] ?? 2;
      p.r1 = o.radius?.[1] ?? 6;
      p.add = o.additive ?? false;
      p.lit = o.lit ?? false;
      if (p.shape === 'card') {
        p.w = Math.max(p.w, 3);
        p.h = Math.max(p.h, 4);
      } else if (p.shape === 'coin') p.w = p.h = 3;
      // Born inside rock (a wall breaking): let it fly free rather than stick.
      if (p.bounce >= 0 && this.solid?.(p.x, p.y + p.h - 1, p.y + p.h - 1)) p.bounce = -1;
    }
  }

  /** A gilt card outline that grows and fades (the double jump's card-flash). */
  card(x: number, y: number): void {
    this.cards.push({ x, y, t: 0, max: 0.22 });
  }

  /** An impact star of arm length `r` px (P2-T06 hit sparks). */
  star(x: number, y: number, r: number, color: number, max = 0.09): void {
    this.stars.push({ x, y, r, color, t: 0, max });
  }

  /** A growing 1-px ring (2 px thick when `thick` is 2); it dissolves in dither over its last third. */
  ring(x: number, y: number, r0: number, r1: number, color: number, max: number, thick = 1): void {
    this.rings.push({ x, y, r0, r1, color, t: 0, max, thick });
  }

  /** A shockwave: a 2-px ring racing out to r px that also blows nearby particles outward. */
  shock(x: number, y: number, r: number, color: number, max: number, push = 220): void {
    this.ring(x, y, 3, r, color, max, 2);
    this.pool.push(x, y, r * 0.8, push);
  }

  /** Speed lines: `n` radial lines shooting out from r0 to r1 around (x, y), along `angle` ± spread/2. */
  lines(x: number, y: number, n: number, r0: number, r1: number, color: number, max: number, angle = 0, spread = Math.PI * 2): void {
    const angles = new Float32Array(n);
    for (let i = 0; i < n; i++) angles[i] = angle + spread * ((i + 0.5) / n - 0.5) + (Math.random() - 0.5) * (spread / n) * 0.6;
    this.rays.push({ x, y, angles, r0, r1, color, t: 0, max });
  }

  /** A hit's slash mark: a tapered white line through (x, y) along `angle`, 3 px thick in the middle, thinning out. */
  gash(x: number, y: number, angle: number, len: number, color = 0xffffff, max = 0.1): void {
    this.gashes.push({ x, y, a: angle, len, color, t: 0, max });
  }

  /** A light flash stamped into the darkness layer (dark biomes): radius r px shrinking over `max` s. */
  light(x: number, y: number, r: number, tint: number, max: number): void {
    if (this.flashes.length < 48) this.flashes.push({ x, y, r, tint, t: 0, max });
  }

  update(dt: number): void {
    this.t += dt;
    const gfx = this.gfx;
    gfx.clear();
    this.glow.clear();
    this.matter.clear();
    this.pool.step(dt, this.solid, this.target, this.onArrive ?? undefined);
    for (const p of this.pool.live) this.draw(p);

    this.flips = this.flips.filter((f) => {
      f.t += dt;
      const i = Math.floor(f.t * f.fps);
      if (i >= f.frames) {
        f.s.setVisible(false);
        this.idle.push(f.s);
        return false;
      }
      f.s.setFrame(`${f.clip}/${i}`);
      return true;
    });
    this.cards = this.cards.filter((c) => (c.t += dt) < c.max);
    for (const c of this.cards) {
      const k = c.t / c.max;
      const w = Math.round(8 + 10 * k);
      const h = Math.round(11 + 12 * k);
      gfx.lineStyle(1, k < 0.5 ? 0xf0d38a : 0xc9a352, 1);
      gfx.strokeRect(Math.round(c.x - w / 2) + 0.5, Math.round(c.y - h / 2) + 0.5, w - 1, h - 1);
    }
    // Impact stars: a whole-pixel cross that shrinks in two steps (a hit's "pop").
    this.stars = this.stars.filter((s) => (s.t += dt) < s.max);
    for (const s of this.stars) {
      const r = s.t < s.max / 2 ? s.r : Math.max(1, s.r - 2);
      const x = Math.round(s.x);
      const y = Math.round(s.y);
      gfx.fillStyle(s.color, 1);
      gfx.fillRect(x - r, y, 2 * r + 1, 1);
      gfx.fillRect(x, y - r, 1, 2 * r + 1);
      if (s.t < s.max / 2) {
        gfx.fillStyle(0xffffff, 1);
        gfx.fillRect(x - 1, y - 1, 3, 3);
        this.glow.fillStyle(dim(s.color, HALO), 1);
        this.glow.fillRect(x - 2, y - 2, 5, 5);
      }
    }
    // Rings: ease out to r1, then dissolve through the Bayer matrix (world-anchored, so it never crawls).
    this.rings = this.rings.filter((g) => (g.t += dt) < g.max);
    for (const g of this.rings) {
      const k = g.t / g.max;
      const r = Math.round(g.r0 + (g.r1 - g.r0) * (1 - (1 - k) * (1 - k)));
      const cover = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
      gfx.fillStyle(g.color, 1);
      for (let layer = 0; layer < g.thick; layer++) {
        const pts = circle(r - layer);
        for (let i = 0; i < pts.length; i += 2) {
          const px = Math.round(g.x) + pts[i]!;
          const py = Math.round(g.y) + pts[i + 1]!;
          if (cover >= 1 || dither(px, py, cover)) gfx.fillRect(px, py, 1, 1);
        }
      }
    }
    // Speed lines: shooting outward, the inner end catching up with the outer.
    this.rays = this.rays.filter((r) => (r.t += dt) < r.max);
    for (const r of this.rays) {
      const k = r.t / r.max;
      const outer = r.r0 + (r.r1 - r.r0) * Math.min(1, k * 1.6);
      const inner = r.r0 + (r.r1 - r.r0) * k * k;
      gfx.fillStyle(r.color, 1);
      for (let i = 0; i < r.angles.length; i++) {
        const c = Math.cos(r.angles[i]!);
        const s = Math.sin(r.angles[i]!);
        this.seg(gfx, r.x + c * inner, r.y + s * inner, r.x + c * outer, r.y + s * outer);
      }
    }
    // Slash marks: full and thick, then shorter, thinner and glint-coloured.
    this.gashes = this.gashes.filter((g) => (g.t += dt) < g.max);
    for (const g of this.gashes) {
      const k = g.t / g.max;
      const half = Math.max(2, Math.round((g.len / 2) * (k < 0.5 ? 1 : 1.5 - k)));
      const c = Math.cos(g.a);
      const s = Math.sin(g.a);
      gfx.fillStyle(k < 0.5 ? g.color : 0xfff4c8, 1);
      for (let i = -half; i <= half; i++) {
        const u = Math.abs(i) / half;
        const tk = Math.max(1, (u < 0.34 ? 3 : u < 0.67 ? 2 : 1) - (k < 0.5 ? 0 : 1));
        const o = tk >> 1;
        gfx.fillRect(Math.round(g.x + c * i) - o, Math.round(g.y + s * i) - o, tk, tk);
      }
    }
    // Lightning: a white core on a jagged path, re-rolled every other frame, with a halo at the kinks.
    this.zaps = this.zaps.filter((z) => (z.t += dt) < z.max);
    for (const z of this.zaps) {
      const step = Math.floor(z.t * 30);
      if (step !== z.roll) {
        z.roll = step;
        const dx = z.x1 - z.x0;
        const dy = z.y1 - z.y0;
        const len = Math.hypot(dx, dy) || 1;
        const n = Math.max(2, Math.round(len / 7));
        z.pts = [z.x0, z.y0];
        for (let i = 1; i < n; i++) {
          const k = i / n;
          const off = (Math.random() - 0.5) * Math.min(10, len * 0.3);
          z.pts.push(z.x0 + dx * k - (dy / len) * off, z.y0 + dy * k + (dx / len) * off);
        }
        z.pts.push(z.x1, z.y1);
      }
      gfx.fillStyle(z.t < z.max * 0.5 ? 0xffffff : z.color, 1);
      for (let i = 2; i < z.pts.length; i += 2) this.seg(gfx, z.pts[i - 2]!, z.pts[i - 1]!, z.pts[i]!, z.pts[i + 1]!);
      this.glow.fillStyle(dim(z.color, 0.5), 1);
      for (let i = 0; i < z.pts.length; i += 2) this.glow.fillRect(Math.round(z.pts[i]!) - 1, Math.round(z.pts[i + 1]!) - 1, 3, 3);
    }
    this.flashes = this.flashes.filter((f) => (f.t += dt) < f.max);
  }

  /** Stamps the light flashes into the darkness layer (screen space), like `ActorView.drawLights`. */
  drawLights(rt: Phaser.GameObjects.RenderTexture, cam: Phaser.Cameras.Scene2D.Camera, disc: (r: number) => string): void {
    for (const f of this.flashes) {
      const k = f.t / f.max;
      const r = Math.max(2, Math.round((f.r * (1 - k * k)) / 2) * 2);
      rt.draw(disc(r), Math.round(f.x - cam.scrollX - r), Math.round(f.y - cam.scrollY - r), 1, f.tint);
    }
  }

  clear(): void {
    for (const f of this.flips) {
      f.s.setVisible(false);
      this.idle.push(f.s);
    }
    this.flips = [];
    this.pool.clear();
    this.cards = [];
    this.stars = [];
    this.rings = [];
    this.rays = [];
    this.flashes = [];
    this.gashes = [];
    this.zaps = [];
    this.gfx.clear();
    this.glow.clear();
    this.matter.clear();
  }

  /** A whole-pixel segment (DDA), in the current fill colour. */
  private seg(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const n = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))));
    for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (dx * i) / n), Math.round(y0 + (dy * i) / n), 1, 1);
  }

  private draw(p: Particle): void {
    const g = p.lit ? this.matter : p.add ? this.glow : this.gfx;
    const n = p.ramp.length;
    // One-colour particles blink out over their last quarter; ramps fade by cooling instead.
    if (n === 1 && p.life < p.max * 0.25 && Math.floor(p.life * 30) % 2 === 0) return;
    const age = p.max - p.life;
    const sway = p.wobble ? Math.round(Math.sin((p.phase + age * 0.8) * Math.PI * 2) * p.wobble) : 0;
    const x = Math.round(p.x) + sway;
    const y = Math.round(p.y);
    if (p.shape === 'card') return this.drawCard(p, g, x, y, age);
    const ci = colourIndex(p);
    const c = p.ramp[ci]!;
    switch (p.shape) {
      case 'puff': {
        // A filled pixel disc that grows and thins out through the dither (16-bit smoke).
        const k = age / p.max;
        const r = Math.round(p.r0 + (p.r1 - p.r0) * (1 - (1 - k) * (1 - k)));
        const cover = 1 - k * k;
        g.fillStyle(c, 1);
        for (let dy = -r; dy <= r; dy++) {
          const hw = discHalf(r, dy);
          if (hw < 0) continue;
          if (cover >= 0.999) {
            g.fillRect(x - hw, y + dy, 2 * hw + 1, 1);
            continue;
          }
          for (let dx = -hw; dx <= hw; dx++) if (dither(x + dx, y + dy, cover)) g.fillRect(x + dx, y + dy, 1, 1);
        }
        return;
      }
      case 'shard': {
        // A tumbling sliver: flat, \, |, / by its spin; at rest it lies flat.
        const o = p.rest ? 0 : Math.floor((p.phase + age * p.spin) * 4) & 3;
        const L = Math.max(2, p.w);
        g.fillStyle(c, 1);
        if (o === 0) g.fillRect(x, y, L, p.h);
        else if (o === 2) g.fillRect(x, y - L + 1, p.h, L);
        else for (let i = 0; i < L; i++) g.fillRect(x + i, o === 1 ? y - L + 1 + i : y - i, 1, p.h);
        if (p.glow && !p.lit) {
          this.glow.fillStyle(dim(c, HALO), 1);
          this.glow.fillRect(x - p.glow, y - L + 1 - p.glow, L + 2 * p.glow, L + 2 * p.glow);
        }
        return;
      }
      case 'coin': {
        // A spinning coin: face-on 3×3 with a glint, then narrower, then edge-on (1 px), and round again.
        const o = p.rest ? 0 : Math.floor((p.phase + age * p.spin) * 4) & 3;
        const w = o === 0 ? 3 : o === 2 ? 1 : 2;
        const cx = x + ((3 - w) >> 1);
        g.fillStyle(p.ramp[Math.min(n - 1, o === 2 ? 2 : 1)]!, 1);
        g.fillRect(cx, y, w, 3);
        if (w > 1) {
          g.fillStyle(p.ramp[0]!, 1);
          g.fillRect(cx, y, 1, 1);
        }
        if (p.glow && !p.lit) {
          this.glow.fillStyle(dim(p.ramp[Math.min(n - 1, 1)]!, HALO), 1);
          this.glow.fillRect(x - p.glow, y - p.glow, 3 + 2 * p.glow, 3 + 2 * p.glow);
        }
        return;
      }
      case 'mote': {
        // A twinkling plus: the centre always, the arms (one step cooler) on the twinkle.
        g.fillStyle(c, 1);
        g.fillRect(x, y, 1, 1);
        if (Math.floor(age * 10 + p.phase * 3) % 3 !== 0) {
          g.fillStyle(p.ramp[Math.min(n - 1, ci + 1)]!, 1);
          g.fillRect(x - 1, y, 1, 1);
          g.fillRect(x + 1, y, 1, 1);
          g.fillRect(x, y - 1, 1, 1);
          g.fillRect(x, y + 1, 1, 1);
        }
        if (p.glow && !p.lit) {
          this.glow.fillStyle(dim(c, HALO), 1);
          this.glow.fillRect(x - 1 - p.glow, y - 1 - p.glow, 3 + 2 * p.glow, 3 + 2 * p.glow);
        }
        return;
      }
      default: {
        let w = p.w;
        let h = p.h;
        if (p.shrink) {
          const k = p.life / p.max;
          w = Math.max(1, Math.round(p.w * k));
          h = Math.max(1, Math.round(p.h * k));
        }
        if (p.streak > 0 && !p.rest) {
          // The tail: back along the velocity, the far half one step cooler.
          let tx = -p.vx * p.streak;
          let ty = -p.vy * p.streak;
          const len = Math.hypot(tx, ty);
          if (len > MAX_STREAK) {
            tx *= MAX_STREAK / len;
            ty *= MAX_STREAK / len;
          }
          const m = Math.max(1, Math.round(Math.max(Math.abs(tx), Math.abs(ty))));
          const tail = p.ramp[Math.min(n - 1, ci + 1)]!;
          for (let i = m; i >= 1; i--) {
            g.fillStyle(i > m / 2 ? tail : c, 1);
            g.fillRect(Math.round(x + (tx * i) / m), Math.round(y + (ty * i) / m), w, h);
          }
        }
        g.fillStyle(c, 1);
        g.fillRect(x, y, w, h);
        if (p.glow && !p.lit) {
          this.glow.fillStyle(dim(c, HALO), 1);
          this.glow.fillRect(x - p.glow, y - p.glow, w + 2 * p.glow, h + 2 * p.glow);
        }
      }
    }
  }

  /** Card confetti: a tiny card (face, pip, back = ramp 0, 1, 2) turning over as it flutters; edge-on it is 1 px. */
  private drawCard(p: Particle, g: Phaser.GameObjects.Graphics, x: number, y: number, age: number): void {
    const o = p.rest ? 0 : Math.floor((p.phase + age * p.spin) * 4) & 3;
    const face = p.ramp[0]!;
    const pip = p.ramp[1] ?? 0x0d0a10;
    const back = p.ramp[2] ?? face;
    if (p.life < p.max * 0.2 && Math.floor(p.life * 24) % 2 === 0) return;
    if (o === 1 || o === 3) {
      g.fillStyle(o === 1 ? face : back, 1);
      g.fillRect(x + (p.w >> 1), y, 1, p.h);
      return;
    }
    g.fillStyle(o === 0 ? face : back, 1);
    g.fillRect(x, y, p.w, p.h);
    if (o === 0) {
      g.fillStyle(pip, 1);
      g.fillRect(x + (p.w >> 1), y + 1, 1, p.h - 2);
    }
  }
}

/** An effect: world px position (x, y), optional direction ±1 (some ids pass an amount instead). */
export type VfxFn = (fx: Fx, x: number, y: number, dir: number) => void;

const registry = new Map<string, VfxFn>();

export function registerVfx(id: string, fn: VfxFn): void {
  registry.set(id, fn);
}

/** Plays a sim `vfx` event (x, y in tiles). Unknown ids fall back by family, then do nothing. */
export function playVfx(fx: Fx, id: string, xTiles: number, yTiles: number, dir = 1): void {
  for (let key = id; key; key = key.includes('.') ? key.slice(0, key.lastIndexOf('.')) : '') {
    const fn = registry.get(key);
    if (fn) {
      fn(fx, xTiles * TS, yTiles * TS, dir);
      return;
    }
  }
}

// ---- Colour ramps, hot → cold, from UNIVERSAL, NIL and the slash (BIBLE §2.1, §12.6). Exported for every view.
export const RAMP = {
  /** White-hot sparks cooling through glint, ember-light, gold and ember to the scarf's dark red. */
  heat: [0xffffff, 0xfff4c8, 0xffe0a8, 0xffd88a, 0xff8a3a, 0xb9524f, 0x5a1e27],
  /** The Edge's steel: white, the slash's pale body, steel, cloak. */
  steel: [0xffffff, 0xfff4c8, 0xdfe6f8, 0x8f8aa8, 0x3e3a48],
  gilt: [0xfff4c8, 0xf0d38a, 0xc9a352, 0x8a6a2a],
  gold: [0xffd88a, 0xe0a040, 0x8a6a2a],
  ink: [0x3e3a48, 0x2b2834, 0x1b1922],
  bone: [0xece6dc, 0xb9b1a8, 0x3e3a48],
  hurt: [0xffffff, 0xff5468, 0xb9524f, 0x5a1e27],
  cyan: [0xffffff, 0xa8fff0, 0x5fe3d2, 0x1f8a7f, 0x0f3b3f],
  ember: [0xffe0a8, 0xff8a3a, 0xb9524f, 0x5a1e27],
  /** A coin: glint, gold, its edge. */
  coin: [0xfff4c8, 0xe0a040, 0x8a6a2a],
  /** Card confetti: face, pip, back. */
  cardRed: [0xece6dc, 0x8e3039, 0x5a1e27],
  cardInk: [0xece6dc, 0x0d0a10, 0x8a6a2a],
} as const;
export const CARD_RAMPS: readonly (readonly number[])[] = [RAMP.cardRed, RAMP.cardInk];

// ---- Presets (exported: other views and streams compose their effects from these).

/** White-hot streaks flung along `angle`, plus embers that skip off the floor and cool on it. */
export function sparks(fx: Fx, x: number, y: number, angle: number, n: number, power = 1, ramp: readonly number[] = RAMP.steel): void {
  fx.burst(x, y, { n, ramp, speed: [150 * power, 320 * power], angle, spread: 1.1, life: [0.12, 0.28], drag: 6, streak: 0.024, glow: 1 });
  fx.burst(x, y, { n: Math.ceil(n * 0.6), ramp: RAMP.heat, cool: 0.35, speed: [60 * power, 170 * power], angle, spread: 1.9, life: [0.35, 0.8], g: 520, drag: 1, bounce: 0.45, glow: 1, flicker: 9 });
}

/** A ground puff (16-bit smoke): one dithered disc drifting at (vx, vy). */
export function puff(fx: Fx, x: number, y: number, vx: number, vy: number, r0: number, r1: number, life: number, ramp: readonly number[] = fx.ground): void {
  fx.burst(x, y, { n: 1, ramp, speed: [0, 0], vx, vy, life: [life, life * 1.15], shape: 'puff', radius: [r0, r1], drag: 4, lit: true });
}

/** Debris chips that tumble, bounce and settle (urns, walls, masks); `lit` false makes them glow (crystal). */
export function chips(fx: Fx, x: number, y: number, n: number, ramp: readonly number[], power = 1, angle = -Math.PI / 2, spread = Math.PI * 1.3, lit = true): void {
  fx.burst(x, y, { n, ramp, speed: [50 * power, 150 * power], angle, spread, life: [0.7, 1.4], g: 560, drag: 0.6, bounce: 0.38, shape: 'shard', spin: 2.5, sizes: [[2, 1], [3, 1], [2, 2]], jitter: 3, lit, ...(lit ? {} : { glow: 1 }) });
}

/** Tiny cards that burst up, then flutter down turning over (the deck's own confetti). */
export function confetti(fx: Fx, x: number, y: number, n: number, power = 1, angle = -Math.PI / 2, spread = Math.PI * 1.2): void {
  fx.burst(x, y, { n, ramps: CARD_RAMPS, speed: [70 * power, 210 * power], angle, spread, life: [1.6, 2.8], g: 300, drag: 3.4, wobble: 3, spin: 2.2, shape: 'card', jitter: 4, bounce: 0.12 });
}

/** Rising motes that twinkle and glow (souls, magic, the fountain). */
export function motes(fx: Fx, x: number, y: number, n: number, ramp: readonly number[], rise = 30, jitter = 8): void {
  fx.burst(x, y, { n, ramp, speed: [6, 26], angle: -Math.PI / 2, spread: Math.PI * 0.9, life: [0.6, 1.3], g: -rise, drag: 1.2, shape: 'mote', glow: 1, flicker: 6, jitter, wobble: 1 });
}

/** Coins that pop up spinning, bounce, then fly into Nil, each with a twinkle and a tick (`Fx.arrive`). */
export function coins(fx: Fx, x: number, y: number, n: number, power = 1): void {
  for (let i = 0; i < n; i++) {
    fx.burst(x, y, {
      n: 1, ramp: RAMP.coin, speed: [60 * power, 135 * power], angle: -Math.PI / 2, spread: 1.4, life: [2.2, 2.6], g: 540, drag: 0.3,
      bounce: 0.5, shape: 'coin', spin: 2.5 + Math.random() * 2, glow: 1, home: 0.5 + Math.random() * 0.4 + i * 0.03, jitter: 2,
    });
  }
}

// ---- Nil (DESIGN_BIBLE §2.1): jump and land dust, the dash, the card-flash, the drop-in, hurt, the shatter, Defiance.
const NIL_PAL = { ink: 0x0d0a10, cloak: 0x3e3a48, steel: 0x8f8aa8, gilt: 0xc9a352, giltHi: 0xf0d38a, mask: 0xece6dc, scarf: 0x8e3039, ember: 0xff8a3a };

registerVfx('nil.dust', (fx, x, y, dir) => {
  puff(fx, x - dir * 3, y - 2, -dir * 26, -6, 1, 4, 0.3);
  puff(fx, x + dir * 2, y - 2, dir * 14, -4, 1, 3, 0.24);
  fx.burst(x - dir * 2, y - 1, { n: 6, ramp: fx.ground, speed: [24, 64], angle: -Math.PI / 2 - dir * 0.5, spread: Math.PI * 0.9, life: [0.3, 0.6], g: 380, drag: 1.5, bounce: 0.3, jitter: 3, lit: true });
});
/** A landing by impact speed (`dir` carries tiles/s; `juice.ts` reads it from Nil's fall): a hop puffs, a drop thuds. */
registerVfx('nil.land', (fx, x, y, v) => {
  const k = Math.min(1, Math.max(0, (v - 12) / 14));
  for (const s of [-1, 1]) puff(fx, x + s * 3, y - 3, s * (30 + 70 * k), -4, 2, 4 + Math.round(4 * k), 0.32 + 0.2 * k);
  fx.burst(x, y - 1, { n: 6 + Math.round(12 * k), ramp: fx.ground, speed: [30, 70 + 110 * k], angle: -Math.PI / 2, spread: Math.PI * 0.95, life: [0.35, 0.7], g: 420, drag: 0.8, bounce: 0.35, sizes: [[1, 1], [2, 1]], lit: true });
  if (k < 0.45) return;
  // A hard landing: shock streaks racing along the floor, a camera thud, a rumble.
  for (const s of [-1, 1]) fx.burst(x + s * 4, y - 1, { n: 2, ramp: fx.ground, speed: [140, 220], angle: s > 0 ? 0 : Math.PI, spread: 0.05, life: [0.1, 0.16], drag: 6, streak: 0.05, lit: true });
  fx.juice.kick(0, 1 + Math.round(2 * k));
  fx.juice.rumble(0.5 * k, 0.3 * k, 70 + 90 * k);
});
registerVfx('nil.dash', (fx, x, y, dir) => {
  const back = dir > 0 ? Math.PI : 0;
  puff(fx, x - dir * 4, y - 9, -dir * 30, -4, 2, 6, 0.32, RAMP.ink);
  // Ink wisps and pale speed lines streaming behind him.
  fx.burst(x - dir * 6, y - 12, { n: 8, ramp: RAMP.ink, speed: [60, 150], angle: back, spread: 0.6, life: [0.14, 0.28], drag: 5, streak: 0.03, jitter: 6, lit: true });
  fx.burst(x - dir * 4, y - 14, { n: 5, ramp: [NIL_PAL.mask, NIL_PAL.steel, NIL_PAL.cloak], speed: [220, 300], angle: back, spread: 0.06, life: [0.07, 0.13], drag: 4, streak: 0.045, jitter: 9 });
  fx.juice.kick(-dir, 0);
  fx.juice.rumble(0.12, 0.32, 55);
});
registerVfx('nil.cardflash', (fx, x, y) => {
  fx.card(x, y + 2);
  fx.ring(x, y + 3, 2, 10, NIL_PAL.giltHi, 0.18);
  fx.burst(x, y, { n: 10, ramp: RAMP.gilt, speed: [30, 80], angle: Math.PI / 2, spread: Math.PI, life: [0.22, 0.5], g: 90, drag: 3, glow: 1, flicker: 12 });
  fx.juice.rumble(0.06, 0.28, 45);
});
/** The drop-in: tiny cards whirl in and gilt motes gather where Nil forms. */
registerVfx('nil.carddust', (fx, x, y) => {
  confetti(fx, x, y - 16, 10, 0.6);
  motes(fx, x, y - 14, 12, RAMP.gilt, 18, 12);
  fx.burst(x, y - 14, { n: 20, colors: [NIL_PAL.gilt, NIL_PAL.giltHi, NIL_PAL.mask], speed: [4, 16], life: [0.2, 0.5], g: 20, jitter: 12 });
});
/** The hazard respawn: motes appear around him and fly home into him. */
registerVfx('nil.respawn', (fx, x, y) => {
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    fx.burst(x + Math.cos(a) * 26, y - 12 + Math.sin(a) * 26, { n: 1, ramp: RAMP.gilt, speed: [10, 30], angle: a + Math.PI / 2, spread: 0.4, life: [0.5, 0.7], home: 0.06, shape: 'mote', glow: 1 });
  }
  fx.ring(x, y - 12, 28, 6, NIL_PAL.giltHi, 0.3);
});
registerVfx('nil.hurt', (fx, x, y) => {
  fx.star(x, y - 12, 6, 0xffffff, 0.1);
  fx.burst(x, y - 12, { n: 14, ramp: RAMP.hurt, speed: [90, 220], life: [0.15, 0.4], drag: 4, streak: 0.02, g: 260, bounce: 0.3, glow: 1 });
  chips(fx, x, y - 16, 5, RAMP.bone, 0.9);
  fx.light(x, y - 12, 44, 0xff9a9a, 0.18);
  fx.juice.flash(0xff5468, 0.18, 2);
  fx.juice.split(2, 0.22);
  fx.juice.kick(Math.random() < 0.5 ? -3 : 3, -2);
  fx.juice.rumble(0.8, 0.55, 210);
});
/** The death: the mask shatters into bone shards, the cloak tears, cards burst; a two-tone impact frame, the colour drains. */
registerVfx('nil.shatter', (fx, x, y) => {
  chips(fx, x, y - 14, 22, RAMP.bone, 1.3);
  fx.burst(x, y - 12, {
    n: 30, colors: [NIL_PAL.cloak, NIL_PAL.cloak, NIL_PAL.scarf, NIL_PAL.ink], speed: [40, 140], angle: -Math.PI / 2,
    spread: Math.PI * 1.6, life: [0.6, 1.2], g: 160, drag: 2.2, wobble: 2, sizes: [[2, 1], [1, 2], [2, 2]], jitter: 6, lit: true,
  });
  confetti(fx, x, y - 14, 16, 1.1);
  fx.burst(x, y - 14, { n: 6, ramp: RAMP.ember, speed: [10, 30], life: [0.9, 1.4], g: -14, glow: 1, flicker: 8, jitter: 3, shape: 'mote' });
  fx.shock(x, y - 12, 90, NIL_PAL.mask, 0.5);
  fx.lines(x, y - 12, 14, 10, 70, NIL_PAL.mask, 0.24);
  fx.light(x, y - 12, 90, 0xffffff, 0.4);
  fx.juice.impact(2);
  fx.juice.desat(0.85, 1.6);
  fx.juice.kick(0, 3);
  fx.juice.rumble(1, 0.8, 520);
});
/** Sliding down a wall (`dir` = the wall's side): grit rasps off it and the hand feels a soft purr. */
registerVfx('nil.wallslide', (fx, x, y, dir) => {
  fx.burst(x, y, { n: 1, ramp: fx.ground, speed: [10, 40], angle: -Math.PI / 2 - dir * 0.9, spread: 0.7, life: [0.25, 0.45], g: 160, drag: 1, lit: true });
  if (Math.random() < 0.25) puff(fx, x - dir, y + 4, -dir * 6, -10, 1, 3, 0.3);
  fx.juice.rumble(0, 0.1, 110);
});
/** The last heart: a dark-red vignette swells at the edges, and the hand feels lub-dub. */
registerVfx('nil.heartbeat', (fx) => {
  fx.juice.pulse(0x3a0a14, 0.55, 0.5);
  fx.juice.rumble(0.45, 0.1, 70);
  fx.juice.rumble(0.3, 0.05, 60, 170);
});
registerVfx('nil.defy', (fx, x, y) => {
  fx.shock(x, y - 12, 70, NIL_PAL.giltHi, 0.45, 320);
  fx.lines(x, y - 12, 12, 12, 56, NIL_PAL.giltHi, 0.22);
  fx.burst(x, y - 12, { n: 30, ramp: RAMP.gilt, speed: [80, 140], life: [0.3, 0.55], drag: 2.5, streak: 0.02, glow: 1 });
  motes(fx, x, y - 12, 12, RAMP.gilt, 40, 14);
  fx.light(x, y - 12, 80, 0xfff4c8, 0.45);
  fx.juice.flash(0xf0d38a, 0.3, 2);
  fx.juice.rumble(0.6, 0.85, 320);
});

// ---- Combat (P2-T06, DESIGN_BIBLE §3.3, §1.2 rule 6): hit sparks along the swing, the clang, the crit.
const HIT_PAL = { white: 0xffffff, glint: 0xfff4c8, gilt: 0xf0d38a, steel: 0xb8c4e8, ember: 0xff8a3a };

/** A landed hit: the impact flash (`core-edge-hit`, from the Ansimuz Hit pack, 2026-12-05), an impact star, white-hot streaks along the swing, embers that skip, a flash of light, a kick. */
const spark = (fx: Fx, x: number, y: number, angle: number): void => {
  fx.flipbook('core-edge-hit', 'hit', 4, x, y, 30, Math.cos(angle) < -0.5);
  fx.gash(x, y, angle + Math.PI / 2 + (Math.random() - 0.5) * 0.9, 24);
  fx.star(x, y, 6, HIT_PAL.gilt, 0.1);
  sparks(fx, x, y, angle, 12);
  fx.burst(x, y, { n: 4, colors: [HIT_PAL.gilt], speed: [30, 70], angle: angle + Math.PI, spread: 1.6, life: [0.08, 0.14], drag: 5 });
  fx.light(x, y, 30, 0xfff4c8, 0.14);
  // The camera kicks against the blow, so the struck thing seems to fly with it.
  fx.juice.kick(-Math.round(Math.cos(angle) * 2), -Math.round(Math.sin(angle) * 2));
  fx.juice.rumble(0.18, 0.42, 50);
};
registerVfx('hit.spark', (fx, x, y, dir) => spark(fx, x, y, dir > 0 ? 0 : Math.PI));
registerVfx('hit.spark.up', (fx, x, y) => spark(fx, x, y, -Math.PI / 2));
registerVfx('hit.spark.down', (fx, x, y) => spark(fx, x, y, Math.PI / 2));
registerVfx('hit.clang', (fx, x, y, dir) => {
  const back = dir > 0 ? Math.PI : 0;
  fx.star(x, y, 4, HIT_PAL.white, 0.07);
  fx.burst(x, y, { n: 14, ramp: RAMP.heat, cool: 0.2, speed: [90, 200], angle: back, spread: 2, life: [0.25, 0.6], g: 620, drag: 1.5, bounce: 0.5, streak: 0.018, glow: 1 });
  fx.light(x, y, 24, 0xffb070, 0.1);
  fx.juice.kick(dir > 0 ? -2 : 2, 0);
  fx.juice.rumble(0.05, 0.7, 40);
});
registerVfx('hit.crit', (fx, x, y) => {
  fx.star(x, y, 8, HIT_PAL.gilt, 0.14);
  fx.lines(x, y, 10, 6, 30, HIT_PAL.glint, 0.16);
  fx.burst(x, y, { n: 18, ramp: RAMP.gilt, speed: [70, 170], life: [0.18, 0.36], drag: 4, streak: 0.02, glow: 1, sizes: [[2, 2], [1, 1]] });
  fx.juice.flash(0xfff4c8, 0.16, 1);
  fx.juice.rumble(0.45, 0.6, 90);
});

// ---- Seals (DESIGN_BIBLE §5.4): crystal shards, chips and motes; the last seal is the level's big moment.
const SEAL_PAL = { cyan: 0xa8fff0, bone: 0xb7a888, glint: 0xfff4c8, giltHi: 0xf0d38a };

const sealBurst = (fx: Fx, x: number, y: number, power: number): void => {
  fx.star(x, y, 5 + Math.round(power * 2), SEAL_PAL.cyan, 0.12);
  chips(fx, x, y, Math.round(14 * power), RAMP.cyan, power, -Math.PI / 2, Math.PI * 1.3, false);
  chips(fx, x, y, Math.round(5 * power), [SEAL_PAL.bone, 0x6e6478], power * 0.8);
  motes(fx, x, y, Math.round(6 * power), RAMP.cyan, 34);
  fx.light(x, y, 40 * power, 0xc8fff6, 0.3 * power);
};
registerVfx('seal.break', (fx, x, y) => {
  sealBurst(fx, x, y, 1);
  fx.ring(x, y, 3, 18, SEAL_PAL.cyan, 0.25);
  fx.juice.kick(0, -1);
  fx.juice.rumble(0.35, 0.5, 120);
});
/** The last seal: a two-tone impact frame then a flash, twin shockwaves, speed lines, card confetti, a long rumble. */
registerVfx('seal.break.last', (fx, x, y) => {
  sealBurst(fx, x, y, 1.6);
  fx.star(x, y, 9, SEAL_PAL.giltHi, 0.22);
  fx.shock(x, y, 96, SEAL_PAL.giltHi, 0.6, 300);
  fx.ring(x, y, 2, 60, SEAL_PAL.cyan, 0.42, 2);
  fx.lines(x, y, 16, 10, 84, SEAL_PAL.glint, 0.3);
  confetti(fx, x, y, 30, 1.1);
  motes(fx, x, y, 18, RAMP.gilt, 40, 18);
  fx.light(x, y, 130, 0xfff4c8, 0.7);
  fx.juice.impact(2);
  fx.juice.flash(0xfff4c8, 0.3, 3);
  fx.juice.kick(0, 3);
  fx.juice.rumble(0.95, 0.9, 560);
});

// ---- Moments with no effect until P3-PX-T05: the shop, the fountain (BIBLE §10: gold motes), the chest, glowblooms.
registerVfx('shop.buy', (fx, x, y) => {
  fx.card(x, y - 10);
  fx.ring(x, y - 10, 3, 22, SEAL_PAL.giltHi, 0.3);
  fx.burst(x, y - 10, { n: 16, ramp: RAMP.gilt, speed: [40, 110], life: [0.25, 0.5], drag: 3, streak: 0.02, glow: 1 });
  motes(fx, x, y - 10, 8, RAMP.gilt, 30, 10);
  fx.light(x, y - 10, 50, 0xfff4c8, 0.35);
  fx.juice.rumble(0.15, 0.45, 90);
});
registerVfx('fountain.gulp', (fx, x, y) => {
  fx.burst(x, y - 8, { n: 16, ramp: RAMP.cyan, cool: 0.3, speed: [40, 110], angle: -Math.PI / 2, spread: 1.4, life: [0.4, 0.8], g: 420, drag: 0.6, bounce: 0.3, glow: 1, sizes: [[1, 1], [1, 2]] });
  motes(fx, x, y - 14, 16, RAMP.gilt, 26, 12);
  fx.ring(x, y - 14, 3, 30, SEAL_PAL.giltHi, 0.45);
  fx.light(x, y - 12, 80, 0xffe0a8, 0.5);
  fx.juice.rumble(0.3, 0.25, 180);
  fx.juice.rumble(0.15, 0.2, 140, 220);
});
registerVfx('chest.open', (fx, x, y) => {
  fx.star(x, y - 8, 8, 0xfff4c8, 0.16);
  fx.lines(x, y - 8, 12, 8, 54, 0xfff4c8, 0.3, -Math.PI / 2, Math.PI * 0.9);
  coins(fx, x, y - 8, 12, 1.2);
  fx.burst(x, y - 8, { n: 20, ramp: RAMP.gilt, speed: [60, 160], angle: -Math.PI / 2, spread: 1.4, life: [0.3, 0.6], drag: 2.5, streak: 0.02, glow: 1 });
  fx.light(x, y - 8, 96, 0xffe0a8, 0.6);
  fx.juice.kick(0, -2);
  fx.juice.rumble(0.5, 0.6, 240);
});
registerVfx('glowbloom.lit', (fx, x, y) => {
  fx.ring(x, y, 2, 30, 0xa8fff0, 0.45);
  fx.ring(x, y, 2, 16, 0xffffff, 0.25);
  motes(fx, x, y, 14, RAMP.cyan, 20, 8);
  fx.light(x, y, 90, 0xc8fff6, 0.6);
  fx.juice.rumble(0.1, 0.35, 100);
});

// ---- Cues that also get an effect (P3-PX-T05). The scene plays these where the cue happened (or on Nil).
const CUE_FX: readonly (readonly [RegExp, string])[] = [
  [/^boss\.[^.]+\.roar$/, 'cue.roar'],
  [/^boss\.[^.]+\.defeat$/, 'cue.defeat'],
  [/^boss\.[^.]+\.[^.]+\.tell$/, 'cue.tell'],
  [/^level\.gate$/, 'cue.gate'],
  [/^level\.flip$/, 'cue.flip'],
  [/^player\.step$/, 'cue.step'],
  [/^player\.pogo$/, 'cue.pogo'],
];

/** The effect a sim `cue` also plays, if any. */
export function cueVfx(id: string): string | null {
  // P3-AN-T06: an enemy's cue plays `cue.<cue id>` when an effect is registered under exactly that id.
  if (id.startsWith('enemy.') && registry.has(`cue.${id}`)) return `cue.${id}`;
  for (const [re, fx] of CUE_FX) if (re.test(id)) return fx;
  return null;
}

/** A pogo off a foe or spikes (P3-AN-T04): a steel ring under the feet, sparks sprayed down and out, a glint, embers, the camera bounces. */
registerVfx('cue.pogo', (fx, x, y) => {
  fx.ring(x, y + 5, 2, 15, 0xdfe6f8, 0.16);
  fx.star(x, y + 5, 4, 0xfff4c8, 0.07);
  for (const s of [-1, 1]) fx.burst(x + s * 3, y + 5, { n: 4, ramp: RAMP.steel, speed: [120, 220], angle: Math.PI / 2 + s * 0.95, spread: 0.45, life: [0.1, 0.2], drag: 6, streak: 0.022, glow: 1, bounce: 0.3 });
  fx.burst(x, y + 3, { n: 4, ramp: RAMP.heat, cool: 0.3, speed: [40, 110], angle: -Math.PI / 2, spread: 2.2, life: [0.3, 0.6], g: 480, drag: 1.2, glow: 1, flicker: 9 });
  fx.light(x, y + 4, 28, 0xdfe6f8, 0.1);
  fx.juice.kick(0, -1);
  fx.juice.rumble(0.1, 0.35, 45);
});
/** A boss's phase roar: shockwaves, speed lines, dust shaken from the ceiling, a split, a tremor in four pulses. */
registerVfx('cue.roar', (fx, x, y) => {
  fx.shock(x, y - 8, 110, 0xfff4c8, 0.55, 260);
  fx.ring(x, y - 8, 6, 84, 0xb9524f, 0.6, 2);
  fx.lines(x, y - 8, 16, 18, 120, 0xfff4c8, 0.4);
  fx.burst(x, y - 120, { n: 26, ramp: fx.ground, speed: [0, 12], g: 300, life: [0.9, 1.5], jitter: 90, lit: true, sizes: [[1, 1], [2, 1]] });
  fx.juice.split(3, 0.5);
  fx.juice.kick(0, 3);
  for (const [d, s, w, ms] of [[0, 0.8, 0.45, 130], [140, 0.62, 0.35, 130], [280, 0.45, 0.25, 140], [430, 0.3, 0.15, 170]] as const) fx.juice.rumble(s, w, ms, d);
});
/** The killing blow on a boss: the slow-motion beat opens with an impact frame and a white flash. */
registerVfx('cue.defeat', (fx, x, y) => {
  fx.star(x, y - 8, 12, 0xffffff, 0.2);
  fx.lines(x, y - 8, 20, 14, 130, 0xffffff, 0.35);
  fx.shock(x, y - 8, 70, 0xffffff, 0.35, 200);
  fx.light(x, y - 8, 120, 0xffffff, 0.5);
  fx.juice.impact(2);
  fx.juice.flash(0xffffff, 0.25, 2);
  fx.juice.kick(0, 3);
  fx.juice.rumble(1, 0.7, 280);
});
/** A boss's tell: a faint tick in the hand alongside the glint (a telegraph you can feel). */
registerVfx('cue.tell', (fx) => fx.juice.rumble(0, 0.2, 36));
registerVfx('cue.gate', (fx) => {
  fx.juice.kick(0, 2);
  fx.juice.rumble(0.55, 0.3, 150);
});
registerVfx('cue.flip', (fx) => {
  fx.juice.split(3, 0.4);
  fx.juice.rumble(0.4, 0.6, 260);
});
/** A footfall while running: a small puff kicked back and, now and then, a grain of grit. */
registerVfx('cue.step', (fx, x, y, dir) => {
  puff(fx, x - dir * 4, y - 1, -dir * 14, -3, 1, 2, 0.22);
  if (Math.random() < 0.5) fx.burst(x - dir * 3, y - 1, { n: 1, ramp: fx.ground, speed: [20, 50], angle: -Math.PI / 2 - dir * 0.7, spread: 0.6, life: [0.25, 0.4], g: 420, bounce: 0.3, lit: true });
});
