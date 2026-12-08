/**
 * The Staff's Heartwood, the rapier's Ardor (DESIGN_BIBLE §7.2): every 40 hits heal 1 heart, at most 2 per level; the
 * hit counter carries over between levels. Per-level heals live in the hook's `counters` (fresh each level). The
 * carried count lives per run in a WeakMap (the hook context brings the run; Request #8 asks for a saved run
 * counter), else in one module counter. A full Heartwood at full hearts, or past the level's cap, waits full and heals
 * on the next hit that can use it. Pure.
 */
import type { RunState, WeaponHookContext } from '../../../schema/index.ts';

export const ARDOR = { every: 40, perLevel: 2 } as const;

/** The hook context the weapon runtime passes (`run` and `at` come with it). */
export type BazaarHookContext = WeaponHookContext;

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
    ctx.emit({ kind: 'cue', id: 'weapon.staff.ardor', ...(at ?? {}) });
    // The view finds Nil itself when no position comes with it (x = y = −1).
    ctx.emit({ kind: 'vfx', id: 'bazaar.staff.ardor', x: at?.x ?? -1, y: at?.y ?? -1 });
    if (at) ctx.emit({ kind: 'say', text: '+1 Heartwood', x: at.x, y: at.y - 2.2, tone: 'heal' });
  }
  if (run) carried.set(run, n);
  else loose = n;
}
