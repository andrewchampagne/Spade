/**
 * The Shade's effects (`court.shade.*`, view only; Math.random is fine here). Limbo has no colour, so everything is ink:
 * black in the white limbo, white once it inverts (`LIMBO.inverted`, set by `../arena/limbo.view.ts`), drawn solid,
 * never additive (light on white would vanish). The windup glints stay `#fff4c8`. His hazards themselves (slabs, hands,
 * eyes, lines) are drawn by the room from his state; these are the moments: the charge, the lunge's go and its
 * afterimages, the rake, the crack and the burst of a hand, the plunge, the sink and the drop, the landing, the decree,
 * the Black Edge's cleave and its crescents' spray, the roar and the shatter. No screen flash.
 */
import { registerVfx, type Fx } from '../../../phaser/vfx.ts';
import { unpackTick } from './fxCodes.ts';

/** Which limbo is showing (the room sets it each frame). */
export const LIMBO = { inverted: false };

const INK_W = [0x000000, 0x1b1b1d, 0x38383c, 0x5c5c62];
const INK_B = [0xffffff, 0xd8d8dc, 0x9a9aa2, 0x5c5c62];
const ink = (): readonly number[] => (LIMBO.inverted ? INK_B : INK_W);
const GLINT = 0xfff4c8;
const D2R = Math.PI / 180;

/** Ink puffs rolling out along the floor both ways. */
function inkRoll(fx: Fx, x: number, y: number, power: number): void {
  for (const side of [-1, 1])
    fx.burst(x + side * 4, y - 2, { n: Math.round(5 * power), ramp: ink(), speed: [30 * power, 90 * power], angle: side > 0 ? 0 : Math.PI, spread: 0.5, life: [0.25, 0.5], drag: 4, shape: 'puff', radius: [3, 1], jitter: 3 });
}

/** Shards of ink thrown up (a hand bursting, a landing). */
function shards(fx: Fx, x: number, y: number, n: number, power: number): void {
  fx.burst(x, y, { n, ramp: ink(), speed: [60 * power, 170 * power], angle: -Math.PI / 2, spread: 1.4, life: [0.4, 0.8], g: 520, drag: 0.6, shape: 'shard', spin: 3, sizes: [[1, 1], [2, 1], [2, 2]], jitter: 4 });
}

const P = 'court.shade';

// The windup: motes of ink drawn in to his talons; the signature gathers the void around him.
registerVfx(`${P}.charge.rend`, (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  fx.burst(x + f * 10, y - 12, { n: 2, ramp: ink(), speed: [8, 24], life: [0.15, 0.3], jitter: 12, sizes: [[1, 1]] });
  if (t % 18 === 0) fx.star(x + f * 12, y - 14, 4, GLINT, 0.08);
});
registerVfx(`${P}.charge.grasp`, (fx, x, y, dir) => {
  const { t } = unpackTick(dir);
  fx.burst(x, y - 40, { n: 2, ramp: ink(), speed: [6, 20], angle: -Math.PI / 2, spread: 1.6, life: [0.2, 0.4], jitter: 14, sizes: [[1, 1]] });
  if (t >= 18 && t < 40 && t % 12 === 0) {
    fx.star(x + 10, y - 50, 4, GLINT, 0.08);
    fx.star(x - 10, y - 50, 4, GLINT, 0.08);
  }
});
registerVfx(`${P}.charge.ambush`, (fx, x, y) => {
  fx.burst(x, y - 2, { n: 3, ramp: ink(), speed: [10, 30], angle: -Math.PI / 2, spread: 2.4, life: [0.2, 0.45], jitter: 10, shape: 'puff', radius: [2, 1] });
});
registerVfx(`${P}.charge.sig`, (fx, x, y, dir) => {
  const { t } = unpackTick(dir);
  const k = Math.min(1, t / 90);
  fx.burst(x, y - 30, { n: 3, ramp: ink(), speed: [40, 90], life: [0.3, 0.5], drag: 2, jitter: 60 + 40 * (1 - k), home: undefined, sizes: [[1, 1], [2, 1]] });
  if (t % 24 === 0) fx.ring(x, y - 28, 40 - 20 * k, 6, ink()[0]!, 0.3, 1);
});

// Rend.
registerVfx(`${P}.go`, (fx, x, y, dir) => {
  inkRoll(fx, x - dir * 6, y, 0.8);
  fx.lines(x - dir * 8, y - 16, 6, 6, 30, ink()[1]!, 0.12, dir > 0 ? Math.PI : 0, 0.5);
});
registerVfx(`${P}.trail`, (fx, x, y, dir) => {
  const f = dir > 0 ? 1 : -1;
  // Afterimages: streaks of his shadow; in phase 2, a column of them.
  fx.burst(x - f * 8, y - 16, { n: Math.abs(dir) >= 2 ? 6 : 4, ramp: ink(), speed: [10, 30], angle: f > 0 ? Math.PI : 0, spread: 0.3, life: [0.12, 0.25], drag: 2, jitter: 10, sizes: [[3, 1], [2, 1]] });
});
registerVfx(`${P}.rake`, (fx, x, y, dir) => {
  const f = dir < 0 ? -1 : 1;
  // A rising arc of dagger gashes in front, ink.
  for (let c = 0; c < 3; c++)
    for (let i = 0; i <= 6; i++) {
      const a = (-50 + (130 * i) / 6) * D2R;
      const r = 20 + c * 4;
      const px = x + f * (4 + Math.cos(a) * r);
      const py = y - 22 - Math.sin(a) * r;
      fx.gash(px, py, Math.atan2(-Math.cos(a), f * -Math.sin(a)), 8, ink()[c === 1 ? 0 : 1]!, 0.12);
    }
  fx.juice.kick(f * 2, 0);
});
registerVfx(`${P}.glint`, (fx, x, y, dir) => fx.star(x + dir * 12, y - 14, 5, GLINT, 0.1));

// Flurry: ink drawn to the guard hand; a downward cut, a thrust, each a quick arc of gashes in front.
registerVfx(`${P}.charge.flurry`, (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  fx.burst(x + f * 12, y - 34, { n: 2, ramp: ink(), speed: [8, 24], life: [0.15, 0.3], jitter: 10, sizes: [[1, 1]] });
  if (t % 18 === 0) fx.star(x - f * 4, y - 26, 4, GLINT, 0.08);
});
registerVfx(`${P}.slash`, (fx, x, y, dir) => {
  const f = dir < 0 ? -1 : 1;
  for (let c = 0; c < 2; c++)
    for (let i = 0; i <= 5; i++) {
      const a = (120 - (160 * i) / 5) * D2R;
      const r = 19 + c * 4;
      const px = x + f * (6 + Math.cos(a) * r);
      const py = y - 30 - Math.sin(a) * r;
      fx.gash(px, py, Math.atan2(Math.cos(a), f * Math.sin(a)), 7, ink()[c]!, 0.1);
    }
  fx.juice.kick(f * 1.5, 0);
});
registerVfx(`${P}.thrust`, (fx, x, y, dir) => {
  const f = dir < 0 ? -1 : 1;
  fx.lines(x + f * 30, y - 30, 5, 4, 26, ink()[0]!, 0.1, f > 0 ? 0 : Math.PI, 0.25);
  fx.burst(x + f * 34, y - 30, { n: 6, ramp: ink(), speed: [40, 110], angle: f > 0 ? 0 : Math.PI, spread: 0.5, life: [0.12, 0.25], drag: 3, sizes: [[2, 1], [1, 1]] });
  fx.juice.kick(f * 2, 0);
});

// The Black Edge: ink drawn up the hoisted blade to its tip; the cleave bites the floor; the crescents throw ink.
registerVfx(`${P}.charge.edge`, (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  fx.burst(x + f * 2, y - 52, { n: 2, ramp: ink(), speed: [8, 26], life: [0.15, 0.3], jitter: 12, sizes: [[1, 1]] });
  if (t % 18 === 0) fx.star(x - f * 2, y - 60, 4, GLINT, 0.08);
});
registerVfx(`${P}.cleave`, (fx, x, y, dir) => {
  const f = dir < 0 ? -1 : 1;
  for (let c = 0; c < 3; c++)
    for (let i = 0; i <= 7; i++) {
      const a = (118 - (176 * i) / 7) * D2R;
      const r = 26 + c * 4;
      const px = x + f * (4 + Math.cos(a) * r);
      const py = y - 26 - Math.sin(a) * r;
      fx.gash(px, py, Math.atan2(Math.cos(a), f * Math.sin(a)), 9, ink()[c === 1 ? 0 : 1]!, 0.14);
    }
  inkRoll(fx, x + f * 30, y, 1.1);
  shards(fx, x + f * 30, y - 1, 10, 0.9);
  fx.juice.kick(f * 2, 2);
});
registerVfx(`${P}.wave`, (fx, x, y, dir) => {
  const f = dir < 0 ? -1 : 1;
  fx.burst(x - f * 6, y - 3, { n: 3, ramp: ink(), speed: [20, 60], angle: f > 0 ? Math.PI + 0.5 : -0.5, spread: 0.6, life: [0.15, 0.3], g: 300, jitter: 3, sizes: [[1, 1], [2, 1]] });
});

// Limbo Lines: lifting off the floor (ink falling away under him), and touching down again.
registerVfx(`${P}.lift`, (fx, x, y) => {
  inkRoll(fx, x, y, 0.9);
  fx.burst(x, y - 4, { n: 12, ramp: ink(), speed: [20, 70], angle: Math.PI / 2, spread: 1.6, life: [0.3, 0.6], g: 200, drag: 1, jitter: 8, sizes: [[1, 1], [2, 1]] });
  fx.ring(x, y - 2, 4, 34, ink()[0]!, 0.25, 1);
});
registerVfx(`${P}.touch`, (fx, x, y) => inkRoll(fx, x, y, 0.8));

// Hands Below.
registerVfx(`${P}.plunge`, (fx, x, y, dir) => {
  inkRoll(fx, x + dir * 10, y, 1.2);
  shards(fx, x + dir * 10, y - 1, 10, 0.8);
  fx.ring(x + dir * 10, y - 1, 4, 30, ink()[0]!, 0.25, 2);
});
registerVfx(`${P}.crack`, (fx, x, y) => {
  fx.burst(x, y - 1, { n: 6, ramp: ink(), speed: [10, 40], angle: -Math.PI / 2, spread: 1.2, life: [0.2, 0.4], g: 200, jitter: 6, sizes: [[1, 1]] });
});
registerVfx(`${P}.hand`, (fx, x, y) => {
  shards(fx, x, y - 1, 12, 1);
  inkRoll(fx, x, y, 0.6);
  fx.juice.kick(0, -2);
});

// Eyes in the Dark.
registerVfx(`${P}.sink`, (fx, x, y) => {
  inkRoll(fx, x, y, 1);
  fx.burst(x, y - 20, { n: 14, ramp: ink(), speed: [20, 60], life: [0.3, 0.6], drag: 2, g: 60, jitter: 10, shape: 'puff', radius: [4, 1] });
});
registerVfx(`${P}.lock`, (fx, x, y) => {
  fx.ring(x, y, 22, 6, ink()[0]!, 0.2, 2);
  fx.star(x, y - 10, 6, GLINT, 0.12);
});
registerVfx(`${P}.appear`, (fx, x, y) => {
  fx.burst(x, y - 36, { n: 12, ramp: ink(), speed: [30, 70], life: [0.2, 0.35], drag: 3, jitter: 12, shape: 'puff', radius: [3, 1] });
});
registerVfx(`${P}.land`, (fx, x, y) => {
  inkRoll(fx, x, y, 1.4);
  shards(fx, x, y - 1, 14, 1.1);
  fx.shock(x, y - 2, 40, ink()[0]!, 0.3);
  fx.juice.kick(0, 3);
});

// Limbo Lines, the roar, a hop.
registerVfx(`${P}.decree`, (fx, x, y) => {
  fx.ring(x, y - 28, 6, 90, ink()[0]!, 0.45, 2);
  fx.ring(x, y - 28, 6, 60, ink()[2]!, 0.35, 1);
});
registerVfx(`${P}.phase`, (fx, x, y) => {
  fx.shock(x, y - 28, 120, 0xffffff, 0.5, 300);
  fx.burst(x, y - 28, { n: 40, ramp: INK_W, speed: [60, 200], life: [0.4, 0.9], drag: 2, jitter: 8, shape: 'puff', radius: [4, 1] });
});
registerVfx(`${P}.hop`, (fx, x, y) => inkRoll(fx, x, y, 0.5));

// The shatter: he comes apart into flakes of shadow and the cards fly.
registerVfx(`boss.limbo-shade.shatter`, (fx, x, y) => {
  fx.burst(x, y - 28, { n: 50, ramp: INK_W, speed: [40, 160], angle: -Math.PI / 2, spread: 2.6, life: [0.6, 1.3], g: -40, drag: 1.5, jitter: 12, sizes: [[1, 1], [2, 2], [2, 1]] });
  fx.ring(x, y - 28, 6, 70, 0x000000, 0.4, 2);
});
