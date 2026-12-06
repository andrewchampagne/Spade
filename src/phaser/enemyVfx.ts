/**
 * Enemy attack effects (P3-AN; the user, 2026-12-06: "more cool particles on attacks ... make it visually amazing"),
 * registered by id for the sim's `vfx` events and per-sprite shot trails. Imported for its side effects by
 * `actorView.ts`. Colours come from the biome palettes (`CLUBS` crystal, stone, moss, biolume; the universal glint).
 *
 * The Mossback (P3-AN-T05): crystal motes gather into its bore through the windup; the shot is a blast out of the
 * barrel (a shock ring, sparks up, glitter raining back, a smoke column, dust kicked from its feet); the landing spot is
 * marked for the whole flight (a ring closing on it, motes creeping in along the floor, a light pool); the geode shell
 * trails glitter and smoke and bursts into glowing shards, stone and dust; venting puffs spent light; it dies in a
 * crumble of stone, moss and crystal with its glowcaps' spores rising.
 */
import { MOSS } from '../content/clubs/enemies/mossback.ts';
import { chips, motes, puff, RAMP, registerVfx, type BurstOpts, type Fx } from './vfx.ts';

const CRYSTAL = [0xffffff, 0xfff4c8, 0xb48cf0, 0x7c4fc0, 0x4b2a7a] as const;
/** Geode shards: they glow (unlit chips). */
const GEODE = [0xb48cf0, 0x7c4fc0, 0x4b2a7a] as const;
const STONE = [0x56679a, 0x3f4f7a, 0x2f3a60, 0x232a4a] as const;
const MOSSY = [0x39b8a0, 0x1f8a7f, 0x17605e, 0x0f3b3f] as const;
const SPORE = [0xffffff, 0xa8fff0, 0x5fe3d2, 0x1f8a7f] as const;
/** Smoke and dust: lit puffs (only lights show them in the dark). */
const SMOKE = [0x56679a, 0x3f4f7a, 0x2f3a60] as const;
const VIOLET = 0xb48cf0;
const DEEP = 0x7c4fc0;
const GLINT = 0xfff4c8;
const UP = -Math.PI / 2;

const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

/** A flash: a hot disc that shrinks out in a few frames (no ring: a ring round a star reads as a crosshair). */
function flash(fx: Fx, x: number, y: number, r: number, life = 0.12): void {
  fx.burst(x, y, { n: 1, ramp: [0xffffff, GLINT, VIOLET, DEEP], speed: [0, 0], life: [life, life], shape: 'puff', radius: [r, 2], additive: true });
  fx.star(x, y, Math.round(r * 0.6), 0xffffff, 0.07);
}

/** Motes that fly in from a ring of radius ≈ r and arrive at (x, y) at the end of their life. */
function converge(fx: Fx, x: number, y: number, n: number, r: number, life: number, ramp: readonly number[], o: Partial<BurstOpts> = {}): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = r * rnd(0.7, 1);
    const l = life * rnd(0.85, 1);
    fx.burst(x + Math.cos(a) * rr, y + Math.sin(a) * rr, { n: 1, ramp, speed: [rr / l, rr / l], angle: a + Math.PI, spread: 0, life: [l, l], shape: 'mote', glow: 1, flicker: 8, ...o });
  }
}

// ---- The Mossback.

/** The windup: crystal light gathering into the bore (`dir` carries the windup's progress 0–1). */
registerVfx('mossback.charge', (fx, x, y, k) => {
  converge(fx, x, y, 2 + Math.round(4 * k), 22 - 6 * k, 0.3, CRYSTAL, { cool: 0.45 - 0.35 * k });
  if (k > 0.3) fx.star(x, y, 2 + Math.round(3 * k), VIOLET, 0.08);
  if (k > 0.6) fx.ring(x, y, 12, 2, DEEP, 0.2);
});

/** The shot out of the barrel (`dir` = facing). */
registerVfx('mossback.fire', (fx, x, y, dir) => {
  flash(fx, x, y - 2, 9);
  fx.shock(x, y, 28, VIOLET, 0.32);
  fx.lines(x, y - 3, 6, 5, 20, GLINT, 0.1, UP, 0.9);
  fx.burst(x, y, { n: 18, ramp: CRYSTAL, speed: [130, 310], angle: UP, spread: 0.7, life: [0.15, 0.4], drag: 4, streak: 0.03, glow: 1 });
  fx.burst(x, y - 4, { n: 14, ramp: CRYSTAL, cool: 0.3, speed: [40, 120], angle: UP, spread: 1.6, life: [0.6, 1.2], g: 260, drag: 1.4, bounce: 0.35, glow: 1, flicker: 10, sizes: [[1, 1], [1, 1], [2, 1]] });
  for (let k = 0; k < 4; k++) puff(fx, x + rnd(-2, 2), y - 2 - k * 3, rnd(-6, 6), -28 - k * 10, 3 + k, 7 + k * 1.5, 0.7 + k * 0.15, SMOKE);
  fx.light(x, y, 56, VIOLET, 0.35);
  // Dust kicked out from under its feet by the recoil.
  const footX = x - dir * MOSS.muzzle.x;
  const footY = y - MOSS.muzzle.y;
  for (const side of [-1, 1]) {
    puff(fx, footX + side * 16, footY - 3, side * 44, -8, 3, 9, 0.6, SMOKE);
    puff(fx, footX + side * 8, footY - 2, side * 22, -4, 2, 6, 0.5, SMOKE);
  }
  chips(fx, footX, footY - 2, 6, STONE, 0.7);
  fx.juice.kick(0, 2);
  fx.juice.rumble(0.35, 0.5, 120);
});

/** Where the shell will land, for the whole flight (`dir` carries the flight in ticks): a ring closing on the spot,
 * motes creeping in along the floor, a light pool, motes rising from it. */
registerVfx('mossback.mark', (fx, x, y, ticks) => {
  const life = Math.max(0.2, ticks / 120);
  fx.ring(x, y - 1, 18, 3, VIOLET, life);
  fx.ring(x, y - 1, 10, 2, DEEP, life * 0.8);
  fx.light(x, y - 3, 30, VIOLET, life);
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const d = 10 + i * 5;
      const l = life * rnd(0.6, 1);
      fx.burst(x + side * d, y - 1 - rnd(0, 2), { n: 1, ramp: CRYSTAL, cool: 0.4, speed: [d / l, d / l], angle: side > 0 ? Math.PI : 0, spread: 0, life: [l, l], shape: 'mote', glow: 1, flicker: 7 });
    }
  fx.burst(x, y - 1, { n: 5, ramp: CRYSTAL, cool: 0.5, speed: [6, 16], angle: UP, spread: 0.5, life: [life * 0.6, life], g: -18, jitter: 6, shape: 'mote', glow: 1, flicker: 7 });
});

/** Nil got behind it: the barrel coughs (`dir` = facing). */
registerVfx('mossback.dud', (fx, x, y, dir) => {
  fx.star(x, y, 3, DEEP, 0.08);
  puff(fx, x, y - 2, dir * 8, -18, 2, 6, 0.8, SMOKE);
  puff(fx, x + dir * 2, y - 5, dir * 4, -26, 2, 5, 0.7, SMOKE);
  fx.burst(x, y, { n: 6, ramp: GEODE, speed: [20, 60], angle: UP + dir * 0.6, spread: 1.2, life: [0.3, 0.6], g: 300, drag: 1, bounce: 0.3, glow: 1, flicker: 6 });
});

/** Venting after the shot: a puff of spent light (`dir` carries the heat left, 1 → 0). */
registerVfx('mossback.vent', (fx, x, y, heat) => {
  puff(fx, x + rnd(-1.5, 1.5), y - 2, rnd(-4, 4), -20 - 10 * heat, 2, 6 + 2 * heat, 0.9, SMOKE);
  fx.burst(x, y - 1, { n: 1 + Math.round(2 * heat), ramp: CRYSTAL, cool: 0.5, speed: [8, 24], angle: UP, spread: 0.9, life: [0.5, 0.9], g: -12, drag: 1.5, shape: 'mote', glow: 1, flicker: 5 });
});

/** The geode shell lands: glowing shards, stone, a shock ring, dust rolling along the floor. */
registerVfx('proj.clubs-mossback-shell', (fx, x, y) => {
  flash(fx, x, y - 3, 12, 0.14);
  fx.shock(x, y - 2, 34, VIOLET, 0.36, 300);
  fx.lines(x, y - 3, 7, 6, 24, VIOLET, 0.12, UP, Math.PI * 0.75);
  chips(fx, x, y - 3, 14, GEODE, 1.5, UP, Math.PI * 1.2, false);
  chips(fx, x, y - 3, 10, STONE, 1.3);
  fx.burst(x, y - 2, { n: 16, ramp: CRYSTAL, speed: [140, 320], angle: UP, spread: 2.2, life: [0.12, 0.3], drag: 5, streak: 0.028, glow: 1, bounce: 0.3 });
  for (const side of [-1, 1]) {
    puff(fx, x + side * 4, y - 3, side * 46, -8, 4, 11, 0.8, SMOKE);
    puff(fx, x + side * 10, y - 2, side * 26, -4, 3, 8, 0.7, SMOKE);
  }
  puff(fx, x, y - 6, 0, -24, 5, 12, 0.9, SMOKE);
  motes(fx, x, y - 4, 7, CRYSTAL, 26, 10);
  fx.light(x, y - 4, 64, VIOLET, 0.45);
  fx.juice.kick(0, 3);
  fx.juice.trauma(0.22);
  fx.juice.rumble(0.6, 0.7, 160);
});

/** Death: a crumble of stone, moss and crystal, dust, the glowcaps' spores and its soul rising. */
registerVfx('enemy.mossback', (fx, x, y) => {
  flash(fx, x, y, 12, 0.16);
  fx.shock(x, y + 8, 30, DEEP, 0.4);
  chips(fx, x, y, 16, STONE, 1.4);
  chips(fx, x, y - 4, 10, MOSSY, 1.1);
  chips(fx, x, y - 6, 12, GEODE, 1.3, UP, Math.PI * 1.2, false);
  for (const side of [-1, 1]) puff(fx, x + side * 8, y + 12, side * 40, -6, 5, 12, 0.9, SMOKE);
  motes(fx, x, y - 6, 12, SPORE, 22, 16);
  motes(fx, x, y - 4, 4, RAMP.bone, 34, 5);
  fx.light(x, y - 4, 70, VIOLET, 0.6);
  fx.juice.kick(0, 2);
  fx.juice.trauma(0.2);
  fx.juice.rumble(0.5, 0.6, 180);
});

// ---- Shot trails: per projectile sprite, emitted every `every` seconds of flight at the shot (px), with its velocity
// (px/s) and the emission count.
export interface ShotTrail {
  readonly every: number;
  readonly fn: (fx: Fx, x: number, y: number, vx: number, vy: number, k: number) => void;
}

export const SHOT_TRAILS: Readonly<Record<string, ShotTrail>> = {
  'clubs-mossback-shell': {
    every: 0.035,
    fn: (fx, x, y, vx, vy, k) => {
      fx.burst(x, y, { n: 1, ramp: CRYSTAL, cool: 0.35, speed: [6, 20], angle: Math.atan2(-vy, -vx), spread: 1.2, life: [0.25, 0.45], g: 80, drag: 2, glow: 1, flicker: 9, jitter: 2 });
      if (k % 3 === 0) puff(fx, x, y, -vx * 0.05, -vy * 0.05 - 6, 2, 5, 0.5, SMOKE);
    },
  },
};
