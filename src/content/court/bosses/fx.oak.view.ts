/**
 * The Iron Oak King's effects (BOSSES stream; view only; the ♦ palette): iron sparks, splinters, torch-ember light, his
 * blood-crimson cloak, and the charge's lane, dust trail and wall-crash. Every attack gets a gathering tell and a heavy
 * payoff; no screen flashes; rumble is light (`rumble`).
 */
import { puff, registerVfx, sparks, RAMP } from '../../../phaser/vfx.ts';
import { converge, GLINT, rnd, SMOKE, UP } from '../../../phaser/enemyFx/kit.ts';
import { bloom, debris, dustRoll, pulses, rumble, type Ramp } from './fx.kit.view.ts';
import { unpackTick } from './fxCodes.ts';

const STEEL_R: Ramp = [0xeef2f6, 0xb8c2cf, 0x7a8494, 0x4a5260];
const BARK_R: Ramp = [0x8e5a3a, 0x6b3d27, 0x46261a, 0x2a1610];
const EMBER_R: Ramp = [0xfff4c8, 0xffd2a8, 0xffb070, 0xc8504f, 0x7a1f30];
const CRIM_R: Ramp = [0xc8504f, 0xa3303f, 0x7a1f30, 0x571424];
/**
 * Pose geometry (px from the feet, facing right; `assets/court/gen/kings.ts`' poses): the greatsword's tip at rest (held
 * low), raised over his shoulder (the slam) and drawn back (the cleave); the crown and the eyes standing, and in the
 * charge's crouch.
 */
const OAKG = { tipRest: [47, -17], tipUp: [-38, -109], tipBack: [-42, -105], crown: [7, -96], eyes: [10, -90], crouchCrown: [32, -80], crouchEyes: [34, -72] } as const;

/** The blade's tip through a windup: from rest to the key pose's point within the first frames (the art snaps to it). */
const tipAt = (to: readonly [number, number], t: number): [number, number] => {
  const e = Math.min(1, t / 10);
  return [OAKG.tipRest[0] + (to[0] - OAKG.tipRest[0]) * e, OAKG.tipRest[1] + (to[1] - OAKG.tipRest[1]) * e];
};

registerVfx('court.oak.charge.slam', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const k = Math.min(1, t / 84);
  const [tx, ty] = tipAt(OAKG.tipUp, t);
  const bx = x + f * tx;
  const by = y + ty;
  // Sparks gather along the raised blade; embers rise off his battered plate.
  converge(fx, bx, by, 2 + Math.round(2 * k), 22 - 8 * k, 0.26, EMBER_R, { cool: 0.2 });
  if (t % 10 === 0) bloom(fx, bx, by, 4 + 5 * k, 0.15, EMBER_R);
  fx.burst(x + rnd(-14, 14), y - 60, { n: 1, ramp: EMBER_R, cool: 0.3, speed: [8, 24], angle: UP, spread: 1, life: [0.4, 0.8], g: -20, sizes: [[1, 1]], flicker: 9 });
  if (t >= 70) bloom(fx, bx, by, 7, 0.1, [0xffffff, GLINT, 0xffb070]);
  rumble(fx, 0.04 + 0.3 * k, 0.03, 70);
});
registerVfx('court.oak.slam', (fx, x, y) => {
  bloom(fx, x, y - 6, 16, 0.2, [0xffffff, GLINT, 0xffb070, 0xc8504f]);
  fx.star(x, y - 6, 10, 0xffffff, 0.12);
  fx.shock(x, y - 2, 100, 0xffb070, 0.42, 300);
  fx.ring(x, y - 2, 4, 60, GLINT, 0.35, 2);
  fx.lines(x, y - 6, 14, 12, 90, GLINT, 0.22, -Math.PI / 2, Math.PI * 1.1);
  sparks(fx, x, y - 4, UP, 16, 1.3, STEEL_R);
  debris(fx, x, y - 4, 20, STEEL_R, 1.5, UP, Math.PI * 1.2);
  debris(fx, x, y - 4, 16, BARK_R, 1.2);
  dustRoll(fx, x, y, 1.3);
  fx.light(x, y - 8, 90, 0xffb070, 0.3);
  fx.juice.kick(0, 4);
  pulses(fx, [[0, 0.95, 0.5, 120], [150, 0.7, 0.4, 110], [300, 0.45, 0.3, 120], [460, 0.28, 0.15, 160]]);
});
registerVfx('court.oak.splinter', (fx, x, y, dir) => {
  debris(fx, x, y - 4, 10, BARK_R, 1.6, UP - dir * 0.2, Math.PI);
});
registerVfx('court.oak.wave', (fx, x, y, dir) => {
  puff(fx, x, y - 4, dir * 24, -10, 2, 6.5, 0.5, SMOKE);
  fx.burst(x, y - 2, { n: 2, ramp: EMBER_R, cool: 0.4, speed: [30, 90], angle: UP - dir * 0.5, spread: 0.7, life: [0.25, 0.5], g: 420, bounce: 0.4, glow: 1, flicker: 8, sizes: [[1, 1]] });
  fx.burst(x, y - 2, { n: 1, ramp: BARK_R, speed: [20, 60], angle: UP - dir * 0.6, spread: 0.8, life: [0.3, 0.6], g: 420, bounce: 0.3, sizes: [[1, 1], [2, 1]] });
  rumble(fx, 0.12, 0.2, 40);
});
registerVfx('court.oak.waveEnd', (fx, x, y, dir) => {
  fx.burst(x, y - 3, { n: 8, ramp: EMBER_R, speed: [40, 120], angle: UP - dir * 0.3, spread: 1.2, life: [0.3, 0.6], g: 500, glow: 1, sizes: [[1, 1]] });
  puff(fx, x, y - 4, 0, -8, 3, 7, 0.5, SMOKE);
});

registerVfx('court.oak.charge.cleave', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const k = Math.min(1, t / 78);
  const [tx, ty] = tipAt(OAKG.tipBack, t);
  const bx = x + f * tx;
  const by = y + ty;
  converge(fx, bx, by, 2, 18, 0.22, STEEL_R, { cool: 0.2 });
  if (t >= 64) bloom(fx, bx, by, 6, 0.1, [0xffffff, GLINT, 0xffb070]);
  rumble(fx, 0.03 + 0.2 * k, 0.05, 60);
});
registerVfx('court.oak.cleave', (fx, x, y, dir) => {
  // The chop: from the blade drawn back over his shoulder, over and down to low in front.
  const pts: [number, number][] = [[-42, -105], [-8, -116], [28, -100], [52, -70], [64, -40], [67, -16]];
  pts.forEach(([px, py]) => {
    const gx = x + dir * px;
    fx.gash(gx, y + py, dir > 0 ? Math.PI * 0.4 : Math.PI * 0.6, 22, 0xffffff, 0.12);
    fx.burst(gx, y + py, { n: 3, ramp: STEEL_R, cool: 0.3, speed: [40, 130], angle: dir > 0 ? 0 : Math.PI, spread: 1.6, life: [0.15, 0.35], drag: 4, streak: 0.02, glow: 1, sizes: [[1, 1]] });
  });
  bloom(fx, x + dir * 62, y - 14, 12, 0.18, [0xffffff, GLINT, 0xffb070]);
  sparks(fx, x + dir * 66, y - 4, UP + dir * 0.5, 12, 1.2, STEEL_R);
  debris(fx, x + dir * 66, y - 3, 10, BARK_R, 1, UP + dir * 0.4, 1.2);
  dustRoll(fx, x + dir * 60, y, 0.9);
  fx.light(x + dir * 62, y - 14, 60, 0xffb070, 0.2);
  fx.juice.kick(dir * 3, 1);
  pulses(fx, [[0, 0.8, 0.4, 100], [110, 0.35, 0.2, 90]]);
});

registerVfx('court.oak.charge.charge', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const k = Math.min(1, t / 96);
  const ex = x + f * OAKG.crouchEyes[0];
  const ey = y + OAKG.crouchEyes[1];
  // His eyes flare, breath steams through his beard, his boots scrape dust off the floor: a bull about to run.
  if (t % 12 === 0) bloom(fx, ex, ey, 3 + 3 * k, 0.12, EMBER_R);
  fx.burst(ex + f * 4, ey + 4, { n: 1, ramp: SMOKE, speed: [10, 30], angle: f > 0 ? 0.3 : Math.PI - 0.3, spread: 0.5, life: [0.3, 0.6], g: -8, shape: 'puff', radius: [2, 5], lit: true });
  if (t > 30 && t % 6 === 0) {
    puff(fx, x + f * 14, y - 2, -f * 30, -6, 2, 5, 0.5, SMOKE);
    fx.burst(x + f * 14, y - 1, { n: 3, ramp: BARK_R, speed: [30, 80], angle: -f * 0.8 + (f > 0 ? Math.PI : 0), spread: 0.9, life: [0.3, 0.5], g: 400, bounce: 0.3, sizes: [[1, 1], [2, 1]], lit: true });
  }
  if (t >= 84) bloom(fx, x + f * OAKG.crouchCrown[0], y + OAKG.crouchCrown[1], 6, 0.1, [0xffffff, GLINT, 0xffb070]);
  rumble(fx, 0.03 + 0.3 * k, 0.1 + 0.2 * k, 70);
});
/** The lane: a glowing strip on the floor from him (x) to the wall (`dir` = its x in tiles), embers running along it. */
registerVfx('court.oak.lane', (fx, x, y, dir) => {
  const x1 = dir * 16;
  const lo = Math.min(x, x1);
  const hi = Math.max(x, x1);
  for (let px = lo; px < hi; px += 18) {
    fx.burst(px + rnd(0, 18), y - 1, { n: 1, ramp: EMBER_R, cool: 0.3, speed: [0, 18], angle: UP, spread: 0.4, life: [0.2, 0.4], g: -20, sizes: [[1, 1]], flicker: 9, glow: 1 });
    if (Math.floor(px / 18) % 3 === 0) fx.light(px + 9, y - 2, 18, 0xffb070, 0.12);
  }
  fx.burst(x1, y - 2, { n: 4, ramp: EMBER_R, speed: [10, 40], angle: UP, spread: 1.2, life: [0.3, 0.6], g: -10, sizes: [[1, 1]], flicker: 9, glow: 1 });
  rumble(fx, 0.05, 0.2, 60);
});
registerVfx('court.oak.dash', (fx, x, y, dir) => {
  puff(fx, x - dir * 20, y - 3, -dir * 40, -8, 2, 7, 0.5, SMOKE);
  fx.burst(x - dir * 18, y - 1, { n: 2, ramp: BARK_R, speed: [40, 110], angle: dir > 0 ? Math.PI + 0.6 : -0.6, spread: 0.8, life: [0.3, 0.5], g: 400, bounce: 0.3, sizes: [[1, 1], [2, 1]], lit: true });
  fx.burst(x + dir * 34, y - 40, { n: 1, ramp: STEEL_R, speed: [0, 10], life: [0.1, 0.2], sizes: [[1, 2]], glow: 1 });
  fx.lines(x - dir * 24, y - 30, 3, 6, 40, 0xdfe6f8, 0.08, dir > 0 ? Math.PI : 0, 0.6);
  rumble(fx, 0.4, 0.3, 40);
});
registerVfx('court.oak.crash', (fx, x, y, dir) => {
  bloom(fx, x, y - 30, 16, 0.25, [0xffffff, GLINT, 0xffb070, 0xc8504f]);
  fx.shock(x, y - 30, 110, 0xffb070, 0.5, 340);
  fx.ring(x, y - 30, 4, 80, GLINT, 0.4, 2);
  sparks(fx, x, y - 30, dir > 0 ? Math.PI : 0, 20, 1.5, STEEL_R);
  debris(fx, x - dir * 6, y - 20, 30, BARK_R, 1.8, dir > 0 ? Math.PI : 0, 1.8);
  debris(fx, x - dir * 6, y - 40, 26, STEEL_R, 1.6, dir > 0 ? Math.PI : 0, 1.8);
  dustRoll(fx, x, y, 1.6);
  fx.burst(x, y - 100, { n: 30, ramp: SMOKE, speed: [0, 12], angle: Math.PI / 2, spread: 0.6, g: 280, life: [0.9, 1.5], jitter: 30, lit: true, sizes: [[1, 1], [2, 1]] });
  fx.light(x, y - 30, 100, 0xffb070, 0.4);
  fx.juice.kick(-dir * 5, 2);
  pulses(fx, [[0, 1, 0.6, 140], [170, 0.8, 0.45, 130], [340, 0.5, 0.3, 140], [520, 0.3, 0.15, 160]]);
});

/**
 * Phase 2's mid-move turns (`dir` = his new facing): the Double Slam's and the Backhand's blade flares where the next
 * blow comes from; the second charge's turn flares his eyes and kicks dust off the wall.
 */
for (const [move, pt] of [['slam', OAKG.tipUp], ['cleave', OAKG.tipBack]] as const) {
  registerVfx(`court.oak.turn.${move}`, (fx, x, y, dir) => {
    const bx = x + dir * pt[0];
    const by = y + pt[1];
    fx.star(bx, by, 8, 0xffffff, 0.12);
    bloom(fx, bx, by, 7, 0.14, [0xffffff, GLINT, 0xffb070]);
    bloom(fx, x + dir * OAKG.eyes[0], y + OAKG.eyes[1], 3, 0.14, EMBER_R);
    sparks(fx, bx, by, UP, 5, 0.8, STEEL_R);
    rumble(fx, 0.25, 0.3, 60);
  });
}
registerVfx('court.oak.turn.charge', (fx, x, y, dir) => {
  bloom(fx, x + dir * OAKG.crouchEyes[0], y + OAKG.crouchEyes[1], 6, 0.2, EMBER_R);
  fx.star(x + dir * OAKG.crouchCrown[0], y + OAKG.crouchCrown[1], 8, 0xffffff, 0.12);
  puff(fx, x - dir * 20, y - 3, -dir * 30, -8, 3, 7, 0.6, SMOKE);
  fx.burst(x - dir * 30, y - 40, { n: 8, ramp: BARK_R, speed: [20, 70], angle: UP, spread: 1.6, life: [0.4, 0.8], g: 400, bounce: 0.3, sizes: [[1, 1], [2, 1]], lit: true });
  rumble(fx, 0.3, 0.35, 80);
});

registerVfx('court.oak.phase', (fx, x, y) => {
  const cy = y - 62;
  bloom(fx, x, cy, 20, 0.45, [0xffffff, GLINT, 0xffb070, 0xc8504f]);
  fx.shock(x, cy, 130, 0xffb070, 0.6, 320);
  fx.ring(x, cy, 6, 100, 0xc8504f, 0.7, 2);
  fx.lines(x, cy, 20, 20, 130, GLINT, 0.4);
  // Iron scraps shaken off his plate, embers pouring from its cracks, his cloak's tatters blowing out (crimson).
  debris(fx, x - 20, cy - 10, 26, STEEL_R, 1.8, UP, Math.PI * 2);
  fx.burst(x, cy, { n: 28, ramp: EMBER_R, cool: 0.2, speed: [30, 140], angle: UP, spread: 2.6, life: [0.6, 1.4], g: 120, glow: 1, flicker: 9, sizes: [[1, 1], [2, 1]] });
  fx.burst(x, y + OAKG.crown[1], { n: 16, ramp: CRIM_R, speed: [20, 80], angle: UP, spread: 2.4, life: [0.5, 1.2], g: 60, sizes: [[1, 1], [2, 1]] });
  dustRoll(fx, x, y, 1.6);
  fx.light(x, cy, 130, 0xffb070, 0.6);
  fx.juice.kick(0, 4);
  fx.juice.split(2, 0.4);
  pulses(fx, [[0, 0.9, 0.6, 140], [180, 0.7, 0.4, 130], [360, 0.5, 0.3, 140], [540, 0.3, 0.2, 160]]);
});
registerVfx('court.oak.block', (fx, x, y, dir) => {
  sparks(fx, x, y, dir > 0 ? 0 : Math.PI, 10, 1.2, RAMP.steel);
  fx.ring(x, y, 2, 14, 0xdfe6f8, 0.12);
  fx.star(x, y, 5, 0xfff4c8, 0.08);
  rumble(fx, 0.15, 0.4, 40);
});
registerVfx('court.oak.crown', (fx, x, y) => {
  fx.star(x, y - 12, 9, 0xffffff, 0.12);
  fx.ring(x, y - 10, 3, 22, 0xffb070, 0.2, 2);
  fx.burst(x, y - 14, { n: 10, ramp: EMBER_R, cool: 0.3, speed: [40, 120], angle: UP, spread: 2.2, life: [0.3, 0.7], g: 300, bounce: 0.3, glow: 1, flicker: 9, sizes: [[1, 1]] });
  sparks(fx, x, y - 12, UP, 6, 0.9, STEEL_R);
  rumble(fx, 0.3, 0.6, 70);
});
registerVfx('boss.iron-oak-king.shatter', (fx, x, y) => {
  const cy = y - 62;
  bloom(fx, x, cy, 30, 0.6, [0xffffff, GLINT, 0xffb070, 0xc8504f]);
  fx.star(x, cy, 14, 0xffffff, 0.2);
  fx.shock(x, cy, 160, 0xffb070, 0.7, 380);
  fx.ring(x, cy, 6, 120, 0xc8504f, 0.8, 2);
  fx.lines(x, cy, 28, 20, 150, 0xffffff, 0.45);
  debris(fx, x, cy, 36, STEEL_R, 2.2, UP, Math.PI * 2);
  debris(fx, x, cy, 30, BARK_R, 1.9, UP, Math.PI * 2);
  fx.burst(x, cy, { n: 36, ramp: EMBER_R, cool: 0.2, speed: [20, 130], angle: UP, spread: 2.8, life: [0.8, 1.8], g: 80, glow: 1, flicker: 9, sizes: [[1, 1], [2, 1]] });
  fx.burst(x, y + OAKG.crown[1], { n: 20, ramp: CRIM_R, speed: [20, 90], angle: UP, spread: 2.6, life: [0.7, 1.5], g: 120, sizes: [[1, 1], [2, 1]] });
  dustRoll(fx, x, y, 2);
  fx.light(x, cy, 160, 0xffb070, 0.9);
  fx.juice.kick(0, 5);
  fx.juice.desat(0.5, 1.2);
  pulses(fx, [[0, 1, 0.8, 220], [260, 0.8, 0.5, 200], [520, 0.6, 0.4, 200], [780, 0.4, 0.25, 220], [1050, 0.25, 0.15, 260]]);
});
