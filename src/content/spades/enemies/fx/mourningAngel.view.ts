/**
 * The Mourning Angel's effects (P3-SP-T12; the hooks: `kit.view.ts`). Brain ids at the feet. The tell: stone dust
 * shaken off its wings and a violet breath at the tears (its face 40 px up). The glint on the raised blade's tip (12 px
 * back, 89 up on the 128×100 frame). The swing: an arc of speed lines from over its head down to the front. The strike:
 * the blade bites the cloud 43 px ahead, then a crack of cloud runs on along the floor to 56 px (bursts thrown up one
 * after another), a kick of the camera. Stuck: cloud crumbs as it tugs; the wrench: clods thrown up as the blade tears
 * free. The turn: a grind of stone dust at its feet; it settles. Struck: stone chips and a star. Death: it crumbles: a
 * violet flash, stone chunks and dust, the soul.
 */
import { chips, motes, registerVfx } from '../../../../phaser/vfx.ts';
import { CLOUD, dust, EARTH, flash, fwd, glint, groundBurst, PALE, PEARL_LIGHT, soul, UP, VIOLET } from './kit.view.ts';

/** Weathered stone chips: pale to the shadow. */
const STONE = [0xf2f1f7, 0xdcdbe9, 0xb9b8d0, 0x7d78a6, 0x5d587f] as const;
const TIP = 43.5;

registerVfx('spades.mourning-angel.tell', (fx, x, y, dir) => {
  chips(fx, x - dir * 8, y - 40, 4, STONE, 0.5, UP - dir * 0.5, 1.2);
  fx.burst(x + dir * 3, y - 38, { n: 3, ramp: VIOLET, speed: [6, 16], angle: UP, spread: 1, life: [0.4, 0.7], drag: 2, glow: 1, flicker: 8, sizes: [[1, 1]] });
  dust(fx, x - dir * 6, y, -dir, 1, 0.5);
});

registerVfx('spades.mourning-angel.glint', (fx, x, y, dir) => glint(fx, x - dir * 12, y - 89, 6));

/** The cleave's swing: an arc of speed lines from over its head down to the front. */
registerVfx('spades.mourning-angel.swing', (fx, x, y, dir) => {
  fx.lines(x + dir * 18, y - 44, 5, 14, 34, PALE, 0.09, fwd(dir) - dir * 0.8, 0.9);
});

/** The blade lands 43 px ahead, and the crack of cloud runs on along the floor. */
registerVfx('spades.mourning-angel.strike', (fx, x, y, dir) => {
  const bx = x + dir * TIP;
  groundBurst(fx, bx, y, 1.4);
  for (let i = 1; i <= 3; i++) {
    const cx = bx + dir * i * 4.5;
    fx.burst(cx, y - 1, { n: 4, ramp: CLOUD, speed: [30, 90], angle: UP + dir * 0.2, spread: 0.6, life: [0.25, 0.45], g: 380, sizes: [[1, 1], [2, 1]], lit: true });
  }
  dust(fx, bx + dir * 12, y, dir, 3, 1.4);
  fx.light(bx, y - 4, 30, PEARL_LIGHT, 0.14);
  fx.juice.kick(0, 3);
});

/** Stuck: crumbs of cloud as it tugs at the buried blade. */
registerVfx('spades.mourning-angel.tug', (fx, x, y, dir) => {
  fx.burst(x + dir * (TIP - 2), y - 1, { n: 3, ramp: CLOUD, speed: [20, 50], angle: UP, spread: 1, life: [0.25, 0.45], g: 400, sizes: [[1, 1]], lit: true });
});

/** The wrench: cloud clods thrown up as the blade tears free. */
registerVfx('spades.mourning-angel.wrench', (fx, x, y, dir) => {
  const bx = x + dir * (TIP - 3);
  fx.burst(bx, y - 2, { n: 8, ramp: CLOUD, speed: [50, 120], angle: UP - dir * 0.4, spread: 1, life: [0.35, 0.6], g: 480, bounce: 0.3, sizes: [[1, 1], [2, 1]], lit: true });
  chips(fx, bx, y - 1, 3, EARTH, 0.6);
  dust(fx, bx, y, -dir, 2, 1);
});

/** The turn: stone grinding on the cloud, dust either side of its hem. */
registerVfx('spades.mourning-angel.grind', (fx, x, y, dir) => {
  dust(fx, x + dir * 8, y, dir, 2, 0.6);
  dust(fx, x - dir * 8, y, -dir, 2, 0.6);
  chips(fx, x, y - 2, 3, STONE, 0.4);
});
registerVfx('spades.mourning-angel.settle', (fx, x, y, dir) => dust(fx, x + dir * 6, y, dir, 2, 0.8));

/** Struck (the cue at its middle): a star and chips of stone thrown away from Nil. */
registerVfx('cue.enemy.mourning-angel.hurt', (fx, x, y, dir) => {
  fx.star(x, y, 3, 0xffffff, 0.07);
  chips(fx, x, y, 5, STONE, 0.9, fwd(-dir) - dir * 0.4, 1.2);
});

/** Death (at its middle): a violet flash, stone chunks falling, dust where it stood, the soul. */
registerVfx('enemy.mourning-angel', (fx, x, y, dir) => {
  flash(fx, x, y - 6, 8, 0.12, [0xffffff, 0x9d6ad8, 0x6b3fa0]);
  chips(fx, x, y - 8, 16, STONE, 1.3);
  fx.burst(x, y, { n: 8, ramp: STONE, speed: [10, 50], angle: UP, spread: 2, life: [0.6, 1], g: 300, bounce: 0.2, sizes: [[2, 2], [3, 2]], lit: true });
  for (const d of [-1, 1]) dust(fx, x + d * 8, y + 22, d, 3, 1.2);
  motes(fx, x, y - 12, 6, VIOLET, 24, 8);
  soul(fx, x + dir * 2, y - 14);
});
