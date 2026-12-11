/**
 * The Heartwood King's effects (K♥; view only, Math.random is fine): bold particles in the ♥ palette (the user,
 * 2026-12-10: "use similar bold particles and lighting/shaders as the others"). Gold leaves, embers, splinters and roots;
 * the Wild Hunt's ember wolf-spirits (a glowing wall that births each one, a fiery comet racing the floor); the Grove's
 * burning boughs (the leaf-and-ember trickle and a floor marker during the creak, then the crash). Every attack gets a
 * gathering tell and a heavy payoff; no screen flashes; rumble is light (`rumble`). Registered by `../arena/kh.view.ts`.
 */
import { puff, registerVfx, sparks, RAMP } from '../../../phaser/vfx.ts';
import { converge, GLINT, rnd, SMOKE, UP } from '../../../phaser/enemyFx/kit.ts';
import { bloom, debris, dustRoll, pulses, rumble, type Ramp } from './fx.kit.view.ts';
import { unpackTick } from './fxCodes.ts';

const EMBER_R: Ramp = [0xfff4c8, 0xffc04a, 0xff7a2a, 0xf0645e, 0xb8406e];
const LEAF_R: Ramp = [0xffd36e, 0xffc04a, 0xff9e5e, 0xf0645e, 0xb8406e];
const WOOD_R: Ramp = [0x8a5f3a, 0x5a3a28, 0x3a2550, 0x1d1430];
const TEAL_R: Ramp = [0xfff6ee, 0x3a98a8, 0x1f6377, 0x123b4a];
const HOT: Ramp = [0xffffff, GLINT, 0xffc04a, 0xff7a2a];
const SPIRIT_R: Ramp = [0xfff6ee, 0x3a98a8, 0x1f6377, 0x123b4a];
const PETAL_R: Ramp = [0xffd36e, 0xffb3a0, 0xf0645e, 0xb8406e];
/**
 * Pose geometry (px from the feet, facing right; `assets/court/grids/court-king-heartwood.grid.ts`' poses, the orb's
 * centre 66 px up): the root fist as it sprouts and raised high (the slam's windup); the heart risen in the call; the
 * thorn whip's tip coiled back over him (the sweep's windup); the eyes and the crown at rest.
 */
const HW = { burlRest: [26, -64], burlBack: [34, -114], burlCall: [9, -68], antler: [-62, -108], eye: [8, -79], crown: [0, -102] } as const;
/** The thorn whips' tips sweep this circle round the orb's centre (px from the feet), high to low in front. */
const LASH = { cy: -66, r: 70, from: 1.3, to: -0.95 } as const;

const pt = (x: number, y: number, f: 1 | -1, p: readonly [number, number]): [number, number] => [x + f * p[0], y + p[1]];
/** A point through a windup: from rest to the key pose's point within the first frames (the art eases to it). */
const toward = (to: readonly [number, number], t: number, over: number): [number, number] => {
  const e = Math.min(1, t / over);
  return [HW.burlRest[0] + (to[0] - HW.burlRest[0]) * e, HW.burlRest[1] + (to[1] - HW.burlRest[1]) * e];
};
/** Gold leaves fluttering down from (x, y). */
const leaves = (fx: Parameters<Parameters<typeof registerVfx>[1]>[0], x: number, y: number, n: number, spread: number): void =>
  fx.burst(x, y, { n, ramp: LEAF_R, speed: [6, 30], angle: Math.PI / 2, spread: 2.4, life: [0.9, 1.8], g: 50, drag: 1.6, jitter: spread, spin: 2, shape: 'shard', sizes: [[2, 1], [1, 1], [2, 2]], lit: true });

// ---- His breath (every 9 ticks; `dir` 2 = phase 2): motes of spirit-light rise off his veils and drift up past the
// helm; now and then a blossom's petal or a gold leaf falls from his antlers. Fully awake (phase 2) the motes are embers.
registerVfx('court.heartwood.aura', (fx, x, y, dir) => {
  const hot = dir >= 2;
  fx.burst(x + rnd(-24, 24), y - rnd(2, 26), { n: 1, ramp: hot ? EMBER_R : SPIRIT_R, cool: 0.3, speed: [10, 26], angle: UP, spread: 0.6, life: [1, 2], g: -8, drag: 0.5, wobble: 3, glow: 1, flicker: 4, sizes: [[1, 1], [1, 2]] });
  if (Math.random() < 0.3) fx.burst(x + rnd(-34, 34), y - rnd(96, 120), { n: 1, ramp: hot ? EMBER_R : Math.random() < 0.5 ? PETAL_R : LEAF_R, speed: [4, 12], angle: Math.PI / 2, spread: 2, life: [1.4, 2.4], g: 26, drag: 2, wobble: 4, spin: 1.5, shape: 'shard', sizes: [[2, 1], [1, 1]], lit: !hot });
});

// ---- The Heartwood Slam.
registerVfx('court.heartwood.charge.slam', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const k = Math.min(1, t / 84);
  const [bx, by] = pt(x, y, f, toward(HW.burlBack, t, 50));
  // The heart-knot drinks the light: embers spiral into the burl, leaves shake loose from his antlers.
  converge(fx, bx, by, 2 + Math.round(2 * k), 22 - 8 * k, 0.26, EMBER_R, { cool: 0.2 });
  if (t % 10 === 0) bloom(fx, bx, by, 4 + 5 * k, 0.15, EMBER_R);
  if (t % 12 === 0) leaves(fx, x + f * 4, y - 112, 2, 26);
  if (t >= 70) bloom(fx, bx, by, 7, 0.1, HOT);
  rumble(fx, 0.04 + 0.3 * k, 0.03, 70);
});
registerVfx('court.heartwood.slam', (fx, x, y) => {
  bloom(fx, x, y - 6, 16, 0.2, [0xffffff, GLINT, 0xffc04a, 0xff7a2a]);
  fx.star(x, y - 6, 10, 0xffffff, 0.12);
  fx.shock(x, y - 2, 100, 0xffc04a, 0.42, 300);
  fx.ring(x, y - 2, 4, 60, GLINT, 0.35, 2);
  fx.lines(x, y - 6, 14, 12, 90, GLINT, 0.22, -Math.PI / 2, Math.PI * 1.1);
  fx.burst(x, y - 4, { n: 22, ramp: EMBER_R, cool: 0.2, speed: [60, 180], angle: UP, spread: 1.6, life: [0.4, 0.9], g: 300, bounce: 0.4, glow: 1, flicker: 9, sizes: [[1, 1], [2, 1]] });
  debris(fx, x, y - 4, 18, WOOD_R, 1.4, UP, Math.PI * 1.2);
  leaves(fx, x, y - 40, 14, 40);
  dustRoll(fx, x, y, 1.3);
  fx.light(x, y - 8, 90, 0xffc04a, 0.3);
  fx.juice.kick(0, 4);
  pulses(fx, [[0, 0.95, 0.5, 120], [150, 0.7, 0.4, 110], [300, 0.45, 0.3, 120], [460, 0.28, 0.15, 160]]);
});
/** Roots burst from the earth around the impact, shedding leaves. */
registerVfx('court.heartwood.roots', (fx, x, y, dir) => {
  for (const side of [-1, 1]) fx.burst(x + side * 10, y - 2, { n: 8, ramp: WOOD_R, speed: [70, 160], angle: UP + side * 0.5 - dir * 0.1, spread: 0.5, life: [0.4, 0.8], g: 520, bounce: 0.3, streak: 0.03, sizes: [[1, 2], [2, 2]], lit: true });
  leaves(fx, x, y - 10, 10, 20);
});
registerVfx('court.heartwood.wave', (fx, x, y, dir) => {
  puff(fx, x, y - 4, dir * 24, -10, 2, 6.5, 0.5, SMOKE);
  fx.burst(x, y - 2, { n: 2, ramp: EMBER_R, cool: 0.4, speed: [30, 90], angle: UP - dir * 0.5, spread: 0.7, life: [0.25, 0.5], g: 420, bounce: 0.4, glow: 1, flicker: 8, sizes: [[1, 1]] });
  fx.burst(x, y - 3, { n: 1, ramp: LEAF_R, speed: [20, 60], angle: UP - dir * 0.6, spread: 0.8, life: [0.4, 0.8], g: 160, drag: 1.2, spin: 2, shape: 'shard', sizes: [[2, 1]], lit: true });
  rumble(fx, 0.12, 0.2, 40);
});
registerVfx('court.heartwood.waveEnd', (fx, x, y, dir) => {
  fx.burst(x, y - 3, { n: 8, ramp: EMBER_R, speed: [40, 120], angle: UP - dir * 0.3, spread: 1.2, life: [0.3, 0.6], g: 500, glow: 1, sizes: [[1, 1]] });
  leaves(fx, x, y - 6, 4, 6);
});

// ---- The Antler Sweep.
registerVfx('court.heartwood.charge.cleave', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const k = Math.min(1, t / 78);
  const [ax, ay] = pt(x, y, f, HW.antler);
  // Embers crawl along his antlers toward their tips; his eye flares.
  converge(fx, ax, ay, 2, 20, 0.22, EMBER_R, { cool: 0.2 });
  if (t % 12 === 0) bloom(fx, x + f * HW.eye[0], y + HW.eye[1], 3 + 2 * k, 0.12, EMBER_R);
  if (t >= 64) bloom(fx, ax, ay, 6, 0.1, HOT);
  rumble(fx, 0.03 + 0.2 * k, 0.05, 60);
});
/** The lash's trail (every 2 ticks of the arc; `dir` = facing × (1 + tick)): spirit-light arcs and thorns at the whips' tips. */
registerVfx('court.heartwood.sweep', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const a = Math.min(1, Math.max(0, (t - 8) / 12));
  const ang = LASH.from + (LASH.to - LASH.from) * a;
  const px = x + f * LASH.r * Math.cos(ang);
  const py = y + LASH.cy - LASH.r * Math.sin(ang);
  const tan = Math.atan2(Math.cos(ang), Math.sin(ang));
  fx.gash(px, py, f > 0 ? tan : Math.PI - tan, 18, 0x3a98a8, 0.12);
  fx.burst(px, py, { n: 2, ramp: SPIRIT_R, cool: 0.3, speed: [30, 90], angle: f > 0 ? tan : Math.PI - tan, spread: 1, life: [0.2, 0.45], drag: 3, glow: 1, flicker: 9, sizes: [[1, 1]] });
  fx.burst(px, py, { n: 4, ramp: EMBER_R, cool: 0.3, speed: [40, 120], angle: f > 0 ? 0.3 : Math.PI - 0.3, spread: 1.4, life: [0.2, 0.45], drag: 3, glow: 1, flicker: 9, sizes: [[1, 1]] });
  fx.burst(px, py, { n: 1, ramp: LEAF_R, speed: [20, 60], angle: UP, spread: 2, life: [0.6, 1.1], g: 60, drag: 1.4, spin: 2, shape: 'shard', sizes: [[2, 1]], lit: true });
});
registerVfx('court.heartwood.cleave', (fx, x, y, dir) => {
  bloom(fx, x + dir * 52, y - 40, 12, 0.18, HOT);
  fx.lines(x + dir * 50, y - 40, 8, 10, 60, GLINT, 0.18, dir > 0 ? 0 : Math.PI, 1.2);
  fx.light(x + dir * 50, y - 40, 70, 0xffc04a, 0.22);
  fx.juice.kick(dir * 3, 1);
  pulses(fx, [[0, 0.8, 0.4, 100], [110, 0.35, 0.2, 90]]);
});

// ---- Phase 2's mid-move turns: the burl or the antlers flare where the next blow comes from.
for (const [move, p] of [['slam', HW.burlBack], ['cleave', HW.antler]] as const) {
  registerVfx(`court.heartwood.turn.${move}`, (fx, x, y, dir) => {
    const [bx, by] = pt(x, y, dir < 0 ? -1 : 1, p);
    fx.star(bx, by, 8, 0xffffff, 0.12);
    bloom(fx, bx, by, 7, 0.14, HOT);
    bloom(fx, x + dir * HW.eye[0], y + HW.eye[1], 3, 0.14, EMBER_R);
    sparks(fx, bx, by, UP, 5, 0.8, EMBER_R);
    rumble(fx, 0.25, 0.3, 60);
  });
}

// ---- The Wild Hunt.
registerVfx('court.heartwood.charge.decree', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const k = Math.min(1, t / 96);
  const [bx, by] = pt(x, y, f, toward(HW.burlCall, t, 60));
  converge(fx, bx, by, 2 + Math.round(2 * k), 24 - 8 * k, 0.28, EMBER_R, { cool: 0.2 });
  if (t % 12 === 0) fx.ring(bx, by, 3, 26 + 30 * k, 0xffc04a, 0.25, 1);
  if (t >= 84) bloom(fx, bx, by, 8, 0.1, HOT);
  rumble(fx, 0.03 + 0.25 * k, 0.1, 70);
});
/** The call: rings of light rolling out from his opened heart, leaves torn from the canopy. */
registerVfx('court.heartwood.horn', (fx, x, y, dir) => {
  const hx = x + dir * HW.burlCall[0];
  const hy = y + HW.burlCall[1];
  for (let i = 0; i < 3; i++) fx.ring(hx, hy, 6 + i * 6, 70 + i * 40, i ? 0xff9e5e : GLINT, 0.4 + i * 0.12, 1);
  leaves(fx, x, y - 200, 18, 160);
  fx.light(hx, hy, 110, 0xffc04a, 0.35);
  pulses(fx, [[0, 0.5, 0.6, 160], [620, 0.5, 0.6, 160]]);
});
registerVfx('court.heartwood.decree', (fx, x, y, dir) => {
  const { f } = unpackTick(dir);
  const hx = x + f * HW.burlCall[0];
  fx.ring(hx, y + HW.burlCall[1], 4, 50, 0xff9e5e, 0.3, 1);
  fx.burst(hx, y + HW.burlCall[1], { n: 3, ramp: EMBER_R, speed: [20, 60], angle: UP, spread: 1.4, life: [0.4, 0.8], g: -30, glow: 1, flicker: 9, sizes: [[1, 1]] });
});
/** A wall glows where a spirit will burst out (`dir` = side × (remaining ticks + 1)): embers gathering, a growing heat. */
registerVfx('court.heartwood.howl', (fx, x, y, dir) => {
  const left = Math.abs(dir) - 1;
  const k = Math.max(0, Math.min(1, 1 - left / 60));
  const s = dir < 0 ? -1 : 1;
  const wx = x - s * 6;
  bloom(fx, wx, y - 9, 5 + 9 * k, 0.12, EMBER_R);
  converge(fx, wx, y - 9, 2 + Math.round(3 * k), 26 - 10 * k, 0.24, EMBER_R, { cool: 0.2 });
  fx.burst(wx, y - 2, { n: 2, ramp: EMBER_R, speed: [10, 40], angle: UP, spread: 0.8, life: [0.3, 0.7], g: -40, glow: 1, flicker: 9, sizes: [[1, 1]] });
  // Two eyes in the glow as it peaks.
  if (k > 0.6) for (const e of [-3, 3]) fx.burst(wx + s * 4 + e, y - 12, { n: 1, ramp: [0xffffff, GLINT], speed: [0, 0], life: [0.1, 0.1], glow: 1, sizes: [[1, 1]] });
  fx.light(wx, y - 8, 30 + 40 * k, 0xff7a2a, 0.2 + 0.25 * k);
});
registerVfx('court.heartwood.loose', (fx, x, y, dir) => {
  bloom(fx, x, y - 9, 14, 0.18, HOT);
  fx.ring(x, y - 9, 4, 40, 0xffc04a, 0.25, 2);
  fx.burst(x, y - 8, { n: 16, ramp: EMBER_R, speed: [60, 160], angle: dir > 0 ? 0 : Math.PI, spread: 1.4, life: [0.3, 0.6], drag: 2, glow: 1, flicker: 9, sizes: [[1, 1], [2, 1]] });
  rumble(fx, 0.3, 0.4, 90);
});
/** The spirit (every 2 ticks): a fiery wolf-shape racing the floor, 1 tile tall: a hot head, ears, a streaming ember tail. */
registerVfx('court.heartwood.spirit', (fx, x, y, dir) => {
  bloom(fx, x + dir * 4, y - 9, 7, 0.09, HOT);
  bloom(fx, x - dir * 4, y - 7, 6, 0.12, EMBER_R);
  fx.burst(x + dir * 6, y - 15, { n: 2, ramp: [0xffffff, GLINT, 0xffc04a], speed: [0, 8], life: [0.06, 0.1], glow: 1, sizes: [[1, 2]], jitter: 2 });
  fx.burst(x - dir * 8, y - 8, { n: 4, ramp: EMBER_R, cool: 0.3, speed: [30, 90], angle: dir > 0 ? Math.PI + 0.15 : -0.15, spread: 0.6, life: [0.2, 0.45], g: -60, drag: 2, glow: 1, flicker: 9, sizes: [[1, 1], [2, 1]] });
  fx.burst(x, y - 1, { n: 1, ramp: TEAL_R, speed: [10, 30], angle: UP, spread: 1, life: [0.2, 0.4], g: 200, sizes: [[1, 1]], lit: true });
  fx.light(x, y - 8, 46, 0xff7a2a, 0.3);
  rumble(fx, 0.05, 0.12, 30);
});
registerVfx('court.heartwood.spiritEnd', (fx, x, y, dir) => {
  bloom(fx, x, y - 9, 12, 0.2, HOT);
  fx.burst(x, y - 8, { n: 18, ramp: EMBER_R, speed: [30, 120], angle: dir > 0 ? Math.PI : 0, spread: 2.4, life: [0.4, 0.9], g: -20, drag: 1.5, glow: 1, flicker: 9, sizes: [[1, 1], [2, 1]] });
  fx.light(x, y - 8, 60, 0xffc04a, 0.3);
});

// ---- The Grove Burns: the creak (a floor marker, leaves and embers trickling from the canopy), then the bough.
registerVfx('court.heartwood.creak', (fx, x, y, dir) => {
  const k = Math.max(0, Math.min(1, 1 - dir / 78));
  bloom(fx, x, y - 1, 8 + 10 * k, 0.1, [0xffc04a, 0xff7a2a, 0xf0645e]);
  fx.burst(x + rnd(-14, 14), y - 1, { n: 2, ramp: EMBER_R, speed: [10, 30], angle: UP, spread: 0.5, life: [0.2, 0.4], g: -30, glow: 1, flicker: 9, sizes: [[1, 1]] });
  fx.light(x, y - 4, 26 + 20 * k, 0xff7a2a, 0.18 + 0.2 * k);
  if (k > 0.7) rumble(fx, 0.1, 0.2, 50);
});
registerVfx('court.heartwood.trickle', (fx, x, y) => {
  leaves(fx, x, y + 4, 3, 14);
  fx.burst(x, y + 4, { n: 2, ramp: EMBER_R, speed: [10, 40], angle: Math.PI / 2, spread: 0.6, life: [0.6, 1.0], g: 260, jitter: 10, glow: 1, flicker: 9, sizes: [[1, 1]] });
});
registerVfx('court.heartwood.bough', (fx, x, y, dir) => {
  const w = dir * 16;
  // The bough's fall: a streak of embers down the column, then the crash.
  for (let h = 24; h < 300; h += 24) fx.burst(x + rnd(-w * 0.4, w * 0.4), y - h, { n: 2, ramp: EMBER_R, speed: [40, 90], angle: Math.PI / 2, spread: 0.3, life: [0.15, 0.3], streak: 0.03, glow: 1, sizes: [[1, 2]] });
  bloom(fx, x, y - 8, 18, 0.22, [0xffffff, GLINT, 0xffc04a, 0xff7a2a]);
  fx.shock(x, y - 4, 70, 0xff7a2a, 0.35, 260);
  debris(fx, x, y - 6, 24, WOOD_R, 1.5, UP, Math.PI * 1.3);
  fx.burst(x, y - 8, { n: 26, ramp: EMBER_R, cool: 0.2, speed: [50, 170], angle: UP, spread: 2.2, life: [0.4, 1.0], g: 280, bounce: 0.4, glow: 1, flicker: 9, sizes: [[1, 1], [2, 1]] });
  leaves(fx, x, y - 30, 12, w);
  dustRoll(fx, x, y, 1.1);
  puff(fx, x, y - 12, 0, -14, 4, 9, 0.9, SMOKE);
  fx.light(x, y - 10, 90, 0xff7a2a, 0.4);
  fx.juice.kick(0, 3);
  pulses(fx, [[0, 0.8, 0.5, 120], [140, 0.45, 0.3, 120]]);
});

// ---- The roar, the armour, the crown, the end.
registerVfx('court.heartwood.phase', (fx, x, y) => {
  const cy = y - 70;
  bloom(fx, x, cy, 22, 0.45, [0xffffff, GLINT, 0xffc04a, 0xff7a2a]);
  fx.shock(x, cy, 130, 0xff7a2a, 0.6, 320);
  fx.ring(x, cy, 6, 100, 0xf0645e, 0.7, 2);
  fx.lines(x, cy, 20, 20, 130, GLINT, 0.4);
  // His antlers catch fire: embers pour off them; leaves blaze and scatter.
  fx.burst(x, y - 112, { n: 40, ramp: EMBER_R, cool: 0.2, speed: [30, 150], angle: UP, spread: 2.6, life: [0.6, 1.4], g: 60, glow: 1, flicker: 9, sizes: [[1, 1], [2, 1]] });
  leaves(fx, x, y - 120, 24, 60);
  dustRoll(fx, x, y, 1.6);
  fx.light(x, cy, 140, 0xff7a2a, 0.6);
  fx.juice.kick(0, 4);
  fx.juice.split(2, 0.4);
  pulses(fx, [[0, 0.9, 0.6, 140], [180, 0.7, 0.4, 130], [360, 0.5, 0.3, 140], [540, 0.3, 0.2, 160]]);
});
registerVfx('court.heartwood.block', (fx, x, y, dir) => {
  sparks(fx, x, y, dir > 0 ? 0 : Math.PI, 10, 1.2, RAMP.steel);
  fx.burst(x, y, { n: 6, ramp: WOOD_R, speed: [40, 100], angle: dir > 0 ? 0 : Math.PI, spread: 1.4, life: [0.3, 0.6], g: 400, sizes: [[1, 1], [2, 1]], lit: true });
  fx.ring(x, y, 2, 14, 0xffc04a, 0.12);
  rumble(fx, 0.15, 0.4, 40);
});
registerVfx('court.heartwood.crown', (fx, x, y) => {
  fx.star(x, y - 12, 9, 0xffffff, 0.12);
  fx.ring(x, y - 10, 3, 22, 0xffc04a, 0.2, 2);
  fx.burst(x, y - 14, { n: 12, ramp: LEAF_R, speed: [40, 120], angle: UP, spread: 2.2, life: [0.4, 0.9], g: 200, drag: 1, spin: 2, shape: 'shard', sizes: [[2, 1], [1, 1]], lit: true });
  sparks(fx, x, y - 12, UP, 6, 0.9, EMBER_R);
  rumble(fx, 0.3, 0.6, 70);
});
registerVfx('boss.heartwood-king.shatter', (fx, x, y) => {
  const cy = y - 64;
  bloom(fx, x, cy, 30, 0.6, [0xffffff, GLINT, 0xffc04a, 0xff7a2a]);
  fx.star(x, cy, 14, 0xffffff, 0.2);
  fx.shock(x, cy, 160, 0xffc04a, 0.7, 380);
  fx.ring(x, cy, 6, 120, 0xf0645e, 0.8, 2);
  fx.lines(x, cy, 28, 20, 150, 0xffffff, 0.45);
  debris(fx, x, cy, 34, WOOD_R, 2.0, UP, Math.PI * 2);
  fx.burst(x, cy, { n: 30, ramp: TEAL_R, speed: [20, 110], angle: UP, spread: 2.8, life: [0.8, 1.6], g: 120, drag: 0.8, sizes: [[1, 1], [2, 1]], lit: true });
  fx.burst(x, cy, { n: 40, ramp: EMBER_R, cool: 0.2, speed: [20, 130], angle: UP, spread: 2.8, life: [0.8, 1.8], g: 60, glow: 1, flicker: 9, sizes: [[1, 1], [2, 1]] });
  leaves(fx, x, cy - 50, 40, 80);
  dustRoll(fx, x, y, 2);
  fx.light(x, cy, 160, 0xffc04a, 0.9);
  fx.juice.kick(0, 5);
  fx.juice.desat(0.5, 1.2);
  pulses(fx, [[0, 1, 0.8, 220], [260, 0.8, 0.5, 200], [520, 0.6, 0.4, 200], [780, 0.4, 0.25, 220], [1050, 0.25, 0.15, 260]]);
});
