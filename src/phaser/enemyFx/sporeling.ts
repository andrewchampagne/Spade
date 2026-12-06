/**
 * The Sporeling's effects (P3-AN-T08). It wanders shedding a glowing spore off its cap now and then
 * (`sporeling.drift`). The tell draws spores in to its gills; through the windup they keep coming, more and faster
 * as it squashes down and the gills blaze, dust squeezed out from under its feet at the bottom (`sporeling.charge`,
 * `dir` = facing × the progress 0–1). The hop kicks dust and sprays spores down behind it; in the air it trails
 * spores (`sporeling.trail`). It lands in a burst: a flat flash, spores fanned low along the floor both ways, a
 * pressure front of light racing out over the ground, a cloud of motes that hangs and drifts, dust
 * (`sporeling.land`; `sporeling.land.soft` when a hit spent the hop). Hit, it sheds spores away from Nil and chips of
 * violet cap; it dies as the cap bursts into a cloud of cyan spores, violet shards and amber gill-embers.
 * Places (px from the feet, facing right; `clubs-sporeling.grid.ts`): the gills 11 up, the cap's middle 15, its
 * crown 19.
 */
import { chips, motes, puff, RAMP, registerVfx, type BurstOpts, type Fx } from '../vfx.ts';
import { AMBER, converge, CRYSTAL, CYAN, GEODE, rnd, SMOKE, SPORE, TEAL, UP, type ShotTrail } from './kit.ts';

const GILL = 11;
const CAP = 15;
/** Spores that cool to teal and wink out (no dark tail: it reads as grit in the dark). */
const SPOREGLOW = [0xffffff, CYAN, TEAL] as const;
/** Gill embers: they cool to orange and wink out (no brown tail or halo: those read as grit, or as boxes). */
const EMBER = [AMBER[0], AMBER[1], AMBER[2]] as const;
/** A cold flat flash: white → cyan → teal. */
const BLOOM = [0xffffff, CYAN, TEAL, 0x1f8a7f] as const;

/** A hot disc that shrinks out (no star inside: a ring round a star reads as a crosshair). */
function bloom(fx: Fx, x: number, y: number, r: number, life = 0.12): void {
  fx.burst(x, y, { n: 1, ramp: BLOOM, speed: [0, 0], life: [life, life], shape: 'puff', radius: [r, 2], additive: true });
}

/**
 * Spores that hang and drift in the air: 1-px specks with a little lift and flicker, a third of them haloed (the
 * halos are squares: a cloud of them, or of plus-shaped motes, reads as a pile of little boxes).
 */
function cloud(fx: Fx, x: number, y: number, n: number, speed: number, life: number, jitter = 4): void {
  const o: Omit<BurstOpts, 'n'> = { ramp: SPORE, cool: 0.2, speed: [speed * 0.3, speed], life: [life * 0.7, life], g: -10, drag: 1.8, flicker: 6, wobble: 1.5, jitter, sizes: [[1, 1]] };
  const lit = Math.round(n / 3);
  fx.burst(x, y, { n: lit, glow: 1, ...o });
  fx.burst(x, y, { n: n - lit, ...o });
}

/** Dust skimming out along the floor both ways (specks, not puffs: lit puffs read as grey balls). */
function skim(fx: Fx, x: number, y: number, n: number, power: number): void {
  for (const s of [-1, 1]) fx.burst(x + s * 3, y - 1, { n, ramp: SMOKE, speed: [30 * power, 80 * power], angle: s > 0 ? -0.25 : Math.PI + 0.25, spread: 0.35, life: [0.25, 0.5], g: 200, drag: 2.5, sizes: [[1, 1], [2, 1]], jitter: 2 });
}

/** Wandering: now and then a glowing spore lifts off its cap and drifts up behind it. */
registerVfx('sporeling.drift', (fx, x, y, dir) => {
  fx.burst(x + rnd(-5, 5), y - CAP - 2, { n: 1, ramp: SPORE, cool: 0.3, speed: [3, 8], angle: UP - dir * 0.4, spread: 0.8, life: [0.9, 1.5], g: -6, drag: 1, wobble: 1.5, glow: 1, flicker: 6, sizes: [[1, 1]] });
});

/** The tell (the cue 16 px over its feet): spores drawn in to the gills, the gills' light catching. */
registerVfx('cue.enemy.sporeling.tell', (fx, x, y0) => {
  const y = y0 + 16 - GILL;
  converge(fx, x, y, 6, 15, 0.35, SPOREGLOW, { shape: 'bit', sizes: [[1, 1]] });
  fx.light(x, y, 26, AMBER[1], 0.18);
});

/** The charge (every few ticks of the windup): more spores drawn in, faster and closer; the squash squeezes out dust. */
registerVfx('sporeling.charge', (fx, x, y, d) => {
  const k = Math.min(1, Math.abs(d));
  const gy = y - GILL + 2 * k;
  converge(fx, x, gy, 2 + Math.round(3 * k), 14 - 4 * k, 0.3 - 0.08 * k, SPOREGLOW, { shape: 'bit', sizes: [[1, 1]] });
  if (k > 0.55) fx.burst(x + rnd(-6, 6), y - CAP + 3 * k, { n: 1, ramp: [0xffffff, CYAN], speed: [0, 0], life: [0.12, 0.2], glow: 1, sizes: [[1, 1]] });
  if (k > 0.8) for (const s of [-1, 1]) fx.burst(x + s * 6, y - 1, { n: 1, ramp: SMOKE, speed: [10, 22], angle: s > 0 ? -0.3 : Math.PI + 0.3, spread: 0.4, life: [0.25, 0.4], g: 80, drag: 2, sizes: [[1, 1]] });
  fx.light(x, gy, 20 + 18 * k, k > 0.7 ? CYAN : AMBER[1], 0.1 + 0.08 * k);
});

/** The hop (the cue 6 px over its feet, `dir` toward Nil): dust kicked back off its feet, spores sprayed down behind. */
registerVfx('cue.enemy.sporeling.attack', (fx, x, y0, dir) => {
  const y = y0 + 6;
  fx.burst(x - dir * 3, y - 1, { n: 5, ramp: SMOKE, speed: [30, 70], angle: dir > 0 ? Math.PI + 0.3 : -0.3, spread: 0.4, life: [0.25, 0.45], g: 200, drag: 2.5, sizes: [[1, 1], [2, 1]], jitter: 2 });
  puff(fx, x - dir * 4, y - 2, -dir * 20, -4, 1, 3, 0.35, SMOKE);
  fx.burst(x - dir * 2, y - 4, { n: 8, ramp: SPOREGLOW, speed: [50, 120], angle: dir > 0 ? Math.PI * 0.8 : Math.PI * 0.2, spread: 0.9, life: [0.2, 0.4], drag: 4, streak: 0.02, glow: 1, sizes: [[1, 1]] });
  cloud(fx, x - dir * 2, y - 6, 4, 20, 0.9);
  fx.light(x, y - GILL, 30, CYAN, 0.2);
});

/** In the air: spores shed from under the cap, drifting down behind it; now and then a glint off a spot. */
registerVfx('sporeling.trail', (fx, x, y, dir) => {
  // Scattered, not a string of beads: random speeds and directions, short lives, every other one haloed.
  fx.burst(x - dir * 2 + rnd(-5, 5), y - GILL + rnd(-1, 2), { n: 1, ramp: SPORE, cool: 0.3, speed: [6, 22], angle: UP, spread: Math.PI * 2, life: [0.3, 0.65], g: 24, drag: 2, flicker: 6, wobble: 1, sizes: [[1, 1]], ...(Math.random() < 0.5 ? { glow: 1 } : {}) });
  if (Math.random() < 0.3) fx.burst(x + rnd(-5, 5), y - CAP - 2, { n: 1, ramp: [0xffffff, CYAN], speed: [0, 0], life: [0.1, 0.16], glow: 1, sizes: [[1, 1]] });
});

/** It lands (at its feet): a flat flash, spores fanned low both ways, a front of light along the floor, a hanging cloud, dust. */
registerVfx('sporeling.land', (fx, x, y) => {
  bloom(fx, x, y - 4, 9, 0.12);
  for (const s of [-1, 1]) {
    const a = s > 0 ? -0.18 : Math.PI + 0.18;
    fx.burst(x + s * 3, y - 3, { n: 10, ramp: SPOREGLOW, speed: [90, 200], angle: a, spread: 0.45, life: [0.15, 0.34], drag: 4, streak: 0.024, glow: 1, sizes: [[1, 1]] });
    fx.lines(x + s * 4, y - 2, 3, 3, 24, CYAN, 0.12, s > 0 ? 0 : Math.PI, 0.25);
    puff(fx, x + s * 6, y - 1, s * 26, -3, 1, 3, 0.4, SMOKE);
  }
  skim(fx, x, y, 6, 1);
  fx.burst(x, y - 6, { n: 6, ramp: CRYSTAL, speed: [40, 110], angle: UP, spread: 1.6, life: [0.3, 0.6], g: 220, drag: 2, glow: 1, flicker: 8, sizes: [[1, 1]] });
  cloud(fx, x, y - 8, 12, 34, 1.8, 7);
  fx.light(x, y - 6, 48, CYAN, 0.35);
  fx.juice.rumble(0.2, 0.4, 70);
});

/** A spent hop lands harmlessly: a little dust, a few spores. */
registerVfx('sporeling.land.soft', (fx, x, y) => {
  skim(fx, x, y, 3, 0.6);
  cloud(fx, x, y - 6, 3, 16, 1);
});

/** Hit (the cue 16 px over its feet; the body ≈ 12 up): spores knocked loose away from Nil, chips of violet cap. */
registerVfx('cue.enemy.sporeling.hurt', (fx, x, y0, dir) => {
  const y = y0 + 4;
  const away = dir > 0 ? Math.PI : 0;
  fx.burst(x, y, { n: 9, ramp: SPOREGLOW, speed: [60, 150], angle: away, spread: 1.2, life: [0.12, 0.28], drag: 5, streak: 0.02, glow: 1, sizes: [[1, 1]] });
  chips(fx, x, y - 3, 4, GEODE, 0.8, away + (dir > 0 ? 0.5 : -0.5), 1.4, false);
  cloud(fx, x, y - 2, 4, 26, 1.1);
});

/** Death (its middle, 8 px over its feet): the cap bursts — a flash, a cloud of cyan spores, violet shards, gill embers. */
registerVfx('enemy.sporeling.death', (fx, x, y) => {
  const cy = y - 4;
  bloom(fx, x, cy, 11, 0.16);
  fx.burst(x, cy, { n: 16, ramp: SPOREGLOW, speed: [80, 200], life: [0.15, 0.35], drag: 5, streak: 0.022, glow: 1, sizes: [[1, 1]] });
  cloud(fx, x, cy, 22, 60, 2.2, 6);
  chips(fx, x, cy, 5, GEODE, 0.85, UP, Math.PI * 1.4, false);
  fx.burst(x, y + 1, { n: 7, ramp: EMBER, cool: 0.3, speed: [30, 90], angle: UP, spread: 2.2, life: [0.4, 0.8], g: 240, drag: 1.4, bounce: 0.3, flicker: 8, sizes: [[1, 1]] });
  skim(fx, x, y + 8, 4, 0.8);
  motes(fx, x, cy, 3, RAMP.bone, 30, 5);
  fx.light(x, cy, 64, CYAN, 0.45);
  fx.juice.rumble(0.25, 0.4, 90);
});

export const TRAILS: Readonly<Record<string, ShotTrail>> = {};
