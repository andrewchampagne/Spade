/**
 * P3-PX-T02: the particle core (src/phaser/particles.ts) — pooled stepping, terrain bounce and rest, ramps, homing,
 * shockwave pushes and the whole-pixel geometry the drawing relies on.
 */
import { describe, expect, it } from 'vitest';
import {
  ALIVE, ARRIVED, BAYER4, circle, colourIndex, dim, discHalf, dither, EXPIRED, HOME_REACH, ParticlePool, REST_SPEED,
  stepParticle, type Particle, type Solid,
} from '../../src/phaser/particles.ts';

/** A floor: every pixel at y ≥ 160 (tile row 10 and below) is solid. */
const floor: Solid = (_x, y) => y >= 160;

function make(pool: ParticlePool, over: Partial<Particle> = {}): Particle {
  const p = pool.spawn()!;
  Object.assign(p, {
    x: 100, y: 100, vx: 0, vy: 0, g: 0, drag: 0, life: 2, max: 2, w: 1, h: 1, ramp: [0xffffff], c0: 0, shape: 'bit',
    shrink: false, streak: 0, bounce: -1, rest: false, glow: 0, flicker: 0, wobble: 0, spin: 0, phase: 0, home: -1, r0: 2,
    r1: 6, add: false,
  }, over);
  return p;
}

const run = (p: Particle, seconds: number, solid: Solid | null, target: { x: number; y: number } | null = null): number => {
  let r = ALIVE as number;
  for (let t = 0; t < seconds && r === ALIVE; t += 1 / 60) r = stepParticle(p, 1 / 60, solid, target);
  return r;
};

describe('particle stepping', () => {
  it('falls under gravity and expires at the end of its life', () => {
    const pool = new ParticlePool();
    const p = make(pool, { g: 400, life: 0.5, max: 0.5 });
    expect(run(p, 0.25, null)).toBe(ALIVE);
    expect(p.y).toBeGreaterThan(100);
    expect(p.vy).toBeGreaterThan(90);
    expect(run(p, 1, null)).toBe(EXPIRED);
  });

  it('passes through terrain unless it bounces', () => {
    const pool = new ParticlePool();
    const ghost = make(pool, { g: 600, y: 140 });
    run(ghost, 1, floor);
    expect(ghost.y).toBeGreaterThan(160);
    const chip = make(pool, { g: 600, y: 140, bounce: 0.4, h: 2 });
    run(chip, 2, floor);
    expect(chip.rest).toBe(true);
    // Settled exactly on the tile's top row: its bottom pixel is row 159.
    expect(chip.y + chip.h).toBe(160);
  });

  it('bounces with its restitution, losing horizontal speed to friction, then settles and slides to a stop', () => {
    const pool = new ParticlePool();
    const p = make(pool, { y: 150, vx: 80, vy: 200, bounce: 0.5 });
    stepParticle(p, 1 / 20, floor, null);
    expect(p.vy).toBeLessThan(0);
    expect(Math.abs(p.vy)).toBeCloseTo(100, 0);
    expect(p.vx).toBeLessThan(80);
    p.g = 600;
    run(p, 1.9, floor);
    expect(p.rest).toBe(true);
    expect(Math.abs(p.vx)).toBeLessThan(1);
  });

  it('settles when it lands slower than the rest speed', () => {
    const pool = new ParticlePool();
    const p = make(pool, { y: 157, vy: REST_SPEED - 5, bounce: 0.6 });
    run(p, 0.2, floor);
    expect(p.rest).toBe(true);
    expect(p.vy).toBe(0);
  });

  it('falls again when the ground under a resting particle goes away', () => {
    const pool = new ParticlePool();
    let open = false;
    const ledge: Solid = (_x, y) => !open && y >= 160;
    const p = make(pool, { y: 150, g: 600, bounce: 0.3 });
    run(p, 1, ledge);
    expect(p.rest).toBe(true);
    open = true;
    run(p, 0.1, ledge);
    expect(p.rest).toBe(false);
    expect(p.y).toBeGreaterThan(160);
  });

  it('never tunnels through a tile at high speed with a long frame', () => {
    const pool = new ParticlePool();
    const p = make(pool, { y: 120, vy: 900, bounce: 0.2 });
    stepParticle(p, 0.1, floor, null);
    expect(p.y).toBeLessThan(160);
  });

  it('homes in on the target after its delay and reports the arrival', () => {
    const pool = new ParticlePool();
    const target = { x: 200, y: 60 };
    const p = make(pool, { vx: -50, life: 0.3, max: 0.3, home: 0.1 });
    expect(run(p, 3, null, target)).toBe(ARRIVED);
    expect(Math.hypot(p.x - target.x, p.y - target.y)).toBeLessThan(HOME_REACH + 40);
  });

  it('cools down its ramp over life; flicker only ever nudges it one step cooler', () => {
    const pool = new ParticlePool();
    const p = make(pool, { ramp: [1, 2, 3, 4], life: 1, max: 1 });
    expect(colourIndex(p)).toBe(0);
    p.life = 0.49;
    expect(colourIndex(p)).toBe(2);
    p.life = 0.01;
    expect(colourIndex(p)).toBe(3);
    const f = make(pool, { ramp: [1, 2, 3, 4], life: 1, max: 1, flicker: 10 });
    const seen = new Set<number>();
    for (let i = 0; i < 20; i++) {
      f.life = 1 - i * 0.004;
      seen.add(colourIndex(f));
    }
    expect([...seen].sort()).toEqual([0, 1]);
    const cooler = make(pool, { ramp: [1, 2, 3, 4], life: 1, max: 1, c0: 0.5 });
    expect(colourIndex(cooler)).toBe(2);
  });
});

describe('the pool', () => {
  it('caps live particles and recycles the dead without growing', () => {
    const pool = new ParticlePool(10);
    for (let i = 0; i < 25; i++) {
      const p = pool.spawn();
      if (p) Object.assign(p, { life: 0.01, max: 0.01, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, bounce: -1 });
    }
    expect(pool.live.length).toBe(10);
    pool.step(0.05, null, null);
    expect(pool.live.length).toBe(0);
    const again = pool.spawn();
    expect(again).not.toBeNull();
    expect(again!.rest).toBe(false);
    expect(again!.home).toBe(-1);
  });

  it('calls back once per arrival and frees the particle', () => {
    const pool = new ParticlePool();
    make(pool, { x: 0, y: 0, home: 0, life: 1, max: 1 });
    let n = 0;
    for (let i = 0; i < 300 && pool.live.length; i++) pool.step(1 / 60, null, { x: 120, y: 0 }, () => n++);
    expect(n).toBe(1);
    expect(pool.live.length).toBe(0);
  });

  it('a shockwave pushes nearby particles outward and leaves far ones alone', () => {
    const pool = new ParticlePool();
    const near = make(pool, { x: 110, y: 100, rest: true });
    const far = make(pool, { x: 400, y: 100 });
    pool.push(100, 100, 60, 200);
    expect(near.vx).toBeGreaterThan(100);
    expect(near.rest).toBe(false);
    expect(far.vx).toBe(0);
  });
});

describe('pixel geometry', () => {
  it('circles have no duplicate pixels and sit on the radius', () => {
    for (const r of [1, 3, 8, 20, 61]) {
      const pts = circle(r);
      const keys = new Set<string>();
      for (let i = 0; i < pts.length; i += 2) {
        keys.add(`${pts[i]},${pts[i + 1]}`);
        expect(Math.abs(Math.hypot(pts[i]!, pts[i + 1]!) - r)).toBeLessThan(0.75);
      }
      expect(keys.size).toBe(pts.length / 2);
      expect(circle(r)).toBe(pts); // cached
    }
  });

  it('discs are symmetric and widest in the middle', () => {
    expect(discHalf(4, 0)).toBe(4);
    expect(discHalf(4, 3)).toBe(discHalf(4, -3));
    expect(discHalf(4, 5)).toBe(-1);
  });

  it('dither coverage is ordered: 0 lights nothing, 1 lights everything, ½ lights half of any 4×4 block', () => {
    let lit = 0;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      expect(dither(x, y, 0)).toBe(false);
      expect(dither(x, y, 1)).toBe(true);
      if (dither(x + 8, y + 12, 0.5)) lit++;
    }
    expect(lit).toBe(8);
    expect([...BAYER4].sort((a, b) => a - b)).toEqual([...Array(16).keys()]);
  });

  it('dims colours channel by channel', () => {
    expect(dim(0xffffff, 0.5)).toBe(0x808080);
    expect(dim(0xff8000, 0)).toBe(0);
  });
});
