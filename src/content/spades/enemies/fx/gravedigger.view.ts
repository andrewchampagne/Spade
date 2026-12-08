/**
 * The Gravedigger's effects (P3-SP-T03; the hooks: `kit.view.ts`). Brain ids at the feet, `.sexton` for the sexton
 * (the family falls back to the digger's id where they share one). The tell: a grunt of cloud off the back foot (the
 * sexton: the chain's rattle, pearl motes). The glint on the blade's edge high behind his head (23 px back, 47 up on the
 * 96×56 frame), or on the lantern's cap low behind him (21 back, 4 up). The swing: the slam's arc of speed lines; the
 * sweep's low streak. The strike: the slam's burst where the blade bites (34 px ahead: cloud thrown both ways, earth and
 * ink, a ring, a kick of the camera); the sweep's lantern sparks and pearl light skimming the floor. Stuck: earth
 * crumbs as he tugs; the wrench: clods thrown up. Footfalls: a breath of cloud. Struck: ink and a star. Death: he falls
 * in a heap: dust, ink, the soul.
 */
import { registerVfx } from '../../../../phaser/vfx.ts';
import { BRONZE, dust, EARTH, flash, fwd, glint, groundBurst, INK, PALE, PEARL, PEARL_LIGHT, soul, spatter, streak, UP } from './kit.view.ts';

const BLADE = { x: 34, y: 1 };

registerVfx('spades.gravedigger.tell', (fx, x, y, dir) => {
  dust(fx, x - dir * 8, y, -dir, 2, 0.8);
  fx.burst(x - dir * 6, y - 1, { n: 3, ramp: EARTH, speed: [20, 50], angle: UP + dir * 0.6, spread: 0.8, life: [0.25, 0.4], g: 420, sizes: [[1, 1]], lit: true });
});
registerVfx('spades.gravedigger.tell.sexton', (fx, x, y, dir) => {
  dust(fx, x - dir * 6, y, -dir, 1, 0.6);
  fx.burst(x + dir * 14, y - 24, { n: 3, ramp: PEARL, speed: [8, 20], angle: UP, spread: 1.2, life: [0.4, 0.7], drag: 2, glow: 1, flicker: 10, sizes: [[1, 1]] });
});

registerVfx('spades.gravedigger.glint', (fx, x, y, dir) => glint(fx, x - dir * 23, y - 47, 5));
registerVfx('spades.gravedigger.glint.sexton', (fx, x, y, dir) => glint(fx, x - dir * 21, y - 4, 4));

/** The slam's swing (at the feet): an arc of speed lines from over his head down to the front. */
registerVfx('spades.gravedigger.swing', (fx, x, y, dir) => {
  fx.lines(x + dir * 14, y - 30, 4, 10, 22, PALE, 0.08, fwd(dir) - dir * 0.9, 0.6);
});
/** The sweep's swing: a low streak along the floor in front. */
registerVfx('spades.gravedigger.swing.sexton', (fx, x, y, dir) => streak(fx, x + dir * 24, y - 6, fwd(dir), 34, PEARL_LIGHT));

/** The slam lands (at the feet): the blade bites the cloud 34 px ahead. */
registerVfx('spades.gravedigger.strike', (fx, x, y, dir) => {
  const bx = x + dir * BLADE.x;
  groundBurst(fx, bx, y - BLADE.y, 1.2);
  fx.light(bx, y - 4, 22, PEARL_LIGHT, 0.12);
  fx.juice.kick(0, 2);
});
/** The sweep skims the floor: bronze sparks off the lantern, a pale streak and a pool of pearl light. */
registerVfx('spades.gravedigger.strike.sexton', (fx, x, y, dir) => {
  const lx = x + dir * 30;
  flash(fx, lx, y - 5, 4, 0.08, [0xffffff, PEARL_LIGHT, 0xc48a45]);
  fx.burst(lx, y - 4, { n: 6, ramp: BRONZE, speed: [60, 140], angle: fwd(dir) - dir * 0.3, spread: 0.8, life: [0.15, 0.35], drag: 4, streak: 0.02, glow: 1 });
  dust(fx, lx - dir * 6, y, dir, 3, 1.2);
  fx.light(lx, y - 5, 24, PEARL_LIGHT, 0.16);
  fx.juice.kick(Math.sign(dir || 1), 0);
});

/** Stuck: crumbs of earth and cloud as he tugs at the haft. */
registerVfx('spades.gravedigger.tug', (fx, x, y, dir) => {
  fx.burst(x + dir * (BLADE.x - 2), y - 1, { n: 3, ramp: EARTH, speed: [20, 50], angle: UP, spread: 1, life: [0.25, 0.45], g: 400, sizes: [[1, 1]], lit: true });
});
/** The wrench: clods thrown up as the blade tears free. */
registerVfx('spades.gravedigger.wrench', (fx, x, y, dir) => {
  const bx = x + dir * (BLADE.x - 2);
  fx.burst(bx, y - 2, { n: 7, ramp: EARTH, speed: [50, 120], angle: UP - dir * 0.4, spread: 1, life: [0.35, 0.6], g: 480, bounce: 0.3, sizes: [[1, 1], [2, 1]], lit: true });
  dust(fx, bx, y, -dir, 2, 1);
});

/** A heavy footfall: a breath of cloud either side of the foot. */
registerVfx('spades.gravedigger.step', (fx, x, y, dir) => {
  dust(fx, x + dir * 3, y, dir, 1, 0.5);
  dust(fx, x - dir * 3, y, -dir, 1, 0.4);
});

/** Struck (the cue 16 px up, his chest): a star, ink thrown away from Nil, a scrap of coat. */
registerVfx('cue.enemy.gravedigger.hurt', (fx, x, y, dir) => {
  const away = fwd(-dir);
  fx.star(x, y, 3, 0xffffff, 0.07);
  spatter(fx, x, y, 5, away - dir * 0.3, 1, 0.9);
  fx.burst(x, y, { n: 2, ramp: INK, speed: [30, 70], angle: away, spread: 1, life: [0.5, 0.8], g: 160, drag: 2, wobble: 3, sizes: [[2, 1]], lit: true });
});

/** Death (at his middle): a pale flash, ink and coat scraps, the cloud thrown up where he falls, the soul. */
registerVfx('enemy.gravedigger', (fx, x, y, dir) => {
  flash(fx, x, y, 7, 0.1);
  spatter(fx, x, y, 8, UP, 2, 1);
  dust(fx, x + dir * 10, y + 14, dir, 3, 1.2);
  dust(fx, x - dir * 4, y + 14, -dir, 2, 0.8);
  soul(fx, x, y - 10);
  fx.light(x, y, 28, PEARL_LIGHT, 0.14);
});
