/**
 * The Iron Oak King's effects (BOSSES stream; view only): iron sparks, oak splinters and root-burst, ember light and the
 * charge's lane, dust trail and wall-crash. Every attack gets a gathering tell and a heavy payoff; no screen flashes.
 */
import { ARENA } from '../arenaSpec.ts';
import { puff, registerVfx, sparks, RAMP } from '../../../phaser/vfx.ts';
import { converge, GLINT, rnd, SMOKE, UP } from '../../../phaser/enemyFx/kit.ts';
import { bloom, debris, dustRoll, pulses, type Ramp } from './fx.kit.view.ts';
import { unpackTick } from './fxCodes.ts';

const STEEL_R: Ramp = [0xeef2f6, 0xb8c2cf, 0x7a8494, 0x4a5260];
const BARK_R: Ramp = [0x8e5a3a, 0x6b3d27, 0x46261a, 0x2a1610];
const EMBER_R: Ramp = [0xfff4c8, 0xffd2a8, 0xffb070, 0xc8504f, 0x7a1f30];
const CRIM_R: Ramp = [0xc8504f, 0xa3303f, 0x7a1f30, 0x571424];
/** Frame geometry (px from the feet, facing right): the sword's tip at rest, raised, drawn back; the antler crown; the visor. */
const OAKG = { tipRest: [30, -104], tipUp: [-40, -112], tipBack: [-62, -100], crown: [8, -122], visor: [6, -88] } as const;

registerVfx('court.oak.charge.slam', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const k = Math.min(1, t / 84);
  const bx = x + f * (OAKG.tipRest[0] + (OAKG.tipUp[0] - OAKG.tipRest[0]) * k);
  const by = y + OAKG.tipRest[1] + (OAKG.tipUp[1] - OAKG.tipRest[1]) * k;
  // Sparks gather along the raised blade; embers rise from the root cracks in his plate.
  converge(fx, bx, by, 2 + Math.round(2 * k), 22 - 8 * k, 0.26, EMBER_R, { cool: 0.2 });
  if (t % 10 === 0) bloom(fx, bx, by, 4 + 5 * k, 0.15, EMBER_R);
  fx.burst(x + rnd(-14, 14), y - 60, { n: 1, ramp: EMBER_R, cool: 0.3, speed: [8, 24], angle: UP, spread: 1, life: [0.4, 0.8], g: -20, sizes: [[1, 1]], flicker: 9 });
  if (t >= 70) bloom(fx, bx, by, 7, 0.1, [0xffffff, GLINT, 0xffb070]);
  fx.juice.rumble(0.04 + 0.3 * k, 0.03, 70);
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
  fx.juice.rumble(0.12, 0.2, 40);
});
registerVfx('court.oak.waveEnd', (fx, x, y, dir) => {
  fx.burst(x, y - 3, { n: 8, ramp: EMBER_R, speed: [40, 120], angle: UP - dir * 0.3, spread: 1.2, life: [0.3, 0.6], g: 500, glow: 1, sizes: [[1, 1]] });
  puff(fx, x, y - 4, 0, -8, 3, 7, 0.5, SMOKE);
});

registerVfx('court.oak.charge.cleave', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const k = Math.min(1, t / 78);
  const bx = x + f * (OAKG.tipRest[0] + (OAKG.tipBack[0] - OAKG.tipRest[0]) * k * k);
  const by = y + OAKG.tipRest[1] + (OAKG.tipBack[1] - OAKG.tipRest[1]) * k;
  converge(fx, bx, by, 2, 18, 0.22, STEEL_R, { cool: 0.2 });
  if (t >= 64) bloom(fx, bx, by, 6, 0.1, [0xffffff, GLINT, 0xffb070]);
  fx.juice.rumble(0.03 + 0.2 * k, 0.05, 60);
});
registerVfx('court.oak.cleave', (fx, x, y, dir) => {
  const pts: [number, number][] = [[-40, -112], [-10, -118], [26, -100], [52, -66], [64, -30], [66, -8]];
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

registerVfx('court.oak.charge.decree', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  fx.burst(x + f * OAKG.crown[0] + rnd(-8, 8), y + OAKG.crown[1], { n: 1, ramp: EMBER_R, cool: 0.2, speed: [10, 30], angle: UP, spread: 1, life: [0.4, 0.8], g: -30, drag: 1, sizes: [[1, 1]], flicker: 9 });
  if (t % 10 === 0) fx.burst(x + rnd(-30, 30), y - 2, { n: 4, ramp: BARK_R, speed: [10, 40], angle: UP, spread: 1.2, life: [0.4, 0.8], g: 200, sizes: [[1, 1], [2, 1]], lit: true });
});
registerVfx('court.oak.toll', (fx, x, y, dir) => {
  const cx = x + dir * OAKG.crown[0];
  const cy = y + OAKG.crown[1];
  fx.ring(cx, cy + 10, 8, 120, 0xffb070, 0.7, 2);
  fx.ring(cx, cy + 10, 4, 70, GLINT, 0.5);
  bloom(fx, cx, cy, 10, 0.2, EMBER_R);
  fx.juice.kick(0, 2);
  pulses(fx, [[0, 0.6, 0.4, 130], [170, 0.35, 0.25, 120]]);
});
registerVfx('court.oak.decree', (fx, x, y) => {
  fx.burst(x, y - 50, { n: 3, ramp: EMBER_R, cool: 0.3, speed: [20, 60], angle: UP, spread: 1.6, life: [0.3, 0.7], g: -20, sizes: [[1, 1]], flicker: 9 });
});
/** A root's marker (dir = ticks into its 60): cracks glowing in the floor, a ring tightening, embers rising. */
registerVfx('court.oak.mark', (fx, x, y, dir) => {
  const k = Math.max(0, Math.min(1, dir / 60));
  fx.ring(x, y - 1, 18 - 10 * k, 5, k > 0.7 ? GLINT : 0xffb070, 0.3, k > 0.7 ? 2 : 1);
  fx.burst(x + rnd(-8, 8), y - 2, { n: 2, ramp: EMBER_R, cool: 0.2, speed: [20, 60], angle: UP, spread: 0.3, life: [0.4, 0.7], g: -30, sizes: [[1, 1]], flicker: 9, glow: 1 });
  fx.burst(x, y - 1, { n: 1, ramp: BARK_R, speed: [10, 30], angle: UP, spread: 1.4, life: [0.2, 0.4], g: 300, sizes: [[1, 1]], lit: true });
  if (k > 0.8) bloom(fx, x, y - 3, 7, 0.1, EMBER_R);
  fx.juice.rumble(0.08, 0.15 + 0.2 * k, 60);
});
registerVfx('court.oak.root', (fx, x, y, dir) => {
  const w = dir * 16;
  bloom(fx, x, y - 10, 12, 0.2, [0xffffff, GLINT, 0xffb070]);
  fx.shock(x, y - 2, 56, 0xffb070, 0.3, 220);
  debris(fx, x, y - 6, 14, BARK_R, 1.6, UP, 1.0);
  fx.burst(x, y - 4, { n: 10, ramp: EMBER_R, cool: 0.2, speed: [60, 180], angle: UP, spread: 0.7, life: [0.3, 0.7], g: 300, glow: 1, sizes: [[1, 1]] });
  for (const s of [-1, 1]) puff(fx, x + s * w, y - 3, s * 30, -6, 2, 6, 0.6, SMOKE);
  fx.light(x, y - 20, 50, 0xffb070, 0.3);
  fx.juice.kick(0, 3);
  fx.juice.rumble(0.6, 0.4, 100);
});

registerVfx('court.oak.charge.charge', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const k = Math.min(1, t / 96);
  const ex = x + f * OAKG.visor[0];
  const ey = y + OAKG.visor[1];
  // His eyes flare, steam jets from the visor, hooves of dust scrape the floor: a bull about to run.
  if (t % 12 === 0) bloom(fx, ex, ey, 3 + 3 * k, 0.12, EMBER_R);
  fx.burst(ex + f * 4, ey + 4, { n: 1, ramp: SMOKE, speed: [10, 30], angle: f > 0 ? 0.3 : Math.PI - 0.3, spread: 0.5, life: [0.3, 0.6], g: -8, shape: 'puff', radius: [2, 5], lit: true });
  if (t > 30 && t % 6 === 0) {
    puff(fx, x + f * 14, y - 2, -f * 30, -6, 2, 5, 0.5, SMOKE);
    fx.burst(x + f * 14, y - 1, { n: 3, ramp: BARK_R, speed: [30, 80], angle: -f * 0.8 + (f > 0 ? Math.PI : 0), spread: 0.9, life: [0.3, 0.5], g: 400, bounce: 0.3, sizes: [[1, 1], [2, 1]], lit: true });
  }
  if (t >= 84) bloom(fx, x + f * OAKG.crown[0], y + OAKG.crown[1], 6, 0.1, [0xffffff, GLINT, 0xffb070]);
  fx.juice.rumble(0.03 + 0.3 * k, 0.1 + 0.2 * k, 70);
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
  fx.juice.rumble(0.05, 0.2, 60);
});
registerVfx('court.oak.dash', (fx, x, y, dir) => {
  puff(fx, x - dir * 20, y - 3, -dir * 40, -8, 2, 7, 0.5, SMOKE);
  fx.burst(x - dir * 18, y - 1, { n: 2, ramp: BARK_R, speed: [40, 110], angle: dir > 0 ? Math.PI + 0.6 : -0.6, spread: 0.8, life: [0.3, 0.5], g: 400, bounce: 0.3, sizes: [[1, 1], [2, 1]], lit: true });
  fx.burst(x + dir * 34, y - 40, { n: 1, ramp: STEEL_R, speed: [0, 10], life: [0.1, 0.2], sizes: [[1, 2]], glow: 1 });
  fx.lines(x - dir * 24, y - 30, 3, 6, 40, 0xdfe6f8, 0.08, dir > 0 ? Math.PI : 0, 0.6);
  fx.juice.rumble(0.4, 0.3, 40);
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

registerVfx('court.oak.phase', (fx, x, y) => {
  const cy = y - 62;
  bloom(fx, x, cy, 20, 0.45, [0xffffff, GLINT, 0xffb070, 0xc8504f]);
  fx.shock(x, cy, 130, 0xffb070, 0.6, 320);
  fx.ring(x, cy, 6, 100, 0xc8504f, 0.7, 2);
  fx.lines(x, cy, 20, 20, 130, GLINT, 0.4);
  // The plates burst off, roots whip out (bark), embers pour from the cracks; two horns sound at the hall's ends.
  debris(fx, x - 20, cy - 10, 26, STEEL_R, 1.8, UP, Math.PI * 2);
  debris(fx, x, cy, 24, BARK_R, 1.7, UP, Math.PI * 2);
  fx.burst(x, cy, { n: 28, ramp: EMBER_R, cool: 0.2, speed: [30, 140], angle: UP, spread: 2.6, life: [0.6, 1.4], g: 120, glow: 1, flicker: 9, sizes: [[1, 1], [2, 1]] });
  fx.burst(x, y + OAKG.crown[1], { n: 16, ramp: CRIM_R, speed: [20, 80], angle: UP, spread: 2.4, life: [0.5, 1.2], g: 60, sizes: [[1, 1], [2, 1]] });
  for (const px of [ARENA.minX + 6, ARENA.maxX - 8]) {
    fx.shock(px * 16, y, 60, 0xffb070, 0.5, 200);
    fx.burst(px * 16, y - 10, { n: 16, ramp: EMBER_R, speed: [40, 160], angle: UP, spread: 1.4, life: [0.4, 0.9], g: 200, glow: 1, sizes: [[1, 1]] });
  }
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
  fx.juice.rumble(0.15, 0.4, 40);
});
registerVfx('court.oak.crown', (fx, x, y) => {
  fx.star(x, y - 12, 9, 0xffffff, 0.12);
  fx.ring(x, y - 10, 3, 22, 0xffb070, 0.2, 2);
  fx.burst(x, y - 14, { n: 10, ramp: EMBER_R, cool: 0.3, speed: [40, 120], angle: UP, spread: 2.2, life: [0.3, 0.7], g: 300, bounce: 0.3, glow: 1, flicker: 9, sizes: [[1, 1]] });
  sparks(fx, x, y - 12, UP, 6, 0.9, STEEL_R);
  fx.juice.rumble(0.3, 0.6, 70);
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
