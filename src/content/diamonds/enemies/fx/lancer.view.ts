/**
 * The Lancer Knight's effects (P3-DI-T28; the hooks: `kit.view.ts`). The tell: the horse paws (dust and grit at its
 * forehooves); the glint on the couched point at the windup's (and the wheel's) last frame. The launch (the `attack`
 * cue): dust blown back off the hind hooves and the lance's smear driven along its line to the point. The gallop (the
 * brain's `diamonds.lancer.gallop`, every few ticks): hoof dust kicked back and speed lines off the point. The embed
 * (the `impact` cue at the point): a hot flash, sparks flung back off the wall, stone grit and oak splinters, a thud.
 * The halt: a skid of dust off the hooves. A struck knight sheds sparks and plate away from Nil; he dies in a clatter,
 * scraps of the caparison, the dust of the horse's fall, a soul rising. Offsets follow its sheet (96×76, the body on
 * the frame's centre, the hooves on row 75): the couched point 46 px ahead and 26 up, the forehooves 14 ahead, the
 * hind 12 behind.
 */
import { registerVfx } from '../../../../phaser/vfx.ts';
import { AZURE, clatter, CRIMSON, dust, flash, fwd, GILT, glint, OAK, PALE, ROSE_LIGHT, soul, sparks, STEEL, streak, UP } from './kit.view.ts';

const POINT = { x: 46, y: 26 } as const;

/** The tell (the cue 16 px over the hooves): the horse paws the ground and snorts grit. */
registerVfx('cue.enemy.lancer-knight.tell', (fx, x, y0, dir) => {
  const feet = y0 + 16;
  dust(fx, x + dir * 15, feet, dir, 2, 0.7);
  fx.burst(x + dir * 15, feet - 1, { n: 4, ramp: fx.ground, speed: [30, 70], angle: UP + dir * 0.4, spread: 0.8, life: [0.3, 0.5], g: 420, sizes: [[1, 1]], lit: true });
});

/** The glint on the couched point (the windup's and the wheel's last frame). */
registerVfx('diamonds.lancer.glint', (fx, x, y, dir) => glint(fx, x + dir * POINT.x, y - POINT.y, 5));

/** The launch (the cue 24 px up): dust thrown back off the hind hooves, the lance's smear along its line. */
registerVfx('cue.enemy.lancer-knight.attack', (fx, x, y0, dir) => {
  const feet = y0 + 24;
  dust(fx, x - dir * 12, feet, -dir, 4, 1.4);
  fx.burst(x - dir * 12, feet - 1, { n: 6, ramp: fx.ground, speed: [50, 120], angle: fwd(-dir) - dir * 0.5, spread: 0.7, life: [0.3, 0.55], g: 380, bounce: 0.3, sizes: [[1, 1], [2, 1]], lit: true });
  streak(fx, x + dir * (POINT.x * 0.55), feet - POINT.y, fwd(dir), POINT.x * 0.9, PALE);
  fx.juice.kick(dir > 0 ? 1 : -1, 0);
});

/** The gallop (at the hooves): dust kicked back from the hind and fore hooves, speed lines streaming off the point. */
registerVfx('diamonds.lancer.gallop', (fx, x, y, dir) => {
  dust(fx, x - dir * 12, y, -dir, 2, 1.1);
  dust(fx, x + dir * 12, y, -dir, 1, 0.8);
  fx.lines(x + dir * POINT.x, y - POINT.y, 3, 4, 16, PALE, 0.08, fwd(-dir), 0.3);
  fx.lines(x - dir * 18, y - 30, 2, 2, 12, 0xb8c2cf, 0.08, fwd(-dir), 0.4);
});

/** The lance embeds (the cue at the point): a hot flash, sparks flung back off the wall, stone grit, oak splinters. */
registerVfx('cue.enemy.lancer-knight.impact', (fx, x, y, dir0) => {
  // `dir` points toward Nil; the sparks fly back off the wall, opposite the charge, whichever side Nil is on.
  const back = -Math.sign(dir0 || 1);
  flash(fx, x, y, 8, 0.1);
  fx.star(x, y, 5, 0xffffff, 0.08);
  sparks(fx, x, y, fwd(back), 9, 1.1, 1.1);
  fx.burst(x, y, { n: 6, ramp: fx.ground, speed: [40, 110], angle: fwd(back), spread: 1.6, life: [0.35, 0.7], g: 460, bounce: 0.35, sizes: [[1, 1], [2, 1]], lit: true });
  fx.burst(x, y, { n: 4, ramp: OAK, speed: [50, 120], angle: UP + back * 0.6, spread: 1.2, life: [0.4, 0.8], g: 500, drag: 0.8, bounce: 0.4, sizes: [[2, 1], [1, 1]], lit: true });
  fx.ring(x, y, 3, 14, 0xb8c2cf, 0.16);
  fx.light(x, y, 22, ROSE_LIGHT, 0.12);
});

/** The halt (at the hooves): the skid, dust thrown forward off the braced hooves. */
registerVfx('diamonds.lancer.halt', (fx, x, y, dir) => {
  dust(fx, x + dir * 14, y, dir, 3, 1.2);
  dust(fx, x - dir * 8, y, dir, 2, 0.8);
});

/** Struck (the cue 16 px up): a star, sparks and plate away from Nil. */
registerVfx('cue.enemy.lancer-knight.hurt', (fx, x, y, dir) => {
  const away = fwd(-dir);
  fx.star(x, y - 10, 3, 0xffffff, 0.07);
  sparks(fx, x, y - 10, away, 5, 0.7, 1.1);
});

/** Death (at his middle): a warm flash, plate clattering, caparison scraps, the horse's fall raising dust, the soul. */
registerVfx('enemy.lancer-knight', (fx, x, y, dir) => {
  flash(fx, x, y - 6, 10, 0.12);
  clatter(fx, x, y - 6, 12, 1.1);
  fx.burst(x, y, { n: 6, ramps: [AZURE, GILT, CRIMSON], speed: [30, 90], angle: UP, spread: 1.8, life: [0.7, 1.2], g: 120, drag: 2, wobble: 3, sizes: [[2, 1], [1, 1]], lit: true });
  fx.burst(x, y, { n: 4, ramp: STEEL, speed: [60, 130], angle: UP, spread: 1.4, life: [0.15, 0.3], drag: 4, glow: 1, sizes: [[1, 1]] });
  dust(fx, x + dir * 16, y + 24, dir, 3, 1);
  dust(fx, x - dir * 12, y + 24, -dir, 3, 1);
  soul(fx, x, y - 16);
  fx.light(x, y, 40, ROSE_LIGHT, 0.2);
  fx.juice.rumble(0.35, 0.4, 100);
});
