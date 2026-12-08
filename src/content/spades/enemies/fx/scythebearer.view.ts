/**
 * The Scythebearer's effects (P3-SP-T16; the hooks: `kit.view.ts`). Brain ids at the feet (`.headsman` for the
 * headsman; the cut at the cloud cell's middle, the wave at its front on the floor). Offsets are the 160×96 sheet's: the
 * glints on the scythe's blade drawn low behind him (56 px back, 22 up) and on the raised axe's edge (20 back, 90 up).
 * The tell: a crimson flare at the eyes (43 px up), dust kicked back as he sets his feet. The swing: an arc of speed
 * lines over his head and down in front (the scythe's 4-tile round; the axe's fall). The strike: the blade bites the
 * cloud ahead (the scythe 52 px, the axe 38), a burst of cloud and a pearl light, the camera kicked. The cut: a cloud
 * cell bursts into pearl wisps and drifting cloud. The wave: cloud thrown up at its front, dust running on. The haul: clods
 * of cloud as the blade is dragged out. Struck: ink and a star. Death: a crimson flash, ink, the cassock's dust, the soul.
 */
import { chips, motes, registerVfx, type Fx } from '../../../../phaser/vfx.ts';
import { CLOUD, CRIMSON, dust, EARTH, eyeFlare, flash, fwd, glint, groundBurst, INK, PALE, PEARL, PEARL_LIGHT, soul, spatter, UP } from './kit.view.ts';

type Draw = (fx: Fx, x: number, y: number, dir: number, axe: boolean) => void;
/** Registers an effect for both looks (`<id>` and `<id>.headsman`). */
const both = (id: string, draw: Draw): void => {
  registerVfx(`spades.scythebearer.${id}`, (fx, x, y, dir) => draw(fx, x, y, dir, false));
  registerVfx(`spades.scythebearer.${id}.headsman`, (fx, x, y, dir) => draw(fx, x, y, dir, true));
};
/** Where the blade bites the cloud (px ahead of the feet). */
const bite = (axe: boolean): number => (axe ? 38 : 52);

both('tell', (fx, x, y, dir) => {
  eyeFlare(fx, x + dir * 8, y - 43, 3);
  dust(fx, x - dir * 10, y, -dir, 2, 0.8);
});

both('glint', (fx, x, y, dir, axe) => (axe ? glint(fx, x - dir * 20, y - 90, 6) : glint(fx, x - dir * 56, y - 22, 6)));

/** The swing: speed lines round over his head and down in front. */
both('swing', (fx, x, y, dir, axe) => {
  if (axe) fx.lines(x + dir * 20, y - 50, 5, 16, 36, PALE, 0.09, fwd(dir) + dir * 1.1, 0.7);
  else {
    fx.lines(x - dir * 6, y - 70, 4, 18, 40, PALE, 0.1, fwd(dir) - dir * 0.25, 0.6);
    fx.lines(x + dir * 40, y - 46, 4, 16, 34, PALE, 0.1, fwd(dir) + dir * 1.0, 0.6);
  }
});

/** The blade bites the cloud ahead. */
both('strike', (fx, x, y, dir, axe) => {
  const bx = x + dir * bite(axe);
  groundBurst(fx, bx, y, axe ? 1.5 : 1.3);
  fx.burst(bx, y - 2, { n: 8, ramp: CLOUD, speed: [40, 110], angle: UP + dir * 0.3, spread: 0.9, life: [0.3, 0.5], g: 420, sizes: [[1, 1], [2, 1]], lit: true });
  dust(fx, bx + dir * 8, y, dir, 3, 1.3);
  fx.light(bx, y - 4, 32, PEARL_LIGHT, 0.14);
  fx.juice.kick(0, axe ? 4 : 3);
});

/** A cloud cell cut away: it bursts into drifting cloud and pearl wisps (at the cell's middle). */
registerVfx('spades.scythebearer.cut', (fx, x, y, dir) => {
  fx.burst(x, y, { n: 10, ramp: CLOUD, speed: [20, 70], angle: fwd(dir), spread: 2.4, life: [0.4, 0.8], drag: 3, g: 60, sizes: [[2, 2], [3, 2], [1, 1]], lit: true });
  motes(fx, x, y, 4, PEARL, 8, 6);
  fx.lines(x - dir * 6, y, 2, 6, 12, PALE, 0.08, fwd(dir), 0.3);
});

/** The headsman's shockwave front: cloud thrown up, dust running on. */
registerVfx('spades.scythebearer.wave', (fx, x, y, dir) => {
  fx.burst(x, y - 1, { n: 4, ramp: CLOUD, speed: [30, 80], angle: UP + dir * 0.35, spread: 0.5, life: [0.2, 0.35], g: 460, sizes: [[1, 1], [2, 1]], lit: true });
  dust(fx, x, y, dir, 1, 0.9);
});

both('haul', (fx, x, y, dir) => {
  fx.burst(x, y - 2, { n: 7, ramp: CLOUD, speed: [40, 110], angle: UP - dir * 0.4, spread: 1, life: [0.35, 0.6], g: 480, bounce: 0.3, sizes: [[1, 1], [2, 1]], lit: true });
  chips(fx, x, y - 1, 2, EARTH, 0.5);
  dust(fx, x, y, -dir, 2, 0.8);
});

both('turn', (fx, x, y, dir) => dust(fx, x + dir * 8, y, dir, 2, 0.7));
both('step', (fx, x, y, dir) => dust(fx, x - dir * 4, y, -dir, 1, 0.6));

/** Struck (the cue at his middle): a star and ink spattered away from Nil. */
registerVfx('cue.enemy.scythebearer.hurt', (fx, x, y, dir) => {
  fx.star(x, y, 3, 0xffffff, 0.07);
  spatter(fx, x, y, 6, fwd(-dir) - dir * 0.3, 1.2, 0.9);
});

/** Death (at his middle): a crimson flash, ink, the cassock's dust as he falls, the soul. */
registerVfx('enemy.scythebearer', (fx, x, y, dir) => {
  flash(fx, x, y - 6, 9, 0.12, [0xffffff, ...CRIMSON]);
  spatter(fx, x, y, 12, UP, 1.8, 1.1);
  chips(fx, x, y - 8, 10, INK, 1.1);
  groundBurst(fx, x + dir * 14, y + 28, 1);
  soul(fx, x, y - 14);
});
