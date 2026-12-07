/**
 * The Ballista's effects (P3-DI-T28; the hooks: `kit.view.ts`). The tell (the crank starts): the ratchet's pawl
 * clicks at the windlass, a scuff of dust at the crewman's feet. The glint on the bolt's tip at the windup's last frame
 * (the brain's `diamonds.ballista.glint`, at the tip). The release (the brain's `diamonds.<variant>.loose[High]`, at
 * the feet): the bow's slap (a hot flash at its grip, the string's twang as lines up and down it, a ring at the mouth),
 * dust blown back off the wheels as the engine recoils, splinters off the oak frame (sparks off the repeater's iron).
 * A stuck bolt (the `stick` cue at the wall's face): a thud of grit, stone chips and a few sparks. Struck: oak chips
 * away from Nil. Death (at the engine's middle): the frame bursts in oak and iron, dust, the crewman's soul. Offsets
 * follow its sheet (64×44, the body on the frame's centre, the wheels on row 43): the bow's grip 10 px ahead, the lower
 * rack 12 px up, the upper 28, the mouth 16 ahead, the windlass 11.5 behind and 15.5 up, the rear wheel 8 behind.
 */
import { registerVfx, type Fx } from '../../../../phaser/vfx.ts';
import { clatter, dust, flash, fwd, glint, OAK, PALE, PLATE, ROSE_LIGHT, soul, sparks, STEEL, UP } from './kit.view.ts';

const GRIP = 10;
const MOUTH = 16;
const RACK = { low: 12, high: 28 } as const;
const WINDLASS = { x: -11.5, y: 15.5 } as const;

/** The loose: the bow slaps forward, the string twangs, the engine kicks back on its wheels, the frame splinters. */
function release(fx: Fx, x: number, feet: number, dir: number, rack: number, iron: boolean): void {
  const gx = x + dir * GRIP;
  const y = feet - rack;
  flash(fx, gx + dir * 2, y, 5, 0.07, [0xffffff, 0xfff4c8, PALE]);
  fx.lines(gx - dir, y - 2, 3, 2, 9, PALE, 0.07, UP, 0.3);
  fx.lines(gx - dir, y + 2, 3, 2, 8, PALE, 0.07, -UP, 0.3);
  fx.ring(x + dir * MOUTH, y, 2, 9, PALE, 0.1);
  dust(fx, x - dir * 8, feet, -dir, 3, 1.1);
  dust(fx, x + dir * 8, feet, -dir, 1, 0.7);
  if (iron) sparks(fx, gx, y, UP - dir * 0.6, 4, 0.55, 1);
  else fx.burst(gx, y, { n: 5, ramp: OAK, speed: [40, 110], angle: UP - dir * 0.5, spread: 1.3, life: [0.35, 0.7], g: 480, drag: 0.8, bounce: 0.4, sizes: [[2, 1], [1, 1]], lit: true });
  fx.light(gx, y, 18, ROSE_LIGHT, 0.1);
  fx.juice.kick(-Math.sign(dir || 1), 0);
}

/** The tell (the cue 16 px over the feet): the pawl clicks on the ratchet, the crewman's feet scuff. */
registerVfx('cue.enemy.ballista.tell', (fx, x, y0, dir) => {
  const feet = y0 + 16;
  const wx = x + dir * WINDLASS.x;
  fx.burst(wx, feet - WINDLASS.y, { n: 3, ramp: STEEL, speed: [20, 50], angle: UP, spread: 1.4, life: [0.12, 0.22], drag: 4, glow: 1, sizes: [[1, 1]] });
  dust(fx, wx - dir * 4, feet, -dir, 1, 0.6);
});

/** The glint on the bolt's tip (the windup's last frame; the event is at the tip). */
registerVfx('diamonds.ballista.glint', (fx, x, y) => glint(fx, x, y, 5));

registerVfx('diamonds.ballista.loose', (fx, x, y, dir) => release(fx, x, y, dir, RACK.low, false));
registerVfx('diamonds.repeater.loose', (fx, x, y, dir) => release(fx, x, y, dir, RACK.low, true));
registerVfx('diamonds.repeater.looseHigh', (fx, x, y, dir) => release(fx, x, y, dir, RACK.high, true));

/** A bolt sticks in the wall (the cue at its face): a thud of grit and stone chips, a few sparks off the head. */
registerVfx('cue.enemy.ballista.stick', (fx, x, y) => {
  flash(fx, x, y, 4, 0.06);
  fx.burst(x, y, { n: 6, ramp: fx.ground, speed: [40, 100], angle: UP, spread: 2.6, life: [0.3, 0.6], g: 460, bounce: 0.35, sizes: [[1, 1], [2, 1]], lit: true });
  sparks(fx, x, y, UP, 4, 0.6, 2.2);
  dust(fx, x, y + 3, 1, 1, 0.5);
  dust(fx, x, y + 3, -1, 1, 0.5);
});

/** Struck (the cue 16 px up): a star, oak chips and a spark away from Nil. */
registerVfx('cue.enemy.ballista.hurt', (fx, x, y, dir) => {
  const away = fwd(-dir);
  fx.star(x, y + 4, 3, 0xffffff, 0.07);
  fx.burst(x, y + 4, { n: 4, ramp: OAK, speed: [50, 120], angle: away, spread: 1, life: [0.3, 0.55], g: 480, drag: 0.8, bounce: 0.4, sizes: [[2, 1], [1, 1]], lit: true });
  sparks(fx, x, y + 4, away, 2, 0.6, 1);
});

/** Death (at the engine's middle): the frame bursts in oak and iron, dust off the wheels, the crewman's soul. */
registerVfx('enemy.ballista', (fx, x, y, dir) => {
  flash(fx, x, y, 9, 0.1);
  fx.burst(x, y, { n: 10, ramp: OAK, speed: [50, 140], angle: UP, spread: 2.2, life: [0.5, 1], g: 480, drag: 0.6, bounce: 0.4, sizes: [[2, 1], [1, 2], [1, 1]], lit: true });
  clatter(fx, x, y, 6, 0.9);
  fx.burst(x, y, { n: 3, ramp: PLATE, speed: [60, 120], angle: UP, spread: 1.6, life: [0.4, 0.8], g: 500, bounce: 0.4, sizes: [[1, 1]], lit: true });
  dust(fx, x + dir * 8, y + 12, dir, 2, 0.9);
  dust(fx, x - dir * 8, y + 12, -dir, 2, 0.9);
  soul(fx, x - dir * 14, y - 6);
  fx.light(x, y, 32, ROSE_LIGHT, 0.16);
  fx.juice.rumble(0.25, 0.3, 80);
});
