/**
 * The Gloom Totem's effects (P3-SP-T12; the hooks: `kit.view.ts`). Brain ids at its middle (8 px over the base). The
 * tell: violet motes gathering at the third eye (9 px higher). The glint on the eye. The gloom: a violet ring thrown
 * out to the zone's edge (3 tiles, 48 px), a breath of ink round the totem; while it lasts, each pulse redraws the
 * edge (a thin violet ring) and drifts ink specks and violet motes through the zone, so its reach reads. The fade:
 * motes rising as the eye closes. Struck: stone chips and a star. Death: a violet flash, stone chunks, the soul.
 */
import { chips, motes, registerVfx } from '../../../../phaser/vfx.ts';
import { dust, flash, fwd, glint, INK, PEARL_LIGHT, soul, UP, VIOLET } from './kit.view.ts';

const STONE = [0xf2f1f7, 0xdcdbe9, 0xb9b8d0, 0x7d78a6, 0x5d587f] as const;
const EYE = 9;
const R = 48;
const VIOLET_LIGHT = 0x9d6ad8;

registerVfx('spades.gloom-totem.tell', (fx, x, y) => {
  fx.burst(x, y - EYE, { n: 6, ramp: VIOLET, speed: [10, 22], spread: Math.PI * 2, life: [0.4, 0.6], drag: 3, glow: 1, flicker: 8, sizes: [[1, 1]], jitter: 8 });
  fx.light(x, y - EYE, 14, VIOLET_LIGHT, 0.2);
});

registerVfx('spades.gloom-totem.glint', (fx, x, y) => glint(fx, x, y - EYE, 4));

/** The gloom spreads: a ring out to the edge, ink breathed out round the totem. */
registerVfx('spades.gloom-totem.gloom', (fx, x, y) => {
  flash(fx, x, y - EYE, 4, 0.1, [0xffffff, VIOLET_LIGHT, 0x6b3fa0]);
  fx.ring(x, y, 6, R, VIOLET_LIGHT, 0.28, 2);
  fx.burst(x, y, { n: 18, ramp: INK, speed: [30, 70], spread: Math.PI * 2, life: [0.5, 0.9], drag: 2.5, sizes: [[1, 1], [2, 1]] });
  fx.light(x, y, R, VIOLET_LIGHT, 0.3);
});

/** The zone holds: its edge redrawn, ink specks and violet motes drifting through it. */
registerVfx('spades.gloom-totem.pulse', (fx, x, y) => {
  fx.ring(x, y, R - 3, R, VIOLET_LIGHT, 0.22, 1);
  fx.burst(x, y, { n: 10, ramp: INK, speed: [4, 14], spread: Math.PI * 2, life: [0.3, 0.5], drag: 1, jitter: R - 6, sizes: [[1, 1]] });
  fx.burst(x, y, { n: 4, ramp: VIOLET, speed: [4, 10], angle: UP, spread: 1.2, life: [0.35, 0.55], glow: 1, jitter: R - 10, sizes: [[1, 1]] });
});

registerVfx('spades.gloom-totem.fade', (fx, x, y) => motes(fx, x, y - EYE, 4, VIOLET, 18, 4));

/** Struck (the cue at its middle): a star and chips of stone thrown away from Nil. */
registerVfx('cue.enemy.gloom-totem.hurt', (fx, x, y, dir) => {
  fx.star(x, y, 2, 0xffffff, 0.06);
  chips(fx, x, y, 4, STONE, 0.7, fwd(-dir) - dir * 0.4, 1.2);
});

/** Death (at its middle): a violet flash, stone chunks, dust at its base, the soul. */
registerVfx('enemy.gloom-totem', (fx, x, y, dir) => {
  flash(fx, x, y - 2, 6, 0.12, [0xffffff, VIOLET_LIGHT, 0x6b3fa0]);
  chips(fx, x, y - 2, 10, STONE, 1);
  for (const d of [-1, 1]) dust(fx, x + d * 5, y + 8, d, 2, 0.8);
  motes(fx, x, y - 4, 5, VIOLET, 22, 6);
  soul(fx, x + dir, y - 6);
  fx.light(x, y, 20, PEARL_LIGHT, 0.12);
});
