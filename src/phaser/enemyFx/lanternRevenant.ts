/**
 * The Lantern Revenant's attack effects (P3-AN-T06; the hooks: `kit.ts`). The lantern is the star: its embers shed
 * through every windup and gather on the hook or the glass as the glint comes; each combo sweep leaves a crescent of
 * fire and embers along the lantern's path; the slam bursts it against the floor (a flash, a shock, fire licking out
 * along the boards, glass glints, stone, dust); the thrown lantern trails flame and smashes into a splash of fire.
 * Spent, its fallen lantern smokes and rekindles. Lights Out: the flame sputters, sparks spit and its light streams
 * into the ember eye; in the dark only additive light shows (no `light` stamps): cyan ghost-fire off the hem, the eye's
 * flare on each tell, an amber streak behind the eye through the leap, ghost-fire splashing on the landing; the lights
 * return with the lantern blazing up. Hit, rags and ghost-fire tear away from Nil; it dies in a breaking lantern, a
 * column of ghost-fire and its ember rising.
 *
 * Positions ride the sheet: `LAMP` holds the lantern's centre per clip frame (px from the feet, facing right; printed
 * from `lampOf` in `clubs-lantern-revenant.grid.ts`). The brain's presentational events carry the stage tick in `dir`
 * as `facing × (1 + tick)`.
 */
import { chips, motes, puff, RAMP, registerVfx } from '../vfx.ts';
import type { Fx } from '../vfx.ts';
import { AMBER, converge, CYAN, flash, GLINT, rnd, SMOKE, STONE, TEAL, UP, type ShotTrail } from './kit.ts';

/** Flame: white-hot through the ambers. Embers cool from gold to the dark brown. */
const FLAME = [0xffffff, GLINT, 0xffd98a, 0xf0a33a, 0xc26a1e] as const;
const EMBER = [0xffd98a, 0xf0a33a, 0xc26a1e, 0x7a3e12] as const;
/** Ghost-fire: the hem's cyan. */
const GHOST = [0xffffff, CYAN, TEAL, 0x1f8a7f] as const;
/** Rags (lit scraps) and the mask (pale stone). */
const CLOTH = [0x1d2747, 0x141a35, 0x0d0f22] as const;
const MASK = [0x56679a, 0x3f4f7a, 0x2f3a60] as const;
const AMBER_LIGHT = 0xf0a33a;

type Pt = readonly [number, number];
/** The lantern's centre per frame (px from the feet, facing right) and the clip's fps (the def's `view.anims`). */
const LAMP: Readonly<Record<string, { fps: number; at: readonly (Pt | null)[] }>> = {
  windup: { fps: 14, at: [[19, -58], [27, -55], [27, -55], [11, -65], [-19, -67], [-28, -63], [-35, -57], [-37, -56]] },
  attack: { fps: 24, at: [[34, -66], [54, -38], [61, -11], [52, -5], [37, -55], [-21, -68], [39, -55], [55, -15], [53, -5], [46, -5], [43, -5]] },
  slamWindup: { fps: 14, at: [[19, -58], [28, -54], [30, -53], [23, -57], [3, -66], [-15, -72], [-21, -74], [-24, -71], [-26, -69], [-26, -69]] },
  throwWindup: { fps: 14, at: [[19, -58], [16, -58], [14, -58], [14, -44], [12, -35], [-6, -23], [-16, -16], [-17, -16], [-17, -16]] },
  gutter: { fps: 14, at: [[19, -58], [17, -58], [13, -56], [13, -55], [12, -55], [11, -55], [10, -54], [9, -54], [12, -54], [14, -53], [15, -53], [15, -53]] },
};
/** The fallen lantern while spent; the eye (where the view's glow sits); the release of the throw. */
const SPENT: Pt = [43, -5];
const EYE: Pt = [6, -47];
const GUTTER_FLAME = [1, 1.15, 1.35, 0.7, 1.2, 0.45, 0.95, 0.25, 0.55, 0.1, 0, 0];
/** The combo's sweeps turn about the grip (px from the feet): the trail interpolates round it, not along chords. */
const PIVOT: readonly Pt[] = [[16, -33], [18, -29]];

const unpack = (dir: number): { f: 1 | -1; t: number } => ({ f: dir < 0 ? -1 : 1, t: Math.abs(dir) - 1 });

/** The lantern in a clip at a stage tick (frame-exact, or eased between frames with `smooth`). */
function lampAt(clip: string, t: number, smooth = false): Pt {
  const c = LAMP[clip]!;
  const u = (t * c.fps) / 120;
  const i = Math.min(c.at.length - 1, Math.floor(u));
  const a = c.at[i] ?? c.at[0]!;
  if (!smooth || i >= c.at.length - 1) return a!;
  const b = c.at[i + 1] ?? a;
  const k = u - i;
  return [a![0] + (b![0] - a![0]) * k, a![1] + (b![1] - a![1]) * k];
}

/** A tongue of flame: a hot additive blob that shrinks out (fire trails, licks along the floor). */
function lick(fx: Fx, x: number, y: number, vx: number, vy: number, r: number, life: number): void {
  fx.burst(x, y, { n: 1, ramp: FLAME, cool: 0.15, speed: [0, 0], vx, vy, life: [life, life * 1.2], shape: 'puff', radius: [r, 0.5], drag: 3, additive: true });
}

/** Embers shed off the lantern: specks that rise, flicker and cool. */
function shed(fx: Fx, x: number, y: number, n: number, rise = 30, o: { g?: number; vx?: number } = {}): void {
  fx.burst(x, y, { n, ramp: EMBER, cool: 0.2, speed: [8, 30], angle: UP, spread: 1.4, life: [0.35, 0.7], g: o.g ?? -rise, drag: 1.6, vx: o.vx ?? 0, sizes: [[1, 1]], flicker: 9, jitter: 2 });
}

// ---- Windups (`lantern-revenant.charge.<move>`, every 6 ticks from the brain; x, y the feet).

function charge(fx: Fx, x: number, y: number, dir: number, clip: string, ticks: number, glintFrom: number): void {
  const { f, t } = unpack(dir);
  const [lx, ly] = lampAt(clip, t, true);
  const px = x + f * lx;
  const py = y + ly;
  const k = Math.min(1, t / ticks);
  if (t <= 1) {
    // The tell's first beat: the flame gutters up in a puff of sparks.
    fx.burst(px, py, { n: 6, ramp: FLAME, cool: 0.3, speed: [30, 80], angle: UP, spread: 1.6, life: [0.15, 0.3], drag: 4, streak: 0.02, glow: 1 });
    lick(fx, px, py - 2, 0, -20, 3, 0.16);
  }
  shed(fx, px, py, 1 + Math.round(2 * k), 24 + 30 * k);
  if (k > 0.35) lick(fx, px + rnd(-1, 1), py - 1, 0, -14 - 20 * k, 1.5 + 1.5 * k, 0.12);
  if (t >= glintFrom) {
    converge(fx, px, py, 2, 14 - 4 * k, 0.2, FLAME, { cool: 0.2 });
    fx.star(px, py, 2 + Math.round(2 * k), GLINT, 0.08);
  }
}

registerVfx('lantern-revenant.charge.combo', (fx, x, y, dir) => charge(fx, x, y, dir, 'windup', 66, 42));
registerVfx('lantern-revenant.charge.slam', (fx, x, y, dir) => {
  charge(fx, x, y, dir, 'slamWindup', 84, 52);
  // Raised high, the lantern blazes: a heat ring pulses round it.
  const { f, t } = unpack(dir);
  if (t >= 60 && t % 12 === 0) {
    const [lx, ly] = lampAt('slamWindup', t);
    fx.ring(x + f * lx, y + ly, 3, 13, AMBER[1], 0.2);
  }
});
registerVfx('lantern-revenant.charge.throw', (fx, x, y, dir) => {
  const { f, t } = unpack(dir);
  charge(fx, x, y, dir, 'throwWindup', 72, 52);
  // Swung back low, it drips embers that fall away.
  if (t >= 30) {
    const [lx, ly] = lampAt('throwWindup', t, true);
    shed(fx, x + f * lx, y + ly + 2, 2, 0, { g: 140, vx: -f * 20 });
  }
});
/** The gutter: the flame sputters (sparks spit on each drop), smoke curls off, its light streams into the eye, and the
 * ghost-fire climbs the hem as the dark gathers. */
registerVfx('lantern-revenant.charge.lightsOut', (fx, x, y, dir) => {
  const { f, t } = unpack(dir);
  const i = Math.min(GUTTER_FLAME.length - 1, Math.floor((t * 14) / 120));
  const [lx, ly] = lampAt('gutter', t);
  const px = x + f * lx;
  const py = y + ly;
  const flame = GUTTER_FLAME[i]!;
  const prev = GUTTER_FLAME[Math.max(0, i - 1)]!;
  if (flame < prev - 0.2) {
    fx.burst(px, py, { n: 5, ramp: FLAME, cool: 0.3, speed: [40, 110], angle: UP, spread: 2.2, life: [0.12, 0.28], drag: 4, streak: 0.02, glow: 1 });
    puff(fx, px, py - 5, rnd(-4, 4), -22, 2, 5, 0.8, SMOKE);
  } else if (flame > 0.3) lick(fx, px, py - 1, 0, -18, 2 * flame, 0.12);
  if (flame > 0.05 && t >= 18) {
    // Its light streams into the eye.
    const ex = x + f * EYE[0];
    const ey = y + EYE[1];
    for (let n = 0; n < 2; n++) {
      const sx = px + rnd(-2, 2);
      const sy = py + rnd(-2, 2);
      const l = rnd(0.18, 0.26);
      fx.burst(sx, sy, { n: 1, ramp: FLAME, cool: 0.3, speed: [Math.hypot(ex - sx, ey - sy) / l, Math.hypot(ex - sx, ey - sy) / l], angle: Math.atan2(ey - sy, ex - sx), spread: 0, life: [l, l], sizes: [[1, 1]], flicker: 10 });
    }
  }
  if (t >= 40) hem(fx, x, y, t >= 70 ? 2 : 1);
  if (t >= 84) fx.star(x + f * EYE[0], y + EYE[1], 3, GLINT, 0.08);
});

// ---- The combo: a crescent of fire along the lantern's path (every 2 ticks of each 12-tick hit).

function onArc(t: number): Pt {
  const c = LAMP['attack']!;
  const u = (t * c.fps) / 120;
  const i = Math.min(c.at.length - 2, Math.floor(u));
  const k = Math.min(1, u - i);
  const pv = PIVOT[t >= 30 ? 1 : 0]!;
  const a = c.at[i]!;
  const b = c.at[i + 1]!;
  const aa = Math.atan2(a[1] - pv[1], a[0] - pv[0]);
  let ab = Math.atan2(b[1] - pv[1], b[0] - pv[0]);
  // The sweeps turn clockwise (screen): never the long way round.
  while (ab < aa) ab += Math.PI * 2;
  if (ab - aa > Math.PI * 1.5) ab -= Math.PI * 2;
  const ra = Math.hypot(a[0] - pv[0], a[1] - pv[1]);
  const rb = Math.hypot(b[0] - pv[0], b[1] - pv[1]);
  const ang = aa + (ab - aa) * k;
  const r = ra + (rb - ra) * k;
  return [pv[0] + Math.cos(ang) * r, pv[1] + Math.sin(ang) * r];
}

registerVfx('lantern-revenant.sweep', (fx, x, y, dir) => {
  const { f, t } = unpack(dir);
  const first = t === 0 || t === 30;
  const h = t >= 30 ? 30 : 0;
  // The arc from the windup's end (the lantern drawn back) for the first sweep's first beat.
  for (let s = 0; s < 2; s++) {
    const tt = t + s;
    const [ax, ay] = tt - h < 1 && h === 0 ? lampAt('windup', 66) : onArc(Math.max(h, tt - 1));
    const [bx, by] = onArc(tt);
    const steps = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 4));
    for (let j = 0; j < steps; j++) {
      const u = (j + 0.5) / steps;
      const px = x + f * (ax + (bx - ax) * u);
      const py = y + ay + (by - ay) * u;
      const vx = f * (bx - ax) * 6;
      const vy = (by - ay) * 6;
      lick(fx, px, py, vx * 0.15, vy * 0.15, first ? 3.2 : 2.6, 0.14);
      if (j % 2 === 0) fx.burst(px, py, { n: 1, ramp: FLAME, cool: 0.3, speed: [20, 60], angle: Math.atan2(vy, vx), spread: 0.6, life: [0.12, 0.24], drag: 4, streak: 0.03, sizes: [[1, 1]] });
    }
  }
  const [cx, cy] = onArc(t);
  shed(fx, x + f * cx, y + cy, 2, 10, { g: 120 });
  if (first) {
    const [hx, hy] = onArc(t + 4);
    flash(fx, x + f * hx, y + hy, 6, 0.1, FLAME);
    fx.lines(x + f * hx, y + hy, 5, 4, 18, AMBER[1], 0.1, f > 0 ? 0.6 : Math.PI - 0.6, 1.2);
    fx.light(x + f * hx, y + hy, 44, AMBER_LIGHT, 0.2);
    fx.juice.kick(f, 0);
  }
});

// ---- The slam: the lantern burst against the floor (x, y the impact on the floor; `dir` its facing).

registerVfx('lantern-revenant.slam', (fx, x, y, f) => {
  flash(fx, x, y - 4, 13, 0.15, FLAME);
  fx.shock(x, y - 2, 44, AMBER_LIGHT, 0.38, 300);
  fx.ring(x, y - 3, 4, 22, GLINT, 0.2);
  fx.lines(x, y - 3, 9, 6, 32, AMBER[1], 0.13, UP, Math.PI * 0.9);
  // The fire splashes up and licks out along the floor, the lead tongue running ahead.
  fx.burst(x, y - 3, { n: 22, ramp: FLAME, cool: 0.2, speed: [90, 260], angle: UP, spread: 1.7, life: [0.18, 0.45], g: 420, drag: 2, streak: 0.022, glow: 1, bounce: 0.35 });
  for (const side of [-1, 1]) {
    const lead = side === f ? 1.4 : 0.8;
    for (let i = 0; i < 4; i++) lick(fx, x + side * (2 + i * 3), y - 2 - (i % 2), side * (70 + 25 * i) * lead, -10 - 6 * i, 3.4 - i * 0.5, 0.2 + i * 0.04);
  }
  fx.burst(x, y - 2, { n: 14, ramp: EMBER, cool: 0.2, speed: [30, 120], angle: UP, spread: 2.4, life: [0.7, 1.3], g: 320, drag: 1, bounce: 0.45, sizes: [[1, 1], [2, 1]], flicker: 9 });
  chips(fx, x, y - 3, 6, [GLINT, AMBER[1], AMBER[2]], 1.2, UP, Math.PI, false);
  chips(fx, x, y - 2, 8, STONE, 1.2);
  for (const side of [-1, 1]) {
    puff(fx, x + side * 5, y - 3, side * 48, -8, 4, 11, 0.8, SMOKE);
    puff(fx, x + side * 12, y - 2, side * 26, -4, 3, 8, 0.7, SMOKE);
  }
  puff(fx, x, y - 8, 0, -26, 4, 11, 1, SMOKE);
  fx.light(x, y - 8, 76, AMBER_LIGHT, 0.5);
  fx.juice.kick(0, 3);
  fx.juice.rumble(0.7, 0.8, 200);
});

// ---- The throw: the release (x, y the hand; `dir` its facing), the flying lantern, its smash.

registerVfx('lantern-revenant.throw', (fx, x, y, f) => {
  const fwd = f > 0 ? -0.75 : Math.PI + 0.75;
  flash(fx, x, y, 6, 0.1, FLAME);
  fx.burst(x, y, { n: 12, ramp: FLAME, cool: 0.2, speed: [80, 200], angle: fwd, spread: 0.7, life: [0.15, 0.35], drag: 4, streak: 0.026, glow: 1 });
  fx.lines(x, y, 4, 3, 16, AMBER[1], 0.09, fwd, 0.7);
  shed(fx, x, y, 4, 20);
});

registerVfx('proj.clubs-revenant-lantern', (fx, x, y) => {
  flash(fx, x, y - 2, 11, 0.14, FLAME);
  fx.shock(x, y - 2, 30, AMBER_LIGHT, 0.32, 240);
  // Glass and brass, then the oil's fire splashing up and running out along the floor.
  chips(fx, x, y - 3, 10, [GLINT, AMBER[1], AMBER[2]], 1.4, UP, Math.PI * 1.1, false);
  chips(fx, x, y - 3, 4, [0xc26a1e, 0x7a3e12], 1.1);
  fx.burst(x, y - 3, { n: 18, ramp: FLAME, cool: 0.2, speed: [60, 200], angle: UP, spread: 1.6, life: [0.2, 0.5], g: 380, drag: 2, streak: 0.022, glow: 1, bounce: 0.3 });
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) lick(fx, x + side * (2 + i * 3), y - 2, side * (40 + 20 * i), -8, 3 - i * 0.6, 0.22 + i * 0.05);
  for (let i = 0; i < 3; i++) lick(fx, x + rnd(-4, 4), y - 4 - i * 3, 0, -30 - i * 10, 3.5 - i, 0.25 + i * 0.05);
  fx.burst(x, y - 3, { n: 10, ramp: EMBER, cool: 0.2, speed: [20, 70], angle: UP, spread: 1.6, life: [0.8, 1.5], g: -24, drag: 1.4, sizes: [[1, 1]], flicker: 8, jitter: 4 });
  puff(fx, x, y - 8, 0, -24, 4, 10, 1, SMOKE);
  fx.light(x, y - 6, 60, AMBER_LIGHT, 0.4);
  fx.juice.kick(0, 2);
  fx.juice.rumble(0.35, 0.5, 120);
});

// ---- Spent (`lantern-revenant.spent.<move>`, every 10 ticks of the recovery; x, y the feet): the fallen lantern smokes
// and rekindles; after a throw it re-forms on the hook in a gather of sparks.

function spent(fx: Fx, x: number, y: number, dir: number): void {
  const { f, t } = unpack(dir);
  const px = x + f * SPENT[0];
  const py = y + SPENT[1];
  puff(fx, px + rnd(-1, 1), py - 4, rnd(-3, 3), -16, 1.5, 4, 0.9, SMOKE);
  if (t % 30 < 10) shed(fx, px, py - 2, 1, 18);
  if (t % 20 < 10) lick(fx, px, py - 1, 0, -10, 1.6, 0.1);
}
registerVfx('lantern-revenant.spent', spent);
registerVfx('lantern-revenant.spent.throw', (fx, x, y, dir) => {
  const { f, t } = unpack(dir);
  if (t <= 1) {
    const px = x + f * SPENT[0];
    const py = y + SPENT[1];
    converge(fx, px, py, 7, 14, 0.22, FLAME, { cool: 0.2 });
    fx.star(px, py, 3, GLINT, 0.1);
  }
  spent(fx, x, y, dir);
});
registerVfx('lantern-revenant.spent.slam', (fx, x, y, dir) => {
  const { f, t } = unpack(dir);
  spent(fx, x, y, dir);
  // Embers smoulder in the scorch where it bit the floor.
  if (t < 60) fx.burst(x + f * (SPENT[0] + rnd(-8, 8)), y - 1, { n: 1, ramp: EMBER, cool: 0.4, speed: [4, 12], angle: UP, spread: 0.8, life: [0.5, 0.9], g: -14, sizes: [[1, 1]], flicker: 7 });
});

// ---- Lights Out. In the dark nothing stamps light: only additive particles show.

/** Ghost-fire licking off the hem (the cyan specks of its tatters' flames lifting away). */
function hem(fx: Fx, x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) fx.burst(x + rnd(-15, 15), y - rnd(1, 4), { n: 1, ramp: GHOST, cool: 0.35, speed: [8, 22], angle: UP, spread: 0.7, life: [0.35, 0.7], g: -18, drag: 1.2, sizes: [[1, 1]], flicker: 9 });
}
registerVfx('lantern-revenant.hem', (fx, x, y) => hem(fx, x, y, 2));

/** The lantern snuffed (the cue sits 2 tiles over the feet; `dir` toward Nil): dying sparks, the ghost-fire whooshing
 * up round the hem, the eye flaring. */
registerVfx('cue.enemy.lantern-revenant.lightsOut', (fx, x, y0, f) => {
  const y = y0 + 32;
  const [lx, ly] = lampAt('gutter', 96);
  fx.burst(x + f * lx, y + ly, { n: 10, ramp: FLAME, cool: 0.4, speed: [30, 90], angle: UP, spread: 2.6, life: [0.2, 0.45], drag: 3, sizes: [[1, 1]], flicker: 10 });
  fx.burst(x, y - 2, { n: 18, ramp: GHOST, cool: 0.2, speed: [30, 90], angle: UP, spread: 2.6, life: [0.25, 0.6], g: -30, drag: 2.5, sizes: [[1, 1], [1, 2]], flicker: 9, jitter: 6 });
  for (const side of [-1, 1]) fx.burst(x + side * 6, y - 1, { n: 8, ramp: GHOST, cool: 0.2, speed: [60, 130], angle: side > 0 ? 0 : Math.PI, spread: 0.25, life: [0.2, 0.4], drag: 4, streak: 0.03, sizes: [[1, 1]] });
  fx.star(x + f * EYE[0], y + EYE[1], 5, GLINT, 0.16);
  fx.juice.rumble(0.3, 0.5, 260);
});

/** The lunge's tell: the eye flares, light gathering into it. */
registerVfx('cue.enemy.lantern-revenant.lunge.tell', (fx, x, y0, f) => {
  const ex = x + f * EYE[0];
  const ey = y0 + 32 + EYE[1];
  converge(fx, ex, ey, 7, 16, 0.3, [GLINT, AMBER[1], AMBER[2], AMBER[3]], { cool: 0.2 });
  fx.star(ex, ey, 4, GLINT, 0.14);
  fx.lines(ex, ey, 6, 3, 10, AMBER[1], 0.12);
});

/** The leap: ghost-fire bursting from the hem, dust (only lit where Nil's light falls), the eye streaking. */
registerVfx('cue.enemy.lantern-revenant.lunge', (fx, x, y0, f) => {
  const y = y0 + 32;
  fx.burst(x, y - 2, { n: 16, ramp: GHOST, cool: 0.2, speed: [50, 140], angle: UP - f * 0.4, spread: 1.6, life: [0.15, 0.4], drag: 3, streak: 0.028, sizes: [[1, 1]] });
  for (const side of [-1, 1]) puff(fx, x + side * 8, y - 3, side * 40, -6, 3, 9, 0.6, SMOKE);
  fx.burst(x + f * EYE[0], y + EYE[1], { n: 5, ramp: [GLINT, AMBER[1], AMBER[2]], speed: [40, 90], angle: f > 0 ? Math.PI + 0.3 : -0.3, spread: 0.4, life: [0.12, 0.25], drag: 4, streak: 0.04, sizes: [[1, 1]] });
});

/** The eye's trail through the leap (every 2 ticks, at the eye): amber specks left hanging in the dark. */
registerVfx('lantern-revenant.eye', (fx, x, y, dir) => {
  const { t } = unpack(dir);
  fx.burst(x, y, { n: 1, ramp: [GLINT, AMBER[1], AMBER[2], AMBER[3], 0x7a3e12], cool: 0.1, speed: [2, 8], life: [0.2, 0.34], drag: 4, sizes: [[2, 1], [1, 1]], ...(t % 6 === 0 ? { glow: 1 } : {}) });
  if (t % 4 === 0) hem(fx, x, y + 46, 1);
});

/** The landing: ghost-fire splashing out along the floor, dust, a thud. */
registerVfx('lantern-revenant.land', (fx, x, y) => {
  for (const side of [-1, 1]) {
    fx.burst(x + side * 4, y - 1, { n: 9, ramp: GHOST, cool: 0.2, speed: [50, 140], angle: side > 0 ? -0.15 : Math.PI + 0.15, spread: 0.35, life: [0.2, 0.45], drag: 3.5, streak: 0.03, sizes: [[1, 1]] });
    puff(fx, x + side * 8, y - 3, side * 44, -6, 3, 10, 0.7, SMOKE);
  }
  fx.burst(x, y - 2, { n: 8, ramp: GHOST, cool: 0.3, speed: [15, 40], angle: UP, spread: 1.4, life: [0.5, 0.9], g: -20, sizes: [[1, 1]], flicker: 8, jitter: 8 });
  fx.juice.kick(0, 2);
  fx.juice.rumble(0.35, 0.5, 120);
});

/** The lights return (x, y the feet; `dir` its facing): its fallen lantern blazes back up. */
registerVfx('lantern-revenant.relight', (fx, x, y, f) => {
  const px = x + f * SPENT[0];
  const py = y + SPENT[1];
  flash(fx, px, py - 2, 10, 0.16, FLAME);
  fx.ring(px, py - 2, 3, 26, AMBER[1], 0.3);
  fx.burst(px, py - 2, { n: 16, ramp: FLAME, cool: 0.2, speed: [50, 150], angle: UP, spread: 1.4, life: [0.2, 0.5], drag: 3, streak: 0.022, glow: 1 });
  for (let i = 0; i < 3; i++) lick(fx, px + rnd(-2, 2), py - 3 - i * 3, 0, -26 - i * 8, 3.2 - i * 0.7, 0.22);
  shed(fx, px, py - 3, 6, 26);
  fx.light(px, py - 6, 70, AMBER_LIGHT, 0.45);
});

// ---- Hit and death.

/** Hit (the cue sits a tile over the feet; `dir` toward Nil): rags and ghost-fire torn away from him. */
registerVfx('cue.enemy.lantern-revenant.hurt', (fx, x, y0, f) => {
  const y = y0 - 10;
  const away = f > 0 ? Math.PI : 0;
  chips(fx, x - f * 4, y, 3, CLOTH, 0.8, away - f * 0.5, 1.2);
  fx.burst(x - f * 6, y + 12, { n: 6, ramp: GHOST, cool: 0.2, speed: [50, 130], angle: away, spread: 1.1, life: [0.12, 0.3], drag: 4, streak: 0.022, sizes: [[1, 1]] });
});

/** Death (x, y the body's middle; `dir` its facing): the lantern breaks, a column of ghost-fire, the mask cracks
 * away, its ember rises. */
registerVfx('enemy.lantern-revenant', (fx, x, y, f) => {
  const feet = y + 30;
  flash(fx, x, y - 6, 14, 0.18, FLAME);
  fx.shock(x, y, 40, CYAN, 0.42);
  fx.ring(x, feet - 2, 4, 34, TEAL, 0.4);
  // The lantern's glass and fire.
  const lx = x + f * 20;
  chips(fx, lx, y - 10, 10, [GLINT, AMBER[1], AMBER[2]], 1.3, UP, Math.PI * 1.2, false);
  fx.burst(lx, y - 10, { n: 16, ramp: FLAME, cool: 0.2, speed: [60, 200], life: [0.2, 0.5], g: 300, drag: 2, streak: 0.022, glow: 1, bounce: 0.35 });
  // The ghost-fire roars up out of the emptied cloak.
  fx.burst(x, feet - 4, { n: 24, ramp: GHOST, cool: 0.2, speed: [30, 110], angle: UP, spread: 0.9, life: [0.4, 0.9], g: -60, drag: 1.6, sizes: [[1, 1], [1, 2]], flicker: 9, jitter: 10 });
  motes(fx, x, feet - 10, 8, [0xffffff, CYAN, TEAL], 30, 12);
  chips(fx, x + f * 6, y - 16, 5, MASK, 1, UP, Math.PI * 1.1);
  chips(fx, x, y, 8, CLOTH, 1.1);
  puff(fx, x, y - 4, 0, -24, 5, 12, 1.1, SMOKE);
  for (const side of [-1, 1]) puff(fx, x + side * 10, feet - 3, side * 36, -6, 4, 10, 0.9, SMOKE);
  // Its ember: one amber spark rising away.
  fx.burst(x + f * 6, y - 17, { n: 1, ramp: [GLINT, AMBER[1], AMBER[2]], speed: [10, 16], angle: UP, spread: 0.2, life: [1.4, 1.6], g: -20, drag: 0.6, shape: 'mote', glow: 1, flicker: 4, wobble: 2 });
  motes(fx, x, y - 6, 4, RAMP.bone, 34, 6);
  fx.light(x, y - 4, 80, AMBER_LIGHT, 0.6);
  fx.juice.kick(0, 2);
  fx.juice.trauma(0.25);
  fx.juice.rumble(0.6, 0.7, 220);
});

/** The thrown lantern: flame streaming off it, embers, a curl of smoke. */
export const TRAILS: Readonly<Record<string, ShotTrail>> = {
  'clubs-revenant-lantern': {
    every: 0.03,
    fn: (fx, x, y, vx, vy, k) => {
      lick(fx, x - vx * 0.012, y - vy * 0.012 - 1, -vx * 0.15, -vy * 0.15 - 12, 2.6, 0.13);
      if (k % 2 === 0) shed(fx, x, y, 1, 20, { vx: -vx * 0.1 });
      if (k % 4 === 0) puff(fx, x, y - 2, -vx * 0.05, -vy * 0.05 - 8, 1.5, 4, 0.5, SMOKE);
    },
  },
};
