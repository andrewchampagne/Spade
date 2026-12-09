/**
 * Gold and healing rewards (DESIGN_BIBLE §4.6, §8.2 Fafnir, §10, §11.1). Pure helpers over `RunState`;
 * `npm run sim:economy` (Phase 4) drives the same functions.
 */
import type { RngStreams } from '../core/rng.ts';
import type { CardId, RunState, WareId } from '../schema/index.ts';
import { boonValue } from './boons.ts';
import { parseCard } from './cards.ts';
import { tierOf } from './deck/deck.ts';
import { earnGold, hasBoon, heal } from './run.ts';
import { applyWare } from './shop.ts';
import { FAFNIR, GOLD, HEARTS, SANCTUM, VOID, WARES } from './tuning.ts';

/** Level-clear gold before Fafnir: number cards `5 + 2r`, courts J 35 / Q 40 / K 45, others 0. */
export function baseClearGold(id: CardId): number {
  const c = parseCard(id);
  if (c.kind === 'number') return GOLD.numberClearBase + GOLD.numberClearPerRank * (c.rank as number);
  if (c.kind === 'face') return GOLD.courtClear[c.rank as 'J' | 'Q' | 'K'];
  return 0;
}

/** Applies Fafnir (×1.4 at Lv 1, more as it is upgraded; then +5) when owned and there is gold to multiply. */
export function clearGold(run: RunState, id: CardId): number {
  const base = baseClearGold(id);
  if (base > 0 && hasBoon(run, 'fafnir')) return Math.round(base * boonValue(run, 'fafnir')) + FAFNIR.add;
  return base;
}

export interface ClearTally {
  readonly gold: number;
  readonly healed: number;
}

/** The clear tally (§11.1, §4.6): gold, +1 heart for a court, +3 for a Void boss win. Counts the level. */
export function applyClear(run: RunState, id: CardId): ClearTally {
  const kind = parseCard(id).kind;
  const gold = earnGold(run, clearGold(run, id));
  const healed = kind === 'face' ? heal(run, GOLD.courtHeal) : kind === 'void' ? heal(run, VOID.winHeal) : 0;
  if (kind !== 'rules') run.stats.levelsCleared++;
  return { gold, healed };
}

/** Kill gold: 1, Elites 3, hatchlings, splits and summons 0. */
export function killGold(kind: 'normal' | 'elite' | 'spawned'): number {
  return kind === 'elite' ? GOLD.eliteKill : kind === 'spawned' ? 0 : GOLD.kill;
}

/** The fountain (§10): below max heal 5 (to max) and the water drains; at full it is not used up. */
export function drinkFountain(run: RunState): { kind: 'gulp'; healed: number } | { kind: 'full' } {
  if (run.hearts >= run.maxHearts) return { kind: 'full' };
  return { kind: 'gulp', healed: heal(run, SANCTUM.fountainHeal) };
}

/**
 * The Ace chest (§10): a purse of `80 + 20 × tier` plus one random eligible ware (Heart Tonic below max hearts; a Size Charm
 * (always); Invincibility Potion under 2; Heart Vessel under the cap); none eligible: +40 gold. `loot` stream.
 */
export function openChest(run: RunState, streams: RngStreams): { gold: number; ware: WareId | null } {
  const gold = earnGold(run, SANCTUM.chestBase + SANCTUM.chestPerTier * tierOf(run.n));
  const pool: WareId[] = [];
  if (run.hearts < run.maxHearts) pool.push('heart-tonic');
  pool.push('size-charm');
  if (run.potions < WARES.maxPotions) pool.push('invincibility-potion');
  if (run.maxHearts < HEARTS.cap) pool.push('heart-vessel');
  if (pool.length === 0) return { gold: gold + earnGold(run, SANCTUM.chestFallbackGold), ware: null };
  const w = streams.get('loot').pick(pool);
  applyWare(run, w);
  return { gold, ware: w };
}
