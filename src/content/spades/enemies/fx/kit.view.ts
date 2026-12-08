/**
 * The ♠ enemies' effect kit (P3-SP-T03; adapted from ♦'s `fx/kit.view.ts`): ramps from the `SPADES` palette (ink,
 * cloud, pearl, crimson, bronze, violet) and the small presets the per-enemy modules in this folder compose
 * (`<enemy>.view.ts`, imported by `../fx.view.ts`). Built on the framework's VFX engine and its rules
 * (`src/phaser/enemyFx/kit.ts`): a flash is a hot shrinking disc, never a ring round a star; thin smoke is specks; puffs
 * only for ground dust. On the pale cloud terrain the ink reads darkest, so ink droplets carry the weight of a hit and
 * cloud puffs the weight of a step. View-only: Math.random is fine here.
 */
import { chips, motes, puff, type Fx } from '../../../../phaser/vfx.ts';

/** Ink droplets: the glossy sheen to the darkest ink (they show on white cloud). */
export const INK = [0x4a4166, 0x312c45, 0x1c1a2a, 0x0b0a12] as const;
/** Cloud puffs and spray: white → the grey-violet shadow. */
export const CLOUD = [0xffffff, 0xf2f1f7, 0xdcdbe9, 0xb9b8d0, 0x9796b5] as const;
/** Grave earth and iron chips (lit matter). */
export const EARTH = [0x7d78a6, 0x5d587f, 0x3b3a5a, 0x312c45] as const;
export const IRON = [0xffffff, 0xfff4c8, 0xf2f1f7, 0x7d78a6, 0x5d587f] as const;
/** Pearl light (the souls, the lantern). */
export const PEARL = [0xffffff, 0xf4e3b5, 0xd9b870, 0xa8843f] as const;
export const BRONZE = [0xfff4c8, 0xf4e3b5, 0xc48a45, 0x8a5a2b] as const;
export const CRIMSON = [0xffffff, 0xff5468, 0xc0263b] as const;
export const VIOLET = [0x9d6ad8, 0x6b3fa0] as const;
export const GLINT = 0xfff4c8;
export const PALE = 0xf2f1f7;
export const PEARL_LIGHT = 0xf4e3b5;
export const UP = -Math.PI / 2;

/** The angle along `dir` (±1): 0 or π. */
export const fwd = (dir: number): number => (dir >= 0 ? 0 : Math.PI);

/** A hot disc that shrinks out in a few frames (pearl by default). */
export function flash(fx: Fx, x: number, y: number, r: number, life = 0.1, ramp: readonly number[] = [0xffffff, GLINT, PEARL_LIGHT, 0xd9b870]): void {
  fx.burst(x, y, { n: 1, ramp, speed: [0, 0], life: [life, life], shape: 'puff', radius: [r, 1], additive: true });
}

/** A glint on a point: a small star, two sparkles and a breath of pale light. */
export function glint(fx: Fx, x: number, y: number, r = 4): void {
  fx.star(x, y, r, GLINT, 0.12);
  fx.burst(x, y, { n: 2, ramp: IRON, speed: [10, 26], life: [0.2, 0.35], drag: 3, glow: 1, flicker: 12, sizes: [[1, 1]] });
  fx.light(x, y, 16, PEARL_LIGHT, 0.14);
}

/** An eye flaring crimson (the Inkling's tell): a tiny star and a crimson breath. */
export function eyeFlare(fx: Fx, x: number, y: number, r = 3): void {
  fx.star(x, y, r, GLINT, 0.1);
  fx.burst(x, y, { n: 1, ramp: CRIMSON, speed: [0, 0], life: [0.14, 0.14], shape: 'puff', radius: [3, 1], additive: true });
}

/** Cloud dust off a foot (x, y on the floor) along `dir`. */
export function dust(fx: Fx, x: number, y: number, dir: number, n = 2, power = 1): void {
  for (let i = 0; i < n; i++) puff(fx, x - dir * (2 + i * 3), y - 2, dir * (14 + i * 10) * power, -4 - i * 2, 1.5, 3 + i, 0.32 + i * 0.05, CLOUD.slice(1));
}

/** Ink spattered from (x, y): glossy droplets thrown along `angle` that fall and bead on the floor. */
export function spatter(fx: Fx, x: number, y: number, n: number, angle = UP, spread = 1.6, power = 1): void {
  fx.burst(x, y, { n, ramp: INK, speed: [40 * power, 120 * power], angle, spread, life: [0.35, 0.7], g: 460, drag: 0.6, bounce: 0.15, sizes: [[1, 1], [2, 1], [2, 2]], lit: true });
}

/** A heavy blow on the floor at (x, y): a pale flash, cloud thrown both ways, earth and ink chips, a light ring. */
export function groundBurst(fx: Fx, x: number, y: number, power = 1): void {
  flash(fx, x, y - 2, 6 * power, 0.08);
  for (const d of [-1, 1]) dust(fx, x + d * 4, y, d, 3, 1.3 * power);
  chips(fx, x, y - 1, Math.round(6 * power), EARTH, power);
  spatter(fx, x, y - 2, Math.round(4 * power), UP, 1.4, power);
  fx.ring(x, y - 1, 3, 18 * power, PALE, 0.14);
}

/** A soul leaving: a pale pearl mote rising and two smaller ones. */
export function soul(fx: Fx, x: number, y: number): void {
  motes(fx, x, y, 3, PEARL, 26, 3);
  fx.burst(x, y, { n: 1, ramp: [0xffffff, PEARL_LIGHT, 0xd9b870], speed: [8, 14], angle: UP, spread: 0.3, life: [1.1, 1.4], g: -18, drag: 1, shape: 'mote', glow: 2, flicker: 4, wobble: 2 });
}

/** A strike's streak along `angle` through (x, y), and a narrow fan of speed lines behind it. */
export function streak(fx: Fx, x: number, y: number, angle: number, len: number, color = PALE): void {
  fx.gash(x, y, angle, len, color, 0.09);
  fx.lines(x, y, 3, len * 0.2, len * 0.6, color, 0.08, angle + Math.PI, 0.25);
}
