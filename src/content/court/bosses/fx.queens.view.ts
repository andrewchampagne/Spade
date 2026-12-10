/**
 * The four Queens' effects (view only; Math.random is fine here; the user: "very slashy", "use similar bold particles
 * and lighting/shaders as the others"). One set per suit under `court.queen.<c|s|d|h>.*`, each in her own colours:
 * the windup glints (`charge.*`), the dash's streak line, the dash and its trail (afterimages in phase 2), every blade
 * stroke as a bold arc of slash marks with sparks and a light (`cut`, by kind), the shadow mark, the vanish and the
 * appear, the phase flourish; then each signature's own (lantern flares and the dark; ink crescents; rose marks and
 * thorn storms; the howl, the ember line and the landing). Each Queen's `boss.<id>.shatter`. No screen flash.
 */
import { motes, registerVfx, type Fx } from '../../../phaser/vfx.ts';
import { unpackTick } from './fxCodes.ts';
import { bloom, debris, dustRoll, pulses, rumble } from './fx.kit.view.ts';

interface Look {
  /** Her blade's glow, hot → cold. */
  blade: readonly number[];
  /** The signature's accent. */
  accent: readonly number[];
  /** Smoke and shadow (the vanish, the mark), light → dark. */
  shade: readonly number[];
  id: string;
}

const LOOKS: Readonly<Record<string, Look>> = {
  c: { id: 'queen-of-lanterns', blade: [0xffffff, 0xa8fff0, 0x5fe3d2, 0x1f8a7f, 0x0f3b3f], accent: [0xffd98a, 0xf0a33a, 0xc26a1e, 0x7a3e12], shade: [0x3f4f7a, 0x2f3a60, 0x1d2747, 0x0d0f22] },
  s: { id: 'queen-of-mourning', blade: [0xffffff, 0xdcdbe9, 0x9d6ad8, 0x6b3fa0, 0x312c45], accent: [0xf2f1f7, 0x9d6ad8, 0x4a4166, 0x1c1a2a], shade: [0x4a4166, 0x312c45, 0x1c1a2a, 0x0b0a12] },
  d: { id: 'queen-of-thorns', blade: [0xffffff, 0xffd2a8, 0xf2a0a8, 0xe8a07a, 0xa3303f], accent: [0xff8a8a, 0xc8504f, 0xa3303f, 0x571424], shade: [0x7a1f30, 0x3a0e18, 0x22090f, 0x120608] },
  h: { id: 'queen-of-wolves', blade: [0xffffff, 0xffc04a, 0xff7a2a, 0xb8406e, 0x6e3a48], accent: [0xfff6ee, 0xffe9d6, 0x3a98a8, 0x1f6377], shade: [0x45283f, 0x3a2550, 0x2a1a2e, 0x1d1430] },
};

const D2R = Math.PI / 180;

/**
 * A slash arc: slash marks along a circle (centre cx, cy; radius r) from a0 to a1 degrees (facing right, y down), mirrored
 * by `f`; white in the middle, the blade's colour at the ends; sparks fly off its last third.
 */
function arc(fx: Fx, cx: number, cy: number, r: number, a0: number, a1: number, f: number, L: Look, n = 8, len = 14, life = 0.13): void {
  const turn = a1 > a0 ? 90 : -90;
  for (let i = 0; i <= n; i++) {
    const a = (a0 + (a1 - a0) * (i / n)) * D2R;
    const px = cx + f * Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    const t = a + turn * D2R;
    fx.gash(px, py, Math.atan2(Math.sin(t), f * Math.cos(t)), len, i < 2 || i > n - 2 ? L.blade[2]! : 0xffffff, life);
    if (i > (n * 2) / 3) fx.burst(px, py, { n: 2, ramp: L.blade, speed: [50, 140], angle: Math.atan2(Math.sin(t), f * Math.cos(t)), spread: 0.8, life: [0.12, 0.3], drag: 4, streak: 0.02, glow: 1, additive: true, sizes: [[1, 1]] });
  }
}

/** Arcs by kind (the sim's `cut` dir): [centre dx, centre dy, radius, from°, to°] relative to her feet. */
const CUTS: Readonly<Record<number, readonly [number, number, number, number, number]>> = {
  1: [6, -30, 26, -110, 20],
  2: [8, -18, 24, -30, 85],
  3: [10, -26, 28, 75, -80],
  4: [8, -22, 34, 95, -110],
  7: [10, -14, 30, -20, 60],
  8: [10, -40, 30, 20, -70],
  9: [-2, -22, 36, -70, 70],
};

for (const [k, L] of Object.entries(LOOKS)) {
  const P = `court.queen.${k}`;

  // ---- The shared moves.
  registerVfx(`${P}.charge`, (fx, x, y, dir) => {
    const { f, t } = unpackTick(dir);
    // A glint running along her blades; motes drawn in to them.
    const hx = x + f * 12;
    const hy = y - 30 + Math.sin(t / 5) * 4;
    fx.burst(hx, hy, { n: 2, ramp: L.blade, cool: 0.2, speed: [6, 22], life: [0.15, 0.3], glow: 1, additive: true, jitter: 10, sizes: [[1, 1]] });
    if (t % 18 === 0) fx.star(hx, hy, 4, L.blade[0]!, 0.08);
  });
  registerVfx(`${P}.charge.sig`, (fx, x, y, dir) => {
    const { t } = unpackTick(dir);
    const k2 = Math.min(1, t / 90);
    fx.burst(x, y - 30, { n: 3, ramp: L.accent, speed: [10, 30], angle: -Math.PI / 2, spread: 2, life: [0.4, 0.8], g: -30, glow: 2, additive: true, jitter: 18 + 10 * k2, sizes: [[1, 1], [1, 2]] });
    if (t % 24 === 0) fx.ring(x, y - 28, 8, 26 + 14 * k2, L.accent[1]!, 0.3, 1);
    rumble(fx, 0.02 + 0.12 * k2, 0.04, 50);
  });
  registerVfx(`${P}.line`, (fx, x, y, dir) => {
    // The dash's streak line along the ground, from her to where she will stop: a run of hot dots and a chevron.
    const len = dir * 16;
    const n = Math.max(3, Math.round(Math.abs(len) / 6));
    for (let i = 1; i <= n; i++) fx.burst(x + (len * i) / n, y - 2, { n: 1, ramp: L.blade, cool: 0.3, speed: [0, 4], life: [0.07, 0.11], glow: 1, additive: true, sizes: [[2, 1]] });
    const ex = x + len;
    const f = len >= 0 ? 1 : -1;
    for (let j = 0; j < 4; j++) {
      fx.burst(ex - f * j, y - 4 - j, { n: 1, colors: [L.blade[1]!], speed: [0, 2], life: [0.08, 0.1], additive: true, sizes: [[1, 1]] });
      fx.burst(ex - f * j, y - 4 + j, { n: 1, colors: [L.blade[1]!], speed: [0, 2], life: [0.08, 0.1], additive: true, sizes: [[1, 1]] });
    }
  });
  registerVfx(`${P}.go`, (fx, x, y, dir) => {
    dustRoll(fx, x - dir * 6, y, 0.8, L.shade);
    fx.lines(x - dir * 8, y - 20, 6, 6, 30, L.blade[1]!, 0.12, dir > 0 ? Math.PI : 0, 0.5);
    fx.burst(x, y - 20, { n: 10, ramp: L.blade, speed: [60, 160], angle: dir > 0 ? Math.PI : 0, spread: 0.6, life: [0.1, 0.25], drag: 3, streak: 0.03, glow: 1, additive: true, sizes: [[1, 1]] });
  });
  registerVfx(`${P}.trail`, (fx, x, y, dir) => {
    const f = dir > 0 ? 1 : -1;
    const two = Math.abs(dir) >= 2;
    // Streaks of her shadow behind her; in phase 2, pale afterimage motes in her outline.
    fx.burst(x - f * 6, y - 22, { n: two ? 6 : 4, ramp: L.shade, speed: [10, 40], angle: f > 0 ? Math.PI : 0, spread: 0.4, life: [0.15, 0.3], drag: 2, jitter: 12, sizes: [[3, 1], [2, 1]] });
    fx.burst(x - f * 4, y - 26, { n: 2, ramp: L.blade, cool: 0.3, speed: [20, 50], angle: f > 0 ? Math.PI : 0, spread: 0.3, life: [0.1, 0.2], streak: 0.04, glow: 1, additive: true, jitter: 8, sizes: [[1, 1]] });
    if (two) for (let i = 0; i < 8; i++) fx.burst(x - f * 10, y - 4 - i * 6, { n: 1, colors: [L.blade[2]!], speed: [0, 6], life: [0.18, 0.24], additive: true, glow: 1, jitter: 3, sizes: [[2, 2]] });
  });
  registerVfx(`${P}.cut`, (fx, x, y, dir) => {
    const f = dir < 0 ? -1 : 1;
    const c = CUTS[Math.abs(Math.round(dir))] ?? CUTS[1]!;
    const big = Math.abs(dir) >= 9;
    arc(fx, x + f * c[0], y + c[1], c[2], c[3], c[4], f, L, big ? 10 : 8, big ? 18 : 14);
    const ex = x + f * (c[0] + c[2] * 0.8);
    bloom(fx, ex, y + c[1], big ? 14 : 9, 0.12, L.blade);
    fx.light(ex, y + c[1], big ? 70 : 46, L.blade[2]!, 0.16);
    fx.juice.kick(f * (big ? 3 : 2), 0);
    pulses(fx, [[0, big ? 0.5 : 0.3, 0.2, 70]]);
  });
  registerVfx(`${P}.turn`, (fx, x, y, dir) => {
    fx.star(x + dir * 10, y - 32, 7, 0xfff4c8, 0.12);
    fx.ring(x, y - 24, 4, 20, L.blade[1]!, 0.18, 1);
  });
  registerVfx(`${P}.mark`, (fx, x, y, dir) => {
    // Her mark: a pool of shadow on the ground (tracking), a bright ring and a rising glint when it locks.
    fx.burst(x, y - 1, { n: 3, ramp: L.shade, speed: [6, 18], angle: -Math.PI / 2, spread: 2.6, life: [0.2, 0.35], jitter: 9, sizes: [[3, 1], [2, 1]] });
    fx.burst(x, y - 1, { n: 2, ramp: L.blade, cool: 0.4, speed: [4, 14], angle: -Math.PI / 2, spread: 0.8, life: [0.2, 0.4], g: -20, glow: 1, additive: true, jitter: 8, sizes: [[1, 1]] });
    if (dir >= 2) {
      fx.ring(x, y - 2, 4, 22, L.blade[1]!, 0.3, 2);
      fx.star(x, y - 26, 6, 0xfff4c8, 0.12);
      fx.lines(x, y - 2, 8, 4, 18, L.blade[2]!, 0.2, -Math.PI / 2, 1.2);
      fx.light(x, y - 8, 40, L.blade[2]!, 0.3);
    }
  });
  registerVfx(`${P}.vanish`, (fx, x, y) => {
    fx.burst(x, y - 24, { n: 18, ramp: L.shade, speed: [20, 70], life: [0.3, 0.6], drag: 2, g: -40, jitter: 10, shape: 'puff', radius: [4, 1] });
    fx.burst(x, y - 24, { n: 10, ramp: L.blade, cool: 0.3, speed: [30, 90], life: [0.2, 0.4], drag: 2, glow: 1, additive: true, jitter: 8, sizes: [[1, 1]] });
    fx.ring(x, y - 24, 16, 4, L.blade[2]!, 0.2, 1);
  });
  registerVfx(`${P}.appear`, (fx, x, y, dir) => {
    fx.ring(x, y - 24, 26, 6, L.blade[1]!, 0.18, 2);
    fx.burst(x, y - 24, { n: 14, ramp: L.shade, speed: [30, 60], life: [0.2, 0.35], drag: 3, jitter: 16, shape: 'puff', radius: [3, 1] });
    fx.star(x + dir * 8, y - 30, 7, 0xfff4c8, 0.1);
    bloom(fx, x, y - 24, 12, 0.14, L.blade);
  });
  registerVfx(`${P}.hop`, (fx, x, y) => dustRoll(fx, x, y, 0.5, L.shade));
  registerVfx(`${P}.phase`, (fx, x, y) => {
    fx.shock(x, y - 26, 70, L.blade[1]!, 0.6, 240);
    fx.ring(x, y - 26, 8, 60, L.accent[1]!, 0.5, 2);
    for (const [a0, a1] of [[-150, -30], [30, 150]] as const) arc(fx, x, y - 26, 30, a0, a1, 1, L, 8, 16, 0.2);
    fx.burst(x, y - 26, { n: 24, ramp: L.accent, speed: [40, 120], life: [0.5, 1], drag: 1.5, glow: 2, additive: true, jitter: 6 });
    bloom(fx, x, y - 26, 26, 0.4, L.blade);
    fx.light(x, y - 26, 110, L.blade[2]!, 0.6);
    pulses(fx, [[0, 0.6, 0.4, 180]]);
  });

  registerVfx(`boss.${L.id}.shatter`, (fx, x, y) => {
    const cy = y - 26;
    fx.shock(x, cy, 90, L.blade[1]!, 0.8, 300);
    for (let i = 0; i < 4; i++) arc(fx, x, cy, 18 + i * 8, i * 90 - 60, i * 90 + 60, 1, L, 6, 14, 0.25);
    debris(fx, x, cy, 22, L.blade, 1.3, -Math.PI / 2, Math.PI * 2, false);
    debris(fx, x, cy, 14, L.accent, 1.1, -Math.PI / 2, Math.PI * 2, false);
    fx.burst(x, cy, { n: 30, ramp: L.shade, speed: [30, 90], life: [0.6, 1.2], drag: 1.2, g: -30, jitter: 10, shape: 'puff', radius: [4, 1] });
    bloom(fx, x, cy, 36, 0.5, L.blade);
    fx.light(x, cy, 150, L.blade[2]!, 1);
    fx.juice.kick(0, 3);
    pulses(fx, [[0, 0.7, 0.5, 220], [240, 0.4, 0.6, 260]]);
  });
}

// ---- Q♣ Lights Out: the lanterns gutter, the dark falls, amber flares kindle where she will strike.
const C = LOOKS['c']!;
registerVfx('court.queen.c.gutter', (fx, x, y, dir) => {
  const { f } = unpackTick(dir);
  for (const side of [1, -1]) fx.burst(x + f * side * 14, y - 22, { n: 2, ramp: C.accent, speed: [10, 30], angle: -Math.PI / 2, spread: 1.2, life: [0.15, 0.35], g: -30, glow: 1, additive: true, flicker: 12, sizes: [[1, 1], [1, 2]] });
});
registerVfx('court.queen.c.dark', (fx, x, y) => {
  fx.ring(x, y - 30, 120, 10, C.shade[3]!, 0.5, 3);
  fx.ring(x, y - 30, 80, 6, C.shade[1]!, 0.4, 2);
  for (const ex of [-3, 3]) fx.star(x + ex, y - 40, 4, C.blade[1]!, 0.3);
  fx.burst(x, y - 30, { n: 30, ramp: C.accent, speed: [30, 100], life: [0.2, 0.5], drag: 3, glow: 1, additive: true, jitter: 40, sizes: [[1, 1]] });
  pulses(fx, [[0, 0.4, 0.6, 300]]);
});
registerVfx('court.queen.c.flare', (fx, x, y, dir) => {
  const k = Math.min(1, dir / 8);
  fx.burst(x, y - 2, { n: 2 + Math.round(3 * k), ramp: C.accent, speed: [10, 30 + 40 * k], angle: -Math.PI / 2, spread: 0.7, life: [0.15, 0.3 + 0.2 * k], g: -50, glow: 2, additive: true, flicker: 10, jitter: 6 + 16 * k, sizes: [[1, 1], [1, 2]] });
  fx.ring(x, y - 1, 6 + 20 * k, 4 + 20 * k, C.accent[1]!, 0.07, 1);
  if (dir >= 7) fx.star(x, y - 20, 5, 0xfff4c8, 0.08);
});

// ---- Q♠ Crescent Requiem: ink gathering on the blade, the glint at the coming crescent's height, the crescents.
const S = LOOKS['s']!;
registerVfx('court.queen.s.ink', (fx, x, y, dir) => {
  const { f } = unpackTick(dir);
  fx.burst(x + f * 10, y - 44, { n: 3, ramp: S.shade, speed: [20, 50], life: [0.3, 0.5], drag: 2, jitter: 26, shape: 'puff', radius: [3, 1] });
  fx.burst(x + f * 10, y - 44, { n: 2, ramp: S.blade, cool: 0.3, speed: [4, 14], life: [0.2, 0.4], glow: 1, additive: true, jitter: 10, sizes: [[1, 1]] });
});
registerVfx('court.queen.s.aim', (fx, x, y, dir) => {
  fx.star(x, y, 6, 0xfff4c8, 0.14);
  fx.lines(x, y, 6, 4, Math.abs(dir) >= 2 ? 22 : 16, S.blade[2]!, 0.14, dir > 0 ? 0 : Math.PI, 0.5);
});
registerVfx('court.queen.s.crescent', (fx, x, y, dir) => {
  // A tall crescent of ink, its bright edge leading.
  arc(fx, x - dir * 8, y, 12, -80, 80, dir > 0 ? 1 : -1, S, 5, 8, 0.06);
  fx.burst(x - dir * 6, y, { n: 3, ramp: S.shade, speed: [10, 30], angle: dir > 0 ? Math.PI : 0, spread: 1, life: [0.2, 0.4], drag: 2, jitter: 9, shape: 'puff', radius: [3, 1] });
  fx.burst(x, y, { n: 1, ramp: S.blade, speed: [10, 30], angle: dir > 0 ? Math.PI : 0, spread: 0.5, life: [0.15, 0.25], glow: 1, additive: true, jitter: 10, sizes: [[1, 1]] });
});
registerVfx('court.queen.s.crescentEnd', (fx, x, y, dir) => {
  fx.burst(x, y, { n: 14, ramp: S.shade, speed: [30, 90], angle: dir > 0 ? Math.PI : 0, spread: 2, life: [0.25, 0.5], drag: 2, g: 60, jitter: 6, shape: 'puff', radius: [3, 1] });
  fx.burst(x, y, { n: 8, ramp: S.blade, speed: [40, 100], angle: dir > 0 ? Math.PI : 0, spread: 1.6, life: [0.15, 0.3], glow: 1, additive: true, sizes: [[1, 1]] });
});

// ---- Q♦ Thousand Thorns: rose marks blooming, her streak between them, the eruptions.
const Dl = LOOKS['d']!;
registerVfx('court.queen.d.zone', (fx, x, y, dir) => {
  const k = Math.max(0, Math.min(1, (10 - dir) / 9));
  const w = 26;
  for (let i = 0; i < 3 + Math.round(4 * k); i++) fx.burst(x + (Math.random() * 2 - 1) * w, y - 2, { n: 1, ramp: Dl.accent, speed: [10, 30 + 30 * k], angle: -Math.PI / 2, spread: 0.3, life: [0.25, 0.5], g: -20, glow: 1, additive: true, wobble: 4, sizes: [[1, 1], [2, 1]] });
  fx.burst(x - w, y - 1, { n: 1, colors: [Dl.blade[2]!], speed: [0, 2], life: [0.1, 0.12], additive: true, sizes: [[1, 3]] });
  fx.burst(x + w, y - 1, { n: 1, colors: [Dl.blade[2]!], speed: [0, 2], life: [0.1, 0.12], additive: true, sizes: [[1, 3]] });
  if (k > 0.6) fx.ring(x, y - 2, 6, w, Dl.accent[1]!, 0.1, 1);
});
registerVfx('court.queen.d.streak', (fx, x, y, dir) => {
  fx.zap(x, y - 24, x + dir * 16, y - 20, Dl.blade[1]!, 0.08);
  fx.burst(x + dir * 8, y - 22, { n: 12, ramp: Dl.accent, speed: [20, 60], life: [0.2, 0.4], drag: 2, glow: 1, additive: true, jitter: Math.min(60, Math.abs(dir) * 8), wobble: 5, sizes: [[1, 1], [2, 1]] });
});
registerVfx('court.queen.d.thorns', (fx, x, y, dir) => {
  // The column erupts: arcs up its height, petals and sparks bursting out, a rose light.
  for (let i = 0; i < 5; i++) arc(fx, x, y - 14 - i * 40, 18, i % 2 ? 160 : -20, i % 2 ? 20 : 160, dir, Dl, 6, 12, 0.14);
  fx.burst(x, y - 60, { n: 24, ramp: Dl.accent, speed: [40, 140], life: [0.3, 0.7], drag: 1.6, g: 40, glow: 1, additive: true, jitter: 40, wobble: 5, sizes: [[1, 1], [2, 1]] });
  bloom(fx, x, y - 30, 16, 0.2, Dl.blade);
  fx.light(x, y - 40, 90, Dl.blade[2]!, 0.3);
  fx.juice.kick(0, 2);
});
registerVfx('court.queen.d.thornCut', (fx, x, y, dir) => {
  const { f, t } = unpackTick(dir);
  const h = y - 20 - ((t * 37) % 240);
  fx.gash(x + (t % 2 ? 10 : -10), h, f * (t % 2 ? 0.6 : -0.6), 24, 0xffffff, 0.08);
  fx.burst(x, h, { n: 3, ramp: Dl.blade, speed: [40, 100], life: [0.1, 0.25], drag: 3, glow: 1, additive: true, jitter: 14, sizes: [[1, 1]] });
});

// ---- Q♥ Moonlit Pounce: the howl, the ember line, the pounce and the landing.
const H = LOOKS['h']!;
registerVfx('court.queen.h.howl', (fx, x, y, dir) => {
  for (let i = 0; i < 3; i++) fx.ring(x + dir * 6, y - 40, 6 + i * 4, 40 + i * 22, H.accent[i === 0 ? 0 : 2]!, 0.4 + i * 0.12, 1);
  motes(fx, x, y - 40, 16, H.accent, 40, 20);
  fx.burst(x, y - 40, { n: 12, ramp: H.blade, speed: [20, 60], angle: -Math.PI / 2, spread: 1.6, life: [0.4, 0.8], g: -30, glow: 2, additive: true, jitter: 8 });
  pulses(fx, [[0, 0.3, 0.5, 400]]);
});
registerVfx('court.queen.h.aim', (fx, x, y, dir) => {
  fx.burst(x, y, { n: 1, ramp: H.blade, cool: 0.2, speed: [0, 6], life: [0.12, 0.18], glow: 2, additive: true, flicker: 14, sizes: [[2, 2]] });
  if (dir >= 2) fx.ring(x, y, 4, 16, H.blade[1]!, 0.16, 1);
});
registerVfx('court.queen.h.go', (fx, x, y, dir) => {
  fx.burst(x, y - 16, { n: 14, ramp: H.blade, speed: [40, 120], angle: -Math.PI / 2 - dir * 0.6, spread: 1, life: [0.15, 0.3], drag: 3, streak: 0.03, glow: 1, additive: true });
  fx.star(x + dir * 8, y - 24, 6, 0xfff4c8, 0.1);
});
registerVfx('court.queen.h.land', (fx, x, y) => {
  fx.shock(x, y - 4, 40, H.blade[1]!, 0.35, 160);
  fx.ring(x, y - 2, 6, 34, H.blade[2]!, 0.3, 2);
  debris(fx, x, y - 2, 12, H.accent, 1, -Math.PI / 2, 1.6);
  dustRoll(fx, x, y, 1, H.shade);
  fx.burst(x, y - 4, { n: 16, ramp: H.blade, speed: [40, 120], angle: -Math.PI / 2, spread: 2.6, life: [0.2, 0.5], drag: 2, g: 80, glow: 1, additive: true });
  fx.light(x, y - 8, 60, H.blade[2]!, 0.25);
  pulses(fx, [[0, 0.5, 0.3, 120]]);
});
