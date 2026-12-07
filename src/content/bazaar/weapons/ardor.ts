/**
 * The Rapier's Ardor (DESIGN_BIBLE §7.2): every 40 hits heal 1 heart, at most 2 per level; the hit counter carries
 * over between levels. Per-level heals live in the hook's `counters` (fresh each level). The carried count lives per
 * run in a WeakMap when the hook context brings the run (BAZAAR's runtime does), else in one module counter (the
 * framework's plain `createWeapon` path until Request #7 lands; Request #8 asks for a saved run counter). A full
 * Ardor at full hearts, or past the level's cap, waits full and heals on the next hit that can use it. Pure.
 */
import type { RunState, WeaponHookContext } from '../../../schema/index.ts';

export const ARDOR = { every: 40, perLevel: 2 } as const;

/** The hook context BAZAAR's runtime passes (the plain one lacks `run` and `at`). */
export interface BazaarHookContext extends WeaponHookContext {
  readonly run?: RunState;
  /** Nil's centre x and feet (tiles), for the heal burst. */
  at?(): { x: number; y: number };
}

const carried = new WeakMap<RunState, number>();
let loose = 0;

/** Tests: the plain path's module counter back to 0. */
export function resetArdor(): void {
  loose = 0;
}

/** Hits toward the next heal (0–40). */
export function ardorCount(run?: RunState): number {
  return run ? (carried.get(run) ?? 0) : loose;
}

export function ardorOnHit(damage: number, ctx: BazaarHookContext): void {
  if (damage <= 0) return;
  const run = ctx.run;
  let n = Math.min(ARDOR.every, ardorCount(run) + 1);
  const healed = ctx.counters['ardorHeals'] ?? 0;
  const full = run ? run.hearts >= run.maxHearts : false;
  if (n >= ARDOR.every && healed < ARDOR.perLevel && !full) {
    n = 0;
    ctx.heal(1);
    ctx.counters['ardorHeals'] = healed + 1;
    const at = ctx.at?.();
    ctx.emit({ kind: 'cue', id: 'weapon.rapier.ardor', ...(at ?? {}) });
    // The view finds Nil itself when the plain path gives no position (x = y = −1).
    ctx.emit({ kind: 'vfx', id: 'bazaar.rapier.ardor', x: at?.x ?? -1, y: at?.y ?? -1 });
    if (at) ctx.emit({ kind: 'say', text: '+1 Ardor', x: at.x, y: at.y - 2.2, tone: 'heal' });
  }
  if (run) carried.set(run, n);
  else loose = n;
}
