/**
 * The Kings' shared VFX helpers (BOSSES stream; view only, Math.random is fine): a bloom (a hot disc that shrinks out,
 * never a screen flash), tumbling debris, a rolling ground dust, light rumble, ceiling grit, a puff of cloud.
 */
import { puff, type Fx } from '../../../phaser/vfx.ts';
import { SMOKE, STONE, UP, rnd } from '../../../phaser/enemyFx/kit.ts';

export type Ramp = readonly number[];

/** A hot disc that shrinks out (additive): flashes of light inside the scene, never the whole screen. */
export function bloom(fx: Fx, x: number, y: number, r: number, life: number, ramp: Ramp): void {
  fx.burst(x, y, { n: 1, ramp, speed: [0, 0], life: [life, life], shape: 'puff', radius: [r, 1], additive: true });
}

/** Debris that tumbles, bounces and settles; `lit` false makes it glow (crystal). */
export function debris(fx: Fx, x: number, y: number, n: number, ramp: Ramp, power: number, angle = UP, spread = Math.PI * 1.3, lit = true): void {
  fx.burst(x, y, { n, ramp, speed: [60 * power, 190 * power], angle, spread, life: [0.7, 1.3], g: 560, drag: 0.5, bounce: 0.38, shape: 'shard', spin: 3, sizes: [[1, 1], [2, 1], [2, 2]], jitter: 3, lit, glow: lit ? 0 : 1 });
}

/** A ground dust cloud rolling out both ways. */
export function dustRoll(fx: Fx, x: number, y: number, power = 1, ramp: Ramp = SMOKE): void {
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) puff(fx, x + side * (4 + i * 5), y - 2 - i, side * (40 + i * 22) * power, -6 - i * 2, 2 + i, 5 + i * 1.5, 0.55 + i * 0.12, ramp);
}

/** The Kings' haptics are light (the user, 2026-12-08: "make sure that light haptics and particles are used"): every rumble here is scaled by this. */
export const HAPTIC = 0.4;

/** Controller rumble, scaled light (`HAPTIC`). */
export function rumble(fx: Fx, strong: number, weak: number, ms: number, delay = 0): void {
  fx.juice.rumble(strong * HAPTIC, weak * HAPTIC, ms, delay);
}

/** A pulse of controller rumble (scaled light): a list of [delay ms, strong, weak, ms]. */
export function pulses(fx: Fx, list: readonly (readonly [number, number, number, number])[]): void {
  for (const [d, s, w, ms] of list) rumble(fx, s, w, ms, d);
}

/** Dust and pebbles sifting down from the roof along its width around x (px), n grains. */
export function ceilingSift(fx: Fx, x: number, y: number, n: number, width: number): void {
  fx.burst(x, y, { n, ramp: STONE, speed: [0, 14], angle: Math.PI / 2, spread: 0.6, life: [0.7, 1.4], g: 240, drag: 0.4, jitter: width, sizes: [[1, 1], [1, 2]], lit: true });
}

/** Soft puffs of cloud (additive) drifting and thinning out. */
export function cloudPuffs(fx: Fx, x: number, y: number, n: number, spread: number, rise: number, r: readonly [number, number], ramp: Ramp): void {
  for (let i = 0; i < n; i++) fx.burst(x + rnd(-spread, spread), y + rnd(-spread * 0.3, spread * 0.3), { n: 1, ramp, cool: 0.3, speed: [4, 18], angle: UP, spread: 1.6, life: [0.5, 1.0], g: rise, drag: 1.2, shape: 'puff', radius: r, additive: true });
}
