/**
 * The ♦ enemies' effect kit (P3-DI-T26): ramps from the `DIAMONDS` palette (steel, crimson, rose-gold, herald gold,
 * torch embers, oak) and the small presets the per-enemy modules in this folder compose (`<enemy>.view.ts`, imported
 * by `../fx.view.ts`). Built on the framework's VFX engine and CLUBS' rules (`src/phaser/enemyFx/kit.ts`): a flash is a
 * hot shrinking disc, never a ring round a star; thin smoke is `wisp` specks; clouds are a `haze` of specks; puffs
 * only for ground dust. View-only: Math.random is fine here.
 */
import { chips, motes, puff, type Fx } from '../../../../phaser/vfx.ts';

/** Steel sparks: white-hot → glint → the bright steels. */
export const STEEL = [0xffffff, 0xfff4c8, 0xeef2f6, 0xb8c2cf, 0x7a8494] as const;
/** Armour chips and mail rings (lit matter: only lights show them). */
export const PLATE = [0xeef2f6, 0xb8c2cf, 0x7a8494, 0x4a5260] as const;
export const CRIMSON = [0xc8504f, 0xa3303f, 0x7a1f30, 0x571424] as const;
/** The Weald's warm light. */
export const ROSE = [0xffffff, 0xffd2a8, 0xe8a07a, 0xf2a0a8] as const;
export const GILT = [0xfff4c8, 0xe3b440, 0x9c7224] as const;
/** Torch embers: they cool to rose and crimson and wink out. */
export const EMBER = [0xfff4c8, 0xffd2a8, 0xffb070, 0xe8a07a, 0xc8504f] as const;
export const OAK = [0x8e5a3a, 0x6b3d27, 0x46261a] as const;
export const AZURE = [0x2f6fd0, 0x1c4590] as const;
export const GLINT = 0xfff4c8;
export const PALE = 0xeef2f6;
export const ROSE_LIGHT = 0xffd2a8;
export const UP = -Math.PI / 2;

/** The angle along `dir` (±1): 0 or π. */
export const fwd = (dir: number): number => (dir >= 0 ? 0 : Math.PI);

/** A hot disc that shrinks out in a few frames (rose-gold by default). */
export function flash(fx: Fx, x: number, y: number, r: number, life = 0.1, ramp: readonly number[] = [0xffffff, GLINT, ROSE_LIGHT, 0xe8a07a]): void {
  fx.burst(x, y, { n: 1, ramp, speed: [0, 0], life: [life, life], shape: 'puff', radius: [r, 1], additive: true });
}

/** Steel sparks flung along `angle`: streaks, then a few embers that skip off the floor. */
export function sparks(fx: Fx, x: number, y: number, angle: number, n: number, power = 1, spread = 0.9): void {
  fx.burst(x, y, { n, ramp: STEEL, speed: [140 * power, 290 * power], angle, spread, life: [0.1, 0.24], drag: 6, streak: 0.022, glow: 1 });
  fx.burst(x, y, { n: Math.ceil(n / 2), ramp: EMBER, cool: 0.2, speed: [50 * power, 150 * power], angle, spread: spread * 1.8, life: [0.3, 0.6], g: 520, drag: 1, bounce: 0.45, glow: 1, flicker: 9 });
}

/** A glint on a point: a small star, two sparkles and a breath of warm light. */
export function glint(fx: Fx, x: number, y: number, r = 4): void {
  fx.star(x, y, r, GLINT, 0.12);
  fx.burst(x, y, { n: 2, ramp: STEEL, speed: [10, 26], life: [0.2, 0.35], drag: 3, glow: 1, flicker: 12, sizes: [[1, 1]] });
  fx.light(x, y, 16, ROSE_LIGHT, 0.14);
}

/** Armour clattering off: plate chips that bounce and settle, a few mail rings. */
export function clatter(fx: Fx, x: number, y: number, n: number, power = 1): void {
  chips(fx, x, y, n, PLATE, power);
  fx.burst(x, y, { n: Math.ceil(n / 2), ramp: PLATE, speed: [40 * power, 110 * power], angle: UP, spread: 2.4, life: [0.5, 1], g: 500, drag: 0.8, bounce: 0.5, sizes: [[1, 1]], lit: true });
}

/** Ground dust kicked along `dir` from a foot (x, y on the floor). */
export function dust(fx: Fx, x: number, y: number, dir: number, n = 2, power = 1): void {
  for (let i = 0; i < n; i++) puff(fx, x - dir * (2 + i * 3), y - 2, dir * (14 + i * 10) * power, -4 - i * 2, 1.5, 3 + i, 0.32 + i * 0.05);
}

/** A soul leaving: a pale warm mote rising and two smaller ones. */
export function soul(fx: Fx, x: number, y: number): void {
  motes(fx, x, y, 3, ROSE, 26, 3);
  fx.burst(x, y, { n: 1, ramp: [0xffffff, ROSE_LIGHT, 0xf2a0a8], speed: [8, 14], angle: UP, spread: 0.3, life: [1.1, 1.4], g: -18, drag: 1, shape: 'mote', glow: 2, flicker: 4, wobble: 2 });
}

/** A strike's streak along `angle` through (x, y), and a narrow fan of speed lines behind it. */
export function streak(fx: Fx, x: number, y: number, angle: number, len: number, color = PALE): void {
  fx.gash(x, y, angle, len, color, 0.09);
  fx.lines(x, y, 3, len * 0.2, len * 0.6, color, 0.08, angle + Math.PI, 0.25);
}
