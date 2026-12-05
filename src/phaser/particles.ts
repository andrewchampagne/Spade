/**
 * The particle core (P3-PX-T02, the PARTICLES stream): pooled pixel particles stepped in real (visual) time, so they
 * keep moving through hit-stop. No Phaser here (it runs in the unit tests); `vfx.ts` draws it. Positions are px (a
 * particle's top-left), velocities px/s. A particle can cool through a colour ramp, streak, glow, flicker, sway,
 * tumble, bounce off the terrain and slide to rest, or fly home to a target (coins to Nil). Presentation only.
 */

const TILE = 16;

export type Shape = 'bit' | 'shard' | 'card' | 'puff' | 'mote' | 'coin';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Gravity px/s² (negative rises) and drag per second. */
  g: number;
  drag: number;
  life: number;
  max: number;
  w: number;
  h: number;
  /** Colours over life, first to last (one colour stays put). */
  ramp: readonly number[];
  /** Where on its ramp it starts (0–1): sparks born a little cooler. */
  c0: number;
  shape: Shape;
  /** Shrinks toward 1 px over its life. */
  shrink: boolean;
  /** Motion streak: the tail trails this many seconds of velocity (0 = none). */
  streak: number;
  /** Restitution off the terrain; < 0 passes through it. */
  bounce: number;
  /** Lying on the ground. */
  rest: boolean;
  /** Additive halo radius px (0 = none). */
  glow: number;
  /** Colour flicker Hz (0 = none). */
  flicker: number;
  /** Sideways sway px (drawn, not simulated: petals, card confetti). */
  wobble: number;
  /** Tumble turns per second (shards, cards). */
  spin: number;
  /** A random 0–1 phase (sway, tumble, twinkle). */
  phase: number;
  /** Seconds of age before it flies to the target; < 0 never. */
  home: number;
  /** Puff radii px, start and end. */
  r0: number;
  r1: number;
  /** Drawn on the additive layer. */
  add: boolean;
  /** Matter, not light: drawn under the darkness layer, so only lights show it (dust, smoke, debris). */
  lit: boolean;
}

/** Is pixel (x, y) solid for a particle whose foot was at height `fromY`? (One-ways stop only what falls onto them.) */
export type Solid = (x: number, y: number, fromY: number) => boolean;

/** Slower than this onto a floor (px/s) and a particle settles. */
export const REST_SPEED = 42;
/** Horizontal speed kept per floor bounce, and the slide's slowdown per second at rest. */
const FRICTION = 0.6;
const SLIDE = 9;
const HOME_ACCEL = 1500;
/** A homing particle arrives this close (px). */
export const HOME_REACH = 6;
/** Sub-steps keep fast particles from tunnelling through a tile (≤ 6 px per sub-step). */
const MAX_STEP = 6;

function blank(): Particle {
  return {
    x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, w: 1, h: 1, ramp: [0xffffff], c0: 0, shape: 'bit', shrink: false,
    streak: 0, bounce: -1, rest: false, glow: 0, flicker: 0, wobble: 0, spin: 0, phase: 0, home: -1, r0: 2, r1: 6, add: false, lit: false,
  };
}

/** The particle's ramp index now: its age moves it down the ramp; a flicker nudges it one step cooler and back. */
export function colourIndex(p: Particle): number {
  const n = p.ramp.length;
  if (n <= 1) return 0;
  const k = p.c0 + (1 - p.c0) * (1 - p.life / p.max);
  let i = Math.min(n - 1, Math.floor(k * n));
  if (p.flicker > 0 && Math.floor((p.max - p.life) * p.flicker * 2 + p.phase * 8) % 2 === 1) i = Math.min(n - 1, i + 1);
  return i;
}

/** The step's outcome: alive, expired, or arrived at the homing target. */
export const ALIVE = 0;
export const EXPIRED = 1;
export const ARRIVED = 2;

/** Advances one particle by dt seconds. */
export function stepParticle(p: Particle, dt: number, solid: Solid | null, target: { readonly x: number; readonly y: number } | null): 0 | 1 | 2 {
  p.life -= dt;
  const age = p.max - p.life;
  if (p.home >= 0 && age >= p.home && target) {
    // Homing: accelerate at the target, damped so it curls in rather than orbits; it lives until it arrives.
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < HOME_REACH) return ARRIVED;
    const k = Math.max(0, 1 - 5 * dt);
    p.vx = p.vx * k + (dx / d) * HOME_ACCEL * dt;
    p.vy = p.vy * k + (dy / d) * HOME_ACCEL * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rest = false;
    p.life = Math.max(p.life, 0.05);
    return ALIVE;
  }
  if (p.life <= 0) return EXPIRED;
  const foot = p.h - 1;
  if (p.rest) {
    // Sliding to a stop; walking off a ledge (or a crumble vanishing) drops it again.
    p.vx *= Math.max(0, 1 - SLIDE * dt);
    const nx = p.x + p.vx * dt;
    if (solid && solid(nx, p.y + foot, p.y + foot)) p.vx = 0;
    else p.x = nx;
    if (!solid || !solid(p.x, p.y + p.h, p.y + foot)) p.rest = false;
    return ALIVE;
  }
  p.vy += p.g * dt;
  if (p.drag) {
    const k = Math.max(0, 1 - p.drag * dt);
    p.vx *= k;
    p.vy *= k;
  }
  if (!solid || p.bounce < 0) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return ALIVE;
  }
  const n = Math.max(1, Math.ceil((Math.max(Math.abs(p.vx), Math.abs(p.vy)) * dt) / MAX_STEP));
  const h = dt / n;
  for (let i = 0; i < n && !p.rest; i++) {
    const nx = p.x + p.vx * h;
    if (solid(nx, p.y + foot, p.y + foot)) p.vx = -p.vx * p.bounce;
    else p.x = nx;
    const ny = p.y + p.vy * h;
    if (!solid(p.x, ny + foot, p.y + foot)) {
      p.y = ny;
      continue;
    }
    if (p.vy > 0) {
      // A floor: sit exactly on the tile's top row, then bounce or settle.
      p.y = Math.floor((ny + foot) / TILE) * TILE - p.h;
      if (p.vy < REST_SPEED) {
        p.vy = 0;
        p.rest = true;
      } else {
        p.vy = -p.vy * p.bounce;
        p.vx *= FRICTION;
      }
    } else p.vy = -p.vy * p.bounce * 0.5;
  }
  return ALIVE;
}

/** A fixed-cap pool: spawning past the cap returns null (the newest effect thins out, never the frame rate). */
export class ParticlePool {
  readonly live: Particle[] = [];
  private readonly free: Particle[] = [];

  constructor(readonly cap = 1500) {}

  /** A reset particle, already live, or null at the cap. */
  spawn(): Particle | null {
    if (this.live.length >= this.cap) return null;
    const p = this.free.pop() ?? blank();
    p.rest = false;
    p.home = -1;
    p.c0 = 0;
    this.live.push(p);
    return p;
  }

  /** Steps every particle; dead ones go back to the free list (swap-remove, no allocation). */
  step(dt: number, solid: Solid | null, target: { readonly x: number; readonly y: number } | null, arrived?: (p: Particle) => void): void {
    const live = this.live;
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i]!;
      const r = stepParticle(p, dt, solid, target);
      if (r === ALIVE) continue;
      if (r === ARRIVED) arrived?.(p);
      live[i] = live[live.length - 1]!;
      live.pop();
      this.free.push(p);
    }
  }

  /** A radial gust: every airborne particle within r px of (x, y) gains up to `strength` px/s outward (shockwaves). */
  push(x: number, y: number, r: number, strength: number): void {
    for (const p of this.live) {
      if (p.home >= 0) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d >= r || d < 0.01) continue;
      const k = strength * (1 - d / r);
      p.vx += (dx / d) * k;
      p.vy += (dy / d) * k;
      p.rest = false;
    }
  }

  clear(): void {
    while (this.live.length) this.free.push(this.live.pop()!);
  }
}

// ---- Pixel geometry (whole pixels only; cached, so drawing allocates nothing per frame).

const circles = new Map<number, Int16Array>();

/** Offsets (dx, dy pairs) of a 1-px circle of radius r: the midpoint algorithm, no duplicate pixels. Cached per r. */
export function circle(r: number): Int16Array {
  r = Math.max(0, Math.round(r));
  let c = circles.get(r);
  if (c) return c;
  const pts: number[] = [];
  const seen = new Set<number>();
  const add = (dx: number, dy: number): void => {
    const key = (dx + 2048) * 4096 + (dy + 2048);
    if (seen.has(key)) return;
    seen.add(key);
    pts.push(dx, dy);
  };
  let x = r;
  let y = 0;
  let err = 1 - r;
  while (x >= y) {
    add(x, y); add(y, x); add(-y, x); add(-x, y);
    add(-x, -y); add(-y, -x); add(y, -x); add(x, -y);
    y++;
    if (err < 0) err += 2 * y + 1;
    else {
      x--;
      err += 2 * (y - x) + 1;
    }
  }
  c = Int16Array.from(pts);
  if (circles.size > 400) circles.clear();
  circles.set(r, c);
  return c;
}

/** Half-width of a filled pixel disc's row dy (the "r + ½" disc, which reads rounder than r² alone). */
export function discHalf(r: number, dy: number): number {
  const q = (r + 0.5) * (r + 0.5) - dy * dy;
  return q < 0 ? -1 : Math.floor(Math.sqrt(q));
}

/** The 4×4 Bayer matrix (0–15). */
export const BAYER4: readonly number[] = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Ordered dither: is world pixel (x, y) lit at coverage 0–1? Anchored to the world, so patterns never crawl. */
export function dither(x: number, y: number, coverage: number): boolean {
  return BAYER4[(y & 3) * 4 + (x & 3)]! < coverage * 16;
}

/** Scales a 0xRRGGBB colour's channels by k (0–1): the additive halos' dim copy. */
export function dim(c: number, k: number): number {
  const r = Math.round(((c >> 16) & 255) * k);
  const g = Math.round(((c >> 8) & 255) * k);
  const b = Math.round((c & 255) * k);
  return (r << 16) | (g << 8) | b;
}
