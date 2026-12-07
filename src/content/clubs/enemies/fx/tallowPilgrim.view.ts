/**
 * The Tallow Pilgrim's effects (P3-CL-T25; the hooks: `../fx.view.ts`). He sheds wax drops off his fingertips as he
 * shuffles and through the windup (`clubs.tallow.drip`); the tell crackles sparks off his wicks; at the glint they
 * flare (`clubs.tallow.flare`); he melts in a low splash of wax (`clubs.tallow.melt`); the slide sets off with a wet
 * rush, trails droplets and sparks streaming back (`clubs.tallow.trail`) and slaps to rest in a forward splash
 * (`clubs.tallow.stop`); wax is drawn up into him as he reforms (`clubs.tallow.reform`). A side swing through the
 * puddle splashes wax away from Nil (`clubs.tallow.splash`); a hit sheds wax and makes the flames gutter; he dies in
 * a melt of wax, the guttered wicks smoking. Small and warm: amber wax, pale sparks, thin smoke.
 * Places (px from the feet, facing right; `clubs-tallow-pilgrim.grid.ts`): the hand's fingertips 8 ahead and 8 up,
 * the crown's wicks 4 ahead and 30 up, the puddle ±12 about the feet, 4 up, its lip 13 ahead.
 */
import { registerVfx, type Fx } from '../../../../phaser/vfx.ts';
import { AMBER, converge, GLINT, haze, rnd, SMOKE, UP, wisp } from '../../../../phaser/enemyFx/kit.ts';

const HAND = { x: 8, y: 8 } as const;
const CROWN = { x: 4, y: 30 } as const;
/** Molten wax: pale → amber; it cools to a deep orange and settles (no brown tail: it reads as grit in the dark). */
const WAX = [AMBER[1], AMBER[2], AMBER[3]] as const;
/** Wick sparks: white-hot → glint → amber, winking out. */
const SPARK = [0xffffff, GLINT, AMBER[1], AMBER[2]] as const;
const fwd = (dir: number): number => (dir >= 0 ? 0 : Math.PI);

/** A warm disc that shrinks out (no star in it). */
function bloom(fx: Fx, x: number, y: number, r: number, life = 0.1): void {
  fx.burst(x, y, { n: 1, ramp: [0xffffff, GLINT, AMBER[1], AMBER[2]], speed: [0, 0], life: [life, life], shape: 'puff', radius: [r, 1], additive: true });
}

/** Wax drops thrown from (x, y) along `angle`: they arc, splat on the floor and settle. */
function splash(fx: Fx, x: number, y: number, n: number, angle: number, spread: number, power = 1): void {
  fx.burst(x, y, { n, ramp: WAX, cool: 0.3, speed: [40 * power, 110 * power], angle, spread, life: [0.45, 0.8], g: 520, drag: 0.6, bounce: 0.2, sizes: [[1, 1], [2, 1], [1, 2]] });
}

/** Sparks crackling up off the wicks. */
function crackle(fx: Fx, x: number, y: number, n: number, power = 1): void {
  fx.burst(x, y, { n, ramp: SPARK, speed: [20 * power, 55 * power], angle: UP, spread: 1, life: [0.2, 0.42], g: -20, drag: 2, glow: 1, flicker: 10, sizes: [[1, 1]] });
}

/** A drop of wax falls from his fingertips and splats. */
registerVfx('clubs.tallow.drip', (fx, x, y, dir) => {
  fx.burst(x + dir * HAND.x, y - HAND.y, { n: 1, ramp: WAX, speed: [4, 10], angle: Math.PI / 2, spread: 0.3, life: [0.6, 0.9], g: 320, bounce: 0.15, sizes: [[1, 2]] });
});

/** The tell (the cue 16 px over his feet): the wicks crackle and their light swells. */
registerVfx('cue.enemy.tallow-pilgrim.tell', (fx, x, y0, dir) => {
  const cy = y0 + 16 - CROWN.y;
  crackle(fx, x + dir * CROWN.x, cy - 3, 4);
  fx.light(x + dir * CROWN.x, cy, 30, AMBER[2], 0.22);
});

/** The flare at the glint: a hot bloom on the crown, a spray of sparks, a flash of candlelight. */
registerVfx('clubs.tallow.flare', (fx, x, y, dir) => {
  const cx = x + dir * CROWN.x;
  const cy = y - CROWN.y + 4;
  bloom(fx, cx, cy - 3, 5, 0.12);
  crackle(fx, cx, cy - 4, 7, 1.4);
  fx.light(cx, cy, 44, AMBER[3], 0.2);
});

/** He melts (at his feet): a low splash of wax both ways, a breath of smoke off the sinking wicks. */
registerVfx('clubs.tallow.melt', (fx, x, y, dir) => {
  for (const s of [-1, 1]) splash(fx, x + s * 6, y - 3, 4, UP + s * 1.05, 0.5, 0.8);
  wisp(fx, x + dir * 3, y - 16, 3, -dir);
  fx.light(x, y - 6, 30, AMBER[2], 0.25);
});

/** The slide sets off (the cue 3 px over his feet, `dir` toward Nil): a wet rush, speed lines along the floor. */
registerVfx('cue.enemy.tallow-pilgrim.attack', (fx, x, y0, dir) => {
  const y = y0 + 3;
  fx.lines(x - dir * 6, y - 3, 3, 4, 16, AMBER[3], 0.1, fwd(-dir), 0.3);
  splash(fx, x - dir * 10, y - 2, 4, fwd(-dir) - dir * 0.5, 0.5, 0.9);
});

/** Sliding (every few ticks): droplets thrown off the smear behind it, now and then a spark streaming off a wick. */
registerVfx('clubs.tallow.trail', (fx, x, y, dir) => {
  fx.burst(x - dir * rnd(10, 15), y - 2, { n: 1, ramp: WAX, cool: 0.4, speed: [20, 60], angle: UP - dir * 0.9, spread: 0.6, life: [0.3, 0.55], g: 480, bounce: 0.15, sizes: [[1, 1]] });
  if (Math.random() < 0.35) fx.burst(x + dir * 3, y - 10, { n: 1, ramp: SPARK, speed: [20, 45], angle: fwd(-dir) - dir * 0.4, spread: 0.4, life: [0.15, 0.3], drag: 2, glow: 1, flicker: 10, sizes: [[1, 1]] });
});

/** The slide slaps to rest: wax splashes forward off its lip, a little smoke, a warm flash low on the floor. */
registerVfx('clubs.tallow.stop', (fx, x, y, dir) => {
  const lx = x + dir * 13;
  splash(fx, lx, y - 3, 7, UP + dir * 0.7, 0.7, 1.1);
  bloom(fx, lx, y - 3, 4, 0.1);
  fx.light(lx, y - 4, 30, AMBER[2], 0.2);
});

/** The reform: wax drawn up into him from the pool, the flames catching again. */
registerVfx('clubs.tallow.reform', (fx, x, y, dir) => {
  converge(fx, x, y - 12, 6, 14, 0.4, WAX, { shape: 'bit', sizes: [[1, 1]], glow: 0 });
  crackle(fx, x + dir * 3, y - 14, 2, 0.6);
  fx.light(x, y - 10, 26, AMBER[2], 0.18);
});

/** A side swing passes through the puddle (`dir` away from Nil): wax splashes up and away; no hit spark. */
registerVfx('clubs.tallow.splash', (fx, x, y, dir) => {
  splash(fx, x + dir * 2, y - 4, 8, UP + dir * 0.55, 0.8, 1.1);
  fx.burst(x, y - 3, { n: 3, ramp: [0xffffff, AMBER[3]], speed: [30, 70], angle: UP + dir * 0.4, spread: 0.6, life: [0.1, 0.2], drag: 4, streak: 0.016, sizes: [[1, 1]] });
});

/** Struck (the cue 16 px over his feet): wax chips away from Nil, the flames gutter in a twist of smoke. */
registerVfx('cue.enemy.tallow-pilgrim.hurt', (fx, x, y0, dir) => {
  const away = fwd(-dir);
  splash(fx, x, y0 + 2, 5, away + (dir > 0 ? 0.6 : -0.6), 0.8, 1);
  wisp(fx, x + CROWN.x * (dir > 0 ? -1 : 1), y0 + 16 - CROWN.y, 2, -dir);
});

/** Death (his middle, 14 px over his feet): he melts away in wax; his wicks gutter out, three threads of smoke rising. */
registerVfx('enemy.tallow-pilgrim.death', (fx, x, y, dir) => {
  const feet = y + 14;
  bloom(fx, x + dir * CROWN.x, feet - CROWN.y + 4, 6, 0.14);
  crackle(fx, x + dir * CROWN.x, feet - CROWN.y + 2, 6, 1.2);
  for (const s of [-1, 1]) splash(fx, x + s * 5, feet - 4, 5, UP + s * 0.9, 0.7, 0.9);
  for (const dx of [-2, 1, 4]) wisp(fx, x + dir * dx, feet - 8, 3, -dir * 0.4);
  haze(fx, x, feet - 10, 6, { ramp: SMOKE, speed: [6, 16], angle: UP, spread: 0.8, life: [1.2, 1.8], g: -8, drag: 1.2, wobble: 1, jitter: 4 });
  fx.light(x, feet - 10, 40, AMBER[2], 0.3);
  fx.juice.rumble(0.15, 0.3, 70);
});
