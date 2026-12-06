/**
 * The Candlewarden's effects (P3-AN-T06; the hooks: `kit.ts`). The tell rings its shield (a glint on the rim, a bell's
 * shiver of light); the helm candle sheds embers that thicken as it coils; the thrust drives a shield-bash wave out of
 * the shield's face with sparks and a gust of dust; a shoved Nil takes a warm burst; the follow-through flings embers
 * off the swinging rim. A blocked hit flares the glass in amber light; the Maul breaks the shield in a spray of glass,
 * brass and wax, its flame snuffing into smoke. It dies with its flames guttering out.
 */
import { chips, motes, puff, RAMP, registerVfx, type Fx } from '../vfx.ts';
import { AMBER, GLINT, rnd, SMOKE, STONE, UP, type ShotTrail } from './kit.ts';

const BRASS = [0xffd98a, 0xf0a33a, 0xc26a1e, 0x7a3e12] as const;
/** The shield's glass: pale, catching the flame. */
const GLASS = [0xffffff, 0xfff4c8, 0xffd98a, 0x56679a] as const;
const WAX = [0xfff4c8, 0xffd98a, 0xf0a33a] as const;
/** Embers: they cool to ember-orange and wink out (no dark-brown tail: it reads as grit in the dark). */
const EMBER = [0xfff4c8, 0xffd98a, 0xf0a33a, 0xc26a1e] as const;

/** A hot amber disc that shrinks out (no star inside a ring: that reads as a crosshair). */
function warm(fx: Fx, x: number, y: number, r: number, life = 0.12): void {
  fx.burst(x, y, { n: 1, ramp: [0xffffff, GLINT, 0xffd98a, 0xf0a33a], speed: [0, 0], life: [life, life], shape: 'puff', radius: [r, 2], additive: true });
}

/** Embers rising off a flame. */
function embers(fx: Fx, x: number, y: number, n: number, rise = 40): void {
  fx.burst(x, y, { n, ramp: EMBER, cool: 0.3, speed: [8, 30], angle: UP, spread: 0.9, life: [0.4, 0.8], g: -rise, drag: 1.4, wobble: 2, shape: 'mote', glow: 1, flicker: 9, jitter: 1 });
}

/** The tell: the shield's rim catches a glint and shivers like a struck bell (the cue at its feet + 1 tile). */
registerVfx('cue.enemy.candlewarden.tell', (fx, x, y, dir) => {
  const gx = x + dir * 14;
  const gy = y + 16 - 30;
  fx.star(gx, gy, 4, GLINT, 0.12);
  fx.burst(gx, gy, { n: 4, ramp: AMBER, speed: [20, 50], angle: UP, spread: 1.4, life: [0.25, 0.45], drag: 3, glow: 1, flicker: 10 });
  fx.light(gx, gy, 22, 0xffd98a, 0.18);
});

/** The coil: the helm candle flares and sheds embers, more as the windup tightens (`dir` carries the progress 0–1). */
registerVfx('candlewarden.coil', (fx, x, y, k) => {
  embers(fx, x + rnd(-1, 1), y, 1 + Math.round(3 * k), 30 + 30 * k);
  if (k > 0.5) fx.burst(x, y + 1, { n: 1, ramp: AMBER, speed: [30, 60], angle: UP, spread: 0.6, life: [0.12, 0.2], drag: 3, streak: 0.02, glow: 1 });
  if (k > 0.8) fx.star(x, y + 1, 2, GLINT, 0.06);
  fx.light(x, y + 2, 14 + 10 * k, 0xffd98a, 0.1);
});

/** The thrust: a shield-bash wave out of its face, sparks off the rim, a gust of dust at its feet. */
function thrust(fx: Fx, x: number, y: number, dir: number, lit: boolean): void {
  const fwd = dir > 0 ? 0 : Math.PI;
  // The wave: a fan of short streaks and a thin pressure front, all forward.
  fx.lines(x - dir * 2, y, 6, 4, 18, lit ? 0xffd98a : 0xdfe6f8, 0.1, fwd, 0.9);
  for (const dy of [-8, 0, 8]) fx.burst(x, y + dy, { n: 2, ramp: lit ? AMBER : RAMP.steel, speed: [180, 260], angle: fwd, spread: 0.08, life: [0.08, 0.13], drag: 6, streak: 0.04, glow: 1 });
  fx.burst(x, y - 6, { n: 8, ramp: lit ? AMBER : RAMP.steel, speed: [90, 210], angle: fwd - dir * 0.5, spread: 0.9, life: [0.14, 0.32], drag: 4, streak: 0.022, glow: 1, g: 300 });
  // Dust shoved out along the floor from the planted boot.
  const fy = y + 18;
  puff(fx, x - dir * 12, fy - 2, dir * 40, -6, 2, 7, 0.5, SMOKE);
  puff(fx, x - dir * 20, fy - 2, -dir * 26, -4, 2, 5, 0.45, SMOKE);
  if (lit) fx.light(x, y - 2, 28, 0xffd98a, 0.14);
  fx.juice.kick(dir > 0 ? 1 : -1, 0);
}
registerVfx('candlewarden.thrust', (fx, x, y, dir) => thrust(fx, x, y, dir, true));
registerVfx('candlewarden.thrust.bare', (fx, x, y, dir) => thrust(fx, x, y, dir, false));

/** Nil shoved: a warm burst where the shield met him, sparks thrown his way. */
registerVfx('candlewarden.shove', (fx, x, y, dir) => {
  const fwd = dir > 0 ? 0 : Math.PI;
  warm(fx, x - dir * 4, y, 8, 0.12);
  fx.shock(x - dir * 4, y, 20, 0xf0a33a, 0.22, 200);
  fx.burst(x, y, { n: 12, ramp: AMBER, speed: [120, 260], angle: fwd, spread: 1, life: [0.14, 0.3], drag: 5, streak: 0.024, glow: 1 });
  fx.burst(x, y, { n: 6, ramp: RAMP.heat, cool: 0.3, speed: [50, 130], angle: fwd + (dir > 0 ? -0.6 : 0.6), spread: 1.2, life: [0.4, 0.7], g: 480, drag: 1, bounce: 0.4, glow: 1, flicker: 9 });
  fx.light(x, y, 32, 0xffd98a, 0.18);
  fx.juice.rumble(0.3, 0.5, 90);
});

/** The follow-through: embers flung off the swinging rim. */
function swing(fx: Fx, x: number, y: number, dir: number, lit: boolean): void {
  fx.burst(x, y, { n: 6, ramp: lit ? AMBER : RAMP.steel, cool: 0.3, speed: [40, 110], angle: dir > 0 ? 0.6 : Math.PI - 0.6, spread: 0.8, life: [0.3, 0.6], g: 360, drag: 1.5, bounce: 0.4, glow: 1, flicker: 9 });
  puff(fx, x - dir * 6, y + 12, dir * 18, -4, 2, 5, 0.45, SMOKE);
}
registerVfx('candlewarden.swing', (fx, x, y, dir) => swing(fx, x, y, dir, true));
registerVfx('candlewarden.swing.bare', (fx, x, y, dir) => swing(fx, x, y, dir, false));

/** A blocked hit: the glass flares amber (the cue sits on the shield's face; `dir` toward Nil). */
registerVfx('cue.enemy.candlewarden.flare', (fx, x, y, dir) => {
  warm(fx, x, y - 4, 11, 0.16);
  fx.star(x + dir * 3, y - 4, 5, 0xffffff, 0.08);
  fx.lines(x + dir * 2, y - 4, 7, 6, 22, 0xffd98a, 0.14, dir > 0 ? 0 : Math.PI, 1.6);
  fx.burst(x, y - 4, { n: 10, ramp: AMBER, speed: [60, 160], angle: dir > 0 ? 0 : Math.PI, spread: 1.6, life: [0.2, 0.45], drag: 3, glow: 1, flicker: 10 });
  embers(fx, x, y - 8, 4, 30);
  fx.juice.flash(0xffd98a, 0.12, 1);
  fx.juice.rumble(0.1, 0.5, 60);
});

/** The Maul breaks the shield: glass, brass and wax fly; the flame behind the glass snuffs into smoke. */
registerVfx('cue.enemy.candlewarden.break', (fx, x, y, dir) => {
  const sx = x + dir * 9;
  const sy = y + 16 - 22;
  warm(fx, sx, sy, 10, 0.12);
  fx.burst(sx, sy, { n: 14, ramp: GLASS, speed: [90, 230], angle: dir > 0 ? Math.PI : 0, spread: 1.8, life: [0.5, 1], g: 520, drag: 0.8, bounce: 0.45, shape: 'shard', spin: 3, sizes: [[1, 1], [2, 1], [1, 2]], glow: 1 });
  chips(fx, sx, sy + 6, 8, BRASS, 1.1, dir > 0 ? UP - 0.6 : UP + 0.6);
  chips(fx, sx, sy, 5, WAX, 0.8);
  // The flame snuffs: a last puff of embers, then a column of smoke.
  embers(fx, sx, sy - 2, 6, 24);
  for (let k = 0; k < 3; k++) puff(fx, sx + rnd(-1, 1), sy - 2 - k * 3, rnd(-4, 4), -20 - k * 8, 2, 5 + k, 0.8 + k * 0.2, SMOKE);
  fx.light(sx, sy, 34, 0xffd98a, 0.2);
  fx.juice.kick(dir > 0 ? -2 : 2, 0);
  fx.juice.rumble(0.5, 0.6, 140);
});

/** Death: the flames gutter (embers and smoke), brass and plate chips, wax, its light rising. */
registerVfx('enemy.candlewarden', (fx, x, y) => {
  warm(fx, x, y - 2, 10, 0.14);
  chips(fx, x, y, 12, STONE, 1.1);
  chips(fx, x + 6, y + 4, 8, BRASS, 1);
  chips(fx, x, y - 10, 4, WAX, 0.7);
  embers(fx, x - 2, y - 18, 8, 30);
  for (let k = 0; k < 3; k++) puff(fx, x - 2, y - 16 - k * 4, rnd(-4, 4), -18 - k * 6, 2, 5 + k, 0.9 + k * 0.15, SMOKE);
  puff(fx, x, y + 14, 0, -8, 3, 9, 0.7, SMOKE);
  motes(fx, x, y - 6, 5, RAMP.bone, 30, 6);
  fx.light(x, y - 8, 50, 0xffd98a, 0.4);
  fx.juice.rumble(0.4, 0.5, 120);
});

export const TRAILS: Readonly<Record<string, ShotTrail>> = {};
