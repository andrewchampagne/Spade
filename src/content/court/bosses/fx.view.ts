/**
 * BOSSES stream: the court Kings' particles, light and haptics (`registerVfx`, `src/phaser/vfx.ts`; the kit and the Fx
 * API: `src/phaser/enemyFx/kit.ts`). View only: Math.random is fine here. Every effect is a `vfx` event the brain
 * emitted (`court.<king>.<name>`, x/y in px from tiles, `dir` per `fxCodes.ts`) or the framework's own
 * `boss.<id>.shatter`. Every attack gets a gathering tell (motes converging, the glint) and a heavy payoff (rings,
 * debris, dust, kicks, controller rumble). The user turned screen flashes off: nothing here flashes the screen; light is
 * `fx.light` pools stamped into the darkness and additive halos.
 *
 * Sections: shared helpers · the King Beneath · (the Pale King and the Iron Oak King follow in their own sections).
 */
import { registerVfx, puff, sparks, RAMP } from '../../../phaser/vfx.ts';
import { AMBER, converge, CYAN, GLINT, rnd, SMOKE, STONE, UP, CRYSTAL as CRYSTALS } from '../../../phaser/enemyFx/kit.ts';
import { unpackTick } from './fxCodes.ts';

import { bloom, ceilingSift, debris, dustRoll, pulses, rumble, type Ramp } from './fx.kit.view.ts';
import './fx.pale.view.ts';
import './fx.oak.view.ts';

const TS = 16;
const CYAN_R: Ramp = [0xffffff, CYAN, 0x5fe3d2, 0x1f8a7f, 0x0f3b3f];

// ---- The King Beneath ----------------------------------------------------------------------------------------------

/**
 * Pose geometry (px from the feet, facing right; `assets/court/gen/kings.ts`' poses): the lantern crown (standing, and
 * thrown back in the decree's roar), the heart-light, the front fist at rest, both fists overhead (the slam) and the
 * claw drawn back (the rake).
 */
const BEN = { crown: [20, -82], crownCast: [6, -92], heart: [9, -56], fistRest: [30, -20], fistUp: [32, -105], fistBack: [-47, -56] } as const;

/** A fist through a windup: from rest to the key pose's point within the first frames (the art snaps to it). */
const fistAt = (x: number, y: number, f: 1 | -1, to: readonly [number, number], t: number): [number, number] => {
  const e = Math.min(1, t / 10);
  return [x + f * (BEN.fistRest[0] + (to[0] - BEN.fistRest[0]) * e), y + BEN.fistRest[1] + (to[1] - BEN.fistRest[1]) * e];
};

registerVfx('court.beneath.charge.slam', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const k = Math.min(1, t / 84);
  const [mx, my] = fistAt(x, y, f, BEN.fistUp, t);
  // The crystals drink light: cyan and violet motes spiral in; the cavern drops grit; the floor hums.
  converge(fx, mx, my, 2 + Math.round(2 * k), 22 - 8 * k, 0.28, CRYSTALS, { cool: 0.2 });
  if (t % 12 === 0) bloom(fx, mx, my, 4 + 5 * k, 0.16, CRYSTALS);
  if (t > 20) fx.burst(x + rnd(-40, 40), y - 1, { n: 1, ramp: CYAN_R, cool: 0.3, speed: [20, 45], angle: UP, spread: 0.3, life: [0.4, 0.8], g: -30, shape: 'mote', glow: 1, flicker: 8, sizes: [[1, 1]] });
  if (t % 18 === 0) ceilingSift(fx, x + f * 60, y - 340, 5, 60);
  if (t >= 70) bloom(fx, mx, my, 7, 0.1, [0xffffff, GLINT, 0xb48cf0]);
  rumble(fx, 0.04 + 0.3 * k, 0, 70);
});

registerVfx('court.beneath.slam', (fx, x, y) => {
  // The impact: a hot disc and a shock racing both ways, a column of crystal shards, dust rolling out, sparks, stone chips.
  bloom(fx, x, y - 6, 16, 0.2, [0xffffff, GLINT, 0xb48cf0, 0x7c4fc0]);
  fx.star(x, y - 6, 10, 0xffffff, 0.12);
  fx.shock(x, y - 2, 96, 0xb48cf0, 0.42, 300);
  fx.ring(x, y - 2, 4, 60, CYAN, 0.35, 2);
  fx.lines(x, y - 6, 14, 12, 90, GLINT, 0.22, -Math.PI / 2, Math.PI * 1.1);
  debris(fx, x, y - 4, 22, CRYSTALS, 1.5, UP, Math.PI * 1.2, false);
  debris(fx, x, y - 4, 16, STONE, 1.2);
  sparks(fx, x, y - 4, UP, 12, 1.1, [0xffffff, GLINT, 0xb48cf0, 0x7c4fc0, 0x4b2a7a]);
  dustRoll(fx, x, y, 1.3);
  fx.light(x, y - 8, 90, 0xb48cf0, 0.3);
  fx.juice.kick(0, 4);
  pulses(fx, [[0, 0.95, 0.5, 120], [150, 0.7, 0.4, 110], [300, 0.45, 0.3, 120], [460, 0.28, 0.15, 160]]);
});

/** The shockwave's front: a rolling dust crest, grit skipping off the floor, a violet glow along it. */
registerVfx('court.beneath.wave', (fx, x, y, dir) => {
  puff(fx, x, y - 4, dir * 24, -10, 2, 6.5, 0.5, SMOKE);
  fx.burst(x, y - 2, { n: 2, ramp: CRYSTALS, cool: 0.4, speed: [30, 90], angle: UP - dir * 0.5, spread: 0.7, life: [0.25, 0.5], g: 420, bounce: 0.4, glow: 1, flicker: 8, sizes: [[1, 1]] });
  bloom(fx, x, y - 6, 6, 0.1, [0xb48cf0, 0x7c4fc0, 0x4b2a7a]);
  rumble(fx, 0.12, 0.2, 40);
});
registerVfx('court.beneath.waveEnd', (fx, x, y, dir) => {
  fx.burst(x, y - 3, { n: 8, ramp: CRYSTALS, cool: 0.3, speed: [40, 120], angle: UP - dir * 0.3, spread: 1.2, life: [0.3, 0.6], g: 500, glow: 1, sizes: [[1, 1]] });
  puff(fx, x, y - 4, 0, -8, 3, 7, 0.5, SMOKE);
});

/** The slam's roof: grit and pebbles streaming off the ceiling above Nil. */
registerVfx('court.beneath.rockfall', (fx, x, y) => {
  ceilingSift(fx, x, y + 6, 36, 70);
  debris(fx, x, y + 10, 10, STONE, 0.3, Math.PI / 2, 1.2);
  fx.juice.kick(0, 2);
});

/** A crystal's floor marker (every 8 ticks of its tell): a cyan ring that tightens and a column of motes. */
registerVfx('court.beneath.mark', (fx, x, y, dir) => {
  const k = Math.min(1, dir / 60);
  fx.ring(x, y - 1, 14 - 6 * k, 4, CYAN, 0.28);
  fx.burst(x + rnd(-5, 5), y - 2, { n: 2, ramp: CYAN_R, cool: 0.2, speed: [30, 70], angle: UP, spread: 0.2, life: [0.35, 0.6], shape: 'mote', glow: 1, flicker: 9, sizes: [[1, 1]] });
  if (k > 0.8) bloom(fx, x, y - 3, 6, 0.1, CYAN_R);
});
registerVfx('court.beneath.crystalHit', (fx, x, y) => {
  bloom(fx, x, y - 6, 10, 0.14, [0xffffff, CYAN, 0x5fe3d2]);
  debris(fx, x, y - 3, 14, CRYSTALS, 1.1, UP, Math.PI * 1.3, false);
  fx.shock(x, y - 2, 40, CYAN, 0.25, 160);
  puff(fx, x, y - 3, 0, -6, 2, 6, 0.5, SMOKE);
  fx.light(x, y - 6, 40, 0x5fe3d2, 0.25);
  rumble(fx, 0.35, 0.3, 90);
  fx.juice.kick(0, 2);
});

registerVfx('court.beneath.charge.cleave', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const k = Math.min(1, t / 78);
  // The claw draws back: the crystals gather and a streak of violet follows it.
  const [hx, hy] = fistAt(x, y, f, BEN.fistBack, t);
  converge(fx, hx, hy, 2, 18, 0.22, CRYSTALS, { cool: 0.2 });
  fx.burst(hx, hy, { n: 1, ramp: CRYSTALS, cool: 0.3, speed: [4, 14], life: [0.2, 0.35], shape: 'puff', radius: [2.5, 0.5], additive: true });
  if (t >= 64) bloom(fx, hx, hy, 6, 0.1, [0xffffff, GLINT, 0xb48cf0]);
  rumble(fx, 0.03 + 0.2 * k, 0.05, 60);
});
registerVfx('court.beneath.cleave', (fx, x, y, dir) => {
  // The rake: a ribbon of claw gashes from the drawn-back arm round to low in front, violet sparks along it, grit kicked
  // up where it ends.
  const pts: [number, number][] = [[-46, -60], [-24, -76], [4, -78], [30, -66], [52, -46], [66, -22]];
  pts.forEach(([px, py], i) => {
    const gx = x + dir * px;
    const gy = y + py;
    fx.gash(gx, gy, Math.atan2(pts[Math.min(i + 1, 5)]![1] - py + 1, dir * (pts[Math.min(i + 1, 5)]![0] - px) + 0.01) * (dir > 0 ? 1 : -1), 22, 0xffffff, 0.12);
    fx.burst(gx, gy, { n: 3, ramp: CRYSTALS, cool: 0.3, speed: [40, 120], angle: dir > 0 ? 0 : Math.PI, spread: 1.6, life: [0.15, 0.35], drag: 4, streak: 0.02, glow: 1, sizes: [[1, 1]] });
  });
  bloom(fx, x + dir * 62, y - 14, 12, 0.18, [0xffffff, GLINT, 0xb48cf0, 0x7c4fc0]);
  debris(fx, x + dir * 66, y - 3, 12, STONE, 1, UP + dir * 0.4, 1.2);
  dustRoll(fx, x + dir * 60, y, 0.9);
  fx.light(x + dir * 62, y - 14, 60, 0xb48cf0, 0.2);
  fx.juice.kick(dir * 3, 1);
  pulses(fx, [[0, 0.8, 0.4, 100], [110, 0.35, 0.2, 90]]);
});

registerVfx('court.beneath.charge.decree', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const cx = x + f * BEN.crownCast[0];
  const cy = y + BEN.crownCast[1];
  // The bell tolls twice (ticks 0 and 66): a ring and a shiver from the crown, the lanterns flaring.
  const toll = t === 0 || t === 66;
  if (toll) {
    fx.ring(cx, cy + 6, 8, 120, [0xffd98a, 0xf0a33a][t > 0 ? 1 : 0]!, 0.7, 2);
    fx.ring(cx, cy + 6, 4, 70, CYAN, 0.55);
    bloom(fx, cx, cy, 10, 0.2, AMBER);
    fx.juice.kick(0, 3);
    pulses(fx, [[0, 0.7, 0.45, 150], [190, 0.4, 0.3, 140], [380, 0.2, 0.15, 150]]);
    ceilingSift(fx, x, y - 340, 24, 260);
  }
  fx.burst(cx + rnd(-8, 8), cy, { n: 1, ramp: AMBER, cool: 0.2, speed: [10, 30], angle: UP, spread: 1, life: [0.4, 0.8], g: -30, drag: 1, sizes: [[1, 1]], flicker: 9 });
  if (t % 12 === 0) ceilingSift(fx, x + rnd(-220, 220), y - 340, 5, 80);
  if (t > 40) converge(fx, cx, cy, 1, 26 - t * 0.12, 0.3, AMBER, { cool: 0.2 });
});
registerVfx('court.beneath.decree', (fx, x, y) => {
  // The decree itself: the roof groaning, grit on the whole hall.
  ceilingSift(fx, x, y - 340, 10, 320);
  fx.burst(x, y - 6, { n: 2, ramp: AMBER, cool: 0.3, speed: [20, 50], angle: UP, spread: 1.4, life: [0.3, 0.7], g: -20, sizes: [[1, 1]], flicker: 9 });
});
/** A cracked column: dust and pebbles from the roof over the spot. */
registerVfx('court.beneath.crack', (fx, x, y) => {
  ceilingSift(fx, x, y + 4, 7, 14);
  debris(fx, x, y + 6, 2, STONE, 0.2, Math.PI / 2, 0.6);
});
/** Rubble falling (every tick for 12): chunks in a column, trailing dust. */
registerVfx('court.beneath.fall', (fx, x, y, dir) => {
  fx.burst(x, y, { n: 3, ramp: STONE, speed: [0, 20], angle: Math.PI / 2, spread: 0.5, life: [0.15, 0.3], g: 200, jitter: dir * 14, sizes: [[2, 2], [3, 2], [2, 1]], lit: true });
});
registerVfx('court.beneath.rubble', (fx, x, y, dir) => {
  const w = dir * 16;
  fx.burst(x, y - 4, { n: 5, ramp: STONE, speed: [40, 130], angle: UP, spread: 1.3, life: [0.4, 0.9], g: 520, bounce: 0.3, shape: 'shard', spin: 3, sizes: [[2, 2], [3, 2]], jitter: w, lit: true });
  for (const s of [-1, 1]) puff(fx, x + s * w, y - 4, s * 36, -6, 3, 8, 0.7, SMOKE);
  fx.ring(x, y - 2, 4, w * 2.2, [0xb48cf0, 0x7c4fc0][Math.random() < 0.5 ? 0 : 1]!, 0.2);
  rumble(fx, 0.45, 0.2, 70);
});
/** The safe lane: lantern-light rising over a column of the floor (motes along the lane's width). */
registerVfx('court.beneath.lane', (fx, x, y, dir) => {
  const w = dir * 16;
  fx.burst(x, y - 2, { n: 4, ramp: CYAN_R, cool: 0.2, speed: [20, 60], angle: UP, spread: 0.2, life: [0.5, 0.9], g: -30, jitter: w, shape: 'mote', glow: 1, flicker: 8, sizes: [[1, 1]] });
  fx.light(x, y - 14, w * 1.6, 0x5fe3d2, 0.14);
  fx.ring(x, y - 1, w * 0.6, w, CYAN, 0.3);
});

/**
 * Phase 2's second cave-in wave: the safe lane jumps (`x` the old lane, `dir` the jump in tiles): a streak of cyan motes
 * races along the floor to the new lane, which flares.
 */
registerVfx('court.beneath.shift', (fx, x, y, dir) => {
  const d = dir * TS;
  const n = Math.max(4, Math.round(Math.abs(dir) * 1.5));
  for (let i = 0; i <= n; i++) {
    const px = x + (d * i) / n;
    fx.burst(px, y - 3, { n: 2, ramp: CYAN_R, cool: 0.2, speed: [10, 40], angle: UP, spread: 0.5, life: [0.2 + i * 0.03, 0.4 + i * 0.03], g: -40, shape: 'mote', glow: 1, flicker: 8, sizes: [[1, 1]] });
  }
  bloom(fx, x + d, y - 8, 12, 0.25, CYAN_R);
  fx.ring(x + d, y - 2, 4, 40, CYAN, 0.35, 2);
  fx.light(x + d, y - 14, 50, 0x5fe3d2, 0.35);
  rumble(fx, 0.15, 0.35, 90);
});

/**
 * Phase 2's mid-move turn (the Double Slam's, the Backhand's; `dir` = his new facing): the fists (or the drawn claw)
 * flare where the next blow comes from, crystal motes shake off his mane.
 */
for (const [move, pt] of [['slam', BEN.fistUp], ['cleave', BEN.fistBack]] as const) {
  registerVfx(`court.beneath.turn.${move}`, (fx, x, y, dir) => {
    const bx = x + dir * pt[0];
    const by = y + pt[1];
    fx.star(bx, by, 8, 0xffffff, 0.12);
    bloom(fx, bx, by, 7, 0.14, [0xffffff, GLINT, 0xb48cf0]);
    fx.burst(x - dir * 10, y - 90, { n: 8, ramp: CRYSTALS, cool: 0.3, speed: [30, 90], angle: UP, spread: 1.8, life: [0.3, 0.6], g: 300, glow: 1, flicker: 8, sizes: [[1, 1]] });
    rumble(fx, 0.25, 0.3, 60);
  });
}

/** Phase 2: the roar (the crystals blaze, the heart-light bursts through his chest, the lanterns flare). */
registerVfx('court.beneath.phase', (fx, x, y) => {
  const cx = x;
  const cy = y - 62;
  bloom(fx, cx, cy, 20, 0.45, [0xffffff, CYAN, 0x5fe3d2, 0x1f8a7f]);
  fx.shock(cx, cy, 130, CYAN, 0.6, 320);
  fx.ring(cx, cy, 6, 100, 0xb48cf0, 0.7, 2);
  fx.lines(cx, cy, 20, 20, 130, CYAN, 0.4);
  // Stone chips and crystal shards shaken off his mane, tumbling.
  debris(fx, cx - 20, cy - 10, 26, STONE, 1.8, UP, Math.PI * 2);
  debris(fx, cx, cy, 24, CRYSTALS, 1.6, UP, Math.PI * 2, false);
  sparks(fx, cx, cy, UP, 16, 1.4, [0xffffff, CYAN, 0x5fe3d2, 0x1f8a7f]);
  // Embers shaken from the crown's lanterns; grit from the roof.
  fx.burst(x, y + BEN.crown[1], { n: 18, ramp: AMBER, cool: 0.2, speed: [20, 90], angle: UP, spread: 2.4, life: [0.5, 1.1], g: 40, drag: 1, sizes: [[1, 1]], flicker: 9 });
  ceilingSift(fx, x, y - 340, 60, 300);
  dustRoll(fx, x, y, 1.6);
  fx.light(cx, cy, 130, 0x5fe3d2, 0.6);
  fx.juice.kick(0, 4);
  fx.juice.split(2, 0.4);
  pulses(fx, [[0, 0.9, 0.6, 140], [180, 0.7, 0.4, 130], [360, 0.5, 0.3, 140], [540, 0.3, 0.2, 160]]);
});

/** A blocked frontal hit: a clang of sparks and a small ring. */
registerVfx('court.beneath.block', (fx, x, y, dir) => {
  sparks(fx, x, y, dir > 0 ? 0 : Math.PI, 8, 1, RAMP.steel);
  fx.ring(x, y, 2, 14, 0xdfe6f8, 0.12);
  fx.star(x, y, 5, 0xfff4c8, 0.08);
  rumble(fx, 0.15, 0.4, 40);
});
/** A pogo on the crown: a bright ping, amber and cyan sparks, the crown's lanterns shedding embers. */
registerVfx('court.beneath.crown', (fx, x, y) => {
  fx.star(x, y - 12, 9, 0xffffff, 0.12);
  fx.ring(x, y - 10, 3, 22, 0xffd98a, 0.2, 2);
  fx.burst(x, y - 14, { n: 10, ramp: AMBER, cool: 0.3, speed: [40, 120], angle: UP, spread: 2.2, life: [0.3, 0.7], g: 300, bounce: 0.3, glow: 1, flicker: 9, sizes: [[1, 1]] });
  bloom(fx, x, y - 12, 8, 0.12, AMBER);
  rumble(fx, 0.3, 0.6, 70);
});

/** The King falls (`boss.king-beneath.shatter`): the heart bursts, the crown's lanterns spill, stone and crystal rain down. */
registerVfx('boss.king-beneath.shatter', (fx, x, y) => {
  const cy = y - 62;
  bloom(fx, x, cy, 30, 0.6, [0xffffff, CYAN, 0x5fe3d2, 0x1f8a7f]);
  fx.star(x, cy, 14, 0xffffff, 0.2);
  fx.shock(x, cy, 160, CYAN, 0.7, 380);
  fx.ring(x, cy, 6, 120, 0xb48cf0, 0.8, 2);
  fx.ring(x, y - 2, 4, 150, 0xffd98a, 0.9, 2);
  fx.lines(x, cy, 28, 20, 150, 0xffffff, 0.45);
  debris(fx, x, cy, 36, STONE, 2.2, UP, Math.PI * 2);
  debris(fx, x, cy - 10, 30, CRYSTALS, 1.9, UP, Math.PI * 2, false);
  fx.burst(x, y + BEN.crown[1], { n: 26, ramp: AMBER, cool: 0.2, speed: [20, 110], angle: UP, spread: 2.6, life: [0.7, 1.6], g: 60, drag: 0.8, sizes: [[1, 1], [2, 1]], flicker: 9 });
  fx.burst(x, cy, { n: 30, ramp: CYAN_R, cool: 0.2, speed: [20, 120], angle: UP, spread: 2.8, life: [0.8, 1.8], g: -20, drag: 1, shape: 'mote', glow: 1, flicker: 8, sizes: [[1, 1]] });
  ceilingSift(fx, x, y - 340, 90, 320);
  dustRoll(fx, x, y, 2);
  fx.light(x, cy, 160, 0x5fe3d2, 0.9);
  fx.juice.kick(0, 5);
  fx.juice.desat(0.5, 1.2);
  pulses(fx, [[0, 1, 0.8, 220], [260, 0.8, 0.5, 200], [520, 0.6, 0.4, 200], [780, 0.4, 0.25, 220], [1050, 0.25, 0.15, 260]]);
});
