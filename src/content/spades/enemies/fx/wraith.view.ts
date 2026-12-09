/**
 * The Wraith's effects (P3-SP-T05; the hooks: `kit.view.ts`). Offsets follow its sheet (56×48, its middle on the
 * frame's centre, facing right): the brain emits at its middle. Reared back (the seraph redraw, P3-SP-T10), the cocked
 * lower wing-blade's point sits ≈ 18 px behind and 4 up; the face ≈ 3 ahead and 5 up. The tell: a violet breath off the rune and the eyes flaring. The lunge: a violet gash along its line, then
 * smears of claw-light every few ticks; spent: ink wisps shed. Fading: a ring of violet specks drawn in and a cold
 * shimmer; forming: specks gathering. Its wisps drift off the tail now and then. A blow passing through it: a few violet
 * specks (no spark). Struck: ink and a violet chip; it dies unravelling into ink strands, its mask's chips falling, the
 * soul rising. View-only (Math.random is fine).
 */
import { registerVfx, type Fx } from '../../../../phaser/vfx.ts';
import { eyeFlare, flash, fwd, glint, INK, PALE, PEARL_LIGHT, soul, spatter, UP, VIOLET } from './kit.view.ts';

const RUNE = [0xffffff, 0x9d6ad8, 0x6b3fa0] as const;
const CLAW = { x: -18, y: -4 } as const;
const MASK = { x: 3, y: -5 } as const;

/** Violet specks: small cold lights that drift and wink out. */
function specks(fx: Fx, x: number, y: number, n: number, angle = UP, spread = Math.PI * 2, speed = 18, jitter = 4): void {
  fx.burst(x, y, { n, ramp: RUNE, speed: [speed * 0.4, speed], angle, spread, life: [0.35, 0.7], drag: 2.5, glow: 1, flicker: 10, sizes: [[1, 1]], jitter });
}

/** Ink wisps: dark curls that rise a little and fade (thin smoke as specks). */
function wisps(fx: Fx, x: number, y: number, n: number, angle = UP, power = 1): void {
  fx.burst(x, y, { n, ramp: INK, speed: [6 * power, 18 * power], angle, spread: 1.2, life: [0.5, 0.9], g: -10, drag: 1.5, wobble: 2, sizes: [[1, 1], [2, 1]], jitter: 3 });
}

// The rear-back begins: the rune breathes violet, the eyes flare, a cold breath of light.
registerVfx('spades.wraith.tell', (fx, x, y, dir) => {
  specks(fx, x + dir, y + 1, 6, UP, 2.4, 22, 3);
  for (const dx of [2, 4]) eyeFlare(fx, x + dir * dx, y - 5, 2);
  fx.light(x, y, 20, VIOLET[1], 0.35);
});
registerVfx('spades.wraith.glint', (fx, x, y, dir) => glint(fx, x + dir * CLAW.x, y + CLAW.y, 4));

// The lunge (`dir` its heading in degrees): a violet gash thrown along its line and a puff of ink behind.
registerVfx('spades.wraith.lunge', (fx, x, y, deg) => {
  const a = (deg * Math.PI) / 180;
  fx.gash(x + Math.cos(a) * 8, y + Math.sin(a) * 8, a, 22, VIOLET[1], 0.1);
  fx.lines(x, y, 4, 4, 14, PALE, 0.08, a + Math.PI, 0.6);
  wisps(fx, x - Math.cos(a) * 8, y - Math.sin(a) * 8, 4, a + Math.PI, 1.4);
});
// Along its line (every few ticks): a smear of claw-light, ink shed behind.
registerVfx('spades.wraith.smear', (fx, x, y, deg) => {
  const a = (deg * Math.PI) / 180;
  fx.gash(x + Math.cos(a) * 6, y + Math.sin(a) * 6 + 2, a, 16, PALE, 0.07);
  fx.burst(x, y, { n: 2, ramp: RUNE, speed: [10, 24], angle: a + Math.PI, spread: 0.7, life: [0.25, 0.45], drag: 3, glow: 1, sizes: [[1, 1]] });
  wisps(fx, x - Math.cos(a) * 6, y - Math.sin(a) * 6, 1, a + Math.PI);
});
// Spent at the lunge's end: ink wisps shed, the rune dims.
registerVfx('spades.wraith.spent', (fx, x, y, dir) => {
  wisps(fx, x - dir * 4, y + 4, 4, UP, 1);
  specks(fx, x + dir, y + 1, 2, UP, 1.2, 10, 2);
});

// Fading: violet specks drawn off its edge and a cold shimmer; forming: specks gathering in, a breath of light.
registerVfx('spades.wraith.fade', (fx, x, y) => {
  fx.ring(x, y, 9, 3, VIOLET[1], 0.25);
  specks(fx, x, y, 10, UP, Math.PI * 2, 26, 8);
  fx.light(x, y, 18, VIOLET[0], 0.3);
});
registerVfx('spades.wraith.form', (fx, x, y) => {
  fx.ring(x, y, 2, 10, VIOLET[1], 0.2);
  specks(fx, x, y, 6, UP, Math.PI * 2, 12, 9);
});
// Floating: a wisp off its tail now and then.
registerVfx('spades.wraith.wisp', (fx, x, y, dir) => wisps(fx, x - dir * 10, y + 7, 1, UP, 0.6));
// A blow passing through it (faded): a few specks scattered, nothing struck.
registerVfx('spades.wraith.pass', (fx, x, y, dir) => specks(fx, x, y, 4, fwd(-dir), 1.6, 30, 4));

// Struck (the cue 16 px up: its middle): ink thrown off and a violet chip away from Nil.
registerVfx('cue.enemy.wraith.hurt', (fx, x, y, dir) => {
  const away = fwd(-dir);
  fx.star(x, y, 3, 0xffffff, 0.07);
  spatter(fx, x, y, 4, away, 1.2, 0.8);
  specks(fx, x, y, 3, away, 1, 40, 2);
});
// It unravels (its middle): ink strands falling apart, the mask's chips dropping, the rune's light.
registerVfx('spades.wraith.unravel', (fx, x, y, dir) => {
  wisps(fx, x, y + 2, 10, UP, 1.4);
  fx.burst(x + dir * MASK.x, y + MASK.y, { n: 4, ramp: [0xffffff, 0xf2f1f7, 0xdcdbe9, 0x7d78a6], speed: [20, 50], angle: UP, spread: 1.6, life: [0.5, 0.8], g: 300, bounce: 0.2, sizes: [[1, 1], [2, 1]], lit: true });
  specks(fx, x, y, 8, UP, 2.4, 30, 4);
});
// Death (its middle): a violet-pearl flash, its soul rising.
registerVfx('enemy.wraith', (fx, x, y) => {
  flash(fx, x, y, 6, 0.12, [0xffffff, 0xf4e3b5, 0x9d6ad8, 0x6b3fa0]);
  fx.ring(x, y, 3, 18, VIOLET[1], 0.24);
  soul(fx, x, y - 4);
  fx.light(x, y, 26, PEARL_LIGHT, 0.3);
});
