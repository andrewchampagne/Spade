/**
 * The Archangel's effects (P3-SP-T05; the hooks: `kit.view.ts`). Offsets follow its sheet (96×84, the feet on row 68,
 * facing right): the spear's tip drawn back over its head 27 px ahead and 22 up; raised to the sky 4 ahead and 62 up;
 * lodged, its blade enters the floor ≈ 20 px ahead. The tell: a breath of pearl motes and a ring off the halo. The dive:
 * a burst of light thrown back, then a streak of pearl light along its line every few ticks; lodged: the floor bursts
 * (cloud, ink, feathers) under a pearl flash; halted in the air: a gust of feathers. Tugging: motes off the shaft; the
 * wrench: clods and light; each climbing beat a gust of air. Sanctus: the marker of light on the floor under Nil (a pale
 * bar, gold-edged so it shows on the cloud; brighter once locked, motes rising), the lock's chime-flash, then the
 * column (the sheet's `column` flipbook, a light ring, sparks). Struck: feathers and pearl chips; it dies shattering
 * into feathers and pearl light, its soul rising. View-only (Math.random is fine).
 */
import { registerVfx, type Fx } from '../../../../phaser/vfx.ts';
import { CLOUD, dust, flash, fwd, glint, groundBurst, INK, PALE, PEARL, PEARL_LIGHT, soul, spatter, UP, VIOLET } from './kit.view.ts';

const FEATHER = [[0xffffff, 0xf2f1f7, 0xdcdbe9], [0xf2f1f7, 0xb9b8d0, 0x312c45], [0x9d6ad8, 0x6b3fa0, 0x312c45]] as const;
const GOLD = [0xffffff, 0xf4e3b5, 0xd9b870, 0xa8843f] as const;
const LANCE = { x: 27, y: 22 } as const;
const SKY = { x: 4, y: 62 } as const;
const BLADE = 20;

/** Feathers: white and violet quills that tumble and see-saw down. */
function feathers(fx: Fx, x: number, y: number, n: number, angle = UP, spread = Math.PI * 2, power = 1): void {
  fx.burst(x, y, { n, ramps: FEATHER, speed: [20 * power, 70 * power], angle, spread, life: [1.2, 2.2], g: 30, drag: 2.6, shape: 'shard', spin: 1.1, wobble: 3, sizes: [[3, 1], [2, 1]], jitter: 3, lit: true });
}

/** Pearl motes: small glowing specks that rise and wink. */
function pearls(fx: Fx, x: number, y: number, n: number, rise = 24, jitter = 6): void {
  fx.burst(x, y, { n, ramp: GOLD, speed: [6, 18], angle: UP, spread: 1.4, life: [0.6, 1.1], g: -rise, drag: 1.5, glow: 1, flicker: 8, sizes: [[1, 1]], jitter });
}

// The Judgement tell (its middle): a breath of pearl motes and a pale ring off the halo.
registerVfx('spades.archangel.tell', (fx, x, y, dir) => {
  fx.ring(x - dir * 1, y - 16, 4, 16, PEARL_LIGHT, 0.3);
  pearls(fx, x, y - 8, 8, 30, 10);
  fx.light(x, y - 14, 30, PEARL_LIGHT, 0.4);
});
registerVfx('spades.archangel.glint', (fx, x, y, dir) => glint(fx, x + dir * LANCE.x, y - LANCE.y, 5));

// The dive begins (its middle, `dir` its heading in degrees): light thrown back off the wings, a feather.
registerVfx('spades.archangel.dive', (fx, x, y, deg) => {
  const a = (deg * Math.PI) / 180;
  fx.lines(x, y, 5, 5, 18, PALE, 0.1, a + Math.PI, 1);
  flash(fx, x, y - 4, 5, 0.08);
  feathers(fx, x - Math.cos(a) * 6, y - 6, 2, a + Math.PI, 1.4, 0.8);
});
// Its line (every few ticks): a streak of pearl light behind it, motes shed along the way.
registerVfx('spades.archangel.streak', (fx, x, y, deg) => {
  const a = (deg * Math.PI) / 180;
  fx.gash(x - Math.cos(a) * 10, y - Math.sin(a) * 10, a, 20, PEARL_LIGHT, 0.12);
  fx.burst(x, y, { n: 2, ramp: GOLD, speed: [8, 20], angle: a + Math.PI, spread: 0.8, life: [0.3, 0.55], drag: 3, glow: 1, sizes: [[1, 1]] });
});

// Lodged (its feet): the blade bites the floor ahead: a pearl flash, the cloud thrown up, feathers shaken loose.
registerVfx('spades.archangel.lodge', (fx, x, y, dir) => {
  const bx = x + dir * BLADE;
  groundBurst(fx, bx, y, 1.1);
  flash(fx, bx, y - 3, 7, 0.1, GOLD);
  fx.light(bx, y - 4, 30, PEARL_LIGHT, 0.2);
  feathers(fx, x - dir * 4, y - 22, 3, UP, 2.4, 0.7);
  fx.juice.kick(0, 2);
});
// Halted in the air (its middle): a gust of feathers and light.
registerVfx('spades.archangel.halt', (fx, x, y, dir) => {
  fx.lines(x, y, 4, 4, 14, PALE, 0.08, fwd(-dir), 1.6);
  feathers(fx, x - dir * 3, y - 6, 3, UP, 2.6, 0.6);
});
// Tugging at the lodged spear: motes off the shaft, cloud crumbs at the blade.
registerVfx('spades.archangel.tug', (fx, x, y, dir) => {
  pearls(fx, x + dir * (BLADE - 6), y - 6, 2, 16, 3);
  fx.burst(x + dir * BLADE, y - 1, { n: 3, ramp: CLOUD.slice(1), speed: [20, 45], angle: UP, spread: 1, life: [0.25, 0.4], g: 380, sizes: [[1, 1]], lit: true });
});
// The wrench free: clods and light where the blade tears out; a great beat of air under the wings.
registerVfx('spades.archangel.wrench', (fx, x, y, dir) => {
  const bx = x + dir * BLADE;
  fx.burst(bx, y - 2, { n: 6, ramp: CLOUD, speed: [50, 110], angle: UP - dir * 0.3, spread: 1, life: [0.35, 0.6], g: 420, bounce: 0.3, sizes: [[1, 1], [2, 1]], lit: true });
  flash(fx, bx, y - 3, 4, 0.08, GOLD);
  dust(fx, x - dir * 6, y, -dir, 2, 1.1);
  dust(fx, x + dir * 6, y, dir, 2, 0.9);
});
// A climbing beat (its feet): a breath of air pushed down, a feather now and then.
registerVfx('spades.archangel.beat', (fx, x, y, dir) => {
  fx.burst(x - dir * 4, y + 2, { n: 4, ramp: CLOUD.slice(0, 3), speed: [20, 50], angle: Math.PI / 2, spread: 1.2, life: [0.25, 0.45], drag: 3, sizes: [[1, 1]], lit: true });
  if (Math.random() < 0.5) feathers(fx, x - dir * 8, y - 18, 1, UP, 2, 0.4);
});
// Keeping station: one loose feather drifting down.
registerVfx('spades.archangel.feather', (fx, x, y, dir) => feathers(fx, x - dir * 10, y - 6, 1, UP, 2.4, 0.3));

// Sanctus: the spear goes up (its middle): motes stream up the shaft.
registerVfx('spades.archangel.raise', (fx, x, y, dir) => {
  pearls(fx, x + dir * 6, y - 10, 6, 40, 4);
  fx.light(x, y - 16, 28, PEARL_LIGHT, 0.35);
});
registerVfx('spades.archangel.glint.up', (fx, x, y, dir) => glint(fx, x + dir * SKY.x, y - SKY.y, 5));

/** The marker on the floor (x, y the floor's top): a pale bar 32 px wide, gold-edged, re-drawn every 6 ticks. */
function marker(fx: Fx, x: number, y: number, locked: boolean): void {
  const life: [number, number] = [0.06, 0.06];
  fx.burst(x, y - 1, { n: 1, colors: [locked ? 0xd9b870 : 0xa8843f], speed: [0, 0], life, sizes: [[32, 1]] });
  fx.burst(x, y - 2, { n: 1, colors: [locked ? 0xffffff : 0xf4e3b5], speed: [0, 0], life, sizes: [[28, 1]] });
  fx.burst(x - 16, y - 2, { n: 1, colors: [VIOLET[1]], speed: [0, 0], life, sizes: [[1, 2]] });
  fx.burst(x + 15, y - 2, { n: 1, colors: [VIOLET[1]], speed: [0, 0], life, sizes: [[1, 2]] });
  if (locked) {
    fx.burst(x, y - 3, { n: 1, colors: [0xf4e3b5], speed: [0, 0], life, sizes: [[20, 1]], additive: true });
    if (Math.random() < 0.7) fx.burst(x, y - 3, { n: 1, ramp: GOLD, speed: [10, 26], angle: UP, spread: 0.2, life: [0.4, 0.7], drag: 1, glow: 1, sizes: [[1, 2]], jitter: 13 });
  } else if (Math.random() < 0.3) fx.burst(x, y - 3, { n: 1, ramp: GOLD, speed: [6, 14], angle: UP, spread: 0.3, life: [0.3, 0.5], drag: 1, sizes: [[1, 1]], jitter: 12 });
}
registerVfx('spades.archangel.mark', (fx, x, y) => marker(fx, x, y, false));
registerVfx('spades.archangel.marked', (fx, x, y) => marker(fx, x, y, true));
// The lock: a flash along the marker and a pale ring.
registerVfx('spades.archangel.lock', (fx, x, y) => {
  flash(fx, x, y - 2, 6, 0.1, GOLD);
  fx.ring(x, y - 2, 3, 18, PEARL_LIGHT, 0.2);
  fx.light(x, y - 8, 26, PEARL_LIGHT, 0.3);
});
// The column strikes (x, y the floor's top): the sheet's light, a ring, sparks and motes off its foot.
registerVfx('spades.archangel.column', (fx, x, y) => {
  fx.flipbook('spades-archangel', 'column', 6, x, y - 32, 20);
  flash(fx, x, y - 4, 9, 0.1, GOLD);
  fx.ring(x, y - 2, 4, 26, PEARL_LIGHT, 0.24, 2);
  fx.burst(x, y - 2, { n: 10, ramp: GOLD, speed: [60, 150], angle: UP, spread: 2.2, life: [0.2, 0.45], drag: 4, streak: 0.02, glow: 1 });
  dust(fx, x - 10, y, -1, 2, 1.2);
  dust(fx, x + 10, y, 1, 2, 1.2);
  pearls(fx, x, y - 20, 10, 40, 14);
  fx.light(x, y - 32, 48, PEARL_LIGHT, 0.4);
});

// Struck (the cue 16 px up, its middle): a star, feathers and pearl chips thrown away from Nil.
registerVfx('cue.enemy.archangel.hurt', (fx, x, y, dir) => {
  const away = fwd(-dir);
  fx.star(x, y, 3, 0xffffff, 0.07);
  feathers(fx, x, y - 4, 4, away, 1.6, 1.1);
  fx.burst(x, y, { n: 4, ramp: PEARL, speed: [40, 90], angle: away, spread: 1, life: [0.2, 0.4], g: 200, drag: 2, sizes: [[1, 1]], lit: true });
});
// It shatters (its middle): a burst of feathers and pearl light, the ink of its wingtips spattered.
registerVfx('spades.archangel.shatter', (fx, x, y) => {
  feathers(fx, x, y - 4, 18, UP, Math.PI * 2, 1.4);
  pearls(fx, x, y - 6, 14, 30, 12);
  spatter(fx, x - 6, y - 8, 4, UP, 2, 0.8);
});
// Death (its middle): a pale flash, the light going out, its soul.
registerVfx('enemy.archangel', (fx, x, y) => {
  flash(fx, x, y, 9, 0.14, GOLD);
  fx.ring(x, y, 4, 30, PEARL_LIGHT, 0.3);
  soul(fx, x, y - 6);
  fx.burst(x, y, { n: 3, ramp: INK, speed: [30, 70], angle: UP, spread: 2, life: [0.5, 0.8], g: 200, sizes: [[1, 1]], lit: true });
  fx.light(x, y, 40, PEARL_LIGHT, 0.3);
  fx.juice.rumble(0.25, 0.3, 90);
});
