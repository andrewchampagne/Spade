/**
 * The Quartz Hulk's attack effects (P3-AN-T06; the hooks: `kit.ts`). The tell flashes its crown; the windup's slam
 * cracks the floor (a shock along the ground, stone chips, a dust skirt, crystal grit); then light gathers into the
 * crown until it charges. The charge bursts off in dust; every fist strike pounds grit and dust out behind it, the hind
 * feet kick, and the crown sheds glitter. A skid sprays sparks and grinds dust ahead of its fists. The wall crash is the
 * big one: a hot flash, a shock ring, shards of quartz and stone, glitter, a dust wall; dazed motes circle its head
 * through the stun. The crown's thrown shards trail glitter and burst on landing; it dies in a crumble of stone and
 * quartz with its light rising.
 */
import { chips, motes, puff, registerVfx, type Fx } from '../vfx.ts';
import { converge, CRYSTAL, CYAN, DEEP, flash, GEODE, GLINT, rnd, SMOKE, SPORE, STONE, UP, VIOLET, type ShotTrail } from './kit.ts';

/** A hot disc that shrinks out (no star: these sit inside a shock ring, and a ring round a star reads as a crosshair). */
function hot(fx: Fx, x: number, y: number, r: number, life = 0.12): void {
  fx.burst(x, y, { n: 1, ramp: [0xffffff, GLINT, VIOLET, DEEP], speed: [0, 0], life: [life, life], shape: 'puff', radius: [r, 2], additive: true });
}

/** Dust rolling out along the floor both ways from (x, y). */
function dustSkirt(fx: Fx, x: number, y: number, power: number, bias = 0): void {
  for (const side of [-1, 1]) {
    const k = 1 + side * bias;
    puff(fx, x + side * 4, y - 3, side * 50 * power * k, -8, 3, 8 + 3 * power, 0.7, SMOKE);
    puff(fx, x + side * 9, y - 2, side * 28 * power * k, -4, 2, 6 + 2 * power, 0.6, SMOKE);
  }
}

/** The tell: a cold flash on the crown as it rears (the cue sits at its feet; the crown is ≈ 2.8 tiles up). */
registerVfx('cue.enemy.quartz-hulk.tell', (fx, x, y) => {
  const cy = y + 16 - 46;
  fx.star(x, cy, 4, GLINT, 0.1);
  fx.burst(x, cy, { n: 6, ramp: CRYSTAL, cool: 0.3, speed: [20, 50], angle: UP, spread: 1.8, life: [0.3, 0.6], g: -20, drag: 2, shape: 'mote', glow: 1, flicker: 8 });
  fx.light(x, cy, 30, VIOLET, 0.25);
});

/** The windup's slam: the floor cracks under the fist. */
registerVfx('quartz-hulk.stomp', (fx, x, y, dir) => {
  hot(fx, x, y - 3, 7, 0.1);
  fx.shock(x, y - 1, 26, VIOLET, 0.3, 260);
  // Cracks racing along the floor, both ways.
  for (const side of [-1, 1]) fx.burst(x + side * 3, y - 1, { n: 3, ramp: CRYSTAL, cool: 0.2, speed: [160, 240], angle: side > 0 ? 0 : Math.PI, spread: 0.06, life: [0.1, 0.16], drag: 6, streak: 0.05, glow: 1 });
  chips(fx, x, y - 2, 10, STONE, 1.2);
  chips(fx, x, y - 2, 6, GEODE, 1, UP + dir * 0.3, Math.PI * 0.9, false);
  dustSkirt(fx, x, y, 1);
  fx.light(x, y - 4, 40, VIOLET, 0.25);
  fx.juice.kick(0, 2);
  fx.juice.trauma(0.12);
  fx.juice.rumble(0.45, 0.4, 110);
});

/** The crown gathering light toward the charge (`dir` carries the progress 0–1). */
registerVfx('quartz-hulk.gather', (fx, x, y, k) => {
  converge(fx, x, y, 2 + Math.round(4 * k), 24 - 8 * k, 0.28, CRYSTAL, { cool: 0.5 - 0.4 * k });
  if (k > 0.4) fx.star(x, y - 6, 2 + Math.round(3 * k), k > 0.8 ? GLINT : VIOLET, 0.08);
  if (k > 0.75) fx.burst(x, y, { n: 2, ramp: CRYSTAL, speed: [30, 70], angle: UP, spread: 1.2, life: [0.15, 0.3], drag: 4, streak: 0.02, glow: 1 });
});

/** The charge bursts off: dust thrown back from its feet, a streak of grit (the cue at its feet; `dir` its way). */
registerVfx('cue.enemy.quartz-hulk.attack', (fx, x, y, dir) => {
  const fy = y + 16;
  puff(fx, x - dir * 12, fy - 3, -dir * 70, -10, 3, 11, 0.7, SMOKE);
  puff(fx, x - dir * 4, fy - 2, -dir * 40, -6, 3, 8, 0.6, SMOKE);
  fx.burst(x - dir * 8, fy - 2, { n: 12, ramp: STONE, speed: [90, 200], angle: dir > 0 ? Math.PI + 0.35 : -0.35, spread: 0.6, life: [0.3, 0.6], g: 520, drag: 1, bounce: 0.3, lit: true });
  fx.lines(x + dir * 8, fy - 20, 5, 10, 26, GLINT, 0.12, dir > 0 ? Math.PI : 0, 0.5);
  fx.juice.kick(dir > 0 ? -2 : 2, 0);
});

/** A fist strike in the gallop: grit and dust thrown back, a crack of crystal light. */
registerVfx('quartz-hulk.pound', (fx, x, y, dir) => {
  const back = dir > 0 ? Math.PI : 0;
  fx.star(x, y - 2, 3, VIOLET, 0.06);
  fx.burst(x, y - 1, { n: 8, ramp: STONE, speed: [70, 180], angle: back - dir * 0.6, spread: 0.7, life: [0.3, 0.6], g: 560, drag: 1, bounce: 0.35, sizes: [[1, 1], [2, 1]], lit: true });
  fx.burst(x, y - 2, { n: 5, ramp: CRYSTAL, cool: 0.3, speed: [60, 150], angle: back - dir * 0.8, spread: 0.8, life: [0.25, 0.5], g: 420, drag: 1.5, bounce: 0.4, glow: 1, flicker: 9 });
  puff(fx, x - dir * 3, y - 3, -dir * 46, -10, 2, 8, 0.55, SMOKE);
  fx.light(x, y - 4, 26, VIOLET, 0.12);
  fx.juice.kick(0, 1);
  fx.juice.rumble(0.3, 0.2, 60);
});

/** The hind feet land: a lighter kick of dust. */
registerVfx('quartz-hulk.kick', (fx, x, y, dir) => {
  puff(fx, x, y - 2, -dir * 34, -6, 2, 6, 0.5, SMOKE);
  fx.burst(x, y - 1, { n: 5, ramp: STONE, speed: [50, 120], angle: dir > 0 ? Math.PI + 0.5 : -0.5, spread: 0.6, life: [0.25, 0.5], g: 520, drag: 1, bounce: 0.3, lit: true });
});

/** The crown sheds glitter as it charges. */
registerVfx('quartz-hulk.trail', (fx, x, y, dir) => {
  fx.burst(x + rnd(-6, 6), y + rnd(-4, 8), { n: 2, ramp: CRYSTAL, cool: 0.4, speed: [10, 40], angle: dir > 0 ? Math.PI : 0, spread: 1, life: [0.25, 0.5], g: 60, drag: 2.5, glow: 1, flicker: 10 });
});

/** The skid's first bite: sparks sprayed ahead off the knuckles, dust shoved up. */
registerVfx('quartz-hulk.skid', (fx, x, y, dir) => {
  const fwd = dir > 0 ? 0 : Math.PI;
  fx.burst(x, y - 2, { n: 12, ramp: CRYSTAL, speed: [120, 260], angle: fwd - dir * 0.35, spread: 0.6, life: [0.12, 0.28], drag: 5, streak: 0.024, glow: 1, bounce: 0.4 });
  fx.burst(x, y - 1, { n: 6, ramp: STONE, speed: [60, 140], angle: fwd - dir * 0.5, spread: 0.6, life: [0.3, 0.6], g: 520, drag: 1, bounce: 0.3, lit: true });
  puff(fx, x + dir * 4, y - 3, dir * 50, -8, 3, 9, 0.6, SMOKE);
  fx.light(x, y - 3, 26, VIOLET, 0.12);
  fx.juice.rumble(0.25, 0.4, 90);
});

/** The skid grinding to a stop. */
registerVfx('quartz-hulk.grind', (fx, x, y, dir) => {
  const fwd = dir > 0 ? 0 : Math.PI;
  fx.burst(x, y - 2, { n: 4, ramp: CRYSTAL, cool: 0.2, speed: [80, 170], angle: fwd - dir * 0.4, spread: 0.6, life: [0.1, 0.22], drag: 5, streak: 0.02, glow: 1 });
  puff(fx, x + dir * 2, y - 2, dir * 26, -6, 2, 6, 0.5, SMOKE);
});

/** The wall crash: a hot flash, a shock, quartz and stone flung back off the wall, glitter, a dust wall. */
registerVfx('quartz-hulk.crash', (fx, x, y, dir) => {
  const back = dir > 0 ? Math.PI : 0;
  const cy = y - 22;
  hot(fx, x, cy, 14, 0.14);
  fx.star(x - (dir > 0 ? 6 : -6), cy, 6, 0xffffff, 0.07);
  fx.shock(x, cy, 40, VIOLET, 0.38, 320);
  fx.lines(x - (dir > 0 ? 4 : -4), cy, 7, 10, 34, GLINT, 0.12, back, Math.PI * 0.6);
  chips(fx, x, cy, 16, GEODE, 1.6, back - dir * 0.5, Math.PI * 0.9, false);
  chips(fx, x, cy, 14, STONE, 1.4, back - dir * 0.6, Math.PI);
  fx.burst(x, cy, { n: 20, ramp: CRYSTAL, speed: [150, 340], angle: back, spread: 2, life: [0.14, 0.34], drag: 5, streak: 0.028, glow: 1, bounce: 0.3 });
  fx.burst(x, cy, { n: 14, ramp: CRYSTAL, cool: 0.35, speed: [30, 110], angle: UP, spread: 2.4, life: [0.7, 1.3], g: 120, drag: 1.6, glow: 1, flicker: 10, shape: 'mote' });
  // Dust slides down the wall and rolls out along the floor.
  for (let k = 0; k < 4; k++) puff(fx, x - dir * 2, cy + k * 6, -dir * (20 + k * 8), 6 - k * 3, 3, 8 + k, 0.8 + k * 0.08, SMOKE);
  dustSkirt(fx, x - dir * 6, y, 1.4, 0);
  fx.light(x, cy, 70, VIOLET, 0.45);
  fx.juice.kick(dir > 0 ? -3 : 3, 1);
  fx.juice.rumble(0.8, 0.7, 200);
});

/** Dazed: a couple of motes circling over its head. */
registerVfx('quartz-hulk.daze', (fx, x, y) => {
  for (const s of [-1, 1]) {
    fx.burst(x + s * 6, y, { n: 1, ramp: [GLINT, CYAN, VIOLET], speed: [26, 26], angle: s > 0 ? -Math.PI * 0.8 : -Math.PI * 0.2, spread: 0, life: [0.5, 0.5], g: 60, shape: 'mote', glow: 1, flicker: 6 });
    fx.star(x + s * 5, y - 1, 2, s > 0 ? GLINT : CYAN, 0.12);
  }
});

/** A thrown shard bursts on the floor. */
registerVfx('proj.clubs-quartz-shard', (fx, x, y) => {
  flash(fx, x, y - 1, 6, 0.1);
  chips(fx, x, y - 1, 7, GEODE, 0.9, UP, Math.PI * 1.1, false);
  fx.burst(x, y - 1, { n: 8, ramp: CRYSTAL, speed: [80, 190], angle: UP, spread: 2.2, life: [0.1, 0.24], drag: 5, streak: 0.022, glow: 1 });
  puff(fx, x, y - 2, 0, -12, 2, 5, 0.45, SMOKE);
  fx.light(x, y - 2, 22, VIOLET, 0.14);
});

/** Death: the crown shatters (glowing quartz, stone, dust) and its light rises. */
registerVfx('enemy.quartz-hulk', (fx, x, y) => {
  flash(fx, x, y - 6, 13, 0.16);
  fx.shock(x, y + 10, 34, DEEP, 0.4);
  chips(fx, x, y - 10, 18, GEODE, 1.5, UP, Math.PI * 1.1, false);
  chips(fx, x, y, 18, STONE, 1.4);
  fx.burst(x, y - 10, { n: 18, ramp: CRYSTAL, speed: [120, 280], angle: UP, spread: 2.4, life: [0.14, 0.32], drag: 5, streak: 0.026, glow: 1 });
  // Dust rolls out along the floor (its feet are 20 px under the middle) and grit sifts off the heap.
  dustSkirt(fx, x, y + 20, 1.2);
  fx.burst(x, y - 4, { n: 10, ramp: SMOKE, speed: [10, 40], angle: UP, spread: 2.2, life: [0.6, 1.1], g: 30, drag: 1.5, sizes: [[1, 1], [2, 1]], jitter: 8 });
  motes(fx, x, y - 8, 10, CRYSTAL, 26, 14);
  motes(fx, x, y - 4, 5, SPORE, 22, 10);
  fx.light(x, y - 6, 76, VIOLET, 0.6);
  fx.juice.kick(0, 2);
  fx.juice.trauma(0.22);
  fx.juice.rumble(0.6, 0.6, 200);
});

export const TRAILS: Readonly<Record<string, ShotTrail>> = {
  'clubs-quartz-shard': {
    every: 0.03,
    fn: (fx, x, y, vx, vy, k) => {
      fx.burst(x, y, { n: 1, ramp: CRYSTAL, cool: 0.35, speed: [4, 16], angle: Math.atan2(-vy, -vx), spread: 1, life: [0.2, 0.4], g: 60, drag: 2, glow: 1, flicker: 10, jitter: 1 });
      if (k % 4 === 0) fx.burst(x, y, { n: 1, ramp: GEODE, speed: [0, 6], life: [0.3, 0.5], g: 40, shape: 'mote', glow: 1 });
    },
  },
};
