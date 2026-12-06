/**
 * The Wisp's effects (P3-AN-T06). The douse is the warning, so it gets the loudest read: a ring of its light closing in,
 * cyan sparks sucked back into it, a curl of smoke, the eye flaring. The dive kicks smoke and embers back and trails
 * smoke with the eye's amber streaking behind (`wisp.trail` from its brain); striking terrain cracks it back alight;
 * the relight whumps up in a flare; dazed, glints wheel over its head (`wisp.relight`, `wisp.daze`). Hit, its flame
 * gutters sparks away from Nil; it dies in a burst of tongues and drifting embers, the eye's ember falling.
 */
import { chips, motes, puff, RAMP, registerVfx } from '../vfx.ts';
import { AMBER, converge, CYAN, flash, GLINT, SMOKE, SPORE, STONE, TEAL, UP, type ShotTrail } from './kit.ts';

const LIGHT = [0xffffff, CYAN, TEAL, 0x1f8a7f] as const;
/** Its cues sit 16 px over its feet; the bulb's middle is 6 px up, the eye 8 px up and 4 px forward. */
const MID = 10;

/** The douse (the tell; `dir` toward Nil, which it faces). */
registerVfx('cue.enemy.wisp.tell', (fx, x, y0, dir) => {
  const y = y0 + MID;
  fx.ring(x, y, 16, 2, CYAN, 0.3);
  converge(fx, x, y, 8, 16, 0.32, SPORE, { cool: 0.2 });
  puff(fx, x - dir * 2, y - 6, 0, -16, 2, 6, 0.9, SMOKE);
  puff(fx, x - dir * 4, y - 10, -dir * 4, -22, 2, 5, 1, SMOKE);
  fx.star(x + dir * 4, y0 + 8, 3, AMBER[1], 0.14);
});

/** The launch: smoke and embers kicked back, a dart of light lines behind it. */
registerVfx('cue.enemy.wisp.attack', (fx, x, y, dir) => {
  const back = dir > 0 ? Math.PI : 0;
  for (let i = 0; i < 3; i++) puff(fx, x - dir * (2 + i * 3), y - i, -dir * (30 + i * 10), -6, 2, 5 + i, 0.5 + i * 0.1, SMOKE);
  fx.burst(x, y, { n: 6, ramp: AMBER, speed: [60, 140], angle: back, spread: 0.7, life: [0.15, 0.3], drag: 4, streak: 0.025, glow: 1 });
  fx.lines(x, y, 4, 4, 14, AMBER[1], 0.08, back, 0.6);
});

/** The dive's trail (`dir` = its angle): smoke, and the eye's ember streaking behind. */
registerVfx('wisp.trail', (fx, x, y, ang) => {
  const bx = -Math.cos(ang);
  const by = -Math.sin(ang);
  puff(fx, x + bx * 3, y + by * 3, bx * 10, by * 10 - 4, 2, 5, 0.45, SMOKE);
  const ex = x + (Math.cos(ang) >= 0 ? 4 : -4);
  fx.burst(ex, y - 2, { n: 1, ramp: AMBER, cool: 0.15, speed: [20, 40], angle: ang + Math.PI, spread: 0.25, life: [0.16, 0.28], drag: 3, streak: 0.045, glow: 1 });
});

/** It struck terrain: a crack of light (it relights on the rebound), sparks and grit. */
registerVfx('cue.enemy.wisp.impact', (fx, x, y) => {
  flash(fx, x, y, 7, 0.1, LIGHT);
  fx.ring(x, y, 3, 18, CYAN, 0.25);
  fx.burst(x, y, { n: 12, ramp: SPORE, speed: [70, 170], angle: UP, spread: 2.4, life: [0.12, 0.3], drag: 5, streak: 0.022, glow: 1, bounce: 0.3 });
  chips(fx, x, y + 4, 5, STONE, 0.9);
  puff(fx, x, y + 4, 0, -10, 3, 8, 0.6, SMOKE);
  fx.juice.rumble(0.2, 0.3, 70);
});

/** The relight as the hover starts: the flame whumps back up. */
registerVfx('wisp.relight', (fx, x, y) => {
  flash(fx, x, y - 2, 8, 0.12, LIGHT);
  fx.burst(x, y - 4, { n: 10, ramp: SPORE, speed: [50, 130], angle: UP, spread: 0.8, life: [0.2, 0.45], drag: 3, streak: 0.02, glow: 1 });
  fx.burst(x, y, { n: 6, ramp: SPORE, cool: 0.3, speed: [10, 30], angle: UP, spread: 1.6, life: [0.5, 0.9], g: -20, shape: 'mote', glow: 1, flicker: 6 });
  fx.light(x, y, 44, CYAN, 0.3);
});

/** Dazed (`dir` counts the beats): two glints wheel over its head, a mote spins off. */
registerVfx('wisp.daze', (fx, x, y, k) => {
  for (let i = 0; i < 2; i++) {
    const a = k * 1.9 + i * Math.PI;
    fx.star(x + Math.cos(a) * 6, y - 13 + Math.sin(a) * 2, 2, i ? GLINT : CYAN, 0.1);
  }
  fx.burst(x, y - 12, { n: 1, ramp: [GLINT, CYAN, TEAL], speed: [8, 16], angle: UP, spread: 2, life: [0.3, 0.5], g: -10, shape: 'mote', glow: 1, flicker: 5, jitter: 4 });
});

/** Hit: the flame gutters, sparks blown away from Nil. */
registerVfx('cue.enemy.wisp.hurt', (fx, x, y0, dir) => {
  const y = y0 + MID;
  const away = dir > 0 ? Math.PI : 0;
  fx.burst(x, y, { n: 10, ramp: SPORE, speed: [60, 160], angle: away, spread: 1.1, life: [0.12, 0.3], drag: 4, streak: 0.02, glow: 1 });
  fx.burst(x, y - 3, { n: 4, ramp: SPORE, cool: 0.3, speed: [10, 30], angle: UP, spread: 1.4, life: [0.4, 0.7], g: -16, shape: 'mote', glow: 1, flicker: 6 });
  puff(fx, x, y - 4, -dir * 10, -14, 2, 5, 0.5, SMOKE);
});

/** Death (`dir` = facing): the flame bursts — a flash, sparks, embers drifting up, the eye's ember falling, smoke. */
registerVfx('enemy.wisp', (fx, x, y, dir) => {
  flash(fx, x, y, 10, 0.16, LIGHT);
  fx.ring(x, y, 3, 26, CYAN, 0.32);
  fx.lines(x, y, 7, 4, 20, CYAN, 0.12);
  fx.burst(x, y, { n: 16, ramp: SPORE, speed: [90, 220], life: [0.15, 0.4], drag: 4, streak: 0.026, glow: 1 });
  fx.burst(x, y, { n: 12, ramp: SPORE, cool: 0.25, speed: [15, 50], angle: UP, spread: 1.8, life: [0.8, 1.6], g: -24, drag: 1.4, shape: 'mote', glow: 1, flicker: 7, jitter: 4 });
  fx.burst(x + dir * 4, y - 2, { n: 1, ramp: AMBER, speed: [10, 20], angle: UP, spread: 0.5, life: [0.9, 1.1], g: 120, drag: 0.6, glow: 1, flicker: 4, bounce: 0.3 });
  puff(fx, x, y - 4, 0, -18, 3, 9, 0.9, SMOKE);
  motes(fx, x, y - 4, 3, RAMP.bone, 30, 5);
  fx.light(x, y, 60, CYAN, 0.4);
  fx.juice.rumble(0.3, 0.4, 90);
});

export const TRAILS: Readonly<Record<string, ShotTrail>> = {};
