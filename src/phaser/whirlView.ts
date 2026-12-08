/**
 * The Edge's special in the level view (the user, 2026-12-08: "a sweeping, whirling looking projectile ... good
 * haptics ... visually pleasing"): the Whirling Blade, a three-armed steel pinwheel with a violet core and a ring of
 * wind arcs that turn the other way, drawn about as big as Nil. Its spin is 12 pre-drawn frames (the arms repeat every
 * 120°, so ten degrees a frame close the loop), generated once per weapon size like the slash arcs: no runtime
 * rotation or scaling of the sprite, only the frame changes. Behind it a ribbon of fading violet-to-steel discs from the
 * sim's trail, sparks shed off the rim, motes and a travelling light; and a hum in the controller that swells with its
 * speed, pulses with the spin and stops with the hit-stop. The one-shot effects (`whirl.*`, played from the sim's `vfx`
 * events) carry the rest of the haptics: the throw's snap and whirr, a grinding buzz per hit, the blast's boom and
 * its afterglow, the hang's thump, the catch's double tap. Reads the sim's state only; view-only: Math.random is fine.
 */
import type Phaser from 'phaser';
import { store } from '../ui/store.ts';
import { WHIRL } from '../sim/tuning.ts';
import type { WhirlState } from '../sim/level/whirl.ts';
import { chips, puff, RAMP, registerVfx, type Fx } from './vfx.ts';

const TS = 16;
const DEG = Math.PI / 180;
/** Frames of one 120° spin loop (exported with `drawFrame`, `R0` and `PAD` for a review sheet). */
export const FRAMES = 12;
/** The blade's outer radius (px) at size 1: about Nil's size across (the hit radius is 0.8 tiles, 12.8 px). */
export const R0 = 12;
export const PAD = 7;
const WIND = ['#8f8aa8', '#b8c4e8', '#dfe6f8', '#fff4c8'] as const;
const INK = '#2b2440';
const VIOLET = [0xe8dcff, 0xb89aee, 0x6a4a8a, 0x2b2440] as const;
/** The ribbon's bands, oldest → newest: colour and alpha. */
const BANDS: readonly (readonly [number, number])[] = [
  [0x3a2a5a, 0.3],
  [0x6a4a8a, 0.42],
  [0x8f8aa8, 0.5],
  [0xdfe6f8, 0.58],
];

interface Sheet {
  readonly key: string;
  readonly w: number;
  /** The blade's outer radius (px) at this size. */
  readonly r: number;
}

/** An angle folded into [−180, 180]. */
const fold = (a: number): number => {
  while (a > 180) a -= 360;
  while (a < -180) a += 360;
  return a;
};

/** The blade's colour at `u` across an arm (+1 leading edge … −1 trailing edge), toward the rim `t` (0 root … 1 tip). */
function bladeColor(u: number, t: number): string {
  if (t < 0.12) return u > 0.2 ? '#8f8aa8' : '#6a4a8a';
  if (u > 0.72) return '#fff4c8';
  if (u > 0.4) return '#f4f6ff';
  if (u > -0.1) return '#dfe6f8';
  if (u > -0.5) return '#b8c4e8';
  if (u > -0.82) return '#8f8aa8';
  return '#6a4a8a';
}

/** One spin frame: three curved arms, the core, the counter-turning wind arcs; `rot` degrees (clockwise on screen). */
export function drawFrame(put: (x: number, y: number, c: string) => void, ox: number, size: number, r: number, k: number, rot: number): void {
  const c = size / 2;
  const root = 3 * k;
  const sweep = 78;
  const wind = r + 2.2 * k;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const rho = Math.hypot(dx, dy);
      const th = Math.atan2(dy, dx) / DEG;
      // The core: an ink socket, a violet gem and a spark of white.
      if (rho <= root + 0.4) {
        put(ox + x, y, rho < 1.1 ? '#fff4c8' : rho < root - 0.9 ? '#b89aee' : rho < root - 0.1 ? '#6a4a8a' : INK);
        continue;
      }
      // The arms: curved back from their roots (they trail the spin), thick mid-way, thin at the tip.
      if (rho <= r + 1.1) {
        const t = Math.min(1, (rho - root) / Math.max(1, r - root));
        const hw = (4.6 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)), 0.7) + 0.6 * (1 - t)) * Math.sqrt(k);
        let best = 99;
        let bestU = 0;
        for (let i = 0; i < 3; i++) {
          const centre = rot + i * 120 - sweep * t;
          const d = fold(th - centre) * DEG * rho;
          if (Math.abs(d) < Math.abs(best)) {
            best = d;
            bestU = d;
          }
        }
        const dist = Math.abs(best);
        if (dist <= hw) {
          put(ox + x, y, bladeColor(Math.max(-1, Math.min(1, bestU / Math.max(0.6, hw))), t));
          continue;
        }
        // The black blade's outline: one ink pixel round the arm, on the rim and the sides.
        if (dist <= hw + 1.05 && rho > root + 1) {
          put(ox + x, y, INK);
          continue;
        }
      }
      // The wind: three short arcs on a ring outside the blade, turning twice as fast the other way.
      if (rho >= wind - 0.5 && rho <= wind + 0.9) {
        for (let j = 0; j < 3; j++) {
          const centre = -2 * rot + j * 120 + 20;
          const d = fold(th - centre);
          if (d > -22 && d < 22) {
            const head = (d + 22) / 44; // 0 tail … 1 head
            if (rho > wind + 0.2 && head < 0.5) continue;
            put(ox + x, y, WIND[Math.min(3, Math.floor(head * 4))]!);
            break;
          }
        }
      }
    }
}

function makeSheet(scene: Phaser.Scene, k: number): Sheet {
  const r = Math.max(8, Math.round(R0 * k));
  const size = 2 * (r + PAD);
  const key = `fx-whirl@${k.toFixed(2)}`;
  const sheet: Sheet = { key, w: size, r };
  if (scene.textures.exists(key)) return sheet;
  const tex = scene.textures.createCanvas(key, size * FRAMES, size);
  if (!tex) return sheet;
  const g = tex.getContext();
  const put = (x: number, y: number, c: string): void => {
    g.fillStyle = c;
    g.fillRect(x, y, 1, 1);
  };
  for (let f = 0; f < FRAMES; f++) {
    drawFrame(put, f * size, size, r, k, (f * 120) / FRAMES);
    tex.add(`f${f}`, 0, f * size, 0, size, size);
  }
  tex.refresh();
  return sheet;
}

/** A filled whole-pixel disc. */
function disc(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, color: number, alpha: number): void {
  g.fillStyle(color, alpha);
  for (let dy = -r; dy <= r; dy++) {
    const h = Math.floor(Math.sqrt(r * r - dy * dy));
    g.fillRect(cx - h, cy + dy, 2 * h + 1, 1);
  }
}

export class WhirlView {
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly ribbon: Phaser.GameObjects.Graphics;
  private sheet: Sheet;
  private scale = 1;
  private t = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly fx: Fx,
  ) {
    this.sheet = makeSheet(scene, 1);
    this.ribbon = scene.add.graphics().setDepth(108);
    this.sprite = scene.add.sprite(0, 0, this.sheet.key, 'f0').setDepth(109).setVisible(false);
  }

  /** `alpha`: the render interpolation (1 while the sim is frozen in hit-stop). */
  update(w: WhirlState | null, hitstop: number, alpha: number, dt: number): void {
    this.ribbon.clear();
    if (!w) {
      this.sprite.setVisible(false);
      return;
    }
    if (w.scale !== this.scale) {
      this.scale = w.scale;
      this.sheet = makeSheet(this.scene, w.scale);
      this.sprite.setTexture(this.sheet.key, 'f0');
    }
    const reduced = store.settings.value.reducedMotion;
    this.t += dt;
    const x = Math.round((w.prevX + (w.x - w.prevX) * alpha) * TS);
    const y = Math.round((w.prevY + (w.y - w.prevY) * alpha) * TS);
    const frame = Math.floor(w.spin) % FRAMES;
    this.sprite.setVisible(true).setFrame(`f${frame}`).setPosition(x, y).setFlipX(w.dir < 0);
    const r = this.sheet.r;

    // The ribbon: fading discs along the trail, thin and deep violet at the old end, wide and pale at the blade.
    const tr = w.trail;
    const n = tr.length / 2;
    for (let i = 0; i < n; i += 2) {
      const f = n <= 1 ? 1 : i / (n - 1);
      const band = BANDS[Math.min(3, Math.floor(f * 4))]!;
      const px = i === n - 1 ? x : Math.round(tr[i * 2]! * TS);
      const py = i === n - 1 ? y : Math.round(tr[i * 2 + 1]! * TS);
      disc(this.ribbon, px, py, Math.max(1, Math.round(r * (0.12 + 0.62 * f))), band[0], band[1]);
    }

    const speed = Math.min(1.2, Math.hypot(w.vx, w.vy) / WHIRL.speed);
    // Sparks off the rim, tangent to the spin; violet motes in the wake; an ember or two on the swoop back.
    if (hitstop <= 0) {
      const a = (w.spin * 10 + Math.random() * 40) * DEG * (w.dir > 0 ? 1 : -1);
      const rx = x + Math.cos(a) * r;
      const ry = y + Math.sin(a) * r;
      const tangent = a + (Math.PI / 2) * (w.dir > 0 ? 1 : -1);
      if (Math.random() < 0.35 + 0.5 * speed) {
        this.fx.burst(rx, ry, { n: 1, ramp: RAMP.steel, speed: [60, 150], angle: tangent, spread: 0.5, life: [0.08, 0.2], drag: 5, streak: 0.02, glow: 1 });
      }
      if (Math.random() < (reduced ? 0.12 : 0.3)) {
        this.fx.burst(x - w.vx * 2, y - w.vy * 2, { n: 1, ramp: VIOLET, speed: [4, 22], life: [0.25, 0.5], drag: 2.5, glow: 1, flicker: 10, jitter: r * 0.5, shape: 'mote' });
      }
      if (w.phase === 'back' && Math.random() < 0.18) {
        this.fx.burst(x, y, { n: 1, ramp: RAMP.ember, cool: 0.2, speed: [20, 60], life: [0.3, 0.6], g: 220, drag: 1.5, glow: 1, flicker: 9, jitter: r * 0.4 });
      }
      this.fx.light(x, y, r * 3.4, 0xc9b8ff, 0.07);
      // The hum: it swells with the blade's speed and pulses with the spin; it stops while the world is held.
      const pulse = frame % 4 === 0 ? 0.1 : 0;
      this.fx.juice.rumble(0.07 + 0.13 * speed, 0.2 + 0.28 * speed + pulse, 60);
    }
  }

  destroy(): void {
    this.sprite.destroy();
    this.ribbon.destroy();
  }
}

// ---- One-shot effects (sim `vfx` events, x/y in px here).
const angleOf = (dir: number): number => (dir > 0 ? 0 : Math.PI);

registerVfx('whirl.cast', (fx, x, y, dir) => {
  fx.burst(x + dir * 5, y, { n: 14, ramp: RAMP.steel, speed: [120, 270], angle: angleOf(dir), spread: 0.9, life: [0.1, 0.26], drag: 5, streak: 0.022, glow: 1 });
  fx.burst(x, y, { n: 10, ramp: VIOLET, speed: [30, 110], angle: angleOf(dir), spread: 1.6, life: [0.2, 0.45], drag: 3, glow: 1, flicker: 10 });
  fx.lines(x + dir * 4, y, 8, 6, 28, 0xdfe6f8, 0.12, angleOf(dir), 1.3);
  fx.ring(x + dir * 5, y, 2, 17, 0xb89aee, 0.16);
  fx.star(x + dir * 8, y, 6, 0xffffff, 0.08);
  fx.light(x + dir * 8, y, 52, 0xc9b8ff, 0.2);
  fx.juice.kick(dir * 2.5, 0);
  // The throw: a hard low snap, then the whirr climbing in the high motor.
  fx.juice.rumble(0.8, 0.35, 60);
  fx.juice.rumble(0.3, 0.75, 130, 55);
});

registerVfx('whirl.hit', (fx, x, y, dir) => {
  fx.star(x, y, 6, 0xffffff, 0.08);
  fx.gash(x, y, (Math.random() - 0.5) * 1.4 + (dir > 0 ? -0.4 : Math.PI + 0.4), 18, 0xdfe6f8, 0.1);
  fx.burst(x, y, { n: 7, ramp: RAMP.steel, speed: [100, 240], angle: angleOf(dir), spread: 1.5, life: [0.08, 0.22], drag: 6, streak: 0.022, glow: 1, bounce: 0.3 });
  fx.burst(x, y, { n: 4, ramp: VIOLET, speed: [30, 90], life: [0.2, 0.4], drag: 3, glow: 1, flicker: 10 });
  fx.ring(x, y, 2, 11, 0xb89aee, 0.1);
  fx.light(x, y, 32, 0xdfe6f8, 0.12);
  // A grinding buzz: the blade chewing, felt in both motors.
  fx.juice.rumble(0.42, 0.9, 75);
});

registerVfx('whirl.burn', (fx, x, y) => {
  fx.star(x, y, 5, 0xe8dcff, 0.1);
  fx.burst(x, y, { n: 8, ramp: RAMP.ember, cool: 0.1, speed: [30, 110], angle: -Math.PI / 2, spread: Math.PI * 1.2, life: [0.25, 0.55], g: 120, drag: 2, glow: 1, flicker: 9 });
  fx.burst(x, y, { n: 6, ramp: VIOLET, speed: [20, 80], life: [0.25, 0.5], drag: 2.5, glow: 1, flicker: 10 });
});

/** The blast: `dir` is its radius in tiles. */
registerVfx('whirl.blast', (fx, x, y, dir) => {
  const r = Math.max(16, dir * TS);
  fx.shock(x, y, r, 0xc9b8ff, 0.42, 320);
  fx.ring(x, y, 3, r * 0.66, 0xffffff, 0.24, 2);
  fx.ring(x, y, 2, r * 1.04, 0x8f8aa8, 0.36);
  fx.star(x, y, 15, 0xffffff, 0.15);
  fx.lines(x, y, 11, 8, r * 0.8, 0xe8dcff, 0.18);
  fx.burst(x, y, { n: 26, ramp: RAMP.heat, speed: [90, 270], life: [0.25, 0.6], drag: 3, streak: 0.024, glow: 1, g: 200, bounce: 0.35 });
  fx.burst(x, y, { n: 24, ramp: VIOLET, speed: [60, 210], life: [0.3, 0.7], drag: 2.5, glow: 1, flicker: 10 });
  fx.burst(x, y, { n: 14, ramp: RAMP.steel, speed: [140, 300], life: [0.1, 0.26], drag: 5, streak: 0.026, glow: 1, bounce: 0.3 });
  fx.burst(x, y - 4, { n: 10, ramp: RAMP.gilt, speed: [10, 40], life: [0.5, 0.9], g: -30, glow: 1, flicker: 8, jitter: r * 0.45, shape: 'mote' });
  puff(fx, x, y + 2, 0, -8, 3, 9, 0.35, VIOLET);
  fx.light(x, y, r * 2.4, 0xdcd0ff, 0.5);
  fx.juice.flash(0xdcd0ff, 0.16, 2);
  fx.juice.kick(0, -2);
  fx.juice.split(1.5, 0.2);
  // A deep boom, then the afterglow trembling in the high motor.
  fx.juice.rumble(0.92, 0.5, 190);
  fx.juice.rumble(0.18, 0.6, 220, 150);
});

registerVfx('whirl.turn', (fx, x, y, dir) => {
  fx.ring(x, y, 18, 4, 0xb89aee, 0.16);
  fx.lines(x, y, 7, 20, 5, 0xdfe6f8, 0.12);
  fx.burst(x, y, { n: 8, ramp: VIOLET, speed: [20, 70], life: [0.2, 0.4], drag: 3, glow: 1, flicker: 10 });
  fx.burst(x, y, { n: 4, ramp: RAMP.steel, speed: [60, 130], angle: angleOf(-dir), spread: 1.4, life: [0.1, 0.22], drag: 5, streak: 0.02, glow: 1 });
  fx.juice.kick(-dir * 1, 0);
  // The hang: a heavy, hollow thump as it stops and decides.
  fx.juice.rumble(0.6, 0.15, 95);
});

registerVfx('whirl.wall', (fx, x, y, dir) => {
  chips(fx, x + dir * 4, y, 6, fx.ground.length ? fx.ground : [0x8f8aa8, 0x3e3a48], 1, angleOf(-dir), 1.6);
  fx.burst(x, y, { n: 8, ramp: RAMP.steel, speed: [120, 260], angle: angleOf(-dir), spread: 1.3, life: [0.1, 0.24], drag: 5, streak: 0.022, glow: 1, bounce: 0.3 });
  fx.star(x, y, 7, 0xffffff, 0.09);
  fx.juice.rumble(0.45, 0.55, 80);
});

registerVfx('whirl.catch', (fx, x, y, dir) => {
  fx.ring(x, y, 3, 21, 0xdfe6f8, 0.18, 2);
  fx.star(x, y, 7, 0xffffff, 0.1);
  fx.burst(x, y, { n: 10, ramp: RAMP.steel, speed: [50, 150], life: [0.12, 0.3], drag: 4, streak: 0.02, glow: 1 });
  fx.burst(x, y, { n: 7, ramp: RAMP.gilt, speed: [10, 40], life: [0.3, 0.6], g: -20, glow: 1, flicker: 8, jitter: 8, shape: 'mote' });
  fx.light(x, y, 42, 0xfff4c8, 0.2);
  fx.juice.kick(-dir * 1.5, 0);
  // The catch: a firm tap, and a lighter one right behind it.
  fx.juice.rumble(0.65, 0.5, 60);
  fx.juice.rumble(0.3, 0.7, 90, 95);
});

registerVfx('whirl.ready', (fx, x, y) => {
  fx.star(x, y - 4, 5, 0xfff4c8, 0.12);
  fx.burst(x, y - 2, { n: 6, ramp: RAMP.gilt, cool: 0.2, speed: [8, 28], life: [0.3, 0.5], g: -30, glow: 1, flicker: 8, jitter: 6, shape: 'mote' });
  fx.juice.rumble(0, 0.3, 45);
});

registerVfx('whirl.denied', (fx, x, y) => {
  puff(fx, x, y + 6, 0, -4, 1, 3, 0.2);
  fx.juice.rumble(0.18, 0.05, 40);
});
