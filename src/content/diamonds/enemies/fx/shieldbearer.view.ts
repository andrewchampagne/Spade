/**
 * The Shieldbearer's effects (P3-DI-T28; the hooks: `kit.view.ts`). The tell: he digs in behind the shield (grit at
 * his feet) and the lozenge on its face catches the light. The release (the brain's presentational vfx, by variant):
 * the tower's bash shoves the air off the shield's face with dust from the back foot; the pike's thrust drives a
 * streak along the shaft to its 55-px reach at chest height, sparks shed off the point. The shove landing thuds on the
 * shield; a blocked hit clangs sparks back at Nil; a struck man sheds sparks and mail away from Nil; he dies in a
 * clatter of plate, scraps of his tabard, the dust of the shield's fall, a soul rising. Offsets follow its sheet
 * (80×44, the body on x 22, the soles on row 43): the tower's lozenge 8 px ahead and 18 up, the kite's 6 and 21.
 */
import { registerVfx } from '../../../../phaser/vfx.ts';
import { AZURE, clatter, CRIMSON, dust, flash, fwd, GILT, glint, PALE, PLATE, ROSE_LIGHT, soul, sparks, STEEL, streak, UP } from './kit.view.ts';

/** The tell (the cue 16 px over his feet): grit as he plants, the lozenge's glint. */
registerVfx('cue.enemy.shieldbearer.tell', (fx, x, y0, dir) => {
  const feet = y0 + 16;
  dust(fx, x - dir * 3, feet, -dir, 2, 0.6);
  glint(fx, x + dir * 8, feet - 19, 4);
});

/** The tower's bash: speed lines off the shield's face, air and grit shoved forward, dust from the back foot. */
registerVfx('diamonds.shieldbearer.bash', (fx, x, y, dir) => {
  const ex = x + dir * 16;
  fx.lines(ex, y - 18, 4, 6, 14, PALE, 0.08, fwd(-dir), 0.5);
  fx.burst(ex + dir * 2, y - 18, { n: 6, ramp: STEEL, speed: [40, 90], angle: fwd(dir), spread: 1.4, life: [0.12, 0.25], drag: 5, glow: 1, sizes: [[1, 1]] });
  dust(fx, x - dir * 4, y, -dir, 3, 1);
  fx.juice.kick(dir > 0 ? 1 : -1, 0);
});

/** The pike's thrust: the streak along the shaft, sparks off the point at its reach, dust from the back foot. */
registerVfx('diamonds.shieldbearer.thrust', (fx, x, y, dir) => {
  const tip = 55;
  const ty = y - 18;
  const px = x + dir * tip;
  streak(fx, x + dir * tip * 0.6, ty, fwd(dir), tip * 0.8);
  sparks(fx, px, ty, fwd(dir), 4, 0.7, 0.5);
  dust(fx, x - dir * 4, y, -dir, 2, 0.8);
  fx.light(px, ty, 14, ROSE_LIGHT, 0.08);
  fx.juice.kick(dir > 0 ? 1 : -1, 0);
});

/** The shove lands (the cue at the shield's face): a heavy thud, a ring, gilt chips. */
registerVfx('cue.enemy.shieldbearer.impact', (fx, x, y, dir) => {
  flash(fx, x, y, 6, 0.1);
  fx.ring(x, y, 3, 16, 0xb8c2cf, 0.18);
  fx.burst(x, y, { n: 6, ramp: GILT, speed: [60, 150], angle: fwd(dir), spread: 1.2, life: [0.2, 0.4], drag: 3, glow: 1, sizes: [[1, 1]] });
  fx.juice.rumble(0.3, 0.3, 90);
});

/** A blocked hit (the cue at the shield's face): a clang star, sparks flung back at Nil, a gold ring. */
registerVfx('cue.enemy.shieldbearer.block', (fx, x, y, dir) => {
  fx.star(x, y, 4, 0xffffff, 0.08);
  sparks(fx, x, y, fwd(dir), 7, 0.9, 1.0);
  fx.ring(x, y, 2, 10, 0xe3b440, 0.12);
});

/** Struck (from behind or on the helm; the cue 16 px up): a star, sparks and mail rings away from Nil. */
registerVfx('cue.enemy.shieldbearer.hurt', (fx, x, y, dir) => {
  const away = fwd(-dir);
  fx.star(x, y, 3, 0xffffff, 0.07);
  sparks(fx, x, y, away, 5, 0.7, 1.1);
  fx.burst(x, y, { n: 5, ramp: PLATE, speed: [50, 120], angle: away + dir * 0.6, spread: 1.2, life: [0.4, 0.8], g: 520, drag: 0.8, bounce: 0.45, sizes: [[1, 1]], lit: true });
});

/** Death (at his middle): a warm flash, plate clattering off, tabard scraps, the shield's fall raising dust, the soul. */
registerVfx('enemy.shieldbearer', (fx, x, y, dir) => {
  flash(fx, x, y, 9, 0.12);
  clatter(fx, x, y, 10, 1);
  fx.burst(x, y, { n: 4, ramps: [AZURE, GILT, CRIMSON], speed: [30, 80], angle: UP, spread: 1.6, life: [0.7, 1.1], g: 120, drag: 2, wobble: 3, sizes: [[2, 1], [1, 1]], lit: true });
  dust(fx, x + dir * 12, y + 18, dir, 3, 0.8);
  soul(fx, x, y - 8);
  fx.light(x, y, 34, ROSE_LIGHT, 0.2);
  fx.juice.rumble(0.3, 0.35, 90);
});
