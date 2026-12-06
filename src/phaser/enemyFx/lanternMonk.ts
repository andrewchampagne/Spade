/**
 * The Lantern Monk's effects (P3-AN-T06). They follow the lantern. The tell catches its flame; through the windup's
 * second half embers are drawn in to it as the staff sweeps it up overhead, the glow swelling to the glint
 * (`lantern-monk.charge`); the throw flashes off it and flings sparks along the arc toward Nil, the staff's whip leaving
 * a smear of embers (`lantern-monk.whip`); the orb sheds embers in flight; through the punish window the spent lantern
 * smokes by its feet (`lantern-monk.spent`, `lantern-monk.smoke`). Hit, the robe sheds crystal sparks and the lantern
 * spills embers; it dies as the lantern flares and shatters into the six cyan motes (§13.6), glass and brass.
 * Its brain sends these at its feet with `dir` = facing × the stage's tick: the lantern's place per frame (px from the
 * feet, facing right) mirrors the art's poses (`clubs-lantern-monk.grid.ts`), its frame the def's clip rate.
 */
import { LANTERN_MONK, MONK } from '../../content/clubs/enemies/lanternMonk.ts';
import { TICK_HZ } from '../../sim/tuning.ts';
import { chips, motes, puff, RAMP, registerVfx, type Fx } from '../vfx.ts';
import { AMBER, CRYSTAL, CYAN, flash, GEODE, GLINT, rnd, SMOKE, UP, type ShotTrail } from './kit.ts';

type Pt = readonly [number, number];
const WINDUP: readonly Pt[] = [[11, -20], [12, -18], [12, -18], [6.5, -24], [1.5, -30], [1.5, -31], [2, -33], [3.5, -33]];
const THROW: readonly Pt[] = [[8.5, -34.5], [20, -23], [19, -16], [17.5, -11.5]];
const RECOVER: readonly Pt[] = [[14.5, -8], [17.5, -6.5], [17.5, -6.5], [16.5, -7.5], [15, -15], [12, -19]];
/** At the tell (the windup's first frame), from the cue 16 px over its feet. */
const TELL: Pt = [11, -4];
/** The flaring lantern of the death's first frame, from the death's point (the body's middle, 15 px up). */
const DEATH: Pt = [-0.5, -10];

const FLAME = [0xffffff, GLINT, AMBER[1], AMBER[2]] as const;
/** Embers drawn in: they heat up as they arrive. */
const DRAWN = [AMBER[3], AMBER[2], AMBER[1], GLINT] as const;
const BRASS = [0xffd98a, 0xc26a1e, 0x6a3a14] as const;
/** The def's clip rates (frames/s). */
const { windup, attack, recover } = LANTERN_MONK.view.anims;
const FPS = { windup: windup!.fps, attack: attack!.fps, recover: recover!.fps };

/** The lantern for `ticks` into a clip: (x, y) in px, `f` the facing. */
function lantern(x: number, y: number, f: number, path: readonly Pt[], ticks: number, fps: number): [number, number] {
  const p = path[Math.min(path.length - 1, Math.floor((ticks * fps) / TICK_HZ))]!;
  return [x + f * p[0], y + p[1]];
}

/** A thin wisp of smoke off (x, y): dim specks rising and swaying, drifting `back` (±1). */
function wisp(fx: Fx, x: number, y: number, back: number, n: number): void {
  fx.burst(x, y, { n, ramp: SMOKE, speed: [8, 18], angle: UP + back * 0.35, spread: 0.4, life: [0.7, 1.2], g: -6, drag: 1.2, sizes: [[1, 1], [2, 1]], wobble: 1, jitter: 1 });
}

/** Embers flying in to (x, y) from a ring of radius ≈ r, streaking, arriving hot as their life runs out. */
function drawIn(fx: Fx, x: number, y: number, n: number, r: number, life: number): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = r * rnd(0.6, 1);
    const l = life * rnd(0.8, 1);
    fx.burst(x + Math.cos(a) * rr, y + Math.sin(a) * rr, { n: 1, ramp: DRAWN, speed: [rr / l, rr / l], angle: a + Math.PI, spread: 0, life: [l, l], streak: 0.03, glow: 1, sizes: [[1, 1]] });
  }
}

/** The windup starts: the flame catches, a few embers lift off it. */
registerVfx('cue.enemy.lantern-monk.tell', (fx, x, y, dir) => {
  const lx = x + dir * TELL[0];
  const ly = y + TELL[1];
  flash(fx, lx, ly, 4, 0.1, FLAME);
  fx.burst(lx, ly - 2, { n: 4, ramp: AMBER, speed: [20, 50], angle: UP, spread: 0.9, life: [0.3, 0.5], g: -30, drag: 2, glow: 1, flicker: 6, sizes: [[1, 1]] });
  fx.light(lx, ly, 30, AMBER[1], 0.25);
});

/** The charge (every few ticks of the windup's second half): embers drawn in, more and closer as the glow swells. */
registerVfx('lantern-monk.charge', (fx, x, y, d) => {
  const f = Math.sign(d) || 1;
  const t = Math.abs(d);
  const k = Math.min(1, t / MONK.windup);
  const [lx, ly] = lantern(x, y, f, WINDUP, t, FPS.windup);
  drawIn(fx, lx, ly, 2 + Math.round(k * 3), 16 - k * 5, 0.26);
  fx.burst(lx, ly - 1, { n: 1, ramp: AMBER, speed: [15, 35], angle: UP, spread: 0.8, life: [0.25, 0.45], g: -40, drag: 2, glow: 1, flicker: 6, sizes: [[1, 1]] });
  fx.light(lx, ly, 18 + 26 * k, AMBER[1], 0.12);
});

/** The throw (at the release, `dir` toward Nil): a flash off the lantern, sparks flung up the arc, embers raining back. */
registerVfx('cue.enemy.lantern-monk.attack', (fx, x, y, dir) => {
  const arc = dir > 0 ? -0.55 : Math.PI + 0.55;
  flash(fx, x, y, 6, 0.1, FLAME);
  fx.burst(x, y, { n: 12, ramp: RAMP.heat, speed: [90, 200], angle: arc, spread: 0.9, life: [0.12, 0.26], drag: 5, streak: 0.024, glow: 1, sizes: [[1, 1]] });
  fx.burst(x, y, { n: 8, ramp: AMBER, cool: 0.2, speed: [20, 60], angle: UP, spread: 2.4, life: [0.5, 0.9], g: 70, drag: 1.5, glow: 1, flicker: 7, sizes: [[1, 1], [2, 1]] });
  fx.lines(x, y, 5, 5, 16, GLINT, 0.08, arc, 0.9);
  fx.light(x, y, 52, AMBER[1], 0.25);
});

/** The staff's whip (each throw frame after the release): a smear of embers along the lantern's swing, sparks flung on. */
registerVfx('lantern-monk.whip', (fx, x, y, d) => {
  const f = Math.sign(d) || 1;
  const t = Math.abs(d);
  const [lx, ly] = lantern(x, y, f, THROW, t, FPS.attack);
  const [px, py] = lantern(x, y, f, THROW, t - TICK_HZ / FPS.attack, FPS.attack);
  const ang = Math.atan2(ly - py, lx - px);
  for (let i = 0; i < 4; i++) {
    const u = i / 4;
    fx.burst(px + (lx - px) * u, py + (ly - py) * u, { n: 1, ramp: AMBER, cool: 0.3, speed: [8, 24], angle: ang, spread: 0.7, life: [0.14, 0.3], drag: 4, glow: 1, sizes: [[1, 1]] });
  }
  fx.burst(lx, ly, { n: 2, ramp: RAMP.heat, cool: 0.3, speed: [60, 120], angle: ang, spread: 0.5, life: [0.1, 0.22], drag: 5, streak: 0.02, glow: 1 });
});

/** The spent lantern down by its feet (the punish window opens): a wisp of smoke, its last embers dropping. */
registerVfx('lantern-monk.spent', (fx, x, y, dir) => {
  const [lx, ly] = lantern(x, y, dir, RECOVER, 0, FPS.recover);
  wisp(fx, lx, ly - 3, -dir, 6);
  fx.burst(lx, ly, { n: 4, ramp: AMBER, cool: 0.3, speed: [20, 60], angle: UP, spread: 1.6, life: [0.4, 0.8], g: 260, drag: 1, bounce: 0.3, glow: 1, flicker: 6, sizes: [[1, 1]] });
  fx.light(lx, ly, 14, AMBER[2], 0.25);
});

/** It smoulders on through the recovery: a thin wisp, now and then an ember. */
registerVfx('lantern-monk.smoke', (fx, x, y, d) => {
  const f = Math.sign(d) || 1;
  const [lx, ly] = lantern(x, y, f, RECOVER, Math.abs(d), FPS.recover);
  wisp(fx, lx, ly - 3, -f, 3);
  if (Math.random() < 0.5) fx.burst(lx, ly - 1, { n: 1, ramp: AMBER, cool: 0.4, speed: [6, 14], angle: UP, spread: 0.8, life: [0.4, 0.7], g: -16, glow: 1, flicker: 6, sizes: [[1, 1]] });
});

/** Hit (the cue 16 px over its feet): crystal sparks off the robe away from Nil, scraps of it, the lantern spilling embers. */
registerVfx('cue.enemy.lantern-monk.hurt', (fx, x, y0, dir) => {
  const y = y0 + 2;
  const away = dir > 0 ? Math.PI : 0;
  fx.burst(x, y, { n: 8, ramp: CRYSTAL, speed: [60, 150], angle: away, spread: 1.2, life: [0.12, 0.28], drag: 5, streak: 0.02, glow: 1 });
  fx.burst(x, y, { n: 3, ramp: GEODE, speed: [30, 80], angle: away, spread: 1.4, life: [0.5, 0.9], g: 70, drag: 3, sizes: [[2, 1], [1, 1]], wobble: 1, lit: true });
  fx.burst(x, y0 - 8, { n: 4, ramp: AMBER, cool: 0.2, speed: [30, 70], angle: UP, spread: 1.8, life: [0.3, 0.6], g: 240, drag: 1, bounce: 0.3, glow: 1, flicker: 6, sizes: [[1, 1]] });
});

/** Death (at its middle, `dir` = facing): the lantern flares and shatters, six cyan motes rise, glass and brass fall. */
registerVfx('enemy.lantern-monk.death', (fx, x, y, dir) => {
  const lx = x + dir * DEATH[0];
  const ly = y + DEATH[1];
  flash(fx, lx, ly, 9, 0.16, FLAME);
  fx.ring(lx, ly, 6, 30, CYAN, 0.32);
  fx.lines(lx, ly, 6, 4, 16, GLINT, 0.1);
  fx.burst(lx, ly, { n: 6, ramp: RAMP.cyan, speed: [10, 26], angle: UP, spread: Math.PI * 0.9, life: [1.1, 1.6], g: -14, drag: 1.5, shape: 'mote', glow: 1, flicker: 5, jitter: 4 });
  chips(fx, lx, ly, 6, RAMP.cyan, 0.8, UP, Math.PI * 1.3, false);
  chips(fx, lx, ly, 8, BRASS, 1);
  fx.burst(lx, ly, { n: 12, ramp: AMBER, speed: [60, 170], life: [0.25, 0.6], g: 200, drag: 2, streak: 0.02, glow: 1, bounce: 0.3 });
  for (const s of [-1, 1]) puff(fx, x + s * 5, y + 13, s * 14, -4, 2, 4, 0.6, SMOKE);
  motes(fx, x, y, 3, RAMP.bone, 30, 5);
  fx.light(lx, ly, 64, 0xc8fff6, 0.45);
  fx.juice.rumble(0.4, 0.5, 110);
});

/** The orb in flight: embers shed behind it, now and then a glint that hangs in its wake. */
export const TRAILS: Readonly<Record<string, ShotTrail>> = {
  'lantern-monk-orb': {
    every: 0.03,
    fn: (fx, x, y, vx, vy, k) => {
      fx.burst(x, y, { n: 1, ramp: AMBER, cool: 0.2, speed: [10, 30], angle: Math.atan2(-vy, -vx), spread: 0.8, life: [0.2, 0.4], g: 40, drag: 2, glow: 1, flicker: 8, sizes: [[1, 1]], jitter: 2 });
      if (k % 4 === 0) fx.burst(x, y, { n: 1, ramp: FLAME, speed: [2, 8], angle: UP, spread: 1.4, life: [0.4, 0.7], g: -12, drag: 1.5, glow: 1, flicker: 6, sizes: [[1, 1]] });
    },
  },
};
