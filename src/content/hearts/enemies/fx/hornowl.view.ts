/**
 * The Hornowl's effects (P3-HE-T05; the hooks: `kit.view.ts`). The flare (the tell): a whoosh of pale air lines off
 * the wings thrown wide and loose feathers; the glint in its eyes at the windup's last frame. Its **shadow**
 * (`hearts.hornowl.shadow`, `dir` = the flare's progress 0–1, on the floor under the mark): a dark plum ellipse on the
 * floor's lip, wider and darker as the flare builds, so it reads on the bright leaf litter. The dive: a burst of air and
 * feathers, a kick of the camera; streaks behind it (`dir` = its heading, radians). The pull-out: a puff of air and
 * feathers; the climb's downstrokes: air pushed down under it. Struck terrain: dust, grit, feathers. Struck: a star and
 * feathers. Death: a flash, a drift of feathers, its ember spirit. Offsets follow its sheet (64×48, the frame 10 px
 * below the feet, the body's centre on the frame's centre): the eyes ≈ 8 px ahead and 18 up.
 */
import { registerVfx } from '../../../../phaser/vfx.ts';
import { dust, flash, fwd, glint, grit, PALE, spirit, tufts, UP } from './kit.view.ts';

const EYES = { x: 7, y: 19 } as const;
/** The shadow's two tones: the deepest violet and the forest's darkest rock. */
const SHADOW = [0x1d1430, 0x2a1a2e] as const;

registerVfx('cue.enemy.hornowl.tell', (fx, x, y0, dir) => {
  const y = y0 + 11;
  fx.lines(x, y - 14, 6, 10, 24, PALE, 0.08, UP, Math.PI * 1.4);
  tufts(fx, x - dir * 6, y - 16, UP, 4, 0.7);
});

registerVfx('hearts.hornowl.flare', (fx, x, y, dir) => tufts(fx, x - dir * 4, y - 20, UP + dir * 0.4, 3, 0.6));

registerVfx('hearts.hornowl.glint', (fx, x, y, dir) => {
  glint(fx, x + dir * EYES.x, y - EYES.y, 4);
  fx.star(x + dir * (EYES.x - 4), y - EYES.y, 2, 0xffd36e, 0.1);
});

/** The shadow at the mark (x, y on the floor's top): a dark ellipse on the lip, growing (k = the flare's progress). */
registerVfx('hearts.hornowl.shadow', (fx, x, y, k) => {
  const t = Math.max(0, Math.min(1, k));
  const w = Math.round(8 + 22 * t * (2 - t));
  const life: [number, number] = [0.05, 0.05];
  fx.burst(x, y, { n: 1, colors: [SHADOW[0]], speed: [0, 0], life, sizes: [[w, 1]] });
  fx.burst(x, y + 1, { n: 1, colors: [SHADOW[t > 0.5 ? 0 : 1]], speed: [0, 0], life, sizes: [[Math.max(4, w - 6), 1]] });
  if (t > 0.3) fx.burst(x, y - 1, { n: 1, colors: [SHADOW[1]], speed: [0, 0], life, sizes: [[Math.max(4, w - 10), 1]] });
});

registerVfx('hearts.hornowl.dive', (fx, x, y, dir) => {
  fx.lines(x - dir * 6, y, 5, 6, 20, PALE, 0.08, fwd(-dir) + UP * 0.2, 0.9);
  tufts(fx, x - dir * 8, y - 4, fwd(-dir) + 0.6 * dir, 4, 0.9);
  fx.juice.kick(Math.sign(dir || 1), 1);
});

registerVfx('hearts.hornowl.streak', (fx, x, y, a) => {
  fx.lines(x, y, 3, 8, 20, PALE, 0.06, a + Math.PI, 0.45);
  fx.burst(x, y, { n: 1, ramp: [0x3a98a8, 0x1f6377], speed: [10, 24], angle: a + Math.PI, spread: 0.6, life: [0.3, 0.5], drag: 3, sizes: [[2, 1]], wobble: 2, lit: true });
});

registerVfx('hearts.hornowl.strike', (fx, x, y, dir) => {
  dust(fx, x + dir * 6, y, dir, 3, 1.2);
  grit(fx, x + dir * 8, y - 2, UP - dir * 0.5, 5, 1, 1);
  tufts(fx, x, y - 10, UP, 6, 1);
  fx.juice.kick(0, 1);
});

registerVfx('hearts.hornowl.pullout', (fx, x, y, dir) => {
  fx.ring(x, y + 4, 3, 14, PALE, 0.1);
  tufts(fx, x - dir * 4, y, fwd(-dir) + 0.4 * dir, 3, 0.6);
});

/** A downstroke in the climb (at the feet): air pushed down under the wings. */
registerVfx('hearts.hornowl.beat', (fx, x, y) => fx.lines(x, y + 2, 4, 4, 14, PALE, 0.05, Math.PI / 2, 0.9));

registerVfx('cue.enemy.hornowl.hurt', (fx, x, y, dir) => {
  fx.star(x, y + 2, 3, 0xffffff, 0.07);
  tufts(fx, x, y + 2, fwd(-dir), 6, 1.1);
});

registerVfx('enemy.hornowl', (fx, x, y) => {
  flash(fx, x, y, 8, 0.1);
  tufts(fx, x, y, UP, 14, 1.2);
  spirit(fx, x, y - 6);
  fx.light(x, y, 30, 0xffd36e, 0.14);
});
