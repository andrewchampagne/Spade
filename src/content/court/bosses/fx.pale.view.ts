/**
 * The King of the Pale Throne's effects (BOSSES stream; view only): cloud, ink, pearl light, violet and his crimson eyes
 * (the ♠ palette). Every attack has a gathering tell (clouds condensing on the staff's crescent, the glint) and a heavy
 * payoff; the floor dissolving in phase 2 is a wave of cloud rising along the whole floor line. No screen flashes
 * (`bloom` is a disc of light in the scene); rumble is light (`rumble`).
 */
import { ARENA } from '../arenaSpec.ts';
import { puff, registerVfx, sparks, RAMP } from '../../../phaser/vfx.ts';
import { converge, GLINT, rnd, UP } from '../../../phaser/enemyFx/kit.ts';
import { bloom, cloudPuffs, debris, dustRoll, pulses, rumble, type Ramp } from './fx.kit.view.ts';
import { unpackTick } from './fxCodes.ts';

const PALE_R: Ramp = [0xffffff, 0xf2f1f7, 0xdcdbe9, 0xb9b8d0, 0x9796b5];
const INK_R: Ramp = [0x4a4166, 0x312c45, 0x1c1a2a, 0x0b0a12];
const PEARL_R: Ramp = [0xfff4c8, 0xf4e3b5, 0xd9b870, 0xa8843f];
const VIOLET_R: Ramp = [0xffffff, 0xd9b8ff, 0x9d6ad8, 0x6b3fa0];
const CRIMSON_R: Ramp = [0xffffff, 0xff5468, 0xc0263b];
/**
 * Pose geometry (px from the feet, facing right; `assets/court/gen/kings.ts`' poses): the crown, the eyes, the staff's
 * crescent at rest, raised overhead (the slam), drawn back (the sweep) and held up for the toll, and its bell.
 */
const PAL = { crown: [7, -88], eyes: [9, -80], rest: [28, -88], up: [38, -102], back: [-46, -87], cast: [30, -103], bell: [28, -92] } as const;

const cp = (fx: Parameters<typeof cloudPuffs>[0], x: number, y: number, n: number, spread: number, rise = -10, r: readonly [number, number] = [3, 9]): void =>
  cloudPuffs(fx, x, y, n, spread, rise, r, PALE_R);

/**
 * The crescent through a windup: from rest to the key pose's point within the first frames (the art snaps to it), then
 * with him as he looms: the ghast rises `rise` px (and coils `coil` px back) over ticks 7–53, eased (`gen/ghast.ts`).
 */
const crescent = (to: readonly [number, number], t: number, rise = 0, coil = 0): [number, number] => {
  const e = Math.min(1, t / 10);
  const u = 1 - (1 - Math.max(0, Math.min(1, (t - 7) / 46))) ** 3;
  return [PAL.rest[0] + (to[0] - PAL.rest[0]) * e - coil * u, PAL.rest[1] + (to[1] - PAL.rest[1]) * e - rise * u];
};

registerVfx('court.pale.charge.slam', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const k = Math.min(1, t / 84);
  const [cx, cy] = crescent(PAL.up, t, 5);
  const bx = x + f * cx;
  const by = y + cy;
  // Clouds condense onto the blade; wisps stream off the mantle.
  converge(fx, bx, by, 2 + Math.round(2 * k), 24 - 8 * k, 0.28, PALE_R, { cool: 0.2 });
  if (t % 12 === 0) bloom(fx, bx, by, 4 + 5 * k, 0.16, PEARL_R);
  cp(fx, x - f * 26, y - 40, 1, 14, -8, [2, 6]);
  if (t >= 70) bloom(fx, bx, by, 7, 0.1, [0xffffff, GLINT, 0xf4e3b5]);
  rumble(fx, 0.03 + 0.25 * k, 0.03, 70);
});
registerVfx('court.pale.slam', (fx, x, y) => {
  bloom(fx, x, y - 6, 16, 0.2, [0xffffff, GLINT, 0xf4e3b5, 0xd9b870]);
  fx.star(x, y - 6, 10, 0xffffff, 0.12);
  fx.shock(x, y - 2, 100, 0xf2f1f7, 0.42, 300);
  fx.ring(x, y - 2, 4, 64, 0xf4e3b5, 0.35, 2);
  fx.lines(x, y - 6, 14, 12, 90, 0xffffff, 0.22, -Math.PI / 2, Math.PI * 1.1);
  cp(fx, x, y - 6, 12, 26, -4, [5, 14]);
  debris(fx, x, y - 4, 18, INK_R, 1.4, UP, Math.PI * 1.2);
  debris(fx, x, y - 4, 14, PALE_R, 1.3, UP, Math.PI * 1.2, false);
  sparks(fx, x, y - 4, UP, 10, 1.0, PEARL_R);
  dustRoll(fx, x, y, 1.3, PALE_R);
  fx.light(x, y - 8, 90, 0xf4e3b5, 0.3);
  fx.juice.kick(0, 4);
  pulses(fx, [[0, 0.9, 0.5, 120], [150, 0.65, 0.4, 110], [300, 0.4, 0.3, 120], [460, 0.25, 0.15, 160]]);
});
registerVfx('court.pale.ripple', (fx, x, y) => {
  fx.ring(x, y - 1, 6, 120, 0xdcdbe9, 0.55, 2);
});
registerVfx('court.pale.wave', (fx, x, y, dir) => {
  cp(fx, x, y - 4, 1, 4, -6, [3, 8]);
  puff(fx, x, y - 4, dir * 22, -8, 2, 6, 0.5, PALE_R);
  fx.burst(x, y - 2, { n: 1, ramp: INK_R, speed: [20, 60], angle: UP - dir * 0.6, spread: 0.7, life: [0.25, 0.5], g: 380, bounce: 0.3, sizes: [[1, 1], [2, 1]] });
  rumble(fx, 0.1, 0.18, 40);
});
registerVfx('court.pale.waveEnd', (fx, x, y) => {
  cp(fx, x, y - 3, 3, 6, -8, [4, 10]);
});

registerVfx('court.pale.charge.cleave', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const k = Math.min(1, t / 78);
  const [cx, cy] = crescent(PAL.back, t, 3, 2);
  const bx = x + f * cx;
  const by = y + cy;
  converge(fx, bx, by, 2, 18, 0.22, PALE_R, { cool: 0.2 });
  fx.burst(bx, by, { n: 1, ramp: PEARL_R, cool: 0.3, speed: [4, 14], life: [0.2, 0.35], shape: 'puff', radius: [2.5, 0.5], additive: true });
  if (t >= 64) bloom(fx, bx, by, 6, 0.1, [0xffffff, GLINT, 0xf4e3b5]);
  rumble(fx, 0.03 + 0.2 * k, 0.05, 60);
});
/** The sweep (every 2 ticks from tick 8): a crescent of white and pearl swept round a centre at his chest. */
registerVfx('court.pale.sweep', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const u = Math.max(0, Math.min(1, (t - 8) / 12));
  const a = (-150 + 170 * u) * (Math.PI / 180);
  const R = 74 + 14 * Math.sin(u * Math.PI);
  for (let j = 0; j < 3; j++) {
    const aa = a - j * 0.12;
    const px = x + f * Math.cos(aa) * R;
    const py = y - 50 + Math.sin(aa) * R;
    fx.gash(px, py, aa + Math.PI / 2, 26, j === 0 ? 0xffffff : 0xdcdbe9, 0.1);
    fx.burst(px, py, { n: 2, ramp: j === 0 ? PEARL_R : PALE_R, cool: 0.3, speed: [20, 70], angle: aa + Math.PI / 2, spread: 0.8, life: [0.15, 0.4], drag: 3, streak: 0.02, glow: 1, sizes: [[1, 1]] });
  }
  cp(fx, x + f * Math.cos(a) * R, y - 50 + Math.sin(a) * R, 1, 4, -4, [3, 7]);
  if (t === 8) {
    fx.juice.kick(f * 3, 1);
    pulses(fx, [[0, 0.8, 0.45, 100], [110, 0.35, 0.2, 90]]);
  }
  if (t >= 16) debris(fx, x + f * 70, y - 3, 2, INK_R, 0.6, UP + f * 0.4, 1.2);
});

registerVfx('court.pale.charge.decree', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const [sx, sy] = crescent(PAL.cast, t, 5);
  const cx = x + f * sx;
  const cy = y + sy;
  cp(fx, x, y - 70, 1, 40, -6, [4, 10]);
  fx.burst(cx + rnd(-8, 8), cy, { n: 1, ramp: PEARL_R, cool: 0.2, speed: [10, 30], angle: UP, spread: 1, life: [0.4, 0.8], g: -30, drag: 1, sizes: [[1, 1]], flicker: 9 });
  if (t > 30) converge(fx, cx, cy, 1, 28 - t * 0.14, 0.3, PEARL_R, { cool: 0.2 });
  // His eyes kindle as the toll gathers.
  if (t % 12 === 0) bloom(fx, x + f * PAL.eyes[0], y + PAL.eyes[1], 3, 0.12, CRIMSON_R);
});
/** A toll (a pillar is marked): the bell's rings from the staff and a pulse in the hand. */
registerVfx('court.pale.toll', (fx, x, y, dir) => {
  const cx = x + dir * PAL.bell[0];
  const cy = y + PAL.bell[1];
  fx.ring(cx, cy + 8, 8, 120, 0xf4e3b5, 0.7, 2);
  fx.ring(cx, cy + 8, 4, 70, 0xffffff, 0.5);
  bloom(fx, cx, cy, 10, 0.2, PEARL_R);
  fx.burst(cx, cy + 8, { n: 8, ramp: INK_R, speed: [10, 50], angle: Math.PI / 2, spread: 1.6, life: [0.5, 0.9], g: 140, sizes: [[1, 2], [1, 1]] });
  fx.juice.kick(0, 2);
  pulses(fx, [[0, 0.6, 0.4, 130], [170, 0.35, 0.25, 120]]);
});
registerVfx('court.pale.decree', (fx, x, y) => {
  cp(fx, x, y - 20, 3, 160, -4, [5, 12]);
});
/** A pillar's marker (dir = ticks into its 60): a ring that tightens and violet motes drawn up. */
registerVfx('court.pale.mark', (fx, x, y, dir) => {
  const k = Math.max(0, Math.min(1, dir / 60));
  fx.ring(x, y - 1, 22 - 14 * k, 6, k > 0.7 ? 0xffffff : 0xdcdbe9, 0.3, k > 0.7 ? 2 : 1);
  fx.burst(x + rnd(-8, 8), y - 2, { n: 2, ramp: VIOLET_R, cool: 0.2, speed: [20, 60], angle: UP, spread: 0.2, life: [0.4, 0.7], g: -30, shape: 'mote', glow: 1, flicker: 9, sizes: [[1, 1]] });
  if (k > 0.8) bloom(fx, x, y - 3, 7, 0.1, PEARL_R);
  rumble(fx, 0.08, 0.15 + 0.2 * k, 60);
});
registerVfx('court.pale.erupt', (fx, x, y, dir) => {
  const w = dir * 16;
  bloom(fx, x, y - 10, 18, 0.25, [0xffffff, GLINT, 0xf4e3b5]);
  fx.shock(x, y - 2, 70, 0xffffff, 0.35, 240);
  cp(fx, x, y - 6, 10, w * 1.4, -10, [5, 14]);
  fx.burst(x, y - 4, { n: 14, ramp: PEARL_R, cool: 0.2, speed: [60, 200], angle: UP, spread: 0.6, life: [0.3, 0.8], g: 120, drag: 1, streak: 0.02, glow: 1, sizes: [[1, 1], [1, 2]] });
  dustRoll(fx, x, y, 1.1, PALE_R);
  fx.light(x, y - 30, 70, 0xf4e3b5, 0.4);
  fx.juice.kick(0, 3);
  rumble(fx, 0.7, 0.5, 110);
});
/** A live pillar (every 2 ticks): a column of light puffs up to the roof. */
registerVfx('court.pale.pillar', (fx, x, y, dir) => {
  const w = dir * 14;
  const top = (ARENA.floorY - ARENA.ceilY) * 16;
  for (let h = 0; h < top; h += 28) fx.burst(x + rnd(-w, w), y - h - rnd(0, 20), { n: 1, ramp: h % 56 === 0 ? PEARL_R : PALE_R, speed: [0, 8], life: [0.1, 0.2], shape: 'puff', radius: [5, 2], additive: true });
  fx.light(x, y - top / 2, w * 2, 0xf4e3b5, 0.08);
  rumble(fx, 0.35, 0.3, 40);
});

/**
 * Phase 2's mid-move turn (the Double Slam's, the Backhand's; `dir` = his new facing): the crescent flares where the next
 * blow comes from, his eyes flash, a wisp of cloud whips round.
 */
for (const [move, pt] of [['slam', PAL.up], ['cleave', PAL.back]] as const) {
  registerVfx(`court.pale.turn.${move}`, (fx, x, y, dir) => {
    const bx = x + dir * pt[0];
    const by = y + pt[1];
    fx.star(bx, by, 8, 0xffffff, 0.12);
    bloom(fx, bx, by, 7, 0.14, [0xffffff, GLINT, 0xf4e3b5]);
    bloom(fx, x + dir * PAL.eyes[0], y + PAL.eyes[1], 4, 0.16, CRIMSON_R);
    cp(fx, x - dir * 20, y - 40, 3, 12, -6, [3, 8]);
    rumble(fx, 0.2, 0.3, 60);
  });
}

/** Phase 2: the roar; his eyes blaze, the floor dissolves into floating clouds (puffs rising from the whole floor line). */
registerVfx('court.pale.phase', (fx, x, y) => {
  bloom(fx, x + PAL.eyes[0], y + PAL.eyes[1], 8, 0.5, CRIMSON_R);
  fx.burst(x + PAL.eyes[0], y + PAL.eyes[1], { n: 12, ramp: CRIMSON_R, cool: 0.3, speed: [20, 70], angle: UP, spread: 2.4, life: [0.4, 0.9], g: -20, drag: 1, shape: 'mote', glow: 1, flicker: 9, sizes: [[1, 1]] });
  const cy = y - 60;
  bloom(fx, x, cy, 20, 0.45, [0xffffff, GLINT, 0xf4e3b5, 0xd9b870]);
  fx.shock(x, cy, 130, 0xf2f1f7, 0.6, 320);
  fx.ring(x, cy, 6, 100, 0x9d6ad8, 0.7, 2);
  fx.lines(x, cy, 20, 20, 130, 0xffffff, 0.4);
  debris(fx, x - 20, cy - 10, 24, PALE_R, 1.7, UP, Math.PI * 2);
  debris(fx, x, cy, 22, INK_R, 1.5, UP, Math.PI * 2);
  debris(fx, x, cy, 16, VIOLET_R, 1.4, UP, Math.PI * 2, false);
  const x0 = ARENA.minX * 16;
  const x1 = ARENA.maxX * 16;
  const fy = ARENA.floorY * 16;
  for (let px = x0; px < x1; px += 20) {
    cp(fx, px, fy - 4, 2, 8, -14, [5, 13]);
    fx.burst(px, fy, { n: 2, ramp: PALE_R, speed: [10, 50], angle: UP, spread: 1, life: [0.6, 1.2], g: 40, drag: 0.8, shape: 'shard', spin: 2, sizes: [[2, 1], [2, 2]] });
  }
  for (let px = x0; px < x1; px += 64) fx.shock(px, fy, 36, 0xdcdbe9, 0.5, 120);
  fx.light(x, cy, 130, 0xf4e3b5, 0.6);
  fx.juice.kick(0, 4);
  fx.juice.split(2, 0.4);
  pulses(fx, [[0, 0.9, 0.6, 140], [180, 0.7, 0.4, 130], [360, 0.5, 0.3, 140], [540, 0.3, 0.2, 160]]);
});
registerVfx('court.pale.block', (fx, x, y, dir) => {
  sparks(fx, x, y, dir > 0 ? 0 : Math.PI, 8, 1, RAMP.steel);
  fx.ring(x, y, 2, 14, 0xdcdbe9, 0.12);
  fx.star(x, y, 5, 0xfff4c8, 0.08);
  rumble(fx, 0.15, 0.4, 40);
});
registerVfx('court.pale.crown', (fx, x, y) => {
  fx.star(x, y - 12, 9, 0xffffff, 0.12);
  fx.ring(x, y - 10, 3, 22, 0xf4e3b5, 0.2, 2);
  fx.burst(x, y - 14, { n: 10, ramp: PEARL_R, cool: 0.3, speed: [40, 120], angle: UP, spread: 2.2, life: [0.3, 0.7], g: 300, bounce: 0.3, glow: 1, flicker: 9, sizes: [[1, 1]] });
  cp(fx, x, y - 12, 3, 8, -6, [3, 8]);
  rumble(fx, 0.3, 0.6, 70);
});
registerVfx('boss.king-of-the-pale-throne.shatter', (fx, x, y) => {
  const cy = y - 62;
  bloom(fx, x, cy, 30, 0.6, [0xffffff, GLINT, 0xf4e3b5, 0xd9b870]);
  fx.star(x, cy, 14, 0xffffff, 0.2);
  fx.shock(x, cy, 160, 0xf2f1f7, 0.7, 380);
  fx.ring(x, cy, 6, 120, 0x9d6ad8, 0.8, 2);
  fx.lines(x, cy, 28, 20, 150, 0xffffff, 0.45);
  cp(fx, x, cy, 30, 40, -20, [6, 16]);
  debris(fx, x, cy, 30, PALE_R, 2.0, UP, Math.PI * 2);
  debris(fx, x, cy, 24, INK_R, 1.8, UP, Math.PI * 2);
  fx.burst(x, cy, { n: 30, ramp: PEARL_R, cool: 0.2, speed: [20, 120], angle: UP, spread: 2.8, life: [0.8, 1.8], g: -20, drag: 1, shape: 'mote', glow: 1, flicker: 8, sizes: [[1, 1]] });
  dustRoll(fx, x, y, 2, PALE_R);
  fx.light(x, cy, 160, 0xf4e3b5, 0.9);
  fx.juice.kick(0, 5);
  fx.juice.desat(0.5, 1.2);
  pulses(fx, [[0, 1, 0.8, 220], [260, 0.8, 0.5, 200], [520, 0.6, 0.4, 200], [780, 0.4, 0.25, 220], [1050, 0.25, 0.15, 260]]);
});
