/**
 * The War Hawk's effects (P3-DI-T26; the hooks: `kit.view.ts`). Its feathers drift down as it circles; the tell is a
 * shriek (a pale ring off the beak, a flick of lines) while its shadow, a dark bar, slides over the ground under it
 * (with the sim's dust), and the beak and talons catch a glint on the tell's last frame. The stoop whips speed lines
 * along its heading; passing Nil the talons rake (three pale gashes, a glint); the falcon's skim streams air and grit;
 * striking the ground is a thud of dust and feathers. Out of the dive the wings flare in a gust; each climbing
 * downstroke pushes a breath of air. Struck, it sheds feathers away from Nil; it dies in a burst of them, the down
 * hanging in the air, and its soul. The brain sends the variant (`diamonds.hawk.<what>.<hawk|falcon>`) so the
 * feathers are its own. Offsets follow its sheet (40×32, the body's centre 6 px over its feet; facing right): the beak
 * 10.5 ahead and 8 up, the thrown talons 6.5 ahead at its feet.
 */
import { registerVfx, type Fx } from '../../../../phaser/vfx.ts';
import { AZURE, dust, flash, fwd, GILT, glint, PALE, ROSE_LIGHT, soul, UP } from './kit.view.ts';

const PLUMES = {
  hawk: [[0x8e5a3a, 0x6b3d27, 0x46261a], [0xe8a07a, 0x8e5a3a, 0x6b3d27]],
  falcon: [[0xb8c2cf, 0x7a8494, 0x4a5260], [0xeef2f6, 0xb8c2cf, 0x7a8494], [AZURE[1], AZURE[0]]],
} as const;
const DOWN = { hawk: [0xe8a07a, 0x8e5a3a], falcon: [0xeef2f6, 0xb8c2cf] } as const;
const SHADOW = [0x120608] as const;
type V = keyof typeof PLUMES;

/** Feathers: little shards that tumble and see-saw down. */
function feathers(fx: Fx, v: V, x: number, y: number, n: number, angle = UP, spread = Math.PI * 2, power = 1): void {
  fx.burst(x, y, { n, ramps: PLUMES[v], speed: [20 * power, 70 * power], angle, spread, life: [1.2, 2.2], g: 34, drag: 2.6, shape: 'shard', spin: 1.2, wobble: 3, sizes: [[3, 1], [2, 1]], jitter: 2, lit: true });
}

/** Down: specks that hang in the air and sink. */
function down(fx: Fx, v: V, x: number, y: number, n: number): void {
  fx.burst(x, y, { n, ramp: DOWN[v], speed: [8, 30], life: [1, 1.8], g: 12, drag: 2, wobble: 2, sizes: [[1, 1]], jitter: 3, lit: true });
}

/** The tell's shriek (the cue 16 px over its feet; the beak ~8 px lower and 10 ahead). */
registerVfx('cue.enemy.war-hawk.tell', (fx, x, y0, dir) => {
  const bx = x + dir * 10;
  const by = y0 + 8;
  fx.ring(bx, by, 2, 13, PALE, 0.2);
  fx.lines(bx + dir * 2, by, 3, 3, 9, PALE, 0.08, fwd(dir), 0.8);
});

/** The stoop begins (at its middle): a whoosh of lines thrown back, a feather shaken loose. */
registerVfx('cue.enemy.war-hawk.attack', (fx, x, y, dir) => {
  fx.lines(x, y, 4, 4, 14, PALE, 0.08, fwd(-dir) + dir * -0.6, 0.9);
  fx.burst(x, y, { n: 1, ramps: [...PLUMES.hawk, ...PLUMES.falcon], speed: [20, 40], angle: UP, spread: 1.2, life: [1, 1.6], g: 30, drag: 2.6, shape: 'shard', spin: 1.2, wobble: 3, sizes: [[2, 1]], lit: true });
});

/** It strikes the ground or a wall (at its middle): a thud of dust, feathers, a shake. */
registerVfx('cue.enemy.war-hawk.impact', (fx, x, y, dir) => {
  dust(fx, x, y + 6, dir, 2, 1.2);
  dust(fx, x, y + 6, -dir, 2, 1);
  fx.star(x, y, 3, PALE, 0.07);
  fx.juice.trauma(0.08);
});

for (const v of ['hawk', 'falcon'] as const) {
  registerVfx(`diamonds.hawk.glint.${v}`, (fx, x, y, dir) => {
    glint(fx, x + dir * 11, y - 8, 4);
    fx.star(x + dir * 7, y + 1, 2, 0xfff4c8, 0.1);
  });
  // Its shadow on the ground (`dir` = its height in tiles): a dark bar, wider and darker as it nears.
  registerVfx(`diamonds.hawk.shadow.${v}`, (fx, x, y, h) => {
    const w = Math.max(3, Math.round(12 - h * 0.9));
    fx.burst(x, y - 1, { n: 1, colors: SHADOW, speed: [0, 0], life: [0.09, 0.09], sizes: [[w, 1]] });
    if (h < 7) fx.burst(x, y - 2, { n: 1, colors: SHADOW, speed: [0, 0], life: [0.09, 0.09], sizes: [[Math.max(2, w - 4), 1]] });
  });
  // The stoop (every few ticks; `dir` = its heading in radians): speed lines streaming behind, a pale speck.
  registerVfx(`diamonds.hawk.stoop.${v}`, (fx, x, y, a) => {
    const cy = y - 6;
    fx.lines(x, cy, 3, 6, 16, PALE, 0.06, a + Math.PI, 0.5);
    fx.burst(x, cy, { n: 1, ramp: DOWN[v], speed: [10, 20], angle: a + Math.PI, spread: 0.6, life: [0.3, 0.5], drag: 3, sizes: [[1, 1]], lit: true });
  });
  // The talons rake past Nil: three pale gashes down and forward, a glint off the gold.
  registerVfx(`diamonds.hawk.rake.${v}`, (fx, x, y, dir) => {
    const tx = x + dir * 6.5;
    const ty = y;
    const a = dir > 0 ? 0.95 : Math.PI - 0.95;
    for (const k of [-1, 0, 1]) fx.gash(tx + k * 2.4, ty - k * 1.2, a, 9, PALE, 0.1);
    fx.burst(tx, ty, { n: 3, ramp: GILT, speed: [40, 90], angle: a, spread: 0.8, life: [0.1, 0.2], drag: 5, streak: 0.016, glow: 1 });
  });
  // The falcon's skim: air streaming off it, a little grit whipped up under its talons.
  registerVfx(`diamonds.hawk.skim.${v}`, (fx, x, y, dir) => {
    fx.lines(x - dir * 4, y - 6, 2, 4, 12, PALE, 0.06, fwd(-dir), 0.3);
    fx.burst(x, y + 2, { n: 2, ramp: fx.ground, speed: [20, 50], angle: fwd(-dir) - dir * 0.5, spread: 0.6, life: [0.25, 0.4], g: 300, sizes: [[1, 1]], lit: true });
  });
  // Out of the dive: the wings flare, a gust pushed down and forward, two feathers loosened.
  registerVfx(`diamonds.hawk.flare.${v}`, (fx, x, y, dir) => {
    fx.lines(x, y - 2, 4, 3, 12, PALE, 0.08, Math.PI / 2 + dir * 0.4, 1.2);
    feathers(fx, v, x - dir * 2, y - 8, 2, UP, 2.4, 0.6);
  });
  // A climbing downstroke: a breath of air under the wings, now and then a feather.
  registerVfx(`diamonds.hawk.beat.${v}`, (fx, x, y, dir) => {
    fx.burst(x - dir * 2, y + 2, { n: 3, ramp: DOWN[v], speed: [20, 45], angle: Math.PI / 2, spread: 1, life: [0.25, 0.45], drag: 3, sizes: [[1, 1]], lit: true });
    if (Math.random() < 0.35) feathers(fx, v, x - dir * 3, y - 6, 1, UP, 2, 0.4);
  });
  // Circling: one feather drifting down.
  registerVfx(`diamonds.hawk.feather.${v}`, (fx, x, y, dir) => feathers(fx, v, x - dir * 3, y - 5, 1, UP, 2.4, 0.3));
  // Struck (at its feet): a star, feathers and down burst away from Nil.
  registerVfx(`diamonds.hawk.hurt.${v}`, (fx, x, y, dir) => {
    const cy = y - 6;
    fx.star(x, cy, 3, 0xffffff, 0.07);
    feathers(fx, v, x, cy, 5, fwd(-dir), 1.6, 1.2);
    down(fx, v, x, cy, 5);
  });
  // Death (at its feet): a burst of feathers, the down hanging in the air.
  registerVfx(`diamonds.hawk.death.${v}`, (fx, x, y) => {
    const cy = y - 6;
    feathers(fx, v, x, cy, 14, UP, Math.PI * 2, 1.3);
    down(fx, v, x, cy, 12);
  });
}

/** Death (at its middle): a warm flash and its soul (the variant's feathers come from the brain). */
registerVfx('enemy.war-hawk', (fx, x, y) => {
  flash(fx, x, y, 6, 0.12);
  soul(fx, x, y - 2);
  fx.light(x, y, 26, ROSE_LIGHT, 0.2);
  fx.juice.rumble(0.2, 0.3, 70);
});
