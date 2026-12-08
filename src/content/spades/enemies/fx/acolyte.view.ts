/**
 * The Scythe Acolyte's effects and its scythe's (P3-SP-T05; the hooks: `kit.view.ts`). Offsets follow its sheet (64×56,
 * its middle on the frame's centre column, facing right): the brain emits at its middle (15 px over its floor) or at
 * its hand. Drawn back, the acolyte's blade tip sits ≈ 8 px behind and 14 up; the abbess's, low behind her, ≈ 13 px
 * behind and level. The tell: the runes breathe violet, the eyes flare (the abbess's reliquary catches the light). The
 * throw: a pearl gash along the hand's arc and ink shed. The catch: a ring of pearl light and a star at the hand. The
 * scythe trails pearl motes; its turn is a small ring; a blow on it is a pearl spark; owner gone, it fades to specks.
 * Struck: ink and a violet chip; it dies unravelling into ink wisps, the mask's chips falling, the soul rising.
 * View-only (Math.random is fine).
 */
import { registerVfx, type Fx } from '../../../../phaser/vfx.ts';
import { BRONZE, eyeFlare, flash, fwd, glint, INK, PALE, PEARL, PEARL_LIGHT, soul, spatter, UP, VIOLET } from './kit.view.ts';

const RUNE = [0xffffff, 0x9d6ad8, 0x6b3fa0] as const;
const MOTE = [0xffffff, 0xf4e3b5, 0xd9b870] as const;
const MASK = { x: 3, y: -13 } as const;

/** Violet specks: small cold lights that drift and wink out. */
function specks(fx: Fx, x: number, y: number, n: number, angle = UP, spread = Math.PI * 2, speed = 18, jitter = 4): void {
  fx.burst(x, y, { n, ramp: RUNE, speed: [speed * 0.4, speed], angle, spread, life: [0.35, 0.7], drag: 2.5, glow: 1, flicker: 10, sizes: [[1, 1]], jitter });
}

/** Pearl motes: warm sparks of the blade's light. */
function motes(fx: Fx, x: number, y: number, n: number, angle = UP, spread = Math.PI * 2, speed = 16, jitter = 2): void {
  fx.burst(x, y, { n, ramp: MOTE, speed: [speed * 0.3, speed], angle, spread, life: [0.25, 0.5], drag: 3, glow: 1, sizes: [[1, 1]], jitter });
}

/** Ink wisps: dark curls that rise a little and fade. */
function wisps(fx: Fx, x: number, y: number, n: number, angle = UP, power = 1): void {
  fx.burst(x, y, { n, ramp: INK, speed: [6 * power, 18 * power], angle, spread: 1.2, life: [0.5, 0.9], g: -10, drag: 1.5, wobble: 2, sizes: [[1, 1], [2, 1]], jitter: 3 });
}

// The wind begins: the runes breathe violet, the eyes flare, a cold breath of light (the abbess's reliquary glints).
registerVfx('spades.acolyte.tell', (fx, x, y, dir) => {
  specks(fx, x + dir * 2, y + 2, 6, UP, 2.2, 20, 4);
  for (const dx of [2, 4]) eyeFlare(fx, x + dir * dx, y - 13, 2);
  fx.light(x, y, 22, VIOLET[1], 0.35);
});
registerVfx('spades.acolyte.tell.abbess', (fx, x, y, dir) => {
  specks(fx, x + dir * 2, y + 2, 6, UP, 2.2, 20, 4);
  for (const dx of [2, 4]) eyeFlare(fx, x + dir * dx, y - 14, 2);
  fx.star(x + dir * 5, y + 1, 2, BRONZE[0], 0.12);
  fx.light(x, y, 22, VIOLET[1], 0.35);
});
registerVfx('spades.acolyte.glint', (fx, x, y, dir) => glint(fx, x - dir * 8, y - 14, 4));
registerVfx('spades.acolyte.glint.abbess', (fx, x, y, dir) => glint(fx, x - dir * 13, y + 1, 4));

// The throw (at the hand): a pearl gash along the throw, ink shed behind (the abbess's flung upward).
registerVfx('spades.acolyte.throw', (fx, x, y, dir) => {
  fx.gash(x, y, fwd(dir), 22, PEARL_LIGHT, 0.09);
  fx.lines(x, y, 4, 4, 12, PALE, 0.08, fwd(dir), 0.5);
  wisps(fx, x - dir * 10, y, 3, fwd(-dir), 1.2);
  motes(fx, x, y, 4, fwd(dir), 0.6, 30);
});
registerVfx('spades.acolyte.throw.abbess', (fx, x, y, dir) => {
  const a = dir >= 0 ? -Math.PI / 4 : (-3 * Math.PI) / 4;
  fx.gash(x, y, a, 20, PEARL_LIGHT, 0.09);
  wisps(fx, x - dir * 6, y + 6, 3, UP, 1);
  motes(fx, x, y, 4, a, 0.6, 30);
});
// The catch (at the hand): a ring of pearl light, a star, specks thrown off.
registerVfx('spades.acolyte.catch', (fx, x, y) => {
  fx.ring(x, y, 2, 10, PEARL_LIGHT, 0.18);
  fx.star(x, y, 4, 0xffffff, 0.08);
  motes(fx, x, y, 5, UP, Math.PI * 2, 22);
  fx.light(x, y, 16, PEARL_LIGHT, 0.25);
});
// Its scythe in hand dissolves as it dies: pearl shards falling.
registerVfx('spades.acolyte.shatter', (fx, x, y, dir) => {
  fx.burst(x + dir * 9, y - 6, { n: 6, ramp: PEARL, speed: [15, 40], angle: UP, spread: 1.8, life: [0.4, 0.7], g: 260, bounce: 0.2, sizes: [[1, 1], [2, 1]], lit: true });
  motes(fx, x + dir * 9, y - 6, 4);
});
// It unravels (its middle): ink wisps, the mask's chips dropping, the runes' light.
registerVfx('spades.acolyte.unravel', (fx, x, y, dir) => {
  wisps(fx, x, y + 4, 10, UP, 1.4);
  fx.burst(x + dir * MASK.x, y + MASK.y, { n: 4, ramp: [0xffffff, 0xf2f1f7, 0xdcdbe9, 0x7d78a6], speed: [20, 50], angle: UP, spread: 1.6, life: [0.5, 0.8], g: 300, bounce: 0.2, sizes: [[1, 1], [2, 1]], lit: true });
  specks(fx, x, y, 8, UP, 2.4, 30, 4);
});

// The scythe: pearl motes trailing its spin; a small ring at its turn; a blow on it a pearl spark; fading to specks.
registerVfx('spades.acolyte-scythe.trail', (fx, x, y, dir) => motes(fx, x - dir * 3, y, 1, fwd(-dir), 1.4, 8, 3));
registerVfx('spades.acolyte-scythe.turn', (fx, x, y) => {
  fx.ring(x, y, 3, 9, PEARL_LIGHT, 0.16);
  motes(fx, x, y, 3, UP, Math.PI * 2, 14);
});
registerVfx('spades.acolyte-scythe.ping', (fx, x, y) => {
  fx.star(x, y, 3, 0xffffff, 0.07);
  motes(fx, x, y, 4, UP, Math.PI * 2, 30);
});
registerVfx('spades.acolyte-scythe.fade', (fx, x, y) => {
  specks(fx, x, y, 8, UP, Math.PI * 2, 20, 5);
  motes(fx, x, y, 4, UP, Math.PI * 2, 12, 4);
});

// Struck (the cue a tile up): ink thrown off and a violet chip away from Nil.
registerVfx('cue.enemy.scythe-acolyte.hurt', (fx, x, y, dir) => {
  const away = fwd(-dir);
  fx.star(x, y, 3, 0xffffff, 0.07);
  spatter(fx, x, y, 4, away, 1.2, 0.8);
  specks(fx, x, y, 3, away, 1, 40, 2);
});
// Death (its middle): a violet-pearl flash, its soul rising.
registerVfx('enemy.scythe-acolyte', (fx, x, y) => {
  flash(fx, x, y, 7, 0.12, [0xffffff, 0xf4e3b5, 0x9d6ad8, 0x6b3fa0]);
  fx.ring(x, y, 3, 20, VIOLET[1], 0.24);
  soul(fx, x, y - 6);
  fx.light(x, y, 26, PEARL_LIGHT, 0.3);
});
