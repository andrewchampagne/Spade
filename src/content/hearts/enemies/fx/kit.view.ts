/**
 * The ♥ beasts' effect kit (P3-HE-T03): ramps from the `HEARTS` palette (the beasts' teal fur and snow, the ember of
 * their eyes and crests, the forest's rock and wood) and the small presets the per-beast modules in this folder compose
 * (`<beast>.view.ts`, imported by `../fx.view.ts`). Built on the framework's VFX engine and CLUBS' rules
 * (`src/phaser/enemyFx/kit.ts`): a flash is a hot shrinking disc, never a ring round a star; puffs only for ground dust.
 * View-only: Math.random is fine here.
 */
import { motes, puff, type Fx } from '../../../../phaser/vfx.ts';

/** Fur tufts: the teal coat and its snow tips (lit matter: only lights show them). */
export const FUR = [0x3a98a8, 0x1f6377, 0x123b4a] as const;
export const SNOW = [0xffe9d6, 0xf7c6b0, 0x3a98a8] as const;
/** Embers off the eyes and crests: glint → gold → ember, cooling to the forest's rust. */
export const EMBER = [0xfff4c8, 0xffd36e, 0xffc04a, 0xff7a2a, 0xa5543f] as const;
/** Bark and earth chips. */
export const BARK = [0x8a5f3a, 0x5a3a28, 0x45283f] as const;
export const GLINT = 0xfff4c8;
export const GOLD = 0xffc04a;
export const PALE = 0xffe9d6;
export const UP = -Math.PI / 2;

/** The angle along `dir` (±1): 0 or π. */
export const fwd = (dir: number): number => (dir >= 0 ? 0 : Math.PI);

/** A hot disc that shrinks out in a few frames (warm gold by default). */
export function flash(fx: Fx, x: number, y: number, r: number, life = 0.1, ramp: readonly number[] = [0xffffff, GLINT, 0xffd36e, 0xff7a2a]): void {
  fx.burst(x, y, { n: 1, ramp, speed: [0, 0], life: [life, life], shape: 'puff', radius: [r, 1], additive: true });
}

/** A glint on a fang or a tusk: a small star, two sparkles and a breath of warm light. */
export function glint(fx: Fx, x: number, y: number, r = 4): void {
  fx.star(x, y, r, GLINT, 0.12);
  fx.burst(x, y, { n: 2, ramp: [0xffffff, GLINT, PALE], speed: [10, 26], life: [0.2, 0.35], drag: 3, glow: 1, flicker: 12, sizes: [[1, 1]] });
  fx.light(x, y, 16, 0xffd36e, 0.14);
}

/** Ground dust kicked along `dir` from a foot (x, y on the floor). */
export function dust(fx: Fx, x: number, y: number, dir: number, n = 2, power = 1): void {
  for (let i = 0; i < n; i++) puff(fx, x - dir * (2 + i * 3), y - 2, dir * (14 + i * 10) * power, -4 - i * 2, 1.5, 3 + i, 0.32 + i * 0.05);
}

/** Grit and leaf litter flung along `angle` from (x, y). */
export function grit(fx: Fx, x: number, y: number, angle: number, n: number, power = 1, spread = 0.7): void {
  fx.burst(x, y, { n, ramp: fx.ground, speed: [40 * power, 100 * power], angle, spread, life: [0.25, 0.45], g: 420, bounce: 0.3, sizes: [[1, 1]], lit: true });
}

/** Fur tufts torn loose and drifting along `angle` (teal, a third snow). */
export function tufts(fx: Fx, x: number, y: number, angle: number, n: number, power = 1): void {
  const snow = Math.ceil(n / 3);
  fx.burst(x, y, { n: n - snow, ramp: FUR, speed: [30 * power, 90 * power], angle, spread: 1, life: [0.4, 0.8], g: 120, drag: 2.5, wobble: 3, sizes: [[2, 1], [1, 1]], lit: true });
  fx.burst(x, y, { n: snow, ramp: SNOW, speed: [20 * power, 70 * power], angle, spread: 1.2, life: [0.5, 0.9], g: 90, drag: 2.5, wobble: 3, sizes: [[1, 1]], lit: true });
}

/** Ember sparks off a crest or an eye: they cool and wink out. */
export function embers(fx: Fx, x: number, y: number, angle: number, n: number, power = 1, spread = 1.4): void {
  fx.burst(x, y, { n, ramp: EMBER, cool: 0.2, speed: [30 * power, 110 * power], angle, spread, life: [0.35, 0.7], g: 260, drag: 1.5, bounce: 0.4, glow: 1, flicker: 9 });
}

/** A beast's spirit leaving: ember motes rising, one bright one drifting up. */
export function spirit(fx: Fx, x: number, y: number): void {
  motes(fx, x, y, 3, EMBER, 26, 3);
  fx.burst(x, y, { n: 1, ramp: [0xffffff, 0xffd36e, 0xff7a2a], speed: [8, 14], angle: UP, spread: 0.3, life: [1.1, 1.4], g: -18, drag: 1, shape: 'mote', glow: 2, flicker: 4, wobble: 2 });
}
