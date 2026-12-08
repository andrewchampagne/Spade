/**
 * The pogo bell's effects (P3-SP-T05; the hooks: `kit.view.ts`). `spades.bell.ring` at the bell's middle, `dir` the way
 * it swings: two pale rings of sound spreading from the bell, a bronze shimmer of sparks thrown off the lip the way it
 * swings, a breath of pearl light. No death (it never dies).
 */
import { registerVfx } from '../../../../phaser/vfx.ts';
import { BRONZE, fwd, PALE, PEARL_LIGHT, UP } from './kit.view.ts';

registerVfx('spades.bell.ring', (fx, x, y, dir) => {
  fx.ring(x, y, 5, 22, PALE, 0.22);
  fx.ring(x, y, 3, 34, PEARL_LIGHT, 0.36);
  fx.star(x + dir * 4, y - 3, 3, 0xffffff, 0.08);
  fx.burst(x + dir * 5, y + 5, { n: 5, ramp: BRONZE, speed: [24, 60], angle: fwd(dir) + dir * 0.5, spread: 0.9, life: [0.2, 0.4], drag: 3, glow: 1, flicker: 12, sizes: [[1, 1]] });
  fx.burst(x, y - 6, { n: 3, ramp: BRONZE, speed: [6, 16], angle: UP, spread: 1.4, life: [0.4, 0.7], drag: 2, glow: 1, flicker: 8, sizes: [[1, 1]] });
  fx.light(x, y, 22, PEARL_LIGHT, 0.18);
});
