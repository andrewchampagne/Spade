/**
 * The damage pipeline, Nil → a target (DESIGN_BIBLE §7.1), in order:
 *   1. base (the swing's damage; abilities their own) → 2. × (1 + the bonus bucket) → 3. crit (non-boss: dies
 *   outright; boss ×2) → 4. percent effects (Ra) of the target's tier-scaled max HP → round once, minimum 1 →
 *   5. defense, applied by the target's `onHit` (shields and immunity return 0).
 * `damageMods` is the ONE place Nil's multipliers come from: wares and boons (P2-T10). Fenrir's swing speed is
 * `MoveMods.attackSpeed` (the weapon runtime scales swings by it). Pure.
 */
import type { RunState } from '../../schema/index.ts';
import { BOON, boonValue, heraclesRate } from '../boons.ts';
import { trophyDamage } from '../trophies.ts';
import { TICK_HZ } from '../tuning.ts';

/** Nil's damage multipliers right now. */
export interface DamageMods {
  /** The §7.1 bonus bucket: summed, then applied as × (1 + bonus). */
  readonly bonus: number;
  /** Chance per hit (0–1) to crit (Beowulf 0.1). */
  readonly critChance: number;
  /** A multiplier on top of the bucket (Athena's empowered hit, ×3); absent = 1. */
  readonly mult?: number;
}

/** What `damageMods` may read. */
export interface DamageContext {
  readonly run: Readonly<RunState>;
  /** Ticks since the level started (Heracles: +1% per second, cap +50%). */
  readonly levelTick: number;
}

/**
 * §7.1 steps 2–3 inputs: Fenrir (+0.2), Heracles (+0.01 per second, cap +0.5), Beowulf (0.1), at Lv 1; the ♦
 * upgrades raise them along `BOON_TRACKS` (src/sim/boons.ts). The courts' damage trophies add +0.1 a pick (2026-12-11).
 */
export function damageMods(ctx: DamageContext): DamageMods {
  const run = ctx.run;
  const boons = run.boons;
  let bonus = 0;
  if (boons.includes('fenrir')) bonus += boonValue(run, 'fenrir');
  if (boons.includes('heracles')) bonus += heraclesBonus(ctx.levelTick, heraclesRate(run));
  bonus += trophyDamage(run);
  const critChance = boons.includes('beowulf') ? boonValue(run, 'beowulf') : 0;
  return { bonus, critChance };
}

/**
 * §8.2 Heracles: +1% per whole second in the level (hit-stop excluded: it is not a level tick), capped at +50%; an
 * upgraded Heracles climbs faster to a higher cap (`heraclesRate`).
 */
export const heraclesBonus = (levelTick: number, rate: { cap: number; perSec: number } = { cap: BOON.heraclesCap, perSec: BOON.heraclesPerSec }): number =>
  Math.min(rate.cap, rate.perSec * Math.floor(levelTick / TICK_HZ));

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
  let d = base * (1 + mods.bonus) * (mods.mult ?? 1);
  const crit = mods.critChance > 0 && roll < mods.critChance;
  if (crit) d = target.boss ? d * 2 : Math.max(d, target.hp ?? d);
  if (percent > 0) d += percent * (target.maxHp ?? 0);
  return { damage: Math.max(1, Math.round(d)), crit };
}
