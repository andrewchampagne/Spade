/**
 * The Squire's effects (P3-DI-T26; the hooks: `kit.view.ts`). The tell scrapes steel as the weapon is drawn back; the
 * point catches a glint on the windup's last frame; the thrust drives a streak along the blade with sparks shed off the
 * point and dust from the pushing foot (longer for the spear); the point scrapes the ground as it drops in the
 * recovery (the punish). A struck squire sheds sparks and mail away from Nil; the buckler splits in oak splinters with
 * a dull clang; it dies in a clatter of plate, a little dust, a soul rising. Offsets follow its sheet (56×32, the body
 * on x 18, the soles on row 31): the guard hand 4 px ahead and 12 up, the drawn-back point 9 (spear 20) ahead and 12
 * up, the thrust line 11 up with the point at the box's end, 23 (spear 35) ahead.
 */
import { registerVfx } from '../../../../phaser/vfx.ts';
import { AZURE, clatter, CRIMSON, dust, flash, fwd, GILT, glint, OAK, PALE, PLATE, ROSE_LIGHT, soul, sparks, STEEL, streak, UP } from './kit.view.ts';

const REACH = { sword: 23, spear: 35 } as const;
const POINT_BACK = { sword: 9, spear: 20 } as const;

for (const kind of ['sword', 'spear'] as const) {
  const tag = kind === 'spear' ? '.spear' : '';
  registerVfx(`diamonds.squire.glint${tag}`, (fx, x, y, dir) => glint(fx, x + dir * POINT_BACK[kind], y - 12, kind === 'spear' ? 5 : 4));
  registerVfx(`diamonds.squire.thrust${tag}`, (fx, x, y, dir) => {
    const tip = REACH[kind];
    const ty = y - 11;
    const px = x + dir * tip;
    streak(fx, x + dir * (tip * 0.55), ty, fwd(dir), tip * 0.9);
    sparks(fx, px, ty, fwd(dir), kind === 'spear' ? 5 : 4, 0.8, 0.5);
    fx.burst(px, ty, { n: 4, ramp: STEEL, speed: [30, 70], angle: fwd(dir), spread: 1.2, life: [0.15, 0.3], drag: 4, glow: 1, sizes: [[1, 1]] });
    dust(fx, x - dir * 3, y, -dir, 2, 0.8);
    fx.light(px, ty, 14, ROSE_LIGHT, 0.08);
    fx.juice.kick(dir > 0 ? 1 : -1, 0);
  });
  // The point drops and scrapes the floor (the recovery's third frame): sparks skitter forward, grit.
  registerVfx(`diamonds.squire.scrape${tag}`, (fx, x, y, dir) => {
    const px = x + dir * (kind === 'spear' ? 30 : 17);
    fx.burst(px, y - 1, { n: 5, ramp: STEEL, speed: [60, 140], angle: fwd(dir) - dir * 0.25, spread: 0.6, life: [0.1, 0.22], drag: 5, streak: 0.018, glow: 1, g: 200 });
    fx.burst(px, y - 1, { n: 3, ramp: fx.ground, speed: [20, 60], angle: UP + dir * 0.6, spread: 0.8, life: [0.3, 0.5], g: 400, sizes: [[1, 1]], lit: true });
  });
}

/** The tell: steel scraping as the weapon is drawn back from the guard (the cue sits 16 px over its feet). */
registerVfx('cue.enemy.squire.tell', (fx, x, y0, dir) => {
  const y = y0 + 4;
  fx.burst(x + dir * 4, y, { n: 3, ramp: STEEL, speed: [40, 90], angle: fwd(-dir), spread: 0.7, life: [0.1, 0.2], drag: 5, streak: 0.016, glow: 1 });
  fx.star(x + dir * 5, y, 2, PALE, 0.07);
});

/** Struck: a star, sparks and mail rings away from Nil (the cue 16 px up: the helm; the body is ~6 px lower). */
registerVfx('cue.enemy.squire.hurt', (fx, x, y0, dir) => {
  const y = y0 + 6;
  const away = fwd(-dir);
  fx.star(x, y, 3, 0xffffff, 0.07);
  sparks(fx, x, y, away, 5, 0.7, 1.1);
  fx.burst(x, y, { n: 4, ramp: PLATE, speed: [50, 120], angle: away + dir * 0.6, spread: 1.2, life: [0.4, 0.8], g: 520, drag: 0.8, bounce: 0.45, sizes: [[1, 1]], lit: true });
});

/** The buckler splits (the cue at its face): oak splinters, steel rim sparks, a dull clang of light. */
registerVfx('cue.enemy.squire.break', (fx, x, y, dir) => {
  flash(fx, x, y, 5, 0.1);
  fx.burst(x, y, { n: 9, ramp: OAK, speed: [60, 170], angle: UP + dir * 0.5, spread: 2.2, life: [0.6, 1.2], g: 560, drag: 0.6, bounce: 0.35, shape: 'shard', spin: 3, sizes: [[3, 1], [2, 1], [4, 1]], lit: true });
  sparks(fx, x, y, fwd(dir), 4, 0.6, 1.6);
  fx.ring(x, y, 2, 12, 0xb8c2cf, 0.16);
});

/** Death (at its middle): a warm flash, plate clattering off, a scrap of tabard, dust at its feet, the soul. */
registerVfx('enemy.squire', (fx, x, y, dir) => {
  flash(fx, x, y, 7, 0.12);
  clatter(fx, x, y, 8, 0.9);
  fx.burst(x, y, { n: 3, ramps: [AZURE, GILT, CRIMSON], speed: [30, 80], angle: UP, spread: 1.6, life: [0.7, 1.1], g: 120, drag: 2, wobble: 3, sizes: [[2, 1], [1, 1]], lit: true });
  dust(fx, x + dir * 6, y + 8, dir, 2, 0.6);
  soul(fx, x, y - 4);
  fx.light(x, y, 30, ROSE_LIGHT, 0.2);
  fx.juice.rumble(0.25, 0.35, 80);
});
