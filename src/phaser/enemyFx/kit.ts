/**
 * The enemy-effects kit (P3-AN): palette ramps and helpers shared by the per-enemy effect modules in this folder
 * (`<enemy>.ts`, each registering its own ids; `../enemyVfx.ts` imports them all). Colours from the biome palettes.
 *
 * Hooks an enemy's effects can use without touching the sim:
 * - a sim `vfx` event's id (`registerVfx(id, ...)`; a death plays `enemy.<id>.death` → `enemy.<id>` → `enemy`);
 * - a projectile's impact, `proj.<sprite>`;
 * - **any cue it emits**: `registerVfx('cue.enemy.<id>.<cue>', ...)` plays where the cue happened, `dir` pointing from
 *   there toward Nil (its attacks face him). Exact ids only (`cueVfx` in `../vfx.ts`);
 * - a shot trail per projectile sprite (`TRAILS` in the module, emitted by `ActorView`).
 */
import type { BurstOpts, Fx } from '../vfx.ts';

/** ♣ crystal: white-hot → glint → the three violets. */
export const CRYSTAL = [0xffffff, 0xfff4c8, 0xb48cf0, 0x7c4fc0, 0x4b2a7a] as const;
/** Geode shards: they glow (unlit chips). */
export const GEODE = [0xb48cf0, 0x7c4fc0, 0x4b2a7a] as const;
export const STONE = [0x56679a, 0x3f4f7a, 0x2f3a60, 0x232a4a] as const;
export const MOSSY = [0x39b8a0, 0x1f8a7f, 0x17605e, 0x0f3b3f] as const;
/** Biolume spores and wisp-light. */
export const SPORE = [0xffffff, 0xa8fff0, 0x5fe3d2, 0x1f8a7f] as const;
/** Lantern flame: glint → the four ambers. */
export const AMBER = [0xfff4c8, 0xffd98a, 0xf0a33a, 0xc26a1e, 0x7a3e12] as const;
/** Smoke and dust: lit puffs (only lights show them in the dark). */
export const SMOKE = [0x56679a, 0x3f4f7a, 0x2f3a60] as const;
export const VIOLET = 0xb48cf0;
export const DEEP = 0x7c4fc0;
export const GLINT = 0xfff4c8;
export const CYAN = 0xa8fff0;
export const TEAL = 0x5fe3d2;
export const UP = -Math.PI / 2;

export const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

/** A flash: a hot disc that shrinks out in a few frames (no ring: a ring round a star reads as a crosshair). */
export function flash(fx: Fx, x: number, y: number, r: number, life = 0.12, ramp: readonly number[] = [0xffffff, GLINT, VIOLET, DEEP]): void {
  fx.burst(x, y, { n: 1, ramp, speed: [0, 0], life: [life, life], shape: 'puff', radius: [r, 2], additive: true });
  fx.star(x, y, Math.round(r * 0.6), 0xffffff, 0.07);
}

/** A thin wisp of smoke off (x, y): dim specks rising and swaying, drifting `back` (−1…1). Puffs read as balls here. */
export function wisp(fx: Fx, x: number, y: number, n: number, back = 0): void {
  fx.burst(x, y, { n, ramp: SMOKE, speed: [8, 18], angle: UP + back * 0.35, spread: 0.4, life: [0.7, 1.2], g: -6, drag: 1.2, sizes: [[1, 1], [2, 1]], wobble: 1, jitter: 1 });
}

/**
 * A haze of specks that hang and drift: 1 px, a third of them haloed. A crowd of plus-shaped motes (or of halos, which
 * are squares) reads as a pile of little boxes, so clouds use this; a few motes still twinkle well on their own.
 */
export function haze(fx: Fx, x: number, y: number, n: number, o: Omit<BurstOpts, 'n' | 'shape' | 'glow' | 'sizes'>): void {
  const lit = Math.round(n / 3);
  fx.burst(x, y, { ...o, n: lit, glow: 1, sizes: [[1, 1]] });
  fx.burst(x, y, { ...o, n: n - lit, sizes: [[1, 1]] });
}

/** Motes that fly in from a ring of radius ≈ r and arrive at (x, y) at the end of their life. */
export function converge(fx: Fx, x: number, y: number, n: number, r: number, life: number, ramp: readonly number[], o: Partial<BurstOpts> = {}): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = r * rnd(0.7, 1);
    const l = life * rnd(0.85, 1);
    fx.burst(x + Math.cos(a) * rr, y + Math.sin(a) * rr, { n: 1, ramp, speed: [rr / l, rr / l], angle: a + Math.PI, spread: 0, life: [l, l], shape: 'mote', glow: 1, flicker: 8, ...o });
  }
}

/** A shot trail: emitted every `every` seconds of flight at the shot (px), with its velocity (px/s) and the count. */
export interface ShotTrail {
  readonly every: number;
  readonly fn: (fx: Fx, x: number, y: number, vx: number, vy: number, k: number) => void;
}
