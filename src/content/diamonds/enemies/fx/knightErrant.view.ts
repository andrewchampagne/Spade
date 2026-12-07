/**
 * The Knight-Errant's effects (P3-DI-T28; the hooks: `kit.view.ts`). The tells: grit as he sets his feet; the glints
 * on the windups' last frames (the combo's point low behind him, the shield's lozenge, the Oath's chambered point).
 * The combo: each slash a crescent gash through its arc with a shed of sparks (the overhead's bites the floor); the
 * riposte and the Oath's dashes a streak along the blade at chest height to the box's reach; the shield charge dust off
 * the back foot and speed lines, a puff every few ticks of the run, and a slam into a wall. The parry's clang flashes
 * pale blue. The kneel raises dust and the planted point sparks. Struck, he sheds sparks away from Nil; he dies in a
 * clatter of plate, scraps of his cape, a soul rising. Offsets follow his sheet (112×68, the body on x 44, the soles on
 * row 67): the combo's drawn point 28 px behind and 6 up, the shield's lozenge 14 ahead and 31 up, the Oath's point
 * 21 ahead and 23 up, the chest line 26 up.
 */
import { registerVfx } from '../../../../phaser/vfx.ts';
import { AZURE, clatter, CRIMSON, dust, flash, fwd, GILT, glint, PALE, PLATE, ROSE_LIGHT, soul, sparks, STEEL, streak, UP } from './kit.view.ts';

const PARRY_BLUE = [0xffffff, 0xc8d8ff, 0x2f6fd0, 0x1c4590] as const;
/** The screen angle of `deg` above the facing (0 forward, + up), mirrored for `dir` −1. */
const ang = (dir: number, deg: number): number => {
  const a = (deg * Math.PI) / 180;
  return dir >= 0 ? -a : Math.PI + a;
};

/** The tell (the cue 32 px over his feet): grit as he sets his feet. */
registerVfx('cue.enemy.knight-errant.tell', (fx, x, y0, dir) => dust(fx, x - dir * 4, y0 + 32, -dir, 2, 0.6));

registerVfx('diamonds.knight.glint.combo', (fx, x, y, dir) => glint(fx, x - dir * 28, y - 6, 5));
registerVfx('diamonds.knight.glint.shield', (fx, x, y, dir) => glint(fx, x + dir * 14, y - 31, 5));
registerVfx('diamonds.knight.glint.oath', (fx, x, y, dir) => glint(fx, x + dir * 21, y - 23, 5));

/** The slashes: a crescent of gashes through each arc, sparks shed off its end. */
const SLASH: Readonly<Record<string, { at: [number, number]; from: number; to: number; len: number }>> = {
  slash1: { at: [20, 30], from: -60, to: 60, len: 22 },
  slash2: { at: [22, 30], from: 60, to: -40, len: 24 },
  slash3: { at: [18, 34], from: 110, to: -70, len: 26 },
};
for (const [id, s] of Object.entries(SLASH))
  registerVfx(`diamonds.knight.${id}`, (fx, x, y, dir) => {
    const cx = x + dir * s.at[0] * 0.4;
    const cy = y - s.at[1];
    for (let i = 0; i < 3; i++) {
      const a = s.from + ((s.to - s.from) * (i + 0.5)) / 3;
      const r = s.len * 0.75;
      const px = cx + Math.cos((a * Math.PI) / 180) * r * dir;
      const py = cy - Math.sin((a * Math.PI) / 180) * r;
      // Each gash runs along the arc's tangent (the blade's travel).
      const tangent = a + (s.to < s.from ? -90 : 90);
      fx.gash(px, py, ang(dir, tangent), s.len * 0.55, i === 2 ? 0xffffff : PALE, 0.08 + i * 0.015);
    }
    const ex = cx + Math.cos((s.to * Math.PI) / 180) * s.len * dir;
    const ey = cy - Math.sin((s.to * Math.PI) / 180) * s.len;
    fx.burst(ex, ey, { n: 5, ramp: STEEL, speed: [40, 110], angle: ang(dir, s.to), spread: 1, life: [0.12, 0.26], drag: 4, glow: 1, sizes: [[1, 1]] });
    dust(fx, x - dir * 4, y, -dir, 1, 0.7);
    if (id === 'slash3') {
      // The overhead bites the floor in front of him.
      sparks(fx, x + dir * 26, y - 1, ang(dir, 30), 6, 0.9, 0.8);
      dust(fx, x + dir * 24, y, dir, 2, 1);
      fx.juice.rumble(0.2, 0.25, 60);
    }
    fx.juice.kick(dir > 0 ? 1 : -1, 0);
  });

/** The riposte and the Oath's dashes: the streak along the blade at chest height, sparks off the point, dust behind. */
registerVfx('diamonds.knight.thrust', (fx, x, y, dir) => {
  const ty = y - 26;
  streak(fx, x + dir * 30, ty, fwd(dir), 40);
  sparks(fx, x + dir * 50, ty, fwd(dir), 4, 0.8, 0.5);
  fx.lines(x + dir * 50, ty, 3, 4, 14, PALE, 0.08, fwd(-dir), 0.25);
  dust(fx, x - dir * 6, y, -dir, 3, 1);
  fx.light(x + dir * 48, ty, 16, ROSE_LIGHT, 0.08);
  fx.juice.kick(dir > 0 ? 1 : -1, 0);
});

/** The shield charge starts: dust thrown off the back foot, speed lines off the shield. */
registerVfx('diamonds.knight.charge', (fx, x, y, dir) => {
  dust(fx, x - dir * 6, y, -dir, 4, 1.3);
  fx.lines(x + dir * 14, y - 30, 4, 6, 18, PALE, 0.1, fwd(-dir), 0.5);
  fx.juice.kick(dir > 0 ? 1 : -1, 0);
});
registerVfx('diamonds.knight.dust', (fx, x, y, dir) => {
  dust(fx, x - dir * 4, y, -dir, 1, 1);
  fx.lines(x - dir * 10, y - 34, 2, 2, 12, 0xb8c2cf, 0.07, fwd(-dir), 0.4);
});

/** The shield slams a wall (the cue at its face): a flash, sparks back off it, a gold ring, grit. */
registerVfx('cue.enemy.knight-errant.impact', (fx, x, y, dir0) => {
  const back = fwd(-Math.sign(dir0 || 1));
  flash(fx, x, y, 7, 0.1);
  sparks(fx, x, y, back, 8, 1, 1.1);
  fx.ring(x, y, 3, 16, 0xe3b440, 0.16);
  fx.burst(x, y, { n: 5, ramp: fx.ground, speed: [40, 100], angle: back, spread: 1.4, life: [0.3, 0.6], g: 460, bounce: 0.35, sizes: [[1, 1]], lit: true });
  fx.juice.rumble(0.3, 0.3, 90);
});

/** The parry's clang (the cue at his guard): a pale-blue flash, a ring, sparks flung back at Nil. */
registerVfx('cue.enemy.knight-errant.parry', (fx, x, y, dir) => {
  flash(fx, x + dir * 8, y, 7, 0.12, PARRY_BLUE);
  fx.star(x + dir * 8, y, 5, 0xc8d8ff, 0.1);
  fx.ring(x + dir * 8, y, 3, 14, 0x2f6fd0, 0.16);
  sparks(fx, x + dir * 8, y, fwd(dir), 7, 1, 1);
  fx.burst(x, y, { n: 5, ramp: AZURE, speed: [20, 50], angle: UP, spread: 2.4, life: [0.4, 0.7], drag: 2, glow: 1, flicker: 8, sizes: [[1, 1]] });
});

/** The kneel after the Oath: dust at the knee, the planted point sparking. */
registerVfx('diamonds.knight.kneel', (fx, x, y, dir) => {
  dust(fx, x - dir * 6, y, -dir, 2, 0.8);
  dust(fx, x + dir * 4, y, dir, 1, 0.6);
  fx.burst(x + dir * 10, y - 1, { n: 5, ramp: STEEL, speed: [30, 90], angle: UP, spread: 1.6, life: [0.12, 0.25], drag: 4, glow: 1, g: 200, sizes: [[1, 1]] });
});

/** Struck (the cue 16 px up): a star, sparks and plate away from Nil. */
registerVfx('cue.enemy.knight-errant.hurt', (fx, x, y, dir) => {
  const away = fwd(-dir);
  fx.star(x, y - 8, 3, 0xffffff, 0.07);
  sparks(fx, x, y - 8, away, 5, 0.8, 1.1);
  fx.burst(x, y - 8, { n: 4, ramp: PLATE, speed: [50, 120], angle: away + dir * 0.6, spread: 1.2, life: [0.4, 0.8], g: 520, drag: 0.8, bounce: 0.45, sizes: [[1, 1]], lit: true });
});

/** Death (at his middle): a warm flash, plate clattering off, cape scraps, gilt, the soul, a rumble. */
registerVfx('enemy.knight-errant', (fx, x, y, dir) => {
  flash(fx, x, y, 11, 0.14);
  clatter(fx, x, y, 14, 1.1);
  fx.burst(x, y, { n: 6, ramps: [CRIMSON, GILT], speed: [30, 90], angle: UP, spread: 1.8, life: [0.8, 1.3], g: 110, drag: 2, wobble: 3, sizes: [[2, 1], [1, 1]], lit: true });
  dust(fx, x + dir * 10, y + 24, dir, 3, 1);
  soul(fx, x, y - 10);
  fx.light(x, y, 44, ROSE_LIGHT, 0.22);
  fx.juice.rumble(0.4, 0.45, 110);
});
