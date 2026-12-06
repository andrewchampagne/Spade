/**
 * The Glowmite's effects (P3-AN-T06). It never attacks, so its moments are a hit and its death: a struck carapace
 * sheds cyan sparks away from Nil and chips of shell; it dies in a pulse of light (the sim's 5-tile pool) that throws
 * a wave, white sparks and a haze of glow-dust that hangs in the light. While it scuttles it sheds a mote of glow-dust
 * now and then (a `glowmite.dust` event from its brain).
 */
import { chips, motes, puff, RAMP, registerVfx } from '../vfx.ts';
import { CYAN, flash, MOSSY, SMOKE, SPORE, TEAL, UP, type ShotTrail } from './kit.ts';

const PULSE = [0xffffff, CYAN, TEAL, 0x1f8a7f] as const;

/** Glow-dust off its spots as it scuttles (`dir` = facing): a flickering speck drifting up behind it, sometimes grit. */
registerVfx('glowmite.dust', (fx, x, y, dir) => {
  fx.burst(x - dir * 5, y + 3, { n: 1, ramp: SPORE, cool: 0.3, speed: [3, 9], angle: UP - dir * 0.5, spread: 0.9, life: [0.5, 0.9], g: -8, drag: 1.2, sizes: [[1, 1]], flicker: 6, jitter: 3 });
  if (Math.random() < 0.4) fx.burst(x - dir * 5, y + 5, { n: 1, ramp: SMOKE, speed: [8, 16], angle: UP - dir * 1.1, spread: 0.5, life: [0.2, 0.35], g: 90, drag: 2 });
});

/** Struck (the cue sits 16 px over its feet; the body is ~5 px up): sparks away from Nil, shell chips, a few motes. */
registerVfx('cue.enemy.glowmite.hurt', (fx, x, y0, dir) => {
  const y = y0 + 11;
  const away = dir > 0 ? Math.PI : 0;
  fx.star(x, y - 1, 3, CYAN, 0.08);
  fx.burst(x, y, { n: 9, ramp: SPORE, speed: [60, 150], angle: away, spread: 1.3, life: [0.12, 0.3], drag: 5, streak: 0.02, glow: 1 });
  chips(fx, x, y - 1, 4, MOSSY, 0.8, UP, 1.6);
  motes(fx, x, y - 2, 3, SPORE, 18, 6);
});

/** Death: a pulse — a white-cyan flash, the wave, sparks, glow-dust hanging in the light, shell chips, its soul. */
registerVfx('enemy.glowmite', (fx, x, y) => {
  flash(fx, x, y, 8, 0.14, PULSE);
  fx.ring(x, y, 4, 54, CYAN, 0.55);
  fx.ring(x, y, 2, 28, 0xffffff, 0.22);
  fx.burst(x, y, { n: 14, ramp: SPORE, speed: [80, 210], life: [0.15, 0.35], drag: 5, streak: 0.024, glow: 1 });
  fx.burst(x, y, { n: 18, ramp: SPORE, cool: 0.2, speed: [20, 70], life: [1, 2], g: -14, drag: 1.6, shape: 'mote', glow: 1, flicker: 6, jitter: 4 });
  chips(fx, x, y, 8, MOSSY, 1);
  puff(fx, x, y + 3, 0, -10, 2, 6, 0.5, SMOKE);
  motes(fx, x, y - 3, 3, RAMP.bone, 30, 5);
  fx.light(x, y, 72, CYAN, 0.5);
  fx.juice.rumble(0.3, 0.4, 90);
});

export const TRAILS: Readonly<Record<string, ShotTrail>> = {};
