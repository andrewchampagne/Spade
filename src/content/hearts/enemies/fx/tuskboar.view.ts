/**
 * The Tuskboar's effects (P3-HE-T04; the hooks: `kit.view.ts`). The tell: a snort (two puffs of breath from its snout)
 * and grit; the hoof scrapes (the brain's `hearts.tuskboar.scrape`): earth flung back from the forehoof. The glint on
 * its tusks at the windup's last frame. The charge: a burst of dust off the hind hooves, a kick of the camera; the
 * gallop: dust plumes and speed lines streaming behind. The skid: dust thrown forward, a scrape of grit; the turn: dust.
 * A wall: a hot flash at its head, bark and earth chips, a ring of dust, embers shaken from its crest (the brain's shake
 * is the thud); dazed: gold stars twinkling over its head. Struck: a star, embers off the bristles, tufts. Death:
 * embers, dust, its spirit. Offsets follow its sheet (80×40, the body's centre on the frame's centre, the hooves on row
 * 39): the tusk glint 26 px ahead and 4 up in the windup (the head down).
 */
import { registerVfx } from '../../../../phaser/vfx.ts';
import { BARK, dust, embers, flash, fwd, glint, GOLD, grit, PALE, spirit, tufts, UP } from './kit.view.ts';

const TUSK = { x: 26, y: 4 } as const;
const SNOUT = { x: 30, y: 9 } as const;

/** The tell (the cue 16 px over the feet): a snort, two puffs of breath from the snout, grit from the forehoof. */
registerVfx('cue.enemy.tuskboar.tell', (fx, x, y0, dir) => {
  const feet = y0 + 16;
  for (const k of [0, 1])
    fx.burst(x + dir * SNOUT.x, feet - SNOUT.y, { n: 3, ramp: [PALE, 0xf7c6b0, 0x3a98a8], speed: [20, 40], angle: fwd(dir) + (k ? 0.5 : -0.2) * dir, spread: 0.4, life: [0.3, 0.5], drag: 4, g: -10, sizes: [[1, 1]], lit: true });
  grit(fx, x + dir * 14, feet - 1, fwd(-dir) - dir * 0.7, 3, 0.6);
});

/** A hoof scrape (at the feet): earth flung back from the forehoof. */
registerVfx('hearts.tuskboar.scrape', (fx, x, y, dir) => {
  grit(fx, x + dir * 12, y - 1, fwd(-dir) - dir * 0.6, 6, 1.1, 0.5);
  dust(fx, x + dir * 10, y, -dir, 2, 0.9);
});

registerVfx('hearts.tuskboar.glint', (fx, x, y, dir) => glint(fx, x + dir * TUSK.x, y - TUSK.y, 5));

/** The charge (at the feet): a burst of dust off the hind hooves, grit, a kick of the camera. */
registerVfx('hearts.tuskboar.charge', (fx, x, y, dir) => {
  dust(fx, x - dir * 16, y, -dir, 4, 1.5);
  grit(fx, x - dir * 16, y - 1, fwd(-dir) - dir * 0.4, 7, 1.3, 0.6);
  fx.juice.kick(Math.sign(dir || 1) * 2, 0);
});

/** The gallop (every few ticks): dust plumes behind, speed lines streaming off its flank. */
registerVfx('hearts.tuskboar.gallop', (fx, x, y, dir) => {
  dust(fx, x - dir * 18, y, -dir, 2, 1.2);
  fx.lines(x - dir * 16, y - 14, 3, 4, 16, PALE, 0.07, fwd(-dir), 0.35);
});

/** The skid (at the feet): dust thrown forward off its braced forelegs, a scrape of grit. */
registerVfx('hearts.tuskboar.skid', (fx, x, y, dir) => {
  dust(fx, x + dir * 14, y, dir, 3, 1.4);
  grit(fx, x + dir * 15, y - 1, fwd(dir) - dir * 0.5, 6, 1, 0.6);
});

registerVfx('hearts.tuskboar.turn', (fx, x, y, dir) => dust(fx, x - dir * 6, y, -dir, 2, 0.9));

/** Head first into a wall (at the feet): a hot flash, bark and earth chips, dust, embers off its crest. */
registerVfx('hearts.tuskboar.impact', (fx, x, y, dir) => {
  const hx = x + dir * 26;
  flash(fx, hx, y - 12, 8, 0.1);
  fx.burst(hx, y - 12, { n: 8, ramp: BARK, speed: [60, 150], angle: fwd(-dir) - dir * 0.6, spread: 1.2, life: [0.4, 0.8], g: 480, bounce: 0.35, sizes: [[2, 1], [1, 1], [2, 2]], lit: true });
  grit(fx, hx, y - 4, UP, 6, 1.2, 1.2);
  for (const d of [-1, 1]) dust(fx, hx + d * 4, y, d, 2, 1.2);
  embers(fx, x, y - 26, UP, 6, 1);
  fx.ring(hx, y - 12, 3, 18, PALE, 0.14);
  fx.light(hx, y - 12, 24, 0xffd36e, 0.12);
});

/** Dazed (every quarter second, at the feet): gold stars twinkling round its head. */
registerVfx('hearts.tuskboar.daze', (fx, x, y, dir) => {
  const hx = x + dir * 18;
  for (const k of [-1, 1]) fx.star(hx + k * 6, y - 32 + k * 2, 3, GOLD, 0.2);
  fx.burst(hx, y - 32, { n: 3, ramp: [0xfff4c8, 0xffd36e, 0xffc04a], speed: [14, 26], angle: UP, spread: 2.4, life: [0.3, 0.5], drag: 3, glow: 1, flicker: 10, sizes: [[1, 1]] });
});

/** Struck (the cue 16 px up): a star, embers off the bristles, hide tufts away from Nil. */
registerVfx('cue.enemy.tuskboar.hurt', (fx, x, y, dir) => {
  fx.star(x, y + 2, 3, 0xffffff, 0.07);
  embers(fx, x, y - 6, fwd(-dir) - dir * 0.6, 3, 0.8, 1);
  tufts(fx, x, y + 2, fwd(-dir), 4, 1);
});

/** Death (at its middle): a flash, a spray of embers from the crest, dust where it falls, its spirit. */
registerVfx('enemy.tuskboar', (fx, x, y, dir) => {
  flash(fx, x, y, 9, 0.12);
  embers(fx, x, y - 10, UP, 10, 1.2, 1.6);
  tufts(fx, x, y, UP, 6, 0.9);
  dust(fx, x - dir * 10, y + 14, -dir, 3, 1);
  spirit(fx, x, y - 8);
  fx.light(x, y, 32, 0xffd36e, 0.16);
});
