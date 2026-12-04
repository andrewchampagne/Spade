/**
 * The damage pipeline, Nil → a target (DESIGN_BIBLE §7.1), in order:
 *   1. base (the swing's damage; abilities their own) → 2. × (1 + the bonus bucket) → 3. crit (non-boss: dies
 *   outright; boss ×2) → 4. percent effects (Ra) of the target's tier-scaled max HP → round once, minimum 1 →
 *   5. defense, applied by the target's `onHit` (shields and immunity return 0).
 * `damageMods` is the ONE place Nil's multipliers come from: wares feed it now; P2-T10's boons extend it (the marked
 * lines). Fenrir's swing speed is `MoveMods.attackSpeed` (the weapon runtime scales swings by it). Pure.
 */
import type { RunState } from '../../schema/index.ts';
import { TICK_HZ, WARES } from '../tuning.ts';

/** Nil's damage multipliers right now. */
export interface DamageMods {
  /** The §7.1 bonus bucket: summed, then applied as × (1 + bonus). */
  readonly bonus: number;
  /** Chance per hit (0–1) to crit (Beowulf 0.1). */
  readonly critChance: number;
}

/** What `damageMods` may read. */
export interface DamageContext {
  readonly run: Readonly<RunState>;
  /** Ticks since the level started (Heracles: +1% per second, cap +50%). */
  readonly levelTick: number;
}

/** §7.1 steps 2–3 inputs. P2-T10: add Fenrir (+0.2), Heracles (min 0.5, 0.01 × seconds) and Beowulf (0.1) here. */
export function damageMods(ctx: DamageContext): DamageMods {
  const bonus = ctx.run.strength * WARES.strengthBonus; // Strength Draughts: +10% each (§9.2)
  // P2-T10 adds to `bonus`: Fenrir +0.2; Heracles Math.min(0.5, 0.01 × Math.floor(ctx.levelTick / TICK_HZ)).
  const critChance = 0; // P2-T10: Beowulf 0.1
  return { bonus, critChance };
}

/** Seconds Nil has spent in this level (Heracles). */
export const levelSeconds = (ctx: DamageContext): number => Math.floor(ctx.levelTick / TICK_HZ);

/** What the pipeline needs to know about the target. */
export interface DamageTarget {
  readonly boss?: boolean;
  /** Current HP (a non-boss crit deals at least this). */
  readonly hp?: number;
  /** Tier-scaled max HP (percent effects). */
  readonly maxHp?: number;
}

export interface DamageOut {
  /** Whole damage, ≥ 1, before the target's defense. */
  readonly damage: number;
  readonly crit: boolean;
}

/**
 * Steps 1–4 and the rounding. `roll` is a uniform [0, 1) draw for the crit (pass 1 to never crit); `percent` is a
 * fraction of max HP (Ra's 0.35 on courts, 0.2 on the Void and the God).
 */
export function resolveDamage(base: number, mods: DamageMods, roll: number, target: DamageTarget, percent = 0): DamageOut {
  let d = base * (1 + mods.bonus);
  const crit = mods.critChance > 0 && roll < mods.critChance;
  if (crit) d = target.boss ? d * 2 : Math.max(d, target.hp ?? d);
  if (percent > 0) d += percent * (target.maxHp ?? 0);
  return { damage: Math.max(1, Math.round(d)), crit };
}
