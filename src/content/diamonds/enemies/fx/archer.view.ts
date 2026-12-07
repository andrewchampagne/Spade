/**
 * The Longbow Archer's effects (P3-DI-T26; the hooks: `kit.view.ts`). The tell plants its stance (a scuff of dust, a
 * creak off the bow); the arrowheads (the bolt's point, the fire arrow's flame) catch a glint on the draw's last
 * frame; each loose snaps the string (a flick of pale lines along the shot, a breath of dust off it), the crossbow
 * thunks (a flash at the nut, steel sparks, a puff off the prod, a kick), the fire arrow whooshes away in embers.
 * The shots land in wood splinters and grit (the bolt: a hard thunk of sparks and chips; the fire arrow: a flare of
 * embers, a lick of flame, smoke). In the duck the crossbow's crank clicks and the bolt drops in, the fire arrow
 * catches at the pot; the carried fire arrow sheds embers. Struck, it sheds cloth and leather; it dies in a little
 * dust and its soul, the quiver spilling arrows (the crossbow clattering, the fire arrow guttering in the grass).
 * Offsets follow its sheet (48×36, the body on x 20, the soles on row 35; px from the feet, facing right): the
 * arrowheads at full draw 19 ahead and 21 up (the bolt 18.5 and 19.6), the loose at the hand (the cue: 9 ahead, 18 up).
 */
import { registerVfx, type Fx } from '../../../../phaser/vfx.ts';
import { clatter, dust, EMBER, flash, fwd, GLINT, glint, OAK, PALE, PLATE, ROSE_LIGHT, soul, sparks, STEEL, UP } from './kit.view.ts';

const LEATHER = [0x8e5a3a, 0x6b3d27, 0x46261a] as const;
const MAROON = [0xa3303f, 0x7a1f30, 0x571424] as const;
const SMOKE = [0x6b3d27, 0x46261a, 0x2a1610] as const;
const FLAME = [0xffffff, GLINT, 0xffb070, 0xc8504f] as const;
const TIP = { longbow: [19, -21], crossbow: [18.5, -19.6], fire: [19, -21] } as const;

/** Embers that rise and wink out (a burning arrowhead). */
function embers(fx: Fx, x: number, y: number, n: number, power = 1): void {
  fx.burst(x, y, { n, ramp: EMBER, cool: 0.2, speed: [10 * power, 34 * power], angle: UP, spread: 1.1, life: [0.35, 0.7], g: -30, drag: 1.5, glow: 1, flicker: 8, sizes: [[1, 1]] });
}

/** Thin smoke: dim specks rising and swaying (puffs read as balls). */
function wisp(fx: Fx, x: number, y: number, n: number): void {
  fx.burst(x, y, { n, ramp: SMOKE, speed: [6, 16], angle: UP, spread: 0.5, life: [0.6, 1.1], g: -8, drag: 1.2, sizes: [[1, 1], [2, 1]], wobble: 1, jitter: 1, lit: true });
}

/** Splinters of an arrow's shaft (or the wood it hit), tumbling and settling. */
function splinters(fx: Fx, x: number, y: number, angle: number, n: number, power = 1): void {
  fx.burst(x, y, { n, ramp: OAK, speed: [50 * power, 130 * power], angle, spread: 1.6, life: [0.5, 1], g: 520, drag: 0.8, bounce: 0.35, shape: 'shard', spin: 3, sizes: [[3, 1], [2, 1]], lit: true });
}

registerVfx('cue.enemy.longbow-archer.tell', (fx, x, y0, dir) => {
  const y = y0 + 16;
  dust(fx, x - dir * 3, y, -dir, 1, 0.6);
  fx.burst(x + dir * 7, y - 20, { n: 2, ramp: STEEL, speed: [10, 26], angle: UP, spread: 1.6, life: [0.15, 0.3], drag: 3, glow: 1, sizes: [[1, 1]] });
});

for (const v of ['longbow', 'crossbow', 'fire'] as const) {
  const [tx, ty] = TIP[v];
  registerVfx(`diamonds.archer.glint.${v}`, (fx, x, y, dir) => {
    const px = x + dir * tx;
    const py = y + ty;
    if (v === 'fire') {
      // The flame flares on the drawn arrow: a hot breath of light, embers lifting off it.
      flash(fx, px, py - 2, 4, 0.12, FLAME);
      embers(fx, px, py - 2, 4, 1.2);
      fx.light(px, py, 26, 0xffb070, 0.2);
    } else glint(fx, px, py, v === 'crossbow' ? 4 : 5);
  });
}

/** The longbow's loose (each arrow of the volley, at the hand): the string's snap and a flick along the shot. */
registerVfx('cue.enemy.longbow-archer.attack', (fx, x, y, dir) => {
  const a = fwd(dir) - dir * 0.5;
  fx.lines(x + dir * 2, y - 2, 3, 3, 11, PALE, 0.07, a, 0.5);
  fx.burst(x, y - 2, { n: 2, ramp: STEEL, speed: [20, 60], angle: a, spread: 0.6, life: [0.08, 0.16], drag: 5, streak: 0.016, glow: 1 });
  fx.burst(x - dir * 1, y - 2, { n: 2, ramp: LEATHER, speed: [8, 20], angle: UP, spread: 1.6, life: [0.3, 0.5], g: 60, drag: 2, sizes: [[1, 1]], lit: true });
});

/** The crossbow's loose (at the nut): a thunk, a flash, sparks along the bolt, a puff off the prod, the kick. */
registerVfx('cue.enemy.longbow-archer.crossbow', (fx, x, y, dir) => {
  const px = x + dir * 2;
  const py = y - 1;
  flash(fx, px, py, 4, 0.08);
  sparks(fx, px + dir * 2, py, fwd(dir), 4, 0.9, 0.4);
  fx.lines(px + dir * 4, py, 4, 4, 18, PALE, 0.08, fwd(dir), 0.25);
  for (const s of [-1, 1]) fx.burst(px, py + s * 5, { n: 2, ramp: SMOKE, speed: [10, 26], angle: fwd(dir) + s * 1.1, spread: 0.6, life: [0.3, 0.5], drag: 2, sizes: [[1, 1], [2, 1]], lit: true });
  fx.light(px, py, 16, ROSE_LIGHT, 0.08);
  fx.juice.kick(dir > 0 ? 1 : -1, 0);
});

/** The fire arrow's loose: a whoosh of flame off the string, embers flung along its arc. */
registerVfx('cue.enemy.longbow-archer.fire', (fx, x, y, dir) => {
  const a = fwd(dir) - dir * 0.5;
  flash(fx, x + dir * 4, y - 3, 4, 0.1, FLAME);
  fx.burst(x + dir * 4, y - 3, { n: 7, ramp: FLAME, cool: 0.2, speed: [60, 150], angle: a, spread: 0.6, life: [0.12, 0.3], drag: 4, streak: 0.022, glow: 1 });
  embers(fx, x + dir * 4, y - 3, 4);
  fx.lines(x + dir * 2, y - 2, 3, 3, 10, 0xffd2a8, 0.07, a, 0.5);
  fx.light(x, y, 34, 0xffb070, 0.2);
});

/** The arrows land: splinters and grit, a speck of steel (`dir` = its flight). */
for (const side of ['r', 'l'] as const) {
  registerVfx(`proj.diamonds-arrow-${side}`, (fx, x, y, dir) => {
    splinters(fx, x, y, UP - dir * 0.6, 3, 0.8);
    fx.burst(x, y, { n: 3, ramp: fx.ground, speed: [20, 60], angle: UP - dir * 0.8, spread: 1.2, life: [0.25, 0.45], g: 380, sizes: [[1, 1]], lit: true });
    fx.star(x, y, 2, PALE, 0.06);
  });
  // The bolt strikes hard: sparks back along its flight, chips, a ring of grit.
  registerVfx(`proj.diamonds-bolt-${side}`, (fx, x, y, dir) => {
    fx.star(x, y, 3, 0xffffff, 0.07);
    sparks(fx, x, y, fwd(-dir), 5, 0.8, 1.2);
    fx.burst(x, y, { n: 5, ramp: fx.ground, speed: [40, 110], angle: fwd(-dir), spread: 1.6, life: [0.4, 0.8], g: 480, drag: 0.8, bounce: 0.3, shape: 'shard', spin: 2, sizes: [[2, 1], [1, 1]], lit: true });
    splinters(fx, x, y, UP, 2, 0.6);
    fx.juice.trauma(0.06);
  });
  // The fire arrow: a flare of embers, a lick of flame, smoke curling up (the sim leaves its ember glow).
  registerVfx(`proj.diamonds-fire-arrow-${side}`, (fx, x, y, dir) => {
    flash(fx, x, y, 6, 0.14, FLAME);
    fx.burst(x, y, { n: 10, ramp: FLAME, cool: 0.15, speed: [40, 140], angle: UP - dir * 0.4, spread: 1.8, life: [0.2, 0.5], g: 200, drag: 2, glow: 1, bounce: 0.3, streak: 0.018 });
    embers(fx, x, y - 2, 6, 1.3);
    wisp(fx, x, y - 4, 5);
    splinters(fx, x, y, UP - dir * 0.6, 2, 0.6);
    fx.light(x, y, 40, 0xffb070, 0.3);
  });
}

/** The duck: the crank clicks a quarter turn (at the butt), the bolt drops into the groove, the fire arrow catches. */
registerVfx('diamonds.archer.crank.crossbow', (fx, x, y, dir) => {
  fx.burst(x + dir * 3.5, y - 13, { n: 1, ramp: STEEL, speed: [10, 30], angle: UP, spread: 1.6, life: [0.1, 0.2], drag: 3, glow: 1, sizes: [[1, 1]] });
  fx.star(x + dir * 3.5, y - 13, 1, PALE, 0.05);
});
registerVfx('diamonds.archer.load.crossbow', (fx, x, y, dir) => {
  fx.burst(x + dir * 6, y - 6, { n: 2, ramp: STEEL, speed: [10, 30], angle: UP, spread: 1.4, life: [0.12, 0.22], drag: 3, glow: 1, sizes: [[1, 1]] });
});
registerVfx('diamonds.archer.kindle.fire', (fx, x, y, dir) => {
  const px = x + dir * 4;
  const py = y - 7;
  flash(fx, px, py, 3, 0.1, FLAME);
  embers(fx, px, py, 5, 1.1);
  wisp(fx, px, py - 2, 3);
  fx.light(px, py, 22, 0xffb070, 0.25);
});
/** The carried fire arrow (idle, walking): an ember now and then, a thread of smoke. */
registerVfx('diamonds.archer.ember.fire', (fx, x, y, dir) => {
  embers(fx, x + dir * 10.5, y - 21, 1, 0.7);
  if (Math.random() < 0.4) wisp(fx, x + dir * 10.5, y - 23, 1);
});

/** Struck (the cue 16 px over its feet): a star, scraps of cloth and leather away from Nil. */
registerVfx('cue.enemy.longbow-archer.hurt', (fx, x, y0, dir) => {
  const y = y0 + 2;
  const away = fwd(-dir);
  fx.star(x, y, 3, 0xffffff, 0.07);
  fx.burst(x, y, { n: 5, ramp: [0xffffff, 0xffd2a8, 0xe8a07a], speed: [60, 140], angle: away, spread: 1.2, life: [0.1, 0.22], drag: 5, streak: 0.018, glow: 1 });
  fx.burst(x, y, { n: 4, ramps: [MAROON, LEATHER], speed: [30, 90], angle: away + dir * 0.4, spread: 1.4, life: [0.5, 0.9], g: 160, drag: 2, wobble: 2, sizes: [[2, 1], [1, 1]], lit: true });
});

/** Death (at its middle, 15 px up): a warm flash, cloth scraps, dust where it falls, the soul. */
registerVfx('enemy.longbow-archer', (fx, x, y, dir) => {
  flash(fx, x, y, 6, 0.12);
  fx.burst(x, y, { n: 5, ramps: [MAROON, LEATHER], speed: [30, 80], angle: UP, spread: 1.6, life: [0.7, 1.1], g: 120, drag: 2, wobble: 3, sizes: [[2, 1], [1, 1]], lit: true });
  dust(fx, x + dir * 8, y + 14, dir, 2, 0.7);
  soul(fx, x, y - 4);
  fx.light(x, y, 28, ROSE_LIGHT, 0.2);
  fx.juice.rumble(0.2, 0.3, 70);
});
/** Its gear as it falls (at the feet): arrows spilling from the quiver, the crossbow clattering, the fire guttering. */
registerVfx('diamonds.archer.fall.longbow', (fx, x, y, dir) => splinters(fx, x - dir * 3, y - 18, UP + dir * 0.4, 5, 0.7));
registerVfx('diamonds.archer.fall.crossbow', (fx, x, y, dir) => {
  clatter(fx, x + dir * 6, y - 14, 6, 0.8);
  fx.burst(x + dir * 10, y - 14, { n: 3, ramp: PLATE, speed: [40, 100], angle: UP + dir * 0.6, spread: 1, life: [0.5, 0.9], g: 520, bounce: 0.4, shape: 'shard', spin: 2, sizes: [[3, 1]], lit: true });
});
registerVfx('diamonds.archer.fall.fire', (fx, x, y, dir) => {
  embers(fx, x + dir * 10, y - 4, 6, 1);
  wisp(fx, x + dir * 10, y - 6, 4);
  fx.light(x + dir * 10, y - 4, 30, 0xffb070, 0.4);
});
