/**
 * The stalactite's effects (P3-AN-T06; the hooks: `kit.ts`), on its cues (at its tip; the root is 16 px up). Woken, grit
 * trickles off the ceiling round its root; it cracks off in a puff of dust; it shatters on the floor in glowing quartz,
 * stone chips and sparks, its cyan glint breaking loose as motes, dust rolling out both ways; it regrows as light is
 * drawn back up into the root.
 */
import { chips, motes, puff, registerVfx } from '../vfx.ts';
import { converge, CRYSTAL, CYAN, DEEP, flash, GEODE, SMOKE, SPORE, STONE, UP, VIOLET, wisp, type ShotTrail } from './kit.ts';

const ROOT = 16;

/** The shake begins: grit trickles off the ceiling round the root. */
registerVfx('cue.enemy.stalactite.tell', (fx, x, y) => {
  fx.burst(x, y - ROOT + 1, { n: 5, ramp: STONE, speed: [4, 14], angle: Math.PI / 2, spread: 1.2, life: [0.5, 0.8], g: 320, drag: 0.8, sizes: [[1, 1]], jitter: 4, lit: true });
  wisp(fx, x, y - ROOT + 2, 3);
});

/** It cracks off the ceiling: a puff of dust and grit at the root. */
registerVfx('cue.enemy.stalactite.attack', (fx, x, y) => {
  for (const s of [-1, 1]) puff(fx, x + s * 3, y - ROOT + 1, s * 18, 4, 1, 4, 0.5, SMOKE);
  fx.burst(x, y - ROOT + 1, { n: 6, ramp: STONE, speed: [10, 40], angle: Math.PI / 2, spread: 1.6, life: [0.5, 0.9], g: 360, drag: 0.6, sizes: [[1, 1], [2, 1]], jitter: 3, lit: true });
});

/** It shatters on the floor: a cold flash, glowing quartz and stone, sparks, its glint loose as motes, dust both ways. */
registerVfx('cue.enemy.stalactite.impact', (fx, x, y) => {
  flash(fx, x, y - 3, 6, 0.1, [0xffffff, CYAN, VIOLET, DEEP]);
  chips(fx, x, y - 3, 6, GEODE, 1.1, UP, Math.PI * 1.2, false);
  chips(fx, x, y - 2, 6, STONE, 1);
  fx.burst(x, y - 3, { n: 10, ramp: CRYSTAL, speed: [80, 200], angle: UP, spread: 2.4, life: [0.1, 0.26], drag: 5, streak: 0.022, glow: 1, sizes: [[1, 1]] });
  for (const s of [-1, 1]) puff(fx, x + s * 3, y - 2, s * 30, -4, 2, 4, 0.45, SMOKE);
  motes(fx, x, y - 4, 3, SPORE, 20, 4);
});

/** It regrows: light drawn back up into the root, a little grit. */
registerVfx('cue.enemy.stalactite.regrow', (fx, x, y) => {
  converge(fx, x, y - ROOT + 4, 5, 10, 0.4, SPORE, { cool: 0.2 });
  fx.burst(x, y - ROOT + 1, { n: 3, ramp: STONE, speed: [4, 12], angle: Math.PI / 2, spread: 1, life: [0.4, 0.7], g: 300, sizes: [[1, 1]], jitter: 3, lit: true });
});

export const TRAILS: Readonly<Record<string, ShotTrail>> = {};
