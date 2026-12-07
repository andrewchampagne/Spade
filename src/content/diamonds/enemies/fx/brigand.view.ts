/**
 * The Brigand's effects (P3-DI-T29; the hooks: `kit.view.ts`). The tell (the crouch): grit scuffed from his feet. The
 * glint on the near knife (the cutthroat's, low at his knee) or the cudgel's head (the footpad's, cocked over his
 * shoulder) at the windup's last frame. The rush (the brain's `diamonds.brigand.dash` / `.rush`): a burst of dust off
 * the back foot, a pale slash streak along his line, then dust and speed lines streaming behind him. The cutthroat's
 * skid: dust thrown forward off his braced feet; his turn: a flick of grit. The footpad's smash: a ring of dust either
 * side, stone grit, a thud of the camera. Struck: leather scraps and a spark off the blade, away from Nil. Death: crimson
 * cloth scraps, dust, the soul. Offsets follow its sheet (64×38, the body's centre on the frame's centre, the soles on
 * row 37): the cutthroat's glint 4 px up at his centre, the footpad's 9 px behind and 23 up; the slash at knee height.
 */
import { registerVfx, type Fx } from '../../../../phaser/vfx.ts';
import { CRIMSON, dust, flash, fwd, glint, OAK, PALE, ROSE_LIGHT, soul, sparks, streak, UP } from './kit.view.ts';

const GLINT = { cutthroat: { x: 0, y: 4 }, footpad: { x: -9, y: 23 } } as const;
const KNEE = 7;

/** The tell (the cue 16 px over the feet): he drops into his crouch, grit scuffed from his feet. */
registerVfx('cue.enemy.brigand.tell', (fx, x, y0, dir) => {
  const feet = y0 + 16;
  dust(fx, x - dir * 3, feet, -dir, 1, 0.6);
  fx.burst(x, feet - 1, { n: 3, ramp: fx.ground, speed: [20, 50], angle: UP - dir * 0.6, spread: 0.8, life: [0.25, 0.4], g: 420, sizes: [[1, 1]], lit: true });
});

registerVfx('diamonds.brigand.glint', (fx, x, y, dir) => glint(fx, x + dir * GLINT.cutthroat.x, y - GLINT.cutthroat.y, 4));
registerVfx('diamonds.brigand.glint.footpad', (fx, x, y, dir) => glint(fx, x + dir * GLINT.footpad.x, y - GLINT.footpad.y, 5));

/** The launch (at the feet): dust off the back foot, the slash streak along his line, a kick of the camera. */
function launch(fx: Fx, x: number, y: number, dir: number, slash: boolean): void {
  dust(fx, x - dir * 6, y, -dir, 3, 1.3);
  fx.burst(x - dir * 6, y - 1, { n: 4, ramp: fx.ground, speed: [50, 110], angle: fwd(-dir) - dir * 0.4, spread: 0.6, life: [0.25, 0.45], g: 400, bounce: 0.3, sizes: [[1, 1]], lit: true });
  if (slash) streak(fx, x + dir * 20, y - KNEE, fwd(dir), 30, PALE);
  fx.juice.kick(Math.sign(dir || 1), 0);
}
registerVfx('diamonds.brigand.dash', (fx, x, y, dir) => launch(fx, x, y, dir, true));
registerVfx('diamonds.brigand.dash.footpad', (fx, x, y, dir) => launch(fx, x, y, dir, false));

/** The rush (every few ticks, at the feet): dust kicked back, speed lines streaming behind him. */
registerVfx('diamonds.brigand.rush', (fx, x, y, dir) => {
  dust(fx, x - dir * 5, y, -dir, 1, 1);
  fx.lines(x - dir * 8, y - 12, 3, 3, 14, PALE, 0.07, fwd(-dir), 0.35);
  fx.lines(x + dir * 12, y - KNEE, 2, 2, 8, 0xeef2f6, 0.06, fwd(-dir), 0.2);
});
registerVfx('diamonds.brigand.rush.footpad', (fx, x, y, dir) => {
  dust(fx, x - dir * 5, y, -dir, 1, 1);
  fx.lines(x - dir * 8, y - 14, 3, 3, 12, PALE, 0.07, fwd(-dir), 0.35);
});

/** The skid (at the feet): dust thrown forward off his braced feet, a scrape of grit. */
registerVfx('diamonds.brigand.skid', (fx, x, y, dir) => {
  dust(fx, x + dir * 4, y, dir, 3, 1.2);
  fx.burst(x + dir * 5, y - 1, { n: 4, ramp: fx.ground, speed: [40, 90], angle: fwd(dir) - dir * 0.5, spread: 0.6, life: [0.25, 0.45], g: 420, bounce: 0.3, sizes: [[1, 1]], lit: true });
});
registerVfx('diamonds.brigand.skid.footpad', (fx, x, y, dir) => dust(fx, x + dir * 4, y, dir, 1, 0.8));

/** The turn (at the feet): a flick of grit as he spins round. */
registerVfx('diamonds.brigand.turn', (fx, x, y, dir) => dust(fx, x - dir * 2, y, -dir, 2, 0.8));

/** The footpad's smash (at the feet): a ring of dust either side, stone grit flung up, a thud. */
registerVfx('diamonds.brigand.smash.footpad', (fx, x, y, dir) => {
  const hx = x + dir * 8;
  flash(fx, hx, y - 2, 6, 0.08);
  for (const d of [-1, 1]) dust(fx, hx + d * 4, y, d, 3, 1.4);
  fx.burst(hx, y - 1, { n: 8, ramp: fx.ground, speed: [60, 140], angle: UP, spread: 1.4, life: [0.35, 0.65], g: 480, bounce: 0.35, sizes: [[1, 1], [2, 1]], lit: true });
  fx.burst(hx, y - 2, { n: 3, ramp: OAK, speed: [40, 90], angle: UP, spread: 1.2, life: [0.3, 0.55], g: 480, sizes: [[1, 1]], lit: true });
  fx.ring(hx, y - 1, 3, 20, 0xb8c2cf, 0.14);
  fx.light(hx, y - 4, 20, ROSE_LIGHT, 0.1);
  fx.juice.kick(0, 2);
});

/** Struck (the cue 16 px up): a star, leather scraps and a spark off a blade, away from Nil. */
registerVfx('cue.enemy.brigand.hurt', (fx, x, y, dir) => {
  const away = fwd(-dir);
  fx.star(x, y, 3, 0xffffff, 0.07);
  fx.burst(x, y, { n: 4, ramp: CRIMSON, speed: [40, 100], angle: away, spread: 1, life: [0.4, 0.7], g: 200, drag: 2, wobble: 3, sizes: [[2, 1], [1, 1]], lit: true });
  sparks(fx, x, y + 4, away, 2, 0.5, 1);
});

/** Death (at his middle): a warm flash, crimson cloth scraps drifting, dust where he falls, the soul. */
registerVfx('enemy.brigand', (fx, x, y, dir) => {
  flash(fx, x, y, 7, 0.1);
  fx.burst(x, y, { n: 7, ramp: CRIMSON, speed: [30, 90], angle: UP, spread: 1.8, life: [0.7, 1.2], g: 110, drag: 2, wobble: 3, sizes: [[2, 1], [1, 1]], lit: true });
  dust(fx, x - dir * 6, y + 12, -dir, 2, 0.9);
  soul(fx, x, y - 8);
  fx.light(x, y, 28, ROSE_LIGHT, 0.14);
});
