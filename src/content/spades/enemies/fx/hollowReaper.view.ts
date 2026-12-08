/**
 * The Hollow Reaper's effects (P3-SP-T19; the hooks: `kit.view.ts`). Brain ids at the feet unless noted (the pools, the
 * bubbles, the marks and the sweep at their floor point). Offsets are the 176×120 sheet's: the glints on the blade at the
 * coil poses (the combo's over its shoulder 28 px back and 76 up, the reap's overhead 23 back and 95 up, the line's low
 * behind 45 back and 4 up); the face's eyes 8 ahead and 53 up. The pools: the sheet's `pool` flipbook (8 frames at 8 fps,
 * the frame's centre 60 px over the floor), redrawn by the brain every 120 ticks. The tell: the eyes flare crimson; the
 * pool it will rise from bubbles ink and violet light. The line's tell: pearl-violet marks run out along the floor to the
 * walls and pulse; the sweep: a pale streak along the floor, cloud thrown up. Struck: ink and a star. Death: a crimson
 * flash, porcelain shards, ink, the soul.
 */
import { chips, motes, registerVfx } from '../../../../phaser/vfx.ts';
import { CLOUD, CRIMSON, dust, eyeFlare, flash, fwd, glint, groundBurst, INK, PALE, PEARL, PEARL_LIGHT, soul, spatter, streak, UP, VIOLET } from './kit.view.ts';

const SHEET = 'spades-hollow-reaper';
const EYES = { x: 8, y: 53 } as const;
const PORCELAIN = [0xf2f1f7, 0xdcdbe9, 0xb9b8d0, 0x7d78a6] as const;
const SHEEN = [0xffffff, 0x9d6ad8, 0x6b3fa0] as const;

registerVfx('spades.hollow-reaper.pool', (fx, x, y) => fx.flipbook(SHEET, 'pool', 8, x, y - 60, 8));

/** The pool it will rise from: ink bubbles rising and bursting, a violet breath. */
registerVfx('spades.hollow-reaper.bubble', (fx, x, y) => {
  fx.flipbook(SHEET, 'pool', 8, x, y - 60, 16);
  fx.burst(x, y - 2, { n: 4, ramp: INK, speed: [12, 34], angle: UP, spread: 0.9, life: [0.3, 0.5], g: 120, jitter: 12, sizes: [[1, 1], [2, 2]], lit: true });
  fx.burst(x, y - 3, { n: 2, ramp: SHEEN, speed: [6, 16], angle: UP, spread: 0.6, life: [0.4, 0.6], g: -20, jitter: 14, shape: 'mote', glow: 1 });
  fx.light(x, y - 6, 18, 0x9d6ad8, 0.1);
});
registerVfx('spades.hollow-reaper.glint.pool', (fx, x, y) => {
  glint(fx, x, y - 4, 5);
  fx.ring(x, y - 2, 4, 20, 0x9d6ad8, 0.16);
});

/** The tells: the eyes flare crimson; the pool move spatters ink at its foot, the line sets it down in dust. */
for (const m of ['pool', 'combo', 'reap', 'line'])
  registerVfx(`spades.hollow-reaper.tell.${m}`, (fx, x, y, dir) => {
    eyeFlare(fx, x + dir * EYES.x, y - EYES.y, 4);
    if (m === 'pool') spatter(fx, x, y - 2, 6, UP, 1.6, 0.6);
    if (m === 'line' || m === 'reap') dust(fx, x, y, -dir, 3, 0.9);
  });

registerVfx('spades.hollow-reaper.glint.combo', (fx, x, y, dir) => glint(fx, x - dir * 28, y - 76, 6));
registerVfx('spades.hollow-reaper.glint.reap', (fx, x, y, dir) => glint(fx, x - dir * 23, y - 95, 7));
registerVfx('spades.hollow-reaper.glint.line', (fx, x, y, dir) => glint(fx, x - dir * 45, y - 4, 7));

/** The swings: speed lines along each blade's path. */
registerVfx('spades.hollow-reaper.swing.combo', (fx, x, y, dir) => fx.lines(x + dir * 30, y - 60, 4, 16, 34, PALE, 0.09, fwd(dir) + dir * 0.9, 0.6));
registerVfx('spades.hollow-reaper.swing.reap', (fx, x, y, dir) => {
  fx.lines(x + dir * 20, y - 80, 5, 18, 40, PALE, 0.1, fwd(dir) + dir * 1.2, 0.6);
  fx.juice.kick(0, 2);
});
registerVfx('spades.hollow-reaper.swing.line', (fx, x, y, dir) => fx.lines(x, y - 6, 6, 20, 60, PALE, 0.1, fwd(dir), 0.15));
registerVfx('spades.hollow-reaper.slash0', (fx, x, y, dir) => streak(fx, x + dir * 36, y - 34, fwd(dir) + dir * 0.9, 34));
registerVfx('spades.hollow-reaper.slash1', (fx, x, y, dir) => streak(fx, x + dir * 38, y - 40, fwd(dir) - dir * 1.1, 32));

/** The reap bites the cloud ahead (at the bite). */
registerVfx('spades.hollow-reaper.strike', (fx, x, y, dir) => {
  groundBurst(fx, x, y, 1.6);
  spatter(fx, x, y - 3, 8, UP + dir * 0.4, 1.2, 1.2);
  fx.burst(x, y - 2, { n: 8, ramp: CLOUD, speed: [40, 120], angle: UP + dir * 0.3, spread: 1, life: [0.3, 0.5], g: 420, sizes: [[1, 1], [2, 1]], lit: true });
  fx.light(x, y - 6, 34, PEARL_LIGHT, 0.16);
  fx.juice.kick(0, 4);
});
registerVfx('spades.hollow-reaper.haul', (fx, x, y, dir) => {
  fx.burst(x, y - 2, { n: 6, ramp: CLOUD, speed: [40, 100], angle: UP - dir * 0.4, spread: 1, life: [0.35, 0.6], g: 480, bounce: 0.3, sizes: [[1, 1], [2, 1]], lit: true });
  dust(fx, x, y, -dir, 2, 0.8);
});

/** The Reaping Line's tell on the floor: the line runs out (marks), then pulses to the end of the tell. */
registerVfx('spades.hollow-reaper.mark', (fx, x, y, dir) => {
  fx.burst(x, y - 1, { n: 2, ramp: SHEEN, speed: [2, 10], angle: UP, spread: 0.8, life: [0.5, 0.8], g: -6, jitter: 3, sizes: [[2, 1], [1, 1]], glow: 1, vx: dir * 4 });
  fx.burst(x, y - 1, { n: 1, ramp: PEARL, speed: [0, 4], life: [0.5, 0.8], sizes: [[3, 1]], glow: 1 });
});
registerVfx('spades.hollow-reaper.pulse', (fx, x, y) => {
  fx.burst(x, y - 1, { n: 1, ramp: [0xfff4c8, ...SHEEN], speed: [0, 3], life: [0.18, 0.24], sizes: [[6, 1]], glow: 1, additive: true });
});
/** The sweep along the floor (one per tile): a pale streak, cloud thrown up at foot height. */
registerVfx('spades.hollow-reaper.sweep', (fx, x, y, dir) => {
  fx.gash(x, y - 4, fwd(dir), 18, PALE, 0.1);
  fx.burst(x, y - 2, { n: 2, ramp: CLOUD, speed: [30, 80], angle: UP + dir * 0.5, spread: 0.5, life: [0.2, 0.35], g: 420, sizes: [[1, 1], [2, 1]], lit: true });
});

/** Into the ink and out of it. */
registerVfx('spades.hollow-reaper.sunk', (fx, x, y) => {
  spatter(fx, x, y - 2, 10, UP, 1.2, 0.9);
  fx.ring(x, y - 1, 4, 22, 0x6b3fa0, 0.18);
});
registerVfx('spades.hollow-reaper.emerge', (fx, x, y) => {
  spatter(fx, x, y - 2, 12, UP, 1.0, 1.1);
  motes(fx, x, y - 8, 4, [...VIOLET], 30, 12);
  fx.light(x, y - 20, 36, 0x9d6ad8, 0.3);
});
registerVfx('spades.hollow-reaper.turn', (fx, x, y, dir) => dust(fx, x + dir * 10, y, dir, 2, 0.7));

/** Struck (the cue at its middle): a star and ink spattered away from Nil. */
registerVfx('cue.enemy.hollow-reaper.hurt', (fx, x, y, dir) => {
  fx.star(x, y, 3, 0xffffff, 0.07);
  spatter(fx, x, y, 6, fwd(-dir) - dir * 0.3, 1.2, 0.9);
});

/** Death (at its middle): a crimson flash, porcelain shards off the face, ink, the soul rising out of the empty robe. */
registerVfx('enemy.hollow-reaper', (fx, x, y, dir) => {
  flash(fx, x, y - 14, 11, 0.14, [0xffffff, ...CRIMSON]);
  chips(fx, x + dir * 6, y - 22, 10, PORCELAIN, 1.1);
  spatter(fx, x, y, 14, UP, 1.8, 1.2);
  chips(fx, x, y - 6, 10, INK, 1.1);
  fx.ring(x, y - 10, 4, 30, 0x9d6ad8, 0.2);
  soul(fx, x, y - 20);
});
