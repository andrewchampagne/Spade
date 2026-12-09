/**
 * The Cinderback's effects (P3-HE-T06; the hooks: `kit.view.ts`). The tell (the rear-up): embers lifting off its back
 * spots and a warm breath of light; the smoulder through the rear-up (`dir` = its progress 0–1): more embers, hotter,
 * as the spots flare; the glint at its mouth on the windup's last frame. The spit: a burst of embers and a flash at
 * the mouth, a warm light. A glob landing (`proj.hearts-cinder`, the framework's impact hook): a hot flash, a splash of
 * embers that bounce and wink out, a puff of smoke, a brief light. The dart: dust and grit flung back; the scurry: dust.
 * Struck: a star, embers off the spots. Death: a flash, a spray of embers cooling, dust, its spirit. Offsets follow its
 * sheet (64×28, the feet on the bottom row, the body's centre on the frame's centre): the reared mouth ≈ 21 px ahead
 * and 22 up, the spitting mouth ≈ 24 ahead and 14 up, the back spots 12 up.
 */
import { puff, registerVfx } from '../../../../phaser/vfx.ts';
import { dust, EMBER, embers, flash, fwd, glint, grit, spirit, tufts, UP } from './kit.view.ts';

const REARED = { x: 21, y: 22 } as const;
const MOUTH = { x: 24, y: 14 } as const;
const SMOKE = [0x6e3a48, 0x45283f, 0x2a1a2e] as const;

registerVfx('cue.enemy.cinderback.tell', (fx, x, y0) => {
  const y = y0 + 16;
  embers(fx, x + 4, y - 12, UP, 4, 0.5, 1.2);
  fx.light(x + 4, y - 12, 22, 0xffc04a, 0.12);
});

registerVfx('hearts.cinderback.smoulder', (fx, x, y, k) => {
  const t = Math.max(0, Math.min(1, k));
  embers(fx, x + 2, y - 12, UP, 1 + Math.round(3 * t), 0.4 + 0.4 * t, 1.4);
  fx.light(x + 4, y - 12, 16 + Math.round(12 * t), 0xffc04a, 0.06 + 0.08 * t);
});

registerVfx('hearts.cinderback.glint', (fx, x, y, dir) => glint(fx, x + dir * REARED.x, y - REARED.y, 4));

registerVfx('hearts.cinderback.spit', (fx, x, y, dir) => {
  const mx = x + dir * MOUTH.x;
  const my = y - MOUTH.y;
  flash(fx, mx, my, 6, 0.08);
  embers(fx, mx, my, fwd(dir) - dir * 0.5, 8, 1.2, 0.8);
  fx.light(mx, my, 28, 0xffc04a, 0.2);
});

registerVfx('proj.hearts-cinder', (fx, x, y) => {
  flash(fx, x, y, 5, 0.08);
  fx.burst(x, y, { n: 10, ramp: EMBER, cool: 0.2, speed: [30, 100], angle: UP, spread: Math.PI * 1.2, life: [0.3, 0.6], g: 320, drag: 1.5, bounce: 0.4, glow: 1, flicker: 9, sizes: [[1, 1], [2, 1]] });
  puff(fx, x, y - 2, 0, -14, 2, 5, 0.45, SMOKE);
  fx.light(x, y, 22, 0xffc04a, 0.18);
});

registerVfx('hearts.cinderback.dart', (fx, x, y, dir) => {
  dust(fx, x - dir * 14, y, -dir, 2, 1.2);
  grit(fx, x - dir * 14, y - 1, fwd(-dir) - dir * 0.5, 3, 0.9, 0.6);
});

registerVfx('hearts.cinderback.scurry', (fx, x, y, dir) => dust(fx, x - dir * 12, y, -dir, 1, 0.7));

registerVfx('cue.enemy.cinderback.hurt', (fx, x, y, dir) => {
  fx.star(x, y + 6, 3, 0xffffff, 0.07);
  embers(fx, x, y + 4, fwd(-dir) - dir * 0.6, 4, 0.8, 1);
});

registerVfx('enemy.cinderback', (fx, x, y, dir) => {
  flash(fx, x, y, 8, 0.1);
  embers(fx, x, y - 2, UP, 12, 1.2, 1.6);
  tufts(fx, x, y, UP, 3, 0.6);
  dust(fx, x - dir * 12, y + 6, -dir, 2, 0.9);
  spirit(fx, x, y - 6);
  fx.light(x, y, 30, 0xffc04a, 0.16);
});
