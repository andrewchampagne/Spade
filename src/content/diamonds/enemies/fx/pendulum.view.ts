/**
 * The Pendulum Axe's effects (P3-DI-T26; a hazard: no hurt, no death; the hooks: `kit.view.ts`). Kept small: several
 * axes can swing at once. At each turn (`tell`, at the pivot) the chain grinds: a speck of steel and a little rust and
 * grit sifting down. Through the bottom of its swing (`attack`, at the blade's centre) it cuts the air: a few pale
 * wind lines either way, glints flicked off the edge, a breath of warm light on the steel.
 */
import { registerVfx } from '../../../../phaser/vfx.ts';
import { OAK, PALE, ROSE_LIGHT, STEEL, UP } from './kit.view.ts';

registerVfx('cue.enemy.pendulum.tell', (fx, x, y) => {
  fx.burst(x, y + 2, { n: 2, ramp: STEEL, speed: [10, 30], angle: UP, spread: 2.4, life: [0.12, 0.22], drag: 4, glow: 1, sizes: [[1, 1]] });
  fx.burst(x, y + 2, { n: 3, ramp: OAK, speed: [4, 14], angle: Math.PI / 2, spread: 1.2, life: [0.6, 1], g: 160, drag: 1.5, wobble: 1, jitter: 3, sizes: [[1, 1]], lit: true });
});

registerVfx('cue.enemy.pendulum.attack', (fx, x, y) => {
  for (const a of [0, Math.PI]) fx.lines(x, y - 2, 2, 6, 18, PALE, 0.07, a, 0.3);
  fx.burst(x, y - 4, { n: 3, ramp: STEEL, speed: [90, 170], angle: UP, spread: Math.PI * 0.9, life: [0.08, 0.16], drag: 6, streak: 0.016, glow: 1 });
  fx.light(x, y, 18, ROSE_LIGHT, 0.08);
});
