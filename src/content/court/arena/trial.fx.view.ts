/**
 * The Trial Seals' effects (view only; Math.random is fine here): `court.trial.<suit>.pulse` (the halo rings out),
 * `.ward` (a blocked strike shimmers off the ward), `.won` (the trial is won: a shock of light, motes rising, light
 * rumble), and each Seal's `boss.<id>.shatter` (glowing shards and a burst of cards). Bold and short; no screen flash.
 */
import { confetti, registerVfx, type Fx } from '../../../phaser/vfx.ts';
import { TRIALS } from '../trialSpec.ts';
import { bloom, debris, pulses } from '../bosses/fx.kit.view.ts';

/** Per suit: the halo's ramp (hot → cold) and an accent (the crest's glyph). */
const RAMPS: Readonly<Record<string, { halo: readonly number[]; accent: readonly number[] }>> = {
  c: { halo: [0xffffff, 0xa8fff0, 0x5fe3d2, 0x1f8a7f, 0x0f3b3f], accent: [0xffd98a, 0xf0a33a, 0xc26a1e] },
  s: { halo: [0xffffff, 0xf4e3b5, 0xd9b870, 0xa8843f], accent: [0xdcdbe9, 0x9d6ad8, 0x6b3fa0] },
  d: { halo: [0xfff4dc, 0xffd2a8, 0xe3b440, 0x9c7224], accent: [0xffd2a8, 0xc8504f, 0x7a1f30] },
  h: { halo: [0xfff6ee, 0xffc04a, 0xff7a2a, 0xb8406e], accent: [0xffe9d6, 0xffb3a0, 0xf0645e] },
};

function ringOfSparks(fx: Fx, x: number, y: number, n: number, r: number, ramp: readonly number[], speed: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    fx.burst(x + Math.cos(a) * r, y + Math.sin(a) * r, { n: 1, ramp, speed: [speed * 0.7, speed], angle: a, spread: 0.2, life: [0.35, 0.6], drag: 2, glow: 2, additive: true, sizes: [[1, 1], [2, 1]] });
  }
}

for (const [k, { halo, accent }] of Object.entries(RAMPS)) {
  registerVfx(`court.trial.${k}.pulse`, (fx, x, y, dir) => {
    const big = dir >= 2;
    fx.ring(x, y, 12, big ? 52 : 40, halo[1]!, big ? 0.55 : 0.45, 2);
    fx.ring(x, y, 6, big ? 34 : 26, halo[2]!, 0.4, 1);
    ringOfSparks(fx, x, y, big ? 16 : 10, 20, halo, big ? 90 : 60);
    bloom(fx, x, y, big ? 22 : 14, 0.3, halo);
    fx.light(x, y, big ? 70 : 50, halo[1]!, 0.35);
  });
  registerVfx(`court.trial.${k}.ward`, (fx, x, y, dir) => {
    const hx = x + dir * 22;
    fx.ring(hx, y, 3, 16, halo[1]!, 0.22, 1);
    fx.burst(hx, y, { n: 8, ramp: halo, speed: [40, 110], angle: dir > 0 ? 0 : Math.PI, spread: 1.6, life: [0.18, 0.32], drag: 3, additive: true, glow: 1, sizes: [[1, 1]] });
    fx.star(hx, y, 6, halo[0]!, 0.07);
  });
  registerVfx(`court.trial.${k}.won`, (fx, x, y) => {
    fx.shock(x, y, 80, halo[1]!, 0.7, 260);
    fx.ring(x, y, 10, 120, halo[2]!, 0.9, 2);
    fx.lines(x, y, 16, 26, 70, halo[0]!, 0.35);
    ringOfSparks(fx, x, y, 24, 24, halo, 140);
    // Motes rising all round, like the trial's light going up.
    fx.burst(x, y + 20, { n: 40, ramp: halo, speed: [20, 70], angle: -Math.PI / 2, spread: 1.4, life: [0.9, 1.8], drag: 0.6, g: -40, glow: 2, additive: true, jitter: 60, wobble: 6, sizes: [[1, 1], [1, 2]] });
    fx.burst(x, y, { n: 14, ramp: accent, speed: [30, 90], life: [0.8, 1.4], drag: 1, glow: 1, additive: true, jitter: 10 });
    bloom(fx, x, y, 34, 0.5, halo);
    fx.light(x, y, 140, halo[1]!, 0.9);
    fx.juice.kick(0, -2);
    pulses(fx, [[0, 0.5, 0.3, 160], [180, 0.3, 0.5, 220]]);
  });
}

for (const t of TRIALS) {
  const { halo, accent } = RAMPS[t.suit.toLowerCase()]!;
  registerVfx(`boss.${t.boss}.shatter`, (fx, x, y) => {
    const cy = y - 34;
    fx.shock(x, cy, 96, halo[1]!, 0.8, 300);
    fx.ring(x, cy, 6, 70, halo[0]!, 0.5, 2);
    fx.lines(x, cy, 20, 20, 84, halo[1]!, 0.4);
    debris(fx, x, cy, 26, halo, 1.4, -Math.PI / 2, Math.PI * 2, false);
    debris(fx, x, cy, 12, accent, 1.1, -Math.PI / 2, Math.PI * 2, false);
    confetti(fx, x, cy, 18, 1.2);
    fx.burst(x, cy, { n: 30, ramp: halo, speed: [40, 160], life: [0.6, 1.2], drag: 1.2, glow: 2, additive: true, jitter: 8, sizes: [[1, 1], [2, 1]] });
    bloom(fx, x, cy, 40, 0.55, halo);
    fx.light(x, cy, 160, halo[1]!, 1);
    fx.juice.kick(0, 3);
    pulses(fx, [[0, 0.7, 0.5, 220], [240, 0.4, 0.6, 260]]);
  });
}
